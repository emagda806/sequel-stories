import type { RunMode, RunResponse } from '../engine/types';
import type { WorkerMessage, WorkerRequest, WorkerRequestBody } from './db.worker';

export type DbStatus = { state: 'loading' } | { state: 'ready'; loadMs: number } | { state: 'error'; message: string };

const TIMEOUT_MS = 10_000;

/**
 * Klient bazy w Web Workerze. Jeśli zapytanie wisi dłużej niż TIMEOUT_MS
 * (np. rekurencja bez końca), worker jest zabijany i tworzony od nowa.
 */
class DbClient {
  private worker!: Worker;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<(s: DbStatus) => void>();
  status: DbStatus = { state: 'loading' };

  constructor() {
    this.spawn();
  }

  private spawn() {
    this.setStatus({ state: 'loading' });
    this.worker = new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<WorkerMessage>) => {
      const msg = ev.data;
      if (msg.type === 'ready') this.setStatus({ state: 'ready', loadMs: msg.ms });
      else if (msg.type === 'init-error') this.setStatus({ state: 'error', message: msg.message });
      else {
        this.pending.get(msg.id)?.resolve(msg.payload);
        this.pending.delete(msg.id);
      }
    };
  }

  private setStatus(s: DbStatus) {
    this.status = s;
    this.listeners.forEach((l) => l(s));
  }

  subscribe(fn: (s: DbStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private send<T>(req: WorkerRequestBody, timeout: number): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.worker.terminate();
        this.pending.forEach((p) => p.reject(new Error('restart')));
        this.pending.clear();
        this.spawn();
        reject(new Error('timeout'));
      }, timeout);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v as T); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.worker.postMessage({ ...req, id } as WorkerRequest);
    });
  }

  /** Zapytania idą po kolei (jedna kolejka), żeby timeout dotyczył tylko bieżącego. */
  run(sql: string, mode: RunMode = 'readonly', check?: string): Promise<RunResponse> {
    const task = this.queue.then(async (): Promise<RunResponse> => {
      try {
        return await this.send<RunResponse>({ type: 'run', sql, mode, check }, TIMEOUT_MS + (this.status.state === 'loading' ? 30_000 : 0));
      } catch (e) {
        const timeout = (e as Error).message === 'timeout';
        return {
          ok: false,
          ms: TIMEOUT_MS,
          error: {
            message: timeout ? `Przekroczono limit czasu (${TIMEOUT_MS / 1000} s).` : 'Baza została zrestartowana.',
            explanation: timeout ? 'Zapytanie trwało za długo, więc baza została uruchomiona od nowa. Sprawdź, czy nie brakuje warunku złączenia albo warunku stopu w rekurencji.' : undefined,
          },
        };
      }
    });
    this.queue = task.catch(() => undefined);
    return task;
  }

  reset(): Promise<unknown> {
    const task = this.queue.then(() => this.send({ type: 'reset' }, 60_000).catch(() => undefined));
    this.queue = task;
    return task;
  }
}

export const db = new DbClient();
