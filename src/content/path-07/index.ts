import type { Path } from '../types';
import { lesson71 } from './lesson-7-1';
import { lesson72 } from './lesson-7-2';

const BOSS_SOLUTION = `WITH q1 AS (
  SELECT l.customer_id
  FROM receipts AS r
  JOIN loyalty_cards AS l ON l.card_id = r.card_id
  WHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-04-01'
),
q2 AS (
  SELECT l.customer_id
  FROM receipts AS r
  JOIN loyalty_cards AS l ON l.card_id = r.card_id
  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'
),
statuses AS (
  SELECT customer_id, 'utrzymani' AS status FROM (SELECT customer_id FROM q1 INTERSECT SELECT customer_id FROM q2) AS a
  UNION ALL
  SELECT customer_id, 'utraceni' FROM (SELECT customer_id FROM q1 EXCEPT SELECT customer_id FROM q2) AS b
  UNION ALL
  SELECT customer_id, 'nowi w II kw.' FROM (SELECT customer_id FROM q2 EXCEPT SELECT customer_id FROM q1) AS c
),
spend AS (
  SELECT l.customer_id,
         SUM(r.total_amount) FILTER (WHERE r.issued_at < '2026-04-01') AS rev_q1,
         SUM(r.total_amount) FILTER (WHERE r.issued_at >= '2026-04-01') AS rev_q2
  FROM receipts AS r
  JOIN loyalty_cards AS l ON l.card_id = r.card_id
  WHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-07-01'
  GROUP BY l.customer_id
)
SELECT st.status,
       COUNT(*) AS customers,
       COALESCE(SUM(sp.rev_q1), 0) AS revenue_q1,
       COALESCE(SUM(sp.rev_q2), 0) AS revenue_q2
FROM statuses AS st
JOIN spend AS sp ON sp.customer_id = st.customer_id
GROUP BY st.status
ORDER BY customers DESC;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path07: Path = {
  id: 7,
  title: 'Operacje na zbiorach',
  subtitle: 'UNION, UNION ALL, INTERSECT, EXCEPT',
  sprite: 'dango',
  badge: { name: 'Teoretyk Zbiorów', description: 'Ukończona ścieżka 7: Operacje na zbiorach.' },
  lessons: [lesson71, lesson72],
  plannedLessons: [],
  boss: {
    id: 'boss-7',
    boss: true,
    title: 'Kto został, kto odszedł',
    difficulty: 3,
    story:
      'Wiedźma Rozdwojenia podzieliła klientów na tych, którzy wracają, i tych, którzy znikają. Program lojalnościowy chce wiedzieć, ilu posiadaczy kart z I kwartału 2026 wróciło w II kwartale, ilu odeszło i ilu pojawiło się dopiero w II kwartale — oraz ile każda grupa wydała w obu kwartałach.',
    task:
      'Klient „kupował w kwartale”, jeśli ma w nim co najmniej jeden paragon zapłacony którąkolwiek ze swoich kart. I kwartał: `issued_at` od 1 stycznia do 31 marca 2026, II kwartał: od 1 kwietnia do 30 czerwca 2026. Podziel klientów na grupy:\n\n' +
      '• `utrzymani` — kupowali w I **i** w II kwartale,\n' +
      '• `utraceni` — kupowali w I, ale nie w II kwartale,\n' +
      '• `nowi w II kw.` — kupowali w II, ale nie w I kwartale.\n\n' +
      'Zwróć **status**, `customers` (liczba klientów w grupie), `revenue_q1` i `revenue_q2` — sumy `total_amount` paragonów tych klientów w I i w II kwartale (0, gdy brak). Posortuj malejąco po `customers`. Tabele: `receipts`, `loyalty_cards`.',
    hints: [
      'Dwa CTE z `customer_id` (paragony JOIN karty): `q1` i `q2`. Uwaga: obie tabele mają kolumnę `issued_at` — pisz `r.issued_at`.',
      "Grupy: `q1 INTERSECT q2`, `q1 EXCEPT q2`, `q2 EXCEPT q1`, każda z etykietą, połączone `UNION ALL`.",
      'Wydatki policz osobno na klienta (`SUM(…) FILTER (WHERE …)` dla każdego kwartału), dołącz do grup i zsumuj po statusie.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      '„Nowi w II kw.” to nie zawsze nowi klienci: 50 z 79 kupowało już w 2025, a w I kwartale zrobiło przerwę. Pełna analiza kohort to zadanie na funkcje okna i kalendarz (ścieżki 5–6).',
    wrongSolutions: [
      wrong("'utrzymani' AS status FROM (SELECT customer_id FROM q1 INTERSECT SELECT customer_id FROM q2)", "'utrzymani' AS status FROM (SELECT customer_id FROM q1 UNION SELECT customer_id FROM q2)"),
      wrong("'nowi w II kw.' FROM (SELECT customer_id FROM q2 EXCEPT SELECT customer_id FROM q1)", "'nowi w II kw.' FROM (SELECT customer_id FROM q1 EXCEPT SELECT customer_id FROM q2)"),
      wrong("'utraceni' FROM (SELECT customer_id FROM q1 EXCEPT SELECT customer_id FROM q2)", "'utraceni' FROM (SELECT customer_id FROM q1 EXCEPT ALL SELECT customer_id FROM q2)"),
      wrong('COALESCE(SUM(sp.rev_q2), 0)', 'SUM(sp.rev_q2)'),
      wrong("FILTER (WHERE r.issued_at >= '2026-04-01') AS rev_q2", "FILTER (WHERE r.issued_at >= '2026-01-01') AS rev_q2"),
      wrong('ORDER BY customers DESC', 'ORDER BY customers'),
    ],
  },
};
