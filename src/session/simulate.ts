import type { Packet, ProtocolDef } from '../protocols/types';

export type ScenarioId = 'clean' | 'corrupt' | 'drop' | 'nak-storm';

export const SCENARIOS: { id: ScenarioId; label: string; blurb: string }[] = [
  { id: 'clean', label: 'Clean line', blurb: 'Every packet lands first try.' },
  { id: 'corrupt', label: 'Bit flip', blurb: 'One packet arrives garbled — the check byte catches it.' },
  { id: 'drop', label: 'Lost packet', blurb: 'A packet vanishes; the sender times out and resends.' },
  { id: 'nak-storm', label: 'NAK storm', blurb: 'The receiver keeps rejecting — watch the retry budget run out.' },
];

export type WireEventKind = 'handshake' | 'send' | 'ack' | 'nak' | 'timeout' | 'done' | 'abort';

export interface WireEvent {
  kind: WireEventKind;
  /** Who sends it: 'sender', 'receiver', or 'system' (timeout/done). */
  from: 'sender' | 'receiver' | 'system';
  label: string;
  detail: string;
  /** Packet involved, when any — used to highlight the wire stage. */
  packetId?: string;
}

const HANDSHAKES: Record<string, [string, string][]> = {
  'xmodem-128': [['receiver', 'Receiver sends NAK (15h)'], ['sender', 'Sender answers with Block 1']],
  'xmodem-128-crc': [['receiver', 'Receiver sends “C” (requesting CRC mode)'], ['sender', 'Sender answers with Block 1']],
  'xmodem-1024-crc': [['receiver', 'Receiver sends “C” (requesting CRC mode)'], ['sender', 'Sender answers with Block 1']],
  ymodem: [['receiver', 'Receiver sends “C” (requesting CRC mode)'], ['sender', 'Sender answers with Block 0 (header)']],
  zmodem: [['sender', 'Sender sends ZRQINIT (request initialization)'], ['receiver', 'Receiver sends ZRINIT']],
  kermit: [['receiver', 'Receiver sends ENQ (attention)'], ['sender', 'Sender answers with SNA']],
};

export function simulate(protocol: ProtocolDef, packets: Packet[], scenario: ScenarioId): WireEvent[] {
  const events: WireEvent[] = [];
  for (const [from, label] of HANDSHAKES[protocol.id] ?? [['receiver', 'Receiver invites the sender']]) {
    events.push({ kind: 'handshake', from: from as WireEvent['from'], label, detail: 'Negotiating the protocol before any file bytes move.' });
  }

  const corruptAt = scenario === 'corrupt' ? Math.min(1, packets.length - 1) : -1;
  const dropAt = scenario === 'drop' ? Math.min(2, packets.length - 1) : -1;
  const stormAt = scenario === 'nak-storm' ? Math.min(1, packets.length - 1) : -1;

  let aborted = false;
  for (let i = 0; i < packets.length && !aborted; i++) {
    const packet = packets[i];
    events.push({ kind: 'send', from: 'sender', label: packet.label, detail: packet.detail, packetId: packet.id });
    if (i === stormAt) {
      for (let attempt = 1; attempt <= 3; attempt++) {
        events.push({ kind: 'nak', from: 'receiver', label: `NAK — retry ${attempt}/3`, detail: 'Receiver rejects the packet again. Each protocol gives up after its own limit of retries.', packetId: packet.id });
        if (attempt < 3) events.push({ kind: 'send', from: 'sender', label: `${packet.label} (resend)`, detail: packet.detail, packetId: packet.id });
      }
      events.push({ kind: 'abort', from: 'system', label: 'Transfer aborted', detail: 'Retry limit reached. Real senders would hang up here — the file stays incomplete.', packetId: packet.id });
      aborted = true;
    }
    if (aborted) continue;
    if (i === corruptAt) {
      events.push({ kind: 'nak', from: 'receiver', label: 'NAK — bad check', detail: 'A bit flipped in transit. The checksum/CRC disagrees, so the packet is thrown away.', packetId: packet.id });
      events.push({ kind: 'send', from: 'sender', label: `${packet.label} (resend)`, detail: packet.detail, packetId: packet.id });
    }
    if (i === dropAt) {
      events.push({ kind: 'timeout', from: 'system', label: 'Timeout — no reply', detail: 'The packet never arrived and no ACK came back. The sender assumes the worst and resends.', packetId: packet.id });
      events.push({ kind: 'send', from: 'sender', label: `${packet.label} (resend)`, detail: packet.detail, packetId: packet.id });
    }
    events.push({ kind: 'ack', from: 'receiver', label: 'ACK — got it', detail: 'Check passed. The receiver asks for the next packet.', packetId: packet.id });
  }

  if (scenario !== 'nak-storm') {
    events.push({ kind: 'done', from: 'system', label: 'Transfer complete', detail: `${packets.length} packets, zero errors left standing. The file on disk matches the original byte for byte.` });
  }
  return events;
}