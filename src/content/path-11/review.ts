import type { PathReview } from '../types';

/** Powtórki ścieżki 11: fiszki i pytania quizu wybrane do powtórek. */
export const review11: PathReview = {
  pathId: 11,
  quiz: ['q11.1.1', 'q11.1.4', 'q11.2.1', 'q11.2.2', 'q11.3.1', 'q11.3.3', 'q11.4.1', 'q11.4.3'],
  flashcards: [
    // 11.1 Okres do okresu
    {
      id: 'f11.1.1',
      lessonId: '11.1',
      front: 'Obrót miesięczny sieci i zmiana m/m w % (`mom_pct` = (obrót / obrót poprzedniego miesiąca − 1) × 100, 1 miejsce).',
      answer: "WITH m AS (\n  SELECT DATE_TRUNC('month', issued_at)::date AS month, SUM(total_amount) AS revenue\n  FROM receipts GROUP BY 1\n)\nSELECT month, revenue,\n       ROUND(100 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1), 1) AS mom_pct\nFROM m ORDER BY month;",
      why: 'Najpierw ziarno (miesiąc) w CTE, potem porównanie wierszy oknem.',
      runnable: true,
    },
    {
      id: 'f11.1.2',
      lessonId: '11.1',
      front: 'Złączenie miesiąca z tym samym miesiącem rok wcześniej.',
      answer: "FROM m AS cur\nLEFT JOIN m AS ly ON ly.month = cur.month - INTERVAL '1 year'",
      why: 'Złączenie po dacie jest odporne na brakujące miesiące, `LAG(…, 12)` — nie.',
    },
    {
      id: 'f11.1.3',
      lessonId: '11.1',
      front: 'Obrót narastająco od początku roku (YTD).',
      answer: 'SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month)',
      why: 'PARTITION BY rok zeruje sumę w styczniu.',
    },
    {
      id: 'f11.1.4',
      lessonId: '11.1',
      front: 'Udział wzrósł z 50% do 55%: ile to w p.p. i w %?',
      answer: '5 p.p. (55 − 50), czyli +10% (55 / 50 − 1)',
      why: 'Zmiany udziałów podaje się w punktach procentowych.',
    },
    // 11.2 Trend i sezonowość
    {
      id: 'f11.2.1',
      lessonId: '11.2',
      front: 'Średnia krocząca z bieżącego i 2 poprzednich miesięcy.',
      answer: 'AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
      why: 'Odfiltruj okna niepełne: `COUNT(*)` tą samą ramką = 3.',
    },
    {
      id: 'f11.2.2',
      lessonId: '11.2',
      front: 'Średnia liczba paragonów na dzień ze sprzedażą dla każdego dnia tygodnia (ISODOW: poniedziałek = 1), zaokrąglona do 1 miejsca.',
      answer: "WITH d AS (SELECT issued_at::date AS day, COUNT(*) AS receipts FROM receipts GROUP BY 1)\nSELECT EXTRACT(ISODOW FROM day) AS isodow,\n       ROUND(SUM(receipts)::numeric / COUNT(*), 1) AS per_day\nFROM d GROUP BY 1 ORDER BY 1;",
      why: 'Mianownik = dni, w które sklep był otwarty (niedziele handlowe, święta).',
      runnable: true,
    },
    {
      id: 'f11.2.3',
      lessonId: '11.2',
      front: 'Indeks sezonowości miesiąca w obrębie wyniku.',
      answer: 'ROUND(revenue / AVG(revenue) OVER (), 2) AS season_index',
      why: '1,00 = przeciętny miesiąc; `OVER ()` = średnia ze wszystkich wierszy.',
    },
    // 11.3 Porównywalne sklepy
    {
      id: 'f11.3.1',
      lessonId: '11.3',
      front: 'Warunek LFL dla I półroczy 2025/2026 w tej sieci.',
      answer: 'store_id <> 8\nAND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)',
      why: 'Nowy sklep poza LFL, miesiąc remontu wycięty z obu lat.',
    },
    {
      id: 'f11.3.2',
      lessonId: '11.3',
      front: 'Dwa półrocza w jednym WHERE razem z dodatkowym warunkiem.',
      answer: "WHERE ((issued_at >= '2025-01-01' AND issued_at < '2025-07-01')\n    OR (issued_at >= '2026-01-01' AND issued_at < '2026-07-01'))\n  AND store_id <> 8",
      why: 'AND wiąże mocniej niż OR — bez nawiasu warunek sklepu dotyczy tylko 2026.',
    },
    {
      id: 'f11.3.3',
      lessonId: '11.3',
      front: 'Kiedy sklep otwarty 1 września 2025 wchodzi do LFL r/r?',
      answer: 'Od września 2026 — po 12 pełnych miesiącach działania.',
      why: 'Wcześniej nie ma okresu bazowego do porównania.',
    },
    // 11.4 Skąd wzrost
    {
      id: 'f11.4.1',
      lessonId: '11.4',
      front: 'Rozkład obrotu na składniki.',
      answer: 'obrót = liczba paragonów × średni koszyk\n(1 + zmiana obrotu) = (1 + zmiana paragonów) × (1 + zmiana koszyka)',
      why: 'Ruch i koszyk wymagają różnych działań.',
    },
    {
      id: 'f11.4.2',
      lessonId: '11.4',
      front: 'Wkład sklepu we wzrost sieci (p.p.), gdy sklep mógł nie istnieć rok wcześniej.',
      answer: '100 * (h1_2026 - COALESCE(h1_2025, 0)) / SUM(COALESCE(h1_2025, 0)) OVER ()',
      why: 'Wkłady dzieli się przez całość w okresie bazowym i sumują się do wzrostu całości.',
    },
    {
      id: 'f11.4.3',
      lessonId: '11.4',
      front: 'Test poprawności mostu (wykresu wodospadowego).',
      answer: 'start + suma klocków = koniec (co do grosza)',
      why: 'Rozbieżność oznacza zgubioną albo podwójnie policzoną grupę.',
    },
  ],
};
