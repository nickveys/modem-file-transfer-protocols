import type { WireEvent } from '../session/simulate';

const ICON: Record<WireEvent['kind'], string> = {
  handshake: '🤝', send: '📦', ack: '✅', nak: '❌', timeout: '⏱️', done: '🎉', abort: '🛑',
};

export default function WireLog({ events, visibleCount }: { events: WireEvent[]; visibleCount: number }) {
  return (
    <ol className="wire-log" aria-label="Wire event log">
      {events.slice(0, visibleCount).map((e, i) => (
        <li key={i} className={`log-${e.kind}`}>
          <span aria-hidden="true">{ICON[e.kind]}</span>{' '}
          <strong>{e.label}</strong>
          <span className="muted"> — {e.detail}</span>
        </li>
      ))}
    </ol>
  );
}