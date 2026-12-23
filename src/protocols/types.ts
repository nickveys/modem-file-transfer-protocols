export type FieldKind = 'control' | 'number' | 'data' | 'check' | 'pad' | 'meta';

/** One annotated run of bytes inside a packet. */
export interface Field {
  label: string;
  kind: FieldKind;
  bytes: Uint8Array;
  /** Plain-language explanation shown in the packet inspector. */
  note?: string;
}

export interface Packet {
  id: string;
  /** Short heading, e.g. "Block 1 of 2". */
  label: string;
  /** One-line summary for the collapsed row. */
  detail: string;
  fields: Field[];
}

export interface ProtocolDef {
  id: string;
  name: string;
  year: number;
  blockSize: string;
  check: string;
  /** One-line story for the protocol card. */
  description: string;
  /** "Why this exists" deep-dive copy. */
  deepDive: string;
  encode(data: Uint8Array, filename: string): Packet[];
}

export function field(label: string, kind: FieldKind, bytes: Uint8Array, note?: string): Field {
  return { label, kind, bytes, note };
}

export function bytesOf(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function u8(...values: number[]): Uint8Array {
  return Uint8Array.from(values);
}

export function ascii(text: string): Uint8Array {
  return Uint8Array.from(text, (ch) => ch.charCodeAt(0) & 0xff);
}

export function packetBytes(packet: Packet): Uint8Array {
  return bytesOf(...packet.fields.map((f) => f.bytes));
}

export function hexByte(b: number): string {
  return b.toString(16).toUpperCase().padStart(2, '0');
}

export function hexDump(bytes: Uint8Array, perRow = 16): string {
  const rows: string[] = [];
  for (let i = 0; i < bytes.length; i += perRow) {
    rows.push([...bytes.slice(i, i + perRow)].map(hexByte).join(' '));
  }
  return rows.join('\n');
}

/** ASCII rendering where printable bytes show as-is, others as '.'. */
export function asciiView(bytes: Uint8Array): string {
  return [...bytes].map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
}

export function chunk(data: Uint8Array, size: number): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let i = 0; i < data.length; i += size) out.push(data.slice(i, i + size));
  return out.length === 0 ? [new Uint8Array(0)] : out;
}