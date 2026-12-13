/**
 * Generator danych seed dla sklepu „Truskaweczka”.
 * Deterministyczny: stałe ziarno PRNG => zawsze te same dane.
 * Uruchomienie: npm run seed   (zapisuje src/db/seed.sql)
 *
 * „Dzisiaj” w świecie danych: 2026-06-30. Dane: 2025-01-01 – 2026-06-30 (aplikacja mobilna od 2025-09-01).
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// ------------------------------------------------------------------ PRNG
let state = 20260630;
function rand(): number {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const chance = (p: number) => rand() < p;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const round2 = (x: number) => Math.round(x * 100) / 100;
function weighted<T>(items: readonly T[], weights: readonly number[]): T {
  let total = 0;
  for (const w of weights) total += w;
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}
function sample<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  return out;
}

// ------------------------------------------------------------------ daty (numer dnia UTC)
const day = (s: string) => Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);
const fmt = (d: number) => new Date(d * 86400000).toISOString().slice(0, 10);
const weekday = (d: number) => new Date(d * 86400000).getUTCDay(); // 0 = niedziela
const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const START = day('2025-01-01');
const TODAY = day('2026-06-30');

// ------------------------------------------------------------------ zbieranie wierszy
type Val = string | number | boolean | null;
const tables: { name: string; cols: string[]; rows: Val[][] }[] = [];
function table(name: string, cols: string[]) {
  const t = { name, cols, rows: [] as Val[][] };
  tables.push(t);
  return t;
}
const lit = (v: Val): string => {
  if (v === null) return 'NULL';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return String(v);
  return "'" + v.replace(/'/g, "''") + "'";
};

// ================================================================== A. SKLEP
// ---------- kategorie (3 poziomy)
const T_categories = table('categories', ['category_id', 'name', 'parent_category_id']);
const categoryTree: [number, string, number | null][] = [
  [1, 'Nabiał', null], [11, 'Mleko i śmietana', 1], [12, 'Sery', 1], [121, 'Sery żółte', 12],
  [122, 'Twarogi i serki', 12], [13, 'Jogurty i desery', 1], [14, 'Masło i margaryna', 1],
  [2, 'Pieczywo', null], [21, 'Chleb', 2], [22, 'Bułki i rogale', 2],
  [3, 'Owoce i warzywa', null], [31, 'Owoce', 3], [32, 'Warzywa', 3],
  [4, 'Mięso i wędliny', null], [41, 'Mięso świeże', 4], [42, 'Wędliny', 4],
  [5, 'Napoje', null], [51, 'Woda', 5], [52, 'Soki', 5], [53, 'Napoje gazowane', 5],
  [54, 'Kawa i herbata', 5], [541, 'Kawa', 54], [542, 'Herbata', 54],
  [6, 'Słodycze i przekąski', null], [61, 'Czekolady i batony', 6], [62, 'Chipsy i paluszki', 6],
  [7, 'Artykuły suche', null], [71, 'Makarony', 7], [72, 'Kasze i ryże', 7], [73, 'Mąka i cukier', 7],
  [8, 'Mrożonki', null], [81, 'Warzywa i dania mrożone', 8], [82, 'Lody', 8],
  [9, 'Chemia domowa', null], [91, 'Środki czystości', 9], [92, 'Higiena osobista', 9],
];
for (const c of categoryTree) T_categories.rows.push(c);
const rootOf = (catId: number) => Number(String(catId)[0]);

// ---------- produkty
type Base = [name: string, unit: 'szt' | 'kg', min: number, max: number];
const bases: Record<number, Base[]> = {
  11: [['Mleko 3,2% 1 l', 'szt', 3.2, 4.6], ['Mleko 2% 1 l', 'szt', 2.9, 4.2], ['Śmietana 18% 400 g', 'szt', 4.5, 6.5], ['Śmietanka 30% 200 ml', 'szt', 4.2, 6.9], ['Kefir 400 g', 'szt', 2.9, 4.5], ['Maślanka naturalna 1 l', 'szt', 3.9, 5.5]],
  121: [['Ser gouda plastry 150 g', 'szt', 5.5, 8.9], ['Ser edamski', 'kg', 29, 39], ['Ser mozzarella 125 g', 'szt', 3.9, 5.9], ['Ser cheddar 200 g', 'szt', 8.9, 12.9], ['Ser królewski plastry 150 g', 'szt', 6.5, 8.9]],
  122: [['Twaróg półtłusty 250 g', 'szt', 4.5, 6.5], ['Serek wiejski 200 g', 'szt', 2.9, 4.2], ['Serek homogenizowany waniliowy 150 g', 'szt', 2.2, 3.5], ['Twaróg sernikowy 1 kg', 'szt', 16.9, 22.9]],
  13: [['Jogurt naturalny 400 g', 'szt', 3.2, 4.9], ['Jogurt grecki 400 g', 'szt', 4.9, 7.5], ['Jogurt truskawkowy 150 g', 'szt', 1.9, 2.9], ['Budyń czekoladowy 175 g', 'szt', 2.5, 3.6], ['Deser waniliowy 4x125 g', 'szt', 6.9, 9.9]],
  14: [['Masło extra 82% 200 g', 'szt', 6.9, 9.9], ['Margaryna 500 g', 'szt', 4.9, 7.9], ['Masło klarowane 250 g', 'szt', 11.9, 16.9]],
  21: [['Chleb pszenny 500 g', 'szt', 3.9, 5.5], ['Chleb żytni razowy 600 g', 'szt', 5.9, 8.5], ['Chleb orkiszowy 450 g', 'szt', 7.5, 10.9], ['Chleb tostowy 500 g', 'szt', 4.5, 6.9]],
  22: [['Bułka kajzerka', 'szt', 0.5, 0.9], ['Bułka grahamka', 'szt', 0.8, 1.3], ['Rogal maślany', 'szt', 1.5, 2.5], ['Bagietka francuska', 'szt', 2.9, 4.5]],
  31: [['Jabłka', 'kg', 3.5, 5.9], ['Banany', 'kg', 4.9, 6.9], ['Gruszki', 'kg', 6.9, 9.9], ['Pomarańcze', 'kg', 5.9, 8.9], ['Truskawki 500 g', 'szt', 7.9, 14.9], ['Cytryny', 'kg', 7.9, 10.9]],
  32: [['Ziemniaki', 'kg', 1.9, 3.5], ['Marchew', 'kg', 2.5, 3.9], ['Pomidory', 'kg', 6.9, 12.9], ['Ogórki', 'kg', 4.9, 9.9], ['Cebula', 'kg', 2.5, 3.9], ['Papryka czerwona', 'kg', 9.9, 16.9]],
  41: [['Filet z kurczaka', 'kg', 21.9, 27.9], ['Schab wieprzowy', 'kg', 19.9, 25.9], ['Mięso mielone 500 g', 'szt', 9.9, 13.9], ['Udka z kurczaka', 'kg', 9.9, 13.9], ['Karkówka', 'kg', 18.9, 24.9]],
  42: [['Szynka konserwowa 100 g', 'szt', 3.9, 5.9], ['Kiełbasa śląska', 'kg', 21.9, 29.9], ['Polędwica sopocka 100 g', 'szt', 5.9, 7.9], ['Kabanosy 100 g', 'szt', 5.5, 7.9], ['Boczek wędzony', 'kg', 24.9, 32.9]],
  51: [['Woda niegazowana 1,5 l', 'szt', 1.5, 2.9], ['Woda gazowana 1,5 l', 'szt', 1.5, 2.9], ['Woda niegazowana 0,5 l', 'szt', 1.2, 2.2]],
  52: [['Sok pomarańczowy 1 l', 'szt', 4.9, 7.9], ['Sok jabłkowy 1 l', 'szt', 3.9, 6.5], ['Nektar multiwitamina 1 l', 'szt', 3.5, 5.5], ['Sok pomidorowy 1 l', 'szt', 4.5, 6.9]],
  53: [['Napój cola 2 l', 'szt', 5.9, 8.9], ['Napój pomarańczowy 1,5 l', 'szt', 4.5, 6.9], ['Napój energetyczny 250 ml', 'szt', 2.9, 5.9], ['Lemoniada cytrynowa 0,5 l', 'szt', 3.5, 5.5]],
  541: [['Kawa mielona 250 g', 'szt', 14.9, 24.9], ['Kawa ziarnista 1 kg', 'szt', 54.9, 89.9], ['Kawa rozpuszczalna 200 g', 'szt', 19.9, 34.9], ['Kawa w kapsułkach 10 szt.', 'szt', 12.9, 19.9]],
  542: [['Herbata czarna 100 torebek', 'szt', 9.9, 16.9], ['Herbata zielona 20 torebek', 'szt', 5.9, 9.9], ['Herbata owocowa 20 torebek', 'szt', 4.9, 7.9], ['Herbata miętowa 20 torebek', 'szt', 3.9, 6.5]],
  61: [['Czekolada mleczna 100 g', 'szt', 3.9, 6.5], ['Czekolada gorzka 70% 100 g', 'szt', 4.9, 7.9], ['Baton orzechowy 50 g', 'szt', 1.9, 3.5], ['Wafelki kakaowe 200 g', 'szt', 3.9, 6.9], ['Cukierki krówki 250 g', 'szt', 6.9, 9.9]],
  62: [['Chipsy solone 150 g', 'szt', 4.9, 7.9], ['Chipsy paprykowe 150 g', 'szt', 4.9, 7.9], ['Paluszki solone 300 g', 'szt', 3.5, 5.5], ['Orzeszki ziemne solone 200 g', 'szt', 5.9, 8.9], ['Popcorn 90 g', 'szt', 2.5, 4.5]],
  71: [['Makaron spaghetti 500 g', 'szt', 3.5, 6.9], ['Makaron penne 500 g', 'szt', 3.5, 6.9], ['Makaron świderki 500 g', 'szt', 3.5, 6.9], ['Makaron jajeczny 250 g', 'szt', 3.9, 5.9]],
  72: [['Kasza gryczana 400 g', 'szt', 3.9, 6.5], ['Kasza jaglana 400 g', 'szt', 4.5, 6.9], ['Ryż basmati 1 kg', 'szt', 8.9, 14.9], ['Ryż długoziarnisty 4x100 g', 'szt', 3.5, 5.5], ['Kasza manna 500 g', 'szt', 2.9, 4.5]],
  73: [['Mąka pszenna typ 450 1 kg', 'szt', 2.9, 4.5], ['Mąka żytnia 1 kg', 'szt', 3.9, 5.9], ['Cukier biały 1 kg', 'szt', 3.9, 5.5], ['Cukier trzcinowy 500 g', 'szt', 5.9, 8.9]],
  81: [['Mieszanka warzywna 450 g', 'szt', 4.9, 7.9], ['Brokuły mrożone 450 g', 'szt', 4.9, 7.5], ['Frytki 750 g', 'szt', 6.9, 9.9], ['Pierogi ruskie 450 g', 'szt', 7.9, 11.9]],
  82: [['Lody waniliowe 1 l', 'szt', 9.9, 15.9], ['Lody czekoladowe 1 l', 'szt', 9.9, 15.9], ['Lody na patyku 90 ml', 'szt', 2.9, 4.9], ['Sorbet malinowy 500 ml', 'szt', 11.9, 16.9]],
  91: [['Płyn do naczyń 1 l', 'szt', 5.9, 9.9], ['Proszek do prania 3 kg', 'szt', 24.9, 39.9], ['Płyn do podłóg 1 l', 'szt', 7.9, 12.9], ['Tabletki do zmywarki 40 szt.', 'szt', 29.9, 49.9]],
  92: [['Pasta do zębów 75 ml', 'szt', 5.9, 11.9], ['Mydło w płynie 500 ml', 'szt', 5.9, 9.9], ['Szampon 400 ml', 'szt', 9.9, 17.9], ['Papier toaletowy 8 rolek', 'szt', 9.9, 16.9]],
};
const brandsByRoot: Record<number, string[]> = {
  1: ['Tęczowa Krówka', 'Mleczna Chmurka', 'Kraina Śmietanki', 'Marka Truskaweczka'],
  2: ['Piernikowe Marzenie', 'Słoneczny Kłosek', 'Marka Truskaweczka'],
  3: ['Zaczarowany Sad', 'Tęczowa Grządka', 'Marka Truskaweczka'],
  4: ['Smocza Wędzarnia', 'Czarodziejski Ruszt', 'Marka Truskaweczka'],
  5: ['Kryształowy Strumyk', 'Owocowa Wróżka', 'Magiczny Bąbelek', 'Gwiezdna Filiżanka', 'Marka Truskaweczka'],
  6: ['Słodki Miodek', 'Chrupiący Jednorożec', 'Marka Truskaweczka'],
  7: ['Spiżarnia Krasnoludków', 'Słoneczny Kłosek', 'Marka Truskaweczka'],
  8: ['Śnieżna Wróżka', 'Spiżarnia Krasnoludków', 'Marka Truskaweczka'],
  9: ['Lśniąca Iskierka', 'Puchata Tęcza', 'Marka Truskaweczka'],
};
const looseLeaves = new Set([31, 32]); // owoce i warzywa na wagę: część bez marki

type Product = {
  id: number; sku: string; name: string; cat: number | null; brand: string | null; unit: string;
  price: number; vat: number; active: boolean; created: number; weight: number; stopSelling: number;
};
const products: Product[] = [];
const priceRound = (x: number) => Math.max(0.49, Math.floor(x) + pick([0.49, 0.79, 0.99, 0.29, 0.59]));
for (const [leafStr, list] of Object.entries(bases)) {
  const leaf = Number(leafStr);
  const root = rootOf(leaf);
  const vat = root === 9 ? 0.23 : root === 5 || root === 6 ? 0.08 : 0.05;
  for (const [baseName, unit, min, max] of list) {
    const brandList: (string | null)[] =
      looseLeaves.has(leaf) && unit === 'kg' ? (chance(0.5) ? [null] : [null, pick(brandsByRoot[root])]) : sample(brandsByRoot[root], int(2, 3));
    for (const brand of brandList) {
      const price = priceRound(min + rand() * (max - min));
      const created = chance(0.85) ? day('2023-01-01') + int(0, 700) : START + int(10, 500);
      const active = chance(0.93);
      products.push({
        id: products.length + 1, sku: '', name: brand ? `${baseName} ${brand}` : baseName, cat: leaf, brand,
        unit, price: unit === 'kg' ? round2(price) : price, vat, active, created,
        weight: (brand === 'Marka Truskaweczka' ? 1.6 : 1) * Math.pow(rand(), 2) * 10 + 0.3,
        stopSelling: active ? TODAY + 1 : START + int(60, 450),
      });
    }
  }
}
// sku z „dziurami” w numeracji, jak w prawdziwym systemie
products.forEach((p, i) => (p.sku = 'SKU-' + pad(10000 + i * 7 + int(0, 5), 5)));
// brudne: produkty bez kategorii
for (const p of sample(products, 5)) p.cat = null;
// brudne: nieaktywne, ale nadal sprzedawane (zapomniano wycofać z kas)
for (const p of sample(products.filter((p) => !p.active), 3)) p.stopSelling = TODAY + 1;
// brudne: duplikaty nazw — ten sam produkt pod nowym SKU (stary nieaktywny) + pomyłka przy wprowadzaniu
for (const src of sample(products.filter((p) => p.brand && p.active), 3)) {
  products.push({ ...src, id: products.length + 1, sku: 'SKU-' + pad(20000 + products.length, 5), created: day('2026-02-01') + int(0, 60), price: round2(src.price + 0.5), weight: src.weight * 0.6, stopSelling: TODAY + 1 });
  src.active = false;
  src.stopSelling = day('2026-03-31');
}
const twin = pick(products.filter((p) => p.brand && p.active && p.created < START));
products.push({ ...twin, id: products.length + 1, sku: 'SKU-' + pad(20000 + products.length, 5), cat: twin.cat, weight: 0.4 });

const T_products = table('products', ['product_id', 'sku', 'name', 'category_id', 'brand', 'unit', 'list_price', 'vat_rate', 'is_active', 'created_at']);
for (const p of products) T_products.rows.push([p.id, p.sku, p.name, p.cat, p.brand, p.unit, p.price, p.vat, p.active, fmt(p.created)]);

// ---------- sklepy
type Store = { id: number; name: string; city: string; region: string; opened: number; area: number; traffic: number };
const stores: Store[] = [
  { id: 1, name: 'Truskaweczka Lublin Centrum', city: 'Lublin', region: 'lubelskie', opened: day('2019-03-01'), area: 850, traffic: 1.3 },
  { id: 2, name: 'Truskaweczka Lublin Czechów', city: 'Lublin', region: 'lubelskie', opened: day('2021-06-15'), area: 620, traffic: 0.9 },
  { id: 3, name: 'Truskaweczka Warszawa Mokotów', city: 'Warszawa', region: 'mazowieckie', opened: day('2018-09-01'), area: 1200, traffic: 1.6 },
  { id: 4, name: 'Truskaweczka Warszawa Praga', city: 'Warszawa', region: 'mazowieckie', opened: day('2022-04-01'), area: 700, traffic: 1.1 },
  { id: 5, name: 'Truskaweczka Kraków Kazimierz', city: 'Kraków', region: 'małopolskie', opened: day('2020-05-10'), area: 540, traffic: 1.0 },
  { id: 6, name: 'Truskaweczka Gdańsk Wrzeszcz', city: 'Gdańsk', region: 'pomorskie', opened: day('2023-02-01'), area: 900, traffic: 1.0 },
  { id: 7, name: 'Truskaweczka Poznań Jeżyce', city: 'Poznań', region: 'wielkopolskie', opened: day('2021-10-01'), area: 760, traffic: 0.9 },
  { id: 8, name: 'Truskaweczka Rzeszów Galeria', city: 'Rzeszów', region: 'podkarpackie', opened: day('2025-09-01'), area: 480, traffic: 0.7 },
];
const T_stores = table('stores', ['store_id', 'name', 'city', 'region', 'opened_at', 'area_m2']);
for (const s of stores) T_stores.rows.push([s.id, s.name, s.city, s.region, fmt(s.opened), s.area]);
const renovation = (storeId: number, d: number) => storeId === 5 && d >= day('2026-02-01') && d <= day('2026-02-28');

// ---------- promocje
type Promo = { id: number; product: Product; pct: number; from: number; to: number };
const promos: Promo[] = [];
const promoNames = ['Tydzień nabiału', 'Super cena', 'Hit tygodnia', 'Weekendowa okazja', 'Druga sztuka taniej', 'Letnia promocja', 'Zimowe okazje', 'Promocja z gazetki'];
for (let i = 0; i < 45; i++) {
  const p = pick(products.filter((x) => x.active));
  const from = START + int(0, 530);
  promos.push({ id: i + 1, product: p, pct: pick([10, 15, 20, 25, 30]), from, to: Math.min(from + int(6, 20), TODAY) });
}
promos.sort((a, b) => a.from - b.from).forEach((p, i) => (p.id = i + 1));
const T_promotions = table('promotions', ['promotion_id', 'name', 'product_id', 'discount_pct', 'starts_on', 'ends_on']);
for (const p of promos) T_promotions.rows.push([p.id, pick(promoNames), p.product.id, p.pct, fmt(p.from), fmt(p.to)]);

// ================================================================== C. KLIENCI I KARTY
const maleFirst = ['Jan', 'Piotr', 'Krzysztof', 'Tomasz', 'Paweł', 'Michał', 'Marcin', 'Adam', 'Łukasz', 'Jakub', 'Mateusz', 'Kamil', 'Bartosz', 'Grzegorz', 'Wojciech', 'Andrzej', 'Szymon', 'Filip', 'Dawid', 'Rafał'];
const femaleFirst = ['Anna', 'Maria', 'Katarzyna', 'Małgorzata', 'Agnieszka', 'Barbara', 'Ewa', 'Magdalena', 'Joanna', 'Aleksandra', 'Zofia', 'Monika', 'Natalia', 'Karolina', 'Julia', 'Dorota', 'Paulina', 'Weronika', 'Beata', 'Iwona'];
const skiStems = ['Kowalsk', 'Wiśniewsk', 'Lewandowsk', 'Kamińsk', 'Zielińsk', 'Szymańsk', 'Woźniak', 'Dąbrowsk', 'Kozłowsk', 'Jankowsk', 'Wojciechowsk', 'Kwiatkowsk', 'Piotrowsk', 'Grabowsk', 'Pawłowsk', 'Michalsk', 'Nowick', 'Adamsk', 'Dudek', 'Sikorsk'];
const plainSurnames = ['Nowak', 'Wójcik', 'Kaczmarek', 'Mazur', 'Krawczyk', 'Zając', 'Król', 'Wróbel', 'Duda', 'Sowa', 'Baran', 'Pietrzak', 'Wieczorek', 'Jabłoński'];
function surname(female: boolean): string {
  if (chance(0.55)) {
    const stem = pick(skiStems);
    if (stem === 'Woźniak' || stem === 'Dudek') return stem;
    return stem + (female ? 'a' : 'i');
  }
  const s = pick(plainSurnames);
  if (s === 'Jabłoński') return female ? 'Jabłońska' : s;
  return s;
}
const ascii = (s: string) => s.toLowerCase().replace(/ą/g, 'a').replace(/ć/g, 'c').replace(/ę/g, 'e').replace(/ł/g, 'l').replace(/ń/g, 'n').replace(/ó/g, 'o').replace(/ś/g, 's').replace(/[źż]/g, 'z');
const domains = ['example.com', 'poczta.example', 'mail.example', 'przyklad.pl'];
const custCities = ['Lublin', 'Lublin', 'Lublin', 'Warszawa', 'Warszawa', 'Warszawa', 'Kraków', 'Kraków', 'Gdańsk', 'Gdańsk', 'Poznań', 'Poznań', 'Rzeszów', 'Świdnik', 'Sopot', 'Piaseczno'];
const phone = () => {
  const n = `${pick(['5', '6', '7', '8'])}${int(0, 9)}${int(0, 9)}${pad(int(0, 999999), 6)}`;
  return chance(0.6) ? `+48 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n;
};

type Customer = { id: number; first: string; last: string; email: string | null; phone: string | null; city: string | null; birth: number | null; registered: number; activity: number };
const customers: Customer[] = [];
for (let i = 1; i <= 600; i++) {
  const female = chance(0.55);
  const first = pick(female ? femaleFirst : maleFirst);
  const last = surname(female);
  customers.push({
    id: i, first, last,
    email: chance(0.9) ? `${ascii(first)}.${ascii(last)}${chance(0.4) ? int(1, 99) : ''}@${pick(domains)}` : null,
    phone: chance(0.8) ? phone() : null,
    city: chance(0.93) ? pick(custCities) : null,
    birth: chance(0.92) ? day('1950-01-01') + int(0, 20800) : null,
    registered: day('2023-01-01') + int(0, 1270),
    activity: Math.pow(rand(), 1.8),
  });
}
// brudne: duplikaty klientów (ponowna rejestracja, ten sam e-mail inaczej zapisany)
for (const src of sample(customers.filter((c) => c.email && c.registered < day('2026-01-01')), 16)) {
  const email = src.email as string;
  const variant = pick([email.toUpperCase(), ' ' + email, email + ' ', email[0].toUpperCase() + email.slice(1)]);
  customers.push({ ...src, id: customers.length + 1, email: variant, phone: chance(0.5) ? src.phone : phone(), registered: src.registered + int(30, 200), activity: src.activity * 0.5 });
}
const T_customers = table('customers', ['customer_id', 'first_name', 'last_name', 'email', 'phone', 'city', 'birth_date', 'registered_at']);
for (const c of customers) T_customers.rows.push([c.id, c.first, c.last, c.email, c.phone, c.city, c.birth === null ? null : fmt(c.birth), fmt(Math.min(c.registered, TODAY))]);

const tiers = [
  { id: 1, name: 'Brąz', min: 0, mult: 1.0 },
  { id: 2, name: 'Srebro', min: 600, mult: 1.25 },
  { id: 3, name: 'Złoto', min: 1500, mult: 1.5 },
];
const T_tiers = table('loyalty_tiers', ['tier_id', 'name', 'min_points', 'points_multiplier']);
for (const t of tiers) T_tiers.rows.push([t.id, t.name, t.min, t.mult]);

type Card = { id: number; customer: Customer; tier: number; number: string; issued: number; status: string; blocked: number | null; weight: number; basePoints: number };
const cards: Card[] = [];
const newCard = (c: Customer, issued: number, weight: number) => {
  const card: Card = { id: cards.length + 1, customer: c, tier: 1, number: '7700' + pad(int(1000000, 9999999), 8), issued, status: 'aktywna', blocked: null, weight, basePoints: 0 };
  cards.push(card);
  return card;
};
for (const c of customers) {
  if (!chance(0.88)) continue; // klienci bez karty
  const weight = chance(0.08) ? 0 : c.activity; // karty bez zakupów
  const card = newCard(c, Math.min(c.registered + int(0, 10), TODAY - 5), weight);
  // wymiana karty (zgubiona) — stara zablokowana
  if (chance(0.04) && card.issued < day('2026-03-01')) {
    const blocked = card.issued + int(30, Math.max(31, TODAY - card.issued - 30));
    card.status = 'zablokowana';
    card.blocked = blocked;
    newCard(c, blocked, weight);
  }
}
// unikalność numerów kart
const seen = new Set<string>();
for (const c of cards) {
  while (seen.has(c.number)) c.number = '7700' + pad(int(1000000, 9999999), 8);
  seen.add(c.number);
}

// ================================================================== SPRZEDAŻ
const holidays = new Set(['2025-01-01', '2025-01-06', '2025-04-20', '2025-04-21', '2025-05-01', '2025-05-03', '2025-06-08', '2025-06-19', '2025-08-15', '2025-11-01', '2025-11-11', '2025-12-24', '2025-12-25', '2025-12-26', '2026-01-01', '2026-01-06', '2026-04-05', '2026-04-06', '2026-05-01', '2026-05-03', '2026-05-24', '2026-06-04'].map(day));
const tradingSundays = new Set(['2025-01-26', '2025-04-13', '2025-04-27', '2025-06-29', '2025-08-31', '2025-12-14', '2025-12-21', '2026-01-25', '2026-03-29', '2026-04-26', '2026-06-28'].map(day));
const isOpen = (d: number) => !holidays.has(d) && (weekday(d) !== 0 || tradingSundays.has(d));

type Item = { product: Product; qty: number; price: number; discount: number; promo: Promo | null };
type Receipt = { id: number; store: Store; card: Card | null; d: number; ts: string; pay: string; items: Item[]; total: number };
const receipts: Receipt[] = [];
const hourW = [0, 0, 0, 0, 0, 0, 0, 2, 4, 5, 5, 5, 6, 6, 6, 6, 8, 10, 10, 8, 5, 3, 1, 0];
const hours = hourW.map((_, i) => i);
for (let d = START; d <= TODAY; d++) {
  if (!isOpen(d)) continue;
  const wd = weekday(d);
  const month = new Date(d * 86400000).getUTCMonth();
  const season = month === 11 ? 1.45 : month === 6 || month === 7 ? 0.9 : 1;
  const wdf = wd === 6 ? 1.35 : wd === 5 ? 1.2 : wd === 0 ? 1.6 : 1;
  const activeProducts = products.filter((p) => p.created <= d && p.stopSelling >= d);
  const promoToday = promos.filter((p) => p.from <= d && p.to >= d);
  const weights = activeProducts.map((p) => p.weight * (promoToday.some((x) => x.product === p) ? 3 : 1));
  const cardsToday = cards.filter((c) => c.issued <= d && (c.blocked === null || c.blocked > d) && c.weight > 0);
  const cardWeights = cardsToday.map((c) => c.weight);
  for (const store of stores) {
    if (store.opened > d || renovation(store.id, d)) continue;
    const n = Math.round(2.1 * store.traffic * season * wdf * (0.6 + rand() * 0.8));
    for (let k = 0; k < n; k++) {
      const h = weighted(hours, hourW);
      const ts = `${fmt(d)} ${pad(h)}:${pad(int(0, 59))}:${pad(int(0, 59))}`;
      const card = cardsToday.length && chance(0.56) ? weighted(cardsToday, cardWeights) : null;
      const nLines = weighted([1, 2, 3, 4, 5, 6, 7, 8, 10, 12], [14, 16, 17, 15, 12, 9, 6, 5, 4, 2]);
      const chosen = new Set<Product>();
      while (chosen.size < Math.min(nLines, activeProducts.length)) chosen.add(weighted(activeProducts, weights));
      const items: Item[] = [];
      for (const p of chosen) {
        const qty = p.unit === 'kg' ? Math.round((0.15 + rand() * 1.8) * 1000) / 1000 : weighted([1, 2, 3, 4, 6], [70, 18, 6, 4, 2]);
        const price = d < day('2026-01-01') ? round2(p.price * 0.95) : p.price;
        const promo = promoToday.find((x) => x.product === p) ?? null;
        const discount = promo ? round2(qty * price * promo.pct / 100) : 0;
        items.push({ product: p, qty, price, discount, promo });
      }
      const total = round2(items.reduce((s, it) => s + it.qty * it.price - it.discount, 0));
      receipts.push({ id: 0, store, card, d, ts, pay: weighted(['karta', 'BLIK', 'gotówka'], [55, 20, 25]), items, total });
    }
  }
}
receipts.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.store.id - b.store.id));
receipts.forEach((r, i) => (r.id = 100001 + i));

// brudne: zakupy na zablokowaną kartę (po dacie blokady)
for (const c of cards.filter((c) => c.blocked !== null).slice(0, 5)) {
  const later = receipts.filter((r) => r.d > (c.blocked as number) && r.card === null);
  if (later.length) pick(later).card = c;
}
// brudne: zdublowane pozycje (podwójne skanowanie) — nie wliczone do total_amount
const dupLines = new Map<Receipt, Item>();
for (const r of sample(receipts.filter((r) => r.items.length >= 2), 18)) dupLines.set(r, pick(r.items));
// brudne: total_amount niezgodny z sumą pozycji
for (const r of sample(receipts, 12)) r.total = round2(r.total + pick([-10, -5, -1.5, 2, 5, 9.99]));
// brudne: rabat promocyjny po zakończeniu promocji
{
  let injected = 0;
  for (const r of sample(receipts.filter((r) => r.d > day('2025-03-01')), 800)) {
    if (injected >= 8) break;
    const ended = promos.find((p) => p.to < r.d && p.to > r.d - 4);
    if (!ended || r.items.some((x) => x.product === ended.product)) continue;
    const it = r.items.find((x) => !x.promo && x.product.unit === ended.product.unit);
    if (!it) continue;
    it.product = ended.product;
    it.price = r.d < day('2026-01-01') ? round2(ended.product.price * 0.95) : ended.product.price;
    it.promo = ended;
    it.discount = round2(it.qty * it.price * ended.pct / 100);
    r.total = round2(r.items.reduce((s, x) => s + x.qty * x.price - x.discount, 0));
    injected++;
  }
}
const T_receipts = table('receipts', ['receipt_id', 'store_id', 'card_id', 'issued_at', 'payment_method', 'total_amount']);
const T_items = table('receipt_items', ['receipt_id', 'line_no', 'product_id', 'quantity', 'unit_price', 'discount_amount', 'promotion_id']);
for (const r of receipts) {
  T_receipts.rows.push([r.id, r.store.id, r.card?.id ?? null, r.ts, r.pay, r.total]);
  // unikamy podwójnego produktu w obrębie paragonu po podmianie z promocji
  const used = new Set<number>();
  let line = 1;
  for (const it of r.items) {
    if (used.has(it.product.id)) continue;
    used.add(it.product.id);
    T_items.rows.push([r.id, line++, it.product.id, it.qty, it.price, it.discount, it.promo?.id ?? null]);
  }
  const dup = dupLines.get(r);
  if (dup) T_items.rows.push([r.id, line++, dup.product.id, dup.qty, dup.price, dup.discount, dup.promo?.id ?? null]);
}

// ---------- poziomy kart na podstawie punktów bazowych
for (const r of receipts) if (r.card) r.card.basePoints += Math.floor(r.total);
for (const c of cards) c.tier = c.basePoints >= tiers[2].min ? 3 : c.basePoints >= tiers[1].min ? 2 : 1;
const T_cards = table('loyalty_cards', ['card_id', 'customer_id', 'tier_id', 'card_number', 'issued_at', 'status', 'blocked_at']);
for (const c of cards) T_cards.rows.push([c.id, c.customer.id, c.tier, c.number, fmt(c.issued), c.status, c.blocked === null ? null : fmt(c.blocked)]);

// ---------- stany magazynowe (koniec miesiąca, I półrocze 2026)
const T_inventory = table('inventory_snapshots', ['store_id', 'product_id', 'snapshot_date', 'qty_on_hand']);
const monthEnds = ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30'].map(day);
for (const me of monthEnds)
  for (const s of stores) {
    if (s.opened > me) continue;
    for (const p of products) {
      if (p.created > me || p.stopSelling < me || chance(0.04)) continue;
      const qty = p.unit === 'kg' ? Math.round(rand() * p.weight * 12 * 1000) / 1000 : int(0, Math.round(p.weight * 8 + 4));
      T_inventory.rows.push([s.id, p.id, fmt(me), chance(0.0012) ? -int(1, 12) : qty]);
    }
  }

// ================================================================== B. DOSTAWCY
type Supplier = { id: number; name: string; tax: string; city: string; email: string | null; phone: string | null; roots: number[]; late: number; penalty: number };
const supplierDefs: [string, string, number[], number][] = [
  ['Mleczarnia Tęczowa Krówka Sp. z o.o.', 'Białystok', [1], 0.08], ['Spółdzielnia Mleczna Chmurka', 'Olsztyn', [1], 0.3],
  ['Serowar Kraina Śmietanki S.A.', 'Nowy Targ', [1], 0.12], ['Piekarnia Piernikowe Marzenie Sp. j.', 'Lublin', [2], 0.05],
  ['Zakłady Piekarnicze Słoneczny Kłosek', 'Warszawa', [2], 0.18], ['Zaczarowany Sad Grupa Producentów', 'Grójec', [3], 0.42],
  ['Tęczowa Grządka Sp. z o.o.', 'Błonie', [3], 0.15], ['Hurtownia Leśne Duszki', 'Kraków', [3], 0.35],
  ['Smocza Wędzarnia Sp. z o.o.', 'Siedlce', [4], 0.1], ['Zakłady Mięsne Czarodziejski Ruszt', 'Kutno', [4], 0.25],
  ['Rozlewnia Kryształowy Strumyk', 'Żywiec', [5], 0.07], ['Tłocznia Owocowa Wróżka', 'Sandomierz', [5], 0.2],
  ['Napoje Magiczny Bąbelek S.A.', 'Poznań', [5], 0.45], ['Palarnia Gwiezdna Filiżanka', 'Gdynia', [5], 0.09],
  ['Słodki Miodek Sp. z o.o.', 'Łódź', [6], 0.14], ['Przekąski Chrupiący Jednorożec', 'Wrocław', [6], 0.38],
  ['Młyn Spiżarnia Krasnoludków', 'Zamość', [7], 0.06], ['Hurtownia Spożywcza Sezamkowy Smok', 'Rzeszów', [7, 6], 0.28],
  ['Logistyka Śnieżna Wróżka', 'Gniezno', [8], 0.16], ['Lśniąca Iskierka Chemia Sp. z o.o.', 'Katowice', [9], 0.11],
  ['Dystrybucja Puchata Tęcza', 'Bydgoszcz', [9], 0.33], ['Centrum Dystrybucji Kraina Łakoci', 'Łódź', [1, 4, 7], 0.22],
  ['Dostawy na Miotle Sp. z o.o.', 'Lublin', [3, 7], 0.13], ['Hurtownia Napojów Syrenia Fala', 'Gdańsk', [5], 0.4],
];
const nip = () => pad(int(1000000000, 9999999999), 10);
const nipFmt = (n: string) => weighted([n, `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6, 8)}-${n.slice(8)}`, `PL${n}`], [60, 30, 10]);
const suppliers: Supplier[] = supplierDefs.map(([name, city, roots, late], i) => ({
  id: i + 1, name, tax: nipFmt(nip()), city, roots, late,
  email: chance(0.85) ? `zamowienia@${ascii(name.split(' ')[0])}${i + 1}.example` : null,
  phone: chance(0.9) ? phone() : null, penalty: pick([25, 40, 50, 75, 100, 150]),
}));
// brudne: ten sam dostawca zarejestrowany drugi raz (inny zapis NIP i nazwy)
{
  const src = suppliers[1];
  const digits = src.tax.replace(/\D/g, '');
  suppliers.push({ ...src, id: suppliers.length + 1, name: src.name.toUpperCase(), tax: `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5, 7)}-${digits.slice(7)}`, email: null });
}
const T_suppliers = table('suppliers', ['supplier_id', 'name', 'tax_id', 'city', 'email', 'phone']);
for (const s of suppliers) T_suppliers.rows.push([s.id, s.name, s.tax, s.city, s.email, s.phone]);

// ---------- kontrakty
type Contract = { id: number; supplier: Supplier; product: Product; price: number; from: number; to: number; penalty: number };
const contracts: Contract[] = [];
const productSuppliers = new Map<Product, Supplier[]>();
for (const p of products) {
  const root = p.cat === null ? 7 : rootOf(p.cat);
  const candidates = suppliers.filter((s) => s.roots.includes(root) && s.id !== 25);
  const chosen = sample(candidates, chance(0.2) ? 2 : 1);
  productSuppliers.set(p, chosen);
  for (const s of chosen) {
    const base = round2((p.price / (1 + p.vat)) * (0.62 + rand() * 0.16));
    const r = rand();
    if (r < 0.1) {
      // kontrakt wygasł i nie został odnowiony
      contracts.push({ id: 0, supplier: s, product: p, price: base, from: day('2025-01-01'), to: day(pick(['2025-06-30', '2025-12-31'])), penalty: s.penalty });
    } else if (r < 0.14) {
      // nakładające się okresy
      contracts.push({ id: 0, supplier: s, product: p, price: base, from: day('2025-01-01'), to: day('2025-12-31'), penalty: s.penalty });
      contracts.push({ id: 0, supplier: s, product: p, price: round2(base * 1.06), from: day('2025-11-15'), to: day('2026-12-31'), penalty: s.penalty });
    } else {
      contracts.push({ id: 0, supplier: s, product: p, price: base, from: day('2025-01-01'), to: day('2025-12-31'), penalty: s.penalty });
      contracts.push({ id: 0, supplier: s, product: p, price: round2(base * (1.02 + rand() * 0.07)), from: day('2026-01-01'), to: day('2026-12-31'), penalty: chance(0.2) ? s.penalty + 25 : s.penalty });
    }
  }
}
contracts.forEach((c, i) => (c.id = 5001 + i));
const T_contracts = table('contracts', ['contract_id', 'supplier_id', 'product_id', 'unit_price', 'valid_from', 'valid_to', 'penalty_per_day']);
for (const c of contracts) T_contracts.rows.push([c.id, c.supplier.id, c.product.id, c.price, fmt(c.from), fmt(c.to), c.penalty]);

// ---------- zamówienia, dostawy, kary
const T_po = table('purchase_orders', ['po_id', 'supplier_id', 'store_id', 'product_id', 'contract_id', 'qty_ordered', 'unit_price', 'ordered_at', 'expected_date', 'status']);
const T_deliveries = table('deliveries', ['delivery_id', 'po_id', 'delivered_at', 'qty_delivered', 'qty_rejected']);
const T_penalties = table('late_penalties', ['penalty_id', 'delivery_id', 'days_late', 'amount', 'status']);
const productWeights = products.map((p) => p.weight);
type PO = { id: number; s: Supplier; store: Store; p: Product; c: Contract | null; qty: number; price: number; ordered: number; expected: number; status: string };
const pos: PO[] = [];
let guard = 0;
while (pos.length < 1600 && guard++ < 100000) {
  const ordered = START + 1 + int(0, TODAY - START - 1);
  if (weekday(ordered) === 0) continue;
  const store = pick(stores);
  if (store.opened > ordered) continue;
  const p = weighted(products, productWeights);
  if (p.created > ordered || p.stopSelling < ordered) continue;
  const sups = productSuppliers.get(p) ?? [];
  if (!sups.length) continue;
  const s = pick(sups);
  // supplier 2 bywa zamawiany przez zdublowany rekord dostawcy (25)
  const supplier = s.id === 2 && chance(0.3) ? suppliers[24] : s;
  const valid = contracts.filter((c) => c.supplier === s && c.product === p && c.from <= ordered && c.to >= ordered);
  const expired = contracts.filter((c) => c.supplier === s && c.product === p && c.to < ordered);
  const c = valid.length ? valid[valid.length - 1] : expired.length ? (chance(0.8) ? expired[expired.length - 1] : null) : null;
  const priceBase = c ? c.price : round2(p.price / (1 + p.vat) * 0.75);
  const price = chance(0.05) ? round2(priceBase * (1.02 + rand() * 0.1)) : priceBase;
  const qty = p.unit === 'kg' ? int(2, 30) * 5 : int(2, 40) * 10;
  pos.push({ id: 0, s: supplier, store, p, c, qty, price, ordered, expected: ordered + int(2, 5), status: '' });
}
pos.sort((a, b) => a.ordered - b.ordered || a.store.id - b.store.id);
pos.forEach((po, i) => (po.id = 30001 + i));

let deliveryId = 70001;
let penaltyId = 1;
const lateDeliveries: { id: number; po: PO; days: number }[] = [];
const onTimeDeliveries: { id: number; po: PO }[] = [];
const missingDeliveryPOs = new Set(sample(pos.filter((p) => p.ordered < TODAY - 30), 15));
for (const po of pos) {
  if (po.ordered > TODAY - 5 || (po.expected > TODAY && chance(0.7))) {
    po.status = 'w drodze';
    if (chance(0.5)) T_deliveries.rows.push([deliveryId++, po.id, null, po.qty, 0]);
    continue;
  }
  if (chance(0.03)) { po.status = 'anulowane'; continue; }
  if (missingDeliveryPOs.has(po)) { po.status = 'zrealizowane'; continue; } // brudne: brak dostawy
  const lateness = () => (chance(po.s.late) ? weighted([1, 2, 3, 4, 5, 7, 10], [30, 25, 15, 10, 8, 7, 5]) : chance(0.1) ? -1 : 0);
  const r = rand();
  const delivered = r < 0.85 ? po.qty : r < 0.95 ? Math.round(po.qty * (0.85 + rand() * 0.13)) : Math.round(po.qty * (1.01 + rand() * 0.09));
  const parts: { qty: number; date: number }[] = [];
  if (chance(0.1) && delivered >= 20) {
    const first = Math.round(delivered * (0.4 + rand() * 0.3));
    const d1 = po.expected + lateness();
    parts.push({ qty: first, date: d1 }, { qty: delivered - first, date: d1 + int(2, 6) });
  } else parts.push({ qty: delivered, date: po.expected + lateness() });
  for (const part of parts) {
    if (part.date > TODAY) { T_deliveries.rows.push([deliveryId++, po.id, null, part.qty, 0]); continue; }
    const rejected = chance(0.05) ? Math.max(1, Math.round(part.qty * rand() * 0.08)) : 0;
    const id = deliveryId++;
    T_deliveries.rows.push([id, po.id, fmt(part.date), part.qty, rejected]);
    const days = part.date - po.expected;
    if (days > 0) lateDeliveries.push({ id, po, days });
    else onTimeDeliveries.push({ id, po });
  }
  po.status = delivered < po.qty ? 'częściowo' : 'zrealizowane';
}
for (const po of pos) T_po.rows.push([po.id, po.s.id, po.store.id, po.p.id, po.c?.id ?? null, po.qty, po.price, fmt(po.ordered), fmt(po.expected), po.status]);

for (const ld of lateDeliveries) {
  if (!chance(0.86)) continue; // brudne: brak naliczonej kary
  const perDay = ld.po.c ? ld.po.c.penalty : ld.po.s.penalty;
  let amount = round2(ld.days * perDay);
  if (chance(0.03)) amount = round2(amount * pick([0.5, 2, 10])); // brudne: zła kwota
  const status = weighted(['zapłacona', 'naliczona', 'anulowana'], [60, 30, 10]);
  T_penalties.rows.push([penaltyId++, ld.id, ld.days, amount, status]);
  if (chance(0.015)) T_penalties.rows.push([penaltyId++, ld.id, ld.days, amount, 'naliczona']); // brudne: duplikat kary
}
for (const ot of sample(onTimeDeliveries, 6)) {
  const days = int(1, 2); // brudne: kara mimo dostawy na czas
  T_penalties.rows.push([penaltyId++, ot.id, days, round2(days * ot.po.s.penalty), 'naliczona']);
}

// ================================================================== PUNKTY I KUPONY
const T_points = table('points_transactions', ['txn_id', 'card_id', 'receipt_id', 'txn_type', 'points', 'created_at']);
type Txn = { card: Card; receipt: number | null; type: string; points: number; ts: string };
const txns: Txn[] = [];
const balance = new Map<Card, number>();
const lastActivity = new Map<Card, number>();
let expiredDone = false;
for (const r of receipts) {
  if (!expiredDone && r.d >= day('2026-01-01')) {
    expiredDone = true;
    // wygaśnięcie punktów na kartach bez aktywności od 6 miesięcy
    for (const c of cards) {
      const b = balance.get(c) ?? 0;
      if (b > 0 && (lastActivity.get(c) ?? 0) < day('2025-07-01')) {
        txns.push({ card: c, receipt: null, type: 'EXPIRE', points: -b, ts: '2026-01-01 00:05:00' });
        balance.set(c, 0);
      }
    }
  }
  if (!r.card) continue;
  const c = r.card;
  const mult = tiers[c.tier - 1].mult;
  const b = balance.get(c) ?? 0;
  if (b >= 300 && chance(0.18)) {
    const use = Math.min(b, pick([100, 200, 300, 500]));
    txns.push({ card: c, receipt: r.id, type: 'REDEEM', points: -use, ts: r.ts });
    balance.set(c, b - use);
  } else if (b > 0 && b < 100 && chance(0.02)) {
    txns.push({ card: c, receipt: r.id, type: 'REDEEM', points: -200, ts: r.ts }); // brudne: więcej niż saldo
    balance.set(c, b - 200);
  }
  const earn = Math.floor(r.total * mult);
  if (earn > 0) txns.push({ card: c, receipt: r.id, type: 'EARN', points: earn, ts: r.ts });
  balance.set(c, (balance.get(c) ?? 0) + earn);
  lastActivity.set(c, r.d);
}
// premie bez paragonu (urodziny, ankiety) i osierocone powiązania z paragonami partnera
for (const c of sample(cards.filter((c) => c.weight > 0), 60)) {
  const d = Math.max(c.issued, START) + int(0, 300);
  if (d <= TODAY) txns.push({ card: c, receipt: null, type: 'EARN', points: pick([50, 100, 200]), ts: `${fmt(d)} 09:00:00` });
}
for (const c of sample(cards.filter((c) => c.weight > 0), 10)) {
  const d = Math.max(c.issued, START) + int(0, 300);
  if (d <= TODAY) txns.push({ card: c, receipt: 990001 + int(0, 999), type: 'EARN', points: int(10, 80), ts: `${fmt(d)} 12:30:00` });
}
txns.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.card.id - b.card.id));
txns.forEach((t, i) => T_points.rows.push([i + 1, t.card.id, t.receipt, t.type, t.points, t.ts]));

const T_coupons = table('coupons', ['coupon_id', 'customer_id', 'code', 'discount_value', 'valid_until', 'used_receipt_id']);
const codeChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codes: string[] = [];
const receiptsByCustomer = new Map<number, Receipt[]>();
for (const r of receipts) if (r.card) {
  const list = receiptsByCustomer.get(r.card.customer.id) ?? [];
  list.push(r);
  receiptsByCustomer.set(r.card.customer.id, list);
}
for (let i = 1; i <= 420; i++) {
  const c = pick(customers);
  let code = 'KSZ-' + Array.from({ length: 6 }, () => pick([...codeChars])).join('');
  if (i > 10 && chance(0.012)) code = pick(codes); // brudne: zdublowany kod
  codes.push(code);
  const validUntil = START + int(30, 560);
  const own = (receiptsByCustomer.get(c.id) ?? []).filter((r) => r.d <= validUntil && r.d >= validUntil - 60);
  let used: number | null = null;
  if (own.length && chance(0.55)) used = pick(own).id;
  else if (chance(0.03)) { // brudne: użyty po terminie
    const late = (receiptsByCustomer.get(c.id) ?? []).filter((r) => r.d > validUntil);
    if (late.length) used = pick(late).id;
  } else if (chance(0.015)) used = pick(receipts.filter((r) => r.card && r.card.customer !== c)).id; // brudne: cudzy paragon
  T_coupons.rows.push([i, c.id, code, pick([5, 10, 10, 15, 20]), fmt(validUntil), used]);
}

// ================================================================== PRACOWNICY (PESEL)
// Własny PRNG, żeby dodanie pracowników nie przesunęło losowania pozostałych tabel.
let empState = 11021990;
function empRand(): number {
  empState |= 0;
  empState = (empState + 0x6d2b79f5) | 0;
  let t = Math.imul(empState ^ (empState >>> 15), 1 | empState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const eInt = (a: number, b: number) => a + Math.floor(empRand() * (b - a + 1));
const ePick = <T>(arr: readonly T[]): T => arr[Math.floor(empRand() * arr.length)];
/** PESEL: RRMMDD (miesiąc +20 dla lat 2000–2099), 3 cyfry serii, cyfra płci (parzysta = kobieta), cyfra kontrolna. */
function pesel(birth: number, female: boolean): string {
  const d = new Date(birth * 86400000);
  const y = d.getUTCFullYear();
  const mm = d.getUTCMonth() + 1 + (y >= 2000 ? 20 : 0);
  const sexDigit = 2 * eInt(0, 4) + (female ? 0 : 1);
  const body = `${pad(y % 100)}${pad(mm)}${pad(d.getUTCDate())}${pad(eInt(0, 999), 3)}${sexDigit}`;
  const w = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const sum = [...body].reduce((s, ch, i) => s + Number(ch) * w[i], 0);
  return body + ((10 - (sum % 10)) % 10);
}
const T_employees = table('employees', ['employee_id', 'store_id', 'first_name', 'last_name', 'pesel', 'position', 'hired_at']);
const usedPesel = new Set<string>();
let empId = 0;
const addEmployee = (store: Store, position: string, birth: number, female = empRand() < 0.6) => {
  const first = ePick(female ? femaleFirst : maleFirst);
  const stem = ePick(skiStems);
  const last = stem === 'Woźniak' || stem === 'Dudek' ? stem : stem + (female ? 'a' : 'i');
  let p = pesel(birth, female);
  while (usedPesel.has(p)) p = pesel(birth, female);
  usedPesel.add(p);
  const adult = birth + 16 * 365 + 4; // od 16 lat (pracownicy młodociani)
  const from = Math.max(store.opened, adult, day('2015-01-01'));
  T_employees.rows.push([++empId, store.id, first, last, p, position, fmt(from + eInt(0, Math.max(0, TODAY - from)))]);
};
const born = (from: string, to: string) => day(from) + eInt(0, day(to) - day(from));
for (const s of stores) {
  addEmployee(s, 'kierownik sklepu', born('1966-01-01', '1988-12-31'));
  for (let i = 0; i < 2; i++) addEmployee(s, 'kierownik zmiany', born('1975-01-01', '1999-12-31'));
  for (let i = 0, n = eInt(4, 6); i < n; i++) addEmployee(s, 'kasjer', empRand() < 0.55 ? born('2000-01-01', '2008-06-30') : born('1960-01-01', '1999-12-31'));
  for (let i = 0, n = eInt(1, 2); i < n; i++) addEmployee(s, 'magazynier', born('1962-01-01', '2004-12-31'), empRand() < 0.25);
}
// przypadki brzegowe wieku: urodziny „dziś” (2026-06-30), „jutro”, urodzeni w styczniu 2000–2009 (PESEL od zera)
addEmployee(stores[0], 'kasjer', day('2000-06-30'), true);
addEmployee(stores[2], 'kasjer', day('1999-07-01'), false);
addEmployee(stores[3], 'kasjer', day('2008-07-01'), true);
addEmployee(stores[4], 'magazynier', day('1999-12-31'), false);
addEmployee(stores[5], 'kasjer', day('2000-01-01'), true);

// ================================================================== D. APLIKACJA MOBILNA
// Własny PRNG (jak przy pracownikach): dodanie aplikacji nie zmienia pozostałych tabel.
// Wbudowane historie do zadań rekrutacyjnych:
//  • kanał 'kampania' (marzec 2026) przyprowadza dużo instalacji, ale słabiej wracających użytkowników,
//  • test A/B ekranu głównego (4–31 maja 2026): grupa B widzi gazetkę na starcie i częściej ją otwiera,
//  • gra „Potrząśnij truskawką” (od 2026-04-01) podnosi dzienną aktywność; gracze grają seriami dzień po dniu,
//  • kupony z aplikacji: wiele aktywacji, część kończy się zakupem (realizacja na paragonie),
//  • bony za punkty: część wygasa niewykorzystana,
//  • oceny „Truskawek 500 g” spadają od kwietnia 2026 (zmiana dostawcy),
//  • literówki w wyszukiwarce dają 0 wyników; część klientów od razu poprawia zapytanie.
// Brudne: zdublowane sesje, gazetka „przejrzana” dalej niż ma stron, podwójne oceny, dwie gry jednego dnia,
// bon zrealizowany po terminie.
let appState = 20250901;
function appRand(): number {
  appState |= 0;
  appState = (appState + 0x6d2b79f5) | 0;
  let t = Math.imul(appState ^ (appState >>> 15), 1 | appState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const aInt = (a: number, b: number) => a + Math.floor(appRand() * (b - a + 1));
const aChance = (p: number) => appRand() < p;
const aPick = <T>(arr: readonly T[]): T => arr[Math.floor(appRand() * arr.length)];
function aWeighted<T>(items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((s, w) => s + w, 0);
  let r = appRand() * total;
  for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
function aWeightedSample<T>(arr: readonly T[], weights: readonly number[], n: number): T[] {
  const pool = arr.map((x, i) => ({ x, w: weights[i] }));
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const it = aWeighted(pool, pool.map((p) => p.w));
    out.push(it.x);
    pool.splice(pool.indexOf(it), 1);
  }
  return out;
}
/** Sekunda od epoki → 'YYYY-MM-DD HH:MM:SS'. */
const tsOf = (sec: number) => `${fmt(Math.floor(sec / 86400))} ${pad(Math.floor((sec % 86400) / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
const tsSec = (ts: string) => Math.round(Date.parse(ts.replace(' ', 'T') + 'Z') / 1000);
const APP_LAUNCH = day('2025-09-01');
const CAMPAIGN = [day('2026-03-09'), day('2026-03-22')];
const AB = [day('2026-05-04'), day('2026-05-31')];
const SHAKE_LAUNCH = day('2026-04-01');
const appHourW = [1, 0, 0, 0, 0, 1, 2, 5, 6, 4, 3, 3, 4, 4, 3, 3, 4, 5, 7, 9, 10, 9, 6, 3];
const appHours = appHourW.map((_, i) => i);
const secOfDay = (d: number) => d * 86400 + aWeighted(appHours, appHourW) * 3600 + aInt(0, 3599);

// ---------- użytkownicy aplikacji
type AppUser = { c: Customer; installed: number; platform: string; channel: string; referredBy: number | null; ab: string | null; base: number; shake: number };
const appUsers: AppUser[] = [];
const originals = customers.filter((c) => c.id <= 600);
for (const c of originals) {
  const young = c.birth !== null && c.birth > day('1980-01-01');
  if (!aChance(young ? 0.62 : 0.38)) continue;
  const from = Math.max(APP_LAUNCH, c.registered);
  if (from >= TODAY - 3) continue;
  let channel: string;
  let d: number;
  const r = appRand();
  if (r < 0.2 && from <= CAMPAIGN[1]) { channel = 'kampania'; d = Math.max(from, CAMPAIGN[0]) + aInt(0, CAMPAIGN[1] - Math.max(from, CAMPAIGN[0])); }
  else if (r < 0.45 && from < APP_LAUNCH + 30) { channel = aChance(0.5) ? 'kod QR w sklepie' : 'organiczny'; d = from + aInt(0, 29); }
  else { channel = aWeighted(['organiczny', 'polecenie', 'kod QR w sklepie'], [5, 3, 2]); d = from + aInt(0, TODAY - 3 - from); }
  const platform = aWeighted(['ios', 'android', 'web'], [42, 52, 6]);
  const base = (0.09 + 0.4 * c.activity) * (channel === 'kampania' ? 0.45 : channel === 'polecenie' ? 1.3 : 1) * (platform === 'web' ? 0.6 : 1);
  // skłonność do codziennej gry: połowa nie gra wcale
  const shake = platform === 'web' || aChance(0.5) ? 0 : 0.08 + appRand() * 0.3;
  appUsers.push({ c, installed: secOfDay(d), platform, channel, referredBy: null, ab: null, base, shake });
}
appUsers.sort((a, b) => a.installed - b.installed || a.c.id - b.c.id);
// polecenia: polecający musiał mieć aplikację wcześniej (część poleceń bez zapisanego polecającego)
for (const u of appUsers) if (u.channel === 'polecenie') {
  const earlier = appUsers.filter((x) => x.installed < u.installed - 86400);
  if (earlier.length && aChance(0.9)) u.referredBy = aWeighted(earlier, earlier.map((x) => 0.2 + x.base)).c.id;
  else u.channel = 'organiczny';
}
for (const u of appUsers) if (u.installed < AB[1] * 86400) u.ab = aChance(0.5) ? 'A' : 'B';
const T_appUsers = table('app_users', ['customer_id', 'installed_at', 'platform', 'channel', 'referred_by', 'ab_group']);
for (const u of [...appUsers].sort((a, b) => a.c.id - b.c.id)) T_appUsers.rows.push([u.c.id, tsOf(u.installed), u.platform, u.channel, u.referredBy, u.ab]);

// ---------- sesje i gra „Potrząśnij truskawką”
type Session = { id: number; u: AppUser; start: number; dur: number; dupOf?: Session; shake?: boolean; prep?: Receipt };
const sessions: Session[] = [];
type Shake = { u: AppUser; t: number; prize: string; points: number };
const shakes: Shake[] = [];
const shakePrize = (): [string, number] => aWeighted<[string, number]>([['nic', 0], ['punkty', 10], ['punkty', 20], ['punkty', 50], ['kupon', 0]], [52, 20, 12, 6, 10]);
for (const u of appUsers) {
  const d0 = Math.floor(u.installed / 86400);
  let playedYesterday = false;
  for (let d = d0; d <= TODAY; d++) {
    const age = d - d0;
    let p = u.base * (0.22 + 0.78 * Math.exp(-age / 21));
    if (age === 0) p = 1; // dzień instalacji = pierwsza sesja
    if (u.ab === 'B' && d >= AB[0] && d <= AB[1]) p *= 1.08;
    if (weekday(d) === 6 || weekday(d) === 0) p *= 1.15;
    const today: Session[] = [];
    if (aChance(Math.min(p, 1))) {
      const n = aChance(0.25) ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const start = age === 0 && k === 0 ? u.installed + aInt(5, 120) : secOfDay(d);
        if (start >= u.installed) today.push({ id: 0, u, start, dur: Math.round(20 + Math.pow(appRand(), 2.2) * 1100) });
      }
    }
    // gra raz dziennie: kto grał wczoraj, ten zwykle wraca (serie dzień po dniu)
    const plays: boolean = d >= SHAKE_LAUNCH && u.shake > 0 && aChance(playedYesterday ? 0.72 : u.shake);
    if (plays) {
      let s = today[0];
      if (!s) { s = { id: 0, u, start: Math.max(secOfDay(d), u.installed + 60), dur: aInt(25, 140) }; today.push(s); }
      s.shake = true;
      const [prize, points] = shakePrize();
      shakes.push({ u, t: s.start + aInt(3, 20), prize, points });
      if (aChance(0.02)) { const [p2, pt2] = shakePrize(); shakes.push({ u, t: s.start + aInt(30, 200), prize: p2, points: pt2 }); } // brudne: druga gra tego samego dnia (błąd aplikacji)
    }
    playedYesterday = plays;
    sessions.push(...today);
  }
}
// sesje „przed zakupami”: klient otwiera aplikację kilka godzin przed wizytą w sklepie (gazetka, kupony)
const appUserByCid = new Map(appUsers.map((u) => [u.c.id, u]));
for (const r of receipts) {
  if (!r.card) continue;
  const u = appUserByCid.get(r.card.customer.id);
  if (!u || !aChance(0.55)) continue;
  const start = tsSec(r.ts) - aInt(20 * 60, 20 * 3600);
  if (start <= u.installed) continue;
  sessions.push({ id: 0, u, start, dur: aInt(60, 600), prep: r });
}
// brudne: zdublowane zdarzenia sesji (aplikacja wysłała je dwa razy)
for (const s of sessions.filter(() => aChance(0.012))) sessions.push({ id: 0, u: s.u, start: s.start, dur: s.dur, dupOf: s });
sessions.sort((a, b) => a.start - b.start || a.u.c.id - b.u.c.id || (a.dupOf ? 1 : 0) - (b.dupOf ? 1 : 0));
sessions.forEach((s, i) => { s.id = i + 1; });
const T_sessions = table('app_sessions', ['session_id', 'customer_id', 'started_at', 'duration_sec']);
for (const s of sessions) T_sessions.rows.push([s.id, s.u.c.id, tsOf(s.start), s.dur]);
const realSessions = sessions.filter((s) => !s.dupOf);
shakes.sort((a, b) => a.t - b.t || a.u.c.id - b.u.c.id);
const T_shakes = table('shake_plays', ['play_id', 'customer_id', 'played_at', 'prize', 'prize_points']);
shakes.forEach((s, i) => T_shakes.rows.push([i + 1, s.u.c.id, tsOf(s.t), s.prize, s.points]));

// ---------- zakupy klientów (do realizacji kuponów i bonów)
const receiptsOfCustomer = new Map<number, Receipt[]>();
for (const r of receipts) if (r.card) {
  const list = receiptsOfCustomer.get(r.card.customer.id) ?? [];
  list.push(r);
  receiptsOfCustomer.set(r.card.customer.id, list);
}
const boughtCount = new Map<string, number>(); // `${customer}:${product}` → ile razy kupił
for (const [cid, list] of receiptsOfCustomer) for (const r of list) for (const it of r.items) {
  const k = `${cid}:${it.product.id}`;
  boughtCount.set(k, (boughtCount.get(k) ?? 0) + 1);
}

/** Czy klient kupi produkt między chwilą `t` a końcem dnia `to` (personalizacja ofert „wie”, co klient kupuje). */
const buysBetween = (cid: number, product: Product, t: number, to: number) =>
  (receiptsOfCustomer.get(cid) ?? []).find((r) => r.d <= to && tsSec(r.ts) >= t && r.items.some((it) => it.product === product)) ?? null;

/** Produkty kupione przez użytkowników aplikacji w dniach [from, to] — z nich składamy oferty tygodnia. */
const appCustomerIds = new Set(appUsers.map((u) => u.c.id));
function weekOffers(from: number, to: number, n: number): Product[] {
  const count = new Map<Product, number>();
  for (const r of receipts) if (r.card && r.d >= from && r.d <= to && appCustomerIds.has(r.card.customer.id))
    for (const it of r.items) if (sellable.includes(it.product)) count.set(it.product, (count.get(it.product) ?? 0) + 1);
  const list = [...count.keys()];
  const picked = aWeightedSample(list, list.map((p) => Math.pow(count.get(p) ?? 1, 1.5)), Math.min(n, list.length));
  return picked.length >= n ? picked : [...picked, ...aWeightedSample(sellable.filter((p) => !picked.includes(p)), sellable.filter((p) => !picked.includes(p)).map((p) => p.weight), n - picked.length)];
}

// ---------- gazetki (czwartek – środa)
const sellable = products.filter((p) => p.active && p.cat !== null && rootOf(p.cat) !== 9);
const leafletTitle = (from: number) => {
  const md = fmt(from).slice(5);
  if (md >= '12-10' && md <= '12-24') return 'Gazetka świąteczna';
  if (fmt(from) >= '2026-03-26' && fmt(from) <= '2026-04-02') return 'Gazetka wielkanocna';
  if (md >= '05-01' && md <= '06-30') return aChance(0.4) ? 'Gazetka grillowa' : 'Gazetka tygodniowa';
  return 'Gazetka tygodniowa';
};
type Leaflet = { id: number; from: number; to: number; pages: number; title: string; offers: Product[] };
const leaflets: Leaflet[] = [];
for (let from = day('2025-09-04'); from <= TODAY; from += 7) {
  leaflets.push({ id: leaflets.length + 1, from, to: from + 6, pages: aPick([12, 16, 16, 20, 24]), title: leafletTitle(from), offers: weekOffers(from, from + 6, 20) });
}
const T_leaflets = table('leaflets', ['leaflet_id', 'title', 'valid_from', 'valid_to', 'pages']);
for (const l of leaflets) T_leaflets.rows.push([l.id, l.title, fmt(l.from), fmt(l.to), l.pages]);

const T_lviews = table('leaflet_views', ['view_id', 'session_id', 'customer_id', 'leaflet_id', 'opened_at', 'pages_viewed']);
const T_lclicks = table('leaflet_clicks', ['click_id', 'view_id', 'product_id', 'clicked_at']);
let lviewId = 0;
let lclickId = 0;
for (const s of realSessions) {
  const d = Math.floor(s.start / 86400);
  const l = leaflets.find((x) => x.from <= d && d <= x.to);
  if (!l) continue;
  const fresh = d - l.from <= 1; // czwartek i piątek: nowa gazetka
  let p = (s.u.ab === 'B' && d >= AB[0] && d <= AB[1] ? 0.5 : 0.3) * (fresh ? 1.5 : 1) * (s.prep ? 1.6 : 1);
  if (s.shake && !aChance(0.4)) p *= 0.3; // samo potrząśnięcie — szybkie wejście
  if (!aChance(Math.min(p, 0.9))) continue;
  let pages = aChance(0.3) ? l.pages : aInt(1, l.pages - 1);
  if (aChance(0.01)) pages = l.pages + aInt(1, 6); // brudne: licznik stron liczy powroty do strony
  const opened = s.start + aInt(4, 40);
  T_lviews.rows.push([++lviewId, s.id, s.u.c.id, l.id, tsOf(opened), pages]);
  // kliknięcia ofert: więcej przy dłuższym przeglądaniu; częściej ulubione produkty klienta
  const nClicks = aWeighted([0, 1, 2, 3], [5, 3, 1.5, 0.5].map((w, i) => (i === 0 ? w : w * Math.min(1, pages / l.pages + 0.3))));
  const clicked = new Set<Product>();
  let t = opened + aInt(5, 30);
  for (let k = 0; k < nClicks; k++) {
    const prod = aWeighted(l.offers, l.offers.map((o) => 1 + 2 * Math.min(3, boughtCount.get(`${s.u.c.id}:${o.id}`) ?? 0) + (s.prep?.items.some((it) => it.product === o) ? 40 : 0)));
    if (clicked.has(prod)) continue;
    clicked.add(prod);
    T_lclicks.rows.push([++lclickId, lviewId, prod.id, tsOf(t)]);
    t += aInt(4, 60);
  }
}

// ---------- kupony w aplikacji: oferty tygodniowe (pon – niedz) i aktywacje
type Offer = { id: number; product: Product; pct: number; from: number; to: number };
const offers: Offer[] = [];
for (let from = day('2025-09-01'); from <= TODAY; from += 7) {
  for (const product of weekOffers(from, from + 6, 24)) offers.push({ id: offers.length + 1, product, pct: aPick([10, 15, 20, 20, 25, 30, 40]), from, to: Math.min(from + 6, TODAY + 6) });
}
const T_offers = table('coupon_offers', ['offer_id', 'product_id', 'discount_pct', 'valid_from', 'valid_to']);
for (const o of offers) T_offers.rows.push([o.id, o.product.id, o.pct, fmt(o.from), fmt(o.to)]);
const T_acts = table('coupon_activations', ['activation_id', 'offer_id', 'customer_id', 'activated_at', 'redeemed_receipt_id']);
type Activation = { o: Offer; u: AppUser; t: number; receipt: number | null };
const activations: Activation[] = [];
const activatedKey = new Set<string>();
for (const s of realSessions) {
  const d = Math.floor(s.start / 86400);
  const current = offers.filter((o) => o.from <= d && d <= o.to);
  // przed zakupami klient aktywuje głównie kupony na to, co i tak zamierza kupić
  const planned = s.prep ? current.filter((x) => s.prep!.items.some((it) => it.product === x.product)) : [];
  if (!aChance(planned.length ? 0.85 : s.prep ? 0.25 : s.shake ? 0.015 : 0.035)) continue;
  for (let k = 0, n = aWeighted([1, 2, 3, 6], [5, 3, 1.5, 0.7]); k < n; k++) {
    const o = aWeighted(current, current.map((x) => 1 + 2 * Math.min(3, boughtCount.get(`${s.u.c.id}:${x.product.id}`) ?? 0) + x.pct / 20 + (s.prep?.items.some((it) => it.product === x.product) ? 40 : 0)));
    const key = `${s.u.c.id}:${o.id}`;
    if (activatedKey.has(key)) continue;
    activatedKey.add(key);
    const t = s.start + aInt(10, 120);
    // realizacja: pierwszy paragon klienta w okresie kuponu, na którym jest ten produkt
    const hit = buysBetween(s.u.c.id, o.product, t, o.to);
    activations.push({ o, u: s.u, t, receipt: hit && aChance(0.55 + o.pct / 100) ? hit.id : null }); // większy rabat — częściej pamięta o kuponie przy kasie
  }
}
activations.sort((a, b) => a.t - b.t || a.u.c.id - b.u.c.id);
activations.forEach((a, i) => T_acts.rows.push([i + 1, a.o.id, a.u.c.id, tsOf(a.t), a.receipt]));

// ---------- bony za punkty (każda transakcja REDEEM to wymiana punktów na bon)
const appUserById = new Map(appUsers.map((u) => [u.c.id, u]));
const receiptsOfCard = new Map<number, Receipt[]>();
for (const r of receipts) if (r.card) {
  const list = receiptsOfCard.get(r.card.id) ?? [];
  list.push(r);
  receiptsOfCard.set(r.card.id, list);
}
const T_vouchers = table('vouchers', ['voucher_id', 'card_id', 'txn_id', 'value', 'issued_at', 'valid_until', 'exchanged_in', 'redeemed_receipt_id']);
let voucherId = 0;
txns.forEach((t, i) => {
  if (t.type !== 'REDEEM') return;
  const issued = tsSec(t.ts);
  const validUntil = Math.floor(issued / 86400) + 30;
  const u = appUserById.get(t.card.customer.id);
  const where = u && issued >= u.installed && aChance(0.7) ? 'aplikacja' : 'kasa';
  const later = (receiptsOfCard.get(t.card.id) ?? []).filter((r) => tsSec(r.ts) > issued);
  let redeemed: number | null = null;
  const inTime = later.filter((r) => r.d <= validUntil);
  if (inTime.length && aChance(0.78)) redeemed = aPick(inTime.slice(0, 3)).id;
  else if (!inTime.length && later.length && aChance(0.08)) redeemed = later[0].id; // brudne: bon przyjęty po terminie
  T_vouchers.rows.push([++voucherId, t.card.id, i + 1, round2(-t.points / 10), t.ts, fmt(validUntil), where, redeemed]);
});

// ---------- wyszukiwarka
const activeProducts = products.filter((p) => p.active);
const resultsFor = (q: string) => activeProducts.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())).length;
const typo = (w: string) => { const i = aInt(1, w.length - 2); return w.slice(0, i) + w.slice(i + 1); };
const T_search = table('search_events', ['search_id', 'session_id', 'customer_id', 'searched_at', 'query', 'results_count', 'clicked_product_id', 'click_position']);
let searchId = 0;
for (const s of realSessions) {
  if (!aChance(s.shake ? 0.15 : 0.33)) continue;
  let t = s.start + aInt(5, 90);
  for (let k = 0, n = aWeighted([1, 2, 3], [6, 3, 1]); k < n; k++) {
    const target = aWeighted(activeProducts, activeProducts.map((p) => p.weight));
    const word = target.name.split(' ')[0].toLowerCase();
    const misspelt = word.length > 4 && aChance(0.07);
    let q = misspelt ? typo(word) : word;
    if (aChance(misspelt ? 0.3 : 0.08)) q = aPick([q.toUpperCase(), q + ' ', q[0].toUpperCase() + q.slice(1)]);
    const res = resultsFor(q);
    const click = res > 0 && aChance(0.58);
    const pos = click ? Math.min(res, aWeighted([1, 2, 3, 4, 5, 6, 7, 8], [50, 18, 11, 7, 5, 4, 3, 2])) : null;
    T_search.rows.push([++searchId, s.id, s.u.c.id, tsOf(t), q, res, click ? target.id : null, pos]);
    t += aInt(8, 50);
    if (res === 0 && aChance(0.6)) { // poprawione zapytanie zaraz po pustym wyniku
      const q2 = aChance(0.2) ? typo(word) : word; // czasem druga literówka
      const res2 = resultsFor(q2);
      const click2 = res2 > 0 && aChance(0.6);
      T_search.rows.push([++searchId, s.id, s.u.c.id, tsOf(t), q2, res2, click2 ? target.id : null, click2 ? Math.min(res2, aWeighted([1, 2, 3], [6, 2, 1])) : null]);
      t += aInt(8, 50);
    }
  }
}

// ---------- oceny produktów (z aplikacji, po zakupie)
const quality = new Map(products.map((p) => [p.id, 3.3 + appRand() * 1.5]));
const strawberries = products.filter((p) => p.name.startsWith('Truskawki 500 g'));
const commentsBy: Record<number, string[]> = {
  1: ['Nie polecam.', 'Zepsute po jednym dniu.', 'Szkoda pieniędzy.'],
  2: ['Słabo, spodziewałam się więcej.', 'Nie smakowało.', 'Mało świeże.'],
  3: ['W porządku.', 'Może być.', 'Bez szału, ale OK.'],
  4: ['Dobre, kupię znowu.', 'Smaczne.', 'Fajna cena.'],
  5: ['Rewelacja!', 'Najlepsze w okolicy.', 'Polecam całej rodzinie.'],
};
type Review = { p: Product; c: number; rating: number; d: number; comment: string | null };
const reviews: Review[] = [];
for (const r of receipts) {
  if (!r.card) continue;
  const u = appUserById.get(r.card.customer.id);
  if (!u || r.d * 86400 < u.installed) continue;
  for (const it of r.items) {
    if (!aChance(strawberries.includes(it.product) ? 0.7 : 0.2)) continue;
    const d = r.d + aInt(1, 10);
    if (d > TODAY) continue;
    let q = quality.get(it.product.id) ?? 4;
    if (strawberries.includes(it.product) && d >= day('2026-04-01')) q = 2.4;
    const rating = Math.max(1, Math.min(5, Math.round(q + (appRand() + appRand() - 1) * 1.6)));
    reviews.push({ p: it.product, c: u.c.id, rating, d, comment: aChance(0.45) ? aPick(commentsBy[rating]) : null });
  }
}
// brudne: ta sama ocena wysłana dwa razy (podwójne kliknięcie) i zmiana zdania po kilku dniach
for (const rv of reviews.filter(() => aChance(0.015))) reviews.push({ ...rv });
for (const rv of reviews.filter(() => aChance(0.01))) if (rv.d + 5 <= TODAY) reviews.push({ ...rv, d: rv.d + aInt(2, 5), rating: Math.max(1, rv.rating - 2), comment: 'Zmieniam ocenę.' });
reviews.sort((a, b) => a.d - b.d || a.c - b.c || a.p.id - b.p.id);
const T_reviews = table('product_reviews', ['review_id', 'product_id', 'customer_id', 'rating', 'reviewed_at', 'comment']);
reviews.forEach((rv, i) => T_reviews.rows.push([i + 1, rv.p.id, rv.c, rv.rating, fmt(rv.d), rv.comment]));

// ================================================================== zapis
const out: string[] = [
  '-- Wygenerowane automatycznie przez scripts/generate-seed.ts — nie edytuj ręcznie.',
  "-- „Dzisiaj” w świecie danych: 2026-06-30",
  '',
];
const insertOrder = ['categories', 'products', 'stores', 'employees', 'promotions', 'customers', 'loyalty_tiers', 'loyalty_cards', 'receipts', 'receipt_items', 'inventory_snapshots', 'suppliers', 'contracts', 'purchase_orders', 'deliveries', 'late_penalties', 'points_transactions', 'coupons', 'app_users', 'app_sessions', 'shake_plays', 'leaflets', 'leaflet_views', 'leaflet_clicks', 'coupon_offers', 'coupon_activations', 'vouchers', 'search_events', 'product_reviews'];
tables.sort((a, b) => insertOrder.indexOf(a.name) - insertOrder.indexOf(b.name));
for (const t of tables) {
  for (let i = 0; i < t.rows.length; i += 500) {
    const chunk = t.rows.slice(i, i + 500);
    out.push(`INSERT INTO ${t.name} (${t.cols.join(', ')}) VALUES\n` + chunk.map((r) => '(' + r.map(lit).join(',') + ')').join(',\n') + ';');
  }
}
out.push('ANALYZE;');
const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(here, '..', 'src', 'db', 'seed.sql'), out.join('\n') + '\n');
console.log(tables.map((t) => `${t.name}: ${t.rows.length}`).join('\n'));
