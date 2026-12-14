import { describe, expect, it } from 'vitest';
import { BANAN_GRID, ELEVATOR_GRID, MALINKI_GRID, POMIDOR_GRID } from '../src/ui/characters';
import { PALETTE } from '../src/ui/sprites';

describe('postacie rekrutacji i winda', () => {
  it.each([['Pomidor', POMIDOR_GRID], ['Malinki', MALINKI_GRID], ['Banan', BANAN_GRID], ['winda', ELEVATOR_GRID]])('%s: prostokątna siatka ze znakami z palety', (_, grid) => {
    const w = grid[0].length;
    for (const row of grid) {
      expect(row.length).toBe(w);
      for (const ch of row) expect(ch === '.' || ch in PALETTE).toBe(true);
    }
  });
});
