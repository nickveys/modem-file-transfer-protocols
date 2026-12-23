import { kermit } from './kermit';
import { packetBytes, type Packet, type ProtocolDef } from './types';
import { xmodem1k, xmodem128, xmodemCrc } from './xmodem';
import { ymodem } from './ymodem';
import { zmodem } from './zmodem';

export const PROTOCOLS: ProtocolDef[] = [xmodem128, xmodemCrc, xmodem1k, ymodem, zmodem, kermit];

export function encodeAll(data: Uint8Array, filename: string): { protocol: ProtocolDef; packets: Packet[] }[] {
  return PROTOCOLS.map((protocol) => ({ protocol, packets: protocol.encode(data, filename) }));
}

/** Total bytes on the wire for one protocol's encoding (packet bytes only;
 *  handshakes and ACKs are shown in the simulated session instead). */
export function wireBytes(packets: Packet[]): number {
  return packets.reduce((n, p) => n + packetBytes(p).length, 0);
}

export { packetBytes } from './types';