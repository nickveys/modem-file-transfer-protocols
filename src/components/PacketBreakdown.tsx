import { useMemo, useState } from 'react';
import { packetBytes, type Packet, type ProtocolDef } from '../protocols/types';
import { wireBytes } from '../protocols/index';
import PacketInspector from './PacketInspector';

const PREVIEW_LIMIT = 12;

interface Props {
  protocol: ProtocolDef;
  packets: Packet[];
  fileSize: number;
}

export default function PacketBreakdown({ protocol, packets, fileSize }: Props) {
  const [selectedId, setSelectedId] = useState(packets[0]?.id);
  const selected = packets.find((p) => p.id === selectedId) ?? packets[0];

  const total = useMemo(() => wireBytes(packets), [packets]);
  const overhead = fileSize > 0 ? ((total - fileSize) / fileSize) * 100 : 0;

  return (
    <section className="panel" aria-label="Packet breakdown">
      <div className="section-head">
        <h2>{protocol.name} — packet breakdown</h2>
        <div className="stats">
          <span><strong>{packets.length}</strong> packets</span>
          <span><strong>{total.toLocaleString()}</strong> wire bytes</span>
          <span><strong>{overhead.toFixed(1)}%</strong> overhead</span>
        </div>
      </div>

      {packets.length === 0 ? (
        <p className="muted">Drop a file to see how {protocol.name} would frame it.</p>
      ) : (
        <>
          <ol className="packet-list">
            {packets.slice(0, PREVIEW_LIMIT).map((packet, i) => (
              <li key={packet.id}>
                <button
                  type="button"
                  className={`packet-row${selected?.id === packet.id ? ' selected' : ''}`}
                  onClick={() => setSelectedId(packet.id)}
                  aria-pressed={selected?.id === packet.id}
                >
                  <span className="packet-num">{i + 1}</span>
                  <span className="packet-label">{packet.label}</span>
                  <span className="packet-detail muted">{packet.detail}</span>
                  <span className="packet-size mono">{packetBytes(packet).length} B</span>
                </button>
              </li>
            ))}
          </ol>
          {packets.length > PREVIEW_LIMIT && (
            <p className="muted">…and {packets.length - PREVIEW_LIMIT} more packets — the pattern repeats.</p>
          )}
          {selected && <PacketInspector packet={selected} />}
          <div className="field-strip" aria-label="First packet, colour-coded by field kind">
            {selected?.fields.map((f, i) => (
              <span key={`${f.label}-${i}`} className={`field-chip kind-${f.kind}`} title={`${f.label}: ${f.bytes.length} byte(s)`}>
                {f.label}
              </span>
            ))}
          </div>
          <p className="muted legend">
            Colour legend: <span className="kind-control">control</span> <span className="kind-number">number</span> <span className="kind-data">data</span> <span className="kind-check">check</span> <span className="kind-pad">padding</span> <span className="kind-meta">meta</span>
          </p>
        </>
      )}
    </section>
  );
}