import { useEffect, useRef, useState } from 'react';
import { PATHS } from './content/paths';
import { levelInfo, pathComplete, totalXp, useProgress } from './state/progress';
import { useDbStatus } from './ui/hooks';
import { useRoute } from './ui/router';
import { SchemaPanel } from './ui/SchemaPanel';
import { Sprite } from './ui/Sprite';
import { LessonView } from './views/LessonView';
import { MapView } from './views/MapView';
import { GablotaView, SummaryView } from './views/MasteryViews';
import { BadgesView, BossView, ConsoleView } from './views/OtherViews';
import { PathView } from './views/PathView';
import { ReviewView } from './views/ReviewView';
import { StoryView } from './views/StoryView';

type Toast = { id: number; text: string; kind: 'xp' | 'badge' | 'level' };

function useToasts() {
  const progress = useProgress();
  const xp = totalXp(PATHS, progress);
  const badges = PATHS.filter((p) => pathComplete(p, progress)).map((p) => p.badge.name);
  const prev = useRef({ xp, badges, level: levelInfo(xp).level });
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    const add: Toast[] = [];
    const level = levelInfo(xp).level;
    if (xp > prev.current.xp) add.push({ id: Date.now(), text: `+${xp - prev.current.xp} XP`, kind: 'xp' });
    if (level > prev.current.level) add.push({ id: Date.now() + 1, text: `Awans! Poziom ${level}: ${levelInfo(xp).title}`, kind: 'level' });
    for (const b of badges) if (!prev.current.badges.includes(b)) add.push({ id: Date.now() + 2, text: `Nowa odznaka: ${b}`, kind: 'badge' });
    prev.current = { xp, badges, level };
    if (add.length) {
      setToasts((t) => [...t, ...add]);
      const ids = add.map((a) => a.id);
      setTimeout(() => setToasts((t) => t.filter((x) => !ids.includes(x.id))), 3500);
    }
  }, [xp, badges.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  return toasts;
}

function Header({ onSchema, schemaOpen }: { onSchema: () => void; schemaOpen: boolean }) {
  const progress = useProgress();
  const status = useDbStatus();
  const xp = totalXp(PATHS, progress);
  const lvl = levelInfo(xp);
  const route = useRoute();
  return (
    <header className="app-header">
      <a className="logo" href="#/">
        <Sprite name="cart" size={36} />
        <span className="logo-text">SEQUEL<br />STORIES</span>
        <span className="logo-sparkle twinkle"><Sprite name="sparkle" size={14} /></span>
      </a>
      <nav className="main-nav">
        <a className={route.name === 'map' || route.name === 'path' || route.name === 'lesson' || route.name === 'boss' || route.name === 'story' ? 'active' : ''} href="#/">Mapa</a>
        <a className={route.name === 'console' ? 'active' : ''} href="#/konsola">Konsola</a>
        <a className={route.name === 'badges' ? 'active' : ''} href="#/odznaki">Odznaki</a>
        <a className={route.name === 'review' ? 'active' : ''} href="#/powtorki">Powtórki</a>
        <a className={route.name === 'shelf' || route.name === 'summary' ? 'active' : ''} href="#/gablota">Gablota</a>
      </nav>
      <div className="xp" title={`${xp} XP łącznie`}>
        <span className="xp-level">Poz. {lvl.level}</span>
        <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={lvl.needed} aria-valuenow={lvl.current} aria-label="Pasek doświadczenia">
          <span style={{ width: `${(lvl.current / lvl.needed) * 100}%` }} />
        </div>
        <span className="xp-text">{lvl.current}/{lvl.needed} XP · {lvl.title}</span>
      </div>
      <span className={`db-status db-${status.state}`} title={status.state === 'error' ? status.message : undefined}>
        {status.state === 'loading' ? '◌ ładuję bazę…' : status.state === 'ready' ? '● baza gotowa' : '✖ błąd bazy'}
      </span>
      <button className={`btn btn-small ${schemaOpen ? 'btn-accent' : ''}`} onClick={onSchema} aria-expanded={schemaOpen} title="Schemat bazy (Alt+S)">
        ▤ Schemat
      </button>
    </header>
  );
}

export function App() {
  const route = useRoute();
  const [schemaOpen, setSchemaOpen] = useState(false);
  const toasts = useToasts();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 's' || e.key === 'ś' || e.code === 'KeyS')) { e.preventDefault(); setSchemaOpen((o) => !o); }
      if (e.key === 'Escape') setSchemaOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [route.name, route.name === 'lesson' ? route.lessonId + route.tab : route.name === 'story' ? `${route.chapter}${route.recap}` : '']);

  return (
    <div className={`app ${schemaOpen ? 'with-schema' : ''}`}>
      <Header onSchema={() => setSchemaOpen((o) => !o)} schemaOpen={schemaOpen} />
      <main className="main">
        {route.name === 'map' && <MapView />}
        {route.name === 'path' && <PathView pathId={route.pathId} />}
        {route.name === 'lesson' && <LessonView lessonId={route.lessonId} tab={route.tab} problemId={route.problemId} />}
        {route.name === 'boss' && <BossView pathId={route.pathId} />}
        {route.name === 'console' && <ConsoleView />}
        {route.name === 'badges' && <BadgesView />}
        {route.name === 'summary' && <SummaryView pathId={route.pathId} />}
        {route.name === 'shelf' && <GablotaView />}
        {route.name === 'review' && <ReviewView />}
        {route.name === 'story' && <StoryView storyId={route.storyId} chapter={route.chapter} recap={route.recap} />}
      </main>
      <SchemaPanel open={schemaOpen} onClose={() => setSchemaOpen(false)} />
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <Sprite name={t.kind === 'badge' ? 'heart' : t.kind === 'level' ? 'star' : 'coin'} size={24} /> {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
