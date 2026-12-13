import type { Path } from './types';
import { path01 } from './path-01';

/** Ścieżki 2–10 są zapowiedziane — treści dojdą w kolejnych etapach. */
const planned = (id: number, title: string, subtitle: string, sprite: Path['sprite'], badge: string, plannedLessons: string[]): Path => ({
  id, title, subtitle, sprite, badge: { name: badge, description: `Ukończona ścieżka ${id}: ${title}.` }, lessons: [], plannedLessons,
});

export const PATHS: Path[] = [
  path01,
  planned(2, 'Funkcje i wyrażenia', 'CASE, COALESCE, NULLIF, teksty, daty, rzutowanie', 'receipt', 'Mistrz Wyrażeń', ['CASE', 'COALESCE i NULLIF', 'Funkcje tekstowe', 'Daty i interwały', 'Rzutowanie typów']),
  planned(3, 'Agregacje', 'GROUP BY, HAVING, COUNT/SUM/AVG, kolejność wykonania', 'coin', 'Księgowy Grup', ['Funkcje agregujące', 'GROUP BY', 'HAVING vs WHERE', 'Agregacja warunkowa (FILTER)']),
  planned(4, 'JOIN-y', 'INNER, LEFT, FULL, CROSS, self join, anti join, fan-out', 'truck', 'Łącznik Tabel', ['INNER JOIN', 'LEFT / RIGHT / FULL', 'CROSS i self join', 'Anti join', 'Pułapka mnożenia wierszy']),
  planned(5, 'Podzapytania i CTE', 'Podzapytania, EXISTS, WITH, rekurencja', 'crate', 'Architekt CTE', ['Podzapytania', 'Podzapytania skorelowane', 'CTE (WITH)', 'Rekurencyjne CTE']),
  planned(6, 'Funkcje okna', 'ROW_NUMBER, RANK, LAG/LEAD, sumy narastające, ramki', 'card', 'Władca Okien', ['OVER i PARTITION BY', 'Rankingi', 'LAG / LEAD', 'Sumy narastające i ramki', 'FIRST_VALUE, NTILE, udziały']),
  planned(7, 'Operacje na zbiorach', 'UNION, UNION ALL, INTERSECT, EXCEPT', 'star', 'Teoretyk Zbiorów', ['UNION vs UNION ALL', 'INTERSECT i EXCEPT']),
  planned(8, 'Jakość danych', 'Duplikaty, rozbieżności, spójność', 'magnifier', 'Detektyw Danych', ['Duplikaty', 'Rozbieżności między tabelami', 'Spójność danych']),
  planned(9, 'DDL i DML', 'CREATE TABLE, klucze, INSERT/UPDATE/DELETE, transakcje', 'gear', 'Budowniczy Tabel', ['CREATE TABLE i klucze', 'INSERT / UPDATE / DELETE', 'Transakcje i upsert']),
  planned(10, 'Wydajność', 'Indeksy, EXPLAIN, partycjonowanie, BigQuery', 'flag', 'Optymalizator', ['Indeksy', 'EXPLAIN', 'Partycjonowanie w Postgresie', 'BigQuery: partycje, klastry, koszty']),
];

export function findLesson(lessonId: string) {
  for (const path of PATHS) {
    const index = path.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0) return { path, lesson: path.lessons[index], index };
  }
  return null;
}
