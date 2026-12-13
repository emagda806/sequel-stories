import type { Path } from './types';
import { path01 } from './path-01';
import { path02 } from './path-02';
import { path03 } from './path-03';
import { path04 } from './path-04';
import { path05 } from './path-05';
import { path06 } from './path-06';
import { path07 } from './path-07';
import { path08 } from './path-08';
import { path09 } from './path-09';
import { path10 } from './path-10';
import { path11 } from './path-11';
import { path12 } from './path-12';

/** Ścieżka zapowiedziana na piętrze 2 — bez treści, widoczna na mapie jako „wkrótce”. */
const planned2 = (id: number, title: string, subtitle: string, sprite: Path['sprite'], badge: string, plannedLessons: string[]): Path => ({
  id, floor: 2, title, subtitle, sprite, badge: { name: badge, description: `Ukończona ścieżka ${id}: ${title}.` }, lessons: [], plannedLessons,
});

export const PATHS: Path[] = [
  path01,
  path02,
  path03,
  path04,
  path05,
  path06,
  path07,
  path08,
  path09,
  path10,
  path11,
  path12,
  planned2(13, 'Produkty i koszyk', 'Pareto i ABC, analiza koszyka, efekt promocji', 'cart', 'Mistrzyni Koszyka', ['Pareto i klasy ABC', 'Co kupuje się razem', 'Efekt promocji', 'Marki własne']),
  planned2(14, 'Operacje', 'Dostawy na czas, zapasy, porównanie sklepów', 'truck', 'Szefowa Operacji', ['Dostawcy: OTIF', 'Zapasy i rotacja', 'Sklepy i anomalie']),
  planned2(15, 'SQL pod Power BI', 'Model gwiazdy, tabela kalendarza, widoki pod raport, SQL a DAX', 'star', 'Architektka Raportów', ['Model gwiazdy i ziarno tabeli', 'Tabela kalendarza', 'Widoki pod raport', 'SQL a DAX']),
];

export function findLesson(lessonId: string) {
  for (const path of PATHS) {
    const index = path.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0) return { path, lesson: path.lessons[index], index };
  }
  return null;
}
