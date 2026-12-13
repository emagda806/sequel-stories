import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDatabase } from '../../src/db/runner';

const dbDir = join(__dirname, '..', '..', 'src', 'db');

/** Świeża baza z pełnym seedem (jak w przeglądarce). */
export async function createSeededDb(): Promise<PGlite> {
  const db = await PGlite.create();
  await loadDatabase(db, readFileSync(join(dbDir, 'schema.sql'), 'utf8'), readFileSync(join(dbDir, 'seed.sql'), 'utf8'));
  return db;
}
