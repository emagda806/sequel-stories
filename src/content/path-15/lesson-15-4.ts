import type { Lesson } from '../types';

const BY_CITY = `SELECT s.city,
       SUM(r.total_amount) AS revenue
FROM receipts AS r
JOIN stores AS s ON s.store_id = r.store_id
WHERE r.issued_at >= '2026-01-01'
  AND r.issued_at < '2027-01-01'
GROUP BY s.city
ORDER BY s.city;`;

const SHARE = `SELECT s.city,
       SUM(r.total_amount) AS revenue,
       ROUND(100 * SUM(r.total_amount) / SUM(SUM(r.total_amount)) OVER (), 1) AS share_pct
FROM receipts AS r
JOIN stores AS s ON s.store_id = r.store_id
WHERE r.issued_at >= '2026-01-01'
  AND r.issued_at < '2027-01-01'
GROUP BY s.city
ORDER BY s.city;`;

const OVERRIDE = `WITH r AS (
  SELECT payment_method, total_amount
  FROM receipts
  WHERE issued_at >= '2026-01-01'
    AND issued_at < '2027-01-01'
)
SELECT payment_method,
       SUM(total_amount) AS revenue,
       (SELECT SUM(total_amount) FROM r WHERE payment_method = 'BLIK') AS blik_revenue,
       SUM(total_amount) FILTER (WHERE payment_method = 'BLIK') AS blik_keepfilters
FROM r
GROUP BY payment_method
ORDER BY payment_method;`;

export const lesson154: Lesson = {
  id: '15.4',
  title: 'SQL a DAX',
  summary: 'Kontekst filtra jako WHERE i GROUP BY, CALCULATE jako zmiana filtrów, ALL jako okno OVER (), nadpisywanie filtra i KEEPFILTERS, kolumna a miara.',
  sprite: 'sparkle',
  card: {
    intro:
      'Miara DAX nie ma w sobie „GROUP BY” ani „WHERE” — dostaje je z raportu. Każda komórka wizualizacji ma **kontekst filtra**: wiersz tabeli (np. miasto), fragmentator (np. rok 2026), filtry strony. W języku SQL komórka to:\n\n`SELECT miara FROM fakty WHERE <fragmentatory> AND <wiersz> `\n\nCała tabela wizualizacji to więc zapytanie z `WHERE` (fragmentatory) i `GROUP BY` (wiersze). `CALCULATE` **zmienia** kontekst komórki: dodaje, nadpisuje albo zdejmuje filtry. Umiejętność przełożenia miary DAX na SQL to najlepszy sposób, żeby sprawdzić, czy raport liczy to, co myślisz.',
    blocks: [
      {
        kind: 'table',
        headers: ['DAX', 'SQL'],
        rows: [
          ['wiersze wizualizacji', '`GROUP BY`'],
          ['fragmentator / filtr strony', '`WHERE`'],
          ['`CALCULATE([m], kol = "x")`', 'filtr `kol = \'x\'` **zamiast** filtra wiersza na tej kolumnie'],
          ['`CALCULATE([m], KEEPFILTERS(kol = "x"))`', '`SUM(…) FILTER (WHERE kol = \'x\')` — oba filtry naraz'],
          ['`CALCULATE([m], ALL(kol))`', '`SUM(SUM(…)) OVER ()` — bez filtra wiersza, ale z `WHERE`'],
          ['`DIVIDE(a, b)`', '`a / NULLIF(b, 0)`'],
          ['kolumna wyliczana', 'kolumna w `SELECT` widoku (liczona dla wiersza)'],
          ['miara', 'agregat liczony w każdej komórce od nowa'],
        ],
      },
      {
        kind: 'example',
        title: 'Miara w trzech kontekstach',
        sql: "-- DAX: Obrót := SUM(receipts[total_amount])\n-- komórka „Lublin, 2026”, suma kolumny „2026” i suma całkowita\nSELECT\n  (SELECT SUM(r.total_amount) FROM receipts r JOIN stores s USING (store_id)\n    WHERE s.city = 'Lublin' AND r.issued_at >= '2026-01-01') AS lublin_2026,\n  (SELECT SUM(total_amount) FROM receipts WHERE issued_at >= '2026-01-01') AS total_2026,\n  (SELECT SUM(total_amount) FROM receipts) AS grand_total;",
        note: 'Ta sama miara, trzy różne zestawy filtrów. Wiersz sumy w Power BI to nie suma komórek, tylko miara policzona bez filtra wiersza.',
      },
      {
        kind: 'why',
        title: 'Nadpisanie filtra: najczęstsze zaskoczenie',
        text: '`CALCULATE([Obrót], receipts[payment_method] = "BLIK")` w tabeli z wierszami „metoda płatności” pokazuje **obrót BLIK w każdym wierszu** — także w wierszu „gotówka”. Filtr z CALCULATE zastępuje filtr wiersza na tej samej kolumnie. `KEEPFILTERS` zachowuje oba: wtedy wiersz „gotówka” i „BLIK” razem dają pustą komórkę.',
      },
      {
        kind: 'pitfall',
        text: 'Miara z wierszem sumy, który „nie zgadza się” z sumą wierszy (np. średni koszyk, udział, liczba różnych klientów), nie jest błędem: każda komórka liczy się od nowa w swoim kontekście. Tak samo w SQL `AVG` po grupach ≠ średnia z grup.',
      },
    ],
  },
  quiz: [
    {
      id: 'q15.4.1',
      kind: 'gap',
      prompt: 'Tabela w Power BI: wiersze = miasto sklepu, fragmentator = rok 2026, miara `Obrót := SUM(receipts[total_amount])`. Uzupełnij odpowiednik w SQL.',
      template: "SELECT s.city, SUM(r.total_amount) AS revenue\nFROM receipts AS r\nJOIN stores AS s ON s.store_id = r.store_id\n{{0}} r.issued_at >= '2026-01-01' AND r.issued_at < '2027-01-01'\n{{1}} s.city;",
      gaps: [
        { options: ['WHERE', 'HAVING', 'ORDER BY'], answer: 'WHERE', why: { HAVING: 'HAVING filtruje grupy po agregacji; fragmentator filtruje wiersze faktów.', 'ORDER BY': 'Sortowanie nie filtruje.' } },
        { options: ['GROUP BY', 'PARTITION BY', 'ORDER BY'], answer: 'GROUP BY', why: { 'PARTITION BY': 'To okno — zostawiłoby wszystkie wiersze paragonów.', 'ORDER BY': 'Bez grupowania SUM policzy jedną sumę.' } },
      ],
      explanation: 'Fragmentator → WHERE, wiersze wizualizacji → GROUP BY.',
    },
    {
      id: 'q15.4.2',
      kind: 'choice',
      prompt: '`Udział % := DIVIDE([Obrót], CALCULATE([Obrót], ALL(stores[city])))`, fragmentator: rok 2026. Z czego liczy się mianownik w wierszu „Lublin”?',
      options: [
        { text: 'Obrót wszystkich miast w 2026 — ALL zdejmuje filtr miasta, ale nie roku.', correct: true, why: 'ALL(kolumna) usuwa filtry tylko z tej kolumny.' },
        { text: 'Obrót wszystkich miast ze wszystkich lat.', why: 'Filtr roku pochodzi z innej kolumny i zostaje.' },
        { text: 'Obrót Lublina w 2026.', why: 'To licznik; mianownik nie ma filtra miasta.' },
      ],
      explanation: 'W SQL: `SUM(SUM(total_amount)) OVER ()` po `WHERE rok = 2026` i `GROUP BY city`.',
    },
    {
      id: 'q15.4.3',
      kind: 'choice',
      prompt: 'Tabela: wiersze = metoda płatności. Miara `CALCULATE([Obrót], receipts[payment_method] = "BLIK")`. Co pokaże w wierszu „gotówka”?',
      options: [
        { text: 'Obrót BLIK — filtr z CALCULATE nadpisał filtr wiersza.', correct: true, why: 'Oba filtry dotyczą tej samej kolumny; wygrywa CALCULATE.' },
        { text: 'Pustą komórkę — gotówka to nie BLIK.', why: 'Tak byłoby z KEEPFILTERS.' },
        { text: 'Obrót gotówki.', why: 'CALCULATE zmienia filtr tej kolumny.' },
      ],
      explanation: 'Gdy chcesz „BLIK, ale tylko w ramach bieżącego wiersza”, użyj `KEEPFILTERS`.',
    },
    {
      id: 'q15.4.4',
      kind: 'choice',
      prompt: 'Co w SQL odpowiada **kolumnie wyliczanej** `Marża % = 1 - products[Koszt] / products[Cena netto]`?',
      options: [
        { text: 'Kolumna w SELECT widoku `dim_product`, liczona dla każdego produktu.', correct: true, why: 'Kolumna wyliczana to cecha wiersza, liczona raz.' },
        { text: '`AVG(...)` w GROUP BY.', why: 'To odpowiada mierze — agregatowi w komórce.' },
        { text: 'Funkcja okna `OVER ()`.', why: 'Okno patrzy na wiele wierszy; kolumna wyliczana — na jeden.' },
      ],
      explanation: 'Kolumna: wiersz po wierszu, przy odświeżeniu. Miara: agregat, przy każdym wyświetleniu.',
    },
    {
      id: 'q15.4.5',
      kind: 'bug',
      prompt: 'Odtwarzasz w SQL miarę `Udział % := DIVIDE([Obrót], CALCULATE([Obrót], ALL(stores[city])))` przy fragmentatorze 2026. Udziały sumują się do około 34%. Który fragment jest błędny?',
      fragments: [
        'SELECT s.city,\n       100 * SUM(r.total_amount)\n',
        '         / (SELECT SUM(total_amount) FROM receipts) AS share_pct\n',
        "FROM receipts AS r JOIN stores AS s ON s.store_id = r.store_id\nWHERE r.issued_at >= '2026-01-01'\nGROUP BY s.city;",
      ],
      bugIndex: 1,
      fixedSql: "         / SUM(SUM(r.total_amount)) OVER () AS share_pct",
      fragmentWhy: { 0: 'Licznik jest dobry: obrót miasta w 2026.', 2: 'Filtr roku i grupowanie są dobre.' },
      explanation: 'Podzapytanie liczy obrót ze wszystkich lat — zdjęło też filtr roku, a ALL(miasto) tego nie robi.',
    },
    {
      id: 'q15.4.6',
      kind: 'choice',
      prompt: 'Średni koszyk w wierszach sklepów: 50, 55, 60 zł. Wiersz sumy pokazuje 53,8 zł, a nie 55. Dlaczego?',
      options: [
        { text: 'Wiersz sumy liczy miarę od nowa: obrót wszystkich sklepów / wszystkie paragony — sklepy z większą liczbą paragonów ważą więcej.', correct: true, why: 'To średnia ważona, a nie średnia ze średnich.' },
        { text: 'Błąd w Power BI.', why: 'To poprawne zachowanie miary.' },
        { text: 'Bo wiersz sumy pomija jeden sklep.', why: 'Nie pomija — liczy w innym kontekście.' },
      ],
      explanation: 'Ta sama zasada co w SQL: `SUM(revenue) / SUM(receipts)` ≠ `AVG(avg_basket)`.',
    },
  ],
  problems: [
    {
      id: 'p15.4.1',
      title: 'Tabela z miastami',
      difficulty: 1,
      story: 'W raporcie Power BI jest tabela: wiersze = `stores[city]`, fragmentator: rok 2026, miara `Obrót := SUM(receipts[total_amount])`. Kontroling chce sprawdzić liczby w SQL.',
      task: 'Zwróć to, co pokazuje tabela: `city` i `revenue` dla paragonów z 2026 roku. Sortuj po `city`.',
      hints: ['Fragmentator → WHERE, wiersze → GROUP BY.', 'Wiersze to miasta, a nie sklepy — Lublin i Warszawa mają po dwa sklepy.'],
      solution: BY_CITY,
      ordered: true,
      wrongSolutions: [
        BY_CITY.replace("WHERE r.issued_at >= '2026-01-01'\n  AND r.issued_at < '2027-01-01'\n", ''),
        BY_CITY.replace('SELECT s.city,', 'SELECT s.city, s.store_id,').replace('GROUP BY s.city', 'GROUP BY s.city, s.store_id'),
      ],
    },
    {
      id: 'p15.4.2',
      title: 'Udział miasta',
      difficulty: 2,
      story: 'Do tej samej tabeli dodano miarę `Udział % := DIVIDE([Obrót], CALCULATE([Obrót], ALL(stores[city])))`.',
      task: 'Zwróć `city`, `revenue` i `share_pct` (udział w procentach, 1 miejsce) tak, jak pokaże je tabela przy fragmentatorze 2026. Sortuj po `city`.',
      hints: ['ALL(stores[city]) zdejmuje tylko filtr miasta — filtr roku zostaje.', 'Mianownik: `SUM(SUM(r.total_amount)) OVER ()`.'],
      solution: SHARE,
      ordered: true,
      wrongSolutions: [
        SHARE.replace('SUM(SUM(r.total_amount)) OVER ()', '(SELECT SUM(total_amount) FROM receipts)'),
        SHARE.replace('ROUND(100 * SUM(r.total_amount) / SUM(SUM(r.total_amount)) OVER (), 1)', 'ROUND(100 * SUM(r.total_amount) / SUM(r.total_amount), 1)'),
      ],
    },
    {
      id: 'p15.4.3',
      title: 'BLIK w każdym wierszu',
      difficulty: 3,
      story: 'Nowa tabela: wiersze = `receipts[payment_method]`, fragmentator: rok 2026. Kolumny: `[Obrót]`, `Obrót BLIK := CALCULATE([Obrót], receipts[payment_method] = "BLIK")` i `Obrót BLIK (KF) := CALCULATE([Obrót], KEEPFILTERS(receipts[payment_method] = "BLIK"))`. Menedżerka pyta, czemu „BLIK” ma wartość w wierszu „gotówka”.',
      task: 'Odtwórz tabelę w SQL: `payment_method`, `revenue`, `blik_revenue` (wynik drugiej miary) i `blik_keepfilters` (wynik trzeciej; NULL tam, gdzie Power BI pokaże pustą komórkę). Wszystko dla 2026. Sortuj po `payment_method`.',
      hints: ['Druga miara nadpisuje filtr wiersza — w każdym wierszu to obrót BLIK z całego 2026 (podzapytanie albo okno).', 'Trzecia zachowuje filtr wiersza i dokłada BLIK: `SUM(…) FILTER (WHERE payment_method = \'BLIK\')` w grupie.'],
      solution: OVERRIDE,
      ordered: true,
      wrongSolutions: [
        OVERRIDE.replace("(SELECT SUM(total_amount) FROM r WHERE payment_method = 'BLIK') AS blik_revenue", "SUM(total_amount) FILTER (WHERE payment_method = 'BLIK') AS blik_revenue"),
        OVERRIDE.replace("SUM(total_amount) FILTER (WHERE payment_method = 'BLIK') AS blik_keepfilters", "(SELECT SUM(total_amount) FROM r WHERE payment_method = 'BLIK') AS blik_keepfilters"),
        OVERRIDE.replace("(SELECT SUM(total_amount) FROM r WHERE payment_method = 'BLIK')", "(SELECT SUM(total_amount) FROM receipts WHERE payment_method = 'BLIK')"),
      ],
      insight: {
        id: 'p15.4.3.insight',
        kind: 'choice',
        prompt: 'Menedżerka chce kolumnę „ile z obrotu tej metody to BLIK” (BLIK w wierszu BLIK, puste w innych). Którą miarę zostawić?',
        options: [
          { text: 'Wersję z KEEPFILTERS — zachowuje filtr wiersza i dokłada warunek BLIK, jak `FILTER (WHERE …)` w grupie.', correct: true, why: 'Oba filtry działają naraz.' },
          { text: 'Wersję bez KEEPFILTERS — jest prostsza.', why: 'Pokazuje obrót BLIK w każdym wierszu, czyli coś innego niż chce menedżerka.' },
          { text: 'Żadną — w DAX nie da się tego zrobić.', why: 'Da się; właśnie po to jest KEEPFILTERS.' },
        ],
        explanation: 'Wersja bez KEEPFILTERS przydaje się do porównań „każdy wiersz na tle BLIK”, np. do obliczenia stosunku do stałej wartości.',
      },
    },
  ],
};
