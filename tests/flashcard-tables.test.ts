import { describe, expect, it } from 'vitest';
import { REVIEWS } from '../src/content/review';
import { allCardVariants } from '../src/engine/cardVariant';
import { sqlTables } from '../src/engine/problemTables';

/** Fiszki, które celowo nie czytają żadnej tabeli sklepu (kalendarz, katalog systemowy). */
const NO_TABLES = new Set(['f5.4.2', 'f10.1.4', 'f14.3.4', 'f15.2.1']);

describe('fiszki pokazują tabele, z których korzysta odpowiedź', () => {
  for (const r of REVIEWS) {
    for (const card of r.flashcards.filter((c) => c.runnable && !NO_TABLES.has(c.id))) {
      it(card.id, () => {
        for (const v of allCardVariants(card)) expect(sqlTables(v.answer).length, v.front).toBeGreaterThan(0);
      });
    }
  }
});
