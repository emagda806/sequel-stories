import { describe, expect, it } from 'vitest';
import { INTERVIEW_NOTES } from '../src/content/interview';
import { PATHS } from '../src/content/paths';

describe('etykiety „Częste na rozmowach”', () => {
  const ids = new Set<string>();
  for (const p of PATHS) {
    for (const l of p.lessons) {
      for (const q of l.quiz) ids.add(q.id);
      for (const pr of l.problems) ids.add(pr.id);
    }
    if (p.boss) ids.add(p.boss.id);
  }

  it('każda etykieta wskazuje istniejące pytanie albo zadanie', () => {
    for (const id of Object.keys(INTERVIEW_NOTES)) expect(ids.has(id), id).toBe(true);
  });

  it('etykiety są w ścieżkach kursu, nie w finale', () => {
    for (const id of Object.keys(INTERVIEW_NOTES)) expect(id.startsWith('q18.') || id.startsWith('p18.'), id).toBe(false);
  });

  it('każda notka jest krótka (jedno zdanie)', () => {
    for (const [id, note] of Object.entries(INTERVIEW_NOTES)) expect(note.length, id).toBeLessThanOrEqual(160);
  });
});
