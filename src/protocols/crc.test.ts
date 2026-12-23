import { describe, expect, it } from 'vitest';
import { byteChecksum, crc16Ccitt, crc32 } from './crc';
import { ascii } from './types';

describe('byteChecksum', () => {
  it('sums data bytes modulo 256', () => {
    expect(byteChecksum(ascii('HELLO, MODEM!'))).toBe(0x53); // 851 mod 256
  });
  it('wraps past 255', () => {
    expect(byteChecksum(new Uint8Array([200, 100]))).toBe(44);
  });
});

describe('crc16Ccitt', () => {
  it('matches the standard check value for "123456789"', () => {
    expect(crc16Ccitt(ascii('123456789'))).toBe(0x29b1);
  });
  it('is zero for empty input with zero init', () => {
    expect(crc16Ccitt(new Uint8Array(0), 0)).toBe(0);
  });
});

describe('crc32', () => {
  it('matches the standard check value for "123456789"', () => {
    expect(crc32(ascii('123456789'))).toBe(0xcbf43926);
  });
  it('is zero for empty input', () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});