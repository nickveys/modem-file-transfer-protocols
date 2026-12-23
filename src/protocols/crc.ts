/**
 * Check functions used by the classic protocols.
 *
 * CRC-16-CCITT ("false" variant): poly 0x1021, init 0xFFFF, no reflection,
 * no final XOR. Used by XMODEM-CRC, YMODEM, XMODEM-1K and Kermit
 * (Kermit transmits the low byte first).
 * CRC-32: IEEE 802.3 polynomial, init 0xFFFFFFFF, reflected, final XOR.
 * Used by ZMODEM.
 */

/** Sum of bytes modulo 256 — the original XMODEM check. */
export function byteChecksum(data: Uint8Array): number {
  let sum = 0;
  for (const b of data) sum = (sum + b) & 0xff;
  return sum;
}

export function crc16Ccitt(data: Uint8Array, init = 0xffff): number {
  let crc = init;
  for (const b of data) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export function crc16Be(crc: number): Uint8Array {
  return Uint8Array.from([(crc >> 8) & 0xff, crc & 0xff]);
}

export function crc16Le(crc: number): Uint8Array {
  return Uint8Array.from([crc & 0xff, (crc >> 8) & 0xff]);
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of data) crc = CRC32_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function crc32Be(crc: number): Uint8Array {
  return Uint8Array.from([(crc >>> 24) & 0xff, (crc >>> 16) & 0xff, (crc >>> 8) & 0xff, crc & 0xff]);
}