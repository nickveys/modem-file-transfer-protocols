import { asciiView, hexByte, type Field, type Packet } from '../protocols/types';

function preview(field: Field): string {
  if (field.bytes.length <= 24) return [...field.bytes].map(hexByte).join(' ');
  return `${[...field.bytes.slice(0, 12)].map(hexByte).join(' ')} … ${[...field.bytes.slice(-4)].map(hexByte).join(' ')}`;
}

export default function PacketInspector({ packet }: { packet: Packet }) {
  return (
    <div className="inspector">
      <h3>{packet.label}</h3>
      <p className="muted">{packet.detail}</p>
      <table className="field-table">
        <thead>
          <tr><th>Field</th><th>Bytes</th><th>ASCII</th><th>What it does</th></tr>
        </thead>
        <tbody>
          {packet.fields.map((f, i) => (
            <tr key={`${f.label}-${i}`} className={`kind-${f.kind}`}>
              <td className="field-name">{f.label}</td>
              <td className="mono">{preview(f)}</td>
              <td className="mono muted">{asciiView(f.bytes.slice(0, 24))}</td>
              <td>{f.note ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}