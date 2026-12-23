import { useCallback, useEffect, useRef, useState } from 'react';

export function useReducedMotion(): boolean {
  const [reduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return reduced;
}

/** Plays a list of wire events one step at a time. */
export function usePlayback(eventCount: number, reducedMotion: boolean) {
  const [index, setIndex] = useState(0); // events visible so far
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clear, [clear]);

  useEffect(() => {
    if (!playing) return;
    if (index >= eventCount) {
      setPlaying(false);
      return;
    }
    timer.current = window.setInterval(
      () => setIndex((i) => Math.min(eventCount, i + 1)),
      reducedMotion ? 40 : 750,
    );
    return clear;
  }, [playing, index, eventCount, reducedMotion, clear]);

  const reset = useCallback(() => {
    clear();
    setPlaying(false);
    setIndex(0);
  }, [clear]);

  const play = useCallback(() => {
    if (index >= eventCount) setIndex(0);
    setPlaying(true);
  }, [index, eventCount]);

  return { index, playing, play, pause: () => setPlaying(false), reset, step: () => setIndex((i) => Math.min(eventCount, i + 1)), restart: reset };
}