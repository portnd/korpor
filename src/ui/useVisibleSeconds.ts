'use client';
import { useCallback, useEffect, useRef } from 'react';

/** Seconds spent looking at the open question. Stops while the tab is hidden or the learner looks back at another question. */
export function useVisibleSeconds(question: number, away = false): () => number {
  const spent = useRef(0), since = useRef<number | null>(null);
  const read = useCallback(() => spent.current + (since.current === null ? 0 : (performance.now() - since.current) / 1000), []);
  useEffect(() => { spent.current = 0; since.current = null; }, [question]);
  useEffect(() => {
    const sync = (): void => { spent.current = read(); since.current = away || document.hidden ? null : performance.now(); };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => { document.removeEventListener('visibilitychange', sync); };
  }, [question, away, read]);
  return read;
}
