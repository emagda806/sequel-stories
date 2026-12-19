import { useSyncExternalStore } from 'react';

/**
 * Prosty router na hashu:
 *   #/                         mapa
 *   #/sciezka/1                ścieżka
 *   #/lekcja/1.2/karta|quiz|zadania[/p1.2.3]
 *   #/boss/1
 *   #/konsola, #/odznaki
 *   #/podsumowanie/1           poziom opanowania ścieżki
 *   #/gablota                  półka z odznakami + eksport skills.md
 *   #/powtorki                 dzienna sesja powtórek
 *   #/dodatek/lokalizacja[/2|/podsumowanie]  dodatek-opowieść: wstęp, rozdział, podsumowanie
 */
export type Route =
  | { name: 'map' }
  | { name: 'path'; pathId: number }
  | { name: 'lesson'; lessonId: string; tab: 'karta' | 'quiz' | 'zadania'; problemId?: string }
  | { name: 'boss'; pathId: number }
  | { name: 'console' }
  | { name: 'badges' }
  | { name: 'summary'; pathId: number }
  | { name: 'shelf' }
  | { name: 'review' }
  | { name: 'story'; storyId: string; chapter?: number; recap?: boolean };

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
    case 'podsumowanie':
      return { name: 'summary', pathId: Number(parts[1]) || 1 };
    case 'gablota':
      return { name: 'shelf' };
    case 'powtorki':
      return { name: 'review' };
    case 'dodatek': {
      const storyId = parts[1] ?? 'lokalizacja';
      if (parts[2] === 'podsumowanie') return { name: 'story', storyId, recap: true };
      const n = Number(parts[2]);
      return { name: 'story', storyId, chapter: Number.isInteger(n) && n >= 1 ? n : undefined };
    }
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
    case 'summary': return `#/podsumowanie/${r.pathId}`;
    case 'shelf': return '#/gablota';
    case 'review': return '#/powtorki';
    case 'story': return `#/dodatek/${r.storyId}${r.recap ? '/podsumowanie' : r.chapter ? '/' + r.chapter : ''}`;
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
