import { useMemo, useState } from 'react';
import type { Answer, BugQuestion, ChoiceQuestion, GapQuestion, Lesson, OrderQuestion, Question } from '../content/types';
import { QUIZ_PASS_RATIO } from '../content/types';
import { checkAnswer, quizScore, seededShuffle, shuffleUnlike } from '../engine/quiz';
import { recordQuiz, useProgress, XP } from '../state/progress';
import { RichText } from '../ui/RichText';
import { navigate } from '../ui/router';
import { Burst } from '../ui/Burst';
import { Mascot } from '../ui/Mascot';
import { InterviewTag } from '../ui/InterviewTag';

export const KIND_LABEL: Record<Question['kind'], string> = {
  choice: 'Wybór',
  gap: 'Uzupełnij lukę',
  order: 'Ułóż w kolejności',
  bug: 'Znajdź błąd',
};

function MiniTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <table className="data-table mini">
      <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

/** Tasowanie: w lekcji stałe ziarno, w powtórkach (`reshuffle`) inna kolejność niż w lekcji. */
const shuffle = <T,>(items: readonly T[], lessonSeed: string, reshuffle?: string) =>
  reshuffle ? shuffleUnlike(items, lessonSeed + ':' + reshuffle, lessonSeed) : seededShuffle(items, lessonSeed);

// ------------------------------------------------------------------ wybór
export function ChoiceInput({ q, answer, setAnswer, revealed, reshuffle }: { q: ChoiceQuestion; answer: number[]; setAnswer: (a: number[]) => void; revealed: boolean; reshuffle?: string }) {
  // kolejność opcji tasowana (deterministycznie), żeby poprawna odpowiedź nie była zawsze pierwsza
  const display = useMemo(() => shuffle(q.options.map((_, i) => i), q.id + ':opts', reshuffle), [q, reshuffle]);
  return (
    <div className="options" role={q.multiple ? 'group' : 'radiogroup'}>
      {q.multiple && !revealed && <p className="muted small">Zaznacz wszystkie poprawne odpowiedzi.</p>}
      {display.map((i) => {
        const o = q.options[i];
        const selected = answer.includes(i);
        const cls = revealed ? (o.correct ? 'opt-correct' : selected ? 'opt-wrong' : 'opt-neutral') : selected ? 'opt-selected' : '';
        return (
          <div key={i} className={`option ${cls}`}>
            <button
              className="option-btn"
              disabled={revealed}
              aria-pressed={selected}
              onClick={() => setAnswer(q.multiple ? (selected ? answer.filter((x) => x !== i) : [...answer, i]) : [i])}
            >
              <span className="option-mark">{q.multiple ? (selected ? '☑' : '☐') : selected ? '◉' : '○'}</span>
              <span className="option-text">
                {o.text && <RichText as="span" text={o.text} />}
                {o.table && <MiniTable headers={o.table.headers} rows={o.table.rows} />}
              </span>
            </button>
            {revealed && (o.correct || selected) && (
              <div className="option-why">
                {o.correct ? '✔ ' : '✖ '}
                <RichText as="span" text={o.why} />
              </div>
            )}
            {revealed && !o.correct && !selected && (
              <div className="option-why muted">
                <strong>Dlaczego nie: </strong>
                <RichText as="span" text={o.why} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ luki
export function GapInput({ q, values, setValues, revealed, reshuffle }: { q: GapQuestion; values: string[]; setValues: (v: string[]) => void; revealed: boolean; reshuffle?: string }) {
  const parts = q.template.split(/(\{\{\d+\}\})/);
  return (
    <>
      <pre className="code-block gap-code">
        {parts.map((part, i) => {
          const m = part.match(/^\{\{(\d+)\}\}$/);
          if (!m) return <span key={i}>{part}</span>;
          const gi = Number(m[1]);
          const gap = q.gaps[gi];
          const val = values[gi] ?? '';
          const ok = revealed && val.toUpperCase() === gap.answer.toUpperCase();
          return (
            <select
              key={i}
              className={`gap-select ${revealed ? (ok ? 'gap-ok' : 'gap-bad') : ''}`}
              value={val}
              disabled={revealed}
              aria-label={`Luka ${gi + 1}`}
              onChange={(e) => {
                const nv = [...values];
                nv[gi] = e.target.value;
                setValues(nv);
              }}
            >
              <option value="">___</option>
              {shuffle(gap.options, q.id + gi, reshuffle).map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          );
        })}
      </pre>
      {revealed && (
        <ul className="gap-feedback">
          {q.gaps.map((g, i) => {
            const val = values[i] ?? '';
            const ok = val.toUpperCase() === g.answer.toUpperCase();
            return (
              <li key={i} className={ok ? 'ok' : 'bad'}>
                Luka {i + 1}: {ok ? '✔' : '✖'} <code className="inline-code">{g.answer}</code>
                {!ok && val && g.why?.[val] && <> — wybrałaś <code className="inline-code">{val}</code>: <RichText as="span" text={g.why[val]} /></>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ------------------------------------------------------------------ kolejność
export function OrderInput({ q, order, setOrder, revealed, reshuffle }: { q: OrderQuestion; order: number[]; setOrder: (o: number[]) => void; revealed: boolean; reshuffle?: string }) {
  const pool = useMemo(() => shuffle(q.items.map((_, i) => i), q.id, reshuffle), [q, reshuffle]);
  const remaining = pool.filter((i) => !order.includes(i));
  return (
    <div className="order-q">
      <div className="order-built" aria-label="Twoja kolejność">
        {order.length === 0 && <p className="muted small">Klikaj fragmenty poniżej w odpowiedniej kolejności.</p>}
        {order.map((idx, pos) => {
          const ok = revealed && q.items[idx] === q.items[pos];
          return (
            <button key={idx} className={`order-chip placed ${revealed ? (ok ? 'chip-ok' : 'chip-bad') : ''}`} disabled={revealed} onClick={() => setOrder(order.filter((x) => x !== idx))} title="Kliknij, aby cofnąć">
              <span className="chip-pos">{pos + 1}</span> <code>{q.items[idx]}</code>
            </button>
          );
        })}
      </div>
      {!revealed && (
        <div className="order-pool" aria-label="Fragmenty do ułożenia">
          {remaining.map((idx) => (
            <button key={idx} className="order-chip" onClick={() => setOrder([...order, idx])}>
              <code>{q.items[idx]}</code>
            </button>
          ))}
        </div>
      )}
      {revealed && (
        <>
          <p className="small muted">Poprawna kolejność:</p>
          <pre className="code-block">{q.items.join('\n')}</pre>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ znajdź błąd
export function BugInput({ q, index, setIndex, revealed }: { q: BugQuestion; index: number | null; setIndex: (i: number) => void; revealed: boolean }) {
  return (
    <>
      <pre className="code-block bug-code">
        {q.fragments.map((f, i) => {
          const lead = f.match(/^\s*/)?.[0] ?? '';
          const cls = revealed ? (i === q.bugIndex ? 'frag-bug' : i === index ? 'frag-wrong' : '') : i === index ? 'frag-selected' : '';
          return (
            <span key={i}>
              {lead}
              <button className={`frag ${cls}`} disabled={revealed} onClick={() => setIndex(i)} aria-pressed={i === index}>
                {f.slice(lead.length)}
              </button>
            </span>
          );
        })}
      </pre>
      {revealed && index !== null && index !== q.bugIndex && q.fragmentWhy?.[index] && (
        <p className="small">Wskazany fragment: <RichText as="span" text={q.fragmentWhy[index]} /></p>
      )}
      {revealed && (
        <>
          <p className="small muted">Poprawione zapytanie:</p>
          <pre className="code-block">{q.fixedSql}</pre>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ quiz
export type Draft = { choice: number[]; gap: string[]; order: number[]; bug: number | null };
export const emptyDraft = (): Draft => ({ choice: [], gap: [], order: [], bug: null });

export function toAnswer(q: Question, d: Draft): Answer | null {
  switch (q.kind) {
    case 'choice': return d.choice.length ? { kind: 'choice', selected: d.choice } : null;
    case 'gap': return q.gaps.every((_, i) => d.gap[i]) ? { kind: 'gap', values: d.gap } : null;
    case 'order': return d.order.length === q.items.length ? { kind: 'order', order: d.order } : null;
    case 'bug': return d.bug !== null ? { kind: 'bug', index: d.bug } : null;
  }
}

/** Komentarze Tosi — znak ✔/✖ zostaje, żeby wynik nie zależał tylko od koloru. */
const CHEERS = ['✔ Dobrze! Tak trzymać!', '✔ Brawo, dokładnie tak!', '✔ Super, to się zgadza!'];
const OOPS = ['✖ Ojej, nie tym razem.', '✖ Prawie… zerknij, dlaczego.', '✖ Ups! Zobaczmy, co tu się dzieje.'];

export function QuizView({ lesson }: { lesson: Lesson }) {
  const progress = useProgress();
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState<null | { firstPass: boolean }>(null);
  const prev = progress.quizzes[lesson.id];
  const q = lesson.quiz[index];

  const restart = () => { setIndex(0); setDraft(emptyDraft()); setRevealed(false); setResults([]); setFinished(null); };

  if (finished) {
    const s = quizScore(results);
    return (
      <div className={`quiz-summary ${s.passed ? 'passed' : 'failed'}`}>
        <h2 className="pixel-title">{s.passed ? 'Quiz zaliczony!' : 'Jeszcze nie tym razem'}</h2>
        <p className="big">{s.correct} / {s.total} ({Math.round((s.correct / s.total) * 100)}%)</p>
        <div className="quiz-feedback">
          {s.passed && <Burst />}
          <Mascot mood={s.passed ? 'cheer' : 'think'} live>
            <p>
              {s.passed
                ? finished.firstPass ? `Świetnie Ci poszło! +${XP.quiz} XP i zadania na prawdziwej bazie są odblokowane.` : 'Zadania są odblokowane — możesz od razu do nich wrócić.'
                : `Do zaliczenia potrzeba ${Math.ceil(QUIZ_PASS_RATIO * s.total)} poprawnych odpowiedzi. Zajrzyjmy jeszcze raz do karty składni i spróbujmy ponownie.`}
            </p>
          </Mascot>
        </div>
        <div className="row center">
          {s.passed || prev?.passed ? (
            <button className="btn btn-accent" onClick={() => navigate({ name: 'lesson', lessonId: lesson.id, tab: 'zadania' })}>Do zadań ▶</button>
          ) : (
            <button className="btn" onClick={() => navigate({ name: 'lesson', lessonId: lesson.id, tab: 'karta' })}>◀ Karta składni</button>
          )}
          <button className="btn" onClick={restart}>↺ Powtórz quiz</button>
        </div>
      </div>
    );
  }

  const answer = toAnswer(q, draft);
  const correct = revealed && answer ? checkAnswer(q, answer) : false;

  const submit = () => {
    if (!answer) return;
    setResults((r) => [...r, checkAnswer(q, answer)]);
    setRevealed(true);
  };
  const next = () => {
    if (index + 1 >= lesson.quiz.length) {
      const s = quizScore(results);
      const firstPass = s.passed && !prev?.passed;
      recordQuiz(lesson.id, s.correct / s.total, s.passed);
      setFinished({ firstPass });
      return;
    }
    setIndex(index + 1);
    setDraft(emptyDraft());
    setRevealed(false);
  };

  return (
    <div className="quiz-view">
      <div className="quiz-progress" aria-label={`Pytanie ${index + 1} z ${lesson.quiz.length}`}>
        {lesson.quiz.map((_, i) => (
          <span key={i} className={`dot ${i < results.length ? (results[i] ? 'dot-ok' : 'dot-bad') : i === index ? 'dot-current' : ''}`} />
        ))}
        {prev && <span className="muted small">najlepszy wynik: {Math.round(prev.best * 100)}%</span>}
      </div>

      <div className="question">
        <p className="q-kind">{KIND_LABEL[q.kind]} · pytanie {index + 1}/{lesson.quiz.length}</p>
        <InterviewTag id={q.id} />
        <div className="q-prompt"><RichText text={q.prompt} /></div>
        {q.sql && <pre className="code-block">{q.sql}</pre>}

        {q.kind === 'choice' && <ChoiceInput q={q} answer={draft.choice} setAnswer={(choice) => setDraft({ ...draft, choice })} revealed={revealed} />}
        {q.kind === 'gap' && <GapInput q={q} values={draft.gap} setValues={(gap) => setDraft({ ...draft, gap })} revealed={revealed} />}
        {q.kind === 'order' && <OrderInput q={q} order={draft.order} setOrder={(order) => setDraft({ ...draft, order })} revealed={revealed} />}
        {q.kind === 'bug' && <BugInput q={q} index={draft.bug} setIndex={(bug) => setDraft({ ...draft, bug })} revealed={revealed} />}
      </div>

      {revealed && (
        <div key={`fb-${index}`} className="quiz-feedback">
          {correct && <Burst />}
          <Mascot mood={correct ? 'cheer' : 'oops'} live>
            <p className="bubble-title">{correct ? CHEERS[index % CHEERS.length] : OOPS[index % OOPS.length]}</p>
            <RichText text={q.explanation} />
          </Mascot>
        </div>
      )}

      <div className="row">
        {!revealed ? (
          <button className="btn btn-accent" onClick={submit} disabled={!answer}>Sprawdź</button>
        ) : (
          <button className="btn btn-accent" onClick={next} autoFocus>{index + 1 >= lesson.quiz.length ? 'Wynik ▶' : 'Dalej ▶'}</button>
        )}
        {!revealed && q.kind === 'order' && draft.order.length > 0 && <button className="btn" onClick={() => setDraft({ ...draft, order: [] })}>↺ Od nowa</button>}
      </div>
    </div>
  );
}
