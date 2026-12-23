import { describe, expect, it } from 'vitest';
import { PROTOCOLS } from '../protocols/index';
import { simulate } from './simulate';

const byId = (id: string) => PROTOCOLS.find((p) => p.id === id)!;
const data = new Uint8Array(300).fill(0x41);

describe('simulate', () => {
  it('clean run handshakes, sends, ACKs, and completes', () => {
    const protocol = byId('xmodem-128-crc');
    const packets = protocol.encode(data, 'a.bin');
    const events = simulate(protocol, packets, 'clean');
    expect(events[0].kind).toBe('handshake');
    expect(events.at(-1)?.kind).toBe('done');
    expect(events.filter((e) => e.kind === 'ack')).toHaveLength(packets.length);
    expect(events.some((e) => e.kind === 'nak')).toBe(false);
  });

  it('corrupt scenario NAKs once and resends', () => {
    const protocol = byId('xmodem-128');
    const events = simulate(protocol, protocol.encode(data, 'a.bin'), 'corrupt');
    expect(events.filter((e) => e.kind === 'nak')).toHaveLength(1);
    expect(events.some((e) => e.label.includes('(resend)'))).toBe(true);
    expect(events.at(-1)?.kind).toBe('done');
  });

  it('drop scenario times out and resends', () => {
    const protocol = byId('kermit');
    const events = simulate(protocol, protocol.encode(data, 'a.bin'), 'drop');
    expect(events.some((e) => e.kind === 'timeout')).toBe(true);
  });

  it('nak-storm exhausts retries and aborts', () => {
    const protocol = byId('ymodem');
    const events = simulate(protocol, protocol.encode(data, 'a.bin'), 'nak-storm');
    expect(events.at(-1)?.kind).toBe('abort');
    expect(events.filter((e) => e.kind === 'nak')).toHaveLength(3);
  });

  it('zmodem opens with ZRQINIT from the sender', () => {
    const protocol = byId('zmodem');
    const events = simulate(protocol, protocol.encode(data, 'a.bin'), 'clean');
    expect(events[0].label).toContain('ZRQINIT');
    expect(events[0].from).toBe('sender');
  });
});