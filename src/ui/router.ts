import { useSyncExternalStore } from 'react';

/**
 * Prosty router na hashu:
 *   #/                         mapa
 *   #/sciezka/1                ścieżka
 *   #/lekcja/1.2/karta|quiz|zadania[/p1.2.3]
 *   #/boss/1
 *   #/konsola, #/odznaki
 */
export type Route =
  | { name: 'map' }
  | { name: 'path'; pathId: number }
  | { name: 'lesson'; lessonId: string; tab: 'karta' | 'quiz' | 'zadania'; problemId?: string }
  | { name: 'boss'; pathId: number }
  | { name: 'console' }
  | { name: 'badges' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'sciezka':
      return { name: 'path', pathId: Number(parts[1]) || 1 };
    case 'lekcja': {
      const tab = parts[2] === 'quiz' || parts[2] === 'zadania' ? parts[2] : 'karta';
      return { name: 'lesson', lessonId: parts[1] ?? '1.1', tab, problemId: tab === 'zadania' ? parts[3] : undefined };
    }
    case 'boss':
      return { name: 'boss', pathId: Number(parts[1]) || 1 };
    case 'konsola':
      return { name: 'console' };
    case 'odznaki':
      return { name: 'badges' };
    default:
      return { name: 'map' };
  }
}

export function href(r: Route): string {
  switch (r.name) {
    case 'map': return '#/';
    case 'path': return `#/sciezka/${r.pathId}`;
    case 'lesson': return `#/lekcja/${r.lessonId}/${r.tab}${r.problemId ? '/' + r.problemId : ''}`;
    case 'boss': return `#/boss/${r.pathId}`;
    case 'console': return '#/konsola';
    case 'badges': return '#/odznaki';
  }
}

export const navigate = (r: Route) => { window.location.hash = href(r); };

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (cb) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); },
    () => window.location.hash,
  );
  return parseHash(hash);
}
