import type { Lesson } from '../types';

const INSTALLS = `SELECT DATE_TRUNC('month', installed_at)::date AS month,
       COUNT(*) AS installs,
       COUNT(*) FILTER (WHERE channel = 'organiczny') AS organic,
       COUNT(*) FILTER (WHERE channel = 'polecenie') AS referral,
       COUNT(*) FILTER (WHERE channel = 'kampania') AS campaign,
       COUNT(*) FILTER (WHERE channel = 'kod QR w sklepie') AS qr_code
FROM app_users
GROUP BY 1
ORDER BY month;`;

const D1 = `WITH act AS (
  SELECT DISTINCT customer_id,
         started_at::date AS d
  FROM app_sessions
)
SELECT DATE_TRUNC('month', u.installed_at)::date AS month,
       COUNT(*) AS installs,
       COUNT(a.customer_id) AS returned_d1,
       ROUND(100.0 * COUNT(a.customer_id) / COUNT(*), 1) AS d1_pct
FROM app_users AS u
LEFT JOIN act AS a
  ON a.customer_id = u.customer_id
 AND a.d = u.installed_at::date + 1
WHERE u.installed_at < '2026-06-30'
GROUP BY 1
ORDER BY month;`;

const CURVE = `WITH u AS (
  SELECT customer_id,
         platform,
         installed_at::date AS d0
  FROM app_users
  WHERE installed_at < '2026-06-03'
),
act AS (
  SELECT DISTINCT customer_id,
         started_at::date AS d
  FROM app_sessions
),
r AS (
  SELECT u.customer_id,
         u.platform,
         BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7) AS week1,
         BOOL_OR(a.d - u.d0 BETWEEN 8 AND 14) AS week2,
         BOOL_OR(a.d - u.d0 BETWEEN 22 AND 28) AS week4
  FROM u
  LEFT JOIN act AS a ON a.customer_id = u.customer_id
  GROUP BY u.customer_id, u.platform
)
SELECT platform,
       COUNT(*) AS users,
       ROUND(100.0 * COUNT(*) FILTER (WHERE week1) / COUNT(*), 1) AS week1_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE week2) / COUNT(*), 1) AS week2_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE week4) / COUNT(*), 1) AS week4_pct
FROM r
GROUP BY platform
ORDER BY platform;`;

export const lesson163: Lesson = {
  id: '16.3',
  title: 'Retencja od instalacji',
  summary: 'Instalacje według kanału, D1 i retencja w kolejnych tygodniach, okno obserwacji i dwie definicje „powrotu”.',
  sprite: 'heart',
  card: {
    intro:
      'W ścieżce 12 kohortą był kwartał pierwszego zakupu. W aplikacji punktem startu jest **dzień instalacji** (dzień 0). Pytanie brzmi: jaka część nowych użytkowników wraca po 1, 7 albo 30 dniach.\n\nNa rozmowach padają dwie definicje i trzeba powiedzieć, której używasz:\n- **dokładnie dzień N**: sesja w dniu 0 + N (klasyczne D1, D7, D30),\n- **w oknie**: sesja w którymkolwiek dniu od 1 do N (na przykład „wrócił w pierwszym tygodniu”).',
    blocks: [
      { kind: 'syntax', code: "-- dzień od instalacji (liczba całkowita)\nsession_day - installed_at::date        -- 0 = dzień instalacji\n\n-- dokładnie D1\nLEFT JOIN act ON act.customer_id = u.customer_id\n             AND act.d = u.installed_at::date + 1\n\n-- w oknie dni 1–7, jedna flaga na użytkownika\nBOOL_OR(act.d - u.d0 BETWEEN 1 AND 7) AS week1   -- GROUP BY użytkownik" },
      {
        kind: 'example',
        title: 'Aktywni w kolejnych dniach od instalacji',
        sql: "WITH act AS (\n  SELECT DISTINCT customer_id, started_at::date AS d\n  FROM app_sessions\n)\nSELECT a.d - u.installed_at::date AS day_n,\n       COUNT(*) AS active_users\nFROM app_users AS u\nJOIN act AS a ON a.customer_id = u.customer_id\nWHERE u.installed_at < '2026-03-01'\n  AND a.d - u.installed_at::date BETWEEN 0 AND 7\nGROUP BY 1\nORDER BY 1;",
        note: 'W dniu 0 aktywny jest każdy (instalacja to też sesja). Potem każdego dnia wraca 15–30% osób, ale za każdym razem trochę innych.',
      },
      {
        kind: 'why',
        title: 'Dokładny dzień czy okno',
        text: 'Klient sklepu nie otwiera aplikacji codziennie, tylko przed zakupami. „Dokładnie D7” przegapi kogoś, kto wrócił w dniu 6 i 8. Okno dni 1–7 mówi, czy wrócił w pierwszym tygodniu, i jest stabilniejsze. Dokładny dzień nadaje się do porównań z innymi aplikacjami, bo tak raportuje większość narzędzi.',
      },
      {
        kind: 'pitfall',
        text: '**Okno obserwacji.** Kto zainstalował 20 czerwca, nie mógł jeszcze wrócić w dniu 30, bo dane kończą się 30 czerwca. W mianowniku D30 zostawiasz tylko osoby, które miały 30 dni na powrót. Inaczej ostatnie miesiące wyglądają na katastrofę: retencja w 4. tygodniu dla czerwcowych instalacji wychodzi 12%, a dla wcześniejszych 47–89%.',
      },
      {
        kind: 'pitfall',
        text: 'Retencję liczy się na **ludziach**, nie na sesjach. Złączenie użytkowników z sesjami daje wiersz na sesję, więc najpierw `SELECT DISTINCT customer_id, dzień`, a potem jedna flaga na osobę.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij D1: czy użytkownik miał sesję dokładnie dzień po instalacji.',
      template: 'FROM app_users AS u\n{{0}} act AS a\n  ON a.customer_id = u.customer_id\n AND a.d = {{1}}',
      gaps: [
        { options: ['LEFT JOIN', 'JOIN', 'CROSS JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'Zwykłe złączenie usunie tych, którzy nie wrócili, i zniknie mianownik.', 'CROSS JOIN': 'Iloczyn kartezjański nie potrzebuje warunku ON.' } },
        { options: ['u.installed_at::date + 1', 'u.installed_at + 1', 'CURRENT_DATE - 1'], answer: 'u.installed_at::date + 1', why: { 'u.installed_at + 1': 'Do znacznika czasu nie dodaje się liczby całkowitej. Najpierw zamień go na datę.', 'CURRENT_DATE - 1': 'To wczoraj, a nie dzień po instalacji.' } },
      ],
      explanation: 'LEFT JOIN zostawia każdego użytkownika, a `COUNT(a.customer_id)` liczy tylko tych, którzy wrócili.',
    },
    {
      id: 'q16.3.2',
      kind: 'choice',
      prompt: 'Retencja w 4. tygodniu dla czerwcowych instalacji to 12%, a dla majowych 65%. Co zrobić?',
      options: [
        { text: 'Pominąć osoby, które nie miały jeszcze 28 dni od instalacji. Dla czerwca to prawie wszyscy, więc czerwiec wypada z tabeli.', correct: true, why: 'Czerwcowi użytkownicy nie mieli jeszcze czasu wrócić w 4. tygodniu.' },
        { text: 'Alarmować: aplikacja w czerwcu przestała działać.', why: 'Inne metryki z czerwca (DAU, MAU) rosną. Spadek wynika z ucięcia danych.' },
        { text: 'Policzyć średnią z maja i czerwca.', why: 'Uśrednianie z liczbą, która nie mierzy retencji, psuje wynik.' },
      ],
      explanation: 'To ucięcie prawostronne, lustro ucięcia lewostronnego z lekcji 12.1. Najnowsze kohorty nie miały czasu na zdarzenie.',
    },
    {
      id: 'q16.3.3',
      kind: 'choice',
      prompt: 'Klient zainstalował aplikację 2 czerwca o 23:50 i otworzył ją 3 czerwca o 00:10. Które to D?',
      options: [
        { text: 'D1, bo liczymy dni kalendarzowe od dnia instalacji.', correct: true, why: '3 czerwca − 2 czerwca = 1 dzień.' },
        { text: 'D0, bo minęło tylko 20 minut.', why: 'Tak byłoby przy liczeniu pełnych dób od chwili instalacji. To inna definicja, rzadko stosowana.' },
        { text: 'Nie wiadomo bez strefy czasowej.', why: 'Strefa ma znaczenie, gdy dane zbierane są w wielu krajach. Tu wszystko jest w czasie polskim.' },
      ],
      explanation: 'D1 w większości narzędzi to „dzień kalendarzowy po dniu instalacji”. Na rozmowie powiedz to głośno.',
    },
    {
      id: 'q16.3.4',
      kind: 'bug',
      prompt: 'Retencja w pierwszym tygodniu wynosi 100% dla każdej platformy. Który fragment jest błędny?',
      fragments: [
        'SELECT u.customer_id, u.platform,\n',
        '       BOOL_OR(a.d - u.d0 BETWEEN 0 AND 7) AS week1\n',
        'FROM u\nLEFT JOIN act AS a ON a.customer_id = u.customer_id\nGROUP BY u.customer_id, u.platform',
      ],
      bugIndex: 1,
      fixedSql: '       BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7) AS week1',
      fragmentWhy: { 0: 'Kolumny są poprawne.', 2: 'LEFT JOIN i grupowanie po użytkowniku są dobre.' },
      explanation: 'Dzień 0 to dzień instalacji, a wtedy aktywny jest każdy. Okno powrotu zaczyna się od dnia 1.',
    },
    {
      id: 'q16.3.5',
      kind: 'choice',
      prompt: 'Co zwraca `BOOL_OR(warunek)` w grupie wierszy jednego użytkownika?',
      options: [
        { text: '`true`, gdy warunek jest prawdziwy w co najmniej jednym wierszu.', correct: true, why: 'Tak jak „istnieje sesja w tym oknie”.' },
        { text: 'Liczbę wierszy spełniających warunek.', why: 'To `COUNT(*) FILTER (WHERE warunek)`.' },
        { text: '`true`, gdy warunek jest prawdziwy we wszystkich wierszach.', why: 'To `BOOL_AND`.' },
      ],
      explanation: 'BOOL_OR po użytkowniku zamienia wiele sesji w jedną flagę „wrócił”. Potem liczysz flagi, a nie sesje.',
    },
    {
      id: 'q16.3.6',
      kind: 'choice',
      prompt: 'W marcu było 83 instalacji, z czego 59 z kampanii. D1 dla marca to 16,9%, a dla wszystkich pozostałych miesięcy razem ok. 30%. Co sprawdzisz najpierw?',
      options: [
        { text: 'D1 osobno dla kampanii i pozostałych kanałów w marcu. Kampania mogła ściągnąć ludzi, którzy zainstalowali tylko dla nagrody.', correct: true, why: 'Zmiana składu kohorty to częsty powód spadku retencji.' },
        { text: 'Czy marcowa wersja aplikacji miała błąd.', why: 'Możliwe, ale najpierw wyklucz najprostsze wyjaśnienie, które widać w danych.' },
        { text: 'Nic — 16,9% to normalny wynik.', why: 'Wynik wyraźnie odstaje, a obok jest oczywisty trop.' },
      ],
      explanation: 'Retencję dziel po kanale, zanim ją porównasz między miesiącami. Kampanie zmieniają, kto trafia do kohorty.',
    },
  ],
  problems: [
    {
      id: 'p16.3.1',
      title: 'Instalacje według kanału',
      difficulty: 1,
      story: 'Marketing chce zobaczyć, skąd co miesiąc przychodzą nowi użytkownicy aplikacji.',
      task: 'Dla każdego miesiąca zwróć `month` (pierwszy dzień miesiąca instalacji, typ date), `installs` i liczbę instalacji z każdego kanału w osobnych kolumnach: `organic` (organiczny), `referral` (polecenie), `campaign` (kampania), `qr_code` (kod QR w sklepie). Sortuj po `month`.',
      hints: ['Jedna grupa na miesiąc, a kolumny z `COUNT(*) FILTER (WHERE channel = …)`.', 'Nazwy kanałów są w `app_users.channel`.'],
      solution: INSTALLS,
      ordered: true,
      wrongSolutions: [
        INSTALLS.replace("DATE_TRUNC('month', installed_at)::date", "DATE_TRUNC('week', installed_at)::date"),
        INSTALLS.replace("COUNT(*) FILTER (WHERE channel = 'kod QR w sklepie')", "COUNT(*) FILTER (WHERE channel = 'kod QR')"),
      ],
      insight: {
        id: 'p16.3.1.insight',
        kind: 'choice',
        prompt: 'Wrzesień 2025: 75 instalacji (połowa z kodów QR w sklepach). Marzec 2026: 83, z czego 59 z kampanii. W pozostałych miesiącach 9–25. Co z tego wynika?',
        options: [
          { text: 'Bez akcji aplikacja zyskuje 10–25 osób miesięcznie. Start z kodami QR i marcowa kampania dały skoki, więc ich jakość trzeba sprawdzić retencją.', correct: true, why: 'Oddzielasz stały napływ od jednorazowych akcji i wskazujesz, co sprawdzić dalej.' },
          { text: 'Kampania to najlepszy kanał, bo dała najwięcej instalacji.', why: 'Liczba instalacji to nie wszystko. Trzeba sprawdzić, czy ci ludzie zostają.' },
          { text: 'Zainteresowanie aplikacją spada od września.', why: 'Wrzesień to start z akcją w sklepach. Porównanie z nim jest mylące.' },
        ],
        explanation: 'Skoki instalacji prawie zawsze mają przyczynę w kalendarzu marketingu. Zanim ocenisz kanał, sprawdź, kto z niego przyszedł i czy został.',
      },
    },
    {
      id: 'p16.3.2',
      title: 'Kto wraca następnego dnia',
      difficulty: 2,
      story: 'Zespół aplikacji śledzi D1 jako szybki sygnał: czy nowy użytkownik znalazł powód, żeby wrócić od razu.',
      task: 'Dla użytkowników zainstalowanych przed 30 czerwca 2026 zwróć według miesiąca instalacji: `month` (typ date), `installs`, `returned_d1` (z sesją dokładnie w dniu kalendarzowym po dniu instalacji) i `d1_pct` (1 miejsce). Sortuj po `month`.',
      hints: [
        'Aktywność: `SELECT DISTINCT customer_id, started_at::date AS d FROM app_sessions`.',
        '`LEFT JOIN` z warunkiem `a.d = u.installed_at::date + 1` w `ON`.',
        'Użytkownicy z 30 czerwca nie mieli jeszcze dnia 1, więc ich pomiń.',
      ],
      solution: D1,
      ordered: true,
      wrongSolutions: [
        D1.replace('LEFT JOIN act AS a', 'JOIN act AS a'),
        D1.replace('AND a.d = u.installed_at::date + 1', 'AND a.d = u.installed_at::date'),
        D1.replace('SELECT DISTINCT customer_id,\n         started_at::date AS d', 'SELECT customer_id,\n         started_at::date AS d'),
        D1.replace('AND a.d = u.installed_at::date + 1', 'AND a.d BETWEEN u.installed_at::date + 1 AND u.installed_at::date + 7').replace('COUNT(a.customer_id)', 'COUNT(DISTINCT a.customer_id)').replace('COUNT(a.customer_id)', 'COUNT(DISTINCT a.customer_id)'),
      ],
      insight: {
        id: 'p16.3.2.insight',
        kind: 'choice',
        prompt: 'D1 skacze między 16% a 53% z miesiąca na miesiąc. W sześciu miesiącach było mniej niż 20 instalacji. Jak to opisać w raporcie?',
        options: [
          { text: 'Podać D1 razem z liczbą instalacji, małe miesiące połączyć w kwartały, a pojedynczych skoków nie tłumaczyć.', correct: true, why: 'Przy 9–17 osobach jedna osoba zmienia wynik o 6–11 punktów procentowych.' },
          { text: 'Wskazać grudzień (52,9%) jako wzór do naśladowania.', why: 'To 9 osób na 17. Taki wynik może być przypadkiem.' },
          { text: 'Usunąć miesiące z mniej niż 20 instalacjami.', why: 'Lepiej je połączyć niż wyrzucić. Usunięcie ukrywa dane.' },
        ],
        explanation: 'Procent bez liczności to częsty błąd na rozmowach. Zawsze pokazuj, z ilu osób liczysz.',
      },
    },
    {
      id: 'p16.3.3',
      title: 'Krzywa retencji według platformy',
      difficulty: 3,
      story: 'Szefowa produktu chce porównać platformy: czy użytkownicy iOS, Androida i przeglądarki wracają tak samo w pierwszym miesiącu.',
      task: 'Weź użytkowników zainstalowanych przed 3 czerwca 2026 (mieli co najmniej 28 dni na powrót). Dzień 0 to dzień instalacji. Dla każdej platformy zwróć `platform`, `users` i odsetek użytkowników z co najmniej jedną sesją w oknie: `week1_pct` (dni 1–7), `week2_pct` (dni 8–14), `week4_pct` (dni 22–28), wszystko z 1 miejscem. Sortuj po `platform`.',
      hints: [
        'Aktywność bez powtórzeń: `SELECT DISTINCT customer_id, started_at::date AS d`.',
        'Jeden wiersz na użytkownika: `BOOL_OR(a.d - u.d0 BETWEEN 1 AND 7) AS week1` i podobnie dla pozostałych okien.',
        'Na końcu `COUNT(*) FILTER (WHERE week1) / COUNT(*)` po platformie.',
      ],
      solution: CURVE,
      ordered: true,
      wrongSolutions: [
        CURVE.replace("  WHERE installed_at < '2026-06-03'\n", ''),
        CURVE.replace('BETWEEN 1 AND 7', 'BETWEEN 0 AND 7'),
        CURVE.replace('BOOL_OR(a.d - u.d0 BETWEEN 22 AND 28)', 'BOOL_OR(a.d - u.d0 = 28)'),
      ],
      definition: {
        id: 'p16.3.3.definition',
        kind: 'choice',
        prompt: 'Najpierw definicja. Kto jest w mianowniku retencji w 4. tygodniu?',
        options: [
          { text: 'Wszyscy, którzy zainstalowali aplikację co najmniej 28 dni przed końcem danych.', correct: true, why: 'Każdy w mianowniku miał szansę wrócić w dniach 22–28.' },
          { text: 'Wszyscy, którzy kiedykolwiek zainstalowali aplikację.', why: 'Osoby z ostatnich tygodni nie mogły jeszcze wrócić, więc zaniżają wynik.' },
          { text: 'Tylko ci, którzy wrócili w 1. tygodniu.', why: 'To retencja warunkowa: inne pytanie, i zawsze wychodzi wyższa.' },
        ],
        explanation: 'Wspólny mianownik dla wszystkich okien ułatwia czytanie krzywej. Wszystkie kolumny liczysz na tych samych ludziach.',
      },
      insight: {
        id: 'p16.3.3.insight',
        kind: 'choice',
        prompt: 'iOS: 78,8% → 78,8% → 67,3%. Android: 71,2% → 64,4% → 59,8%. Przeglądarka (18 osób): 66,7% → 44,4% → 27,8%. Co powiesz szefowej produktu?',
        options: [
          { text: 'Aplikacje na telefon trzymają ok. 60–67% ludzi po miesiącu, iOS najlepiej. Przeglądarka traci najszybciej, ale to 18 osób i nie ma tam gry, więc wniosek jest wstępny.', correct: true, why: 'Porównujesz kształt krzywych, podajesz liczność i znaną przyczynę różnicy.' },
          { text: 'Wersję przez przeglądarkę trzeba wyłączyć, bo traci 72% ludzi.', why: 'Mała grupa i inna oferta funkcji. Decyzja byłaby za mocna.' },
          { text: 'Krzywa iOS jest płaska, więc nikt nie odchodzi.', why: 'Między 2. a 4. tygodniem spada o 11,5 punktu.' },
        ],
        explanation: 'Krzywa retencji, która się wypłaszcza, to dobry znak: jest grupa, która zostaje na stałe. Krzywa, która ciągle spada, oznacza, że aplikacja nie zatrzymuje nikogo.',
      },
    },
  ],
};
