import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { allCardVariants } from '../src/engine/cardVariant';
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

  it.each(cards.filter((c) => c.runnable).map((c) => [c.id, allCardVariants(c)[0].answer] as const))('%s', async (_, sql) => {
    const r = await runQuery(db, sql, sqlMode(sql));
    if (!r.ok) throw new Error(`${r.error.message}\n${sql}`);
    expect(r.result?.columns.length ?? 0).toBeGreaterThan(0);
  });
});

describe('warianty fiszek', () => {
  let db: PGlite;
  beforeAll(async () => { db = await createSeededDb(); });
  afterAll(async () => { await db.close(); });
  const withVariants = cards.filter((c) => c.variants?.length);

  it.each(withVariants.map((c) => [c.id, c] as const))('%s: każdy wariant ma wszystkie pola i nie zostawia {klucza}', (_, c) => {
    expect(c.variants!.length).toBeGreaterThanOrEqual(2);
    const keys = Object.keys(c.variants![0]).sort();
    for (const v of c.variants!) expect(Object.keys(v).sort()).toEqual(keys);
    for (const k of keys) expect(c.front.includes(`{${k}}`) || c.answer.includes(`{${k}}`), `${c.id}: {${k}} nieużyty`).toBe(true);
    for (const cv of allCardVariants(c)) for (const t of [cv.front, cv.answer, cv.why]) expect(t, c.id).not.toMatch(/\{[a-z_]+\}/);
    expect(new Set(allCardVariants(c).map((cv) => cv.front)).size).toBe(c.variants!.length);
  });

  it.each(withVariants.filter((c) => c.runnable).map((c) => [c.id, c] as const))('%s: każdy wariant daje niepusty i inny wynik', async (_, c) => {
    const seen = new Set<string>();
    for (const cv of allCardVariants(c)) {
      const r = await runQuery(db, cv.answer, sqlMode(cv.answer));
      if (!r.ok) throw new Error(`${r.error.message}\n${cv.answer}`);
      expect(r.result!.rows.length, `${c.id}: pusty wynik\n${cv.answer}`).toBeGreaterThan(0);
      seen.add(JSON.stringify(r.result!.rows));
    }
    expect(seen.size, `${c.id}: warianty dają ten sam wynik`).toBe(c.variants!.length);
  });
});
