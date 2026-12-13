import { useState } from 'react';
import type { CardBlock, Lesson } from '../content/types';
import type { RunResponse } from '../engine/types';
import { markCardRead } from '../state/progress';
import { useRunner } from '../ui/hooks';
import { sqlMode } from '../engine/runPlan';
import { RichText } from '../ui/RichText';
import { RunOutput } from '../ui/ResultTable';
import { href, navigate } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { SqlEditor } from '../ui/SqlEditor';

function Example({ block }: { block: Extract<CardBlock, { kind: 'example' }> }) {
  const [sql, setSql] = useState(block.sql);
  const [out, setOut] = useState<RunResponse | null>(null);
  const { run, running } = useRunner();
  const exec = async () => setOut(await run(sql, { mode: sqlMode(sql) }));
  return (
    <div className="card-example">
      {block.title && <h4>{block.title}</h4>}
      <SqlEditor value={sql} onChange={setSql} onRun={exec} minHeight={60} ariaLabel={`Przykład: ${block.title ?? 'zapytanie'}`} />
      <div className="row">
        <button className="btn btn-accent btn-small" onClick={exec} disabled={running}>{running ? '…' : '▶ Uruchom'}</button>
        {sql !== block.sql && <button className="btn btn-small" onClick={() => setSql(block.sql)}>↺ Przywróć</button>}
        <span className="muted small">Możesz edytować przykład · Ctrl/⌘+Enter</span>
      </div>
      {block.note && <div className="note"><RichText text={block.note} /></div>}
      {out && <RunOutput response={out} sql={sql} />}
    </div>
  );
}

function Block({ block }: { block: CardBlock }) {
  switch (block.kind) {
    case 'text':
      return <RichText text={block.text} />;
    case 'syntax':
      return <pre className="syntax-block" aria-label="Składnia">{block.code}</pre>;
    case 'example':
      return <Example block={block} />;
    case 'why':
      return (
        <div className="callout callout-why">
          <p className="callout-title"><Sprite name="sparkle" size={22} /> {block.title ?? 'Dlaczego tak działa?'}</p>
          <RichText text={block.text} />
        </div>
      );
    case 'pitfall':
      return (
        <div className="callout callout-pitfall">
          <p className="callout-title"><Sprite name="lemon" size={22} /> Pułapka</p>
          <RichText text={block.text} />
        </div>
      );
    case 'table':
      return (
        <div className="table-wrap">
          <table className="data-table ref-table">
            <thead><tr>{block.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{block.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><RichText as="span" text={c.includes('`') || j > 0 ? c : '`' + c + '`'} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}

export function CardView({ lesson }: { lesson: Lesson }) {
  return (
    <article className="card-view">
      <div className="card-intro"><RichText text={lesson.card.intro} /></div>
      {lesson.card.blocks.map((b, i) => <Block key={i} block={b} />)}
      <div className="card-footer">
        <button
          className="btn btn-accent"
          onClick={() => {
            markCardRead(lesson.id);
            navigate({ name: 'lesson', lessonId: lesson.id, tab: 'quiz' });
          }}
        >
          Przeczytane — do quizu ▶
        </button>
        <a className="btn" href={href({ name: 'console' })}>Poćwicz w konsoli</a>
      </div>
    </article>
  );
}
