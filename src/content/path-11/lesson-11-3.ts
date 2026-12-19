import type { Lesson } from '../types';

/** Paragony z I półroczy 2025 i 2026, porównywalne (LFL): bez sklepu 8 i bez lutego sklepu 5 w obu latach. */
export const LFL_FILTER = `store_id <> 8
  AND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)`;

const H1 = `((issued_at >= '2025-01-01' AND issued_at < '2025-07-01')
    OR (issued_at >= '2026-01-01' AND issued_at < '2026-07-01'))`;

const COMPARABLE = `SELECT store_id,
       city,
       opened_at,
       opened_at <= DATE '2025-01-01' AS comparable
FROM stores
ORDER BY store_id;`;

const TOTAL_VS_LFL = `WITH r AS (
  SELECT EXTRACT(YEAR FROM issued_at) AS yr,
         store_id,
         issued_at,
         total_amount
  FROM receipts
  WHERE ${H1}
),
s AS (
  SELECT SUM(total_amount) FILTER (WHERE yr = 2025) AS total_25,
         SUM(total_amount) FILTER (WHERE yr = 2026) AS total_26,
         SUM(total_amount) FILTER (WHERE yr = 2025 AND ${LFL_FILTER.replace(/\n/g, '\n           ')}) AS lfl_25,
         SUM(total_amount) FILTER (WHERE yr = 2026 AND ${LFL_FILTER.replace(/\n/g, '\n           ')}) AS lfl_26
  FROM r
)
SELECT total_25,
       total_26,
       ROUND(100 * (total_26 / total_25 - 1), 2) AS total_growth_pct,
       lfl_25,
       lfl_26,
       ROUND(100 * (lfl_26 / lfl_25 - 1), 2) AS lfl_growth_pct
FROM s;`;

const LFL_STORES = `SELECT store_id,
       SUM(total_amount) FILTER (WHERE issued_at < '2026-01-01') AS h1_2025,
       SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01') AS h1_2026,
       ROUND(100 * (SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01')
                  / SUM(total_amount) FILTER (WHERE issued_at < '2026-01-01') - 1), 1) AS growth_pct
FROM receipts
WHERE ${H1}
  AND ${LFL_FILTER}
GROUP BY store_id
ORDER BY growth_pct, store_id;`;

export const lesson113: Lesson = {
  id: '11.3',
  title: 'Porównywalne sklepy',
  summary: 'Like-for-like: wzrost sieci a wzrost tych samych sklepów, nowe otwarcia, przerwy w działaniu, definicja porównywalności.',
  sprite: 'shop',
  card: {
    intro:
      'Wzrost obrotu sieci to suma trzech zjawisk: **nowe sklepy** (rok temu ich nie było), **sklepy zamknięte lub w przerwie** (remont) i **te same sklepy, które działały w obu okresach**. Tylko ostatnie mówi, czy klienci kupują więcej. Dlatego sieci handlowe w raportach podają osobno **wzrost LFL** (*like-for-like*, sprzedaż porównywalna).\n\nZasada: do LFL wchodzą sklepy otwarte przez **cały** okres bazowy i bieżący, a miesiące, w których sklep był zamknięty choć w jednym z lat, usuwa się z **obu** lat. W tej sieci: sklep 8 otwarto we wrześniu 2025 (poza LFL dla I półrocza), sklep 5 miał remont w lutym 2026 (luty wypada z obu lat).',
    blocks: [
      { kind: 'syntax', code: "WHERE okres_bazowy OR okres_bieżący\n  AND store_id <> 8                                          -- nowy sklep: poza LFL\n  AND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)  -- remont: luty z obu lat\n\nSUM(total_amount) FILTER (WHERE yr = 2026 AND <warunek LFL>)  -- LFL w jednym przebiegu" },
      {
        kind: 'table',
        headers: ['Sklep', 'Sytuacja', 'W LFL za I półrocze 2026?'],
        rows: [
          ['1–4, 6, 7', 'otwarte przed 2025', 'tak, cały okres'],
          ['5', 'otwarty, remont w lutym 2026', 'tak, bez lutego w **obu** latach'],
          ['8', 'otwarty we wrześniu 2025', 'nie — wejdzie do LFL po 12 pełnych miesiącach'],
        ],
      },
      {
        kind: 'example',
        title: 'Obrót I półroczy po sklepach',
        sql: "SELECT store_id,\n       SUM(total_amount) FILTER (WHERE issued_at >= '2025-01-01' AND issued_at < '2025-07-01') AS h1_2025,\n       SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01') AS h1_2026\nFROM receipts\nGROUP BY store_id\nORDER BY store_id;",
        note: 'Sklep 8 ma pusty 2025, a sklep 5 — wyraźnie mniej w 2026. Obie rzeczy podbijają lub zaniżają wynik sieci, nie mówiąc nic o klientach.',
      },
      {
        kind: 'why',
        title: 'Dlaczego luty sklepu 5 wypada z obu lat?',
        text: 'LFL ma porównywać **to samo**. Gdyby luty zniknął tylko z 2026, sklep 5 porównywałby 5 miesięcy z 6 i „spadłby” o jedną szóstą. Wycięcie lutego z obu lat porównuje 5 miesięcy z 5 miesiącami tego samego sklepu.',
      },
      {
        kind: 'pitfall',
        text: 'Nawias przy OR: `WHERE a OR b AND c` to `a OR (b AND c)`, bo AND wiąże mocniej. Warunki okresów ujmuj w nawias: `WHERE (okres_1 OR okres_2) AND …`.',
      },
      {
        kind: 'pitfall',
        text: 'Sklep otwarty we wrześniu 2025 nie jest porównywalny także w raporcie za cały 2026 rok — w styczniu–sierpniu 2025 go nie było. Do LFL wchodzi dopiero od września 2026, po 12 pełnych miesiącach działania.',
      },
    ],
  },
  quiz: [
    {
      id: 'q11.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij warunek LFL: bez nowego sklepu 8 i bez lutego sklepu 5 w obu latach.',
      template: "WHERE store_id {{0}} 8\n  AND {{1}} (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)",
      gaps: [
        { options: ['<>', '=', '>'], answer: '<>', why: { '=': 'Zostałby tylko sklep 8.', '>': 'Wyrzuciłoby sklepy 1–8, zostawiając nic.' } },
        { options: ['NOT', 'OR', 'EXISTS'], answer: 'NOT', why: { OR: 'OR dodałoby luty sklepu 5, zamiast go wyrzucić.', EXISTS: 'EXISTS wymaga podzapytania.' } },
      ],
      explanation: '`NOT (sklep 5 AND luty)` usuwa tylko tę kombinację, resztę sklepu 5 zostawia.',
    },
    {
      id: 'q11.3.2',
      kind: 'choice',
      prompt: 'Sklep 8 otwarto 1 września 2025, a sklep 5 był w lutym 2026 zamknięty na remont. Obrót sieci w I półroczu 2026 jest o 5,8% wyższy niż rok wcześniej, a obrót LFL — o 1,8% niższy. Jak to możliwe?',
      options: [
        { text: 'Cały wzrost i więcej daje nowy sklep 8; te same sklepy sprzedają trochę mniej.', correct: true, why: 'Sklep 8 dodał ok. 13,9 tys. zł, którego rok wcześniej nie było.' },
        { text: 'To błąd w obliczeniach — LFL nie może być ujemny przy wzroście sieci.', why: 'Może: nowe sklepy potrafią przykryć spadek w starych.' },
        { text: 'Remont sklepu 5 zwiększył obrót.', why: 'Remont zmniejszył obrót sieci o luty sklepu 5.' },
      ],
      explanation: 'Wzrost sieci i wzrost LFL odpowiadają na różne pytania: „ile sprzedaliśmy” i „czy klienci kupują więcej”.',
    },
    {
      id: 'q11.3.3',
      kind: 'bug',
      prompt: 'Raport LFL za I półrocza zawiera paragony z całego 2025 roku. Który fragment jest błędny?',
      fragments: [
        "WHERE issued_at >= '2025-01-01' AND issued_at < '2025-07-01'",
        "\n   OR issued_at >= '2026-01-01' AND issued_at < '2026-07-01'",
        '\n  AND store_id <> 8',
      ],
      bugIndex: 0,
      fixedSql: "WHERE (issued_at >= '2025-01-01' AND issued_at < '2025-07-01'\n    OR issued_at >= '2026-01-01' AND issued_at < '2026-07-01')\n  AND store_id <> 8",
      fragmentWhy: { 1: 'Ten fragment jest dobry — tylko brakuje nawiasu wokół całego OR.', 2: 'Warunek sklepu jest właściwy, ale przez brak nawiasu dotyczy tylko 2026.' },
      explanation: 'AND wiąże mocniej niż OR. Bez nawiasu zaczynającego się przed pierwszym warunkiem `store_id <> 8` przykleja się tylko do 2026.',
    },
    {
      id: 'q11.3.4',
      kind: 'choice',
      prompt: 'Od kiedy sklep 8 (otwarty 1 września 2025) wejdzie do LFL w porównaniach miesięcznych r/r?',
      options: [
        { text: 'Od września 2026 — wtedy jest z czym porównać.', correct: true, why: 'Wrzesień 2026 porówna się z pełnym wrześniem 2025.' },
        { text: 'Od stycznia 2026 — to nowy rok.', why: 'W styczniu 2025 sklepu nie było; nie ma bazy do porównania.' },
        { text: 'Od razu po otwarciu.', why: 'Bez okresu bazowego wzrost r/r jest nieokreślony.' },
      ],
      explanation: 'Typowa zasada: sklep wchodzi do LFL po 12 pełnych miesiącach działania.',
    },
    {
      id: 'q11.3.5',
      kind: 'choice',
      prompt: 'Sklep 5 był zamknięty w lutym 2026. Jak potraktować go w LFL za I półrocze?',
      options: [
        { text: 'Wyciąć luty z obu lat, resztę miesięcy zostawić.', correct: true, why: 'Porównujesz te same 5 miesięcy tego samego sklepu.' },
        { text: 'Wyciąć luty tylko z 2026.', why: 'Wtedy 5 miesięcy porównuje się z 6 — sztuczny spadek.' },
        { text: 'Zostawić bez zmian.', why: 'Zamknięcie na remont to nie spadek popytu — zaniżyłoby LFL.' },
      ],
      explanation: 'Cały sklep wyrzuca się z LFL dopiero przy długich lub częstych przerwach — zależnie od zasad w firmie.',
    },
    {
      id: 'q11.3.6',
      kind: 'choice',
      prompt: 'Sieć otworzyła w tym roku 10 nowych sklepów. Który wskaźnik najlepiej pokaże, czy klienci lubią sklepy bardziej niż rok temu?',
      options: [
        { text: 'Wzrost LFL.', correct: true, why: 'Porównuje te same sklepy — nowe otwarcia nie zawyżają wyniku.' },
        { text: 'Wzrost obrotu całej sieci.', why: 'Nowe sklepy podbiją wynik niezależnie od zachowania klientów.' },
        { text: 'Obrót na sklep.', why: 'Nowe, mniejsze sklepy obniżą średnią, nawet gdy stare rosną.' },
      ],
      explanation: 'LFL oddziela „rośniemy, bo otwieramy” od „rośniemy, bo sprzedajemy lepiej”.',
    },
  ],
  problems: [
    {
      id: 'p11.3.1',
      title: 'Kto jest porównywalny',
      difficulty: 1,
      story: 'Zanim dyrektorka finansowa zobaczy liczby, chce listę sklepów z informacją, czy w I półroczu 2026 są porównywalne z I półroczem 2025.',
      task: 'Dla każdego sklepu zwróć `store_id`, `city`, `opened_at` i `comparable` — wartość logiczną: czy sklep był otwarty najpóźniej 1 stycznia 2025. Sortuj po `store_id`.',
      hints: ["Kolumna true/false z warunku (lekcja 2.5): `opened_at <= DATE '2025-01-01' AS comparable`."],
      solution: COMPARABLE,
      ordered: true,
      wrongSolutions: [
        COMPARABLE.replace("opened_at <= DATE '2025-01-01'", "opened_at <= DATE '2026-01-01'"),
        COMPARABLE.replace("opened_at <= DATE '2025-01-01'", "opened_at >= DATE '2025-01-01'"),
      ],
      definition: {
        id: 'p11.3.1.definition',
        kind: 'choice',
        prompt: 'Który sklep jest porównywalny (LFL) przy zestawieniu I półrocza 2026 z I półroczem 2025?',
        options: [
          { text: 'Otwarty najpóźniej na początku okresu bazowego (1 stycznia 2025).', correct: true, why: 'Musi działać przez cały okres bazowy i cały bieżący.' },
          { text: 'Otwarty najpóźniej na początku okresu bieżącego (1 stycznia 2026).', why: 'Sklep otwarty we wrześniu 2025 nie miałby z czym się porównać w I półroczu 2025.' },
          { text: 'Każdy sklep, który ma paragony w 2026.', why: 'Wtedy LFL = obrót sieci i cała analiza traci sens.' },
        ],
        explanation: 'W zadaniu: `opened_at <= 2025-01-01`. Przerwy w działaniu (remont sklepu 5) obsłużymy w następnym zadaniu.',
      },
    },
    {
      id: 'p11.3.2',
      title: 'Wzrost czy iluzja wzrostu',
      difficulty: 2,
      story: 'Prezes chce ogłosić „wzrost o prawie 6%”. Dyrektorka finansowa prosi o dwie liczby obok siebie: wzrost sieci i wzrost porównywalny.',
      task: 'Zwróć jeden wiersz: `total_25` i `total_26` (obrót sieci w I półroczu 2025 i 2026), `total_growth_pct` (zmiana w %, 2 miejsca), `lfl_25` i `lfl_26` (obrót porównywalny) oraz `lfl_growth_pct` (2 miejsca). LFL zdefiniuj zgodnie z odpowiedzią na pytanie o definicję.',
      hints: ['CTE z paragonami z obu półroczy i kolumną roku; potem `SUM(…) FILTER (WHERE …)` dla każdej z czterech sum.', 'Warunek LFL: `store_id <> 8 AND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)`.'],
      solution: TOTAL_VS_LFL,
      ordered: false,
      wrongSolutions: [
        TOTAL_VS_LFL.replace(/ AND NOT \(store_id = 5 AND EXTRACT\(MONTH FROM issued_at\) = 2\)/g, ''),
        TOTAL_VS_LFL.replace(/yr = 2025 AND store_id <> 8\n\s+AND NOT \(store_id = 5 AND EXTRACT\(MONTH FROM issued_at\) = 2\)/, 'yr = 2025 AND store_id <> 8'),
        TOTAL_VS_LFL.replace(/ AND NOT \(store_id = 5 AND EXTRACT\(MONTH FROM issued_at\) = 2\)/g, ' AND store_id <> 5'),
      ],
      definition: {
        id: 'p11.3.2.definition',
        kind: 'choice',
        prompt: 'Sklep 5 był zamknięty w lutym 2026 (remont). Jak go ująć w LFL za I półrocze?',
        options: [
          { text: 'Bez lutego w obu latach — porównujemy te same 5 miesięcy.', correct: true, why: 'Porównanie jest symetryczne, a 5 pozostałych miesięcy sklepu zostaje w analizie.' },
          { text: 'Bez lutego tylko w 2026.', why: 'Sklep 5 porównywałby 5 miesięcy z 6 — spadek z samego kalendarza.' },
          { text: 'Bez zmian — remont to część biznesu.', why: 'Zamknięcie zaniżyłoby LFL, choć klienci sklepu się nie zmienili.' },
        ],
        explanation: 'Wyrzucenie całego sklepu 5 też bywa stosowane, ale niepotrzebnie traci 5 porównywalnych miesięcy. W tej sieci przyjmujemy: luty sklepu 5 wypada z obu lat.',
      },
      insight: {
        id: 'p11.3.2.insight',
        kind: 'choice',
        prompt: 'Sieć: +5,80%. LFL: −1,77%. Co powinno trafić do komunikatu zarządu?',
        options: [
          { text: 'Sieć rośnie dzięki otwarciu w Rzeszowie, ale porównywalne sklepy sprzedają o ok. 1,8% mniej — trzeba zbadać, dlaczego.', correct: true, why: 'Obie liczby są prawdziwe; razem mówią, skąd wzrost i gdzie problem.' },
          { text: 'Sprzedaż wzrosła o 5,8% — świetne półrocze.', why: 'Ukrywa spadek w istniejących sklepach, który za rok, bez nowych otwarć, wyjdzie na wierzch.' },
          { text: 'Sprzedaż spadła o 1,8%.', why: 'Obrót sieci jednak wzrósł; sama liczba LFL też nie mówi całej prawdy.' },
        ],
        explanation: 'Dobry raport podaje oba wskaźniki i tłumaczy różnicę. Sam wzrost sieci przy otwarciach to typowa „iluzja wzrostu”.',
      },
    },
    {
      id: 'p11.3.3',
      title: 'Który sklep ciągnie w dół',
      difficulty: 3,
      story: 'Skoro LFL spada, dyrektorka sprzedaży chce wiedzieć, w których sklepach.',
      task: 'Dla każdego sklepu porównywalnego zwróć `store_id`, `h1_2025`, `h1_2026` (obrót LFL w I półroczach) i `growth_pct` (1 miejsce). Te same zasady LFL co w poprzednim zadaniu. Sortuj od najsłabszego wzrostu, a przy remisie po `store_id`.',
      hints: ['Jedno zapytanie z `GROUP BY store_id` i dwiema sumami `FILTER`.', "Pamiętaj o nawiasie wokół obu półroczy w WHERE."],
      solution: LFL_STORES,
      ordered: true,
      wrongSolutions: [
        LFL_STORES.replace('  AND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2)', ''),
        LFL_STORES.replace(H1, H1.replace(/^\(/, '').replace(/\)$/, '')),
        LFL_STORES.replace('ORDER BY growth_pct, store_id;', 'ORDER BY growth_pct DESC, store_id;'),
      ],
      insight: {
        id: 'p11.3.3.insight',
        kind: 'choice',
        prompt: 'Najsłabiej: sklep 6 w Gdańsku (−10,8%) i sklep 5 w Krakowie (−5,3% bez lutego). Rosną sklepy 3, 2 i 7 (od +2,8% do +3,7%). Jaki następny krok jest najrozsądniejszy?',
        options: [
          { text: 'Rozłożyć spadek sklepu 6 na liczbę paragonów i średni koszyk, i sprawdzić, co się zmieniło lokalnie.', correct: true, why: 'Spadek z ruchu (mniej klientów) i spadek z koszyka (tańsze zakupy) wymagają różnych działań.' },
          { text: 'Zamknąć sklep 6.', why: 'Jedno półrocze spadku to sygnał do diagnozy, nie wyrok.' },
          { text: 'Uznać, że to szum — średnio sieć spada tylko o 1,8%.', why: 'Rozrzut od −10,8% do +3,7% to nie szum, tylko różne sytuacje sklepów.' },
        ],
        explanation: 'Gdy wskaźnik zbiorczy się psuje, rozbij go: po sklepach, a potem na składniki. Składniki obrotu to temat lekcji 11.4.',
      },
    },
  ],
};
