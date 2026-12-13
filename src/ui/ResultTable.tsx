import type { QueryError, QueryResult, RunResponse } from '../engine/types';
import { PG } from '../engine/types';

const MAX_ROWS = 200;

const display = (v: string | null, typeId: number) => {
  if (v === null) return <span className="null">NULL</span>;
  if (typeId === PG.BOOL) return v === 't' ? 'true' : 'false';
  if (v === '') return <span className="null">(pusty tekst)</span>;
  return v;
};

export function DataTable({ result, highlight, maxRows = MAX_ROWS }: { result: QueryResult; highlight?: 'missing' | 'extra'; maxRows?: number }) {
  const rows = result.rows.slice(0, maxRows);
  return (
    <div className={`table-wrap ${highlight ? 'table-' + highlight : ''}`}>
      <table className="data-table">
        <thead>
          <tr>
            {result.columns.map((c, i) => <th key={i}>{c.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((v, ci) => <td key={ci} className={result.columns[ci] && isNumeric(result.columns[ci].typeId) ? 'num' : ''}>{display(v, result.columns[ci]?.typeId ?? 25)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {result.rows.length > maxRows && <p className="muted small">Pokazano {maxRows} z {result.rows.length} wierszy.</p>}
    </div>
  );
}

const isNumeric = (t: number) => [PG.INT2, PG.INT4, PG.INT8, PG.NUMERIC, PG.FLOAT4, PG.FLOAT8].includes(t as never);

export function ErrorBox({ error, sql }: { error: QueryError; sql?: string }) {
  let context: string | null = null;
  if (sql && error.position) {
    const p = error.position - 1;
    context = sql.slice(Math.max(0, p - 25), p) + '⟦' + sql.slice(p, p + 15) + '⟧';
  }
  return (
    <div className="error-box" role="alert">
      <p className="error-title">✖ Błąd</p>
      {error.explanation && <p>{error.explanation}</p>}
      <p className="mono small">{error.message}</p>
      {context && <p className="mono small muted">w okolicy: {context.replace(/\s+/g, ' ')}</p>}
      {error.hint && <p className="small">Podpowiedź Postgresa: {error.hint}</p>}
    </div>
  );
}

export function RunOutput({ response, sql }: { response: RunResponse | null; sql?: string }) {
  if (!response) return null;
  if (!response.ok) return <ErrorBox error={response.error} sql={sql} />;
  const r = response.result;
  if (!r || r.columns.length === 0) {
    return <p className="muted">Wykonano ({response.ms} ms){r?.affectedRows !== undefined ? `, zmienione wiersze: ${r.affectedRows}` : ''}.</p>;
  }
  return (
    <div className="run-output">
      <p className="muted small">
        {r.rows.length} {plural(r.rows.length, 'wiersz', 'wiersze', 'wierszy')} · {response.ms} ms
      </p>
      <DataTable result={r} />
    </div>
  );
}

export function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}
