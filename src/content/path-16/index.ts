import type { Path } from '../types';
import { lesson161 } from './lesson-16-1';
import { lesson162 } from './lesson-16-2';
import { lesson163 } from './lesson-16-3';
import { lesson164 } from './lesson-16-4';
import { lesson165 } from './lesson-16-5';

const BOSS_SOLUTION = `WITH days AS (
  SELECT generate_series('2026-06-01'::date, '2026-06-30'::date, INTERVAL '1 day')::date AS day
),
act AS (
  SELECT DISTINCT s.customer_id,
         u.platform,
         s.started_at::date AS day
  FROM app_sessions AS s
  JOIN app_users AS u ON u.customer_id = s.customer_id
  WHERE s.started_at >= '2026-06-01' AND s.started_at < '2026-07-01'
),
daily AS (
  SELECT p.platform,
         d.day,
         COUNT(a.customer_id) AS dau
  FROM (SELECT DISTINCT platform FROM app_users) AS p
  CROSS JOIN days AS d
  LEFT JOIN act AS a ON a.platform = p.platform AND a.day = d.day
  GROUP BY p.platform, d.day
),
per_user AS (
  SELECT u.platform,
         u.customer_id,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = u.customer_id
                   AND v.opened_at >= '2026-06-01' AND v.opened_at < '2026-07-01') AS leaflet,
         EXISTS (SELECT 1 FROM coupon_activations AS c
                 WHERE c.customer_id = u.customer_id
                   AND c.activated_at >= '2026-06-01' AND c.activated_at < '2026-07-01'
                   AND c.redeemed_receipt_id IS NOT NULL) AS redeemed
  FROM (SELECT DISTINCT customer_id, platform FROM act) AS u
),
summary AS (
  SELECT platform,
         COUNT(*) AS mau,
         ROUND(100.0 * COUNT(*) FILTER (WHERE leaflet) / COUNT(*), 1) AS leaflet_pct,
         ROUND(100.0 * COUNT(*) FILTER (WHERE redeemed) / COUNT(*), 1) AS redeem_pct
  FROM per_user
  GROUP BY platform
)
SELECT s.platform,
       s.mau,
       ROUND(AVG(d.dau), 2) AS avg_dau,
       ROUND(100.0 * AVG(d.dau) / s.mau, 1) AS stickiness_pct,
       s.leaflet_pct,
       s.redeem_pct
FROM summary AS s
JOIN daily AS d ON d.platform = s.platform
GROUP BY s.platform, s.mau, s.leaflet_pct, s.redeem_pct
ORDER BY s.platform;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path16: Path = {
  id: 16,
  floor: 2,
  title: 'Aplikacja: analityka produktu',
  subtitle: 'Aktywni użytkownicy, sesje i serie, retencja od instalacji, lejek, wyszukiwarka i oceny',
  sprite: 'sparkle',
  badge: { name: 'Analityczka Produktu', description: 'Ukończona ścieżka 16: Aplikacja: analityka produktu.' },
  lessons: [lesson161, lesson162, lesson163, lesson164, lesson165],
  plannedLessons: [],
  boss: {
    id: 'boss-16',
    boss: true,
    title: 'Raport miesięczny aplikacji',
    difficulty: 3,
    story:
      'Zarząd dostaje co miesiąc jedną tabelę o aplikacji, z podziałem na platformy. Szefowa produktu prosi, żebyś przygotowała ją za czerwiec 2026: ilu ludzi używa aplikacji, jak często wracają i czy aplikacja prowadzi do gazetki i kuponów.',
    task:
      'Dla każdej platformy, na podstawie aktywności w czerwcu 2026, zwróć:\n\n' +
      '- `platform`, `mau` (różne osoby z sesją w czerwcu),\n' +
      '- `avg_dau` — średnie DAU ze **wszystkich 30 dni** czerwca, także dni bez żadnej sesji na tej platformie (2 miejsca),\n' +
      '- `stickiness_pct` — `avg_dau` / `mau` w procentach (1 miejsce),\n' +
      '- `leaflet_pct` — odsetek osób z `mau`, które w czerwcu otworzyły gazetkę (1 miejsce),\n' +
      '- `redeem_pct` — odsetek osób z `mau`, które zrealizowały co najmniej jeden kupon aktywowany w czerwcu (1 miejsce).\n\n' +
      'Sortuj po `platform`.',
    hints: [
      'Dni czerwca weź z `generate_series`, a platformy z `SELECT DISTINCT platform FROM app_users`. `CROSS JOIN` daje każdą parę platforma–dzień, a `LEFT JOIN` z aktywnością zostawia dni z zerem.',
      'DAU: `COUNT(a.customer_id)` po `LEFT JOIN` — w pustym dniu wyjdzie 0.',
      'Gazetkę i kupon licz jako flagi `EXISTS` na osobę, a dopiero potem procent na platformie.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    wrongSolutions: [
      wrong('  CROSS JOIN days AS d\n  LEFT JOIN act AS a ON a.platform = p.platform AND a.day = d.day', '  JOIN act AS a ON a.platform = p.platform\n  JOIN days AS d ON a.day = d.day'),
      wrong('  SELECT DISTINCT s.customer_id,\n         u.platform,', '  SELECT s.customer_id,\n         u.platform,'),
      wrong("                   AND c.activated_at >= '2026-06-01' AND c.activated_at < '2026-07-01'\n", ''),
      wrong("                   AND c.redeemed_receipt_id IS NOT NULL) AS redeemed", ') AS redeemed'),
    ],
    solutionNote:
      'Ten raport łączy trzy „ziarna”: dzień (DAU), osobę (MAU, gazetka, kupon) i platformę. Każde ziarno liczysz w osobnym CTE, a platforma łączy je na końcu. Siatka dni z `generate_series` chroni średnią przed pominięciem dni bez aktywności.',
    definition: {
      id: 'boss-16.definition',
      kind: 'choice',
      prompt: 'Najpierw definicja. W wersji przez przeglądarkę 8 dni czerwca nie miało żadnej sesji. Jak liczysz średnie DAU?',
      options: [
        { text: 'Suma DAU ze wszystkich 30 dni podzielona przez 30 — dni bez sesji liczą się jako 0.', correct: true, why: 'Średnia dzienna to średnia z dni kalendarza, nie z dni, w których coś się działo.' },
        { text: 'Średnia z 22 dni, w których była aktywność.', why: 'To zawyża wynik: puste dni też są częścią miesiąca.' },
        { text: 'MAU podzielone przez 30.', why: 'To mówi, ilu ludzi przypada na dzień, gdyby każdy był aktywny tylko raz. To nie DAU.' },
      ],
      explanation: 'Przy małych grupach (kraj, platforma, nowa funkcja) puste dni są częste. Bez siatki dni średnia rośnie, a lepkość wygląda lepiej niż jest.',
    },
    insight: {
      id: 'boss-16.insight',
      kind: 'choice',
      prompt: 'Android: 130 osób, lepkość 30,6%, gazetka 76,9%, kupony 9,2%. iOS: 115, 32,3%, 79,1%, 11,3%. Przeglądarka: 15 osób, 7,3%, 66,7%, 6,7%. Jak to podsumujesz zarządowi?',
      options: [
        { text: 'Aplikacje na telefon mają podobne, dobre wyniki: co trzeci dzień w aplikacji, trzy czwarte osób otwiera gazetkę, co dziesiąta realizuje kupon. Przeglądarka jest mała i rzadko używana, bo nie ma tam gry. Następny krok to podniesienie realizacji kuponów.', correct: true, why: 'Porównujesz platformy z uwzględnieniem liczności, podajesz przyczynę różnicy i wskazujesz, nad czym pracować.' },
        { text: 'iOS jest lepszy od Androida we wszystkim, więc trzeba przenieść klientów na iOS.', why: 'Różnice 1,5–2 punktów przy ok. 120 osobach mogą być przypadkiem. Platformy klienci wybierają sami.' },
        { text: 'Wersja przez przeglądarkę realizuje tylko 6,7% kuponów, więc trzeba ją wyłączyć.', why: 'To jedna osoba na 15. Z takiej liczby nie da się wyciągnąć wniosku.' },
      ],
      explanation: 'Raport dla zarządu to liczby, ich kontekst i jedna rekomendacja. Różnice w małych grupach opisuj ostrożnie. Jak sprawdzić, czy różnica jest prawdziwa, pokazuje ścieżka 17.',
    },
  },
};
