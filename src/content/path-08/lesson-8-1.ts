/**
 * Lekcja 8.1 — wyrażenia regularne. Czeka na resztę ścieżki 8 „Jakość danych”:
 * podłącz ją w path-08/index.ts, gdy ścieżka będzie gotowa (test treści wymaga bossa).
 */
import type { Lesson } from '../types';

export const lesson81: Lesson = {
  id: '8.1',
  title: 'Wyrażenia regularne',
  summary: 'Wzorce tekstu: ~ i ~*, klasy znaków, powtórzenia, kotwice ^ $, alternatywa, SUBSTRING z wzorcem, REGEXP_REPLACE.',
  sprite: 'magnifier',
  card: {
    intro:
      'W ścieżce 2 NIP-y czyściłaś zagnieżdżonymi `REPLACE` — każdy niechciany fragment trzeba było wymienić z nazwy. `LIKE` wystarcza, gdy szukasz stałego kawałka tekstu („zawiera *jogurt*”). Gdy trzeba opisać **kształt** tekstu — „9 cyfr”, „liczba, spacja, g”, „trzy cyfry, myślnik, trzy cyfry” — służą do tego **wyrażenia regularne** (regex). To mały język wzorców. Nie musisz znać go całego: kilka elementów z tej karty wystarcza do większości pracy z danymi.',
    blocks: [
      {
        kind: 'table',
        headers: ['Operator / funkcja', 'Przykład', 'Wynik'],
        rows: [
          ['~ (pasuje, wielkość liter ma znaczenie)', "'Kefir 400 g' ~ '[0-9]+ g'", 'true'],
          ['~* (pasuje, bez względu na wielkość liter)', "'KEFIR' ~* 'kefir'", 'true'],
          ['!~ / !~* (nie pasuje)', "'Banany' !~ '[0-9]'", 'true'],
          ['SUBSTRING(t FROM wzorzec)', "SUBSTRING('Kefir 400 g' FROM '[0-9]+')", "'400'"],
          ['REGEXP_REPLACE(t, wzorzec, nowy, flagi)', "REGEXP_REPLACE('600 100 200', ' ', '', 'g')", "'600100200'"],
        ],
      },
      {
        kind: 'table',
        headers: ['Element wzorca', 'Znaczy', 'Przykład pasujący'],
        rows: [
          ['.', 'dowolny jeden znak', "'k.t' → kot, kit"],
          ['[0-9]  [a-z]  [abc]', 'jeden znak z zestawu', "'[0-9]' → 7"],
          ['[^0-9]', 'jeden znak SPOZA zestawu', "'[^0-9]' → -, spacja, P"],
          ['+  *  ?', '1 lub więcej · 0 lub więcej · 0 lub 1 raz', "'[0-9]+' → 400"],
          ['{3}  {2,4}', 'dokładnie 3 razy · od 2 do 4 razy', "'[0-9]{3}' → 600"],
          ['^  $', 'początek · koniec tekstu', "'^SKU' → SKU-10007"],
          ['a|b  ( )', 'albo · grupa', "'(ml|l)$' → 1 l, 200 ml"],
          ['\\.  \\+  \\(', 'znak specjalny dosłownie', "'\\+48' → +48"],
        ],
      },
      {
        kind: 'example',
        title: 'Gramatura w nazwie',
        sql: "SELECT name\nFROM products\nWHERE name ~ '[0-9]+ g'\nLIMIT 10;",
        note: 'Wzorzec czytamy po kawałku: `[0-9]+` = jedna lub więcej cyfr, potem spacja, potem litera `g`.',
      },
      {
        kind: 'example',
        title: 'Wyciąganie kawałka: SUBSTRING z wzorcem',
        sql: "SELECT name,\n       SUBSTRING(name FROM '[0-9]+ g')   AS z_jednostka,\n       SUBSTRING(name FROM '([0-9]+) g') AS sama_liczba\nFROM products\nWHERE name ~ '[0-9]+ g'\nLIMIT 10;",
        note: 'Bez nawiasów `SUBSTRING` zwraca cały dopasowany fragment. Z nawiasami zwraca **tylko to, co w nawiasach** — tak wyciągasz samą liczbę.',
      },
      {
        kind: 'example',
        title: 'Dwa formaty telefonu',
        sql: "SELECT phone,\n       phone ~ '^[0-9]{9}$'                              AS same_cyfry,\n       phone ~ '^\\+48 [0-9]{3} [0-9]{3} [0-9]{3}$' AS z_kierunkowym\nFROM customers\nWHERE phone IS NOT NULL\nLIMIT 10;",
        note: '`+` ma w regexie specjalne znaczenie („1 lub więcej”), więc plus z numeru trzeba poprzedzić ukośnikiem: `\\+48`.',
      },
      {
        kind: 'why',
        title: 'Po co ^ i $?',
        text: "Regex szuka dopasowania **w dowolnym miejscu** tekstu. `phone ~ '[0-9]{9}'` znaczy „gdzieś w środku jest 9 cyfr pod rząd” — przejdzie też `'tel. 600100200 (dom)'`. Do sprawdzania formatu przypinasz wzorzec do początku i końca: `'^[0-9]{9}$'` = „cały tekst to dokładnie 9 cyfr”.",
      },
      {
        kind: 'pitfall',
        text: "`%` i `_` to symbole wieloznaczne **tylko w LIKE**. W regexie odpowiednikiem `%` jest `.*`, a `_` to `.` — natomiast `%` w regexie to zwykły znak procentu. Z kolei `[0-9]` działa tylko w regexie: `LIKE '%[0-9]%'` szuka dosłownie napisu `[0-9]`.",
      },
      {
        kind: 'pitfall',
        text: "Kropka to **dowolny znak**. `email ~ '.pl$'` przepuści też `'kontakt@sklepapl'`. Dosłowna kropka to `\\.`: `email ~ '\\.pl$'`.",
      },
      {
        kind: 'why',
        title: 'Regex w innych bazach',
        text: "Elementy wzorców (`[0-9]`, `+`, `^`, `$`, `|`) są prawie wszędzie takie same — zmieniają się nazwy funkcji. BigQuery: `REGEXP_CONTAINS(t, r'…')`, `REGEXP_EXTRACT`, `REGEXP_REPLACE` (zamienia **wszystkie** wystąpienia, bez flagi `'g'`). MySQL: `t REGEXP '…'`. Gdy wystarcza `LIKE` albo `=`, wybierz je — są prostsze w czytaniu i często szybsze.",
      },
    ],
  },
  quiz: [
    {
      id: 'q8.1.1',
      kind: 'choice',
      prompt: 'Który warunek znajdzie produkty, w których nazwie występuje „ser” — zarówno „Ser żółty”, jak i „Twarożek serowy”?',
      options: [
        { text: "`name ~* 'ser'`", correct: true, why: '`~*` ignoruje wielkość liter, więc pasuje i „Ser”, i „ser”.' },
        { text: "`name ~ 'ser'`", why: '`~` rozróżnia wielkość liter — „Ser żółty” odpadnie.' },
        { text: "`name ~ '%ser%'`", why: 'W regexie `%` to zwykły znak procentu, nie „cokolwiek”. Regex i tak szuka w dowolnym miejscu, więc `%` niepotrzebne.' },
        { text: "`name LIKE '%ser%'`", why: '`LIKE` rozróżnia wielkość liter — „Ser żółty” odpadnie. Zadziałałoby `ILIKE`.' },
      ],
      explanation: '`~*` to regexowy odpowiednik `ILIKE`. Wzorzec bez `^` i `$` pasuje w dowolnym miejscu tekstu.',
    },
    {
      id: 'q8.1.2',
      kind: 'choice',
      prompt: "Co oznacza wzorzec `'^[0-9]{9}$'`?",
      options: [
        { text: 'Cały tekst to dokładnie 9 cyfr.', correct: true, why: '`^` i `$` przypinają wzorzec do początku i końca, `{9}` = dokładnie 9 razy.' },
        { text: 'Gdzieś w tekście jest 9 cyfr pod rząd.', why: 'Tak działałby wzorzec bez `^` i `$`.' },
        { text: 'Tekst ma 9 dowolnych znaków.', why: 'Dowolny znak to `.`. `[0-9]` to tylko cyfry.' },
        { text: 'Tekst zaczyna się od cyfry 9.', why: '`{9}` to liczba powtórzeń, nie cyfra.' },
      ],
      explanation: "Do sprawdzania formatu prawie zawsze potrzebujesz `^…$`. Bez nich `'+48 600100200'` też by pasowało.",
    },
    {
      id: 'q8.1.3',
      kind: 'choice',
      multiple: true,
      prompt: "Które teksty pasują do wzorca `'[0-9]{3}-[0-9]{3}'` (bez `^` i `$`)?",
      options: [
        { text: "`'123-456'`", correct: true, why: 'Trzy cyfry, myślnik, trzy cyfry.' },
        { text: "`'NIP 123-456'`", correct: true, why: 'Bez `^` wzorzec może zacząć się w środku tekstu.' },
        { text: "`'123-4567'`", correct: true, why: 'Bez `$` po dopasowaniu może być coś jeszcze — tu siódma cyfra.' },
        { text: "`'12-3456'`", why: 'Przed myślnikiem są tylko dwie cyfry.' },
      ],
      explanation: "Wzorzec bez kotwic sprawdza „czy gdzieś jest”, a nie „czy całość wygląda tak”. Dopiero `'^[0-9]{3}-[0-9]{3}$'` przepuściłby tylko `'123-456'`.",
    },
    {
      id: 'q8.1.4',
      kind: 'gap',
      prompt: 'Uzupełnij: gramatura produktów sprzedawanych na gramy.',
      template: "SELECT name,\n       {{0}}(name FROM '([0-9]+) g') AS grams\nFROM products\nWHERE name {{1}} '[0-9]+ g';",
      gaps: [
        {
          options: ['SUBSTRING', 'REGEXP_REPLACE', 'LEFT'],
          answer: 'SUBSTRING',
          why: { REGEXP_REPLACE: 'REGEXP_REPLACE zamienia fragmenty i potrzebuje tekstu zastępczego — nie wycina.', LEFT: 'LEFT bierze n znaków od początku, nie przyjmuje wzorca.' },
        },
        {
          options: ['~', 'LIKE', '='],
          answer: '~',
          why: { LIKE: "W LIKE `[0-9]+` to dosłowny napis, więc nic nie pasuje.", '=': 'Równość porównuje cały tekst z napisem `[0-9]+ g` — dosłownie.' },
        },
      ],
      explanation: '`~` filtruje wiersze, `SUBSTRING … FROM` wycina fragment. Nawiasy we wzorcu wskazują, która część ma trafić do wyniku.',
    },
    {
      id: 'q8.1.5',
      kind: 'choice',
      prompt: "Co zwróci `REGEXP_REPLACE('a1b2c3', '[0-9]', '')`?",
      options: [
        { text: "`'ab2c3'`", correct: true, why: "Bez flagi `'g'` zamieniane jest tylko **pierwsze** dopasowanie." },
        { text: "`'abc'`", why: "Tak byłoby z flagą `'g'`: `REGEXP_REPLACE('a1b2c3', '[0-9]', '', 'g')`." },
        { text: "`'123'`", why: 'Usuwamy cyfry, a nie litery.' },
        { text: "`'a1b2c3'`", why: 'Pierwsza cyfra pasuje do wzorca, więc coś się zmieni.' },
      ],
      explanation: "W Postgresie `'g'` (global) = zamień wszystkie wystąpienia. W BigQuery REGEXP_REPLACE zawsze zamienia wszystkie.",
    },
    {
      id: 'q8.1.6',
      kind: 'choice',
      prompt: "Co zwróci `SUBSTRING('Kefir 400 g' FROM '([0-9]+) g')`?",
      options: [
        { text: "`'400'`", correct: true, why: 'Gdy wzorzec ma nawiasy, SUBSTRING zwraca tylko fragment z nawiasów.' },
        { text: "`'400 g'`", why: "Tak byłoby bez nawiasów: `'[0-9]+ g'`." },
        { text: "`'Kefir 400 g'`", why: 'SUBSTRING zwraca dopasowany fragment, nie cały tekst.' },
        { text: 'NULL', why: 'NULL byłby, gdyby nic nie pasowało — a `400 g` pasuje.' },
      ],
      explanation: "Wynik to wciąż tekst. Do liczenia dołóż rzutowanie: `SUBSTRING(name FROM '([0-9]+) g')::int`.",
    },
    {
      id: 'q8.1.7',
      kind: 'bug',
      prompt: 'Zapytanie ma zwrócić klientów z adresem w polskiej domenie, czyli kończącym się na `.pl`. Który fragment jest błędny?',
      fragments: ['SELECT customer_id, email', '\nFROM customers', '\nWHERE email ~*', " '.pl$';"],
      bugIndex: 3,
      fragmentWhy: { 2: '`~*` jest w porządku — ignoruje wielkość liter, więc `.PL` też przejdzie.' },
      fixedSql: "SELECT customer_id, email\nFROM customers\nWHERE email ~* '\\.pl$';",
      explanation: "Kropka we wzorcu to **dowolny znak** — `'.pl$'` przepuści też adres kończący się na `apl`. Dosłowna kropka: `'\\.pl$'`.",
    },
    {
      id: 'q8.1.8',
      kind: 'choice',
      prompt: 'Kiedy lepiej użyć `LIKE` niż regexu?',
      options: [
        { text: 'Gdy szukasz stałego fragmentu, np. nazw zaczynających się od „Jogurt”.', correct: true, why: "`name LIKE 'Jogurt%'` jest krótsze, czytelniejsze i może korzystać z indeksu." },
        { text: 'Gdy sprawdzasz, czy telefon ma dokładnie 9 cyfr.', why: 'W LIKE można to zrobić tylko dziewięcioma `_`, i to bez sprawdzenia, że to cyfry. To zadanie dla regexu.' },
        { text: 'Gdy szukasz jednego z kilku wariantów, np. „ml” albo „l”.', why: 'Alternatywa `|` to domena regexu — w LIKE potrzebujesz kilku warunków z OR.' },
        { text: 'Nigdy — regex zawsze jest lepszy.', why: 'Regex jest mocniejszy, ale trudniejszy w czytaniu. Prosty problem = proste narzędzie.' },
      ],
      explanation: 'Regex wyciągaj, gdy opisujesz **kształt** tekstu: cyfry, powtórzenia, warianty, początek i koniec. Do stałych fragmentów wystarczy LIKE.',
    },
  ],
  problems: [
    {
      id: 'p8.1.1',
      title: 'Towar bez gramatury',
      difficulty: 1,
      story: 'Nowe etykiety półkowe pokazują gramaturę z nazwy produktu. Kierowniczka chce wiedzieć, dla których produktów etykieta zostanie bez liczby.',
      task: 'Zwróć **product_id** i **name** produktów, w których nazwie (`name`) **nie ma ani jednej cyfry**.',
      hints: ["Cyfra to `[0-9]`. Szukasz nazw, które do tego wzorca **nie** pasują.", "`WHERE name !~ '[0-9]'`"],
      solution: "SELECT product_id, name\nFROM products\nWHERE name !~ '[0-9]';",
      ordered: false,
      solutionNote: "`LIKE '%[0-9]%'` nie zadziała w Postgresie — w LIKE nawiasy kwadratowe to zwykłe znaki.",
      wrongSolutions: [
        "SELECT product_id, name FROM products WHERE name NOT LIKE '%[0-9]%';",
        "SELECT product_id, name FROM products WHERE name !~ '[0-9]+ g';",
      ],
    },
    {
      id: 'p8.1.2',
      title: 'Telefony do bramki SMS',
      difficulty: 2,
      story: 'Bramka SMS przyjmuje numer jako 9 cyfr, bez kierunkowego i bez spacji. W kartotece telefony zapisano na dwa sposoby: `600100200` i `+48 600 100 200`.',
      task: 'Dla klientów z telefonem (`phone`) zwróć **customer_id**, **phone** i `phone_9` — sam 9-cyfrowy numer, bez `+48` i spacji.',
      hints: [
        "Kierunkowy jest na początku: `'^\\+48'`. Plus trzeba poprzedzić ukośnikiem.",
        "Najpierw usuń kierunkowy, potem wszystko, co nie jest cyfrą: `REGEXP_REPLACE(REGEXP_REPLACE(phone, '^\\+48', ''), '[^0-9]', '', 'g')`.",
      ],
      solution: "SELECT customer_id, phone,\n       REGEXP_REPLACE(REGEXP_REPLACE(phone, '^\\+48', ''), '[^0-9]', '', 'g') AS phone_9\nFROM customers\nWHERE phone IS NOT NULL;",
      ordered: false,
      solutionNote: "Krócej: `RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 9)` — zostaw same cyfry i weź 9 ostatnich. Albo jednym wzorcem z alternatywą: `REGEXP_REPLACE(phone, '^\\+48|[^0-9]', '', 'g')`.",
      wrongSolutions: [
        "SELECT customer_id, phone, REGEXP_REPLACE(phone, '[^0-9]', '', 'g') FROM customers WHERE phone IS NOT NULL;",
        "SELECT customer_id, phone, REGEXP_REPLACE(phone, '\\+48| ', '') FROM customers WHERE phone IS NOT NULL;",
        "SELECT customer_id, phone, REGEXP_REPLACE(REGEXP_REPLACE(phone, '^\\+48', ''), '[^0-9]', '', 'g') FROM customers;",
      ],
    },
    {
      id: 'p8.1.3',
      title: 'Ile gramów w opakowaniu?',
      difficulty: 2,
      story: 'Dział zakupów porównuje ceny za kilogram. Na początek potrzebuje gramatury jako liczby — dziś siedzi w środku nazwy produktu.',
      task: 'Dla produktów, w których nazwie jest gramatura w gramach (liczba, spacja, `g`, np. `Kefir 400 g`), zwróć **product_id**, **name** i `grams` — tę liczbę jako **integer**. W wielopakach (`4x125 g`) bierzemy liczbę stojącą tuż przed `g`, czyli 125.',
      hints: [
        "Filtr: `WHERE name ~ '[0-9]+ g'`.",
        "Wycinanie: `SUBSTRING(name FROM '([0-9]+) g')` — nawiasy sprawiają, że zostaje sama liczba. Na końcu `::int`.",
      ],
      solution: "SELECT product_id, name,\n       SUBSTRING(name FROM '([0-9]+) g')::int AS grams\nFROM products\nWHERE name ~ '[0-9]+ g';",
      ordered: false,
      wrongSolutions: [
        "SELECT product_id, name, SUBSTRING(name FROM '[0-9]+ g') FROM products WHERE name ~ '[0-9]+ g';",
        "SELECT product_id, name, SUBSTRING(name FROM '([0-9]+) g')::int FROM products;",
        "SELECT product_id, name, SUBSTRING(name FROM '([0-9]+)')::int FROM products WHERE name ~ '[0-9]+ g';",
      ],
    },
    {
      id: 'p8.1.4',
      title: 'NIP-y spoza standardu',
      difficulty: 3,
      story: 'Księgowość ustaliła dwa dopuszczalne zapisy NIP-u: 10 cyfr (`1234567890`) albo z myślnikami w układzie 3-3-2-2 (`123-456-78-90`). Wszystko inne trzeba poprawić ręcznie w systemie.',
      task: 'Zwróć **supplier_id**, **name** i **tax_id** dostawców, których `tax_id` **nie** jest zapisany w żadnym z dwóch dopuszczalnych formatów.',
      hints: [
        "Format 1: `'^[0-9]{10}$'`. Format 2: `'^[0-9]{3}-[0-9]{3}-[0-9]{2}-[0-9]{2}$'`.",
        "Połącz je alternatywą w jednym wzorcu: `'^([0-9]{10}|[0-9]{3}-[0-9]{3}-[0-9]{2}-[0-9]{2})$'` i użyj `!~`. Nawiasy są ważne — `^` i `$` mają dotyczyć obu wariantów.",
      ],
      solution: "SELECT supplier_id, name, tax_id\nFROM suppliers\nWHERE tax_id !~ '^([0-9]{10}|[0-9]{3}-[0-9]{3}-[0-9]{2}-[0-9]{2})$';",
      ordered: false,
      solutionNote: "Bez `^` i `$` wzorzec `[0-9]{10}` pasowałby też do `PL1234567890` — w środku jest przecież 10 cyfr pod rząd. Równoważnie: `tax_id !~ '^[0-9]{10}$' AND tax_id !~ '^[0-9]{3}-[0-9]{3}-[0-9]{2}-[0-9]{2}$'`.",
      wrongSolutions: [
        "SELECT supplier_id, name, tax_id FROM suppliers WHERE tax_id !~ '[0-9]{10}|[0-9]{3}-[0-9]{3}-[0-9]{2}-[0-9]{2}';",
        "SELECT supplier_id, name, tax_id FROM suppliers WHERE tax_id !~ '^[0-9]{10}$';",
        "SELECT supplier_id, name, tax_id FROM suppliers WHERE tax_id !~ '^[0-9-]+$';",
      ],
    },
  ],
};
