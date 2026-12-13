import type { Path } from '../types';
import { ABC_CTE, lesson131 } from './lesson-13-1';
import { lesson132 } from './lesson-13-2';
import { lesson133 } from './lesson-13-3';
import { COST_CTE, MARGIN_EXPR, lesson134 } from './lesson-13-4';

const BOSS_SOLUTION = `WITH ${ABC_CTE},
${COST_CTE}
SELECT p.product_id,
       p.name,
       c.name AS category,
       ROUND(abc.revenue, 2) AS revenue,
       ROUND(${MARGIN_EXPR}, 1) AS margin_pct
FROM abc
JOIN products AS p ON p.product_id = abc.product_id
JOIN categories AS c ON c.category_id = p.category_id
LEFT JOIN cost ON cost.product_id = p.product_id
WHERE abc.abc_class = 'C'
  AND p.is_active
  AND (cost.unit_cost IS NULL OR ${MARGIN_EXPR} < 20)
ORDER BY margin_pct NULLS LAST, p.product_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path13: Path = {
  id: 13,
  floor: 2,
  title: 'Produkty i koszyk',
  subtitle: 'Pareto i ABC, co kupuje się razem, efekt promocji, marki własne',
  sprite: 'cart',
  badge: { name: 'Mistrzyni Koszyka', description: 'Ukończona ścieżka 13: Produkty i koszyk.' },
  lessons: [lesson131, lesson132, lesson133, lesson134],
  plannedLessons: [],
  boss: {
    id: 'boss-13',
    boss: true,
    title: 'Przegląd asortymentu',
    difficulty: 3,
    story:
      'Za tydzień przegląd asortymentu. Kategoria menedżerka chce mieć listę produktów, które zajmują półkę, a mało dają: słabo się sprzedają i mało na nich zarabiamy. Albo nie wiemy, ile zarabiamy, bo nie mają aktualnej umowy z dostawcą.',
    task:
      'Wybierz **aktywne** produkty z klasy **C** w analizie ABC (obrót z pozycji paragonów po rabatach od 2025-07-01; udział skumulowany od największego obrotu, przy remisie po `product_id`; C powyżej 95%), które:\n\n' +
      '- mają marżę poniżej 20% (koszt = najtańsza umowa ważna 2026-06-30, marża od ceny netto), **albo**\n' +
      '- nie mają żadnej umowy ważnej 2026-06-30.\n\n' +
      'Zwróć `product_id`, `name`, `category` (nazwa kategorii produktu), `revenue` (2 miejsca) i `margin_pct` (1 miejsce; NULL bez umowy). Sortuj od najniższej marży (produkty bez umowy na końcu), przy remisie po `product_id`.',
    hints: [
      'Połącz CTE klas ABC z lekcji 13.1 z CTE kosztu z lekcji 13.4.',
      'Koszt dołącz przez LEFT JOIN — produkty bez umowy muszą zostać.',
      'Warunek: `(unit_cost IS NULL OR marża < 20)` — nawias jest ważny, bo obok są warunki z AND.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    wrongSolutions: [
      wrong('LEFT JOIN cost ON', 'JOIN cost ON'),
      wrong(`  AND (cost.unit_cost IS NULL OR ${MARGIN_EXPR} < 20)`, `  AND cost.unit_cost IS NULL OR ${MARGIN_EXPR} < 20`),
      wrong('  AND p.is_active\n', ''),
      wrong(`ROUND(${MARGIN_EXPR}, 1) AS margin_pct`, 'ROUND(100 * (1 - cost.unit_cost / p.list_price), 1) AS margin_pct').replace(`OR ${MARGIN_EXPR} < 20`, 'OR 100 * (1 - cost.unit_cost / p.list_price) < 20'),
      wrong('SUM(i.quantity * i.unit_price - i.discount_amount)', 'SUM(i.quantity * i.unit_price)'),
    ],
    solutionNote:
      'Na liście jest 9 produktów z marżą poniżej 20% i 3 bez aktualnej umowy. Bez nawiasu `AND … AND a OR b` zamienia się w `(AND … AND a) OR b` — do listy trafiłyby wtedy produkty z niską marżą z każdej klasy.',
    insight: {
      id: 'boss-13.insight',
      kind: 'choice',
      prompt: 'Na liście są m.in. jabłka (marża 15,4%) i bagietka francuska (16,4%). Co zaproponujesz na przeglądzie?',
      options: [
        { text: 'Lista to kandydaci do rozmowy, nie do wycofania: podstawowe produkty, jak jabłka, sprawdzić w koszyku i renegocjować koszt; produkty z odpowiednikiem w asortymencie — rozważyć wycofanie; dla produktów bez umowy najpierw uzupełnić dane.', correct: true, why: 'Różne powody na liście → różne działania; dane niepełne najpierw się naprawia.' },
        { text: 'Wycofać wszystkie 12 produktów.', why: 'Sklep spożywczy bez jabłek straci klientów, którzy przychodzą też po inne rzeczy.' },
        { text: 'Podnieść ceny wszystkich produktów z listy do marży 20%.', why: 'Produkty klasy C sprzedają się słabo; podwyżka może je dobić.' },
      ],
      explanation: 'Analiza asortymentu łączy obrót (ABC), opłacalność (marża) i rolę produktu (koszyk). Decyzję podejmuje biznes, analityk daje mu dobrze przygotowaną listę z powodami.',
    },
  },
};
