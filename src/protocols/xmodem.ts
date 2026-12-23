import { byteChecksum, crc16Be, crc16Ccitt } from './crc';
import { bytesOf, chunk, field, type Packet, type ProtocolDef, u8 } from './types';

const SOH = 0x01;
const STX = 0x02;
const PAD = 0x1a; // Ctrl-Z, the CP/M end-of-file marker

/**
 * XMODEM family: stop-and-wait blocks of 128 or 1,024 bytes.
 * Header: SOH/STX, block number, bitwise complement of the block number.
 * Trailer: one-byte checksum (data only) or CRC-16 over block number + data.
 * The final block is padded with Ctrl-Z; there is no length field, so the
 * receiver strips padding after the last block.
 */
function makeXmodem(blockSize: 128 | 1024, useCrc: boolean): ProtocolDef {
  const start = blockSize === 1024 ? STX : SOH;
  return {
    id: `xmodem-${blockSize}${useCrc ? '-crc' : ''}`,
    name: blockSize === 1024 ? 'XMODEM-1K' : useCrc ? 'XMODEM-CRC' : 'XMODEM',
    year: blockSize === 1024 ? 1981 : useCrc ? 1978 : 1977,
    blockSize: `${blockSize.toLocaleString()} B`,
    check: useCrc ? 'CRC-16' : 'checksum',
    description:
      blockSize === 1024
        ? 'Bigger blocks, same ideas. Fewer handshakes per file — why it felt “fast” on 9,600-baud lines.'
        : useCrc
          ? 'Same shape, stronger check. The 16-bit CRC caught burst errors a checksum missed — and became the template YMODEM copied.'
          : 'The original. Stop-and-wait: one block, wait for ACK, next block. Simple enough to fit in 1970s ROM.',
    deepDive: useCrc
      ? 'CRC-16-CCITT (poly 0x1021, init 0xFFFF) runs over the block number and the data, then travels as two bytes, high byte first. One flipped bit anywhere changes the remainder, so the receiver NAKs and the sender resends. The complement byte is now redundant — but kept for compatibility.'
      : 'The checksum is just the sum of the 128 data bytes, modulo 256. It catches most single-byte errors but can miss two bytes that change in opposite directions — the gap that motivated the CRC variants.',
    encode(data) {
      const blocks = chunk(data, blockSize);
      return blocks.map((raw, index) => {
        const blockNo = (index + 1) & 0xff;
        const payload = new Uint8Array(blockSize);
        payload.set(raw);
        const padCount = blockSize - raw.length;
        if (padCount > 0) payload.fill(PAD, raw.length);
        const fields = [
          field(start === SOH ? 'SOH 01' : 'STX 02', 'control', u8(start), 'Start of header. STX marks a 1,024-byte block; SOH marks 128.'),
          field('block №', 'number', u8(blockNo), 'Sequence number, starting at 1 and wrapping after 255.'),
          field('complement', 'number', u8((~blockNo) & 0xff), 'Bitwise NOT of the block number — a free lie detector: if either byte flipped, the pair no longer complements.'),
        ];
        if (raw.length > 0) {
          fields.push(field('data', 'data', raw.slice(), 'Your file bytes, verbatim.'));
        }
        if (padCount > 0) {
          fields.push(field(`padding ×${padCount}`, 'pad', payload.slice(raw.length), 'Ctrl-Z (0x1A) padding. XMODEM has no length field, so the receiver knows the file ends here because padding follows real data and the next block never arrives.'));
        }
        if (useCrc) {
          fields.push(field('CRC-16', 'check', crc16Be(crc16Ccitt(bytesOf(u8(blockNo), payload))), 'CRC over block number + padded data, high byte first.'));
        } else {
          fields.push(field('checksum', 'check', u8(byteChecksum(payload)), 'Sum of the 128 data bytes, modulo 256.'));
        }
        const packet: Packet = {
          id: `block-${blockNo}`,
          label: `Block ${index + 1}${blocks.length > 1 ? ` of ${blocks.length}` : ''}`,
          detail: `${blockSize} B payload · ${useCrc ? 'CRC-16' : 'checksum'} ${fields.at(-1)?.bytes[0].toString(16).padStart(2, '0')}${useCrc ? fields.at(-1)?.bytes[1].toString(16).padStart(2, '0') : ''}${padCount ? ` · ${padCount} pad bytes` : ''}`,
          fields,
        };
        return packet;
      });
    },
  };
}

export const xmodem128 = makeXmodem(128, false);
export const xmodemCrc = makeXmodem(128, true);
export const xmodem1k = makeXmodem(1024, true);

