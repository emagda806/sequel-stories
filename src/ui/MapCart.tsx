import { useEffect, useRef, useState } from 'react';
import { Sprite } from './Sprite';

const KEY = 'sequel-stories:cart';
const STEP_MS = 650;

/** Miejsce wózka przy alejce `i`: kółka na drodze w połowie odcinka przed jej węzłem (przy pierwszej — z lewej strony),
 *  z dala od tabliczek i podpisów. */
function spot(nodes: [number, number][], i: number, first: [number, number] = [-9, 4]): [number, number] {
  const [x, y] = nodes[i];
  if (i === 0) return [x + first[0], y + first[1]];
  const [px, py] = nodes[i - 1];
  const t = 0.5;
  return [px + (x - px) * t, py + (y - py) * t];
}

/**
 * Wózek na planszy: stoi przy alejce, którą teraz przerabiasz. Gdy przejdziesz dalej,
 * przejeżdża po drodze przez kolejne alejki (zapamiętuje, gdzie stał ostatnio).
 */
/** `first` — przesunięcie wózka przy pierwszej alejce planszy (w %), gdy domyślne trafia na podpis. */
export function MapCart({ nodes, index, first }: { nodes: [number, number][]; index: number; first?: [number, number] }) {
  const start = (() => {
    const saved = Number(localStorage.getItem(KEY));
    return Number.isInteger(saved) && saved >= 0 && saved < nodes.length ? saved : index;
  })();
  const [at, setAt] = useState(start);
  const [facingLeft, setFacingLeft] = useState(false);
  const [moving, setMoving] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    localStorage.setItem(KEY, String(index));
    if (at === index) return;
    setMoving(true);
    const dir = index > at ? 1 : -1;
    let cur = at;
    const step = () => {
      const next = cur + dir;
      setFacingLeft(spot(nodes, next, first)[0] < spot(nodes, cur, first)[0]);
      setAt(next);
      cur = next;
      if (cur !== index) timer.current = window.setTimeout(step, STEP_MS);
      else timer.current = window.setTimeout(() => setMoving(false), STEP_MS);
    };
    timer.current = window.setTimeout(step, 400);
    return () => window.clearTimeout(timer.current);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  const [x, y] = spot(nodes, at, first);
  return (
    <div
      className={`map-cart ${moving ? 'is-moving' : ''} ${facingLeft ? 'is-left' : ''}`}
      style={{ left: `${x}%`, top: `${y}%`, transitionDuration: `${STEP_MS}ms` }}
      aria-hidden
    >
      <Sprite name="cart" size={44} />
    </div>
  );
}
