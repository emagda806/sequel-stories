import type { Problem } from '../content/types';
import type { RunMode } from './types';
import { isWriteSql } from '../db/runner';

/** Przykład z karty albo fiszka: SQL zapisujący dane idzie do transakcji wycofywanej, reszta — tylko do odczytu. */
export const sqlMode = (sql: string): RunMode => (isWriteSql(sql) ? 'scratch' : 'readonly');

/** Zadanie ze sprawdzeniem stanu (`check`) albo zapisujące rozwiązanie wzorcowe działa w trybie scratch. */
export const problemMode = (p: Problem): RunMode => (p.check || isWriteSql(p.solution) ? 'scratch' : 'readonly');
