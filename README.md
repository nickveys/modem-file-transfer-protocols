# MODEM LAB

Drop a file on the page and watch classic modem file-transfer protocols —
XMODEM, XMODEM-CRC, XMODEM-1K, YMODEM, ZMODEM, and Kermit — frame it for
transmission. Real byte-accurate encoders, a packet-by-packet inspector, a
head-to-head overhead comparison, and an animated simulated wire session
(handshakes, ACKs, NAKs, retransmits). Everything runs client-side; files
never leave the browser.

Live site: https://nickveys.github.io/modem-file-transfer-protocols/

## Development

Node is pinned via mise (`.mise/config.toml`, Node 26.14.0).

```sh
npm ci
npm run dev      # local dev server
npm test         # vitest
npm run build    # typecheck + production build into dist/
```

## Layout

- `src/protocols/` — shared `Field`/`Packet` model, CRC/checksum utilities,
  and one encoder per protocol family (`xmodem`, `ymodem`, `zmodem`, `kermit`).
  Each encoder returns annotated packets; the UI renders fields, hex, and
  explanations from that model. Tests cover framing, CRC golden values,
  escaping, and sequencing.
- `src/session/` — deterministic simulated transports (`simulate.ts`) with
  clean / bit-flip / lost-packet / NAK-storm scenarios.
- `src/components/` — drop zone, protocol cards, packet breakdown + inspector,
  comparison bars, animated wire stage and log.
- `src/data/samples.ts` — built-in sample files (text and all-256-bytes binary).

## Fidelity notes

Encoders are spec-faithful where it matters for teaching: XMODEM-CRC covers
the block number plus padded data (high byte first), YMODEM block 0 carries
filename + decimal length, ZMODEM header frames use the 3-plain/1-XORed
CRC-32 scheme with `<DLE>` escaping, and Kermit uses a length byte, sequence
numbers, and CRC-16 low byte first. ZMODEM's ZFILE file-info uses a
length-prefixed packed-binary simplification documented in `zmodem.ts`.

Transport is simulated, not real: there is no serial port, modem, or network
involved. The wire animation replays scripted scenarios over the real packet
sequences produced by the encoders.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml` (GitHub Pages via
Vite's relative `base: './'`), and `unit-tests.yml` runs the test suite on
pushes and pull requests. `actions.lock` is generated with
`gh actions-lock` — do not hand-edit it.

## Adding a protocol

1. Implement `encode(data, filename): Packet[]` in `src/protocols/` using the
   `field()` helper, with a plain-language note per field.
2. Register it in `src/protocols/index.ts` and add a handshake entry in
   `src/session/simulate.ts`.
3. Add tests for framing and any check-value quirks.
