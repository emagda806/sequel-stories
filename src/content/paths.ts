import type { Path } from './types';
import { path01 } from './path-01';
import { path02 } from './path-02';
import { path03 } from './path-03';
import { path04 } from './path-04';
import { path05 } from './path-05';
import { path06 } from './path-06';
import { path07 } from './path-07';
import { path08 } from './path-08';
import { path09 } from './path-09';
import { path10 } from './path-10';
import { path11 } from './path-11';
import { path12 } from './path-12';
import { path13 } from './path-13';
import { path14 } from './path-14';
import { path15 } from './path-15';
import { path16 } from './path-16';
import { path17 } from './path-17';
import { path18 } from './path-18';

export const PATHS: Path[] = [
  path01,
  path02,
  path03,
  path04,
  path05,
  path06,
  path07,
  path08,
  path09,
  path10,
  path11,
  path12,
  path13,
  path14,
  path15,
  path16,
  path17,
  path18,
];

export function findLesson(lessonId: string) {
  for (const path of PATHS) {
    const index = path.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0) return { path, lesson: path.lessons[index], index };
  }
  return null;
}
