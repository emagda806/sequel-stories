import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { db, type DbStatus } from '../db/client';
import type { RunMode, RunResponse } from '../engine/types';

export function useDbStatus(): DbStatus {
  return useSyncExternalStore((cb) => db.subscribe(cb), () => db.status);
}

/** Uruchamianie zapytań z flagą „trwa”. */
export function useRunner(mode: RunMode = 'readonly') {
  const [running, setRunning] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true; // StrictMode montuje komponent dwukrotnie — przywracamy flagę
    return () => { alive.current = false; };
  }, []);
  const run = useCallback(
    async (sql: string, opts?: { mode?: RunMode; check?: string }): Promise<RunResponse> => {
      setRunning(true);
      try {
        return await db.run(sql, opts?.mode ?? mode, opts?.check);
      } finally {
        if (alive.current) setRunning(false);
      }
    },
    [mode],
  );
  return { run, running };
}

/** Wartość zapisywana w localStorage (np. szkic zapytania w konsoli). */
export function useLocalState(key: string, initial: string): [string, (v: string) => void] {
  const [v, setV] = useState(() => localStorage.getItem(key) ?? initial);
  const set = useCallback((nv: string) => {
    setV(nv);
    try { localStorage.setItem(key, nv); } catch { /* ignoruj */ }
  }, [key]);
  return [v, set];
}
