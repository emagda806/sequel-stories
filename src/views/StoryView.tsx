import { useEffect, useRef, useState } from 'react';
import type { Answer, Question } from '../content/types';
import { storyById } from '../content/extras/lokalizacja';
import type { Story, StoryChapter, StoryScene, StorySpeaker } from '../content/extras/story';
import { checkAnswer } from '../engine/quiz';
import { recordStoryAnswer, useProgress, XP, type Progress } from '../state/progress';
import { Burst } from '../ui/Burst';
import { BANAN_GRID, POMIDOR_GRID } from '../ui/characters';
import { PixelFigure } from '../ui/Elevator';
import { tosiaGrid } from '../ui/Escalator';
import { Mascot } from '../ui/Mascot';
import { RichText } from '../ui/RichText';
import { href, navigate } from '../ui/router';
import { BugInput, ChoiceInput, emptyDraft, GapInput, KIND_LABEL, OrderInput, toAnswer, type Draft } from './QuizView';
import '../styles/story.css';

const SPEAKERS: Record<StorySpeaker, { name: string; grid: () => string[]; side: 'left' | 'right' }> = {
  tosia: { name: 'Tosia', grid: () => tosiaGrid('suit-glasses', 'happy'), side: 'left' },
  pomidor: { name: 'Prezes Pomidor', grid: () => POMIDOR_GRID, side: 'right' },
  banan: { name: 'Banan z IT', grid: () => BANAN_GRID, side: 'right' },
};

const chapterQuestions = (story: Story) => story.chapters.flatMap((c) => c.quiz.map((q) => ({ chapter: c, q })));

/** Stan rozdziału: ile pytań ma odpowiedź i ile z nich poprawnych (ostatnia odpowiedź). */
function chapterStatus(c: StoryChapter, pr: Progress) {
  const answered = c.quiz.filter((q) => pr.story?.[q.id]);
  return { answered: answered.length, ok: answered.filter((q) => pr.story![q.id].ok).length, total: c.quiz.length };
}

export function StoryView({ storyId, chapter, recap }: { storyId: string; chapter?: number; recap?: boolean }) {
  const story = storyById(storyId);
  if (!story) return <p>Nie ma takiego dodatku. <a href="#/">Wróć do mapy</a></p>;
  const ch = chapter ? story.chapters[chapter - 1] : undefined;
  return (
    <div className="story-view">
      <nav className="breadcrumb">
        <a href="#/">Mapa</a> › <a href={href({ name: 'story', storyId })}>Dodatek: {story.title}</a>
        {ch && <> › Rozdział {chapter}</>}
        {recap && <> › Podsumowanie</>}
      </nav>
      {recap ? <Recap story={story} /> : ch ? <ChapterView key={ch.id} story={story} index={chapter! - 1} /> : <Overview story={story} />}
    </div>
  );
}

// ------------------------------------------------------------------ wstęp
function Overview({ story }: { story: Story }) {
  const pr = useProgress();
  const statuses = story.chapters.map((c) => chapterStatus(c, pr));
  const nextIndex = statuses.findIndex((s) => s.answered < s.total);
  const wrong = chapterQuestions(story).filter(({ q }) => pr.story?.[q.id] && !pr.story[q.id].ok).length;
  const started = statuses.some((s) => s.answered > 0);
  return (
    <>
      <h1 className="pixel-title">{story.title}</h1>
      <p className="story-subtitle">{story.subtitle}</p>
      <div className="story-intro window">
        <RichText text={story.intro} />
        <p className="muted small">Dialekt: {story.dialect}. Za każde pytanie z poprawną odpowiedzią +{XP.storyQuestion} XP.</p>
      </div>
      <ol className="story-chapters">
        {story.chapters.map((c, i) => {
          const s = statuses[i];
          const done = s.answered === s.total;
          return (
            <li key={c.id} className={`story-chapter-item ${done ? 'done' : ''} ${i === nextIndex ? 'current' : ''}`}>
              <a href={href({ name: 'story', storyId: story.id, chapter: i + 1 })}>
                <span className="story-chapter-num">{i + 1}</span>
                <span className="story-chapter-title">{c.title}</span>
                <span className="story-chapter-state small">
                  {s.answered === 0 ? `${c.scenes.length} scen · ${s.total} pytania` : `${s.ok}/${s.total} dobrze${done ? '' : ` · odpowiedzi: ${s.answered}/${s.total}`}`}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <div className="row">
        {nextIndex >= 0 ? (
          <button className="btn btn-accent" onClick={() => navigate({ name: 'story', storyId: story.id, chapter: nextIndex + 1 })}>
            {started ? 'Kontynuuj' : 'Zaczynamy'} ▶
          </button>
        ) : null}
        <button className="btn" onClick={() => navigate({ name: 'story', storyId: story.id, recap: true })}>
          Podsumowanie{wrong ? ` (złe odpowiedzi: ${wrong})` : ''}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ sceny
function BubbleTail() {
  return (
    <svg className="bubble-tail" width="18" height="18" viewBox="0 0 6 6" shapeRendering="crispEdges" aria-hidden>
      <rect x="3" y="0" width="3" height="1" className="t-ink" />
      <rect x="2" y="1" width="1" height="1" className="t-ink" />
      <rect x="3" y="1" width="3" height="1" className="t-fill" />
      <rect x="1" y="2" width="1" height="1" className="t-ink" />
      <rect x="2" y="2" width="4" height="1" className="t-fill" />
      <rect x="0" y="3" width="1" height="1" className="t-ink" />
      <rect x="1" y="3" width="5" height="1" className="t-fill" />
      <rect x="1" y="4" width="1" height="1" className="t-ink" />
      <rect x="2" y="4" width="4" height="1" className="t-fill" />
      <rect x="2" y="5" width="4" height="1" className="t-ink" />
    </svg>
  );
}

function Scene({ scene }: { scene: StoryScene }) {
  const who = SPEAKERS[scene.speaker];
  return (
    <div className={`story-scene story-${who.side} story-speaker-${scene.speaker}`}>
      <div className="mascot-figure story-figure">
        <PixelFigure grid={who.grid()} size={60} />
        <span className="mascot-name">{who.name}</span>
      </div>
      <div className="bubble story-bubble">
        <BubbleTail />
        <span className="visually-hidden">{who.name} mówi: </span>
        <RichText text={scene.text} />
        {scene.code && <pre className="code-block story-code">{scene.code}</pre>}
        {scene.note && <div className="story-note small"><RichText text={scene.note} /></div>}
      </div>
    </div>
  );
}

function ChapterView({ story, index }: { story: Story; index: number }) {
  const pr = useProgress();
  const c = story.chapters[index];
  const st = chapterStatus(c, pr);
  const [shown, setShown] = useState(1);
  const [phase, setPhase] = useState<'scenes' | 'quiz' | 'done'>('scenes');
  const [score, setScore] = useState<boolean[]>([]);
  const last = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shown > 1) last.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [shown]);
  useEffect(() => {
    if (phase !== 'scenes') top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [phase]);

  const isLast = index + 1 >= story.chapters.length;
  const goNext = () => navigate(isLast ? { name: 'story', storyId: story.id, recap: true } : { name: 'story', storyId: story.id, chapter: index + 2 });

  return (
    <>
      <h1 className="pixel-title">Rozdział {index + 1}. {c.title}</h1>
      {phase === 'scenes' && (
        <>
          <div className="story-scenes">
            {c.scenes.slice(0, shown).map((s, i) => (
              <div key={i} ref={i === shown - 1 ? last : undefined}>
                <Scene scene={s} />
              </div>
            ))}
          </div>
          <div className="row">
            {shown < c.scenes.length ? (
              <button className="btn btn-accent" onClick={() => setShown(shown + 1)} autoFocus>
                Dalej ▶ <span className="muted small">{shown}/{c.scenes.length}</span>
              </button>
            ) : (
              <button className="btn btn-accent" onClick={() => setPhase('quiz')} autoFocus>Do pytań ▶</button>
            )}
            {shown < c.scenes.length && <button className="btn" onClick={() => setShown(c.scenes.length)}>Pokaż całą rozmowę</button>}
            {st.answered > 0 && shown < c.scenes.length && <button className="btn" onClick={() => setPhase('quiz')}>Od razu do pytań</button>}
          </div>
        </>
      )}
      {phase === 'quiz' && (
        <div ref={top}>
          <QuestionRunner
            questions={c.quiz}
            onFinish={(results) => { setScore(results); setPhase('done'); }}
          />
        </div>
      )}
      {phase === 'done' && (
        <div ref={top} className={`quiz-summary ${score.every(Boolean) ? 'passed' : ''}`}>
          <h2 className="pixel-title">Koniec rozdziału {index + 1}</h2>
          <p className="big">{score.filter(Boolean).length} / {score.length}</p>
          <div className="quiz-feedback">
            {score.every(Boolean) && <Burst />}
            <Mascot mood={score.every(Boolean) ? 'cheer' : 'think'}>
              <p>
                {score.every(Boolean)
                  ? 'Wszystko dobrze! Idziemy dalej z planem sklepu.'
                  : 'Złe odpowiedzi zapisałam. Zobaczysz je w podsumowaniu i tam można je poprawić.'}
              </p>
            </Mascot>
          </div>
          <div className="row center">
            <button className="btn btn-accent" onClick={goNext} autoFocus>{isLast ? 'Podsumowanie ▶' : 'Następny rozdział ▶'}</button>
            <button className="btn" onClick={() => { setShown(c.scenes.length); setPhase('scenes'); }}>◀ Wróć do rozmowy</button>
            <button className="btn" onClick={() => navigate({ name: 'story', storyId: story.id })}>Spis rozdziałów</button>
          </div>
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------ pytania
const CHEERS = ['✔ Dobrze!', '✔ Dokładnie tak!', '✔ Zgadza się!'];
const OOPS = ['✖ Nie tym razem.', '✖ Prawie, zerknij dlaczego.', '✖ Ups, zobaczmy, co tu się dzieje.'];

/** Pytania po kolei; każda odpowiedź od razu trafia do postępu. */
function QuestionRunner({ questions, onFinish }: { questions: Question[]; onFinish: (results: boolean[]) => void }) {
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const q = questions[index];
  const answer = toAnswer(q, draft);
  const correct = revealed ? results[index] : false;

  const submit = () => {
    if (!answer) return;
    const ok = checkAnswer(q, answer);
    recordStoryAnswer(q.id, answer, ok);
    setResults((r) => [...r, ok]);
    setRevealed(true);
  };
  const next = () => {
    if (index + 1 >= questions.length) return onFinish(results);
    setIndex(index + 1);
    setDraft(emptyDraft());
    setRevealed(false);
  };

  return (
    <div className="quiz-view">
      <div className="quiz-progress" aria-label={`Pytanie ${index + 1} z ${questions.length}`}>
        {questions.map((_, i) => (
          <span key={i} className={`dot ${i < results.length ? (results[i] ? 'dot-ok' : 'dot-bad') : i === index ? 'dot-current' : ''}`} />
        ))}
      </div>
      <div className="question" key={q.id}>
        <p className="q-kind">{KIND_LABEL[q.kind]} · pytanie {index + 1}/{questions.length}</p>
        <div className="q-prompt"><RichText text={q.prompt} /></div>
        {q.sql && <pre className="code-block">{q.sql}</pre>}
        {q.kind === 'choice' && <ChoiceInput q={q} answer={draft.choice} setAnswer={(choice) => setDraft({ ...draft, choice })} revealed={revealed} />}
        {q.kind === 'gap' && <GapInput q={q} values={draft.gap} setValues={(gap) => setDraft({ ...draft, gap })} revealed={revealed} />}
        {q.kind === 'order' && <OrderInput q={q} order={draft.order} setOrder={(order) => setDraft({ ...draft, order })} revealed={revealed} />}
        {q.kind === 'bug' && <BugInput q={q} index={draft.bug} setIndex={(bug) => setDraft({ ...draft, bug })} revealed={revealed} />}
      </div>
      {revealed && (
        <div key={`fb-${q.id}`} className="quiz-feedback">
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
          <button className="btn btn-accent" onClick={next} autoFocus>{index + 1 >= questions.length ? 'Koniec ▶' : 'Dalej ▶'}</button>
        )}
        {!revealed && q.kind === 'order' && draft.order.length > 0 && <button className="btn" onClick={() => setDraft({ ...draft, order: [] })}>↺ Od nowa</button>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ podsumowanie
const fillTemplate = (template: string, values: string[]) => template.replace(/\{\{(\d+)\}\}/g, (_, i) => values[Number(i)] ?? '___');

/** Odpowiedź w czytelnej postaci: lista pozycji tekstowych albo kod. */
export function describeAnswer(q: Question, a: Answer): { items?: string[]; code?: string } {
  if (q.kind === 'choice' && a.kind === 'choice') return { items: a.selected.map((i) => q.options[i]?.text ?? '?') };
  if (q.kind === 'gap' && a.kind === 'gap') return { code: fillTemplate(q.template, a.values) };
  if (q.kind === 'order' && a.kind === 'order') return { items: a.order.map((i, n) => `${n + 1}. ${q.items[i] ?? '?'}`) };
  if (q.kind === 'bug' && a.kind === 'bug') return { code: (q.fragments[a.index] ?? '?').trim() };
  return { items: ['?'] };
}

export function describeCorrect(q: Question): { items?: string[]; code?: string } {
  switch (q.kind) {
    case 'choice': return { items: q.options.filter((o) => o.correct).map((o) => o.text) };
    case 'gap': return { code: fillTemplate(q.template, q.gaps.map((g) => g.answer)) };
    case 'order': return { items: q.items.map((t, n) => `${n + 1}. ${t}`) };
    case 'bug': return { code: q.fixedSql };
  }
}

function AnswerBox({ value }: { value: { items?: string[]; code?: string } }) {
  if (value.code) return <pre className="code-block">{value.code}</pre>;
  return (
    <ul className="story-answer-list">
      {value.items!.map((t, i) => <li key={i}><RichText as="span" text={t} /></li>)}
    </ul>
  );
}

function Recap({ story }: { story: Story }) {
  const pr = useProgress();
  const [retry, setRetry] = useState<Question[] | null>(null);
  const all = chapterQuestions(story);
  const wrong = all.filter(({ q }) => pr.story?.[q.id] && !pr.story[q.id].ok);
  const unanswered = all.filter(({ q }) => !pr.story?.[q.id]).length;
  const okCount = all.filter(({ q }) => pr.story?.[q.id]?.ok).length;

  if (retry) {
    return (
      <>
        <h1 className="pixel-title">Poprawiamy błędne</h1>
        <QuestionRunner questions={retry} onFinish={() => setRetry(null)} />
      </>
    );
  }

  return (
    <>
      <h1 className="pixel-title">Podsumowanie</h1>
      <Mascot mood={wrong.length ? 'think' : unanswered ? 'happy' : 'cheer'}>
        <p>
          {wrong.length
            ? `Dobrze: ${okCount} z ${all.length}. Poniżej pytania, w których ostatnia odpowiedź była zła: Twoja odpowiedź, poprawna i dlaczego.`
            : unanswered
              ? `Na razie bez złych odpowiedzi. Zostało ${unanswered} pytań bez odpowiedzi.`
              : `Wszystkie ${all.length} odpowiedzi poprawne. Sklep ma lokalizację, a w Gablocie czeka osiągnięcie Lokalizatorka!`}
        </p>
      </Mascot>
      {wrong.length > 0 && (
        <div className="row">
          <button className="btn btn-accent" onClick={() => setRetry(wrong.map(({ q }) => q))}>Popraw błędne ({wrong.length}) ▶</button>
        </div>
      )}
      <div className="story-recap">
        {wrong.map(({ chapter, q }) => {
          const ci = story.chapters.indexOf(chapter);
          return (
            <article key={q.id} className="story-recap-item window">
              <p className="q-kind">Rozdział {ci + 1}. {chapter.title}</p>
              <div className="q-prompt"><RichText text={q.prompt} /></div>
              <div className="story-recap-cols">
                <div className="story-recap-bad">
                  <p className="story-recap-label">✖ Twoja odpowiedź</p>
                  <AnswerBox value={describeAnswer(q, pr.story![q.id].answer)} />
                </div>
                <div className="story-recap-good">
                  <p className="story-recap-label">✔ Poprawna</p>
                  <AnswerBox value={describeCorrect(q)} />
                </div>
              </div>
              <RichText text={q.explanation} />
              <p className="small"><a href={href({ name: 'story', storyId: story.id, chapter: ci + 1 })}>Wróć do rozdziału {ci + 1}</a></p>
            </article>
          );
        })}
      </div>
      <div className="row">
        <button className="btn" onClick={() => navigate({ name: 'story', storyId: story.id })}>◀ Spis rozdziałów</button>
      </div>
    </>
  );
}
