import type { RichText } from './types';

/**
 * Etykieta „Częste na rozmowach”: pytania i zadania ze ścieżek 1–17, które odpowiadają typowym zadaniom
 * z rozmów rekrutacyjnych na analityka danych (i wracają w finale, ścieżka 18).
 * Klucz: id pytania quizu albo zadania. Wartość: jedno zdanie, w jakiej postaci temat pada na rozmowie.
 */
export const INTERVIEW_NOTES: Record<string, RichText> = {
  // ------------------------------------------------------------ podstawy
  'q1.2.5': 'Zakres dat na kolumnie z godziną: rekruterzy sprawdzają, czy piszesz `< następny dzień`, a nie `<= dzień`.',
  'q1.3.1': 'Pytanie rozgrzewkowe o NULL: „ile zwróci NULL = NULL i dlaczego?”.',
  'q1.4.2': 'Kolejność wykonywania klauzul to jedno z najczęstszych pytań teoretycznych.',
  'q1.4.3': '„Dlaczego alias z SELECT nie działa w WHERE?” — pytanie o kolejność wykonywania w przebraniu.',
  'q2.2.3': 'Dzielenie przez zero w odsetku: `NULLIF` w mianowniku pada przy każdym zadaniu z „rate”.',
  'q2.4.7': '„Dane za ostatni kwartał” — rekruter czeka, aż dopytasz, czy chodzi o kwartał kalendarzowy, czy ostatnie 3 miesiące.',
  'q2.4.9': 'Strefy czasowe przy DAU w firmach działających w wielu krajach.',
  'q2.5.1': 'Dzielenie całkowite: odsetek wychodzi 0. Klasyczna pułapka w zadaniach z „rate” i „share”.',
  'q3.1.1': '`COUNT(*)` vs `COUNT(kolumna)` vs `COUNT(DISTINCT kolumna)` — pytanie z prawie każdej listy.',
  'q3.3.1': 'Kolejność wykonywania: dlaczego warunek na agregat idzie do HAVING.',
  'q3.3.6': 'Znajdź duplikaty: `GROUP BY … HAVING COUNT(*) > 1` to zadanie otwierające wiele testów.',
  'q3.4.6': 'Agregacja warunkowa: kilka liczników w jednym przejściu zamiast kilku zapytań.',
  'p3.4.4': 'Tabela przestawna w SQL (`FILTER` albo `SUM(CASE …)`) — jedno z najczęstszych zadań praktycznych.',
  // ------------------------------------------------------------ złączenia
  'q4.2.2': 'Warunek na prawą tabelę w WHERE zamienia LEFT JOIN w INNER JOIN — ulubiona pułapka rekruterów.',
  'q4.2.8': 'Warunek w ON czy w WHERE przy LEFT JOIN: pytanie, które odróżnia juniora od mida.',
  'q4.3.3': 'Self join na parach: `a.id < b.id`, żeby każda para była raz.',
  'q4.4.2': 'NOT IN z NULL w podzapytaniu zwraca pusty wynik — pytanie z niemal każdej rozmowy.',
  'q4.4.5': 'Wiersze bez pary (produkty bez sprzedaży, klienci bez zamówień): LEFT JOIN … IS NULL, NOT EXISTS i NOT IN — trzeba znać różnice.',
  'q4.5.1': 'Mnożenie wierszy po złączeniu jeden-do-wielu zawyża sumy. Pada przy każdym zadaniu z dwiema tabelami faktów.',
  'q4.5.4': '„Dlaczego nie SUM(DISTINCT)?” — dopytanie po pułapce mnożenia wierszy.',
  'p4.3.4': 'Siatka bez dziur (wszystkie pary wymiarów, także z zerem) — częsta w zadaniach na raport dzienny.',
  // ------------------------------------------------------------ podzapytania i okna
  'p5.2.2': 'Najdroższy produkt w każdej kategorii: podzapytanie skorelowane albo okno — rekruter pyta o oba sposoby.',
  'q5.3.3': 'CTE czy podzapytanie: pytanie teoretyczne o czytelność i wydajność.',
  'p5.4.2': 'Kalendarz z dniami bez sprzedaży: `generate_series` albo rekurencja i LEFT JOIN.',
  'q6.2.1': 'ROW_NUMBER, RANK i DENSE_RANK przy remisach — pytanie z każdej listy.',
  'q6.2.4': 'Druga najwyższa wartość (słynne „second highest salary”) — DENSE_RANK = 2.',
  'p6.2.2': 'Top N w każdej grupie — najczęstsze zadanie praktyczne z funkcji okna.',
  'p6.2.3': 'Deduplikacja: jeden, najnowszy wiersz na klucz przez `ROW_NUMBER() … = 1`.',
  'p6.3.1': 'Zmiana miesiąc do miesiąca przez LAG — standard w zadaniach o wzroście.',
  'q6.3.4': 'LAG przy brakującym miesiącu porównuje z niewłaściwym okresem — dopytanie po zadaniu m/m.',
  'p6.3.4': 'Najdłuższa przerwa między zakupami: LAG po kliencie i MAX różnicy.',
  'q6.4.2': 'Średnia krocząca 7 dni: ramka `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`.',
  'p6.4.4': 'Suma narastająca w każdej grupie — „running total” z PARTITION BY.',
  'q6.5.1': 'LAST_VALUE bez ramki zwraca bieżący wiersz — podchwytliwe pytanie o domyślną ramkę.',
  'q7.1.1': 'UNION vs UNION ALL: różnica w wyniku i w wydajności.',
  // ------------------------------------------------------------ jakość danych i wydajność
  'p8.2.4': 'Usuwanie duplikatów z zachowaniem pierwszego wiersza — ROW_NUMBER po kluczu.',
  'q8.3.5': 'Porównanie z NULL przez `<>` gubi wiersze — rekruterzy pytają przy zadaniach o różnice.',
  'q9.3.5': 'Upsert w BigQuery: MERGE. Pada na rozmowach w zespołach, które budują tabele raportowe.',
  'q10.2.2': 'Funkcja na kolumnie z indeksem blokuje jego użycie — pytanie o optymalizację zapytań.',
  'q10.4.2': '`LIMIT` nie zmniejsza kosztu w BigQuery — pytanie z rozmów w firmach na Google Cloud.',
  'q10.4.8': 'UNNEST tablicy parametrów zdarzenia (GA4) — codzienność analityka produktu w BigQuery.',
  // ------------------------------------------------------------ analizy biznesowe
  'p11.1.2': 'Rok do roku: złączenie po miesiącu sprzed roku zamiast `LAG(…, 12)`.',
  'p11.1.3': 'Narastająco od początku roku (YTD) — okno z PARTITION BY rok.',
  'q11.1.3': 'Punkty procentowe a procenty — rekruter sprawdza precyzję języka.',
  'p12.1.3': 'Tabela retencji kohort — jedno z najczęstszych dużych zadań na rozmowach o analityce produktu.',
  'p12.4.2': 'Konwersja lejka krok po kroku: z poprzedniego kroku i od początku.',
  'q12.4.4': 'Mediana a średnia przy długim ogonie — pytanie o wybór miary.',
  'q13.2.2': 'Lift w analizie koszyka (co kupuje się razem) — częste w handlu i e-commerce.',
  'p13.1.2': 'Udział skumulowany (Pareto) — suma narastająca podzielona przez całość.',
  // ------------------------------------------------------------ aplikacja i eksperymenty
  'p16.1.3': 'DAU, MAU i lepkość — podstawowe metryki na rozmowach o analityce produktu.',
  'p16.2.3': 'Serie dni z rzędu (wyspy i luki) — ulubione zadanie „trudne” na screenach technicznych.',
  'p16.2.2': 'Dzielenie zdarzeń na sesje po 30 minutach przerwy.',
  'p16.3.3': 'Retencja od instalacji z oknem obserwacji.',
  'p16.4.2': 'Lejek na zdarzeniach z zagnieżdżonymi krokami.',
  'q16.4.1': 'Mnożenie wierszy przy złączeniu zdarzeń — wersja z aplikacji.',
  'p16.5.2': 'CTR wyszukiwarki z poprawnym mianownikiem.',
  'q17.1.2': 'Kontrola proporcji grup testu (SRM) na jednostce losowania.',
  'p17.2.3': 'Tabela wyniku testu A/B z metryką główną i strażniczymi — pytanie typu „przeczytaj wynik eksperymentu”.',
  'p17.3.3': 'Test dla dwóch proporcji w SQL — pada na rozmowach w zespołach eksperymentów.',
  'q17.4.1': '„Użytkownicy funkcji X robią więcej Y — czy X działa?” — klasyczne pytanie o przyczynowość.',
};
