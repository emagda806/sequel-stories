import { describe, expect, it } from 'vitest';
import { compareResults, normalizeValue } from '../src/engine/compare';
import { PG, type QueryResult } from '../src/engine/types';

const TEXT = 25;
const res = (types: number[], rows: (string | null)[][], names = types.map((_, i) => `c${i}`)): QueryResult => ({
  columns: types.map((t, i) => ({ name: names[i], typeId: t })),
  rows,
});

describe('normalizeValue', () => {
  it('liczby całkowite i dziesiętne są równe po zaokrągleniu do 2 miejsc', () => {
    expect(normalizeValue('5', PG.INT4)).toBe(normalizeValue('5.00', PG.NUMERIC));
    expect(normalizeValue('8.5000000000000000', PG.NUMERIC)).toBe('8.50');
    expect(normalizeValue('2.005', PG.FLOAT8)).toBe(normalizeValue('2.01', PG.NUMERIC));
  });
  it('-0 normalizuje się do 0', () => {
    expect(normalizeValue('-0.001', PG.NUMERIC)).toBe('0.00');
  });
  it('NULL zostaje NULL-em, a tekst nie jest traktowany jak liczba', () => {
    expect(normalizeValue(null, PG.NUMERIC)).toBeNull();
    expect(normalizeValue('007', TEXT)).toBe('007');
  });
  it('znacznik czasu o północy jest równy dacie, inne godziny nie', () => {
    expect(normalizeValue('2025-07-01 00:00:00+00', PG.TIMESTAMPTZ)).toBe(normalizeValue('2025-07-01', PG.DATE));
    expect(normalizeValue('2025-07-01 00:00:00', PG.TIMESTAMP)).toBe('2025-07-01');
    expect(normalizeValue('2025-07-01 10:00:00', PG.TIMESTAMP)).toBe('2025-07-01 10:00:00');
  });
  it('boolean t/f → true/false', () => {
    expect(normalizeValue('t', PG.BOOL)).toBe('true');
    expect(normalizeValue('f', PG.BOOL)).toBe('false');
  });
});

describe('compareResults', () => {
  const expected = res([TEXT, PG.NUMERIC], [['a', '1.00'], ['b', '2.00'], ['b', '2.00'], ['c', null]]);

  it('akceptuje ten sam zbiór wierszy w innej kolejności, gdy kolejność nie ma znaczenia', () => {
    const actual = res([TEXT, PG.INT4], [['c', null], ['b', '2'], ['a', '1'], ['b', '2']]);
    expect(compareResults(expected, actual, { ordered: false })).toEqual({ ok: true });
  });

  it('ignoruje nazwy kolumn', () => {
    const actual = res([TEXT, PG.NUMERIC], expected.rows, ['x', 'y']);
    expect(compareResults(expected, actual, { ordered: true }).ok).toBe(true);
  });

  it('wykrywa złą kolejność, gdy kolejność ma znaczenie', () => {
    const actual = res([TEXT, PG.NUMERIC], [['b', '2'], ['a', '1'], ['b', '2'], ['c', null]]);
    const out = compareResults(expected, actual, { ordered: true });
    expect(out).toEqual({ ok: false, kind: 'order', firstMismatch: 0 });
  });

  it('liczy duplikaty (multizbiór): brakujący duplikat to brakujący wiersz', () => {
    const actual = res([TEXT, PG.NUMERIC], [['a', '1'], ['b', '2'], ['c', null]]);
    const out = compareResults(expected, actual, { ordered: false });
    expect(out.ok).toBe(false);
    if (!out.ok && out.kind === 'rows') {
      expect(out.missing).toEqual([['b', '2.00']]);
      expect(out.extra).toEqual([]);
      expect(out.missingCount).toBe(1);
    } else throw new Error('oczekiwano różnicy wierszy');
  });

  it('pokazuje wiersze nadmiarowe i brakujące jednocześnie', () => {
    const actual = res([TEXT, PG.NUMERIC], [['a', '1'], ['b', '2'], ['b', '2'], ['d', '9']]);
    const out = compareResults(expected, actual, { ordered: false });
    if (!out.ok && out.kind === 'rows') {
      expect(out.missing).toEqual([['c', null]]);
      expect(out.extra).toEqual([['d', '9']]); // wartości oryginalne, nie znormalizowane
    } else throw new Error('oczekiwano różnicy wierszy');
  });

  it('NULL różni się od pustego tekstu i od tekstu "NULL"', () => {
    const e = res([TEXT], [[null]]);
    expect(compareResults(e, res([TEXT], [['']]), { ordered: false }).ok).toBe(false);
    expect(compareResults(e, res([TEXT], [['NULL']]), { ordered: false }).ok).toBe(false);
  });

  it('zgłasza złą liczbę kolumn z nazwami oczekiwanych kolumn', () => {
    const out = compareResults(expected, res([TEXT], [['a']]), { ordered: false });
    expect(out).toMatchObject({ ok: false, kind: 'columns', expected: 2, actual: 1, expectedNames: ['c0', 'c1'] });
  });

  it('brak wyniku (np. polecenie bez kolumn) to błąd', () => {
    expect(compareResults(expected, null, { ordered: false })).toEqual({ ok: false, kind: 'no-result' });
    expect(compareResults(expected, res([], []), { ordered: false })).toEqual({ ok: false, kind: 'no-result' });
  });

  it('pusty oczekiwany i pusty faktyczny wynik są równe', () => {
    expect(compareResults(res([TEXT], []), res([TEXT], []), { ordered: true }).ok).toBe(true);
  });

  it('ogranicza liczbę przykładowych wierszy różnicy, ale podaje pełne liczby', () => {
    const many = res([PG.INT4], Array.from({ length: 50 }, (_, i) => [String(i)]));
    const out = compareResults(many, res([PG.INT4], []), { ordered: false, diffLimit: 5 });
    if (!out.ok && out.kind === 'rows') {
      expect(out.missing).toHaveLength(5);
      expect(out.missingCount).toBe(50);
    } else throw new Error('oczekiwano różnicy wierszy');
  });
});
