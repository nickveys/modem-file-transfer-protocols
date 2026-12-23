import { crc32, crc32Be } from './crc';
import { ascii, chunk, field, type Packet, type ProtocolDef, u8 } from './types';

/**
 * ZMODEM: a fundamentally different design. Small "header frames"
 * (4 bytes + CRC-32) announce what follows; data travels in ZDATA
 * packets whose bytes are escaped so the link can be 8-bit clean and
 * control characters pass through untouched.
 *
 * Header frame: <HDR> (0x24), header type, then the first three bytes
 * of the CRC-32 over type + header data, with the fourth CRC byte XORed
 * with 0x20. Escaping: <HDR>, <DLE> (0x2A) and control bytes are sent as
 * <DLE> followed by (byte XOR 0x20). A ZDATA packet ends with ZDATA_END
 * (0x18) followed by the escaped CRC-32 of the data it carried.
 *
 * File-info in ZFILE uses packed binary: each of the six fields
 * (type, flags, mode, time, size, CRC) is a minimal big-endian byte
 * string preceded by a length byte.
 */

const HDR = 0x24;
const DLE = 0x2a;
const ZDATA_END = 0x18;

const ZRQINIT = 0x01;
const ZFILE = 0x05;
const ZDATA = 0x08;
const ZEOF = 0x04;
const ZFIN = 0x09;

function escapeByte(b: number): Uint8Array {
  return b === HDR || b === DLE || b < 0x20 ? u8(DLE, b ^ 0x20) : u8(b);
}

function escapeAll(data: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const b of data) parts.push(escapeByte(b));
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function headerFrame(type: number, headerData: Uint8Array = new Uint8Array(0)): Uint8Array {
  const crc = crc32(new Uint8Array([type, ...headerData]));
  const crcBytes = crc32Be(crc);
  return new Uint8Array([HDR, type, ...crcBytes.slice(0, 3), crcBytes[3] ^ 0x20]);
}

function packed32(value: number): Uint8Array {
  const bytes: number[] = [];
  let v = value >>> 0;
  do {
    bytes.unshift(v & 0xff);
    v >>>= 8;
  } while (v > 0);
  return new Uint8Array([bytes.length, ...bytes]);
}

export const zmodem: ProtocolDef = {
  id: 'zmodem',
  name: 'ZMODEM',
  year: 1986,
  blockSize: 'variable',
  check: 'CRC-32',
  description:
    'The heavyweight: sliding windows, resume after a dropped call, multi-file batches, and headers escaped so data can contain anything.',
  deepDive:
    'ZMODEM never sends a bare byte that looks like a control character — <DLE> quoting makes the wire 8-bit clean. Sessions are auto-started by the sender (no receiver polling), and a dropped call can resume mid-file because ZFILE carries the size and a running CRC. The cost: the most machinery of any classic.',
  encode(data, filename) {
    const packets: Packet[] = [
      {
        id: 'zrqinit',
        label: 'ZRQINIT — “send me something”',
        detail: 'Header frame · type 0x01 · no data',
        fields: [
          field('<HDR> 24', 'control', u8(HDR), 'Start of a header frame.'),
          field('type 01', 'number', u8(ZRQINIT), 'ZRQINIT: the receiver asks the sender to begin.'),
          field('CRC-32 (3+1)', 'check', headerFrame(ZRQINIT).slice(2), 'First three CRC bytes plain; the fourth is XORed with 0x20 so it can never look like a header start.'),
        ],
      },
    ];

    const fileInfo = new Uint8Array([
      ...packed32(0), // LTYPE: regular file
      ...packed32(0), // LFLAGS
      ...packed32(0o644), // LMODE
      ...packed32(0), // LTIME (DOS timestamp, omitted here)
      ...packed32(data.length), // LSIZE
      ...packed32(0), // LCRC
    ]);
    const zfileData = new Uint8Array([...ascii(filename), 0, ...fileInfo]);
    packets.push({
      id: 'zfile',
      label: 'ZFILE — “here comes a file”',
      detail: `"${filename}" · ${data.length} bytes · packed file info`,
      fields: [
        field('<HDR> 24', 'control', u8(HDR), 'Start of a header frame.'),
        field('type 05', 'number', u8(ZFILE), 'ZFILE announces one file before its data.'),
        field('CRC-32 (3+1)', 'check', headerFrame(ZFILE, zfileData).slice(2), 'CRC over type + header data.'),
        field('filename', 'meta', ascii(filename), 'NUL-terminated name — the file arrives with its identity attached.'),
        field('NUL', 'meta', u8(0), 'Terminates the filename.'),
        field('file info', 'meta', fileInfo, 'Six packed-binary fields: type, flags, mode, time, size, CRC. The size enables resume.'),
      ],
    });

    if (data.length > 0) chunk(data, 1024).forEach((raw, index) => {
      const escaped = escapeAll(raw);
      const dataCrc = crc32(raw);
      packets.push({
        id: `zdata-${index + 1}`,
        label: `ZDATA ${index + 1}${chunk(data, 1024).length > 1 ? ` of ${chunk(data, 1024).length}` : ''}`,
        detail: `${raw.length} B data${escaped.length !== raw.length ? ` · escaped to ${escaped.length} B` : ''} · CRC-32`,
        fields: [
          field('<HDR> 24', 'control', u8(HDR), 'Start of a header frame.'),
          field('type 08', 'number', u8(ZDATA), 'ZDATA: file bytes follow this header.'),
          field('CRC-32 (3+1)', 'check', headerFrame(ZDATA).slice(2), 'CRC over the header only — the data has its own CRC below.'),
          field('data', 'data', escaped, escaped.length !== raw.length ? 'Bytes that look like control characters are quoted with <DLE> (0x2A).' : 'No control bytes to quote, so the data goes through verbatim.'),
          field('ZDATA_END 18', 'control', u8(ZDATA_END), 'Marks the end of this data packet.'),
          field('CRC-32', 'check', escapeAll(crc32Be(dataCrc)), 'CRC-32 of the raw (unescaped) data, itself escaped.'),
        ],
      });
    });

    packets.push(
      {
        id: 'zeof',
        label: 'ZEOF — “that was the whole file”',
        detail: 'Header frame · type 0x04',
        fields: [
          field('<HDR> 24', 'control', u8(HDR), 'Start of a header frame.'),
          field('type 04', 'number', u8(ZEOF), 'ZEOF: end of this file, with the total byte count in the header data.'),
          field('size', 'meta', packed32(data.length), 'Total bytes received — the receiver verifies its count against this.'),
          field('CRC-32 (3+1)', 'check', headerFrame(ZEOF, packed32(data.length)).slice(2), 'CRC over type + header data.'),
        ],
      },
      {
        id: 'zfin',
        label: 'ZFIN — “session complete”',
        detail: 'Header frame · type 0x09',
        fields: [
          field('<HDR> 24', 'control', u8(HDR), 'Start of a header frame.'),
          field('type 09', 'number', u8(ZFIN), 'ZFIN ends the session; the sender ACKs with ZFIN, then both sides go quiet.'),
          field('CRC-32 (3+1)', 'check', headerFrame(ZFIN).slice(2), 'CRC over the header type.'),
        ],
      },
    );
    return packets;
  },
};