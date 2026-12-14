import type { Lesson } from '../types';

const STORE_MEDIAN = `SELECT st.store_id, st.name,
       COUNT(*) AS receipts,
       ROUND(AVG(r.total_amount), 2) AS avg_amount,
       ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY r.total_amount)::numeric, 2) AS median_amount
FROM receipts AS r
JOIN stores AS st USING (store_id)
WHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'
GROUP BY st.store_id, st.name
ORDER BY st.store_id;`;

const CLICK_POS = `SELECT DATE_TRUNC('month', searched_at)::date AS month,
       COUNT(click_position) AS clicks,
       ROUND(AVG(click_position), 2) AS avg_position,
       ROUND(100.0 * COUNT(*) FILTER (WHERE click_position <= 3) / COUNT(click_position), 1) AS top3_pct
FROM search_events
WHERE searched_at >= '2026-01-01' AND searched_at < '2026-07-01'
GROUP BY 1
ORDER BY 1;`;

const CTR = `SELECT CASE
         WHEN results_count = 0 THEN '0'
         WHEN results_count <= 5 THEN '1–5'
         WHEN results_count <= 20 THEN '6–20'
         ELSE '21+'
       END AS results_bucket,
       COUNT(*) AS searches,
       ROUND(100.0 * COUNT(clicked_product_id) / COUNT(*), 1) AS ctr_pct
FROM search_events
WHERE searched_at >= '2026-04-01' AND searched_at < '2026-07-01'
GROUP BY 1
ORDER BY MIN(results_count);`;

const TOP_REGION = `WITH s AS (
  SELECT st.region, p.name AS product,
         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue
  FROM receipt_items AS ri
  JOIN receipts AS r USING (receipt_id)
  JOIN stores AS st USING (store_id)
  JOIN products AS p USING (product_id)
  WHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01'
  GROUP BY st.region, p.name
),
r AS (
  SELECT region, product, revenue,
         RANK() OVER (PARTITION BY region ORDER BY revenue DESC) AS rnk
  FROM s
)
SELECT region, rnk, product, ROUND(revenue, 2) AS revenue
FROM r
WHERE rnk <= 2
ORDER BY region, rnk, product;`;

const THREE_MONTHS = `WITH m AS (
  SELECT DISTINCT c.customer_id, DATE_TRUNC('month', r.issued_at)::date AS month
  FROM receipts AS r
  JOIN loyalty_cards AS c USING (card_id)
  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'
),
c AS (
  SELECT customer_id,
         COUNT(*) AS months,
         BOOL_OR(month = DATE '2026-04-01') AS in_april
  FROM m
  GROUP BY customer_id
)
SELECT COUNT(*) FILTER (WHERE in_april) AS april_buyers,
       COUNT(*) FILTER (WHERE months = 3) AS all_three,
       ROUND(100.0 * COUNT(*) FILTER (WHERE months = 3) / COUNT(*) FILTER (WHERE in_april), 1) AS all_three_pct
FROM c;`;

const RATINGS = `WITH q AS (
  SELECT product_id,
         COUNT(*) FILTER (WHERE reviewed_at >= '2026-01-01' AND reviewed_at < '2026-04-01') AS q1_reviews,
         AVG(rating) FILTER (WHERE reviewed_at >= '2026-01-01' AND reviewed_at < '2026-04-01') AS q1_avg,
         COUNT(*) FILTER (WHERE reviewed_at >= '2026-04-01' AND reviewed_at < '2026-07-01') AS q2_reviews,
         AVG(rating) FILTER (WHERE reviewed_at >= '2026-04-01' AND reviewed_at < '2026-07-01') AS q2_avg
  FROM product_reviews
  GROUP BY product_id
)
SELECT p.name,
       q.q1_reviews, ROUND(q.q1_avg, 2) AS q1_avg,
       q.q2_reviews, ROUND(q.q2_avg, 2) AS q2_avg,
       ROUND(q.q2_avg - q.q1_avg, 2) AS change
FROM q
JOIN products AS p USING (product_id)
WHERE q.q1_reviews >= 3 AND q.q2_reviews >= 3
ORDER BY change, p.name;`;

const FIRST_LAST = `WITH j AS (
  SELECT card_id,
         COUNT(*) OVER (PARTITION BY card_id) AS receipts,
         FIRST_VALUE(total_amount) OVER (PARTITION BY card_id ORDER BY issued_at, receipt_id) AS first_amount,
         LAST_VALUE(total_amount) OVER (
           PARTITION BY card_id ORDER BY issued_at, receipt_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS last_amount
  FROM receipts
  WHERE card_id IS NOT NULL
    AND issued_at >= '2026-04-01' AND issued_at < '2026-07-01'
)
SELECT DISTINCT card_id, receipts, first_amount, last_amount
FROM j
WHERE receipts >= 8
ORDER BY card_id;`;

const REPEAT = `WITH p AS (
  SELECT c.customer_id, r.issued_at::date AS d
  FROM receipts AS r
  JOIN loyalty_cards AS c USING (card_id)
),
f AS (
  SELECT customer_id, MIN(d) AS first_day
  FROM p
  GROUP BY customer_id
)
SELECT DATE_TRUNC('month', f.first_day)::date AS cohort,
       COUNT(*) AS customers,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM p
         WHERE p.customer_id = f.customer_id
           AND p.d BETWEEN f.first_day + 1 AND f.first_day + 30)) AS repeat_30d,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM p
         WHERE p.customer_id = f.customer_id
           AND p.d BETWEEN f.first_day + 1 AND f.first_day + 30)) / COUNT(*), 1) AS repeat_pct
FROM f
WHERE f.first_day >= '2025-07-01' AND f.first_day < '2026-06-01'
GROUP BY 1
ORDER BY 1;`;

const DAY_N = `WITH u AS (
  SELECT customer_id, platform, installed_at::date AS d0
  FROM app_users
  WHERE installed_at >= '2026-01-01' AND installed_at < '2026-06-01'
),
a AS (
  SELECT DISTINCT customer_id, started_at::date AS d
  FROM app_sessions
)
SELECT u.platform,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM a WHERE a.customer_id = u.customer_id AND a.d = u.d0 + 1)) / COUNT(*), 1) AS d1_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM a WHERE a.customer_id = u.customer_id AND a.d = u.d0 + 7)) / COUNT(*), 1) AS d7_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM a WHERE a.customer_id = u.customer_id AND a.d = u.d0 + 30)) / COUNT(*), 1) AS d30_pct
FROM u
GROUP BY u.platform
ORDER BY u.platform;`;

export const lesson188: Lesson = {
  id: '18.8',
  title: 'Runda w stylu Amazon i Google',
  summary: 'Zadanie domowe na czas: 9 zadań w 120 minut. Mediana koszyka, pozycja kliknięcia, top 2 w regionie, zakupy co miesiąc, oceny kwartał do kwartału, pierwszy i ostatni paragon, drugi zakup w 30 dni, retencja D1/D7/D30.',
  sprite: 'receipt',
  timeLimitMin: 120,
  card: {
    intro:
      'Banan: „Ostatnia runda przed prezesem. Duże firmy handlowe i wyszukiwarki dają zadanie domowe z limitem czasu: sprzedaż, oceny, wyszukiwarka i retencja. Sprawdzają, czy dowieziesz poprawne liczby, a nie czy znasz sztuczki.”',
    blocks: [
      {
        kind: 'table',
        headers: ['Wzorzec', 'Jak w SQL', 'Na co uważać'],
        rows: [
          ['top N w grupie', '`RANK() OVER (PARTITION BY grupa ORDER BY miara DESC)` i filtr piętro wyżej', 'remisy: RANK pokaże oba produkty'],
          ['mediana', '`percentile_cont(0.5) WITHIN GROUP (ORDER BY x)`', 'wynik jest typu double, do ROUND rzutuj na numeric'],
          ['retencja dnia N', 'sesja dokładnie w dniu d0 + N', 'to co innego niż „w dniach 1–N”'],
          ['pierwsza i ostatnia wartość', '`FIRST_VALUE` / `LAST_VALUE`', '`LAST_VALUE` wymaga ramki do końca partycji'],
          ['klient, a nie karta', 'łącz paragony przez `loyalty_cards.customer_id`', '18 klientów ma dwie karty'],
        ],
      },
      {
        kind: 'example',
        title: 'Pułapka LAST_VALUE',
        sql: "SELECT receipt_id, issued_at, total_amount,\n       LAST_VALUE(total_amount) OVER (ORDER BY issued_at) AS bez_ramki,\n       LAST_VALUE(total_amount) OVER (ORDER BY issued_at\n         ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS z_ramka\nFROM receipts\nWHERE card_id = 8 AND issued_at >= '2026-06-01'\nORDER BY issued_at;",
        note: 'Domyślna ramka kończy się na bieżącym wierszu, więc „ostatnia” wartość to zawsze ta z tego samego wiersza.',
      },
      {
        kind: 'why',
        title: 'Dzień N czy okno N dni',
        text: 'Retencja „dnia 7” w wielu firmach to sesja **dokładnie** 7. dnia po instalacji. Jest kapryśna: ktoś aktywny w dniach 6 i 8 wypada. Retencja „w 7 dni” to sesja w dowolnym dniu 1–7. Na rozmowie zapytaj, którą definicję firma stosuje, i powiedz ją na głos.',
      },
      {
        kind: 'pitfall',
        text: 'W zadaniu domowym oddajesz też opis. Każde zapytanie ma jedno zdanie definicji i jedno zdanie wniosku. Liczba bez komentarza to połowa odpowiedzi.',
      },
    ],
  },
  quiz: [
    {
      id: 'q18.8.1',
      kind: 'choice',
      prompt: 'Retencja dnia 30 wyszła wyższa niż dnia 7 (34,7% wobec 25,3%). Czy to błąd?',
      options: [
        { text: 'Niekoniecznie: retencja dokładnego dnia jest kapryśna, bo zależy od tego, czy ktoś wpadł akurat tego dnia. Przy małych grupach takie odwrócenia się zdarzają.', correct: true, why: 'Metryka dnia N nie musi maleć, w przeciwieństwie do „aktywny w dniu N lub później”.' },
        { text: 'Tak, retencja zawsze maleje.', why: 'Maleje krzywa „wciąż aktywnych”, a nie aktywnych w jednym konkretnym dniu.' },
        { text: 'Tak, trzeba usunąć dzień 30.', why: 'Wynik jest poprawny dla tej definicji.' },
      ],
      explanation: 'Jeśli potrzebujesz gładkiej krzywej, użyj okna (np. dni 1–7, 8–30) albo średniej z kilku dni.',
    },
    {
      id: 'q18.8.2',
      kind: 'gap',
      prompt: 'Uzupełnij ostatnią kwotę paragonu karty.',
      template: 'LAST_VALUE(total_amount) OVER (PARTITION BY card_id ORDER BY issued_at {{0}} BETWEEN UNBOUNDED PRECEDING AND {{1}})',
      gaps: [
        { options: ['ROWS', 'GROUPS BY'], answer: 'ROWS', why: { 'GROUPS BY': 'Takiej składni nie ma, ramkę zaczyna ROWS, RANGE albo GROUPS.' } },
        { options: ['UNBOUNDED FOLLOWING', 'CURRENT ROW'], answer: 'UNBOUNDED FOLLOWING', why: { 'CURRENT ROW': 'To ramka domyślna: dałaby kwotę z bieżącego wiersza.' } },
      ],
      explanation: 'Prościej: `FIRST_VALUE(total_amount) OVER (PARTITION BY card_id ORDER BY issued_at DESC)` daje ostatnią kwotę bez ramki.',
    },
    {
      id: 'q18.8.3',
      kind: 'choice',
      prompt: 'Pytanie o top 2 produkty w regionie. Dwa produkty mają identyczny przychód na drugim miejscu. Co zwracasz?',
      options: [
        { text: 'Oba, z `RANK`, i piszę w opisie, że w tym regionie jest remis.', correct: true, why: 'Ukrycie jednego z nich byłoby arbitralne.' },
        { text: 'Jeden, wybrany przez `ROW_NUMBER`.', why: 'Wybór byłby przypadkowy, chyba że ustalisz regułę remisu.' },
        { text: 'Żadnego.', why: 'To dane, które biznes chce zobaczyć.' },
      ],
      explanation: 'Remis to decyzja biznesowa. Pokaż go albo zapytaj o regułę, ale nie ukrywaj go po cichu.',
    },
    {
      id: 'q18.8.4',
      kind: 'bug',
      prompt: 'Zapytanie miało policzyć klientów kupujących w każdym z trzech miesięcy. Wynik jest za duży. Gdzie błąd?',
      fragments: [
        "WITH m AS (\n  SELECT c.customer_id, DATE_TRUNC('month', r.issued_at)::date AS month\n  FROM receipts AS r\n  JOIN loyalty_cards AS c USING (card_id)\n  WHERE r.issued_at >= '2026-04-01'\n)",
        '\nSELECT COUNT(*) AS all_three\nFROM (',
        '\n  SELECT customer_id FROM m\n  GROUP BY customer_id\n  HAVING COUNT(*) = 3',
        '\n) AS x;',
      ],
      bugIndex: 2,
      fixedSql:
        "WITH m AS (\n  SELECT c.customer_id, DATE_TRUNC('month', r.issued_at)::date AS month\n  FROM receipts AS r\n  JOIN loyalty_cards AS c USING (card_id)\n  WHERE r.issued_at >= '2026-04-01'\n)\nSELECT COUNT(*) AS all_three\nFROM (\n  SELECT customer_id FROM m\n  GROUP BY customer_id\n  HAVING COUNT(DISTINCT month) = 3\n) AS x;",
      fragmentWhy: { 0: 'Miesiąc paragonu jest wyznaczony dobrze (choć bez DISTINCT).', 1: 'Liczenie klientów z podzapytania jest poprawne.', 3: 'Zamknięcie podzapytania jest poprawne.' },
      explanation: '`COUNT(*) = 3` łapie klientów z trzema paragonami, np. w jednym miesiącu. Trzeba liczyć różne miesiące.',
    },
    {
      id: 'q18.8.5',
      kind: 'choice',
      prompt: 'Mediana paragonu w jednym sklepie to 37,61 zł, a średnia 55,02 zł. Którą liczbę dasz do raportu o „typowym koszyku”?',
      options: [
        { text: 'Medianę, z dopiskiem o średniej: kilka dużych zakupów zawyża średnią.', correct: true, why: 'Typowy klient wydaje bliżej mediany.' },
        { text: 'Średnią, bo uwzględnia wszystkie paragony.', why: 'Mediana też uwzględnia wszystkie, tylko nie daje się pociągnąć skrajnym.' },
        { text: 'Najwyższy paragon.', why: 'To przypadek skrajny, a nie typowy.' },
      ],
      explanation: 'Do przychodu (suma) liczy się średnia, do „typowego klienta” mediana.',
    },
    {
      id: 'q18.8.6',
      kind: 'choice',
      prompt: 'Średnia pozycja kliknięcia w wyszukiwarce spadła z 2,04 do 1,88. Dobrze czy źle?',
      options: [
        { text: 'Dobrze: ludzie częściej klikają wyniki z samej góry, czyli ranking trafia lepiej. Warto potwierdzić to klikalnością.', correct: true, why: 'Niższa pozycja kliknięcia to lepsze dopasowanie wyników.' },
        { text: 'Źle, bo liczba spada.', why: 'Przy pozycji mniejsza liczba oznacza wyżej na liście.' },
        { text: 'Bez znaczenia.', why: 'To jedna z podstawowych metryk jakości wyszukiwarki.' },
      ],
      explanation: 'Zawsze sprawdź, w którą stronę metryka jest „lepsza”, zanim ją skomentujesz.',
    },
    {
      id: 'q18.8.7',
      kind: 'order',
      prompt: 'Ułóż kroki pracy nad zadaniem domowym na czas.',
      items: ['Przeczytaj wszystkie zadania i dopisz założenia', 'Zrób szybko te, które umiesz', 'Sprawdź każdy wynik: liczba wierszy, sumy, jedna liczba na oko', 'Zrób trudniejsze', 'Dopisz do każdego zadania definicję i wniosek'],
      explanation: 'Założenia na początku chronią przed sporem o definicję, a sprawdzanie po każdym zadaniu przed lawiną błędów na końcu.',
    },
    {
      id: 'q18.8.8',
      kind: 'choice',
      prompt: 'W tabeli ocen ten sam klient czasem ocenia produkt ponownie. Zadanie mówi: „licz wszystkie oceny”. Co robisz?',
      options: [
        { text: 'Liczę wszystkie, zgodnie z treścią, i dopisuję, że ponowne oceny istnieją i jak zmieniłby się wynik po ich usunięciu.', correct: true, why: 'Robisz to, o co proszono, i pokazujesz, że widzisz problem.' },
        { text: 'Po cichu usuwam powtórki.', why: 'Zmieniasz definicję bez uzgodnienia.' },
        { text: 'Odmawiam zadania, bo dane są brudne.', why: 'Dane zawsze są trochę brudne.' },
      ],
      explanation: 'Jawne założenia to najważniejsza część zadania domowego.',
    },
  ],
  problems: [
    {
      id: 'p18.8.1',
      title: 'Typowy koszyk w sklepach',
      difficulty: 1,
      story: 'Dyrekcja sprzedaży chce porównać „typowy koszyk” w sklepach w czerwcu.',
      task: 'Dla każdego sklepu zwróć `store_id`, `name`, `receipts` (liczba paragonów w czerwcu 2026), `avg_amount` (średnia `total_amount`, 2 miejsca) i `median_amount` (mediana, 2 miejsca). Sortuj po `store_id`.',
      hints: ['`percentile_cont(0.5) WITHIN GROUP (ORDER BY r.total_amount)`', 'Mediana jest typu double: `ROUND(…::numeric, 2)`.'],
      solution: STORE_MEDIAN,
      ordered: true,
      wrongSolutions: [STORE_MEDIAN.replace("WHERE r.issued_at >= '2026-06-01'", "WHERE r.issued_at >= '2026-05-01'"), STORE_MEDIAN.replace('percentile_cont(0.5)', 'percentile_cont(0.75)')],
    },
    {
      id: 'p18.8.2',
      title: 'Pozycja kliknięcia',
      difficulty: 1,
      story: 'Zespół wyszukiwarki pyta, czy poprawki rankingu w tym roku coś dały.',
      task: 'Dla każdego miesiąca od stycznia do czerwca 2026 zwróć `month` (date), `clicks` (wyszukiwania z kliknięciem), `avg_position` (średnia `click_position`, 2 miejsca) i `top3_pct` — odsetek kliknięć w pozycje 1–3 **wśród wyszukiwań z kliknięciem** (1 miejsce). Sortuj po miesiącu.',
      hints: ['`COUNT(click_position)` liczy tylko wyszukiwania z kliknięciem.', 'Mianownik `top3_pct` to też `COUNT(click_position)`, a nie `COUNT(*)`.'],
      solution: CLICK_POS,
      ordered: true,
      wrongSolutions: [CLICK_POS.replace('/ COUNT(click_position), 1) AS top3_pct', '/ COUNT(*), 1) AS top3_pct'), CLICK_POS.replace('ROUND(AVG(click_position), 2)', 'ROUND(AVG(COALESCE(click_position, 0)), 2)')],
    },
    {
      id: 'p18.8.3',
      title: 'Klikalność a liczba wyników',
      difficulty: 1,
      story: 'Zespół wyszukiwarki chce pokazywać mniej wyników, „bo za dużo wyników przytłacza”. Sprawdź to.',
      task: 'Dla wyszukiwań z kwietnia–czerwca 2026 utwórz przedziały liczby wyników: `0`, `1–5`, `6–20`, `21+` (z półpauzą). Zwróć `results_bucket`, `searches` i `ctr_pct` — odsetek wyszukiwań z kliknięciem (1 miejsce). Sortuj od najmniejszej liczby wyników.',
      hints: ['`COUNT(clicked_product_id) / COUNT(*)`', '`ORDER BY MIN(results_count)`, bo tekst przedziału sortuje się źle.'],
      solution: CTR,
      ordered: true,
      wrongSolutions: [CTR.replace('ORDER BY MIN(results_count);', 'ORDER BY results_bucket;'), CTR.replace('ROUND(100.0 * COUNT(clicked_product_id)', 'ROUND(100.0 * COUNT(*)')],
      insight: {
        id: 'p18.8.3.insight',
        kind: 'choice',
        prompt: 'Klikalność: 1–5 wyników 58,3%, 6–20 wyników 59,4%, 21+ wyników 61,5%, a przy 0 wyników 0%. Co powiesz zespołowi?',
        options: [
          { text: 'Liczba wyników nie zmniejsza klikalności. Problemem są puste wyniki (124 wyszukiwania), więc lepiej zająć się nimi niż skracać listę.', correct: true, why: 'Dane nie wspierają hipotezy „za dużo wyników przytłacza”.' },
          { text: 'Pokazywać maksymalnie 5 wyników.', why: 'Przy 1–5 wynikach klikalność jest najniższa z niezerowych.' },
          { text: 'Więcej wyników zwiększa klikalność, więc pokazujmy 50.', why: 'Różnice są małe, a to korelacja: popularne zapytania mają i więcej wyników, i więcej kliknięć.' },
        ],
        explanation: 'Gdy zespół ma hipotezę, najpierw sprawdź, czy dane w ogóle ją wspierają, a potem wskaż, gdzie leży większy problem.',
      },
    },
    {
      id: 'p18.8.4',
      title: 'Top 2 w każdym regionie',
      difficulty: 2,
      story: 'Kategorie chcą wiedzieć, które produkty przynoszą najwięcej w każdym województwie.',
      task: 'Przychód pozycji to `quantity * unit_price - discount_amount`. Dla czerwca 2026 policz przychód produktów w każdym regionie (`stores.region`) i zwróć produkty z miejscem 1–2 według `RANK()` (remisy dzielą miejsce): `region`, `rnk`, `product` (nazwa), `revenue` (2 miejsca). Sortuj po regionie, miejscu i nazwie.',
      hints: ['Agregacja w CTE po regionie i nazwie produktu.', '`RANK() OVER (PARTITION BY region ORDER BY revenue DESC)`, filtr `rnk <= 2` piętro wyżej.'],
      solution: TOP_REGION,
      ordered: true,
      wrongSolutions: [
        TOP_REGION.replace('SUM(ri.quantity * ri.unit_price - ri.discount_amount)', 'SUM(ri.unit_price - ri.discount_amount)'),
        TOP_REGION.replace('RANK() OVER (PARTITION BY region ORDER BY revenue DESC)', 'RANK() OVER (ORDER BY revenue DESC)'),
      ],
    },
    {
      id: 'p18.8.5',
      title: 'Co miesiąc na zakupach',
      difficulty: 2,
      story: 'Dział lojalności chce wiedzieć, ilu kwietniowych klientów kupowało też w maju i czerwcu.',
      task: 'Klient to `loyalty_cards.customer_id` (może mieć dwie karty). Wśród klientów z paragonem na kartę w kwietniu 2026 policz tych, którzy mieli paragony we **wszystkich trzech** miesiącach: kwiecień, maj, czerwiec. Zwróć jeden wiersz: `april_buyers`, `all_three` i `all_three_pct` (1 miejsce).',
      hints: ['Różne pary (klient, miesiąc) w CTE.', 'Na kliencie: `COUNT(*)` miesięcy i `BOOL_OR(month = DATE \'2026-04-01\')`.'],
      solution: THREE_MONTHS,
      ordered: true,
      wrongSolutions: [
        THREE_MONTHS.replace("  SELECT DISTINCT c.customer_id, DATE_TRUNC('month', r.issued_at)::date AS month", "  SELECT c.customer_id, DATE_TRUNC('month', r.issued_at)::date AS month"),
        THREE_MONTHS.replaceAll('COUNT(*) FILTER (WHERE in_april)', 'COUNT(*)'),
      ],
    },
    {
      id: 'p18.8.6',
      title: 'Oceny kwartał do kwartału',
      difficulty: 2,
      story: 'Zespół jakości chce znaleźć produkty, których oceny wyraźnie się pogorszyły.',
      task: 'Dla produktów z co najmniej 3 ocenami w pierwszym kwartale 2026 i co najmniej 3 w drugim (licz wszystkie oceny) zwróć `name`, `q1_reviews`, `q1_avg`, `q2_reviews`, `q2_avg` (średnie z 2 miejscami) i `change` (`q2_avg - q1_avg` z niezaokrąglonych średnich, 2 miejsca). Sortuj rosnąco po zmianie, potem po nazwie.',
      hints: ['Agregaty warunkowe: `AVG(rating) FILTER (WHERE …)` i `COUNT(*) FILTER (WHERE …)`.', 'Próg liczby ocen w `WHERE` po agregacji (w zapytaniu zewnętrznym).'],
      solution: RATINGS,
      ordered: true,
      wrongSolutions: [RATINGS.replace('WHERE q.q1_reviews >= 3 AND q.q2_reviews >= 3', 'WHERE q.q1_reviews >= 3 OR q.q2_reviews >= 3'), RATINGS.replace('ORDER BY change, p.name;', 'ORDER BY change DESC, p.name;')],
      insight: {
        id: 'p18.8.6.insight',
        kind: 'choice',
        prompt: 'Truskawki 500 g spadły o 1,31 gwiazdki przy 14 ocenach w drugim kwartale. Co robisz najpierw?',
        options: [
          { text: 'Czytam komentarze i sprawdzam dostawy truskawek w tym czasie (dostawca, opóźnienia). Owoce sezonowe mogą mieć gorszą partię.', correct: true, why: 'Spadek oceny to sygnał, a przyczyny szuka się w komentarzach i operacjach.' },
          { text: 'Usuwam produkt z oferty.', why: 'To decyzja przed zrozumieniem przyczyny.' },
          { text: 'Ignoruję, bo to tylko 14 ocen.', why: '14 ocen i spadek o ponad gwiazdkę to wyraźny sygnał.' },
        ],
        explanation: 'Dobra analiza kończy się wskazaniem, gdzie szukać przyczyny i kogo zapytać.',
      },
    },
    {
      id: 'p18.8.7',
      title: 'Pierwszy i ostatni paragon',
      difficulty: 2,
      story: 'Dział lojalności chce zobaczyć, czy najczęściej kupujący klienci zwiększają koszyk w trakcie kwartału.',
      task: 'Dla kart z co najmniej 8 paragonami w drugim kwartale 2026 (kwiecień–czerwiec) zwróć `card_id`, `receipts`, `first_amount` (kwota pierwszego paragonu w kwartale) i `last_amount` (kwota ostatniego). Kolejność paragonów: `issued_at`, przy remisie `receipt_id`. Sortuj po `card_id`.',
      hints: ['`FIRST_VALUE` i `LAST_VALUE` w tej samej partycji karty.', '`LAST_VALUE` potrzebuje `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.', '`COUNT(*) OVER (PARTITION BY card_id)` i `DISTINCT` na końcu.'],
      solution: FIRST_LAST,
      ordered: true,
      wrongSolutions: [
        FIRST_LAST.replace('\n           ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING', ''),
        FIRST_LAST.replace('FIRST_VALUE(total_amount) OVER (PARTITION BY card_id ORDER BY issued_at, receipt_id)', 'FIRST_VALUE(total_amount) OVER (PARTITION BY card_id ORDER BY issued_at DESC, receipt_id)'),
      ],
    },
    {
      id: 'p18.8.8',
      title: 'Drugi zakup w 30 dni',
      difficulty: 3,
      story: 'Jak w sklepach internetowych: ilu nowych klientów wraca na drugi zakup w ciągu miesiąca?',
      task: 'Klient to `loyalty_cards.customer_id`. Pierwszy zakup to najwcześniejszy dzień z paragonem na którąkolwiek jego kartę (w całej historii). Dla kohort według miesiąca pierwszego zakupu, od lipca 2025 do maja 2026, zwróć `cohort` (date), `customers`, `repeat_30d` (klienci z kolejnym paragonem w dniach 1–30 po dniu pierwszego zakupu) i `repeat_pct` (1 miejsce). Sortuj po kohorcie.',
      hints: ['CTE `p`: dni zakupów klienta przez `loyalty_cards`. CTE `f`: `MIN(d)`.', 'Okno: `BETWEEN f.first_day + 1 AND f.first_day + 30`. Drugi paragon tego samego dnia się nie liczy.', 'Kohorta do maja daje każdemu pełne 30 dni przed 30 czerwca.'],
      solution: REPEAT,
      ordered: true,
      wrongSolutions: [
        REPEAT.replaceAll('BETWEEN f.first_day + 1 AND f.first_day + 30', 'BETWEEN f.first_day AND f.first_day + 30'),
        REPEAT.replace('  SELECT c.customer_id, r.issued_at::date AS d\n  FROM receipts AS r\n  JOIN loyalty_cards AS c USING (card_id)', '  SELECT r.card_id AS customer_id, r.issued_at::date AS d\n  FROM receipts AS r\n  WHERE r.card_id IS NOT NULL'),
      ],
    },
    {
      id: 'p18.8.9',
      title: 'Retencja D1, D7 i D30',
      difficulty: 3,
      story: 'Banan: „Na koniec klasyk z dużych firm: retencja dnia 1, 7 i 30 w jednym zapytaniu.”',
      task: 'Weź użytkowników z instalacją od 1 stycznia do 31 maja 2026 (każdy ma pełne 30 dni obserwacji). Dzień instalacji to d0. Retencja dnia N to odsetek użytkowników z sesją **dokładnie** w dniu d0 + N. Według platformy zwróć `users`, `d1_pct`, `d7_pct` i `d30_pct` (1 miejsce). Sortuj po platformie.',
      hints: ['CTE z różnymi dniami aktywności klienta.', 'Trzy kolumny `COUNT(*) FILTER (WHERE EXISTS (… a.d = u.d0 + N))`.'],
      solution: DAY_N,
      ordered: true,
      wrongSolutions: [
        DAY_N.replace('a.d = u.d0 + 7)', 'a.d BETWEEN u.d0 + 1 AND u.d0 + 7)'),
        DAY_N.replace("WHERE installed_at >= '2026-01-01' AND installed_at < '2026-06-01'", "WHERE installed_at >= '2026-01-01'"),
      ],
      definition: {
        id: 'p18.8.9.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Dlaczego bierzemy tylko instalacje do 31 maja?',
        options: [
          { text: 'Żeby każdy miał pełne 30 dni obserwacji do 30 czerwca. Późniejsze instalacje zaniżyłyby D30, bo ich dzień 30 jeszcze nie nastąpił.', correct: true, why: 'Mianownik retencji to osoby, które mogły wrócić.' },
          { text: 'Bo w czerwcu nie było instalacji.', why: 'Były, tylko ich okno się nie zamknęło.' },
          { text: 'Żeby wynik był ładniejszy.', why: 'Chodzi o poprawność definicji, a nie o wygląd.' },
        ],
        explanation: 'Przy kilku horyzontach naraz okno obserwacji ustawiasz pod najdłuższy z nich.',
      },
    },
  ],
};
