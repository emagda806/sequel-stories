import { Fragment, type ReactNode } from 'react';

/** Formatuje `kod` i **pogrubienie**; puste linie dzielą akapity, linie z „• ” to lista. */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('`')) out.push(<code key={`${keyBase}-${i++}`} className="inline-code">{tok.slice(1, -1)}</code>);
    else out.push(<strong key={`${keyBase}-${i++}`}>{tok.slice(2, -2)}</strong>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function RichText({ text, as = 'div' }: { text: string; as?: 'div' | 'span' }) {
  if (as === 'span') return <span>{inline(text, 's')}</span>;
  const paragraphs = text.split(/\n\s*\n/);
  return (
    <div className="rich">
      {paragraphs.map((p, pi) => {
        const lines = p.split('\n');
        if (lines.every((l) => l.trim().startsWith('• '))) {
          return (
            <ul key={pi}>
              {lines.map((l, li) => <li key={li}>{inline(l.trim().slice(2), `${pi}-${li}`)}</li>)}
            </ul>
          );
        }
        return (
          <p key={pi}>
            {lines.map((l, li) => (
              <Fragment key={li}>
                {li > 0 && <br />}
                {inline(l, `${pi}-${li}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
