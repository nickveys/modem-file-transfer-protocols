import { useEffect, useMemo, useState } from 'react';
import Comparison from './components/Comparison';
import DropZone from './components/DropZone';
import PacketBreakdown from './components/PacketBreakdown';
import ProtocolList from './components/ProtocolList';
import WireLog from './components/WireLog';
import WireStage from './components/WireStage';
import { SAMPLES } from './data/samples';
import { usePlayback, useReducedMotion } from './hooks/usePlayback';
import { encodeAll } from './protocols/index';
import { SCENARIOS, simulate, type ScenarioId } from './session/simulate';

interface CurrentFile {
  name: string;
  data: Uint8Array;
}

export default function App() {
  const [current, setCurrent] = useState<CurrentFile>(() => ({ name: SAMPLES[0].name, data: SAMPLES[0].data }));
  const [selectedId, setSelectedId] = useState('xmodem-128-crc');
  const [checked, setChecked] = useState<Set<string>>(() => new Set(['xmodem-128', 'xmodem-128-crc', 'xmodem-1024-crc', 'ymodem', 'zmodem', 'kermit']));
  const [scenario, setScenario] = useState<ScenarioId>('clean');
  const reducedMotion = useReducedMotion();

  const encodings = useMemo(() => encodeAll(current.data, current.name), [current]);
  const selected = encodings.find((e) => e.protocol.id === selectedId) ?? encodings[0];
  const events = useMemo(
    () => simulate(selected.protocol, selected.packets, scenario),
    [selected, scenario],
  );

  const playback = usePlayback(events.length, reducedMotion);
  // Reset playback whenever the file, protocol, or scenario changes.
  useEffect(() => playback.reset(), [current.name, selectedId, scenario]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCheck = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <main className="app">
      <header className="hero">
        <p className="hero-eyebrow">📠 MODEM LAB · EST. 1977</p>
        <h1>Drop a file. Watch the classics frame it.</h1>
        <p className="hero-sub">
          XMODEM, YMODEM, ZMODEM and Kermit moved the world’s files over noisy phone lines —
          one packet at a time, waiting for an ACK. This lab encodes your file with real
          protocol logic and lets you watch it travel.
        </p>
      </header>

      <DropZone onFile={(name, data) => setCurrent({ name, data })} currentName={current.name} />

      <ProtocolList
        encodings={encodings}
        fileSize={current.data.length}
        selectedId={selectedId}
        checked={checked}
        onSelect={setSelectedId}
        onToggleCheck={toggleCheck}
      />

      <Comparison encodings={encodings} checked={checked} fileSize={current.data.length} />

      <PacketBreakdown protocol={selected.protocol} packets={selected.packets} fileSize={current.data.length} />

      <section className="panel deep-dive">
        <h2>Why {selected.protocol.name} exists</h2>
        <p>{selected.protocol.deepDive}</p>
      </section>

      <section className="panel" aria-label="Simulated session">
        <h2>🎬 Simulated session — {selected.protocol.name}</h2>
        <p className="muted">
          Handshakes, ACKs, NAKs and retransmits, scripted deterministically. The packets
          above are real; the phone line is not.
        </p>
        <div className="scenario-row" role="group" aria-label="Scenario">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip${scenario === s.id ? ' active' : ''}`}
              title={s.blurb}
              onClick={() => setScenario(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <WireStage current={events[playback.index - 1] ?? null} reducedMotion={reducedMotion} />
        <div className="controls">
          <button type="button" className="btn" onClick={playback.play} disabled={playback.playing}>▶ Play</button>
          <button type="button" className="btn" onClick={playback.pause} disabled={!playback.playing}>⏸ Pause</button>
          <button type="button" className="btn" onClick={playback.step} disabled={playback.index >= events.length}>⏭ Step</button>
          <button type="button" className="btn" onClick={playback.restart}>↺ Restart</button>
          <span className="muted">{playback.index} / {events.length} events</span>
        </div>
        <WireLog events={events} visibleCount={playback.index} />
      </section>

      <footer>
        <p>Everything runs in your browser — no file ever leaves this page. Built with real encoders; transport is a friendly simulation.</p>
      </footer>
    </main>
  );
}