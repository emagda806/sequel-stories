import type { ReactNode } from 'react';
import { findLesson } from '../content/paths';
import { QUIZ_PASS_RATIO } from '../content/types';
import { lessonUnlocked, problemsUnlocked, quizUnlocked, useProgress } from '../state/progress';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { Window } from '../ui/Window';
import { CardView } from './CardView';
import { ProblemSolver } from './ProblemSolver';
import { QuizView } from './QuizView';

export function LessonView({ lessonId, tab, problemId }: { lessonId: string; tab: 'karta' | 'quiz' | 'zadania'; problemId?: string }) {
  const progress = useProgress();
  const found = findLesson(lessonId);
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
  const nextHref =
    pIndex + 1 < lesson.problems.length
      ? href({ name: 'lesson', lessonId: lesson.id, tab: 'zadania', problemId: lesson.problems[pIndex + 1].id })
      : nextLesson
        ? href({ name: 'lesson', lessonId: nextLesson.id, tab: 'karta' })
        : href({ name: 'path', pathId: path.id });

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
        {tab === 'zadania' && unlocked && (
          <div className="problems-layout">
            <ol className="problem-list">
              {lesson.problems.map((p) => {
                const st = progress.problems[p.id];
                return (
                  <li key={p.id}>
                    <a className={`problem-link ${p === currentProblem ? 'active' : ''} ${st?.solved ? 'solved' : ''}`} href={href({ name: 'lesson', lessonId: lesson.id, tab: 'zadania', problemId: p.id })}>
                      <span className="pl-check">{st?.solved ? '✔' : '·'}</span>
                      <span className="pl-title">{p.title}</span>
                      <span className="stars small">{'★'.repeat(p.difficulty)}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
            <ProblemSolver key={currentProblem.id} problem={currentProblem} nextHref={nextHref} />
          </div>
        )}
      </div>
    </div>
  );
}
