import { describe, expect, it } from 'vitest';
import { PATHS } from '../src/content/paths';
import { DAX_NOTES } from '../src/content/dax';

const ids = new Set(PATHS.flatMap((p) => [...p.lessons.flatMap((l) => l.problems.map((x) => x.id)), ...(p.boss ? [p.boss.id] : [])]));

describe('notki „To samo w DAX”', () => {
  it.each(Object.entries(DAX_NOTES))('%s wskazuje istniejące zadanie i ma treść', (id, n) => {
    expect(ids.has(id)).toBe(true);
    expect(n.code.trim()).not.toBe('');
    expect(n.note.trim()).not.toBe('');
  });
});
