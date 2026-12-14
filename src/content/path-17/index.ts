import type { Path } from '../types';
import { lesson171 } from './lesson-17-1';
import { lesson172 } from './lesson-17-2';
import { lesson173 } from './lesson-17-3';
import { lesson174, PLAYERS } from './lesson-17-4';

const BOSS_SOLUTION = `WITH ${PLAYERS},
days AS (
  SELECT DISTINCT customer_id, started_at::date AS d
  FROM app_sessions
),
rec AS (
  SELECT lc.customer_id, r.issued_at
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
),
per_user AS (
  SELECT u.customer_id,
         u.player,
         (SELECT COUNT(*) FROM days
          WHERE days.customer_id = u.customer_id AND days.d >= '2026-02-01' AND days.d < '2026-04-01') AS days_before,
         (SELECT COUNT(*) FROM days
          WHERE days.customer_id = u.customer_id AND days.d >= '2026-05-01' AND days.d < '2026-07-01') AS days_after,
         (SELECT COUNT(*) FROM rec
          WHERE rec.customer_id = u.customer_id AND rec.issued_at >= '2026-02-01' AND rec.issued_at < '2026-04-01') AS receipts_before,
         (SELECT COUNT(*) FROM rec
          WHERE rec.customer_id = u.customer_id AND rec.issued_at >= '2026-05-01' AND rec.issued_at < '2026-07-01') AS receipts_after
  FROM u
),
g AS (
  SELECT AVG(days_before) FILTER (WHERE player) AS pd0,
         AVG(days_after) FILTER (WHERE player) AS pd1,
         AVG(days_before) FILTER (WHERE NOT player) AS od0,
         AVG(days_after) FILTER (WHERE NOT player) AS od1,
         AVG(receipts_before) FILTER (WHERE player) AS pr0,
         AVG(receipts_after) FILTER (WHERE player) AS pr1,
         AVG(receipts_before) FILTER (WHERE NOT player) AS or0,
         AVG(receipts_after) FILTER (WHERE NOT player) AS or1
  FROM per_user
)
SELECT m.metric,
       ROUND(m.p0, 2) AS players_before,
       ROUND(m.p1, 2) AS players_after,
       ROUND(m.o0, 2) AS others_before,
       ROUND(m.o1, 2) AS others_after,
       ROUND((m.p1 - m.p0) - (m.o1 - m.o0), 2) AS did
FROM g
CROSS JOIN LATERAL (VALUES
  (1, 'active_days', pd0, pd1, od0, od1),
  (2, 'receipts', pr0, pr1, or0, or1)
) AS m(ord, metric, p0, p1, o0, o1)
ORDER BY m.ord;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path17: Path = {
  id: 17,
  floor: 2,
  title: 'Testy A/B i przyczynowość',
  subtitle: 'Projekt testu i SRM, odczyt wyniku, niepewność w SQL, korelacja a przyczyna',
  sprite: 'magnifier',
  badge: { name: 'Eksperymentatorka', description: 'Ukończona ścieżka 17: Testy A/B i przyczynowość.' },
  lessons: [lesson171, lesson172, lesson173, lesson174],
  plannedLessons: [],
  boss: {
    id: 'boss-17',
    boss: true,
    title: 'Czy gra się opłaciła?',
    difficulty: 3,
    story:
      'Zarząd pyta wprost: gra „Potrząśnij truskawką” kosztuje punkty i kupony. Czy dzięki niej klienci częściej korzystają z aplikacji i częściej kupują? Testu nie było — gra ruszyła 1 kwietnia dla wszystkich. Masz odpowiedzieć różnicą różnic.',
    task:
      'Weź użytkowników aplikacji zainstalowanych przed 1 lutego 2026; gracz to osoba z co najmniej jedną grą. Okres **przed** to luty–marzec 2026, **po** to maj–czerwiec 2026. Dla każdej osoby policz w obu okresach dni z co najmniej jedną sesją i paragony z kartą.\n\n' +
      'Zwróć dwa wiersze (`active_days`, potem `receipts`) z kolumnami: `metric`, `players_before`, `players_after`, `others_before`, `others_after` (średnie na osobę, 2 miejsca) i `did` = (gracze po − gracze przed) − (pozostali po − pozostali przed), 2 miejsca, liczone z niezaokrąglonych średnich.',
    hints: [
      'Najpierw jeden wiersz na osobę z czterema liczbami (dni i paragony przed i po). Osoby bez aktywności mają 0 — podzapytanie `COUNT(*)` to zapewnia.',
      'Średnie w grupach: `AVG(…) FILTER (WHERE player)` i `FILTER (WHERE NOT player)` w jednym wierszu.',
      'Dwa wiersze wyniku: `CROSS JOIN LATERAL (VALUES (1, \'active_days\', …), (2, \'receipts\', …))`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    wrongSolutions: [
      wrong('  SELECT DISTINCT customer_id, started_at::date AS d\n  FROM app_sessions', '  SELECT customer_id, started_at::date AS d\n  FROM app_sessions'),
      wrong('ROUND((m.p1 - m.p0) - (m.o1 - m.o0), 2) AS did', 'ROUND(m.p1 - m.o1, 2) AS did'),
      wrong("days.d >= '2026-02-01' AND days.d < '2026-04-01'", "days.d >= '2026-03-01' AND days.d < '2026-05-01'"),
    ],
    solutionNote:
      'Różnica różnic odejmuje dwie rzeczy naraz: stałą różnicę między grupami (gracze i pozostali mogli różnić się od zawsze) i zmianę w czasie, która spotkała wszystkich (sezon, ceny). Kwiecień jest pominięty, bo to miesiąc przejściowy.',
    definition: {
      id: 'boss-17.definition',
      kind: 'choice',
      prompt: 'Najpierw definicja. Co mierzy różnica różnic?',
      options: [
        { text: 'O ile bardziej zmienili się gracze niż pozostali między okresem przed grą a okresem po niej.', correct: true, why: 'Zmiana pozostałych to punkt odniesienia: co by się działo bez gry.' },
        { text: 'O ile gracze różnią się od pozostałych po starcie gry.', why: 'To porównanie grup, które same się wybrały, z efektem selekcji.' },
        { text: 'O ile gracze zmienili się po starcie gry.', why: 'To przed i po, z całą zmianą w czasie.' },
      ],
      explanation: 'DiD działa, gdy bez zmiany obie grupy szłyby równolegle. Wykres z przykładu w lekcji 17.4 pokazuje, że do marca tak było.',
    },
    insight: {
      id: 'boss-17.insight',
      kind: 'choice',
      prompt: 'Aktywne dni: DiD +25,05 na osobę w dwóch miesiącach. Paragony: DiD +0,05 (gracze 0,81 → 0,94, pozostali 0,88 → 0,95). Co powiesz zarządowi?',
      options: [
        { text: 'Gra mocno zwiększyła korzystanie z aplikacji: ok. 25 dodatkowych dni w dwóch miesiącach. Na zakupy prawie nie wpłynęła: 0,05 paragonu na osobę, w granicach szumu. Jeśli celem są zakupy, nagrody w grze trzeba związać z kuponami na konkretne produkty i sprawdzić to w teście A/B.', correct: true, why: 'Oddzielasz zaangażowanie od zakupów, podajesz niepewność i proponujesz, jak sprawdzić następny pomysł.' },
        { text: 'Gra jest sukcesem: aktywność wzrosła siedmiokrotnie.', why: 'Zarząd pytał też o zakupy, a te się prawie nie zmieniły.' },
        { text: 'Gra nie działa, trzeba ją wyłączyć.', why: 'Działa na aktywność, a to może być wartościowe. Decyzja zależy od kosztu i celu.' },
      ],
      explanation: 'To ta sama historia, co lepkość z lekcji 16.1: metryka, którą łatwo podnieść, nie zawsze przekłada się na wynik biznesowy. Dobra odpowiedź oddziela jedno od drugiego.',
    },
  },
};
