import { useEffect, useState } from 'react';
import type { Problem } from '../content/types';
import { compareResults, type CompareOutcome } from '../engine/compare';
import { problemTables } from '../engine/problemTables';
import { SCHEMA } from '../db/schemaInfo';
import type { QueryResult, RunResponse } from '../engine/types';
import { db } from '../db/client';
import { problemMode } from '../engine/runPlan';
import { PATHS } from '../content/paths';
import { getProgress, pathComplete, patchProblem, problemXp, recordHint, useProgress, XP } from '../state/progress';
import { navigate } from '../ui/router';
import { useLocalState, useRunner } from '../ui/hooks';
import { RichText } from '../ui/RichText';
import { DataTable, ErrorBox, plural, RunOutput } from '../ui/ResultTable';
import { Burst } from '../ui/Burst';
import { Mascot, MascotSprite, type MascotMood } from '../ui/Mascot';
import { Sprite } from '../ui/Sprite';
import { SqlEditor } from '../ui/SqlEditor';
import { DaxNoteView, ProblemChoice, useProblemAnswer } from './ProblemQuestions';
import { InterviewTag } from '../ui/InterviewTag';

/** Po tylu nieudanych sprawdzeniach można odsłonić rozwiązanie. */
export const ATTEMPTS_FOR_SOLUTION = 3;

const expectedCache = new Map<string, QueryResult>();
export async function expectedFor(p: Problem): Promise<QueryResult | null> {
  const cached = expectedCache.get(p.id);
  if (cached) return cached;
  const r = await db.run(p.solution, problemMode(p), p.check);
  if (!r.ok || !r.result) return null;
  expectedCache.set(p.id, r.result);
  return r.result;
}

export type Verdict = { response: RunResponse; outcome: CompareOutcome | null; expected: QueryResult | null };

/** Krótki komentarz Tosi nad szczegółami werdyktu. */
export function verdictComment(v: Verdict): { mood: MascotMood; text: string } | null {
  if (!v.response.ok) return { mood: 'oops', text: 'Baza nie zrozumiała tego zapytania. Komunikat poniżej podpowie, gdzie szukać.' };
  const o = v.outcome;
  if (!o || o.ok) return null;
  switch (o.kind) {
    case 'no-result': return { mood: 'think', text: 'Potrzebuję tabelki z wynikami — zacznij od SELECT.' };
    case 'columns': return { mood: 'oops', text: 'Ups, tabelka ma inny kształt. Policzmy kolumny jeszcze raz.' };
    case 'order': return { mood: 'think', text: 'Prawie! Towar się zgadza, tylko stoi w złej kolejności na półce.' };
    case 'rows': return { mood: 'oops', text: 'Coś się nie zgadza na paragonie. Sprawdź poniżej, których wierszy brakuje, a których jest za dużo.' };
  }
}

export function VerdictView({ v, sql }: { v: Verdict; sql: string }) {
  if (!v.response.ok) return <ErrorBox error={v.response.error} sql={sql} />;
  const o = v.outcome;
  if (!o) return <p>Nie udało się wczytać rozwiązania wzorcowego.</p>;
  if (o.ok) return null;
  const exp = v.expected!;
  const asResult = (rows: (string | null)[][]): QueryResult => ({ columns: exp.columns, rows });
  switch (o.kind) {
    case 'no-result':
      return <div className="verdict verdict-bad"><p>Zapytanie nie zwróciło tabeli wyników. Zadanie wymaga zapytania <code className="inline-code">SELECT</code>.</p></div>;
    case 'columns':
      return (
        <div className="verdict verdict-bad">
          <p className="verdict-title">✖ Zła liczba kolumn</p>
          <p>
            Twoje zapytanie zwraca <strong>{o.actual}</strong> {plural(o.actual, 'kolumnę', 'kolumny', 'kolumn')}, a oczekiwane jest <strong>{o.expected}</strong>:{' '}
            {o.expectedNames.map((n, i) => <span key={i}>{i > 0 && ', '}<code className="inline-code">{n}</code></span>)} (w tej kolejności; nazwy kolumn nie muszą się zgadzać).
          </p>
        </div>
      );
    case 'order':
      return (
        <div className="verdict verdict-warn">
          <p className="verdict-title">≈ Prawie! Wiersze się zgadzają, ale kolejność nie</p>
          <p>Pierwsza różnica w wierszu nr <strong>{o.firstMismatch + 1}</strong>. Sprawdź <code className="inline-code">ORDER BY</code> — kierunek, kolumny i rozstrzyganie remisów.</p>
        </div>
      );
    case 'rows':
      return (
        <div className="verdict verdict-bad">
          <p className="verdict-title">✖ Wynik różni się od oczekiwanego</p>
          <p className="muted small">Liczby porównuję z dokładnością do 2 miejsc po przecinku; nazwy kolumn nie mają znaczenia, ich kolejność — tak.</p>
          {o.missingCount > 0 && (
            <div className="diff diff-missing">
              <p><strong>Brakujące wiersze ({o.missingCount})</strong> — są w oczekiwanym wyniku, nie ma ich u Ciebie{o.missingCount > o.missing.length ? ` (pokazano ${o.missing.length})` : ''}:</p>
              <DataTable result={asResult(o.missing)} highlight="missing" />
            </div>
          )}
          {o.extraCount > 0 && (
            <div className="diff diff-extra">
              <p><strong>Nadmiarowe wiersze ({o.extraCount})</strong> — są u Ciebie, a nie powinno ich być{o.extraCount > o.extra.length ? ` (pokazano ${o.extra.length})` : ''}:</p>
              <DataTable result={asResult(o.extra)} highlight="extra" />
            </div>
          )}
        </div>
      );
  }
}

export function ProblemSolver({ problem, nextHref }: { problem: Problem; nextHref?: string }) {
  const progress = useProgress();
  const pp = progress.problems[problem.id];
  const attempts = pp?.attempts ?? 0;
  const [sql, setSql] = useLocalState(`sequel-stories:draft:${problem.id}`, problem.starter ?? '-- Napisz zapytanie tutaj\n');
  const [runOut, setRunOut] = useState<RunResponse | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [justSolved, setJustSolved] = useState<number | null>(null);
  const [expectedCols, setExpectedCols] = useState<string[] | null>(null);
  const { run, running } = useRunner(problemMode(problem));
  const [defAnswer, saveDef] = useProblemAnswer(problem.definition);
  const [insightAnswer, saveInsight] = useProblemAnswer(problem.insight);
  const needsDefinition = !!problem.definition && defAnswer === null;

  useEffect(() => {
    setRunOut(null);
    setVerdict(null);
    setShowSolution(false);
    setJustSolved(null);
    setHintsShown(0);
    let cancelled = false;
    expectedFor(problem).then((r) => { if (!cancelled) setExpectedCols(r ? r.columns.map((c) => c.name) : null); });
    return () => { cancelled = true; };
  }, [problem]);

  const exec = async () => {
    setVerdict(null);
    setRunOut(await run(sql));
  };

  const check = async () => {
    setRunOut(null);
    const response = await run(sql, { check: problem.check });
    const expected = await expectedFor(problem);
    const outcome = response.ok && expected ? compareResults(expected, response.result, { ordered: problem.ordered }) : null;
    setVerdict({ response, outcome, expected });
    if (outcome?.ok) {
      if (!pp?.solved) {
        const path = PATHS.find((pa) => pa.boss?.id === problem.id || pa.lessons.some((l) => l.problems.some((x) => x.id === problem.id)));
        const wasComplete = !!path && pathComplete(path, getProgress());
        patchProblem(problem.id, { solved: true, solvedAt: new Date().toISOString(), sql });
        // ostatni quest ścieżki → ekran podsumowania z poziomem opanowania
        if (path && !wasComplete && pathComplete(path, getProgress())) {
          setTimeout(() => navigate({ name: 'summary', pathId: path.id }), 1800);
        }
        setJustSolved(problemXp(problem, { solved: true, attempts, revealed: pp?.revealed ?? false }));
      } else {
        patchProblem(problem.id, { sql });
        setJustSolved(0);
      }
    } else {
      patchProblem(problem.id, { attempts: attempts + 1 });
      setJustSolved(null);
    }
  };

  const canReveal = pp?.solved || attempts >= ATTEMPTS_FOR_SOLUTION;
  const reveal = () => {
    if (!pp?.solved && !pp?.revealed) {
      const ok = window.confirm('Po odsłonięciu rozwiązania za to zadanie dostaniesz tylko 25% XP i nie policzy się ono do zadań bez podpowiedzi. Pokazać?');
      if (!ok) return;
      patchProblem(problem.id, { revealed: true });
    }
    setShowSolution(true);
  };
  // pierwsza podpowiedź zawsze dostępna, każda kolejna po kolejnej nieudanej próbie
  const hintsAvailable = Math.min(problem.hints.length, attempts + 1);
  const solved = !!pp?.solved;
  const baseXp = problem.boss ? XP.boss : XP.problem[problem.difficulty];

  return (
    <div className={`solver ${problem.boss ? 'solver-boss' : ''}`}>
      <div className="solver-head">
        {problem.boss && <Sprite name="dragon" size={64} />}
        <div>
          <h2 className="pixel-title">
            {problem.title} {solved && <Sprite name="star" size={20} title="rozwiązane" />}
          </h2>
          <InterviewTag id={problem.id} />
          <p className="muted small">
            Trudność: <span className="stars">{'★'.repeat(problem.difficulty)}{'☆'.repeat(3 - problem.difficulty)}</span> · {baseXp} XP ·
            kolejność wierszy: <strong>{problem.ordered ? 'ma znaczenie' : 'dowolna'}</strong>
            {attempts > 0 && !solved && <> · nieudane próby: {attempts}</>}
          </p>
        </div>
      </div>

      <div className="story"><RichText text={problem.story} /></div>
      <div className="task">
        <p className="task-label">Zadanie</p>
        <RichText text={problem.task} />
        {problemTables(problem).length > 0 && (
          <p className="small muted">
            {problemTables(problem).length > 1 ? 'Tabele' : 'Tabela'}:{' '}
            {problemTables(problem).map((t, i) => (
              <span key={t}>{i > 0 && ', '}<code className="inline-code" title={SCHEMA.find((s) => s.name === t)?.description}>{t}</code></span>
            ))}
          </p>
        )}
        {expectedCols && (
          <p className="small muted">
            Oczekiwane kolumny ({expectedCols.length}): {expectedCols.map((c, i) => <span key={i}>{i > 0 && ', '}<code className="inline-code">{c}</code></span>)}
          </p>
        )}
      </div>

      {problem.definition && (
        <ProblemChoice q={problem.definition} label="Najpierw definicja" saved={defAnswer} onSave={saveDef} />
      )}
      {needsDefinition ? (
        <p className="muted small">Edytor pojawi się, gdy ustalisz definicję.</p>
      ) : (
        <>
      <SqlEditor value={sql} onChange={setSql} onRun={exec} minHeight={problem.boss ? 220 : 160} ariaLabel={`Rozwiązanie zadania ${problem.title}`} />
      <div className="row solver-actions">
        <button className="btn" onClick={exec} disabled={running}>▶ Uruchom</button>
        <button className="btn btn-accent" onClick={check} disabled={running}>{running ? 'Sprawdzam…' : '✔ Sprawdź'}</button>
        <button
          className="btn"
          onClick={() => { const n = hintsShown + 1; setHintsShown(n); recordHint(problem.id, n); }}
          disabled={hintsShown >= hintsAvailable}
          title={pp?.solved ? undefined : 'Zadanie rozwiązane z podpowiedzią nie liczy się do „bez podpowiedzi” w poziomie opanowania'}
        >
          <Sprite name="sparkle" size={18} /> Podpowiedź {Math.min(hintsShown, problem.hints.length)}/{problem.hints.length}
        </button>
        <button className="btn" onClick={reveal} disabled={!canReveal} title={canReveal ? '' : `Dostępne po ${ATTEMPTS_FOR_SOLUTION} nieudanych próbach`}>
          <Sprite name={canReveal ? 'scroll' : 'lock'} size={18} /> {canReveal ? 'Rozwiązanie' : `Rozwiązanie (${attempts}/${ATTEMPTS_FOR_SOLUTION})`}
        </button>
        <span className="muted small">Ctrl/⌘+Enter = uruchom</span>
      </div>

        </>
      )}

      {hintsShown > 0 && (
        <ol className="hints">
          {problem.hints.slice(0, hintsShown).map((h, i) => <li key={i}><RichText as="span" text={h} /></li>)}
          {hintsShown < problem.hints.length && hintsShown >= hintsAvailable && (
            <li className="muted small locked-hint">Kolejna podpowiedź odblokuje się po następnej próbie.</li>
          )}
        </ol>
      )}

      {justSolved !== null && (
        <div className="verdict verdict-ok" role="status">
          <span className="verdict-mascot"><MascotSprite mood="cheer" size={64} /><Burst /></span>
          <div>
            <p className="verdict-title">✔ {problem.boss ? 'Boss pokonany!' : 'Rozwiązane!'} {justSolved > 0 && `+${justSolved} XP`}</p>
            <p>Wynik zgadza się z rozwiązaniem wzorcowym.</p>
            <div className="row">
              {!showSolution && <button className="btn btn-small" onClick={() => setShowSolution(true)}>Porównaj z rozwiązaniem wzorcowym</button>}
              {nextHref && <a className="btn btn-accent btn-small" href={nextHref}>Następne ▶</a>}
            </div>
          </div>
        </div>
      )}
      {problem.insight && solved && (
        <ProblemChoice q={problem.insight} label="Co z tego wynika?" saved={insightAnswer} onSave={saveInsight} />
      )}
      {solved && <DaxNoteView problemId={problem.id} />}
      {verdict && !verdict.outcome?.ok && (() => {
        const c = verdictComment(verdict);
        return (
          <>
            {c && <Mascot key={attempts} mood={c.mood} size={56} live>{c.text}</Mascot>}
            <VerdictView v={verdict} sql={sql} />
          </>
        );
      })()}
      {verdict?.response.ok && verdict.response.result && !verdict.outcome?.ok && (
        <details className="your-result">
          <summary>Twój wynik ({verdict.response.result.rows.length} {plural(verdict.response.result.rows.length, 'wiersz', 'wiersze', 'wierszy')})</summary>
          <DataTable result={verdict.response.result} maxRows={50} />
        </details>
      )}
      {runOut && <RunOutput response={runOut} sql={sql} />}

      {showSolution && (
        <div className="solution">
          <p className="task-label">Rozwiązanie wzorcowe</p>
          <pre className="code-block">{problem.solution}</pre>
          {problem.solutionNote && <RichText text={problem.solutionNote} />}
          <button className="btn btn-small" onClick={() => setSql(problem.solution)}>Wstaw do edytora</button>
        </div>
      )}
    </div>
  );
}
