import { useEffect, useMemo, useRef } from 'react';

/** Debounce a callback; pending call is flushed on unmount. */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delay: number) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef<number | null>(null);
  const pending = useRef<A | null>(null);

  const api = useMemo(() => {
    const flush = () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
      if (pending.current) {
        const args = pending.current;
        pending.current = null;
        fnRef.current(...args);
      }
    };
    const call = (...args: A) => {
      pending.current = args;
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, delay);
    };
    return { call, flush };
  }, [delay]);

  useEffect(() => () => api.flush(), [api]);
  return api;
}
