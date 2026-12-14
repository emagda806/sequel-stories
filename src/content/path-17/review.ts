import type { PathReview } from '../types';

/** Powtórki ścieżki 17 (testy A/B i przyczynowość): fiszki i pytania quizu. */
export const review17: PathReview = {
  pathId: 17,
  quiz: ['q17.1.2', 'q17.1.3', 'q17.2.2', 'q17.2.3', 'q17.3.2', 'q17.3.5', 'q17.4.2', 'q17.4.4'],
  flashcards: [
    // 17.1 Projekt testu i kontrola losowania
    {
      id: 'f17.1.1',
      lessonId: '17.1',
      front: 'Jednostka testu A/B w aplikacji i na czym sprawdzasz proporcje grup.',
      answer: 'Użytkownik (customer_id) — ten sam, którego losowano. Proporcje liczysz na użytkownikach, nie na sesjach ani otwarciach.',
      why: 'Zdarzenia zależą od tego, co zmienia test, i nie są niezależne.',
    },
    {
      id: 'f17.1.2',
      lessonId: '17.1',
      front: 'Chi-kwadrat dla podziału 50/50 (kontrola SRM).',
      answer: '((a - (a + b) / 2.0) ^ 2 + (b - (a + b) / 2.0) ^ 2) / ((a + b) / 2.0)',
      why: 'Powyżej 3,84 proporcje odbiegają od 50/50 bardziej, niż daje przypadek — szukaj błędu przydziału.',
    },
    {
      id: 'f17.1.3',
      lessonId: '17.1',
      front: "Uczestnicy testu ekranu głównego z grupy {label} (`ab_group`): przydzieleni i z sesją w czasie testu (od 2026-05-04 do 2026-05-31).",
      answer: "SELECT u.customer_id, u.ab_group\nFROM app_users AS u\nWHERE u.ab_group IN ({groups})\n  AND EXISTS (SELECT 1 FROM app_sessions AS s\n              WHERE s.customer_id = u.customer_id\n                AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01');",
      why: 'Przydzieleni i aktywni w czasie testu — tylko oni mogli zobaczyć ekran.',
      runnable: true,
      variants: [
        { label: "A albo B", groups: "'A', 'B'" },
        { label: "A", groups: "'A'" },
        { label: "B", groups: "'B'" },
      ],
    },
    // 17.2 Odczyt wyniku
    {
      id: 'f17.2.1',
      lessonId: '17.2',
      front: 'Odsetek użytkowników z flagą w grupie.',
      answer: '100.0 * AVG(flag::int)',
      why: 'Średnia z 0/1 to odsetek. Flagę liczysz najpierw na osobę.',
    },
    {
      id: 'f17.2.2',
      lessonId: '17.2',
      front: 'Zmiana względna B wobec A.',
      answer: '100 * (b - a) / a AS lift_pct',
      why: 'Przy odsetkach podawaj też różnicę w punktach procentowych: b − a.',
    },
    {
      id: 'f17.2.3',
      lessonId: '17.2',
      front: 'Metryki w kolumnach zamień na wiersze.',
      answer: "CROSS JOIN LATERAL (VALUES\n  (1, 'leaflet_pct', a.leaflet_pct, b.leaflet_pct),\n  (2, 'sessions_per_user', a.sessions_per_user, b.sessions_per_user)\n) AS m(ord, metric, a, b)",
      why: 'Jedna linia na metrykę — tabela wyniku czytelna dla szefowej.',
    },
    // 17.3 Czy to przypadek
    {
      id: 'f17.3.1',
      lessonId: '17.3',
      front: '95% przedział ufności dla średniej.',
      answer: 'AVG(x) ± 1.96 * STDDEV_SAMP(x) / SQRT(COUNT(*)::numeric)',
      why: 'sd / √n to błąd standardowy średniej. Czterokrotnie więcej osób daje dwa razy węższy przedział.',
    },
    {
      id: 'f17.3.2',
      lessonId: '17.3',
      front: 'Statystyka z dla dwóch proporcji.',
      answer: '(p_b - p_a) / SQRT(p_pool * (1 - p_pool) * (1.0 / n_a + 1.0 / n_b))',
      why: 'p_pool = (x_a + x_b) / (n_a + n_b). |z| > 1,96 → istotne na poziomie 5%.',
    },
    {
      id: 'f17.3.3',
      lessonId: '17.3',
      front: 'Histogram w przedziałach po 5 z ostatnim otwartym (20+).',
      answer: 'LEAST(x / 5, 4) * 5 AS bucket_from   -- x całkowite',
      why: 'Dzielenie całkowite daje numer przedziału. Alternatywa: WIDTH_BUCKET(x, 0, 20, 4).',
    },
    // 17.4 Korelacja a przyczyna
    {
      id: 'f17.4.1',
      lessonId: '17.4',
      front: 'Różnica różnic (DiD).',
      answer: '(gracze_po - gracze_przed) - (pozostali_po - pozostali_przed)',
      why: 'Usuwa stałą różnicę między grupami i zmianę w czasie. Zakłada równoległe trendy bez zmiany.',
    },
    {
      id: 'f17.4.2',
      lessonId: '17.4',
      front: 'Wynik standaryzowany według warstw (np. kanału).',
      answer: 'SUM(rate_w_warstwie * udzial_warstwy_w_calosci)',
      why: 'Wspólne wagi dla porównywanych grup usuwają różnicę składu.',
    },
    {
      id: 'f17.4.3',
      lessonId: '17.4',
      front: 'Użytkownicy funkcji X robią więcej Y. Pierwsze pytanie?',
      answer: 'Kto wybiera funkcję X i czy ci ludzie różnili się już przed jej startem?',
      why: 'Efekt selekcji: grupa, która sama się wybrała, może różnić się we wszystkim.',
    },
  ],
};
