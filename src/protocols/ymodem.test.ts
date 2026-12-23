import { describe, expect, it } from 'vitest';
import { packetBytes } from './types';
import { ymodem } from './ymodem';

const hello = new TextEncoder().encode('HELLO, MODEM!');

describe('YMODEM', () => {
  it('starts with a block-0 header carrying filename and size', () => {
    const [header] = ymodem.encode(hello, 'hello.txt');
    const bytes = packetBytes(header);
    expect(bytes.slice(0, 3)).toEqual(new Uint8Array([0x01, 0x00, 0xff]));
    expect(bytes.length).toBe(133); // 3 + 128 + 2
    expect(new TextDecoder().decode(bytes.slice(3, 16))).toBe('hello.txt\0 13');
    expect(bytes[16]).toBe(0); // NUL padding
  });

  it('sends data blocks then an all-NUL end block', () => {
    const packets = ymodem.encode(hello, 'hello.txt');
    expect(packets.map((p) => p.id)).toEqual(['header', 'block-1', 'end']);
    const data = packetBytes(packets[1]);
    expect(data[0]).toBe(0x02); // STX
    expect(data.length).toBe(1029);
    const end = packetBytes(packets[2]);
    expect(end.slice(3, 131).every((b) => b === 0)).toBe(true);
  });

  it('handles an empty file with header + end only', () => {
    expect(ymodem.encode(new Uint8Array(0), 'empty').map((p) => p.id)).toEqual(['header', 'end']);
  });
});