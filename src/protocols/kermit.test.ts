import { describe, expect, it } from 'vitest';
import { crc16Ccitt } from './crc';
import { packetBytes } from './types';
import { kermit } from './kermit';

const hello = new TextEncoder().encode('HELLO, MODEM!');

describe('Kermit', () => {
  it('sends F header, D data, Z and E packets', () => {
    const packets = kermit.encode(hello, 'hello.txt');
    expect(packets.map((p) => p.id)).toEqual(['header', 'data-1', 'eof', 'eot']);
    const header = packetBytes(packets[0]);
    expect(header[0]).toBe(0x01); // SOH
    expect(header[2]).toBe(0x46); // 'F'
    expect(header.slice(4, 17)).toEqual(new TextEncoder().encode('hello.txt 13'));
  });

  it('length byte counts everything after it', () => {
    for (const packet of kermit.encode(new Uint8Array(200).fill(0x41), 'a.bin')) {
      const bytes = packetBytes(packet);
      expect(bytes[1]).toBe(bytes.length - 2);
    }
  });

  it('CRC is over type + sequence + data, low byte first', () => {
    const packet = kermit.encode(hello, 'hello.txt')[1];
    const bytes = packetBytes(packet);
    const crc = crc16Ccitt(bytes.slice(2, -2));
    expect(bytes.at(-2)).toBe(crc & 0xff);
    expect(bytes.at(-1)).toBe((crc >> 8) & 0xff);
  });

  it('sequences increment and wrap modulo 10', () => {
    const packets = kermit.encode(new Uint8Array(200).fill(1), 'a.bin');
    const seqs = packets.map((p) => packetBytes(p)[3]);
    expect(seqs).toEqual([0, 1, 2, 3, 4, 5]);
  });
});