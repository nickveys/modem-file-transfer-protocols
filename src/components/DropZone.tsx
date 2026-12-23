import { useRef, useState } from 'react';
import { MAX_FILE_BYTES, SAMPLES } from '../data/samples';

interface Props {
  onFile: (name: string, data: Uint8Array) => void;
  currentName: string;
}

export default function DropZone({ onFile, currentName }: Props) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      setError(`“${file.name}” is ${(file.size / 1024).toFixed(0)} KiB — the lab caps files at 256 KiB so every packet fits on screen.`);
      return;
    }
    setError(null);
    onFile(file.name, new Uint8Array(await file.arrayBuffer()));
  }

  return (
    <section className="panel dropzone-panel" aria-label="Drop a file">
      <div
        className={`dropzone${dragging ? ' dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <p className="dropzone-title">📥 Drop a file here</p>
        <p className="dropzone-sub">
          or click to browse · up to 256 KiB · stays in your browser
        </p>
        <p className="dropzone-current">Now framing: <strong>{currentName}</strong></p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="samples">
        <span className="samples-label">…or try a sample:</span>
        {SAMPLES.map((s) => (
          <button key={s.name} type="button" className="chip" title={s.blurb} onClick={() => onFile(s.name, s.data)}>
            {s.name}
          </button>
        ))}
      </div>
    </section>
  );
}