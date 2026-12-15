'use client';
import { useCallback, useEffect, useRef } from 'react';

/** Seconds spent looking at the current question. Stops while the tab is hidden. */
export function useVisibleSeconds(question: number): () => number {
  const spent = useRef(0), since = useRef<number | null>(null);
  const read = useCallback(() => spent.current + (since.current === null ? 0 : (performance.now() - since.current) / 1000), []);
  useEffect(() => {
    spent.current = 0;
    since.current = document.hidden ? null : performance.now();
    const onChange = (): void => {
      if (document.hidden) { spent.current = read(); since.current = null; } else since.current ??= performance.now();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => { document.removeEventListener('visibilitychange', onChange); };
  }, [question, read]);
  return read;
}
