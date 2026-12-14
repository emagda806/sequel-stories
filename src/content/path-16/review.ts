import type { PathReview } from '../types';

/** Powtórki ścieżki 16 (aplikacja: analityka produktu): fiszki i pytania quizu. */
export const review16: PathReview = {
  pathId: 16,
  quiz: ['q16.1.2', 'q16.1.4', 'q16.2.1', 'q16.2.4', 'q16.3.2', 'q16.3.4', 'q16.4.2', 'q16.4.5', 'q16.5.1', 'q16.5.4'],
  flashcards: [
    // 16.1 Zdarzenia i aktywni użytkownicy
    {
      id: 'f16.1.1',
      lessonId: '16.1',
      front: "{name}: różni aktywni użytkownicy (osoby z sesją) w każdym {label}; `period` to data początku, chronologicznie.",
      answer: "SELECT DATE_TRUNC('{unit}', started_at)::date AS period,\n       COUNT(DISTINCT customer_id) AS {alias}\nFROM app_sessions\nGROUP BY 1\nORDER BY period;",
      why: 'Liczysz osoby, nie sesje. MAU to osobne `COUNT(DISTINCT …)` za miesiąc, a nie suma DAU.',
      runnable: true,
      variants: [
        { name: "DAU", label: "dniu", unit: "day", alias: "dau" },
        { name: "WAU", label: "tygodniu", unit: "week", alias: "wau" },
        { name: "MAU", label: "miesiącu", unit: "month", alias: "mau" },
      ],
    },
    {
      id: 'f16.1.2',
      lessonId: '16.1',
      front: 'Lepkość aplikacji (stickiness) w miesiącu.',
      answer: '100.0 * AVG(dau) / mau',
      why: 'Średnie DAU z dni miesiąca podzielone przez MAU: jaką część miesiąca przeciętny użytkownik jest aktywny.',
    },
    {
      id: 'f16.1.3',
      lessonId: '16.1',
      front: 'Usuń zdublowane zdarzenia: ta sama osoba i ta sama sekunda startu.',
      answer: 'ROW_NUMBER() OVER (PARTITION BY customer_id, started_at ORDER BY session_id) = 1',
      why: 'Zostaje pierwszy zapis z każdej grupy bliźniaków. Liczbę usuniętych podaj w raporcie.',
    },
    // 16.2 Sesje i serie
    {
      id: 'f16.2.1',
      lessonId: '16.2',
      front: 'Znacznik nowej wizyty po 30 minutach przerwy.',
      answer: "CASE WHEN prev_at IS NULL\n       OR ts - prev_at > INTERVAL '30 minutes'\n     THEN 1 ELSE 0 END AS new_visit",
      why: '`prev_at` to `LAG(ts) OVER (PARTITION BY customer_id ORDER BY ts)`. Suma narastająca znaczników to numer wizyty.',
    },
    {
      id: 'f16.2.2',
      lessonId: '16.2',
      front: 'Wyspy i luki: klucz serii dni z rzędu.',
      answer: 'day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int AS grp',
      why: 'W serii dzień i numer rosną razem, więc różnica jest stała. Najpierw `SELECT DISTINCT` osoba + dzień.',
    },
    {
      id: 'f16.2.3',
      lessonId: '16.2',
      front: "Najdłuższa seria kolejnych dni z sesją dla każdego użytkownika, licząc sesje od {d}.",
      answer: "WITH d AS (\n  SELECT DISTINCT customer_id, started_at::date AS day\n  FROM app_sessions\n  WHERE started_at >= '{d}'\n),\ng AS (\n  SELECT customer_id, day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int AS grp\n  FROM d\n),\ns AS (\n  SELECT customer_id, COUNT(*) AS days\n  FROM g\n  GROUP BY customer_id, grp\n)\nSELECT customer_id, MAX(days) AS longest\nFROM s\nGROUP BY customer_id\nORDER BY longest DESC, customer_id;",
      why: 'Serie to grupy (osoba, grp). Najdłuższa to MAX po osobie.',
      runnable: true,
      variants: [
        { d: "2025-09-01" },
        { d: "2026-01-01" },
        { d: "2026-06-01" },
      ],
    },
    // 16.3 Retencja od instalacji
    {
      id: 'f16.3.1',
      lessonId: '16.3',
      front: 'D1: sesja dokładnie w dniu kalendarzowym po instalacji.',
      answer: 'LEFT JOIN act AS a\n  ON a.customer_id = u.customer_id\n AND a.d = u.installed_at::date + 1',
      why: 'LEFT JOIN zostawia wszystkich w mianowniku, a `COUNT(a.customer_id)` liczy tych, którzy wrócili.',
    },
    {
      id: 'f16.3.2',
      lessonId: '16.3',
      front: 'Flaga „wrócił w pierwszym tygodniu” na użytkownika.',
      answer: 'BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7) AS week1',
      why: 'Okno zaczyna się od dnia 1, bo w dniu 0 aktywny jest każdy. Grupujesz po użytkowniku.',
    },
    {
      id: 'f16.3.3',
      lessonId: '16.3',
      front: 'Kogo zostawić w mianowniku retencji D30?',
      answer: 'Tylko osoby zainstalowane co najmniej 30 dni przed końcem danych.',
      why: 'Inaczej najnowsze kohorty wyglądają na katastrofę — nie miały czasu wrócić (ucięcie prawostronne).',
    },
    // 16.4 Lejek i przypisanie zakupu
    {
      id: 'f16.4.1',
      lessonId: '16.4',
      front: 'Kroki lejka zagnieżdżone na flagach osoby.',
      answer: 'COUNT(*) FILTER (WHERE viewed) AS step2,\nCOUNT(*) FILTER (WHERE viewed AND clicked) AS step3,\nCOUNT(*) FILTER (WHERE viewed AND clicked AND activated) AS step4',
      why: 'Każdy krok wymaga poprzednich, więc lejek nigdy się nie poszerza.',
    },
    {
      id: 'f16.4.2',
      lessonId: '16.4',
      front: 'Otwarcia gazetki po złączeniu z kliknięciami.',
      answer: 'COUNT(DISTINCT v.view_id) AS views,\nCOUNT(c.click_id) AS clicks\n-- FROM leaflet_views AS v LEFT JOIN leaflet_clicks AS c ON c.view_id = v.view_id',
      why: 'Złączenie jeden-do-wielu mnoży wiersze otwarć. LEFT JOIN zachowuje otwarcia bez kliknięć.',
    },
    {
      id: 'f16.4.3',
      lessonId: '16.4',
      front: 'Przypisanie linii paragonu do kliknięcia w gazetce (okno 7 dni).',
      answer: "EXISTS (\n  SELECT 1 FROM clicks AS k\n  WHERE k.customer_id = l.customer_id\n    AND k.product_id = l.product_id\n    AND k.clicked_at < l.issued_at\n    AND k.clicked_at >= l.issued_at - INTERVAL '7 days'\n)",
      why: 'Ta sama osoba, ten sam produkt, kliknięcie przed zakupem. EXISTS liczy linię raz, nawet przy kilku kliknięciach.',
    },
    // 16.5 Wyszukiwarka i oceny
    {
      id: 'f16.5.1',
      lessonId: '16.5',
      front: 'CTR wyszukiwarki.',
      answer: '100.0 * COUNT(clicked_product_id)\n  / COUNT(*) FILTER (WHERE results_count > 0)',
      why: 'Wyszukania bez wyników nie mogły dać kliknięcia, więc nie wchodzą do mianownika.',
    },
    {
      id: 'f16.5.2',
      lessonId: '16.5',
      front: "{which} ocena każdego klienta dla każdego produktu (po `reviewed_at`; przy remisie {tie} `review_id`).",
      answer: "SELECT product_id, customer_id, rating\nFROM (\n  SELECT product_id, customer_id, rating,\n         ROW_NUMBER() OVER (PARTITION BY product_id, customer_id ORDER BY reviewed_at{dir}, review_id{dir}) AS rn\n  FROM product_reviews\n) AS t\nWHERE rn = 1;",
      why: 'Para produkt–klient w PARTITION BY. `review_id` rozstrzyga remis dat.',
      runnable: true,
      variants: [
        { which: "Ostatnia", tie: "wyższy", dir: " DESC" },
        { which: "Pierwsza", tie: "niższy", dir: "" },
      ],
    },
    {
      id: 'f16.5.3',
      lessonId: '16.5',
      front: 'Ranking ocen z „poduszką” (średnia bayesowska).',
      answer: '(reviews * avg_rating + m * C) / (reviews + m)',
      why: 'm wirtualnych ocen równych średniej sklepu C. Mało ocen — wynik blisko C, dużo ocen — blisko własnej średniej.',
    },
  ],
};
