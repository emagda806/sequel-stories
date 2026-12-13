/** Polskie wyjaśnienia najczęstszych błędów Postgresa. Komunikat oryginalny zawsze też pokazujemy. */
const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/column "?([\w.]+)"? does not exist/i, (m) => `Kolumna „${m[1]}” nie istnieje. Sprawdź pisownię w panelu schematu. Jeśli używasz aliasu z SELECT w WHERE — to nie zadziała, bo WHERE wykonuje się przed SELECT.`],
  [/relation "?([\w.]+)"? does not exist/i, (m) => `Tabela „${m[1]}” nie istnieje. Nazwy tabel są po angielsku i w liczbie mnogiej (np. products, receipts) — zajrzyj do schematu.`],
  [/syntax error at or near "([^"]*)"/i, (m) => `Błąd składni w okolicy „${m[1]}”. Często to brakujący przecinek między kolumnami, przecinek przed FROM albo zła kolejność klauzul (SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY → LIMIT).`],
  [/syntax error at end of input/i, () => 'Zapytanie urywa się w połowie — brakuje końca wyrażenia, nawiasu albo apostrofu zamykającego tekst.'],
  [/must appear in the GROUP BY clause or be used in an aggregate function/i, () => 'Każda kolumna w SELECT musi być albo w GROUP BY, albo wewnątrz funkcji agregującej (COUNT, SUM, …).'],
  [/aggregate functions are not allowed in WHERE/i, () => 'Funkcji agregujących nie można używać w WHERE — warunki na agregatach piszemy w HAVING.'],
  [/column reference "?(\w+)"? is ambiguous/i, (m) => `Kolumna „${m[1]}” występuje w kilku tabelach — poprzedź ją aliasem tabeli, np. p.${m[1]}.`],
  [/operator does not exist: (.+)/i, (m) => `Nie można porównać tych typów (${m[1]}). Może brakuje apostrofów wokół tekstu albo potrzebne jest rzutowanie (::).`],
  [/invalid input syntax for type (\w+)/i, (m) => `Wartość nie pasuje do typu ${m[1]}. Daty zapisujemy jako '2026-06-30', liczby bez apostrofów.`],
  [/division by zero/i, () => 'Dzielenie przez zero. Użyj NULLIF(mianownik, 0), żeby zamiast błędu dostać NULL.'],
  [/for SELECT DISTINCT, ORDER BY expressions must appear in select list/i, () => 'Przy SELECT DISTINCT możesz sortować tylko po kolumnach, które są w SELECT.'],
  [/cannot execute .* in a read-only transaction/i, () => 'To zadanie działa w trybie tylko do odczytu — modyfikacje danych poćwiczysz w ścieżce 9 (piaskownica).'],
  [/canceling statement due to statement timeout/i, () => 'Zapytanie trwało za długo i zostało przerwane.'],
  [/function (\w+)\(.*\) does not exist/i, (m) => `Funkcja ${m[1]} nie istnieje dla tych typów argumentów. Sprawdź nazwę albo rzutuj argumenty (np. ::numeric).`],
  [/argument of (WHERE|HAVING) must be type boolean/i, (m) => `Warunek w ${m[1]} musi być prawdą/fałszem — np. price > 10, a nie samo price.`],
];

export function explainError(message: string): string | undefined {
  for (const [re, fn] of RULES) {
    const m = message.match(re);
    if (m) return fn(m);
  }
  return undefined;
}
