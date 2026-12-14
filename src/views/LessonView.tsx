import { useEffect, type ReactNode } from 'react';
import { findLesson } from '../content/paths';
import { QUIZ_PASS_RATIO } from '../content/types';
import { bossUnlocked, lessonUnlocked, pathComplete, problemsUnlocked, quizUnlocked, useProgress } from '../state/progress';
import { LessonTimer } from '../ui/LessonTimer';
import { Mascot } from '../ui/Mascot';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { Window } from '../ui/Window';
import { CardView } from './CardView';
import { ProblemSolver } from './ProblemSolver';
import { QuizView } from './QuizView';
import { InterviewTag } from '../ui/InterviewTag';

export function LessonView({ lessonId, tab, problemId }: { lessonId: string; tab: 'karta' | 'quiz' | 'zadania'; problemId?: string }) {
  const progress = useProgress();
  const found = findLesson(lessonId);

  // Wejście w „Zadania” bez wskazanego zadania: zapisz wybrane zadanie w adresie,
  // żeby po rozwiązaniu nie przeskakiwało samo na następne nierozwiązane (ani na pierwsze).
  useEffect(() => {
    if (tab !== 'zadania' || problemId || !found || !problemsUnlocked(found.lesson, progress)) return;
    const pick = found.lesson.problems.find((p) => !progress.problems[p.id]?.solved);
    // wszystkie rozwiązane → zostajemy na ekranie „Lekcja ukończona”
    if (pick) window.location.replace(href({ name: 'lesson', lessonId: found.lesson.id, tab: 'zadania', problemId: pick.id }));
  }, [tab, problemId, lessonId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!found) return <p>Nie ma takiej lekcji. <a href="#/">Wróć do mapy</a></p>;
  const { path, lesson, index } = found;

  if (!lessonUnlocked(path, index, progress)) {
    return (
      <Window title={`Lekcja ${lesson.id} zablokowana`} icon="lock">
        <p>Najpierw zalicz quiz lekcji {path.lessons[index - 1].id}.</p>
        <a className="btn" href={href({ name: 'path', pathId: path.id })}>◀ Ścieżka {path.id}</a>
      </Window>
    );
  }

  const unlocked = problemsUnlocked(lesson, progress);
  const quizOpen = quizUnlocked(lesson, progress);
  const tabs: { id: typeof tab; label: ReactNode; locked?: boolean }[] = [
    { id: 'karta', label: '① Karta składni' },
    { id: 'quiz', label: quizOpen ? '② Quiz' : <><Sprite name="lock" size={16} /> ② Quiz</>, locked: !quizOpen },
    { id: 'zadania', label: unlocked ? '③ Zadania' : <><Sprite name="lock" size={16} /> ③ Zadania</>, locked: !unlocked },
  ];

  const currentProblem = lesson.problems.find((p) => p.id === problemId) ?? lesson.problems.find((p) => !progress.problems[p.id]?.solved) ?? lesson.problems[0];
  const pIndex = lesson.problems.indexOf(currentProblem);
  const nextLesson = path.lessons[index + 1];
  const allSolved = lesson.problems.every((p) => progress.problems[p.id]?.solved);
  const showDone = allSolved && !problemId;
  // dokąd po lekcji: kolejna lekcja → boss → podsumowanie ścieżki → ścieżka
  const after: { href: string; label: string } = nextLesson
    ? { href: href({ name: 'lesson', lessonId: nextLesson.id, tab: 'karta' }), label: `Lekcja ${nextLesson.id}: ${nextLesson.title}` }
    : path.boss && !progress.problems[path.boss.id]?.solved && bossUnlocked(path, progress)
      ? { href: href({ name: 'boss', pathId: path.id }), label: `Boss: ${path.boss.title}` }
      : pathComplete(path, progress)
        ? { href: href({ name: 'summary', pathId: path.id }), label: 'Podsumowanie ścieżki' }
        : { href: href({ name: 'path', pathId: path.id }), label: `Ścieżka ${path.id}` };
  const nextHref =
    pIndex + 1 < lesson.problems.length
      ? href({ name: 'lesson', lessonId: lesson.id, tab: 'zadania', problemId: lesson.problems[pIndex + 1].id })
      : after.href;

  return (
    <div className="lesson-view">
      <nav className="breadcrumb">
        <a href="#/">Mapa</a> › <a href={href({ name: 'path', pathId: path.id })}>Ścieżka {path.id}</a> › Lekcja {lesson.id}
      </nav>
      <div className="lesson-header">
        <span className="lesson-icon"><Sprite name={lesson.sprite} size={40} /></span>
        <h1 className="pixel-title">{lesson.id} {lesson.title}</h1>
      </div>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <a
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? 'tab-active' : ''} ${t.locked ? 'tab-locked' : ''}`}
            href={t.locked ? undefined : href({ name: 'lesson', lessonId: lesson.id, tab: t.id })}
            title={t.locked ? (t.id === 'quiz' ? 'Przeczytaj kartę składni, aby odblokować quiz' : `Zalicz quiz (min. ${QUIZ_PASS_RATIO * 100}%), aby odblokować`) : undefined}
          >
            {t.label}
          </a>
        ))}
      </div>

      <div className="tab-panel">
        {tab === 'karta' && <CardView lesson={lesson} />}
        {tab === 'quiz' && quizOpen && <QuizView key={lesson.id} lesson={lesson} />}
        {tab === 'quiz' && !quizOpen && (
          <div className="locked-panel">
            <Sprite name="lock" size={48} />
            <p>Quiz odblokuje się po przeczytaniu karty składni — na jej końcu kliknij „Przeczytane — do quizu”.</p>
            <a className="btn btn-accent" href={href({ name: 'lesson', lessonId: lesson.id, tab: 'karta' })}>Do karty składni</a>
          </div>
        )}
        {tab === 'zadania' && !unlocked && (
          <div className="locked-panel">
            <Sprite name="lock" size={48} />
            <p>Zadania odblokują się po zaliczeniu quizu (min. {QUIZ_PASS_RATIO * 100}%).</p>
            <a className="btn btn-accent" href={href({ name: 'lesson', lessonId: lesson.id, tab: 'quiz' })}>Do quizu ▶</a>
          </div>
        )}
        {tab === 'zadania' && unlocked && lesson.timeLimitMin && (
          <LessonTimer lessonId={lesson.id} limitMin={lesson.timeLimitMin} count={lesson.problems.length} allSolved={allSolved} />
        )}
        {tab === 'zadania' && unlocked && (
          <div className="problems-layout">
            <ol className="problem-list">
              {lesson.problems.map((p) => {
                const st = progress.problems[p.id];
                return (
                  <li key={p.id}>
                    <a className={`problem-link ${p === currentProblem && !showDone ? 'active' : ''} ${st?.solved ? 'solved' : ''}`} href={href({ name: 'lesson', lessonId: lesson.id, tab: 'zadania', problemId: p.id })}>
                      <span className="pl-check">{st?.solved ? '✔' : '·'}</span>
                      <span className="pl-title">{p.title}<InterviewTag id={p.id} compact /></span>
                      <span className="stars small">{'★'.repeat(p.difficulty)}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
            {showDone ? (
              <Window title={`Lekcja ${lesson.id} ukończona`} icon="star" tone="success">
                <Mascot mood="cheer" size={56}>
                  Wszystkie zadania tej lekcji ({lesson.problems.length}/{lesson.problems.length}) rozwiązane. Do każdego możesz wrócić z listy obok — Twoje zapytanie się zachowało.
                </Mascot>
                <div className="row">
                  <a className="btn btn-accent" href={after.href}>{after.label} ▶</a>
                  {after.href !== href({ name: 'path', pathId: path.id }) && <a className="btn" href={href({ name: 'path', pathId: path.id })}>Ścieżka {path.id}</a>}
                </div>
              </Window>
            ) : (
              <ProblemSolver key={currentProblem.id} problem={currentProblem} nextHref={nextHref} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
