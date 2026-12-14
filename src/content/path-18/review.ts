import type { PathReview } from '../types';

/** Powtórki ścieżki 18 (rozmowa rekrutacyjna): fiszki z wzorców, które padają na rozmowach, i pytania quizu. */
export const review18: PathReview = {
  pathId: 18,
  quiz: ['q18.1.2', 'q18.1.6', 'q18.2.2', 'q18.2.4', 'q18.3.2', 'q18.3.4', 'q18.4.2', 'q18.4.4', 'q18.5.4', 'q18.5.5'],
  flashcards: [
    // 18.1 Rozmowa z HR
    {
      id: 'f18.1.1',
      lessonId: '18.1',
      front: 'Udział każdego kanału (`channel`) w liczbie użytkowników aplikacji, w %, w jednym zapytaniu.',
      answer: 'SELECT channel,\n       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct\nFROM app_users\nGROUP BY channel;',
      why: '`SUM(COUNT(*)) OVER ()` sumuje wszystkie grupy obok każdej z nich — gotowy mianownik.',
      runnable: true,
    },
    {
      id: 'f18.1.2',
      lessonId: '18.1',
      front: 'Klienci, których nikt nie polecił — bezpiecznie, mimo NULL-i w `referred_by`.',
      answer: 'SELECT c.customer_id\nFROM customers AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM app_users AS u WHERE u.referred_by = c.customer_id\n);',
      why: '`NOT IN` z NULL-em na liście zwraca zero wierszy; `NOT EXISTS` działa zawsze.',
      runnable: true,
    },
    {
      id: 'f18.1.3',
      lessonId: '18.1',
      front: 'Wszyscy użytkownicy aplikacji i liczba ich aktywacji kuponów od 2026-06-01 (`june_activations`), także z zerem.',
      answer: "SELECT u.customer_id, COUNT(a.activation_id) AS june_activations\nFROM app_users AS u\nLEFT JOIN coupon_activations AS a\n  ON a.customer_id = u.customer_id\n AND a.activated_at >= '2026-06-01'\nGROUP BY u.customer_id;",
      why: 'Warunek na prawą tabelę idzie do ON — w WHERE zamieniłby LEFT JOIN w INNER JOIN.',
      runnable: true,
    },
    // 18.2 Zestaw A
    {
      id: 'f18.2.1',
      lessonId: '18.2',
      front: 'DAU (osoby, nie sesje) dla każdego dnia czerwca 2026.',
      answer: "SELECT started_at::date AS day, COUNT(DISTINCT customer_id) AS dau\nFROM app_sessions\nWHERE started_at >= '2026-06-01'\nGROUP BY 1\nORDER BY 1;",
      why: 'DAU liczy różne osoby — `COUNT(*)` liczyłoby też duplikaty i kolejne sesje.',
      runnable: true,
    },
    {
      id: 'f18.2.2',
      lessonId: '18.2',
      front: 'Klucz „wyspy” dla serii kolejnych dni gry jednego klienta.',
      answer: 'day - (ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day))::int AS grp',
      why: 'Dni jednej serii dają tę samą różnicę; najpierw `DISTINCT` na datach.',
    },
    {
      id: 'f18.2.3',
      lessonId: '18.2',
      front: 'Top 3 wyniki w grupie z remisami — szkielet.',
      answer: 'WITH r AS (\n  SELECT *, DENSE_RANK() OVER (PARTITION BY grupa ORDER BY miara DESC) AS rk\n  FROM t\n)\nSELECT * FROM r WHERE rk <= 3;',
      why: 'Funkcja okna liczy się po WHERE, więc filtr idzie piętro wyżej.',
    },
    // 18.3 Zestaw B
    {
      id: 'f18.3.1',
      lessonId: '18.3',
      front: 'Mediana czasu sesji w aplikacji (PostgreSQL).',
      answer: 'SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_sec) AS median_sec\nFROM app_sessions;',
      why: 'W BigQuery: `APPROX_QUANTILES(duration_sec, 2)[OFFSET(1)]`.',
      runnable: true,
    },
    {
      id: 'f18.3.2',
      lessonId: '18.3',
      front: 'Najnowsza ocena każdego klienta dla każdego produktu.',
      answer: 'SELECT *\nFROM (\n  SELECT r.*, ROW_NUMBER() OVER (PARTITION BY customer_id, product_id\n                                ORDER BY reviewed_at DESC, review_id DESC) AS rn\n  FROM product_reviews AS r\n) AS x\nWHERE rn = 1;',
      why: 'ROW_NUMBER z kluczem duplikatu w PARTITION BY zostawia dokładnie jeden wiersz.',
      runnable: true,
    },
    {
      id: 'f18.3.3',
      lessonId: '18.3',
      front: 'CTR wyszukiwarki w %, 1 miejsce: wyszukiwania z kliknięciem (`clicked_product_id`) wśród wyszukiwań, które miały wyniki.',
      answer: 'SELECT ROUND(100.0 * COUNT(clicked_product_id) / COUNT(*), 1) AS ctr_pct\nFROM search_events\nWHERE results_count > 0;',
      why: 'Wyszukiwania bez wyników nie mogły zostać kliknięte — nie należą do mianownika.',
      runnable: true,
    },
    // 18.4 Zestaw C
    {
      id: 'f18.4.1',
      lessonId: '18.4',
      front: 'MAU (różni użytkownicy z sesją w miesiącu) i zmiana m/m w % (`mom_pct`, 1 miejsce).',
      answer: "WITH m AS (\n  SELECT DATE_TRUNC('month', started_at)::date AS month, COUNT(DISTINCT customer_id) AS mau\n  FROM app_sessions\n  GROUP BY 1\n)\nSELECT month, mau,\n       ROUND(100.0 * (mau - LAG(mau) OVER (ORDER BY month)) / LAG(mau) OVER (ORDER BY month), 1) AS mom_pct\nFROM m\nORDER BY month;",
      why: '`LAG` w oknie posortowanym po miesiącu daje poprzedni miesiąc.',
      runnable: true,
    },
    {
      id: 'f18.4.2',
      lessonId: '18.4',
      front: 'Warunek „wrócił w dniach 1–7 po instalacji” (retencja D7).',
      answer: 'EXISTS (\n  SELECT 1 FROM act AS a\n  WHERE a.customer_id = u.customer_id\n    AND a.d BETWEEN u.d0 + 1 AND u.d0 + 7\n)',
      why: 'Dzień instalacji (d0) nie wchodzi do okna — wtedy każdy ma sesję.',
    },
    {
      id: 'f18.4.3',
      lessonId: '18.4',
      front: 'Odsetek zrealizowanych aktywacji kuponów (z `redeemed_receipt_id`) w %, 1 miejsce.',
      answer: 'SELECT ROUND(100.0 * COUNT(redeemed_receipt_id) / COUNT(*), 1) AS redeem_pct\nFROM coupon_activations;',
      why: '`COUNT(kolumna)` pomija NULL-e, czyli niezrealizowane kupony.',
      runnable: true,
    },
    // 18.5 Runda w stylu Meta
    {
      id: 'f18.5.1',
      lessonId: '18.5',
      front: 'Średni łączny czas w aplikacji na aktywny dzień użytkownika w czerwcu 2026, w minutach, 1 miejsce, bez zdublowanych sesji (ten sam klient, `started_at` i czas trwania).',
      answer: "WITH s AS (\n  SELECT DISTINCT customer_id, started_at, duration_sec\n  FROM app_sessions\n  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'\n),\nd AS (\n  SELECT customer_id, started_at::date AS day, SUM(duration_sec) AS sec\n  FROM s\n  GROUP BY customer_id, started_at::date\n)\nSELECT ROUND(AVG(sec) / 60.0, 1) AS minutes_per_day\nFROM d;",
      why: 'Najpierw suma w dniu użytkownika, potem średnia. Średnia z sesji dałaby czas jednej wizyty.',
      runnable: true,
    },
    {
      id: 'f18.5.2',
      lessonId: '18.5',
      front: 'Rozbicie MAU: jak zmiana MAU między miesiącami rozkłada się na składniki?',
      answer: 'MAU(m) = MAU(m − 1) + nowi + powracający po przerwie − odchodzący\n\nnowi: pierwszy aktywny miesiąc\nutrzymani: aktywni też w m − 1\npowracający: aktywni kiedyś, ale nie w m − 1\nodchodzący: aktywni w m − 1, a w m nie',
      why: 'Pokazuje, czy wzrost robią nowi, czy to, że ludzie zostają. `LAG(month)` po kliencie rozróżnia nowych, utrzymanych i powracających.',
    },
    {
      id: 'f18.5.3',
      lessonId: '18.5',
      front: 'Krzywa aktywności czerwca 2026: dla każdej liczby dni z sesją (`active_days`) liczba użytkowników (`users`). Sortuj po liczbie dni.',
      answer: "WITH d AS (\n  SELECT customer_id, COUNT(DISTINCT started_at::date) AS active_days\n  FROM app_sessions\n  WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'\n  GROUP BY customer_id\n)\nSELECT active_days, COUNT(*) AS users\nFROM d\nGROUP BY active_days\nORDER BY active_days;",
      why: 'Histogram dni aktywności pokazuje, czy są stali bywalcy. Średnia liczba dni by to ukryła.',
      runnable: true,
    },
  ],
};
