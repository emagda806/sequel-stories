import { describe, expect, it } from 'vitest';
import { PATHS } from '../src/content/paths';
import type { Question } from '../src/content/types';

const lessons = PATHS.flatMap((p) => p.lessons);
const problems = PATHS.flatMap((p) => [...p.lessons.flatMap((l) => l.problems), ...(p.boss ? [p.boss] : [])]);
// pytania quizów oraz pytania przy zadaniach („Najpierw definicja”, „Co z tego wynika?”)
const questions = [
  ...lessons.flatMap((l) => l.quiz.map((q) => [l.id, q] as [string, Question])),
  ...problems.flatMap((p) => [p.definition, p.insight].filter((q) => !!q).map((q) => [p.id, q!] as [string, Question])),
];

describe('walidacja treści', () => {
  it('identyfikatory są unikalne', () => {
    const ids = [...lessons.map((l) => l.id), ...questions.map(([, q]) => q.id), ...problems.map((p) => p.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('każda lekcja ma kartę, co najmniej 6 pytań i co najmniej 3 zadania', () => {
    for (const l of lessons) {
      expect(l.card.blocks.length, l.id).toBeGreaterThan(0);
      expect(l.quiz.length, l.id).toBeGreaterThanOrEqual(6);
      expect(l.problems.length, l.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('trudność zadań w lekcji nie maleje', () => {
    for (const l of lessons) {
      const d = l.problems.map((p) => p.difficulty);
      expect(d, l.id).toEqual([...d].sort());
    }
  });

  it('każda ukończona ścieżka ma bossa', () => {
    for (const p of PATHS.filter((p) => p.lessons.length)) expect(p.boss?.boss, `ścieżka ${p.id}`).toBe(true);
  });

  it.each(questions.map(([lid, q]) => [`${lid} / ${q.id}`, q] as const))('pytanie %s jest kompletne', (_, q) => {
    expect(q.explanation.trim()).not.toBe('');
    switch (q.kind) {
      case 'choice': {
        const correct = q.options.filter((o) => o.correct).length;
        if (q.multiple) expect(correct).toBeGreaterThanOrEqual(1);
        else expect(correct).toBe(1);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        for (const o of q.options) {
          expect(o.why.trim(), 'każda opcja musi mieć wyjaśnienie').not.toBe('');
          expect(o.text.trim() !== '' || !!o.table).toBe(true);
        }
        break;
      }
      case 'gap': {
        const holes = [...q.template.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
        expect(holes.sort()).toEqual(q.gaps.map((_, i) => i));
        for (const g of q.gaps) {
          expect(g.options).toContain(g.answer);
          for (const o of g.options.filter((o) => o !== g.answer)) expect(g.why?.[o], `brak wyjaśnienia dla „${o}”`).toBeTruthy();
        }
        break;
      }
      case 'order':
        expect(q.items.length).toBeGreaterThanOrEqual(3);
        break;
      case 'bug':
        expect(q.bugIndex).toBeGreaterThanOrEqual(0);
        expect(q.bugIndex).toBeLessThan(q.fragments.length);
        expect(q.fixedSql.trim()).not.toBe('');
        break;
    }
  });

  it.each(problems.map((p) => [p.id, p] as const))('zadanie %s ma podpowiedzi i rozwiązanie', (_, p) => {
    expect(p.hints.length).toBeGreaterThanOrEqual(1);
    expect(p.solution.trim()).not.toBe('');
    expect(p.task.trim()).not.toBe('');
  });
});

describe('tabele w zadaniach', () => {
  it('każde zadanie wskazuje co najmniej jedną istniejącą tabelę', async () => {
    const { problemTables } = await import('../src/engine/problemTables');
    const { SCHEMA } = await import('../src/db/schemaInfo');
    const names = new Set(SCHEMA.map((t) => t.name));
    for (const path of PATHS) for (const p of [...path.lessons.flatMap((l) => l.problems), ...(path.boss ? [path.boss] : [])]) {
      const t = problemTables(p);
      // zadanie bez tabel jest dopuszczalne tylko wtedy, gdy dane generuje samo (np. kalendarz)
      if (!/generate_series/i.test(p.solution)) expect(t.length, p.id).toBeGreaterThan(0);
      for (const name of t) expect(names.has(name), `${p.id}: ${name}`).toBe(true);
    }
  });
  it('wyczytuje tabele z rozwiązania, ignorując teksty i komentarze', async () => {
    const { problemTables } = await import('../src/engine/problemTables');
    const p = PATHS[2].boss!;
    expect(problemTables(p)).toEqual(['receipts']);
    expect(problemTables({ ...p, solution: "-- stores\nSELECT 'products' FROM receipts r JOIN stores s USING (store_id)" })).toEqual(['receipts', 'stores']);
    expect(problemTables({ ...p, solution: 'SELECT COUNT(*) AS receipts, EXTRACT(YEAR FROM issued_at) FROM receipt_items i, products AS pr WHERE 1=1' })).toEqual(['receipt_items', 'products']);
  });
});
