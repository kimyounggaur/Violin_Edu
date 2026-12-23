import { figures as f01 } from "./f01-start";
import { figures as f02 } from "./f02-board";
import { figures as f03 } from "./f03-fingers";
import { figures as f04 } from "./f04-map";
import { figures as f05 } from "./f05-notes";
import { figures as f06 } from "./f06-explore";
import { figures as f07 } from "./f07-solfege";
import { figures as f08 } from "./f08-quiz";
import { figures as f09 } from "./f09-song";
import { figures as f10 } from "./f10-hands";
import { figures as f11 } from "./f11-options";
import { figures as f12 } from "./f12-sound";
import { figures as f13 } from "./f13-basics";
import { figures as f14 } from "./f14-glossary";
import type { FigureDef } from "./types";

/** 장별 삽화 묶음(14개). 같은 번호의 장에 그 묶음의 삽화가 모두 한 번씩 놓여야 한다. */
export const FIGURE_GROUPS: FigureDef[][] = [f01, f02, f03, f04, f05, f06, f07, f08, f09, f10, f11, f12, f13, f14];

/** 모든 삽화(장 순서). 본문에서는 id로 불러 쓴다. */
export const ALL_FIGURES: FigureDef[] = FIGURE_GROUPS.flat();

export const FIGURES: Record<string, FigureDef> = Object.fromEntries(ALL_FIGURES.map((def) => [def.id, def]));
