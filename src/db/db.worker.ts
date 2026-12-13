/// <reference lib="webworker" />
import { PGlite } from '@electric-sql/pglite';
import schemaSql from './schema.sql?raw';
import seedSql from './seed.sql?raw';
import { loadDatabase, runQuery } from './runner';
import type { RunMode } from '../engine/types';

export type WorkerRequestBody = { type: 'run'; sql: string; mode: RunMode; check?: string } | { type: 'reset' };
export type WorkerRequest = WorkerRequestBody & { id: number };
export type WorkerMessage =
  | { type: 'ready'; ms: number }
  | { type: 'init-error'; message: string }
  | { type: 'response'; id: number; payload: unknown };

declare const self: DedicatedWorkerGlobalScope;

async function createDb() {
  const db = await PGlite.create();
  await loadDatabase(db, schemaSql, seedSql);
  return db;
}

let dbPromise = (async () => {
  const t0 = performance.now();
  try {
    const db = await createDb();
    self.postMessage({ type: 'ready', ms: Math.round(performance.now() - t0) } satisfies WorkerMessage);
    return db;
  } catch (e) {
    self.postMessage({ type: 'init-error', message: String(e) } satisfies WorkerMessage);
    throw e;
  }
})();

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  if (req.type === 'reset') {
    const old = await dbPromise.catch(() => null);
    dbPromise = createDb();
    await dbPromise;
    await old?.close().catch(() => undefined);
    self.postMessage({ type: 'response', id: req.id, payload: { ok: true } } satisfies WorkerMessage);
    return;
  }
  const db = await dbPromise;
  const payload = await runQuery(db, req.sql, req.mode, req.check);
  self.postMessage({ type: 'response', id: req.id, payload } satisfies WorkerMessage);
};
