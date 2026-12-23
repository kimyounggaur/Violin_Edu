import type { Chapter } from "../content";
import { chapter as ch01 } from "./ch01-start";
import { chapter as ch02 } from "./ch02-board";
import { chapter as ch03 } from "./ch03-fingers";
import { chapter as ch04 } from "./ch04-map";
import { chapter as ch05 } from "./ch05-notes";
import { chapter as ch06 } from "./ch06-explore";
import { chapter as ch07 } from "./ch07-solfege";
import { chapter as ch08 } from "./ch08-quiz";
import { chapter as ch09 } from "./ch09-song";
import { chapter as ch10 } from "./ch10-hands";
import { chapter as ch11 } from "./ch11-options";
import { chapter as ch12 } from "./ch12-sound";
import { chapter as ch13 } from "./ch13-basics";
import { chapter as ch14 } from "./ch14-help";

/** 매뉴얼의 모든 장(차례 순서). 장 번호는 이 배열의 순서와 같아야 한다. */
export const CHAPTERS: readonly Chapter[] = [ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10, ch11, ch12, ch13, ch14];

export const CHAPTER_BY_ID: Readonly<Record<string, Chapter>> = Object.fromEntries(CHAPTERS.map((chapter) => [chapter.id, chapter]));

/** 차례에서 장을 묶어 보여 주는 단위(모든 장이 한 번씩, 차례 순서대로 들어 있어야 한다) */
export const PARTS: readonly { title: string; ids: readonly string[] }[] = [
  { title: "앱 시작하기", ids: ["start"] },
  { title: "악기와 음 알아보기", ids: ["board", "fingers", "map", "notes"] },
  { title: "학습 모드", ids: ["explore", "solfege", "quiz", "song", "hands"] },
  { title: "설정과 환경", ids: ["options", "sound"] },
  { title: "더 알아두기", ids: ["basics", "help"] }
];
