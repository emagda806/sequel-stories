import '../styles/floor2.css';
import { useState } from 'react';
import type { ChoiceQuestion } from '../content/types';
import { checkAnswer } from '../engine/quiz';
import { useLocalState } from '../ui/hooks';
import { Mascot } from '../ui/Mascot';
import { RichText } from '../ui/RichText';
import { ChoiceInput } from './QuizView';
import { DAX_BASE, DAX_NOTES } from '../content/dax';

/** Zapamiętana odpowiedź na pytanie przy zadaniu (localStorage); null = jeszcze bez odpowiedzi. */
export function useProblemAnswer(q: ChoiceQuestion | undefined): [number[] | null, (a: number[]) => void] {
  const [raw, setRaw] = useLocalState(`sequel-stories:pq:${q?.id ?? '-'}`, '');
  return [raw ? (JSON.parse(raw) as number[]) : null, (a) => setRaw(JSON.stringify(a))];
}

/**
 * Pytanie wyboru przy zadaniu („Najpierw definicja” / „Co z tego wynika?”). Nie wpływa na XP.
 */
export function ProblemChoice({ q, label, saved, onSave }: { q: ChoiceQuestion; label: string; saved: number[] | null; onSave: (a: number[]) => void }) {
  const [draft, setDraft] = useState<number[]>([]);
  const revealed = saved !== null;
  const correct = revealed && checkAnswer(q, { kind: 'choice', selected: saved });
  return (
    <div className="question problem-question">
      <p className="q-kind">{label}</p>
      <div className="q-prompt"><RichText text={q.prompt} /></div>
      {q.sql && <pre className="code-block">{q.sql}</pre>}
      <ChoiceInput q={q} answer={saved ?? draft} setAnswer={setDraft} revealed={revealed} />
      {revealed ? (
        <div className="quiz-feedback">
          <Mascot mood={correct ? 'cheer' : 'think'}>
            <p className="bubble-title">{correct ? '✔ Dokładnie tak.' : '✖ Nie tym razem — zobacz dlaczego.'}</p>
            <RichText text={q.explanation} />
          </Mascot>
        </div>
      ) : (
        <div className="row">
          <button className="btn btn-accent" disabled={!draft.length} onClick={() => onSave(draft)}>Sprawdź</button>
        </div>
      )}
    </div>
  );
}

/** „To samo w DAX”: odpowiednik rozwiązania w Power BI (pomost SQL → BI). Zwinięte, żeby nie przytłaczać. */
export function DaxNoteView({ problemId }: { problemId: string }) {
  const n = DAX_NOTES[problemId];
  if (!n) return null;
  return (
    <details className="dax-note">
      <summary>To samo w DAX (Power BI)</summary>
      <pre className="code-block">{n.code}</pre>
      <RichText text={n.note} />
      <p className="dax-model">Model: tabele jak w bazie, tabela dat 'Calendar', miary bazowe:</p>
      <pre className="code-block dax-base">{DAX_BASE}</pre>
    </details>
  );
}
