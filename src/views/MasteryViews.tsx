import { useState } from 'react';
import { MASTERY_CONFIG } from '../config/mastery';
import { PATHS } from '../content/paths';
import { evaluatePath, formatDate, LEVEL_FRAME_LABEL, LEVEL_LABEL, pct, skillsMarkdown, type MasteryLevel } from '../engine/mastery';
import { exportProgressJson, importProgress, parseProgressJson, repeatPath, today, useProgress } from '../state/progress';
import { Mascot } from '../ui/Mascot';
import { loadTimerRecord, mmss } from '../ui/LessonTimer';
import { BADGE_ART, ProductBadge } from '../ui/ProductBadge';
import { href } from '../ui/router';
import { StoryShelf } from '../ui/StoryProp';
import { Window } from '../ui/Window';
import '../styles/mastery.css';

const LEVELS: MasteryLevel[] = ['cwiczone', 'opanowane', 'mistrzowskie'];

function thresholdText(level: MasteryLevel): string {
  if (level === 'cwiczone') return 'ścieżka ukończona (także z podpowiedziami)';
  const t = MASTERY_CONFIG[level];
  const parts = [`quiz min. ${pct(t.minQuiz)}`, `min. ${pct(t.minNoHint)} zadań bez podpowiedzi`];
  if (t.requireBoss) parts.push('boss zaliczony');
  return parts.join(', ');
}

// ------------------------------------------------------------------ podsumowanie ścieżki
export function SummaryView({ pathId }: { pathId: number }) {
  const progress = useProgress();
  const path = PATHS.find((p) => p.id === pathId);
  if (!path) return <p>Nie ma takiej ścieżki.</p>;
  const e = evaluatePath(path, progress);
  const record = progress.pathRecords?.[String(path.id)];
  const shownLevel = e.level ?? record?.level ?? null;
  const quizLabel = MASTERY_CONFIG.quizBasis === 'first' ? 'średnia z pierwszych podejść' : 'średnia z najlepszych podejść';

  const onRepeat = () => {
    const ok = window.confirm(
      `Zacząć ścieżkę ${path.id} od nowa? Quizy i zadania tej ścieżki zostaną wyczyszczone. Najlepszy wynik, jego data i zdobyte XP zostają.`,
    );
    if (ok) {
      repeatPath(path);
      window.location.hash = href({ name: 'path', pathId: path.id });
    }
  };

  return (
    <div className="mastery-view">
      <h1 className="pixel-title">Podsumowanie ścieżki {path.id}</h1>
      <p className="muted">{path.title}</p>

      <div className="mastery-hero">
        <ProductBadge pathId={path.id} level={shownLevel} size={144} title={`Odznaka: ${BADGE_ART[path.id]?.product}`} />
        <div>
          {e.level ? (
            <>
              <p className="mastery-level-name">Poziom: <strong className={`mastery-tag mastery-tag-${e.level}`}>{LEVEL_LABEL[e.level]}</strong></p>
              <p className="small">Ramka {LEVEL_FRAME_LABEL[e.level]} · {path.badge.name}</p>
            </>
          ) : (
            <p className="mastery-level-name">Ścieżka jeszcze nieukończona</p>
          )}
          {record && (
            <p className="small">
              Najlepszy wynik: <strong>{LEVEL_LABEL[record.level]}</strong> z dnia {formatDate(record.date)}
              {e.level && e.level !== record.level ? ' (to przejście dało niższy poziom, rekord zostaje)' : ''}
            </p>
          )}
        </div>
      </div>

      <div className="mastery-numbers">
        <div className={`mastery-number ${e.quiz >= MASTERY_CONFIG.opanowane.minQuiz ? 'is-ok' : ''}`}>
          <span className="mastery-number-big">{pct(e.quiz)}</span>
          <span>Quiz</span>
          <span className="small muted">{quizLabel}</span>
        </div>
        <div className={`mastery-number ${e.noHint >= MASTERY_CONFIG.opanowane.minNoHint ? 'is-ok' : ''}`}>
          <span className="mastery-number-big">{pct(e.noHint)}</span>
          <span>Zadania bez podpowiedzi</span>
          <span className="small muted">
            {e.noHintCount}/{e.problemCount} samodzielnie · {e.hintedCount} z podpowiedzią · {e.revealedCount} z podglądem rozwiązania
          </span>
        </div>
        <div className={`mastery-number ${e.boss ? 'is-ok' : ''}`}>
          <span className="mastery-number-big">{e.boss ? 'TAK' : 'NIE'}</span>
          <span>Boss zaliczony</span>
          <span className="small muted">
            {!e.bossSolved ? 'boss jeszcze niepokonany' : e.boss ? (path.boss?.title ?? '') : 'pokonany z podglądem rozwiązania'}
          </span>
        </div>
      </div>

      <Window title="Progi poziomów" icon="scroll">
        <ul className="mastery-thresholds">
          {LEVELS.map((lv) => (
            <li key={lv} className={e.level === lv ? 'is-current' : ''}>
              <strong className={`mastery-tag mastery-tag-${lv}`}>{LEVEL_LABEL[lv]}</strong> <span className="small muted">({LEVEL_FRAME_LABEL[lv]} ramka)</span>: {thresholdText(lv)}
            </li>
          ))}
        </ul>
        {e.complete && e.next && (
          <p className="small">Do poziomu <strong>{LEVEL_LABEL[e.next]}</strong> brakuje: {e.nextGaps.join('; ')}. Możesz powtórzyć ścieżkę, liczy się najlepszy wynik.</p>
        )}
        {e.level === 'mistrzowskie' && <p className="small">Najwyższy poziom. Powtórka nic już nie podniesie, ale możesz ćwiczyć dla wprawy.</p>}
      </Window>

      {e.level === 'mistrzowskie' ? (
        <Mascot mood="cheer" size={56}>Mistrzowsko! Każde zadanie samodzielnie i quiz bez pomyłki.</Mascot>
      ) : e.level ? (
        <Mascot mood="happy" size={56}>Ścieżka zaliczona. Jeśli chcesz wyższy poziom, przejdź ją jeszcze raz bez podpowiedzi.</Mascot>
      ) : null}

      <div className="row">
        <a className="btn" href={href({ name: 'path', pathId: path.id })}>Ścieżka {path.id}</a>
        <a className="btn btn-accent" href={href({ name: 'shelf' })}>Gablota z odznakami</a>
        {e.complete && <button className="btn" onClick={onRepeat}>Powtórz ścieżkę</button>}
        {(() => {
          const next = PATHS.find((p) => p.id === path.id + 1 && p.lessons.length > 0);
          return next ? <a className="btn" href={href({ name: 'path', pathId: next.id })}>Ścieżka {next.id}: {next.title}</a> : null;
        })()}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ gablota
function download(name: string, text: string, type = 'text/markdown;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GablotaView() {
  const progress = useProgress();
  const [copied, setCopied] = useState<null | 'ok' | 'fail'>(null);
  const records = progress.pathRecords ?? {};
  const md = skillsMarkdown(PATHS, progress);
  const earned = PATHS.filter((p) => records[String(p.id)]).length;
  const shelves = [PATHS.slice(0, 5), PATHS.slice(5, 10), ...(PATHS.length > 10 ? [PATHS.slice(10)] : [])];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(md);
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <div className="shelf-view">
      <h1 className="pixel-title">Gablota</h1>
      <p className="muted">
        Każda ukończona ścieżka to produkt na półce. Ramka pokazuje najlepszy poziom: brązowa to ćwiczone, srebrna opanowane, złota mistrzowskie.
        Zdobyte: {earned}/{PATHS.length}.
      </p>

      <div className="shelf">
        {shelves.map((row, i) => (
          <div key={i} className="shelf-row">
            {row.map((p) => {
              const r = records[String(p.id)];
              const content = (
                <>
                  <ProductBadge pathId={p.id} level={r?.level ?? null} size={96} title={r ? `${BADGE_ART[p.id]?.product}, ${LEVEL_LABEL[r.level]}` : 'odznaka zablokowana'} />
                  <span className="shelf-name">{p.title}</span>
                  <span className="shelf-meta small">
                    {r ? `${LEVEL_LABEL[r.level]} · ${formatDate(r.date)}` : p.lessons.length ? 'do zdobycia' : 'ścieżka w przygotowaniu'}
                  </span>
                </>
              );
              return r || p.lessons.length ? (
                <a key={p.id} className={`shelf-item ${r ? 'is-earned' : 'is-locked'}`} href={href({ name: r ? 'summary' : 'path', pathId: p.id })}>{content}</a>
              ) : (
                <div key={p.id} className="shelf-item is-locked">{content}</div>
              );
            })}
            <div className="shelf-board" aria-hidden />
          </div>
        ))}
      </div>

      <StoryShelf />

      <Window title="Eksport do skills.md" icon="receipt">
        <p className="small">Jedna linia na ukończoną ścieżkę, z najlepszym wynikiem. Wklej do swojego pliku skills.md.</p>
        <pre className="shelf-md">{md}</pre>
        <div className="row">
          <button className="btn btn-accent" onClick={copy} disabled={earned === 0}>Kopiuj do skills.md</button>
          <button className="btn" onClick={() => download('skills.md', md)} disabled={earned === 0}>Pobierz skills.md</button>
          {copied === 'ok' && <span className="small" role="status">Skopiowano do schowka.</span>}
          {copied === 'fail' && <span className="small" role="status">Nie udało się skopiować, zaznacz tabelę i skopiuj ręcznie.</span>}
        </div>
        {earned === 0 && <p className="small muted">Ukończ pierwszą ścieżkę, a pojawi się tu wiersz do skopiowania.</p>}
      </Window>

      <TimedRoundsWindow />

      <BackupWindow />
    </div>
  );
}

// ------------------------------------------------------------------ rundy na czas
/** Najlepszy i ostatni czas każdej lekcji z limitem czasu (screen techniczny, test online, zadanie domowe). */
function TimedRoundsWindow() {
  const timed = PATHS.flatMap((p) => p.lessons.filter((l) => l.timeLimitMin).map((l) => ({ lesson: l, record: loadTimerRecord(l.id) })));
  if (timed.length === 0) return null;
  const done = timed.filter((t) => t.record).length;
  return (
    <Window title="Rundy na czas" icon="star">
      <p className="small">Najlepszy i ostatni czas rund z zegarem. Zegar staje sam, gdy rozwiążesz wszystkie zadania. Ukończone: {done}/{timed.length}.</p>
      <table className="result-table timed-table">
        <thead>
          <tr><th>Runda</th><th>Limit</th><th>Najlepszy</th><th>Ostatni</th><th>Próby</th></tr>
        </thead>
        <tbody>
          {timed.map(({ lesson, record }) => {
            const limit = (lesson.timeLimitMin ?? 0) * 60_000;
            const tone = (ms: number) => (ms <= limit ? 'timed-ok' : 'timed-over');
            return (
              <tr key={lesson.id}>
                <td><a href={href({ name: 'lesson', lessonId: lesson.id, tab: 'zadania' })}>{lesson.id} {lesson.title}</a></td>
                <td>{lesson.timeLimitMin} min</td>
                <td className={record ? tone(record.best) : 'muted'}>{record ? mmss(record.best) : '—'}</td>
                <td className={record ? tone(record.last) : 'muted'}>{record ? `${mmss(record.last)} · ${formatDate(record.date)}` : '—'}</td>
                <td>{record?.runs ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="small muted">Zielony czas zmieścił się w limicie, czerwony go przekroczył. Czasy są zapisane w tej przeglądarce, poza kopią zapasową postępu.</p>
    </Window>
  );
}

// ------------------------------------------------------------------ kopia zapasowa postępu
function BackupWindow() {
  const [msg, setMsg] = useState<null | { ok: boolean; text: string }>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseProgressJson(await file.text());
    if (!parsed.ok) {
      setMsg({ ok: false, text: parsed.error });
      return;
    }
    const n = Object.values(parsed.progress.problems).filter((p) => p.solved).length;
    if (!window.confirm(`Import zastąpi cały obecny postęp (w pliku: ${n} rozwiązanych zadań). Kontynuować?`)) return;
    importProgress(parsed.progress);
    setMsg({ ok: true, text: 'Postęp wczytany z pliku.' });
  };

  return (
    <Window title="Kopia zapasowa postępu" icon="crate">
      <p className="small">
        Postęp (quizy, zadania, odznaki i powtórki) jest zapisany tylko w tej przeglądarce. Wyczyszczenie danych przeglądarki go usuwa,
        więc co jakiś czas pobierz kopię do pliku.
      </p>
      <div className="row">
        <button className="btn btn-accent" onClick={() => download(`sequel-stories-postep-${today()}.json`, exportProgressJson(), 'application/json')}>
          Eksportuj postęp (JSON)
        </button>
        <label className="btn">
          Importuj z pliku
          <input type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {msg && <span className={`small ${msg.ok ? '' : 'error-text'}`} role="status">{msg.text}</span>}
      </div>
    </Window>
  );
}
