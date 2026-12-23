import { motion } from 'motion/react';
import type { WireEvent } from '../session/simulate';

interface Props {
  current: WireEvent | null;
  reducedMotion: boolean;
}

const KIND_COLOR: Record<WireEvent['kind'], string> = {
  handshake: '#fbbf24',
  send: '#4ade80',
  ack: '#4ade80',
  nak: '#f87171',
  timeout: '#fb923c',
  done: '#38bdf8',
  abort: '#f87171',
};

export default function WireStage({ current, reducedMotion }: Props) {
  const left = current && (current.from === 'sender' || current.from === 'system');
  const color = current ? KIND_COLOR[current.kind] : '#64748b';
  return (
    <div className="wire-stage" aria-live="polite" aria-label="Animated wire diagram">
      <div className="endpoint">
        <span className="endpoint-icon">💾</span>
        <span>SENDER</span>
        <small>your machine</small>
      </div>
      <div className="wire-line">
        <div className="wire-track" />
        {current && (
          reducedMotion ? (
            <span className="packet-dot static" style={{ background: color, color: '#0b1220' }}>● {current.label}</span>
          ) : (
            <motion.span
              key={current.label + current.kind}
              className="packet-dot"
              style={{ background: color, color: '#0b1220' }}
              initial={{ left: left ? '8%' : '92%', opacity: 0, scale: 0.6 }}
              animate={{ left: left ? '92%' : '8%', opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: 'easeInOut' }}
            >
              ● {current.label}
            </motion.span>
          )
        )}
      </div>
      <div className="endpoint">
        <span className="endpoint-icon">📟</span>
        <span>RECEIVER</span>
        <small>the BBS</small>
      </div>
      <p className="wire-status">
        {current ? <><strong style={{ color }}>{current.label}</strong> — {current.detail}</> : 'Press play to watch the packets fly.'}
      </p>
    </div>
  );
}