import type { Lesson } from '../types';

/** Miary RFM klienta za ostatnie 12 miesięcy, liczone na „dziś” w danych: 2026-06-30. */
export const RFM_CTE = `rfm AS (
  SELECT lc.customer_id,
         DATE '2026-06-30' - MAX(r.issued_at)::date AS recency_days,
         COUNT(*) AS frequency,
         SUM(r.total_amount) AS monetary
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  WHERE r.issued_at >= '2025-07-01'
  GROUP BY lc.customer_id
)`;

const RFM_RAW = `WITH ${RFM_CTE}
SELECT customer_id, recency_days, frequency, monetary
FROM rfm
ORDER BY customer_id;`;

const SCORES_CTE = `scores AS (
  SELECT customer_id,
         monetary,
         CASE WHEN recency_days <= 30 THEN 3 WHEN recency_days <= 90 THEN 2 ELSE 1 END AS r_score,
         CASE WHEN frequency >= 12 THEN 3 WHEN frequency >= 4 THEN 2 ELSE 1 END AS f_score,
         CASE WHEN monetary >= 600 THEN 3 WHEN monetary >= 200 THEN 2 ELSE 1 END AS m_score
  FROM rfm
)`;

const RFM_SCORES = `WITH ${RFM_CTE},
${SCORES_CTE}
SELECT customer_id,
       r_score,
       f_score,
       m_score,
       r_score::text || f_score::text || m_score::text AS rfm
FROM scores
ORDER BY customer_id;`;

const SEGMENTS = `WITH ${RFM_CTE},
${SCORES_CTE},
seg AS (
  SELECT monetary,
         CASE
           WHEN r_score = 3 AND f_score = 3 THEN 'mistrzowie'
           WHEN r_score = 3 THEN 'obiecujący'
           WHEN f_score >= 2 THEN 'zagrożeni'
           ELSE 'okazjonalni'
         END AS segment
  FROM scores
)
SELECT segment,
       COUNT(*) AS customers,
       ROUND(AVG(monetary), 2) AS avg_monetary,
       ROUND(100 * SUM(monetary) / SUM(SUM(monetary)) OVER (), 1) AS revenue_share_pct
FROM seg
GROUP BY segment
ORDER BY revenue_share_pct DESC;`;

export const lesson122: Lesson = {
  id: '12.2',
  title: 'Segmentacja RFM',
  summary: 'Recency, frequency, monetary: miary na dzień raportu, punkty z progów, kod RFM, segmenty i ich udział w obrocie.',
  sprite: 'star',
  card: {
    intro:
      'RFM to najprostsza segmentacja klientów z samej historii zakupów:\n\n- **R** (*recency*) — ile dni minęło od ostatniego zakupu (mniej = lepiej),\n- **F** (*frequency*) — ile razy kupił w okresie,\n- **M** (*monetary*) — ile wydał w okresie.\n\nKażdą miarę zamienia się na punkty (tu 1–3), a z punktów składa segmenty: klient, który kupuje często i był niedawno, to ktoś inny niż klient częsty, którego nie ma od 3 miesięcy. Miary liczymy za **ostatnie 12 miesięcy** na **dzień raportu** — w tych danych 2026-06-30, nie `CURRENT_DATE`.',
    blocks: [
      { kind: 'syntax', code: "DATE '2026-06-30' - MAX(issued_at)::date AS recency_days   -- date - date = liczba dni\nCOUNT(*)          AS frequency\nSUM(total_amount) AS monetary\n...\nWHERE issued_at >= '2025-07-01'                              -- okno 12 miesięcy\n\nCASE WHEN recency_days <= 30 THEN 3 WHEN recency_days <= 90 THEN 2 ELSE 1 END AS r_score" },
      {
        kind: 'table',
        headers: ['Punkty', 'R: dni od zakupu', 'F: paragony w 12 mies.', 'M: wydane w 12 mies.'],
        rows: [
          ['3', '≤ 30', '≥ 12', '≥ 600 zł'],
          ['2', '31–90', '4–11', '200–599,99 zł'],
          ['1', '> 90', '1–3', '< 200 zł'],
        ],
      },
      {
        kind: 'example',
        title: 'Rozkład punktów R i F',
        sql: "WITH rfm AS (\n  SELECT lc.customer_id,\n         DATE '2026-06-30' - MAX(r.issued_at)::date AS recency_days,\n         COUNT(*) AS frequency\n  FROM receipts AS r\n  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id\n  WHERE r.issued_at >= '2025-07-01'\n  GROUP BY lc.customer_id\n)\nSELECT CASE WHEN recency_days <= 30 THEN 3 WHEN recency_days <= 90 THEN 2 ELSE 1 END AS r_score,\n       CASE WHEN frequency >= 12 THEN 3 WHEN frequency >= 4 THEN 2 ELSE 1 END AS f_score,\n       COUNT(*) AS customers\nFROM rfm\nGROUP BY 1, 2\nORDER BY 1 DESC, 2 DESC;",
        note: 'Siatka R × F to szybki obraz bazy: 89 osób kupuje często i niedawno, ale 64 częstych klientów nie było od ponad miesiąca.',
      },
      {
        kind: 'why',
        title: 'Progi czy NTILE?',
        text: 'W podręcznikach punkty często liczy się `NTILE(5) OVER (ORDER BY …)` — kwintyle. Ale NTILE dzieli wiersze po równo, więc klienci z **tą samą** wartością (np. 7 paragonów) mogą trafić do różnych grup, a wynik zależy od kolejności. Stałe progi biznesowe są powtarzalne i łatwe do wytłumaczenia; kwintyle przydają się, gdy nie znasz jeszcze rozkładu.',
      },
      {
        kind: 'pitfall',
        text: '`CURRENT_DATE` to dzisiejsza data serwera, a dane kończą się 2026-06-30. Recency liczona od `CURRENT_DATE` zestarzeje każdego klienta o te same miesiące i przesunie wszystkich w dół skali. Raport RFM zawsze ma ustaloną datę odniesienia.',
      },
      {
        kind: 'pitfall',
        text: 'Kod `r_score || f_score || m_score` na liczbach całkowitych nie zadziała w PostgreSQL — najpierw rzutuj: `r_score::text || …`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q12.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij miary RFM klienta za 12 miesięcy do 2026-06-30.',
      template: "SELECT lc.customer_id,\n       DATE '2026-06-30' - {{0}}(r.issued_at)::date AS recency_days,\n       COUNT(*) AS frequency,\n       SUM(r.total_amount) AS monetary\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nWHERE r.issued_at {{1}} '2025-07-01'\nGROUP BY lc.customer_id;",
      gaps: [
        { options: ['MAX', 'MIN', 'AVG'], answer: 'MAX', why: { MIN: 'MIN to pierwszy zakup — recency mierzy ostatni.', AVG: 'Średniej daty się nie liczy; recency to dni od ostatniego zakupu.' } },
        { options: ['>=', '<', '='], answer: '>=', why: { '<': 'To zakupy sprzed okna 12 miesięcy.', '=': 'Zostałby jeden dzień.' } },
      ],
      explanation: 'Recency = data raportu − data ostatniego zakupu. Wszystkie trzy miary liczymy w tym samym oknie.',
    },
    {
      id: 'q12.2.2',
      kind: 'choice',
      prompt: 'Klient ostatnio kupił 2026-05-15, w ostatnich 12 miesiącach 9 razy za 540 zł. Jaki ma kod RFM według progów z karty?',
      options: [
        { text: '222', correct: true, why: '46 dni → R = 2; 9 paragonów → F = 2; 540 zł → M = 2.' },
        { text: '322', why: '46 dni to więcej niż 30, więc R = 2.' },
        { text: '232', why: 'F = 3 wymaga co najmniej 12 paragonów.' },
      ],
      explanation: 'Od 15 maja do 30 czerwca jest 46 dni.',
    },
    {
      id: 'q12.2.3',
      kind: 'bug',
      prompt: 'Wszyscy klienci dostali R = 1, choć część kupiła wczoraj. Który fragment jest błędny?',
      fragments: [
        'SELECT lc.customer_id,\n       CURRENT_DATE - MAX(r.issued_at)::date AS recency_days',
        '\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id',
        "\nWHERE r.issued_at >= '2025-07-01'\nGROUP BY lc.customer_id",
      ],
      bugIndex: 0,
      fixedSql: "SELECT lc.customer_id,\n       DATE '2026-06-30' - MAX(r.issued_at)::date AS recency_days",
      fragmentWhy: { 1: 'Złączenie karta → klient jest właściwe.', 2: 'Okno 12 miesięcy jest właściwe.' },
      explanation: 'Dane kończą się 2026-06-30. Od dzisiejszej daty każdy ostatni zakup jest „dawno”.',
    },
    {
      id: 'q12.2.4',
      kind: 'choice',
      prompt: 'Dlaczego w tej lekcji punkty RFM liczymy ze stałych progów, a nie `NTILE(3)`?',
      options: [
        { text: 'NTILE może rozdzielić klientów o tej samej wartości do różnych grup, a progi dają powtarzalny wynik.', correct: true, why: 'Przy wielu remisach (recency, frequency) to realny problem.' },
        { text: 'NTILE nie działa w PostgreSQL.', why: 'Działa — to standardowa funkcja okna (lekcja 6.3).' },
        { text: 'Progi zawsze dają równe grupy.', why: 'Przeciwnie: grupy z progów mają różne liczności.' },
      ],
      explanation: 'NTILE nadaje się do szybkiego podziału na równe części, progi — do segmentacji, którą ktoś będzie czytał co miesiąc.',
    },
    {
      id: 'q12.2.5',
      kind: 'choice',
      prompt: 'Klient ma R = 1 i F = 3: kupował bardzo często, ale nie ma go od ponad 3 miesięcy. Co z nim zrobić?',
      options: [
        { text: 'To klient zagrożony — priorytet do kampanii odzyskiwania.', correct: true, why: 'Był wartościowy, a teraz go tracimy; jest o co walczyć.' },
        { text: 'To mistrz — nagrodzić programem lojalnościowym.', why: 'Mistrz kupuje często **i** niedawno.' },
        { text: 'Pominąć — skoro odszedł, nic nie da się zrobić.', why: 'Właśnie tacy klienci najczęściej reagują na kampanię odzyskania.' },
      ],
      explanation: 'Sens RFM: różne segmenty → różne działania.',
    },
    {
      id: 'q12.2.6',
      kind: 'gap',
      prompt: 'Uzupełnij udział segmentu w obrocie wszystkich segmentów.',
      template: 'SELECT segment,\n       ROUND(100 * SUM(monetary) / {{0}} OVER (), 1) AS revenue_share_pct\nFROM seg\nGROUP BY {{1}};',
      gaps: [
        { options: ['SUM(SUM(monetary))', 'SUM(monetary)', 'COUNT(*)'], answer: 'SUM(SUM(monetary))', why: { 'SUM(monetary)': 'Bez zagnieżdżenia okno nie zsumuje grup — w GROUP BY okno działa na wynikach agregacji.', 'COUNT(*)': 'To liczba klientów, nie obrót.' } },
        { options: ['segment', 'monetary', 'customer_id'], answer: 'segment', why: { monetary: 'Grupowanie po kwocie rozbije segmenty.', customer_id: 'Dostałabyś wiersz na klienta.' } },
      ],
      explanation: 'Okno po GROUP BY: wewnętrzny `SUM` liczy segment, zewnętrzny `SUM(…) OVER ()` — sumę wszystkich segmentów.',
    },
  ],
  problems: [
    {
      id: 'p12.2.1',
      title: 'Miary RFM',
      difficulty: 1,
      story: 'Dział CRM chce posegmentować klientów i prosi o surowe miary RFM.',
      task: 'Dla każdego klienta, który kupił z kartą w ostatnich 12 miesiącach (od 2025-07-01), zwróć `customer_id`, `recency_days` (dni od ostatniego zakupu do daty raportu), `frequency` (liczba paragonów) i `monetary` (suma `total_amount`). Datę raportu ustal w pytaniu o definicję. Sortuj po `customer_id`.',
      hints: ["`DATE '2026-06-30' - MAX(r.issued_at)::date` daje liczbę dni.", 'Klient to `loyalty_cards.customer_id` (lekcja 12.1).'],
      solution: RFM_RAW,
      ordered: true,
      wrongSolutions: [
        RFM_RAW.replace("DATE '2026-06-30' - MAX", 'CURRENT_DATE - MAX'),
        RFM_RAW.replace("  WHERE r.issued_at >= '2025-07-01'\n", ''),
        RFM_RAW.replace('SELECT lc.customer_id,', 'SELECT r.card_id AS customer_id,').replace('GROUP BY lc.customer_id', 'GROUP BY r.card_id'),
      ],
      definition: {
        id: 'p12.2.1.definition',
        kind: 'choice',
        prompt: 'Od jakiej daty liczyć recency w raporcie RFM na koniec czerwca 2026?',
        options: [
          { text: "Od stałej daty raportu: `DATE '2026-06-30'`.", correct: true, why: 'Raport jest powtarzalny: uruchomiony jutro da ten sam wynik.' },
          { text: 'Od `CURRENT_DATE`.', why: 'Wynik zmieniałby się codziennie, a przy starych danych wszyscy wyglądaliby na utraconych.' },
          { text: 'Od daty pierwszego zakupu klienta.', why: 'To staż klienta, nie recency.' },
        ],
        explanation: 'Każdy raport z „dni od…” potrzebuje ustalonej daty odniesienia. W tej bazie to 2026-06-30.',
      },
    },
    {
      id: 'p12.2.2',
      title: 'Kod RFM',
      difficulty: 2,
      story: 'Kampanie w CRM ustawia się po kodzie RFM, np. „wyślij do 3xx”. Potrzebny jest kod dla każdego klienta.',
      task: 'Dla klientów z poprzedniego zadania zwróć `customer_id`, `r_score`, `f_score`, `m_score` (punkty 1–3 według progów z karty) i `rfm` — tekst sklejony z trzech cyfr, np. `\'322\'`. Sortuj po `customer_id`.',
      hints: ['Drugie CTE na miarach: trzy wyrażenia `CASE`.', 'Progi: R ≤ 30 → 3, ≤ 90 → 2; F ≥ 12 → 3, ≥ 4 → 2; M ≥ 600 → 3, ≥ 200 → 2; w pozostałych przypadkach 1.', '`r_score::text || f_score::text || m_score::text`.'],
      solution: RFM_SCORES,
      ordered: true,
      wrongSolutions: [
        RFM_SCORES.replace('WHEN frequency >= 12 THEN 3', 'WHEN frequency > 12 THEN 3'),
        RFM_SCORES.replace('WHEN frequency >= 12 THEN 3 WHEN frequency >= 4 THEN 2', 'WHEN frequency >= 4 THEN 2 WHEN frequency >= 12 THEN 3'),
        RFM_SCORES.replace("DATE '2026-06-30' - MAX", 'CURRENT_DATE - MAX'),
      ],
    },
    {
      id: 'p12.2.3',
      title: 'Segmenty klientów',
      difficulty: 3,
      story: 'Szefowa CRM chce wiedzieć, na którą grupę klientów wydać budżet: ilu ich jest i ile przynoszą.',
      task: 'Przypisz segment według pierwszej pasującej reguły:\n\n1. `mistrzowie` — R = 3 i F = 3,\n2. `obiecujący` — pozostali z R = 3,\n3. `zagrożeni` — pozostali z F ≥ 2,\n4. `okazjonalni` — reszta.\n\nZwróć `segment`, `customers`, `avg_monetary` (średnia `monetary`, 2 miejsca) i `revenue_share_pct` (udział segmentu w sumie `monetary`, 1 miejsce). Sortuj od największego udziału.',
      hints: ['Trzecie CTE: segment z `CASE`; kolejność WHEN ma znaczenie.', 'Udział: `100 * SUM(monetary) / SUM(SUM(monetary)) OVER ()`.'],
      solution: SEGMENTS,
      ordered: true,
      wrongSolutions: [
        SEGMENTS.replace("           WHEN r_score = 3 AND f_score = 3 THEN 'mistrzowie'\n           WHEN r_score = 3 THEN 'obiecujący'\n           WHEN f_score >= 2 THEN 'zagrożeni'", "           WHEN f_score >= 2 AND r_score < 3 THEN 'zagrożeni'\n           WHEN r_score = 3 THEN 'obiecujący'\n           WHEN r_score = 3 AND f_score = 3 THEN 'mistrzowie'"),
        SEGMENTS.replace('ROUND(100 * SUM(monetary) / SUM(SUM(monetary)) OVER (), 1)', 'ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1)'),
      ],
      insight: {
        id: 'p12.2.3.insight',
        kind: 'choice',
        prompt: 'Mistrzowie: 89 osób, 46,2% obrotu. Zagrożeni: 120 osób, 31,0%. Obiecujący: 106 osób, 18,3%. Okazjonalni: 92 osoby, 4,5%. Gdzie wydać budżet na kampanię?',
        options: [
          { text: 'Na zagrożonych: 120 dotąd częstych klientów, którzy przestają przychodzić, a dają prawie 1/3 obrotu.', correct: true, why: 'Największa wartość do uratowania przy realnym ryzyku odejścia.' },
          { text: 'Na mistrzów — przynoszą najwięcej.', why: 'Kupują często i niedawno; rabat dla nich to w dużej mierze dopłata do zakupów, które i tak zrobią.' },
          { text: 'Na okazjonalnych — jest ich dużo i mają z czego rosnąć.', why: 'Dają 4,5% obrotu przy średnio niewielkich wydatkach; zwrot z kampanii będzie najmniejszy.' },
        ],
        explanation: 'Kampania ma zmienić zachowanie. Najwięcej do zmiany jest tam, gdzie wartość jest wysoka, a ryzyko rośnie. Listę takich klientów zbudujesz w bossie ścieżki.',
      },
    },
  ],
};
