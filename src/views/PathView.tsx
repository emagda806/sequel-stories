import { PATHS } from '../content/paths';
import { QUIZ_PASS_RATIO } from '../content/types';
import { bossUnlocked, lessonComplete, lessonUnlocked, pathComplete, useProgress } from '../state/progress';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { Window } from '../ui/Window';

export function PathView({ pathId }: { pathId: number }) {
  const progress = useProgress();
  const path = PATHS.find((p) => p.id === pathId);
  if (!path) return <p>Nie ma takiej ścieżki.</p>;
  if (!path.lessons.length) {
    return (
      <Window title={`Ścieżka ${path.id}: ${path.title}`} icon="lock">
        <p>Ta ścieżka jest w przygotowaniu. Planowane lekcje:</p>
        <ul>{path.plannedLessons.map((l) => <li key={l}>{l}</li>)}</ul>
        <a className="btn" href="#/">◀ Mapa</a>
      </Window>
    );
  }
  const bossOpen = bossUnlocked(path, progress);
  const bossDone = !!(path.boss && progress.problems[path.boss.id]?.solved);

  return (
    <div className="path-view">
      <nav className="breadcrumb"><a href="#/">Mapa</a> › Ścieżka {path.id}</nav>
      <div className="path-header">
        <Sprite name={path.sprite} size={56} />
        <div>
          <h1 className="pixel-title">Ścieżka {path.id}: {path.title}</h1>
          <p className="muted">{path.subtitle}</p>
        </div>
        {pathComplete(path, progress) && <span className="badge-chip"><Sprite name="star" size={18} /> {path.badge.name}</span>}
      </div>

      <ol className="level-list">
        {path.lessons.map((l, i) => {
          const unlocked = lessonUnlocked(path, i, progress);
          const quiz = progress.quizzes[l.id];
          const solved = l.problems.filter((p) => progress.problems[p.id]?.solved).length;
          const done = lessonComplete(l, progress);
          return (
            <li key={l.id} className={`level ${unlocked ? '' : 'level-locked'} ${done ? 'level-done' : ''}`}>
              <div className="level-icon">
                <Sprite name={unlocked ? l.sprite : 'lock'} size={40} dim={!unlocked} />
                <span className="level-id">{l.id}</span>
              </div>
              <div className="level-main">
                <h3>{l.title} {done && <Sprite name="star" size={18} title="ukończona" />}</h3>
                <p className="muted">{l.summary}</p>
                <div className="level-steps">
                  <span className={`step ${progress.cardsRead[l.id] ? 'step-done' : ''}`}>① Karta</span>
                  <span className={`step ${quiz?.passed ? 'step-done' : ''}`}>
                    ② Quiz {quiz ? `${Math.round(quiz.best * 100)}%` : ''}
                  </span>
                  <span className={`step ${solved === l.problems.length ? 'step-done' : ''}`}>
                    ③ Zadania {solved}/{l.problems.length}
                  </span>
                </div>
              </div>
              <div className="level-actions">
                {unlocked ? (
                  <>
                    <a className="btn" href={href({ name: 'lesson', lessonId: l.id, tab: 'karta' })}>Karta</a>
                    <a className="btn" href={href({ name: 'lesson', lessonId: l.id, tab: 'quiz' })}>Quiz</a>
                    <a className={`btn ${quiz?.passed ? 'btn-accent' : 'btn-disabled'}`} href={href({ name: 'lesson', lessonId: l.id, tab: 'zadania' })} aria-disabled={!quiz?.passed}>
                      {quiz?.passed ? 'Zadania' : '🔒 Zadania'}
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
              <Sprite name={bossOpen ? 'dragon' : 'lock'} size={48} dim={!bossOpen} />
              <span className="level-id">BOSS</span>
            </div>
            <div className="level-main">
              <h3>{path.boss.title} {bossDone && <Sprite name="star" size={18} />}</h3>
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
