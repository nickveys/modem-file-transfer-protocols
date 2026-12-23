import { crc16Be, crc16Ccitt } from './crc';
import { ascii, bytesOf, chunk, field, type Packet, type ProtocolDef, u8 } from './types';

const SOH = 0x01;
const STX = 0x02;

/**
 * YMODEM: XMODEM-1K plus a block-0 "batch header" carrying the filename
 * and exact byte length, padded with NUL bytes, followed by 1,024-byte
 * data blocks (block 1, 2, …) and a final all-NUL block 0. Because the
 * length is known up front, data blocks need no padding guesswork —
 * the last one is padded with Ctrl-Z as usual.
 */
export const ymodem: ProtocolDef = {
  id: 'ymodem',
  name: 'YMODEM',
  year: 1985,
  blockSize: '1,024 B',
  check: 'CRC-16',
  description:
    'XMODEM-1K, grown up: a batch header block carries the filename and length, so a directory of files can ride one session.',
  deepDive:
    'Block 0 is the whole trick: "filename NUL space decimal-size NUL", NUL-padded to 128 bytes. The receiver now knows exactly how many bytes to expect, so a short final block is unambiguous. A trailing all-NUL block 0 ends the batch — send another header for the next file, or a bare EOT to stop.',
  encode(data, filename) {
    const packets: Packet[] = [];

    const headerText = ascii(`${filename}\0 ${data.length}\0`);
    const headerPayload = new Uint8Array(128);
    headerPayload.set(headerText.slice(0, 128));
    packets.push({
      id: 'header',
      label: 'Block 0 — batch header',
      detail: `"${filename}" · ${data.length} bytes · CRC-16`,
      fields: [
        field('SOH 01', 'control', u8(SOH), 'Header block: SOH signals a 128-byte block, even though data blocks use STX.'),
        field('block №', 'number', u8(0), 'Block 0 is reserved for the header.'),
        field('complement', 'number', u8(0xff), 'Complement of 0 is 0xFF.'),
        field('filename + size', 'meta', headerPayload.slice(0, headerText.length), 'Filename, NUL, space, decimal byte length, NUL — the manifest for the whole transfer.'),
        field(`NUL padding ×${128 - headerText.length}`, 'pad', headerPayload.slice(headerText.length), 'NULs fill the block; they carry no meaning.'),
        field('CRC-16', 'check', crc16Be(crc16Ccitt(bytesOf(u8(0), headerPayload))), 'CRC over block number + header payload.'),
      ],
    });

    if (data.length > 0) chunk(data, 1024).forEach((raw, index) => {
      const blockNo = (index + 1) & 0xff;
      const payload = new Uint8Array(1024);
      payload.set(raw);
      const padCount = 1024 - raw.length;
      if (padCount > 0) payload.fill(0x1a, raw.length);
      const fields = [
        field('STX 02', 'control', u8(STX), '1,024-byte data block.'),
        field('block №', 'number', u8(blockNo), 'Data blocks are numbered from 1.'),
        field('complement', 'number', u8((~blockNo) & 0xff), 'Bitwise NOT of the block number.'),
      ];
      if (raw.length > 0) fields.push(field('data', 'data', raw.slice(), 'Your file bytes, verbatim.'));
      if (padCount > 0) fields.push(field(`padding ×${padCount}`, 'pad', payload.slice(raw.length), 'Ctrl-Z padding on the last block only — the known length makes this safe to strip.'));
      fields.push(field('CRC-16', 'check', crc16Be(crc16Ccitt(bytesOf(u8(blockNo), payload))), 'CRC over block number + data.'));
      packets.push({
        id: `block-${blockNo}`,
        label: `Block ${index + 1}${packets.length > 1 ? ` of ${chunk(data, 1024).length}` : ''}`,
        detail: `1,024 B payload · CRC-16${padCount ? ` · ${padCount} pad bytes` : ''}`,
        fields,
      });
    });

    const endPayload = new Uint8Array(128);
    packets.push({
      id: 'end',
      label: 'Block 0 — end of batch',
      detail: 'All NULs · CRC-16',
      fields: [
        field('SOH 01', 'control', u8(SOH), 'A block 0 with no filename ends the batch.'),
        field('block №', 'number', u8(0), 'Same shape as the header block.'),
        field('complement', 'number', u8(0xff), 'Complement of 0.'),
        field('NULs ×128', 'pad', endPayload, 'An empty header tells the receiver: no more files in this batch.'),
        field('CRC-16', 'check', crc16Be(crc16Ccitt(bytesOf(u8(0), endPayload))), 'CRC over block number + payload.'),
      ],
    });
    return packets;
  },
};