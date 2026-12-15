import type { Lesson } from '../types';

const MONTHLY = `WITH m AS (
  SELECT DATE_TRUNC('month', issued_at)::date AS month,
         SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY 1
)`;

const MOM = `${MONTHLY}
SELECT month,
       revenue,
       LAG(revenue) OVER (ORDER BY month) AS prev_revenue,
       ROUND(100 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1), 1) AS mom_pct
FROM m
ORDER BY month;`;

const YOY = `${MONTHLY}
SELECT cur.month,
       cur.revenue,
       ly.revenue AS revenue_ly,
       ROUND(100 * (cur.revenue / ly.revenue - 1), 1) AS yoy_pct
FROM m AS cur
LEFT JOIN m AS ly ON ly.month = cur.month - INTERVAL '1 year'
WHERE cur.month >= '2026-01-01'
ORDER BY cur.month;`;

const YTD = `${MONTHLY},
ytd AS (
  SELECT month,
         SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month) AS ytd
  FROM m
)
SELECT cur.month,
       cur.ytd,
       ly.ytd AS ytd_ly,
       ROUND(100 * (cur.ytd / ly.ytd - 1), 1) AS ytd_yoy_pct
FROM ytd AS cur
JOIN ytd AS ly ON ly.month = cur.month - INTERVAL '1 year'
ORDER BY cur.month;`;

const STORE_MONTHLY = `WITH sm AS (
  SELECT store_id,
         DATE_TRUNC('month', issued_at)::date AS month,
         SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY 1, 2
)`;

const STORE_YOY = `${STORE_MONTHLY}
SELECT cur.store_id,
       cur.month,
       cur.revenue,
       ly.revenue AS revenue_ly,
       ROUND(100 * (cur.revenue / ly.revenue - 1), 1) AS yoy_pct
FROM sm AS cur
LEFT JOIN sm AS ly
  ON ly.store_id = cur.store_id
 AND ly.month = cur.month - INTERVAL '1 year'
WHERE cur.month >= '2026-01-01'
ORDER BY cur.store_id, cur.month;`;

export const lesson111: Lesson = {
  id: '11.1',
  title: 'Okres do okresu',
  summary: 'Zmiana miesiąc do miesiąca i rok do roku, narastająco od początku roku, procent a punkty procentowe.',
  sprite: 'receipt',
  card: {
    intro:
      'Pytanie „jak nam idzie?” zawsze oznacza **porównanie**: z poprzednim miesiącem (m/m), z tym samym okresem rok wcześniej (r/r) albo narastająco od początku roku (YTD, *year to date*). Wzór jest jeden: **zmiana % = (teraz − wcześniej) / wcześniej**, czyli `teraz / wcześniej − 1`.\n\nKolejność pracy też jest zawsze ta sama: najpierw sprowadź dane do jednego **ziarna** (jeden wiersz = jeden miesiąc, albo sklep i miesiąc) w CTE, dopiero potem porównuj wiersze funkcjami okna lub złączeniem.',
    blocks: [
      { kind: 'syntax', code: "WITH m AS (                                   -- 1. ziarno: miesiąc\n  SELECT DATE_TRUNC('month', issued_at)::date AS month,\n         SUM(total_amount) AS revenue\n  FROM receipts GROUP BY 1\n)\nSELECT month, revenue,\n       revenue / LAG(revenue) OVER (ORDER BY month) - 1      AS mom,  -- 2. m/m\n       SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month)\n                          ORDER BY month)                   AS ytd   -- 3. narastająco\nFROM m;\n\n-- r/r: złączenie z tym samym okresem rok wcześniej\nFROM m AS cur LEFT JOIN m AS ly ON ly.month = cur.month - INTERVAL '1 year'" },
      {
        kind: 'table',
        headers: ['Miara', 'Wzór', 'Uwaga'],
        rows: [
          ['zmiana %', '`teraz / wcześniej - 1`', 'gdy „wcześniej” bywa 0 — `NULLIF(wcześniej, 0)`'],
          ['zmiana w p.p.', '`udział_teraz - udział_wcześniej`', 'dla udziałów i wskaźników w %'],
          ['YTD', '`SUM(...) OVER (PARTITION BY rok ORDER BY miesiąc)`', 'zeruje się w styczniu'],
          ['YTD r/r', 'YTD teraz / YTD w tym samym miesiącu rok wcześniej − 1', 'porównuje równe okresy'],
        ],
      },
      {
        kind: 'example',
        title: 'Miesiąc do miesiąca',
        sql: MOM,
        note: 'Grudzień +76%, styczeń −36%. To nie są wiadomości o sieci, tylko kalendarz: święta. Dlatego w handlu podstawą jest porównanie **r/r**.',
      },
      {
        kind: 'example',
        title: 'Rok do roku przez złączenie',
        sql: YOY,
        note: 'Złączenie po dacie zawsze trafia w ten sam miesiąc rok wcześniej. `LAG(revenue, 12)` robi to samo tylko wtedy, gdy nie brakuje żadnego miesiąca.',
      },
      {
        kind: 'why',
        title: 'Procent czy punkty procentowe?',
        text: 'Udział paragonów z kartą rośnie z 50% do 55%. To wzrost o **5 punktów procentowych** (p.p.), ale o **10%** (55 / 50 − 1). Obie liczby są prawdziwe, tylko mówią o czym innym. W raportach zmianę udziałów, marż i konwersji podaje się w p.p.',
      },
      {
        kind: 'pitfall',
        text: '`LAG(revenue, 12)` liczy **wiersze**, nie miesiące. Sklep 5 nie ma paragonów w lutym 2026 (remont), więc w jego wierszach `LAG(…, 12)` dla marca 2026 trafia w luty 2025. Przy danych z dziurami porównuj przez złączenie po dacie.',
      },
      {
        kind: 'pitfall',
        text: 'Porównuj **równe okresy**. „2026 do dziś” (pół roku) kontra „cały 2025” zawsze wyjdzie na minus. Dzisiaj w danych to 30 czerwca 2026, więc uczciwe porównanie to I półrocze 2026 i I półrocze 2025 — czyli YTD r/r za czerwiec.',
      },
    ],
  },
  quiz: [
    {
      id: 'q11.1.1',
      kind: 'gap',
      prompt: 'Dane mają jeden wiersz na miesiąc, bez dziur. Uzupełnij obrót z tego samego miesiąca rok wcześniej.',
      template: 'LAG(revenue, {{0}}) OVER ({{1}} month)',
      gaps: [
        { options: ['12', '1', '365'], answer: '12', why: { '1': 'To poprzedni miesiąc — porównanie m/m.', '365': 'LAG liczy wiersze, a wiersz to miesiąc, nie dzień.' } },
        { options: ['ORDER BY', 'PARTITION BY', 'GROUP BY'], answer: 'ORDER BY', why: { 'PARTITION BY': 'Bez ORDER BY nie wiadomo, który wiersz jest „wcześniejszy”.', 'GROUP BY': 'GROUP BY nie występuje w OVER (…).' } },
      ],
      explanation: '`LAG(x, 12) OVER (ORDER BY month)` — dwanaście wierszy wstecz. Działa tylko przy kompletnych miesiącach.',
    },
    {
      id: 'q11.1.2',
      kind: 'choice',
      prompt: 'Obrót sieci w styczniu 2026 jest o 36% niższy niż w grudniu 2025. Co powiesz zarządowi?',
      options: [
        { text: 'To efekt świąt w grudniu. Ważniejsze jest porównanie stycznia 2026 ze styczniem 2025.', correct: true, why: 'Porównanie r/r usuwa sezonowość — ten sam miesiąc, te same święta. W danych styczeń 2026 jest o 2,7% wyżej niż styczeń 2025.' },
        { text: 'Sprzedaż się załamała, trzeba ciąć koszty.', why: 'Spadek po grudniu powtarza się co roku. Bez porównania r/r to fałszywy alarm.' },
        { text: 'Nic nie da się powiedzieć bez danych z lutego.', why: 'Da się — wystarczy porównać styczeń z poprzednim styczniem.' },
      ],
      explanation: 'W handlu m/m jest zaszumione przez kalendarz. Podstawą jest r/r.',
    },
    {
      id: 'q11.1.3',
      kind: 'choice',
      prompt: 'Udział paragonów z kartą wzrósł z 50% do 55%. Który opis jest poprawny?',
      options: [
        { text: 'Wzrost o 5 p.p., czyli o 10%.', correct: true, why: '55 − 50 = 5 punktów procentowych; 55 / 50 − 1 = 10%.' },
        { text: 'Wzrost o 5%.', why: 'Różnica 5 to punkty procentowe, nie procenty.' },
        { text: 'Wzrost o 55%.', why: '55% to nowy udział, nie zmiana.' },
      ],
      explanation: 'Zmianę udziałów podaje się w punktach procentowych.',
    },
    {
      id: 'q11.1.4',
      kind: 'bug',
      prompt: 'Kolumna „narastająco od początku roku” w styczniu 2026 pokazuje ponad 320 tys. zł zamiast obrotu stycznia. Który fragment jest błędny?',
      fragments: ['SELECT month, revenue,', '\n       SUM(revenue) OVER (ORDER BY month) AS ytd', '\nFROM m', '\nORDER BY month;'],
      bugIndex: 1,
      fixedSql: 'SELECT month, revenue,\n       SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month) AS ytd\nFROM m\nORDER BY month;',
      fragmentWhy: { 0: 'Kolumny są właściwe.', 2: 'Źródło to miesięczne CTE — dobrze.', 3: 'Sortowanie nie zmienia sum.' },
      explanation: 'Bez `PARTITION BY` rok suma narasta przez cały okres danych i nie zeruje się w styczniu.',
    },
    {
      id: 'q11.1.5',
      kind: 'choice',
      prompt: 'Jest 30 czerwca 2026. Prezes pyta: „Czy w tym roku sprzedajemy więcej niż w zeszłym?”. Co porównujesz?',
      options: [
        { text: 'I półrocze 2026 z I półroczem 2025.', correct: true, why: 'Równe okresy, ten sam układ świąt i sezonów (prawie).' },
        { text: 'I półrocze 2026 z całym 2025.', why: 'Pół roku kontra cały rok — wynik zawsze wyjdzie na minus.' },
        { text: 'Czerwiec 2026 z grudniem 2025.', why: 'Dwa pojedyncze miesiące z różnych sezonów nie mówią nic o całym roku.' },
      ],
      explanation: 'YTD r/r: od początku roku do dziś, kontra ten sam fragment poprzedniego roku.',
    },
    {
      id: 'q11.1.6',
      kind: 'choice',
      prompt: 'Dlaczego dla porównania r/r po sklepach bezpieczniej użyć złączenia `ON ly.month = cur.month - INTERVAL \'1 year\'` niż `LAG(revenue, 12) OVER (PARTITION BY store_id ORDER BY month)`?',
      options: [
        { text: 'Gdy sklepowi brakuje miesiąca, LAG cofa się o 12 wierszy, a nie o 12 miesięcy.', correct: true, why: 'Brakujący wiersz przesuwa wszystkie kolejne porównania.' },
        { text: 'LAG nie działa z PARTITION BY.', why: 'Działa — po prostu liczy wiersze w partycji.' },
        { text: 'Złączenie jest zawsze szybsze.', why: 'Chodzi o poprawność, nie o szybkość.' },
      ],
      explanation: 'Złączenie po dacie trafia w właściwy miesiąc albo zwraca NULL, gdy go nie ma — i to jest uczciwa odpowiedź.',
    },
    {
      id: 'q11.1.7',
      kind: 'choice',
      prompt: 'Sklep 8 otwarto we wrześniu 2025. Jaki powinien być jego wzrost r/r za czerwiec 2026?',
      options: [
        { text: 'Brak (NULL) — nie ma z czym porównać.', correct: true, why: 'W czerwcu 2025 sklepu nie było. Liczba byłaby wymyślona.' },
        { text: '100%', why: 'Wzrost od zera nie jest określony.' },
        { text: '0%', why: '0% znaczyłoby „tyle samo co rok temu”, a rok temu nie było nic.' },
      ],
      explanation: 'NULL to w raporcie uczciwe „nie dotyczy”. Wpisanie 0 albo 100% wprowadza w błąd.',
    },
  ],
  problems: [
    {
      id: 'p11.1.1',
      title: 'Miesiąc do miesiąca',
      difficulty: 1,
      story: 'Kontrolerka finansowa chce tabelę obrotu sieci po miesiącach ze zmianą do poprzedniego miesiąca.',
      task: 'Dla każdego miesiąca zwróć `month` (pierwszy dzień miesiąca, typ date), `revenue` (suma `total_amount`), `prev_revenue` (obrót poprzedniego miesiąca) i `mom_pct` — zmianę w procentach, zaokrągloną do 1 miejsca. Sortuj po miesiącu.',
      hints: ["Ziarno w CTE: `DATE_TRUNC('month', issued_at)::date AS month`, `SUM(total_amount)`.", '`LAG(revenue) OVER (ORDER BY month)`.', '`ROUND(100 * (revenue / LAG(…) OVER (…) - 1), 1)`.'],
      solution: MOM,
      ordered: true,
      wrongSolutions: [
        MOM.replace('ROUND(100 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1), 1)', 'ROUND(100 * revenue / LAG(revenue) OVER (ORDER BY month), 1)'),
        MOM.replace('ROUND(100 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1), 1)', 'ROUND(100 * (LAG(revenue) OVER (ORDER BY month) / revenue - 1), 1)'),
        MOM.replace('LAG(revenue) OVER (ORDER BY month) AS prev_revenue', 'LEAD(revenue) OVER (ORDER BY month) AS prev_revenue'),
      ],
      insight: {
        id: 'p11.1.1.insight',
        kind: 'choice',
        prompt: 'W Twoim wyniku grudzień 2025 ma +76,2% m/m, a styczeń 2026 −36,0%. Który wniosek jest uprawniony?',
        options: [
          { text: 'To sezonowość świąteczna; o kondycji sieci powie porównanie r/r.', correct: true, why: 'Skok w grudniu i spadek w styczniu wynikają z kalendarza, nie z decyzji sieci.' },
          { text: 'Grudniowa kampania zadziałała, a w styczniu ktoś ją wyłączył.', why: 'Taki sam wzór pojawia się bez żadnej kampanii — to święta.' },
          { text: 'Średnia z +76% i −36% to +20%, więc sieć rośnie.', why: 'Zmian procentowych z różnych baz nie wolno uśredniać.' },
        ],
        explanation: 'Gdy m/m skacze o kilkadziesiąt procent, najpierw sprawdź kalendarz: święta, liczbę dni roboczych, niedziele handlowe.',
      },
    },
    {
      id: 'p11.1.2',
      title: 'Rok do roku',
      difficulty: 2,
      story: 'Zarząd patrzy na r/r, bo to porównanie usuwa sezonowość. Potrzebna jest tabela dla miesięcy 2026.',
      task: 'Dla każdego miesiąca 2026 zwróć `month`, `revenue`, `revenue_ly` (obrót tego samego miesiąca w 2025) i `yoy_pct` (zmiana w %, 1 miejsce po przecinku). Sortuj po miesiącu.',
      hints: ['Policz obroty miesięczne w CTE, a potem złącz CTE samo ze sobą.', "`LEFT JOIN m AS ly ON ly.month = cur.month - INTERVAL '1 year'`"],
      solution: YOY,
      ordered: true,
      wrongSolutions: [
        YOY.replace("ly.month = cur.month - INTERVAL '1 year'", "ly.month = cur.month - INTERVAL '1 month'"),
        YOY.replace('ROUND(100 * (cur.revenue / ly.revenue - 1), 1)', 'ROUND(100 * (ly.revenue / cur.revenue - 1), 1)'),
        YOY.replace("WHERE cur.month >= '2026-01-01'", "WHERE cur.month < '2026-01-01'"),
      ],
      insight: {
        id: 'p11.1.2.insight',
        kind: 'choice',
        prompt: 'Marzec 2026: +12,4% r/r, kwiecień 2026: −3,0% r/r. Wielkanoc wypadła 20 kwietnia 2025 i 5 kwietnia 2026. Co z tego wynika?',
        options: [
          { text: 'Zakupy świąteczne przesunęły się z kwietnia na koniec marca — marzec i kwiecień trzeba oceniać razem.', correct: true, why: 'Razem marzec i kwiecień 2026 dają ok. +4% r/r — bez dramatu w żadną stronę.' },
          { text: 'W kwietniu 2026 coś poszło źle i trzeba to zbadać.', why: 'Kwiecień 2025 miał Wielkanoc, kwiecień 2026 tylko jej końcówkę — spadek jest kalendarzowy.' },
          { text: 'Marzec 2026 to sukces nowej strategii.', why: 'Wzrost to głównie przesunięte zakupy przedświąteczne.' },
        ],
        explanation: 'Ruchome święta (Wielkanoc, długie weekendy) psują porównania pojedynczych miesięcy r/r. Wtedy łączy się miesiące albo porównuje tygodnie wokół święta.',
      },
    },
    {
      id: 'p11.1.3',
      title: 'Narastająco',
      difficulty: 2,
      story: 'W raporcie półrocznym potrzebny jest obrót narastająco od początku roku i jego porównanie z tym samym okresem 2025.',
      task: 'Dla każdego miesiąca 2026 zwróć `month`, `ytd` (obrót od 1 stycznia do końca tego miesiąca), `ytd_ly` (to samo dla analogicznego miesiąca 2025) i `ytd_yoy_pct` (zmiana w %, 1 miejsce). Sortuj po miesiącu.',
      hints: ['YTD: `SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month)` w drugim CTE.', "Potem złącz YTD z YTD rok wcześniej: `ON ly.month = cur.month - INTERVAL '1 year'`."],
      solution: YTD,
      ordered: true,
      wrongSolutions: [
        YTD.replace('SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month)', 'SUM(revenue) OVER (ORDER BY month)'),
        YTD.replace('SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY month)', 'SUM(revenue) OVER (PARTITION BY EXTRACT(YEAR FROM month))'),
        YTD.replace("JOIN ytd AS ly ON ly.month = cur.month - INTERVAL '1 year'", "JOIN ytd AS ly ON ly.month = DATE '2025-12-01' AND cur.month >= '2026-01-01'"),
      ],
      insight: {
        id: 'p11.1.3.insight',
        kind: 'choice',
        prompt: 'Po czerwcu sieć ma +5,8% r/r narastająco. Czy to znaczy, że sklepy sprzedają więcej niż rok temu?',
        options: [
          { text: 'Jeszcze nie wiadomo: we wrześniu 2025 otwarto sklep 8, którego w I półroczu 2025 nie było.', correct: true, why: 'Wzrost sieci miesza nowe sklepy z wynikami starych — rozdzielisz to w lekcji 11.3.' },
          { text: 'Tak, +5,8% to wzrost sprzedaży w każdym sklepie.', why: 'Średni wzrost sieci nic nie mówi o pojedynczych sklepach.' },
          { text: 'Nie, bo średni paragon spadł.', why: 'Mniejszy koszyk przy większej liczbie paragonów może dać wzrost — trzeba to policzyć.' },
        ],
        explanation: 'Zanim pochwalisz wzrost, sprawdź, czy porównujesz te same sklepy. To pytanie o porównywalność (like-for-like).',
      },
    },
    {
      id: 'p11.1.4',
      title: 'Sklep po sklepie',
      difficulty: 3,
      story: 'Dyrektorka sprzedaży chce r/r dla każdego sklepu i miesiąca 2026. Pierwsza wersja raportu z `LAG(…, 12)` pokazała sklepowi 5 dziwne liczby od marca.',
      task: 'Dla każdej pary sklep–miesiąc z 2026 roku, w której były paragony, zwróć `store_id`, `month`, `revenue`, `revenue_ly` (ten sam sklep, ten sam miesiąc 2025; NULL, gdy go nie było) i `yoy_pct` (1 miejsce). Sortuj po sklepie i miesiącu.',
      hints: ['CTE z ziarnem sklep + miesiąc.', 'Złączenie po sklepie **i** dacie miesiąca rok wcześniej — LEFT JOIN, bo sklep 8 nie ma 2025.'],
      solution: STORE_YOY,
      ordered: true,
      wrongSolutions: [
        `${STORE_MONTHLY},
x AS (
  SELECT store_id, month, revenue,
         LAG(revenue, 12) OVER (PARTITION BY store_id ORDER BY month) AS revenue_ly
  FROM sm
)
SELECT store_id, month, revenue, revenue_ly, ROUND(100 * (revenue / revenue_ly - 1), 1)
FROM x
WHERE month >= '2026-01-01'
ORDER BY store_id, month;`,
        STORE_YOY.replace('LEFT JOIN sm AS ly', 'JOIN sm AS ly'),
        STORE_YOY.replace("  ON ly.store_id = cur.store_id\n AND ly.month", "  ON ly.month"),
      ],
      solutionNote: 'Wersja z `LAG(revenue, 12)` przesuwa sklep 5 o miesiąc: brak lutego 2026 sprawia, że marzec 2026 porównuje się z lutym 2025. Wewnętrzne złączenie z kolei gubi sklep 8 — a jego wiersze z NULL to też informacja.',
    },
  ],
};
