import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Mascot, type MascotMood } from './Mascot';
import '../styles/tour.css';

/** Klucz localStorage: oprowadzanie obejrzane (albo pominięte). */
export const TOUR_KEY = 'sequel-stories:tour';

interface Step {
  /** Selektor podświetlanego elementu; brak = Tosia na środku ekranu. */
  target?: string;
  mood: MascotMood;
  text: ReactNode;
}

const STEPS: Step[] = [
  {
    mood: 'cheer',
    text: (
      <>
        <p>Cześć! Jestem <strong>Tosia</strong> i prowadzę zmianę w sieci sklepów <strong>Truskaweczka</strong>.</p>
        <p>Zanim zaczniesz, oprowadzę Cię po sklepie. To zajmie minutę.</p>
      </>
    ),
  },
  {
    target: '.map-node',
    mood: 'happy',
    text: (
      <p>
        To <strong>Alejka 1</strong>. Każda alejka to jedna ścieżka: karta składni, quiz, a potem zadania na prawdziwej bazie sklepu.
        Na końcu ścieżki czeka boss.
      </p>
    ),
  },
  {
    target: '.map-escalator',
    mood: 'happy',
    text: (
      <p>
        Schody prowadzą na <strong>piętro 2</strong>, gdzie robisz analizy dla biznesu. Stamtąd winda jedzie na <strong>piętro 3</strong>,
        czyli na rozmowę rekrutacyjną.
      </p>
    ),
  },
  {
    target: '.main-nav a[href="#/powtorki"]',
    mood: 'happy',
    text: (
      <p>
        Codziennie zbieram dla Ciebie <strong>powtórki</strong>: fiszki, pytania i zadania z tego, co już przerobiłaś.
        Dzięki nim wiedza zostaje na dłużej.
      </p>
    ),
  },
  {
    target: '.main-nav a[href="#/konsola"]',
    mood: 'happy',
    text: (
      <p>
        W <strong>konsoli</strong> piszesz dowolne zapytania do bazy. Przycisk <strong>Schemat</strong> w prawym górnym rogu pokazuje
        wszystkie tabele.
      </p>
    ),
  },
  {
    target: '.main-nav a[href="#/gablota"]',
    mood: 'think',
    text: (
      <>
        <p>
          Najważniejsze: postęp zapisuje się <strong>tylko w tej przeglądarce</strong> i znika po wyczyszczeniu jej danych.
        </p>
        <p>W <strong>Gablocie</strong> pobierzesz kopię do pliku JSON i wczytasz ją później, także na innym komputerze.</p>
      </>
    ),
  },
  {
    mood: 'cheer',
    text: (
      <p>
        To wszystko! Zacznij od Alejki 1. Jeśli zechcesz obejrzeć to jeszcze raz, kliknij <strong>Oprowadź mnie</strong> przy powitaniu na mapie.
      </p>
    ),
  },
];

const PAD = 6;
const GAP = 18;
const MARGIN = 16;

interface Box { left: number; top: number; width: number; height: number }

function measure(sel: string | undefined): Box | null {
  const el = sel ? document.querySelector(sel) : null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { left: r.left - PAD, top: r.top - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD };
}

/** Oprowadzanie po aplikacji: Tosia wychodzi ze sklepu na mapie i przechodzi do kolejnych miejsc. */
export function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [walking, setWalking] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  /** Czy Tosia doszła już na miejsce bieżącego kroku (wcześniej przewijanie jej nie przestawia). */
  const placed = useRef(false);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  // pozycja startowa: przy sklepie z powitania, skąd Tosia „wychodzi”
  useLayoutEffect(() => {
    const shop = document.querySelector('.map-hello-shop')?.getBoundingClientRect();
    if (shop) setPos({ left: shop.left + shop.width / 2 - 44, top: shop.bottom - 110 });
  }, []);

  const place = useCallback(() => {
    const b = measure(step.target);
    setBox(b);
    const w = card.current?.offsetWidth ?? 440;
    const h = card.current?.offsetHeight ?? 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left: number;
    let top: number;
    if (vw <= 600) {
      // telefon: dymek na całą szerokość, u dołu ekranu (albo u góry, gdy cel jest w dolnej połowie)
      left = MARGIN / 2;
      top = b && b.top + b.height / 2 > vh / 2 ? MARGIN / 2 : vh - h - MARGIN / 2;
    } else if (!b) {
      left = (vw - w) / 2;
      top = (vh - h) / 2;
    } else {
      left = b.left + b.width / 2 - 48;
      top = b.top + b.height + GAP + h <= vh - MARGIN ? b.top + b.height + GAP : b.top - GAP - h;
    }
    const m = vw <= 600 ? MARGIN / 2 : MARGIN;
    setPos({ left: Math.max(m, Math.min(left, vw - w - m)), top: Math.max(m, Math.min(top, vh - h - m)) });
  }, [step.target]);

  // przejście do kroku: przewiń do celu, potem Tosia idzie na miejsce
  useEffect(() => {
    const el = step.target ? document.querySelector(step.target) : null;
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setWalking(true);
    placed.current = false;
    // na start Tosia chwilę stoi w drzwiach sklepu, potem wychodzi
    const t1 = window.setTimeout(() => { placed.current = true; place(); }, el ? 350 : i === 0 ? 900 : 60);
    const t2 = window.setTimeout(() => setWalking(false), i === 0 ? 1900 : 1100);
    next.current?.focus({ preventScroll: true });
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [i, place, step.target]);

  useEffect(() => {
    const follow = () => { if (placed.current) place(); };
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, { passive: true });
    return () => { window.removeEventListener('resize', follow); window.removeEventListener('scroll', follow); };
  }, [place]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, STEPS.length - 1));
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hole = box ?? { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label="Oprowadzanie po aplikacji">
      <div className="tour-catcher" />
      <div className={`tour-spot ${box ? '' : 'tour-spot-none'}`} style={hole} />
      <div
        ref={card}
        className={`tour-card ${i === 0 ? 'tour-first' : ''} ${walking ? 'tour-walking' : ''} ${pos ? '' : 'tour-hidden'}`}
        style={pos ?? undefined}
      >
        <Mascot key={i} mood={step.mood} size={88}>
          {step.text}
          <div className="tour-actions">
            <span className="tour-count">{i + 1}/{STEPS.length}</span>
            {!last && <button className="btn btn-small" onClick={onClose}>Pomiń</button>}
            {i > 0 && <button className="btn btn-small" onClick={() => setI(i - 1)}>Wstecz</button>}
            <button ref={next} className="btn btn-small btn-accent" onClick={() => (last ? onClose() : setI(i + 1))}>
              {last ? 'Zaczynamy' : i === 0 ? 'Oprowadź mnie' : 'Dalej'}
            </button>
          </div>
        </Mascot>
      </div>
    </div>,
    document.body,
  );
}
