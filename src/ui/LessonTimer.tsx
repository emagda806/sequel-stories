import { useEffect, useState } from 'react';
import '../styles/timer.css';

type TimerState = { start: number; end?: number };

const key = (lessonId: string) => `sequel-stories:timer:${lessonId}`;
const load = (lessonId: string): TimerState | null => {
  try {
    const v = JSON.parse(localStorage.getItem(key(lessonId)) ?? 'null');
    return v && typeof v.start === 'number' ? v : null;
  } catch {
    return null;
  }
};
/** Rekord rundy na czas: najlepszy i ostatni ukończony czas (ms), liczba ukończonych prób. */
export type TimerRecord = { best: number; last: number; runs: number; date: string };
const recordKey = (lessonId: string) => `sequel-stories:timer-record:${lessonId}`;

/** Rekord lekcji; dla wyniku sprzed wprowadzenia rekordów — z zapisanego stanu zegara. */
export function loadTimerRecord(lessonId: string): TimerRecord | null {
  try {
    const v = JSON.parse(localStorage.getItem(recordKey(lessonId)) ?? 'null');
    if (v && typeof v.best === 'number') return v;
  } catch { /* ignoruj */ }
  const s = load(lessonId);
  if (s?.end === undefined) return null;
  const ms = s.end - s.start;
  return { best: ms, last: ms, runs: 1, date: new Date(s.end).toISOString().slice(0, 10) };
}

/** Wynik zapisany przed wprowadzeniem rekordów: utrwal go, zanim stan zegara zostanie nadpisany. */
function keepLegacyResult(lessonId: string) {
  try {
    if (localStorage.getItem(recordKey(lessonId))) return;
    const old = loadTimerRecord(lessonId);
    if (old) localStorage.setItem(recordKey(lessonId), JSON.stringify(old));
  } catch { /* ignoruj */ }
}

function saveTimerRecord(lessonId: string, ms: number) {
  const prev = loadTimerRecord(lessonId);
  const rec: TimerRecord = {
    best: prev ? Math.min(prev.best, ms) : ms,
    last: ms,
    runs: (prev?.runs ?? 0) + 1,
    date: new Date().toISOString().slice(0, 10),
  };
  try { localStorage.setItem(recordKey(lessonId), JSON.stringify(rec)); } catch { /* ignoruj */ }
}

export const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Zegar screenu technicznego: start ręczny, zatrzymuje się sam, gdy wszystkie zadania lekcji są rozwiązane.
 * Nie blokuje rozwiązywania — pokazuje tylko, czy zmieściłaś się w limicie. Wynik zostaje w localStorage.
 */
export function LessonTimer({ lessonId, limitMin, count, allSolved }: { lessonId: string; limitMin: number; count: number; allSolved: boolean }) {
  const [state, setState] = useState<TimerState | null>(() => load(lessonId));
  const [now, setNow] = useState(() => Date.now());
  const limit = limitMin * 60_000;

  const save = (s: TimerState | null) => {
    keepLegacyResult(lessonId);
    setState(s);
    try {
      if (s) localStorage.setItem(key(lessonId), JSON.stringify(s));
      else localStorage.removeItem(key(lessonId));
    } catch { /* ignoruj */ }
  };

  const running = !!state && state.end === undefined;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // wszystkie zadania rozwiązane — zatrzymaj zegar
  useEffect(() => {
    if (running && allSolved && state) {
      const end = Date.now();
      saveTimerRecord(lessonId, end - state.start);
      save({ start: state.start, end });
    }
  }, [running, allSolved, state]); // eslint-disable-line react-hooks/exhaustive-deps -- save zależy tylko od lessonId

  if (!state) {
    return (
      <div className="lesson-timer">
        <span>Zegar testu: <strong>{limitMin} minut</strong> na {count} zadań. Nie blokuje rozwiązywania — zobaczysz, czy się mieścisz.</span>
        <button className="btn btn-accent" onClick={() => save({ start: Date.now() })}>Start</button>
      </div>
    );
  }
  const elapsed = (state.end ?? now) - state.start;
  const over = elapsed > limit;
  if (state.end !== undefined) {
    return (
      <div className={`lesson-timer ${over ? 'timer-over' : 'timer-ok'}`}>
        <span>
          Czas: <strong>{mmss(elapsed)}</strong> / {mmss(limit)} —{' '}
          {over ? `limit przekroczony o ${mmss(elapsed - limit)}.` : 'zmieściłaś się w limicie!'}
        </span>
        <button className="btn" onClick={() => save({ start: Date.now() })}>Jeszcze raz</button>
      </div>
    );
  }
  return (
    <div className={`lesson-timer timer-running ${over ? 'timer-over' : ''}`} role="timer" aria-live="off">
      <span>Czas: <strong>{mmss(elapsed)}</strong> / {mmss(limit)}{over ? ' — po czasie, ale rozwiązuj dalej' : ''}</span>
      <button className="btn" onClick={() => save(null)}>Zatrzymaj</button>
    </div>
  );
}
