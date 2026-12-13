import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createSeededDb } from './helpers/db';
import { runQuery } from '../src/db/runner';
import { sqlMode } from '../src/engine/runPlan';
import { PATHS } from '../src/content/paths';
import { REVIEWS } from '../src/content/review';

const withContent = PATHS.filter((p) => p.lessons.length > 0);
const cards = REVIEWS.flatMap((r) => r.flashcards.map((c) => ({ ...c, pathId: r.pathId })));

describe('treść powtórek', () => {
  it('każda ścieżka z lekcjami ma plik powtórek', () => {
    for (const p of withContent) expect(REVIEWS.some((r) => r.pathId === p.id), `ścieżka ${p.id}`).toBe(true);
  });

  it('id fiszek są unikalne i pasują do lekcji ścieżki', () => {
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    for (const c of cards) {
      const path = PATHS.find((p) => p.id === c.pathId)!;
      expect(path.lessons.some((l) => l.id === c.lessonId), c.id).toBe(true);
      expect(c.id.startsWith(`f${c.lessonId}.`), c.id).toBe(true);
    }
  });

  it('każda lekcja ma co najmniej 3 fiszki i 2 pytania quizu w powtórkach', () => {
    for (const p of withContent) {
      const rv = REVIEWS.find((r) => r.pathId === p.id)!;
      for (const l of p.lessons) {
        expect(rv.flashcards.filter((c) => c.lessonId === l.id).length, `fiszki ${l.id}`).toBeGreaterThanOrEqual(3);
        expect(l.quiz.filter((q) => rv.quiz.includes(q.id)).length, `quiz ${l.id}`).toBe(2);
      }
    }
  });

  it('wybrane pytania quizu istnieją w swojej ścieżce', () => {
    for (const rv of REVIEWS) {
      const ids = PATHS.find((p) => p.id === rv.pathId)!.lessons.flatMap((l) => l.quiz.map((q) => q.id));
      for (const q of rv.quiz) expect(ids, q).toContain(q);
    }
  });

  it('bez emoji', () => {
    const text = JSON.stringify(REVIEWS);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('fiszki z pełnym zapytaniem działają na bazie', () => {
  let db: PGlite;
  beforeAll(async () => { db = await createSeededDb(); });
  afterAll(async () => { await db.close(); });

  it.each(cards.filter((c) => c.runnable).map((c) => [c.id, c.answer] as const))('%s', async (_, sql) => {
    const r = await runQuery(db, sql, sqlMode(sql));
    if (!r.ok) throw new Error(`${r.error.message}\n${sql}`);
    expect(r.result?.columns.length ?? 0).toBeGreaterThan(0);
  });
});
