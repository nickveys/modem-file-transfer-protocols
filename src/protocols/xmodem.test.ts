import { describe, expect, it } from 'vitest';
import { crc16Ccitt } from './crc';
import { packetBytes } from './types';
import { xmodem1k, xmodem128, xmodemCrc } from './xmodem';

const hello = new TextEncoder().encode('HELLO, MODEM!');

describe('XMODEM 128-byte checksum', () => {
  it('frames block 1 as SOH 01 FE + 128 data bytes + checksum', () => {
    const [packet] = xmodem128.encode(hello, 'hello.txt');
    const bytes = packetBytes(packet);
    expect(bytes.length).toBe(132);
    expect(bytes.slice(0, 3)).toEqual(new Uint8Array([0x01, 0x01, 0xfe]));
    expect(bytes.slice(3, 16)).toEqual(hello);
    expect(bytes[16]).toBe(0x1a); // Ctrl-Z padding
    expect(bytes[131]).toBe(0x01); // checksum of padded block (verified by hand)
  });

  it('splits a 200-byte file into two blocks', () => {
    const packets = xmodem128.encode(new Uint8Array(200).fill(0x41), 'a.bin');
    expect(packets).toHaveLength(2);
    expect(packetBytes(packets[1]).slice(0, 3)).toEqual(new Uint8Array([0x01, 0x02, 0xfd]));
  });
});

describe('XMODEM-CRC', () => {
  it('uses CRC-16 over block number + data, high byte first', () => {
    const [packet] = xmodemCrc.encode(hello, 'hello.txt');
    const bytes = packetBytes(packet);
    expect(bytes.length).toBe(133);
    const payload = bytes.slice(3, 131);
    const expected = crc16Ccitt(new Uint8Array([0x01, ...payload]));
    expect(bytes[131]).toBe((expected >> 8) & 0xff);
    expect(bytes[132]).toBe(expected & 0xff);
    expect(expected).toBe(0x179f);
  });
});

describe('XMODEM-1K', () => {
  it('uses STX and a 1,024-byte payload', () => {
    const [packet] = xmodem1k.encode(hello, 'hello.txt');
    const bytes = packetBytes(packet);
    expect(bytes.length).toBe(1029); // 3 header + 1024 payload + 2 CRC
    expect(bytes[0]).toBe(0x02);
    expect(bytes[3]).toBe(0x48); // 'H'
  });
});