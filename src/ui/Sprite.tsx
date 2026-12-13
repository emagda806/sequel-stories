import { memo, type ReactElement } from 'react';
import type { SpriteName } from '../content/types';
import { PALETTE, SPRITES } from './sprites';

/** Zamienia siatkę znaków na prostokąty SVG (sąsiednie piksele w jednym kolorze łączymy). */
export function gridRects(grid: string[]): ReactElement[] {
  const rects: ReactElement[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) w++;
      if (ch !== '.' && PALETTE[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fill={PALETTE[ch]} />);
      x += w;
    }
  });
  return rects;
}

interface SpriteProps {
  name: SpriteName;
  size?: number;
  /** Wyblakły (zablokowany) wariant. */
  dim?: boolean;
  className?: string;
  title?: string;
}

export const Sprite = memo(function Sprite({ name, size = 32, dim, className, title }: SpriteProps) {
  const grid = SPRITES[name];
  return (
    <svg
      className={`sprite ${dim ? 'sprite-dim' : ''} ${className ?? ''}`}
      width={size}
      height={size}
      viewBox={`0 0 ${grid[0].length} ${grid.length}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {gridRects(grid)}
    </svg>
  );
});
