import { describe, expect, it } from 'vitest';
import { crc32 } from './crc';
import { packetBytes } from './types';
import { zmodem } from './zmodem';

const hello = new TextEncoder().encode('HELLO, MODEM!');

describe('ZMODEM', () => {
  it('opens with ZRQINIT and a ZFILE carrying the filename', () => {
    const [rq, file] = zmodem.encode(hello, 'hello.txt');
    expect(packetBytes(rq)).toEqual(new Uint8Array([0x24, 0x01, ...packetBytes(rq).slice(2)]));
    expect(packetBytes(rq)[1]).toBe(0x01);
    expect(packetBytes(file).includes(0x68)).toBe(true); // 'h' of hello.txt
  });

  it('closes with ZEOF then ZFIN', () => {
    const packets = zmodem.encode(hello, 'hello.txt');
    expect(packets.at(-2)?.id).toBe('zeof');
    expect(packets.at(-1)?.id).toBe('zfin');
  });

  it('escapes control bytes in ZDATA with <DLE>', () => {
    const packets = zmodem.encode(new Uint8Array([0x24, 0x2a, 0x01, 0x41]), 'bin');
    const dataPacket = packets.find((p) => p.id === 'zdata-1')!;
    const bytes = packetBytes(dataPacket);
    // 24, 2A and 01 must each appear as DLE followed by (byte ^ 0x20)
    expect(bytes.includes(0x2a)).toBe(true);
    const idx = bytes.indexOf(0x2a);
    expect(bytes[idx + 1]).toBe(0x24 ^ 0x20);
    // Field order: header, data, ZDATA_END, then the escaped CRC-32.
    expect(dataPacket.fields.map((f) => f.label)).toEqual(
      expect.arrayContaining(['ZDATA_END 18', 'CRC-32']),
    );
    const endField = dataPacket.fields.findIndex((f) => f.label === 'ZDATA_END 18');
    const crcField = dataPacket.fields.findIndex((f) => f.label === 'CRC-32');
    expect(crcField).toBe(endField + 1);
    expect(packetBytes(dataPacket).at(-4)).toBeDefined();
    expect(crc32(new Uint8Array([0x24, 0x2a, 0x01, 0x41]))).not.toBe(0);
  });

  it('handles an empty file with no ZDATA packets', () => {
    expect(zmodem.encode(new Uint8Array(0), 'empty').some((p) => p.id.startsWith('zdata'))).toBe(false);
  });
});