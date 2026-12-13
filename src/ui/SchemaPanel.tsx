import { useMemo, useState } from 'react';
import { AREAS, SCHEMA, type TableInfo } from '../db/schemaInfo';
import { Sprite } from './Sprite';

/** Tabele, które wskazują na daną tabelę (relacje „przychodzące”). */
function referencedBy(name: string): string[] {
  return SCHEMA.filter((t) => t.name !== name && t.columns.some((c) => c.fk?.table === name)).map((t) => t.name);
}

export function SchemaPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();
  const tables = useMemo(
    () => SCHEMA.filter((t) => !q || t.name.includes(q) || t.description.toLowerCase().includes(q) || t.columns.some((c) => c.name.includes(q))),
    [q],
  );

  const jump = (name: string) => {
    setExpanded((e) => ({ ...e, [name]: true }));
    requestAnimationFrame(() => document.getElementById(`schema-${name}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const isOpen = (t: TableInfo) => expanded[t.name] ?? !!q;

  return (
    <aside className={`schema-panel ${open ? 'open' : ''}`} aria-hidden={!open} aria-label="Schemat bazy">
      <header className="schema-head">
        <h2>Schemat bazy</h2>
        <button className="btn btn-small" onClick={onClose} aria-label="Zamknij schemat">✕</button>
      </header>
      <input
        className="input"
        placeholder="Szukaj tabeli lub kolumny…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Szukaj w schemacie"
      />
      <div className="schema-actions">
        <button className="link-btn" onClick={() => setExpanded(Object.fromEntries(SCHEMA.map((t) => [t.name, true])))}>rozwiń wszystko</button>
        <button className="link-btn" onClick={() => setExpanded(Object.fromEntries(SCHEMA.map((t) => [t.name, false])))}>zwiń</button>
      </div>
      <p className="legend small">
        <span className="pk">PK</span> klucz główny · <span className="fk">→</span> klucz obcy · <span className="nullable">?</span> może być NULL
      </p>
      <div className="schema-scroll">
        {(Object.keys(AREAS) as TableInfo['area'][]).map((area) => {
          const list = tables.filter((t) => t.area === area);
          if (!list.length) return null;
          return (
            <div key={area} className="schema-area">
              <h3>
                <Sprite name={AREAS[area].sprite} size={20} /> {AREAS[area].label}
              </h3>
              {list.map((t) => {
                const refs = referencedBy(t.name);
                return (
                  <div key={t.name} id={`schema-${t.name}`} className="schema-table">
                    <button className="schema-table-name" onClick={() => setExpanded((e) => ({ ...e, [t.name]: !isOpen(t) }))} aria-expanded={isOpen(t)}>
                      <span>{isOpen(t) ? '▾' : '▸'} {t.name}</span>
                      <span className="muted small">{t.columns.length} kol.</span>
                    </button>
                    {isOpen(t) && (
                      <div className="schema-table-body">
                        <p className="small muted">{t.description}</p>
                        <ul className="schema-cols">
                          {t.columns.map((c) => (
                            <li key={c.name} className={q && c.name.includes(q) ? 'hit' : ''}>
                              <span className="col-name">
                                {c.pk && <span className="pk">PK</span>}
                                {c.name}
                                {c.nullable && <span className="nullable" title="może być NULL">?</span>}
                              </span>
                              <span className="col-type">{c.type}</span>
                              {c.fk && (
                                <button className="fk-link" onClick={() => jump(c.fk!.table)} title={c.fk.note}>
                                  → {c.fk.table}.{c.fk.column}{c.fk.note ? ' *' : ''}
                                </button>
                              )}
                              {c.note && <span className="col-note">{c.note}</span>}
                            </li>
                          ))}
                        </ul>
                        {refs.length > 0 && (
                          <p className="small refs">
                            ← wskazują tu:{' '}
                            {refs.map((r, i) => (
                              <span key={r}>
                                {i > 0 && ', '}
                                <button className="fk-link" onClick={() => jump(r)}>{r}</button>
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
