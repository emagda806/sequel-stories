import { describe, expect, it } from 'vitest';
import { APPLE_FRAME_GRID, BANAN_GRID, CABINET_GRID, CHERRY_FRAME_GRID, ELEVATOR_GRID, GOLD_TOMATO_GRID, LEMON_FRAME_GRID, MALINKI_GRID, PEAR_FRAME_GRID, POMIDOR_GRID } from '../src/ui/characters';
import { PALETTE } from '../src/ui/sprites';

describe('postacie rekrutacji i winda', () => {
  it.each([['Pomidor', POMIDOR_GRID], ['Malinki', MALINKI_GRID], ['Banan', BANAN_GRID], ['winda', ELEVATOR_GRID], ['jabłko w ramie', APPLE_FRAME_GRID], ['cytryna w ramie', LEMON_FRAME_GRID], ['gruszka w ramie', PEAR_FRAME_GRID], ['wisienki w ramie', CHERRY_FRAME_GRID], ['złoty pomidorek', GOLD_TOMATO_GRID], ['gablotka', CABINET_GRID]])('%s: prostokątna siatka ze znakami z palety', (_, grid) => {
    const w = grid[0].length;
    for (const row of grid) {
      expect(row.length).toBe(w);
      for (const ch of row) expect(ch === '.' || ch in PALETTE).toBe(true);
    }
  });
});
