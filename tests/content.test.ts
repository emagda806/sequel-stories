import { describe, expect, it } from 'vitest';
import { PATHS } from '../src/content/paths';
import type { Question } from '../src/content/types';

const lessons = PATHS.flatMap((p) => p.lessons);
const questions = lessons.flatMap((l) => l.quiz.map((q) => [l.id, q] as [string, Question]));
const problems = PATHS.flatMap((p) => [...p.lessons.flatMap((l) => l.problems), ...(p.boss ? [p.boss] : [])]);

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
