import { wireBytes } from '../protocols/index';
import type { Packet, ProtocolDef } from '../protocols/types';

interface Props {
  encodings: { protocol: ProtocolDef; packets: Packet[] }[];
  checked: Set<string>;
  fileSize: number;
}

export default function Comparison({ encodings, checked, fileSize }: Props) {
  const rows = encodings
    .filter((e) => checked.has(e.protocol.id))
    .map((e) => ({ ...e, total: wireBytes(e.packets) }))
    .sort((a, b) => a.total - b.total);
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.total), fileSize);

  return (
    <section className="panel" aria-label="Head-to-head comparison">
      <h2>Head-to-head: wire bytes for your file</h2>
      <p className="muted">Same file, {fileSize.toLocaleString()} bytes. Shorter bar = leaner framing. The file itself is the dotted line.</p>
      <div className="bars">
        {rows.map((r) => (
          <div key={r.protocol.id} className="bar-row">
            <span className="bar-name">{r.protocol.name}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(r.total / max) * 100}%` }} />
              <div className="bar-fileline" style={{ left: `${(fileSize / max) * 100}%` }} title={`file itself: ${fileSize} B`} />
            </div>
            <span className="bar-value mono">{r.total.toLocaleString()} B · {fileSize > 0 ? ((r.total - fileSize) / fileSize * 100).toFixed(1) : '0'}% overhead</span>
          </div>
        ))}
      </div>
    </section>
  );
}