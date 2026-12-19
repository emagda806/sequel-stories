import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PATHS } from '../content/paths';
import type { Path } from '../content/types';
import { pathComplete, pathProgressRatio, useProgress } from '../state/progress';
import { ElevatorScene, InterviewPanel, MapElevator, OfficeDecor } from '../ui/Elevator';
import { EscalatorScene, MapEscalator } from '../ui/Escalator';
import { useLocalState } from '../ui/hooks';
import { MapCart } from '../ui/MapCart';
import { MapProps } from '../ui/MapProps';
import { OfficeProps } from '../ui/OfficeProps';
import { MapStoryNode } from '../ui/StoryProp';
import '../styles/floor2.css';
import { Mascot } from '../ui/Mascot';
import { PathReviewMeter, ReviewNote } from '../ui/ReviewWidgets';
import { href } from '../ui/router';
import { Sprite } from '../ui/Sprite';
import { Tour, TOUR_KEY } from '../ui/Tour';

type Pt = [number, number];

/** Parter: pozycje węzłów na planszy (w %): pętla po alejkach sklepu. */
const NODES: Pt[] = [
  [17, 25], [35, 17], [54, 25], [73, 17], [91, 27],
  [90, 76], [72, 86], [54, 76], [36, 86], [18, 76],
];
/** Schody na parterze: własny pas przy lewej krawędzi (węzły odsunięte w prawo), droga z alejki 10 skręca do nich. */
const ESCALATOR_UP: Pt = [7, 50];

/** Piętro 2 (biuro analityków): schody w dół na początku drogi, dalej alejki 11–15. */
const ESCALATOR_DOWN: Pt = [7, 58];
/** Pętla jak na parterze: górny rząd 11–14 pod ścianą, dolny rząd 15–17 od prawej do lewej, biurka pośrodku. */
const NODES2: Pt[] = [[24, 36], [43, 33], [62, 36], [81, 33], [84, 79], [63, 82], [42, 79]];
/** Winda na piętro 3: na końcu dolnego rzędu, za alejką 17. */
const ELEVATOR_UP: Pt = [21, 72];
/** Dodatek „Tosia szuka miejsca na sklep”: kafelek przy drodze między alejkami 14 i 15. */
const STORY_NODE: Pt = [93, 55];

/** Piętro 3 (rekrutacja): winda w dół z lewej, gabinet pośrodku, ścieżka 18 przed biurkiem. */
const ELEVATOR_DOWN3: Pt = [9, 58];
const NODES3: Pt[] = [[84, 66]];

type DecorSprite = 'cart' | 'crate' | 'receipt' | 'coin' | 'sparkle';
type Decor = { sprite: DecorSprite; x: number; y: number; size: number; twinkle?: boolean };
const DECOR: Decor[] = [
  { sprite: 'crate', x: 95, y: 49, size: 34 },
  { sprite: 'crate', x: 95, y: 56, size: 28 },
  { sprite: 'receipt', x: 45, y: 95, size: 20 },
  { sprite: 'coin', x: 61, y: 6, size: 18 },
  { sprite: 'sparkle', x: 19, y: 6, size: 14, twinkle: true },
  { sprite: 'sparkle', x: 82, y: 95, size: 14, twinkle: true },
];

/** Piętro 1: ścieżki składni (plansza z alejkami). Piętro 2: analizy biznesowe. */
const FLOOR1 = PATHS.filter((p) => (p.floor ?? 1) === 1);
const FLOOR2 = PATHS.filter((p) => p.floor === 2);
const FLOOR3 = PATHS.filter((p) => p.floor === 3);

/** Szerokość, w której projektujemy plansze (pełna szerokość kolumny treści). */
const BOARD_W = 1140;

/**
 * Plansza ma stały układ w szerokości BOARD_W i jest skalowana jako całość do dostępnego miejsca,
 * więc rekwizyty, postacie i węzły nie nachodzą na siebie na węższym ekranie.
 * Na wąskim ekranie (lista alejek, max-width 900px) skalowania nie ma.
 */
function useBoardScale() {
  const frame = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const f = frame.current, b = board.current;
    if (!f || !b) return;
    const narrow = window.matchMedia('(max-width: 900px)');
    const measure = () => {
      if (narrow.matches) { setFit(null); return; }
      const scale = Math.min(1, f.clientWidth / BOARD_W);
      setFit({ scale, height: b.offsetHeight * scale });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(f);
    narrow.addEventListener('change', measure);
    measure();
    return () => { ro.disconnect(); narrow.removeEventListener('change', measure); };
  }, []);
  return { frame, board, fit };
}

/** Plansza piętra: droga, dekoracje, wózek i węzły ścieżek; `extra` — elementy dodatkowe (schody). */
function Board({ paths, nodes, road, decor, extra, withProps, office, interview, after }: { paths: Path[]; nodes: Pt[]; road: Pt[]; decor: Decor[]; extra: ReactNode; withProps?: boolean; office?: boolean; interview?: boolean; after?: { pathId: number; node: ReactNode } }) {
  const progress = useProgress();
  const firstOpen = paths.findIndex((p) => p.lessons.length > 0 && !pathComplete(p, progress));
  // wózek stoi przy alejce, którą teraz przerabiasz (gdy wszystko ukończone — przy ostatniej dostępnej)
  const cartIndex = firstOpen >= 0 ? firstOpen : Math.max(0, paths.map((p) => p.lessons.length > 0).lastIndexOf(true));
  const points = road.map(([x, y]) => `${x},${y}`).join(' ');
  const { frame, board, fit } = useBoardScale();
  return (
    <div ref={frame} className="map-board-frame" style={fit ? { height: fit.height } : undefined}>
    <div
      ref={board}
      className={`map-board ${office ? 'office-board' : ''} ${interview ? 'interview-board' : ''}`}
      role="list"
      style={fit ? { width: BOARD_W, transform: `scale(${fit.scale})`, transformOrigin: '0 0' } : undefined}
    >
      {interview && <div className="interview-rug map-decor-rug" aria-hidden />}
      <svg className="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <polyline className="road-edge" points={points} />
        <polyline className="road" points={points} />
      </svg>
      {decor.map((d, i) => (
        <div key={i} className={`map-decor ${d.twinkle ? 'twinkle' : ''}`} style={{ left: `${d.x}%`, top: `${d.y}%`, animationDelay: `${i * 300}ms` }} aria-hidden>
          <Sprite name={d.sprite} size={d.size} />
        </div>
      ))}
      {withProps && <MapProps />}
      {office && <OfficeProps />}
      {interview && <OfficeDecor scale={3} />}
      {interview && (
        <div className="map-decor interview-decor" style={{ left: '47%', top: '50%' }} aria-hidden>
          <InterviewPanel scale={5} />
        </div>
      )}
      <MapCart nodes={nodes} index={cartIndex} first={interview ? [-12, 13] : undefined} />
      {extra}
      {paths.map((p, i) => {
        const [x, y] = nodes[i];
        const available = p.lessons.length > 0;
        const done = pathComplete(p, progress);
        const ratio = pathProgressRatio(p, progress);
        const state = done ? 'done' : !available ? 'locked' : i === firstOpen ? 'current' : 'open';
        const content = (
          <>
            <span className="node-tile">
              <Sprite name={p.sprite} size={44} dim={!available} />
              {!available && <span className="node-lock"><Sprite name="lock" size={22} /></span>}
              {done && <span className="node-star"><Sprite name="heart" size={22} /></span>}
              {state === 'current' && <span className="node-sparkle twinkle"><Sprite name="sparkle" size={18} /></span>}
            </span>
            <span className="node-num aisle-sign">Alejka {p.id}</span>
            <span className="node-title">{p.title}</span>
            {available ? (
              <span className="node-bar" aria-label={`Postęp ${Math.round(ratio * 100)}%`}><span style={{ width: `${ratio * 100}%` }} /></span>
            ) : (
              <span className="node-soon">wkrótce</span>
            )}
            {available && <PathReviewMeter pathId={p.id} />}
          </>
        );
        return (
          <Fragment key={p.id}>
          <div role="listitem" className={`map-node node-${state}`} style={{ left: `${x}%`, top: `${y}%` }}>
            {available ? (
              <a href={href({ name: 'path', pathId: p.id })} title={p.subtitle}>{content}</a>
            ) : (
              <div title={`${p.subtitle} — w przygotowaniu`}>{content}</div>
            )}
          </div>
          {after?.pathId === p.id && after.node}
          </Fragment>
        );
      })}
    </div>
    </div>
  );
}

export function MapView() {
  const [floorRaw, setFloor] = useLocalState('sequel-stories:floor', '1');
  const [tourSeen, setTourSeen] = useLocalState(TOUR_KEY, '');
  const closeTour = useCallback(() => setTourSeen('1'), [setTourSeen]);
  const progress = useProgress();
  // finał sprawdza wszystko z pięter 1–2: liczymy ukończone ścieżki, żeby uprzedzić przed tematami, których jeszcze nie było
  const before = PATHS.filter((p) => (p.floor ?? 1) < 3);
  const doneBefore = before.filter((p) => pathComplete(p, progress)).length;
  const floor = FLOOR3.length > 0 && floorRaw === '3' ? 3 : FLOOR2.length > 0 && floorRaw === '2' ? 2 : 1;
  const [riding, setRiding] = useState(false);
  const [lifting, setLifting] = useState(false);
  const arrive = useCallback(() => { setRiding(false); setFloor('2'); window.scrollTo(0, 0); }, [setFloor]);
  const arriveTop = useCallback(() => { setLifting(false); setFloor('3'); window.scrollTo(0, 0); }, [setFloor]);
  const goTo = (f: '1' | '2') => { setFloor(f); window.scrollTo(0, 0); };
  // droga parteru kończy się przy alejce 10 i skręca do schodów (podstawa schodów nieco poniżej środka)
  const road1: Pt[] = FLOOR2.length > 0 ? [...NODES, [ESCALATOR_UP[0], ESCALATOR_UP[1] + 9]] : NODES;
  const road2: Pt[] = [[ESCALATOR_DOWN[0], ESCALATOR_DOWN[1] + 9], ...NODES2.slice(0, FLOOR2.length), ...(FLOOR3.length > 0 ? [[ELEVATOR_UP[0], ELEVATOR_UP[1] + 8] as Pt] : [])];
  const road3: Pt[] = [[ELEVATOR_DOWN3[0], ELEVATOR_DOWN3[1] + 8], [ELEVATOR_DOWN3[0] + 6, 84], [NODES3[0][0] - 14, 84], NODES3[0]];

  return (
    <div className="map-view">
      <h1 className="pixel-title">{floor === 1 ? 'Mapa ścieżek' : floor === 2 ? 'Piętro 2: Analityczka w akcji' : 'Piętro 3: Rekrutacja'}</h1>
      {riding && <EscalatorScene onDone={arrive} />}
      {floor === 1 && !tourSeen && <Tour onClose={closeTour} />}
      {lifting && <ElevatorScene onDone={arriveTop} />}
      {floor === 1 ? (
        <>
          <div className={`map-hello ${floor === 1 && !tourSeen ? 'map-hello-touring' : ''}`}>
            <span className="map-hello-shop" aria-hidden><Sprite name="shop" size={128} /></span>
            <Mascot mood="happy">
              <p>
                Cześć! Jestem <strong>Tosia</strong> i prowadzę zmianę w sieci sklepów <strong>Truskaweczka</strong>. Szukamy analityczki — pomożesz?
              </p>
              <p>
                Każda ścieżka to jeden dział wiedzy: najpierw karta składni, potem quiz, a po jego zdaniu zadania na prawdziwej bazie sklepu.
                Na końcu ścieżki czeka boss.
              </p>
              <ReviewNote />
              <p className="tour-replay">
                <button className="btn btn-small" onClick={() => setTourSeen('')}>Oprowadź mnie</button>
              </p>
            </Mascot>
          </div>
          <Board
            paths={FLOOR1}
            nodes={NODES}
            road={road1}
            decor={DECOR}
            withProps
            extra={FLOOR2.length > 0 && <MapEscalator direction="up" x={ESCALATOR_UP[0]} y={ESCALATOR_UP[1]} onClick={() => setRiding(true)} />}
          />
        </>
      ) : floor === 2 ? (
        <>
          <div className="map-hello">
            <Mascot mood="cheer">
              <p>
                Witaj na piętrze analityków! Tu nie uczymy się już składni, tylko <strong>analiz, o które prosi biznes</strong>: trendy, klienci, produkty, operacje.
              </p>
              <p>
                Przy części zadań najpierw ustalasz definicję wskaźnika, a po rozwiązaniu wybierasz, co wynika z wyniku. Przydadzą się CTE i funkcje okna ze ścieżek 5–6.
              </p>
            </Mascot>
          </div>
          <Board
            paths={FLOOR2}
            nodes={NODES2}
            road={road2}
            decor={[]}
            office
            after={{ pathId: 14, node: <MapStoryNode x={STORY_NODE[0]} y={STORY_NODE[1]} /> }}
            extra={
              <>
                <MapEscalator direction="down" x={ESCALATOR_DOWN[0]} y={ESCALATOR_DOWN[1]} onClick={() => goTo('1')} />
                {FLOOR3.length > 0 && <MapElevator direction="up" x={ELEVATOR_UP[0]} y={ELEVATOR_UP[1]} onClick={() => setLifting(true)} />}
              </>
            }
          />
        </>
      ) : (
        <>
          <div className="map-hello">
            <Mascot mood="think">
              <p>
                Ostatnie piętro: <strong>rozmowa rekrutacyjna</strong>. W gabinecie czekają Malinki z HR, Banan z IT i prezes Pomidor.
              </p>
              <p>
                Najpierw rozmowa z HR, potem zadania na czas i rundy tematyczne. Na końcu prezes podejmuje decyzję na podstawie Twojej analizy.
              </p>
              {doneBefore < before.length && (
                <p className="interview-warning">
                  Rozmowa sprawdza wszystko ze ścieżek 1–{before.length}, a masz ukończone <strong>{doneBefore} z {before.length}</strong>.
                  Możesz się rozejrzeć, ale trafisz na tematy, których jeszcze nie było. Najlepiej wrócić tu na końcu.
                </p>
              )}
            </Mascot>
          </div>
          <Board
            paths={FLOOR3}
            nodes={NODES3}
            road={road3}
            decor={[]}
            interview
            extra={<MapElevator direction="down" x={ELEVATOR_DOWN3[0]} y={ELEVATOR_DOWN3[1]} onClick={() => goTo('2')} />}
          />
        </>
      )}
    </div>
  );
}
