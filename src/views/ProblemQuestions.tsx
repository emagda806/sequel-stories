import '../styles/floor2.css';
import { useState } from 'react';
import type { ChoiceQuestion } from '../content/types';
import { checkAnswer } from '../engine/quiz';
import { useLocalState } from '../ui/hooks';
import { Mascot } from '../ui/Mascot';
import { RichText } from '../ui/RichText';
import { ChoiceInput } from './QuizView';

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
