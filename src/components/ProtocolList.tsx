import { PROTOCOLS, wireBytes } from '../protocols/index';
import type { Packet } from '../protocols/types';

interface Props {
  encodings: { protocol: (typeof PROTOCOLS)[number]; packets: Packet[] }[];
  fileSize: number;
  selectedId: string;
  checked: Set<string>;
  onSelect: (id: string) => void;
  onToggleCheck: (id: string) => void;
}

export default function ProtocolList({ encodings, fileSize, selectedId, checked, onSelect, onToggleCheck }: Props) {
  return (
    <section aria-label="Protocols">
      <h2 className="section-title">The classics</h2>
      <p className="muted section-sub">
        Click a card to inspect it in the packet breakdown below. Tick the boxes to compare wire sizes head-to-head.
      </p>
      <div className="card-grid">
        {encodings.map(({ protocol, packets }) => {
          const total = wireBytes(packets);
          const overhead = fileSize > 0 ? ((total - fileSize) / fileSize) * 100 : 0;
          return (
            <article key={protocol.id} className={`card${selectedId === protocol.id ? ' selected' : ''}`}>
              <header>
                <h3>{protocol.name}</h3>
                <span className="year">{protocol.year}</span>
              </header>
              <p>{protocol.description}</p>
              <dl className="card-specs">
                <div><dt>Block</dt><dd>{protocol.blockSize}</dd></div>
                <div><dt>Check</dt><dd>{protocol.check}</dd></div>
                <div><dt>Packets</dt><dd>{packets.length}</dd></div>
                <div><dt>Wire</dt><dd>{total.toLocaleString()} B ({overhead.toFixed(0)}% overhead)</dd></div>
              </dl>
              <footer>
                <button type="button" className="btn" onClick={() => onSelect(protocol.id)}>
                  {selectedId === protocol.id ? '✓ Inspecting' : 'Inspect packets'}
                </button>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={checked.has(protocol.id)}
                    onChange={() => onToggleCheck(protocol.id)}
                  />
                  Compare
                </label>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}