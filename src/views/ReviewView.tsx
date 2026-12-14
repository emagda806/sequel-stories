import { useEffect, useMemo, useState } from 'react';
import { PATHS } from '../content/paths';
import { REVIEWS } from '../content/review';
import type { Flashcard, Problem, Question } from '../content/types';
import { cardVariant } from '../engine/cardVariant';
import { compareResults } from '../engine/compare';
import { formatDate } from '../engine/mastery';
import { problemTables, sqlTables } from '../engine/problemTables';
import { checkAnswer } from '../engine/quiz';
import { GRADE_LABEL, KIND_LABEL, nextDue, reviewCatalog, sessionSummary, type CatalogEntry, type ReviewGrade } from '../engine/review';
import type { QueryResult, RunResponse } from '../engine/types';
import { ensureReviewSession, gradeReview, today, useProgress } from '../state/progress';
import { Mascot } from '../ui/Mascot';
import { RichText } from '../ui/RichText';
import { RunOutput } from '../ui/ResultTable';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { SqlEditor } from '../ui/SqlEditor';
import { useRunner } from '../ui/hooks';
import { problemMode, sqlMode } from '../engine/runPlan';
import { db } from '../db/client';
import { Window } from '../ui/Window';
import { expectedFor, VerdictView, verdictComment, type Verdict } from './ProblemSolver';
import { BugInput, ChoiceInput, emptyDraft, GapInput, KIND_LABEL as QUIZ_KIND_LABEL, OrderInput, toAnswer, type Draft } from './QuizView';
import '../styles/review.css';
import { InterviewTag } from '../ui/InterviewTag';

const CATALOG = reviewCatalog(PATHS, REVIEWS);
const BY_ID = new Map(CATALOG.map((e) => [e.id, e]));

/** Przyciski samooceny fiszki. */
const SELF_GRADES: { grade: ReviewGrade; label: string; cls: string }[] = [
  { grade: 'bad', label: 'Nie umiałam', cls: 'grade-bad' },
  { grade: 'almost', label: 'Prawie', cls: 'grade-almost' },
  { grade: 'good', label: 'Umiałam', cls: 'grade-good' },
];

// ------------------------------------------------------------------ fiszka
/** Wynik wzorcowej odpowiedzi fiszki uruchamialnej (liczony raz na sesję). */
const cardExpected = new Map<string, QueryResult>();
async function expectedForCard(card: Flashcard): Promise<QueryResult | null> {
  const cached = cardExpected.get(card.answer);
  if (cached) return cached;
  const r = await db.run(card.answer, sqlMode(card.answer));
  if (!r.ok || !r.result) return null;
  cardExpected.set(card.answer, r.result);
  return r.result;
}

/**
 * Fiszka. Uruchamialna (pełne zapytanie) jest sprawdzana jak zadanie: wynik porównujemy z wynikiem wzorca
 * i poprawna odpowiedź sama daje „Umiałam”. Fragment składni albo definicja — samoocena po odkryciu odpowiedzi.
 */
function CardItem({ card, onGrade, graded }: { card: Flashcard; onGrade: (g: ReviewGrade) => void; graded: ReviewGrade | null }) {
  const [sql, setSql] = useState('');
  const [shown, setShown] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [runOut, setRunOut] = useState<RunResponse | null>(null);
  const mode = sqlMode(card.answer);
  const { run, running } = useRunner(mode);
  const solved = !!verdict?.outcome?.ok;
  const [expectedCols, setExpectedCols] = useState<string[] | null>(null);
  useEffect(() => {
    if (!card.runnable) return;
    let cancelled = false;
    expectedForCard(card).then((r) => { if (!cancelled) setExpectedCols(r ? r.columns.map((c) => c.name) : null); });
    return () => { cancelled = true; };
  }, [card]);

  const exec = async () => { setVerdict(null); setRunOut(await run(sql)); };
  const check = async () => {
    setRunOut(null);
    const response = await run(sql);
    const expected = await expectedForCard(card);
    const outcome = response.ok && expected ? compareResults(expected, response.result, { ordered: false }) : null;
    setVerdict({ response, outcome, expected });
    if (outcome?.ok) { if (!graded && !shown) onGrade('good'); setShown(true); }
    else setAttempts((a) => a + 1);
  };
  const comment = verdict && !solved ? verdictComment(verdict) : null;
  // jak w zadaniach: tabele wyczytane z odpowiedzi, żeby treść fiszki nie musiała ich wymieniać
  const tables = useMemo(() => sqlTables(card.answer), [card.answer]);

  return (
    <div className="review-card">
      <div className="review-front"><RichText text={card.front} /></div>
      {tables.length > 0 && (
        <p className="small muted">
          {tables.length > 1 ? 'Tabele' : 'Tabela'}:{' '}
          {tables.map((t, i) => <span key={t}>{i > 0 && ', '}<code className="inline-code">{t}</code></span>)}
        </p>
      )}
      {expectedCols && (
        <p className="small muted">
          Oczekiwane kolumny ({expectedCols.length}): {expectedCols.map((c, i) => <span key={i}>{i > 0 && ', '}<code className="inline-code">{c}</code></span>)}
          {' · '}kolejność wierszy: <strong>dowolna</strong>
        </p>
      )}
      <SqlEditor value={sql} onChange={setSql} onRun={card.runnable ? exec : undefined} minHeight={110} placeholder={card.runnable ? 'Napisz zapytanie z pamięci…' : 'Napisz składnię z pamięci…'} ariaLabel="Twoja odpowiedź" />
      {card.runnable && !solved && (
        <div className="row solver-actions">
          <button className="btn" onClick={exec} disabled={running || !sql.trim()}>Uruchom</button>
          <button className="btn btn-accent" onClick={check} disabled={running || !sql.trim()}>{running ? 'Sprawdzam…' : 'Sprawdź'}</button>
          {!shown && <button className="btn" onClick={() => setShown(true)}>Odkryj odpowiedź</button>}
        </div>
      )}
      {!card.runnable && !shown && (
        <div className="row">
          <button className="btn btn-accent" onClick={() => setShown(true)}>Odkryj odpowiedź</button>
        </div>
      )}
      {solved && <div className="verdict verdict-ok" role="status"><p className="verdict-title">Wynik zgadza się z odpowiedzią wzorcową.</p></div>}
      {comment && <Mascot key={attempts} mood={comment.mood} size={56} live>{comment.text}</Mascot>}
      {verdict && !solved && <VerdictView v={verdict} sql={sql} />}
      {runOut && <RunOutput response={runOut} sql={sql} />}
      {shown && (
        <>
          <div className="review-compare">
            <div>
              <p className="task-label">Twoja wersja</p>
              <pre className="code-block">{sql.trim() || '(puste)'}</pre>
            </div>
            <div>
              <p className="task-label">Wzorcowa</p>
              <pre className="code-block">{card.answer}</pre>
            </div>
          </div>
          <p className="review-why"><RichText as="span" text={card.why} /></p>
          {!graded && (
            <div className="row review-grades" role="group" aria-label="Twoja ocena">
              {SELF_GRADES.map((g) => (
                <button key={g.grade} className={`btn ${g.cls}`} onClick={() => onGrade(g.grade)}>{g.label}</button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function QuizItem({ q, onGrade, graded }: { q: Question; onGrade: (g: ReviewGrade) => void; graded: ReviewGrade | null }) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const revealed = graded !== null;
  const answer = toAnswer(q, draft);
  // inna kolejność odpowiedzi niż w lekcji (i inna każdego dnia)
  const reshuffle = 'review:' + today();
  return (
    <div className="review-card question">
      <p className="q-kind">{QUIZ_KIND_LABEL[q.kind]}</p>
      <InterviewTag id={q.id} />
      <div className="q-prompt"><RichText text={q.prompt} /></div>
      {q.sql && <pre className="code-block">{q.sql}</pre>}
      {q.kind === 'choice' && <ChoiceInput q={q} answer={draft.choice} setAnswer={(choice) => setDraft({ ...draft, choice })} revealed={revealed} reshuffle={reshuffle} />}
      {q.kind === 'gap' && <GapInput q={q} values={draft.gap} setValues={(gap) => setDraft({ ...draft, gap })} revealed={revealed} reshuffle={reshuffle} />}
      {q.kind === 'order' && <OrderInput q={q} order={draft.order} setOrder={(order) => setDraft({ ...draft, order })} revealed={revealed} reshuffle={reshuffle} />}
      {q.kind === 'bug' && <BugInput q={q} index={draft.bug} setIndex={(bug) => setDraft({ ...draft, bug })} revealed={revealed} />}
      {revealed && (
        <Mascot mood={graded === 'good' ? 'cheer' : 'oops'} size={56} live>
          <p className="bubble-title">{graded === 'good' ? 'Dobrze!' : 'Nie tym razem.'}</p>
          <RichText text={q.explanation} />
        </Mascot>
      )}
      {!revealed && (
        <div className="row">
          <button className="btn btn-accent" disabled={!answer} onClick={() => answer && onGrade(checkAnswer(q, answer) ? 'good' : 'bad')}>Sprawdź</button>
          {q.kind === 'order' && draft.order.length > 0 && <button className="btn" onClick={() => setDraft({ ...draft, order: [] })}>Od nowa</button>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ zadanie
function ProblemItem({ problem, onGrade, graded }: { problem: Problem; onGrade: (g: ReviewGrade) => void; graded: ReviewGrade | null }) {
  const [sql, setSql] = useState('-- Napisz zapytanie od nowa\n');
  const [attempts, setAttempts] = useState(0);
  const [hints, setHints] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [runOut, setRunOut] = useState<RunResponse | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const { run, running } = useRunner(problemMode(problem));
  const tables = problemTables(problem);

  const exec = async () => { setVerdict(null); setRunOut(await run(sql)); };
  const check = async () => {
    setRunOut(null);
    const response = await run(sql, { check: problem.check });
    const expected = await expectedFor(problem);
    const outcome = response.ok && expected ? compareResults(expected, response.result, { ordered: problem.ordered }) : null;
    setVerdict({ response, outcome, expected });
    if (outcome?.ok) { if (!graded) onGrade(hints > 0 ? 'almost' : 'good'); }
    else setAttempts((a) => a + 1);
  };
  const reveal = () => {
    if (!graded && !window.confirm('Podgląd rozwiązania liczy się w powtórkach jako „źle” — zadanie wróci jutro. Pokazać?')) return;
    if (!graded) onGrade('bad');
    setShowSolution(true);
  };
  const hintsAvailable = Math.min(problem.hints.length, attempts + 1);
  const comment = verdict && !verdict.outcome?.ok ? verdictComment(verdict) : null;

  return (
    <div className="review-card">
      <h3 className="review-problem-title">{problem.title}</h3>
      <InterviewTag id={problem.id} />
      <div className="story"><RichText text={problem.story} /></div>
      <div className="task">
        <p className="task-label">Zadanie</p>
        <RichText text={problem.task} />
        <p className="small muted">
          {tables.length > 1 ? 'Tabele' : 'Tabela'}: {tables.map((t, i) => <span key={t}>{i > 0 && ', '}<code className="inline-code">{t}</code></span>)}
          {' · '}kolejność wierszy: <strong>{problem.ordered ? 'ma znaczenie' : 'dowolna'}</strong>
        </p>
      </div>
      <SqlEditor value={sql} onChange={setSql} onRun={exec} minHeight={150} ariaLabel={`Rozwiązanie zadania ${problem.title}`} />
      <div className="row solver-actions">
        <button className="btn" onClick={exec} disabled={running}>Uruchom</button>
        <button className="btn btn-accent" onClick={check} disabled={running}>{running ? 'Sprawdzam…' : 'Sprawdź'}</button>
        <button className="btn" disabled={!!graded || hints >= hintsAvailable} onClick={() => setHints(hints + 1)} title="Rozwiązanie z podpowiedzią liczy się jako „Prawie”">
          <Sprite name="sparkle" size={18} /> Podpowiedź {hints}/{problem.hints.length}
        </button>
        <button className="btn" onClick={reveal} disabled={showSolution}>
          <Sprite name="scroll" size={18} /> Rozwiązanie
        </button>
      </div>
      {hints > 0 && (
        <ol className="hints">{problem.hints.slice(0, hints).map((h, i) => <li key={i}><RichText as="span" text={h} /></li>)}</ol>
      )}
      {verdict?.outcome?.ok && <div className="verdict verdict-ok" role="status"><p className="verdict-title">Wynik zgadza się z rozwiązaniem wzorcowym.</p></div>}
      {comment && <Mascot key={attempts} mood={comment.mood} size={56} live>{comment.text}</Mascot>}
      {verdict && !verdict.outcome?.ok && <VerdictView v={verdict} sql={sql} />}
      {runOut && <RunOutput response={runOut} sql={sql} />}
      {showSolution && (
        <div className="solution">
          <p className="task-label">Rozwiązanie wzorcowe</p>
          <pre className="code-block">{problem.solution}</pre>
          {problem.solutionNote && <RichText text={problem.solutionNote} />}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ ekran sesji
function ReviewEntry({ entry, onGrade, graded }: { entry: CatalogEntry; onGrade: (g: ReviewGrade) => void; graded: ReviewGrade | null }) {
  const progress = useProgress();
  const day = today();
  // wariant fiszki: według liczby wcześniejszych powtórek (dzisiejsza ocena nie zmienia wariantu w trakcie)
  const reviewsBefore = progress.review?.items[entry.id]?.history.filter((h) => h.date < day).length ?? 0;
  const card = useMemo(() => (entry.kind === 'card' ? cardVariant(entry.card, reviewsBefore) : null), [entry, reviewsBefore]);
  switch (entry.kind) {
    case 'card': return <CardItem key={card!.front} card={card!} onGrade={onGrade} graded={graded} />;
    case 'quiz': return <QuizItem q={entry.question} onGrade={onGrade} graded={graded} />;
    case 'problem': return <ProblemItem problem={entry.problem} onGrade={onGrade} graded={graded} />;
  }
}

const GRADE_TEXT: Record<ReviewGrade, string> = {
  good: 'Zapisane: dobrze. Wraca po dłuższej przerwie.',
  almost: 'Zapisane: prawie. Wraca po tej samej przerwie.',
  bad: 'Zapisane: jeszcze nie. Wraca jutro.',
};

export function ReviewView() {
  const progress = useProgress();
  const day = today();
  useEffect(() => { ensureReviewSession(); }, [day]);

  const session = progress.review?.session?.date === day ? progress.review.session : null;
  const ids = useMemo(() => (session?.ids ?? []).filter((id) => BY_ID.has(id) && progress.review?.items[id]), [session, progress.review]);
  const done = session?.done ?? {};
  const [activeId, setActiveId] = useState<string | null>(null);
  const firstOpen = ids.find((id) => !done[id]) ?? null;

  // pierwszy element sesji (i po odświeżeniu strony — pierwszy nieoceniony)
  useEffect(() => {
    if (activeId === null || !ids.includes(activeId)) setActiveId(firstOpen);
  }, [ids.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) return <p className="muted">Przygotowuję powtórki…</p>;

  const doneCount = ids.filter((id) => done[id]).length;
  const finished = ids.length > 0 && doneCount === ids.length && (activeId === null || !!done[activeId]) && firstOpen === null;
  const showSummary = ids.length === 0 || (finished && activeId === null);

  if (showSummary) {
    const s = sessionSummary({ ...session, ids });
    const next = nextDue(progress.review, day);
    return (
      <div className="review-view">
        <h1 className="pixel-title">Powtórki</h1>
        <Window title={ids.length ? 'Sesja zakończona' : 'Na dziś wszystko powtórzone'} icon="star" tone="success">
          {ids.length > 0 && (
            <div className="review-summary">
              <div className="mastery-number is-ok"><span className="mastery-number-big">{s.good}</span><span>dobrze</span></div>
              <div className="mastery-number"><span className="mastery-number-big">{s.almost}</span><span>prawie</span></div>
              <div className="mastery-number"><span className="mastery-number-big">{s.bad}</span><span>źle</span></div>
              <div className="mastery-number"><span className="mastery-number-big">{s.moved}</span><span>przesunęło się dalej</span></div>
            </div>
          )}
          <Mascot mood="cheer">
            <p>
              {ids.length ? `Powtórzone ${ids.length} z ${ids.length}. ` : 'Nic dziś nie czeka w koszyku. '}
              {next ? `Kolejne powtórki: ${formatDate(next)}.` : 'Powtórki pojawią się po ukończeniu pierwszej lekcji.'}
            </p>
          </Mascot>
          <div className="row"><a className="btn btn-accent" href={href({ name: 'map' })}>Wróć na mapę</a></div>
        </Window>
      </div>
    );
  }

  const entry = activeId ? BY_ID.get(activeId) : undefined;
  if (!entry) return null;
  const path = PATHS.find((p) => p.id === entry.pathId)!;
  const graded = done[entry.id] ?? null;
  const position = ids.indexOf(entry.id) + 1;
  const goNext = () => setActiveId(ids.find((id) => !done[id] && id !== entry.id) ?? null);

  return (
    <div className="review-view">
      <div className="review-top">
        <h1 className="pixel-title">Powtórki</h1>
        <div className="review-progress" role="progressbar" aria-valuemin={0} aria-valuemax={ids.length} aria-valuenow={doneCount} aria-label="Postęp sesji">
          <span style={{ width: `${(doneCount / ids.length) * 100}%` }} />
        </div>
        <span className="review-count">{position}/{ids.length}</span>
      </div>
      <Window
        className="review-window"
        title={
          <span className="review-source">
            <Sprite name={path.sprite} size={22} title={path.title} />
            Alejka {path.id} · {KIND_LABEL[entry.kind]}
            {entry.lessonId && <span className="muted small"> · lekcja {entry.lessonId}</span>}
          </span>
        }
      >
        <ReviewEntry key={entry.id} entry={entry} graded={graded} onGrade={(g) => gradeReview(entry.id, g)} />
        {graded && (
          <div className={`review-after review-after-${graded}`} role="status">
            <p>{GRADE_TEXT[graded]}</p>
            <button className="btn btn-accent" onClick={goNext} autoFocus>
              {ids.some((id) => !done[id] && id !== entry.id) ? 'Dalej' : 'Podsumowanie'}
            </button>
          </div>
        )}
      </Window>
      <p className="muted small review-legend">Ocena: {Object.values(GRADE_LABEL).join(' / ')}. Dobrze przesuwa na dłuższy odstęp, prawie powtarza ten sam, źle wraca do 1 dnia.</p>
    </div>
  );
}
