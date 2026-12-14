import type { PathReview } from '../types';

/** Powtórki ścieżki 18 (rozmowa rekrutacyjna): fiszki z wzorców, które padają na rozmowach, i pytania quizu. */
export const review18: PathReview = {
  pathId: 18,
  quiz: ['q18.1.2', 'q18.1.6', 'q18.2.2', 'q18.2.4', 'q18.3.2', 'q18.3.4', 'q18.4.2', 'q18.4.4', 'q18.5.4', 'q18.5.5', 'q18.6.2', 'q18.6.4'],
  flashcards: [
    // 18.1 Rozmowa z HR
    {
      id: 'f18.1.1',
      lessonId: '18.1',
      front: "Udział każdej wartości `{col}` ({label}) w liczbie użytkowników aplikacji, w %, 1 miejsce, w jednym zapytaniu.",
      answer: "SELECT {col},\n       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct\nFROM app_users\nGROUP BY {col};",
      why: '`SUM(COUNT(*)) OVER ()` sumuje wszystkie grupy obok każdej z nich — gotowy mianownik.',
      runnable: true,
      variants: [
        { col: "channel", label: "kanał pozyskania" },
        { col: "platform", label: "system telefonu" },
        { col: "ab_group", label: "grupa testu, także brak grupy" },
      ],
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
      front: "Wszyscy użytkownicy aplikacji i liczba ich aktywacji kuponów od {d} (`activations`), także z zerem.",
      answer: "SELECT u.customer_id, COUNT(a.activation_id) AS activations\nFROM app_users AS u\nLEFT JOIN coupon_activations AS a\n  ON a.customer_id = u.customer_id\n AND a.activated_at >= '{d}'\nGROUP BY u.customer_id;",
      why: 'Warunek na prawą tabelę idzie do ON — w WHERE zamieniłby LEFT JOIN w INNER JOIN.',
      runnable: true,
      variants: [
        { d: "2026-06-01" },
        { d: "2026-04-01" },
        { d: "2026-01-01" },
      ],
    },
    // 18.2 Zestaw A
    {
      id: 'f18.2.1',
      lessonId: '18.2',
      front: "DAU (osoby, nie sesje) dla każdego dnia {label}.",
      answer: "SELECT started_at::date AS day, COUNT(DISTINCT customer_id) AS dau\nFROM app_sessions\nWHERE started_at >= '{d1}'\n  AND started_at < '{d2}'\nGROUP BY 1\nORDER BY 1;",
      why: 'DAU liczy różne osoby — `COUNT(*)` liczyłoby też duplikaty i kolejne sesje.',
      runnable: true,
      variants: [
        { label: "czerwca 2026", d1: "2026-06-01", d2: "2026-07-01" },
        { label: "maja 2026", d1: "2026-05-01", d2: "2026-06-01" },
        { label: "grudnia 2025", d1: "2025-12-01", d2: "2026-01-01" },
      ],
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
      front: "{name} czasu sesji w aplikacji w sekundach (PostgreSQL, percentyl ciągły).",
      answer: "SELECT PERCENTILE_CONT({p}) WITHIN GROUP (ORDER BY duration_sec) AS {alias}\nFROM app_sessions;",
      why: "W BigQuery: `APPROX_QUANTILES(duration_sec, 100)[OFFSET(n)]` dla n-tego percentyla.",
      runnable: true,
      variants: [
        { name: "Mediana", p: "0.5", alias: "median_sec" },
        { name: "90. percentyl", p: "0.9", alias: "p90_sec" },
        { name: "25. percentyl", p: "0.25", alias: "p25_sec" },
      ],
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
      front: "CTR wyszukiwarki {label} w %, 1 miejsce: wyszukiwania z kliknięciem (`clicked_product_id`) wśród wyszukiwań, które miały wyniki.",
      answer: "SELECT ROUND(100.0 * COUNT(clicked_product_id) / COUNT(*), 1) AS ctr_pct\nFROM search_events\nWHERE results_count > 0\n  AND searched_at >= '{d}';",
      why: 'Wyszukiwania bez wyników nie mogły zostać kliknięte — nie należą do mianownika.',
      runnable: true,
      variants: [
        { label: "za cały okres", d: "2025-09-01" },
        { label: "od początku 2026", d: "2026-01-01" },
        { label: "w czerwcu 2026", d: "2026-06-01" },
      ],
    },
    // 18.4 Zestaw C
    {
      id: 'f18.4.1',
      lessonId: '18.4',
      front: "{name} (różni użytkownicy z sesją w {label}) i zmiana {chg} w % (`{pct}`, 1 miejsce).",
      answer: "WITH m AS (\n  SELECT DATE_TRUNC('{unit}', started_at)::date AS period, COUNT(DISTINCT customer_id) AS {alias}\n  FROM app_sessions\n  GROUP BY 1\n)\nSELECT period, {alias},\n       ROUND(100.0 * ({alias} - LAG({alias}) OVER (ORDER BY period)) / LAG({alias}) OVER (ORDER BY period), 1) AS {pct}\nFROM m\nORDER BY period;",
      why: "`LAG` w oknie posortowanym po okresie daje poprzedni okres.",
      runnable: true,
      variants: [
        { name: "MAU", label: "miesiącu", chg: "m/m", pct: "mom_pct", unit: "month", alias: "mau" },
        { name: "WAU", label: "tygodniu", chg: "t/t", pct: "wow_pct", unit: "week", alias: "wau" },
        { name: "QAU", label: "kwartale", chg: "k/k", pct: "qoq_pct", unit: "quarter", alias: "qau" },
      ],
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
      front: "Odsetek zrealizowanych aktywacji kuponów (z `redeemed_receipt_id`) {label}, w %, 1 miejsce.",
      answer: "SELECT ROUND(100.0 * COUNT(redeemed_receipt_id) / COUNT(*), 1) AS redeem_pct\nFROM coupon_activations\nWHERE activated_at >= '{d}';",
      why: '`COUNT(kolumna)` pomija NULL-e, czyli niezrealizowane kupony.',
      runnable: true,
      variants: [
        { label: "za cały okres", d: "2025-09-01" },
        { label: "wśród aktywacji od 2026-01-01", d: "2026-01-01" },
        { label: "wśród aktywacji od 2026-04-01", d: "2026-04-01" },
      ],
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
    // 18.6 Runda w stylu Spotify
    {
      id: 'f18.6.1',
      lessonId: '18.6',
      front: 'Liczba gier i liczba różnych graczy w czerwcu 2026, policzone z logu zdarzeń: gry (`shake_plays`) połączone z otwarciami gazetki (`leaflet_views`) przez `UNION ALL`, z etykietą `feature` (`gra`, `gazetka`). Zwróć `feature`, `events`, `users`, sortuj po `feature`.',
      answer: "WITH e AS (\n  SELECT 'gra' AS feature, customer_id FROM shake_plays\n  WHERE played_at >= '2026-06-01' AND played_at < '2026-07-01'\n  UNION ALL\n  SELECT 'gazetka', customer_id FROM leaflet_views\n  WHERE opened_at >= '2026-06-01' AND opened_at < '2026-07-01'\n)\nSELECT feature, COUNT(*) AS events, COUNT(DISTINCT customer_id) AS users\nFROM e\nGROUP BY feature\nORDER BY feature;",
      why: '`UNION` bez `ALL` skleiłby powtarzające się zdarzenia tej samej osoby i liczba zdarzeń zrównałaby się z liczbą osób.',
      runnable: true,
    },
    {
      id: 'f18.6.2',
      lessonId: '18.6',
      front: 'RANK, DENSE_RANK, ROW_NUMBER: jakie miejsca dostaną wyniki 30, 25, 25, 20?',
      answer: 'RANK: 1, 2, 2, 4\nDENSE_RANK: 1, 2, 2, 3\nROW_NUMBER: 1, 2, 3, 4 (kolejność remisu dowolna bez drugiego klucza)',
      why: 'Lista przebojów to zwykle RANK, „top 3 poziomy cen” to DENSE_RANK, „jeden wiersz na grupę” to ROW_NUMBER z drugim kluczem.',
    },
    {
      id: 'f18.6.3',
      lessonId: '18.6',
      front: 'Dla każdego dnia od 24 do 30 czerwca 2026: liczba różnych graczy w ostatnich 7 dniach (od `day - 6` do `day` włącznie), kolumny `day`, `players_7d`, sortuj po dniu.',
      answer: "WITH days AS (\n  SELECT generate_series(DATE '2026-06-24', DATE '2026-06-30', INTERVAL '1 day')::date AS day\n),\np AS (\n  SELECT DISTINCT customer_id, played_at::date AS d FROM shake_plays\n)\nSELECT days.day, COUNT(DISTINCT p.customer_id) AS players_7d\nFROM days\nLEFT JOIN p ON p.d BETWEEN days.day - 6 AND days.day\nGROUP BY days.day\nORDER BY days.day;",
      why: 'Kalendarz jako lewa tabela i złączenie zakresem dat. `COUNT(DISTINCT …) OVER` w PostgreSQL nie istnieje.',
      runnable: true,
    },
  ],
};
