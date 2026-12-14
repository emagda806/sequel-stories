import { useState } from 'react';
import { PATHS } from '../content/paths';
import type { RunResponse } from '../engine/types';
import { db } from '../db/client';
import { bossUnlocked, levelInfo, pathComplete, resetProgress, totalXp, useProgress } from '../state/progress';
import { useLocalState, useRunner } from '../ui/hooks';
import { RunOutput } from '../ui/ResultTable';
import { href } from '../ui/router';
import { BadgeMedal, badgeTier, TIER_LABEL } from '../ui/BadgeMedal';
import { Mascot } from '../ui/Mascot';
import { Sprite } from '../ui/Sprite';
import { SqlEditor } from '../ui/SqlEditor';
import { Window } from '../ui/Window';
import { ProblemSolver } from './ProblemSolver';

export function BossView({ pathId }: { pathId: number }) {
  const progress = useProgress();
  const path = PATHS.find((p) => p.id === pathId);
  if (!path?.boss) return <p>Ta ścieżka nie ma jeszcze bossa.</p>;
  return (
    <div className="boss-view">
      <nav className="breadcrumb">
        <a href="#/">Mapa</a> › <a href={href({ name: 'path', pathId })}>Ścieżka {pathId}</a> › Boss
      </nav>
      {bossUnlocked(path, progress) ? (
        <ProblemSolver problem={path.boss} nextHref={href({ name: 'path', pathId })} />
      ) : (
        <Window title="Boss jeszcze śpi" icon="dragon">
          <Mascot mood="think" size={56}>Ciii… smok drzemie na zapleczu. Zalicz quizy wszystkich lekcji tej ścieżki, to razem go obudzimy.</Mascot>
          <a className="btn" href={href({ name: 'path', pathId })}>◀ Ścieżka {pathId}</a>
        </Window>
      )}
    </div>
  );
}

const CONSOLE_START = `-- Konsola: dowolne zapytania na bazie sklepu.
-- Zmiany danych są zawsze wycofywane.
SELECT s.name, COUNT(*) AS receipts
FROM receipts r
JOIN stores s ON s.store_id = r.store_id
GROUP BY s.name
ORDER BY receipts DESC;`;

export function ConsoleView() {
  const [sql, setSql] = useLocalState('sequel-stories:console', CONSOLE_START);
  const [out, setOut] = useState<RunResponse | null>(null);
  const { run, running } = useRunner();
  const exec = async () => setOut(await run(sql));
  return (
    <div className="console-view">
      <h1 className="pixel-title title-with-icon"><span className="lesson-icon"><Sprite name="magnifier" size={36} /></span> Konsola SQL</h1>
      <p className="muted">Swobodne zapytania na pełnej bazie. Każde wykonuje się w transakcji tylko do odczytu — niczego nie zepsujesz. Schemat masz pod przyciskiem „Schemat”.</p>
      <SqlEditor value={sql} onChange={setSql} onRun={exec} minHeight={220} ariaLabel="Konsola SQL" />
      <div className="row">
        <button className="btn btn-accent" onClick={exec} disabled={running}>{running ? '…' : '▶ Uruchom'}</button>
        <button className="btn" onClick={() => db.reset().then(() => setOut(null))} title="Wczytaj bazę od nowa">↺ Resetuj bazę</button>
        <span className="muted small">Ctrl/⌘+Enter</span>
      </div>
      <RunOutput response={out} sql={sql} />
    </div>
  );
}

export function BadgesView() {
  const progress = useProgress();
  const xp = totalXp(PATHS, progress);
  const lvl = levelInfo(xp);
  const solved = Object.values(progress.problems).filter((p) => p.solved).length;
  const quizzes = Object.values(progress.quizzes).filter((q) => q.passed).length;
  const earnedCount = PATHS.filter((p) => pathComplete(p, progress)).length;
  return (
    <div className="badges-view">
      <h1 className="pixel-title">Odznaki i statystyki</h1>
      <Mascot mood={earnedCount > 0 ? 'cheer' : 'happy'} size={56}>
        {earnedCount > 0
          ? `Masz już ${earnedCount} ${earnedCount === 1 ? 'odznakę' : earnedCount < 5 ? 'odznaki' : 'odznak'}! Ramki są owocowe: od truskawkowej przez miętową, jagodową, śliwkową i brzoskwiniową aż do złotej za finał.`
          : 'Tu trzymamy gablotę z odznakami. Za każdą ukończoną ścieżkę dostajesz jedną — ramki są owocowe, od truskawkowej do złotej za finał.'}
      </Mascot>
      <div className="stats">
        <div className="stat stat-pink"><Sprite name="star" size={32} /><span className="stat-num">{lvl.level}</span><span>poziom · {lvl.title}</span></div>
        <div className="stat stat-butter"><Sprite name="coin" size={32} /><span className="stat-num">{xp}</span><span>XP</span></div>
        <div className="stat stat-mint"><Sprite name="heart" size={32} /><span className="stat-num">{quizzes}</span><span>zaliczone quizy</span></div>
        <div className="stat stat-blue"><Sprite name="apple" size={32} /><span className="stat-num">{solved}</span><span>rozwiązane zadania</span></div>
      </div>
      <div className="badge-grid">
        {PATHS.map((p) => {
          const earned = pathComplete(p, progress);
          return (
            <div key={p.id} className={`badge badge-${badgeTier(p.id)} ${earned ? 'badge-earned' : ''}`}>
              <BadgeMedal path={p} earned={earned} />
              <p className="badge-name">{p.badge.name}</p>
              <p className="badge-tier small">odznaka {TIER_LABEL[badgeTier(p.id)]}</p>
              <p className="small muted">{earned ? p.badge.description : p.lessons.length ? (bossUnlocked(p, progress) ? 'Pokonaj bossa i rozwiąż wszystkie zadania' : `Ukończ ścieżkę ${p.id}`) : 'Ścieżka w przygotowaniu'}</p>
            </div>
          );
        })}
      </div>
      <div className="danger-zone">
        <button
          className="btn btn-danger btn-small"
          onClick={() => {
            if (window.confirm('Na pewno usunąć cały postęp (XP, quizy, zadania)? Tego nie da się cofnąć.')) {
              resetProgress();
              Object.keys(localStorage).filter((k) => k.startsWith('sequel-stories:draft:')).forEach((k) => localStorage.removeItem(k));
            }
          }}
        >
          Wyzeruj postęp
        </button>
      </div>
    </div>
  );
}
