import { crc16Ccitt, crc16Le } from './crc';
import { ascii, bytesOf, chunk, field, type Packet, type ProtocolDef, u8 } from './types';

const SOH = 0x01;
const MAX_DATA = 92; // default: length byte counts type+seq+data+CRC (max 94)

/**
 * Kermit (Columbia, 1981): built for hostile phone lines. Packets are
 * short and self-describing: SOH, length, type, sequence, data, CRC.
 * Types: F (file header: name + size), D (data), Z (end of file),
 * E (end of transmission). The CRC is CRC-16 (poly 0x1021, init 0xFFFF)
 * over type, sequence and data, sent low byte first.
 */
function kermitPacket(
  id: string,
  label: string,
  type: string,
  seq: number,
  data: Uint8Array,
): Packet {
  const body = new Uint8Array([type.charCodeAt(0), seq, ...data]);
  const length = body.length + 2; // +2 for the CRC that follows
  const crc = crc16Ccitt(body);
  return {
    id,
    label,
    detail: `type ${type} · seq ${seq} · ${data.length} B data`,
    fields: [
      field('SOH 01', 'control', u8(SOH), 'Start of packet.'),
      field('length', 'number', u8(length), 'Counts every byte after this one: type + sequence + data + CRC.'),
      field(`type ${type}`, 'control', u8(type.charCodeAt(0)), type === 'F' ? 'F: file header — name and size ride with the first packet.' : type === 'D' ? 'D: data packet.' : type === 'Z' ? 'Z: end of file.' : 'E: end of transmission.'),
      field('seq', 'number', u8(seq), 'Sequence number, wrapping after 9. Lets the receiver spot a duplicated packet.'),
      ...(data.length > 0 ? [field('data', 'data', data.slice(), 'File bytes for D; "name size" for F.')] : []),
      field('CRC-16', 'check', crc16Le(crc), 'CRC over type + sequence + data, low byte first.'),
    ],
  };
}

export const kermit: ProtocolDef = {
  id: 'kermit',
  name: 'Kermit',
  year: 1981,
  blockSize: '≤94 B',
  check: 'CRC-16',
  description:
    'Built for hostile phone lines: short packets, a length byte, and per-packet sequencing so one bad packet doesn’t kill the transfer.',
  deepDive:
    'Kermit’s length byte is its superpower: when a packet is corrupted the receiver knows exactly where the next one starts, so it can resynchronize instead of losing the session. The F packet also carries the filename and byte count up front, like YMODEM’s block 0 — but arrived at independently.',
  encode(data, filename) {
    const packets: Packet[] = [];
    let seq = 0;
    const nextSeq = () => (seq = (seq + 1) % 10);
    packets.push(kermitPacket('header', 'F — file header', 'F', seq, ascii(`${filename} ${data.length}`)));
    if (data.length > 0) chunk(data, MAX_DATA).forEach((raw, index) => {
      packets.push(kermitPacket(`data-${index + 1}`, `D — data ${index + 1}`, 'D', nextSeq(), raw));
    });
    packets.push(kermitPacket('eof', 'Z — end of file', 'Z', nextSeq(), new Uint8Array(0)));
    packets.push(kermitPacket('eot', 'E — end of transmission', 'E', nextSeq(), new Uint8Array(0)));
    return packets;
  },
};