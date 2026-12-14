import type { PathReview } from '../types';

/** Powtórki ścieżki 12: fiszki i pytania quizu wybrane do powtórek. */
export const review12: PathReview = {
  pathId: 12,
  quiz: ['q12.1.1', 'q12.1.3', 'q12.2.1', 'q12.2.3', 'q12.3.1', 'q12.3.2', 'q12.4.1', 'q12.4.2'],
  flashcards: [
    // 12.1 Kohorty i retencja
    {
      id: 'f12.1.1',
      lessonId: '12.1',
      front: "Kohorta klienta (`customer_id` z `loyalty_cards`): pierwszy dzień {label}, w którym kupił pierwszy raz.",
      answer: "SELECT lc.customer_id,\n       DATE_TRUNC('{unit}', MIN(r.issued_at))::date AS cohort\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nGROUP BY lc.customer_id;",
      why: 'Klient to `customer_id`, nie karta — po wymianie karty to wciąż ta sama osoba.',
      runnable: true,
      variants: [
        { label: "kwartału", unit: "quarter" },
        { label: "miesiąca", unit: "month" },
        { label: "tygodnia", unit: "week" },
      ],
    },
    {
      id: 'f12.1.2',
      lessonId: '12.1',
      front: 'Numer kwartału od startu kohorty (0 = kwartał pierwszego zakupu).',
      answer: '(EXTRACT(YEAR FROM quarter) - EXTRACT(YEAR FROM cohort)) * 4\n  + EXTRACT(QUARTER FROM quarter) - EXTRACT(QUARTER FROM cohort)',
      why: 'Bez składnika z latami kwartały z kolejnego roku dostałyby ujemne numery.',
    },
    {
      id: 'f12.1.3',
      lessonId: '12.1',
      front: 'Retencja kohorty w kwartale k.',
      answer: '100.0 * active_customers\n  / FIRST_VALUE(active_customers) OVER (PARTITION BY cohort ORDER BY quarter_offset)',
      why: 'Mianownik to wielkość kohorty, czyli aktywni w k = 0. Aktywność liczona przez DISTINCT klient + kwartał.',
    },
    {
      id: 'f12.1.4',
      lessonId: '12.1',
      front: 'Dlaczego pierwsza kohorta w danych bywa podejrzanie duża?',
      answer: 'Ucięcie lewostronne: stali klienci „pierwszy raz” kupują w pierwszym okresie danych.',
      why: 'Taką kohortę pomija się albo opisuje osobno.',
    },
    // 12.2 Segmentacja RFM
    {
      id: 'f12.2.1',
      lessonId: '12.2',
      front: "Miary RFM klienta (`customer_id` przez kartę) z zakupów od {d}: `recency_days` — dni od ostatniego zakupu do 2026-06-30, `frequency` — liczba paragonów, `monetary` — ich suma.",
      answer: "SELECT lc.customer_id,\n       DATE '2026-06-30' - MAX(r.issued_at)::date AS recency_days,\n       COUNT(*) AS frequency,\n       SUM(r.total_amount) AS monetary\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nWHERE r.issued_at >= '{d}'\nGROUP BY lc.customer_id;",
      why: 'Stała data raportu zamiast `CURRENT_DATE` — raport jest powtarzalny.',
      runnable: true,
      variants: [
        { d: "2025-07-01" },
        { d: "2026-01-01" },
        { d: "2026-04-01" },
      ],
    },
    {
      id: 'f12.2.2',
      lessonId: '12.2',
      front: 'Kod RFM z trzech punktów całkowitych.',
      answer: 'r_score::text || f_score::text || m_score::text AS rfm',
      why: 'Operator `||` skleja tekst; liczby trzeba najpierw rzutować.',
    },
    {
      id: 'f12.2.3',
      lessonId: '12.2',
      front: 'Progi czy `NTILE` przy punktach RFM?',
      answer: 'Progi: powtarzalne i zrozumiałe. NTILE dzieli po równo, więc remisy mogą trafić do różnych grup.',
      why: 'NTILE przydaje się, gdy nie znasz jeszcze rozkładu.',
    },
    {
      id: 'f12.2.4',
      lessonId: '12.2',
      front: 'Udział segmentu w obrocie, w zapytaniu z GROUP BY segment.',
      answer: '100 * SUM(monetary) / SUM(SUM(monetary)) OVER ()',
      why: 'Okno po GROUP BY działa na wynikach agregacji — stąd SUM(SUM(…)).',
    },
    // 12.3 Aktywni, uśpieni, utraceni
    {
      id: 'f12.3.1',
      lessonId: '12.3',
      front: 'Liczba klientów w statusach na 2025-12-31 i 2026-06-30. Dni od ostatniego zakupu do tej daty: do 30 — „aktywny”, do 90 — „uśpiony”, więcej — „utracony”. Liczą się klienci z zakupem do tej daty włącznie.',
      answer: "WITH d(as_of) AS (VALUES (DATE '2025-12-31'), (DATE '2026-06-30')),\nlast AS (\n  SELECT d.as_of, lc.customer_id,\n         d.as_of - MAX(r.issued_at)::date AS days\n  FROM d\n  JOIN receipts AS r ON r.issued_at < d.as_of + 1\n  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id\n  GROUP BY d.as_of, lc.customer_id\n)\nSELECT as_of,\n       CASE WHEN days <= 30 THEN 'aktywny' WHEN days <= 90 THEN 'uśpiony' ELSE 'utracony' END AS status,\n       COUNT(*) AS customers\nFROM last\nGROUP BY 1, 2\nORDER BY 1, MIN(days);",
      why: 'Złączenie z nierównością bierze tylko zakupy do dnia as_of włącznie.',
      runnable: true,
    },
    {
      id: 'f12.3.2',
      lessonId: '12.3',
      front: 'Status grudniowy w macierzy przepływów dla klienta bez zakupów przed grudniem.',
      answer: "COALESCE(CASE … WHEN dec.days > 90 THEN 'utracony' END, 'nowy')  -- po jun LEFT JOIN dec",
      why: 'Ostatni warunek jawny, żeby NULL nie wpadł do ELSE i nie udawał „utraconego”.',
    },
    {
      id: 'f12.3.3',
      lessonId: '12.3',
      front: 'Przerwa w dniach od poprzedniego zakupu klienta.',
      answer: 'r.issued_at::date\n  - LAG(r.issued_at::date) OVER (PARTITION BY lc.customer_id ORDER BY r.issued_at)',
      why: 'Pierwszy zakup ma NULL. Na tym sprawdzisz, czy próg churnu nie jest za krótki.',
    },
    {
      id: 'f12.3.4',
      lessonId: '12.3',
      front: 'Jak sprawdzić, czy próg „utracony” jest dobry?',
      answer: 'Policzyć, jaki odsetek klientów miał dłuższą przerwę i wrócił. Jeśli dużo — próg za krótki.',
      why: 'W tej sieci 53,5% klientów z powtórnymi zakupami wróciło po ponad 90 dniach.',
    },
    // 12.4 Lejek i wartość klienta
    {
      id: 'f12.4.1',
      lessonId: '12.4',
      front: 'Każdy zarejestrowany klient z liczbą różnych kart (`cards`) i liczbą paragonów zapłaconych tymi kartami (`receipts`); 0, gdy brak.',
      answer: 'SELECT c.customer_id,\n       COUNT(DISTINCT lc.card_id) AS cards,\n       COUNT(r.receipt_id) AS receipts\nFROM customers AS c\nLEFT JOIN loyalty_cards AS lc ON lc.customer_id = c.customer_id\nLEFT JOIN receipts AS r ON r.card_id = lc.card_id\nGROUP BY c.customer_id;',
      why: 'Oba złączenia LEFT, a `COUNT(kolumna)` zamiast `COUNT(*)` — inaczej znikną albo zawyżą się ci, którzy odpadli.',
      runnable: true,
    },
    {
      id: 'f12.4.2',
      lessonId: '12.4',
      front: 'Konwersja etapu lejka z poprzedniego etapu i od początku.',
      answer: '100.0 * customers / LAG(customers) OVER (ORDER BY step)\n100.0 * customers / FIRST_VALUE(customers) OVER (ORDER BY step)',
      why: 'Etapowa wskazuje dziurę, od początku — jaki odsetek dochodzi do końca.',
    },
    {
      id: 'f12.4.3',
      lessonId: '12.4',
      front: 'Mediana w PostgreSQL.',
      answer: 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY days_to_second)',
      why: 'Przy rozkładach czasu z długim ogonem mediana opisuje typowego klienta lepiej niż średnia.',
    },
    {
      id: 'f12.4.4',
      lessonId: '12.4',
      front: 'Uczciwe porównanie wartości klientów z różnych kohort.',
      answer: "Obrót w stałym oknie od pierwszego zakupu (np. issued_at < first_purchase + INTERVAL '90 days'), tylko klienci z pełnym oknem obserwacji.",
      why: 'Łączny obrót do dziś faworyzuje starsze kohorty.',
    },
  ],
};
