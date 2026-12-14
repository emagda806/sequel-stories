import type { Path } from '../types';
import { lesson121 } from './lesson-12-1';
import { lesson122, RFM_CTE } from './lesson-12-2';
import { lesson123 } from './lesson-12-3';
import { lesson124 } from './lesson-12-4';

const BOSS_SOLUTION = `WITH ${RFM_CTE}
SELECT c.customer_id,
       c.first_name,
       c.email,
       rfm.recency_days,
       rfm.frequency,
       rfm.monetary
FROM rfm
JOIN customers AS c ON c.customer_id = rfm.customer_id
WHERE rfm.recency_days BETWEEN 31 AND 90
  AND rfm.frequency >= 4
  AND rfm.monetary >= 200
  AND c.email IS NOT NULL
ORDER BY rfm.monetary DESC, c.customer_id
LIMIT 20;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path12: Path = {
  id: 12,
  floor: 2,
  title: 'Klienci',
  subtitle: 'Kohorty i retencja, RFM, aktywni i utraceni, lejek, wartość klienta',
  sprite: 'person',
  badge: { name: 'Znawczyni Klientów', description: 'Ukończona ścieżka 12: Klienci.' },
  lessons: [lesson121, lesson122, lesson123, lesson124],
  plannedLessons: [],
  boss: {
    id: 'boss-12',
    boss: true,
    title: 'Kampania odzyskiwania',
    difficulty: 3,
    story:
      'Marketing ma budżet na 20 kuponów „Tęsknimy za Tobą”. Szefowa CRM chce je wysłać mailem klientom, którzy byli wartościowi, a ostatnio przestali przychodzić — zanim całkiem odejdą. Lista ma być gotowa dziś (2026-06-30).',
    task:
      'Na podstawie miar RFM z ostatnich 12 miesięcy (od 2025-07-01, data raportu 2026-06-30) wybierz klientów, którzy:\n\n' +
      '- są **uśpieni**: od ostatniego zakupu minęło od 31 do 90 dni,\n' +
      '- kupili w tym okresie co najmniej 4 razy,\n' +
      '- wydali w tym okresie co najmniej 200 zł,\n' +
      '- mają adres e-mail.\n\n' +
      'Zwróć 20 klientów o największym `monetary` (przy remisie mniejsze `customer_id`) z kolumnami `customer_id`, `first_name`, `email`, `recency_days`, `frequency`, `monetary`, w tej kolejności.',
    hints: [
      'Zacznij od CTE z miarami RFM z lekcji 12.2 — klient to `loyalty_cards.customer_id`.',
      'Złącz z `customers`, żeby mieć imię i e-mail. Warunki R, F, M i e-maila w WHERE.',
      '`ORDER BY monetary DESC, customer_id LIMIT 20`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    wrongSolutions: [
      wrong("DATE '2026-06-30' - MAX", 'CURRENT_DATE - MAX'),
      wrong("  WHERE r.issued_at >= '2025-07-01'\n", ''),
      wrong('BETWEEN 31 AND 90', 'BETWEEN 0 AND 90'),
      wrong('  AND c.email IS NOT NULL\n', ''),
      wrong('ORDER BY rfm.monetary DESC, c.customer_id', 'ORDER BY rfm.frequency DESC, c.customer_id'),
      wrong('  SELECT lc.customer_id,', '  SELECT r.card_id AS customer_id,').replace('  GROUP BY lc.customer_id', '  GROUP BY r.card_id'),
    ],
    solutionNote:
      'Kryteria spełnia 59 klientów; budżet wybiera 20 najcenniejszych. To połączenie całej ścieżki: klient przez `customer_id`, miary RFM na ustalony dzień, status „uśpiony” z lekcji 12.3 i priorytet według wartości.',
    insight: {
      id: 'boss-12.insight',
      kind: 'choice',
      prompt: 'Kupony wysłane. Za miesiąc szefowa CRM zapyta: „czy kampania zadziałała?”. Co trzeba zrobić już teraz, żeby za miesiąc umieć odpowiedzieć?',
      options: [
        { text: 'Odłożyć grupę kontrolną: część podobnych klientów nie dostaje kuponu, a za miesiąc porównać powroty obu grup.', correct: true, why: 'Część uśpionych wróciłaby i bez kuponu (lekcja 12.3) — tylko porównanie z kontrolą pokaże efekt kampanii.' },
        { text: 'Nic — za miesiąc policzymy, ilu z 20 klientów wróciło.', why: 'Ponad połowa „uśpionych” wraca sama; bez kontroli przypiszesz kampanii powroty, które i tak by nastąpiły.' },
        { text: 'Policzyć za miesiąc wykorzystane kupony.', why: 'Kupon wykorzysta też ktoś, kto i tak by przyszedł — to koszt, nie dowód efektu.' },
      ],
      explanation: 'Efekt kampanii = różnica między grupą z kuponem a grupą kontrolną. Bez grupy kontrolnej nie da się go zmierzyć — ten sam problem wróci przy promocjach w ścieżce 13.',
    },
  },
};
