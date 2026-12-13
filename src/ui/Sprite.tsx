import { memo, type ReactElement } from 'react';
import type { SpriteName } from '../content/types';

/** Paleta sprite'ów — te same kolory co w CSS. */
const PALETTE: Record<string, string> = {
  k: '#0d0b14', // tusz (obrys)
  w: '#f2ead3', // krem
  y: '#ffcd4b', // żółty
  o: '#ff9f43', // pomarańcz
  r: '#ff5d5d', // czerwony
  g: '#5fd068', // zielony
  G: '#2e8b57', // ciemny zielony
  u: '#4fb3ff', // niebieski
  U: '#2a6fb0', // ciemny niebieski
  b: '#b9783f', // drewno
  B: '#7a4a24', // ciemne drewno
  s: '#a89bc4', // szary
  S: '#4b3f6b', // ciemny szary
  p: '#c58bff', // fiolet
};

/** Sprite'y 16×16 rysowane ręcznie. '.' = przezroczysty. */
const SPRITES: Record<SpriteName, string[]> = {
  cart: [
    '................',
    'kk..............',
    'kwk.............',
    '.kwkkkkkkkkkkkk.',
    '..kyyyyyyyyyyyk.',
    '..kykykykykykyk.',
    '..kyyyyyyyyyyyk.',
    '...kykykykykyk..',
    '...kyyyyyyyyyk..',
    '....kkkkkkkkkk..',
    '....k...........',
    '....kkkkkkkkkkk.',
    '......kk....kk..',
    '.....kssk..kssk.',
    '......kk....kk..',
    '................',
  ],
  crate: [
    '................',
    '....g...g..g....',
    '...gGg.gGggGg...',
    '..krrkookrrkook.',
    '..krrkookrrkook.',
    '..kkkkkkkkkkkkk.',
    '..kbbbbbbbbbbbk.',
    '..kBBBBBBBBBBBk.',
    '..kbBbbbbbbbBbk.',
    '..kbbbbbbbbbbbk.',
    '..kBBBBBBBBBBBk.',
    '..kbBbbbbbbbBbk.',
    '..kbbbbbbbbbbbk.',
    '..kBBBBBBBBBBBk.',
    '..kkkkkkkkkkkkk.',
    '................',
  ],
  truck: [
    '................',
    '................',
    'kkkkkkkkkkk.....',
    'kwwwwwwwwwk.....',
    'kwyyywwwwwkkkk..',
    'kwyywwwwwwkuuwk.',
    'kwywwwwwwwkuuwwk',
    'kwwwwwwwwwkwwwwk',
    'kwwwwwwwwwkwwwwk',
    'kkkkkkkkkkkkkkkk',
    'kSSkkkSSSSkkkSSk',
    '..kssk....kssk..',
    '...kk......kk...',
    '................',
    '................',
    '................',
  ],
  card: [
    '................',
    '................',
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kyyyyyyyyyyyyk.',
    '.kkkkkkkkkkkkkk.',
    '.kyyyyyyyyyyyyk.',
    '.kyookyyyyyyrrk.',
    '.kyookyyyyyrwrk.',
    '.kyyyyyyyyyyrrk.',
    '.kywwywwywwyyyk.',
    '.kyyyyyyyyyyyyk.',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................',
    '................',
  ],
  dragon: [
    '................',
    '..k..........k..',
    '.kgk........kgk.',
    '.kggk......kggk.',
    '..kgGkkkkkkGgk..',
    '..kggggggggggk..',
    '.kgggwkggggwkgk.',
    '.kggwkkggggwkkgk',
    '.kggggggggggggk.',
    '.kgGggggggggGgk.',
    '..kggrrrrrrggk..',
    '..kgrwrwrwrwrgk.',
    '...kggggggggk...',
    '....kkkkkkkk....',
    '.....r..r.......',
    '................',
  ],
  scroll: [
    '................',
    '..kkkkkkkkkkk...',
    '.kwwwwwwwwwwwk..',
    '.kwkkwwwwwwkwk..',
    '..kwwwwwwwwwk...',
    '..kwsssssswwk...',
    '..kwwwwwwwwwk...',
    '..kwssssswwwk...',
    '..kwwwwwwwwwk...',
    '..kwsssssswwk...',
    '..kwwwwwwwwwk...',
    '..kwssswwwwwk...',
    '.kwkwwwwwwwkwk..',
    '.kwwwwwwwwwwwk..',
    '..kkkkkkkkkkk...',
    '................',
  ],
  coin: [
    '................',
    '.....kkkkkk.....',
    '...kkyyyyyykk...',
    '..kyyyooooyyyk..',
    '..kyyoyyyyoyyk..',
    '.kyyoyykkyyoyyk.',
    '.kyyoyykyyyoyyk.',
    '.kyyoyykkyyoyyk.',
    '.kyyoyyykyyoyyk.',
    '.kyyoyykkyyoyyk.',
    '..kyyoyyyyoyyk..',
    '..kyyyooooyyyk..',
    '...kkyyyyyykk...',
    '.....kkkkkk.....',
    '................',
    '................',
  ],
  lock: [
    '................',
    '.....kkkkkk.....',
    '....kssssssk....',
    '...ksk....ksk...',
    '...ksk....ksk...',
    '...ksk....ksk...',
    '..kkkkkkkkkkkk..',
    '..kyyyyyyyyyyk..',
    '..kyyyykkyyyyk..',
    '..kyyyykkyyyyk..',
    '..kyyyyykyyyyk..',
    '..kyyyyykyyyyk..',
    '..kyyyyyyyyyyk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  star: [
    '................',
    '.......kk.......',
    '......kyyk......',
    '......kyyk......',
    '.....kyyyyk.....',
    'kkkkkkyyyyykkkkk',
    '.kyyyyywyyyyyk..',
    '..kyyyywyyyyk...',
    '...kyyyyyyyk....',
    '...kyyyyyyyk....',
    '..kyyyykkyyyyk..',
    '..kyyyk..kyyyk..',
    '.kyyk......kyyk.',
    '.kkk........kkk.',
    '................',
    '................',
  ],
  magnifier: [
    '................',
    '....kkkkk.......',
    '...kuuuuuk......',
    '..kuwwuuuuk.....',
    '..kuwuuuuuk.....',
    '..kuuuuuuuk.....',
    '..kuuuuuuuk.....',
    '...kuuuuuk......',
    '....kkkkkbk.....',
    '.........kbk....',
    '..........kbk...',
    '...........kbk..',
    '............kbk.',
    '.............kk.',
    '................',
    '................',
  ],
  gear: [
    '................',
    '......kkkk......',
    '..kk..kssk..kk..',
    '..kskkksskkksk..',
    '...kssssssssk...',
    '..kssskkkksssk..',
    'kkksskk..kksskkk',
    'ksssk......kssk.',
    'ksssk......kssk.',
    'kkksskk..kksskkk',
    '..kssskkkksssk..',
    '...kssssssssk...',
    '..kskkksskkksk..',
    '..kk..kssk..kk..',
    '......kkkk......',
    '................',
  ],
  flag: [
    '................',
    '..kk............',
    '..kSkkkkkkkk....',
    '..kSrrrrrrrrk...',
    '..kSrrwrrrrrk...',
    '..kSrrrrrrrrk...',
    '..kSrrrrrwrrk...',
    '..kSkkkkkkkk....',
    '..kSk...........',
    '..kSk...........',
    '..kSk...........',
    '..kSk...........',
    '.kkkkk..........',
    'kSSSSSk.........',
    'kkkkkkk.........',
    '................',
  ],
  receipt: [
    '................',
    '...kkkkkkkkkk...',
    '...kwwwwwwwwk...',
    '...kwkkkkwwwk...',
    '...kwwwwwwwwk...',
    '...kwsswwsssk...',
    '...kwsssswssk...',
    '...kwsswwsssk...',
    '...kwwwwwwwwk...',
    '...kwkkkkkkwk...',
    '...kwwwwwwwwk...',
    '...kwwwwwwwwk...',
    '...kwkwkwkwkk...',
    '...kk.k.k.k.k...',
    '................',
    '................',
  ],
};

interface SpriteProps {
  name: SpriteName;
  size?: number;
  /** Szary (zablokowany) wariant. */
  dim?: boolean;
  className?: string;
  title?: string;
}

export const Sprite = memo(function Sprite({ name, size = 32, dim, className, title }: SpriteProps) {
  const grid = SPRITES[name];
  const rects: ReactElement[] = [];
  grid.forEach((row, y) => {
    // łączymy sąsiednie piksele tego samego koloru w jeden prostokąt
    let x = 0;
    while (x < 16) {
      const ch = row[x] ?? '.';
      let w = 1;
      while (x + w < 16 && (row[x + w] ?? '.') === ch) w++;
      if (ch !== '.' && PALETTE[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fill={PALETTE[ch]} />);
      x += w;
    }
  });
  return (
    <svg
      className={`sprite ${dim ? 'sprite-dim' : ''} ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
});
