import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createSeededDb } from './helpers/db';
import { SCHEMA } from '../src/db/schemaInfo';

let db: PGlite;
beforeAll(async () => {
  db = await createSeededDb();
});
afterAll(async () => {
  await db.close();
});

describe('opis schematu w panelu zgadza się z bazą', () => {
  it('te same tabele i kolumny w tej samej kolejności', async () => {
    const r = await db.query<{ table_name: string; column_name: string; is_nullable: string }>(
      `SELECT table_name, column_name, is_nullable FROM information_schema.columns
       WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`,
    );
    const actual = new Map<string, string[]>();
    const nullable = new Set<string>();
    for (const row of r.rows) {
      actual.set(row.table_name, [...(actual.get(row.table_name) ?? []), row.column_name]);
      if (row.is_nullable === 'YES') nullable.add(`${row.table_name}.${row.column_name}`);
    }
    expect([...actual.keys()].sort()).toEqual(SCHEMA.map((t) => t.name).sort());
    for (const t of SCHEMA) {
      expect(t.columns.map((c) => c.name), t.name).toEqual(actual.get(t.name));
      for (const c of t.columns) expect(!!c.nullable, `${t.name}.${c.name} nullable`).toBe(nullable.has(`${t.name}.${c.name}`));
    }
  });

  it('każda tabela ma dane', async () => {
    for (const t of SCHEMA) {
      const r = await db.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${t.name}`);
      expect(r.rows[0].n, t.name).toBeGreaterThan(0);
    }
  });

  it('celowe „brudne” przypadki są obecne', async () => {
    const one = async (sql: string) => Number(Object.values((await db.query<Record<string, unknown>>(sql)).rows[0])[0]);
    expect(await one('SELECT COUNT(*) FROM products WHERE category_id IS NULL')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM (SELECT LOWER(TRIM(email)) FROM customers WHERE email IS NOT NULL GROUP BY 1 HAVING COUNT(*) > 1) d')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM customers c WHERE NOT EXISTS (SELECT 1 FROM loyalty_cards k WHERE k.customer_id = c.customer_id)')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM loyalty_cards k WHERE NOT EXISTS (SELECT 1 FROM receipts r WHERE r.card_id = k.card_id)')).toBeGreaterThan(0);
    expect(await one("SELECT COUNT(*) FROM purchase_orders po JOIN contracts c USING (contract_id) WHERE po.ordered_at > c.valid_to")).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM purchase_orders po JOIN (SELECT po_id, SUM(qty_delivered) q FROM deliveries GROUP BY po_id) d USING (po_id) WHERE d.q <> po.qty_ordered')).toBeGreaterThan(0);
    expect(await one("SELECT COUNT(*) FROM purchase_orders po WHERE status = 'zrealizowane' AND NOT EXISTS (SELECT 1 FROM deliveries d WHERE d.po_id = po.po_id)")).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM (SELECT receipt_id, product_id FROM receipt_items GROUP BY 1, 2 HAVING COUNT(*) > 1) d')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM receipts r WHERE total_amount <> (SELECT ROUND(SUM(quantity * unit_price - discount_amount), 2) FROM receipt_items i WHERE i.receipt_id = r.receipt_id)')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM points_transactions t WHERE receipt_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.receipt_id = t.receipt_id)')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM coupons c JOIN receipts r ON r.receipt_id = c.used_receipt_id WHERE r.issued_at::date > c.valid_until')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM receipts r JOIN loyalty_cards k USING (card_id) WHERE k.blocked_at IS NOT NULL AND r.issued_at::date > k.blocked_at')).toBeGreaterThan(0);
    // aplikacja mobilna
    expect(await one('SELECT COUNT(*) FROM (SELECT customer_id, started_at FROM app_sessions GROUP BY 1, 2 HAVING COUNT(*) > 1) d')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM leaflet_views v JOIN leaflets l USING (leaflet_id) WHERE v.pages_viewed > l.pages')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM (SELECT customer_id, played_at::date FROM shake_plays GROUP BY 1, 2 HAVING COUNT(*) > 1) d')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM vouchers v JOIN receipts r ON r.receipt_id = v.redeemed_receipt_id WHERE r.issued_at::date > v.valid_until')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM (SELECT customer_id, product_id FROM product_reviews GROUP BY 1, 2 HAVING COUNT(*) > 1) d')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM search_events WHERE results_count = 0')).toBeGreaterThan(0);
    expect(await one('SELECT COUNT(*) FROM search_events WHERE query <> LOWER(TRIM(query))')).toBeGreaterThan(0);
  });
});
