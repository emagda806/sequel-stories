import { PATHS } from '../content/paths';
import { QUIZ_PASS_RATIO } from '../content/types';
import { bossUnlocked, lessonComplete, lessonUnlocked, pathComplete, useProgress } from '../state/progress';
import { badgeTier as badgeTierOf } from '../ui/BadgeMedal';
import { href } from '../ui/router';
import { BadgeMedal } from '../ui/BadgeMedal';
import { Mascot } from '../ui/Mascot';
import { Sprite } from '../ui/Sprite';
import { Window } from '../ui/Window';

export function PathView({ pathId }: { pathId: number }) {
  const progress = useProgress();
  const path = PATHS.find((p) => p.id === pathId);
  if (!path) return <p>Nie ma takiej ścieżki.</p>;
  if (!path.lessons.length) {
    return (
      <Window title={`Ścieżka ${path.id}: ${path.title}`} icon={path.sprite}>
        <Mascot mood="think" size={56}>Tę półkę dopiero zatowarowujemy! Lekcje pojawią się w kolejnych dostawach.</Mascot>
        <p>Planowane lekcje:</p>
        <ul>{path.plannedLessons.map((l) => <li key={l}>{l}</li>)}</ul>
        <a className="btn" href="#/">◀ Mapa</a>
      </Window>
    );
  }
  const bossOpen = bossUnlocked(path, progress);
  const bossDone = !!(path.boss && progress.problems[path.boss.id]?.solved);
  const complete = pathComplete(path, progress);
  const lessonsLeft = path.lessons.filter((l) => !lessonComplete(l, progress)).length;
  const started = path.lessons.some((l) => progress.cardsRead[l.id] || progress.quizzes[l.id]);
  const tosia = complete
    ? { mood: 'cheer' as const, text: `Ścieżka ukończona! Odznaka „${path.badge.name}” już czeka w gablocie.` }
    : !started
      ? { mood: 'happy' as const, text: `To Twoja pierwsza półka w tym dziale. Zacznij od karty składni lekcji ${path.lessons[0].id}, a potem zalicz quiz.` }
      : lessonsLeft === 0
        ? { mood: 'cheer' as const, text: 'Wszystkie lekcje zrobione — został tylko boss. Dasz radę!' }
        : { mood: 'happy' as const, text: `Idzie Ci świetnie! ${lessonsLeft === 1 ? 'Została jeszcze 1 lekcja' : `Zostało jeszcze ${lessonsLeft} lekcji`} do ukończenia.` };

  return (
    <div className="path-view">
      <nav className="breadcrumb"><a href="#/">Mapa</a> › Ścieżka {path.id}</nav>
      <div className="path-header">
        <span className="lesson-icon lesson-icon-big"><Sprite name={path.sprite} size={52} /></span>
        <div>
          <h1 className="pixel-title">Ścieżka {path.id}: {path.title}</h1>
          <p className="muted">{path.subtitle}</p>
        </div>
        {complete && <span className={`badge-chip chip-${badgeTierOf(path.id)}`}><BadgeMedal path={path} earned size="small" /> {path.badge.name}</span>}
      </div>
      <Mascot mood={tosia.mood} size={56}>{tosia.text}</Mascot>

      <ol className="level-list">
        {path.lessons.map((l, i) => {
          const unlocked = lessonUnlocked(path, i, progress);
          const quiz = progress.quizzes[l.id];
          const solved = l.problems.filter((p) => progress.problems[p.id]?.solved).length;
          const done = lessonComplete(l, progress);
          return (
            <li key={l.id} className={`level ${unlocked ? '' : 'level-locked'} ${done ? 'level-done' : ''}`}>
              <div className="level-icon">
                <span className="level-sticker">
                  <Sprite name={l.sprite} size={40} dim={!unlocked} />
                  {!unlocked && <span className="node-lock"><Sprite name="lock" size={18} /></span>}
                </span>
                <span className="level-id">{l.id}</span>
              </div>
              <div className="level-main">
                <h3>{l.title} {done && <Sprite name="heart" size={18} title="ukończona" />}</h3>
                <p className="muted">{l.summary}</p>
                <div className="level-steps">
                  <span className={`step ${progress.cardsRead[l.id] ? 'step-done' : ''}`}>{progress.cardsRead[l.id] ? '✔' : '①'} Karta</span>
                  <span className={`step ${quiz?.passed ? 'step-done' : ''}`}>
                    {quiz?.passed ? '✔' : '②'} Quiz {quiz ? `${Math.round(quiz.best * 100)}%` : ''}
                  </span>
                  <span className={`step ${solved === l.problems.length ? 'step-done' : ''}`}>
                    {solved === l.problems.length ? '✔' : '③'} Zadania {solved}/{l.problems.length}
                  </span>
                </div>
              </div>
              <div className="level-actions">
                {unlocked ? (
                  <>
                    <a className="btn" href={href({ name: 'lesson', lessonId: l.id, tab: 'karta' })}>Karta</a>
                    <a className="btn" href={href({ name: 'lesson', lessonId: l.id, tab: 'quiz' })}>Quiz</a>
                    <a className={`btn ${quiz?.passed ? 'btn-accent' : 'btn-disabled'}`} href={href({ name: 'lesson', lessonId: l.id, tab: 'zadania' })} aria-disabled={!quiz?.passed}>
                      {quiz?.passed ? 'Zadania' : <><Sprite name="lock" size={16} /> Zadania</>}
                    </a>
                  </>
                ) : (
                  <span className="muted small">Zalicz quiz lekcji {path.lessons[i - 1].id} (min. {QUIZ_PASS_RATIO * 100}%)</span>
                )}
              </div>
            </li>
          );
        })}
        {path.boss && (
          <li className={`level level-boss ${bossOpen ? '' : 'level-locked'} ${bossDone ? 'level-done' : ''}`}>
            <div className="level-icon">
              <span className="level-sticker level-sticker-boss">
                <Sprite name="dragon" size={44} dim={!bossOpen} />
                {!bossOpen && <span className="node-lock"><Sprite name="lock" size={18} /></span>}
              </span>
              <span className="level-id">BOSS</span>
            </div>
            <div className="level-main">
              <h3>{path.boss.title} {bossDone && <Sprite name="heart" size={18} />}</h3>
              <p className="muted">Większe zadanie łączące wszystkie tematy ścieżki.</p>
            </div>
            <div className="level-actions">
              {bossOpen ? (
                <a className="btn btn-danger" href={href({ name: 'boss', pathId: path.id })}>{bossDone ? 'Zagraj ponownie' : 'Walcz!'}</a>
              ) : (
                <span className="muted small">Zalicz wszystkie quizy ścieżki</span>
              )}
            </div>
          </li>
        )}
      </ol>
    </div>
  );
}
