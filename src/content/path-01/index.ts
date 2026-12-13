import type { Path } from '../types';
import { lesson11 } from './lesson-1-1';
import { lesson12 } from './lesson-1-2';
import { lesson13 } from './lesson-1-3';
import { lesson14 } from './lesson-1-4';

export const path01: Path = {
  id: 1,
  title: 'SELECT i filtrowanie',
  subtitle: 'SELECT, WHERE, NULL, ORDER BY, LIMIT, DISTINCT, aliasy',
  sprite: 'apple',
  badge: { name: 'Kasjer Selekcji', description: 'Ukończona ścieżka 1: SELECT i filtrowanie.' },
  lessons: [lesson11, lesson12, lesson13, lesson14],
  plannedLessons: [],
  boss: {
    id: 'boss-1',
    boss: true,
    title: 'Gazetka nabiałowa',
    difficulty: 3,
    story:
      'Smok Przecen zablokował drukarnię gazetek! Marketing ma tylko godzinę, by przygotować stronę „Nabiał w super cenie”. Szefowa działu podyktowała Ci reguły — nie pomyl się, bo gazetka idzie do 8 sklepów.',
    task:
      'Zwróć **sku**, **name**, **brand**, **list_price** oraz cenę gazetkową `promo_price` = cena katalogowa obniżona o 15% i zaokrąglona do 2 miejsc. Reguły:\n\n' +
      '• tylko produkty **aktywne** (`is_active`),\n' +
      '• z kategorii nabiałowych (`category_id`): 11, 13, 14, 121, 122,\n' +
      '• cena katalogowa **od 3 do 10 zł włącznie**,\n' +
      '• tylko produkty z **marką**, ale **bez** marki własnej `Marka Truskaweczka`,\n' +
      '• wprowadzone do oferty **przed 2025 rokiem** (`created_at`) — sprawdzone przez klientów.\n\n' +
      'Posortuj od najdroższego, przy remisie po nazwie, potem po sku. Na stronę mieści się **12** produktów.',
    hints: [
      'Zacznij od `FROM products` i dopisuj warunki po kolei — po każdym uruchom zapytanie.',
      "Przydadzą się: `IN (…)`, `BETWEEN 3 AND 10`, `brand <> 'Marka Truskaweczka'` (zastanów się, czy NULL-e odpadną same) oraz `created_at < '2025-01-01'`.",
      '`ROUND(list_price * 0.85, 2) AS promo_price`, a na końcu `ORDER BY list_price DESC, name, sku LIMIT 12`.',
    ],
    solution:
      "SELECT sku, name, brand, list_price,\n       ROUND(list_price * 0.85, 2) AS promo_price\nFROM products\nWHERE is_active\n  AND category_id IN (11, 13, 14, 121, 122)\n  AND list_price BETWEEN 3 AND 10\n  AND brand <> 'Marka Truskaweczka'\n  AND created_at < '2025-01-01'\nORDER BY list_price DESC, name, sku\nLIMIT 12;",
    ordered: true,
    solutionNote:
      "Warunek `brand <> 'Marka Truskaweczka'` sam odrzuca produkty bez marki (NULL), więc `brand IS NOT NULL` jest tu zbędne — ale dopisanie go nie szkodzi i dokumentuje intencję.",
    wrongSolutions: [
      "SELECT sku, name, brand, list_price, ROUND(list_price * 0.85, 2) FROM products WHERE category_id IN (11, 13, 14, 121, 122) AND list_price BETWEEN 3 AND 10 AND brand <> 'Marka Truskaweczka' AND created_at < '2025-01-01' ORDER BY list_price DESC, name, sku LIMIT 12;",
      "SELECT sku, name, brand, list_price, ROUND(list_price * 0.85, 2) FROM products WHERE is_active AND category_id IN (11, 13, 14, 121, 122) AND list_price BETWEEN 3 AND 10 AND created_at < '2025-01-01' ORDER BY list_price DESC, name, sku LIMIT 12;",
      "SELECT sku, name, brand, list_price, ROUND(list_price * 0.85, 2) FROM products WHERE is_active AND category_id IN (11, 13, 14, 121, 122) AND list_price BETWEEN 3 AND 10 AND brand <> 'Marka Truskaweczka' ORDER BY list_price DESC, name, sku LIMIT 12;",
      "SELECT sku, name, brand, list_price, ROUND(list_price * 0.85, 2) FROM products WHERE is_active AND category_id IN (11, 13, 14, 121, 122) AND list_price BETWEEN 3 AND 10 AND brand <> 'Marka Truskaweczka' AND created_at < '2025-01-01' ORDER BY list_price, name, sku LIMIT 12;",
      "SELECT sku, name, brand, list_price, ROUND(list_price * 0.85, 2) FROM products WHERE is_active AND category_id IN (11, 13, 14, 12) AND list_price BETWEEN 3 AND 10 AND brand <> 'Marka Truskaweczka' AND created_at < '2025-01-01' ORDER BY list_price DESC, name, sku LIMIT 12;",
    ],
  },
};
