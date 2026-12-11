// 지판 그림의 좌표 계산(픽셀 단위).
// 목표: 어떤 화면 크기에서도 손가락으로 누르는 영역(48px)이 서로 겹치지 않게
//       동그라미 중심 사이를 가로·세로 모두 MIN_GAP 이상 떨어뜨린다.
import { posRatio } from "./music/violinData";

export const TOUCH_SIZE = 48; // 누르는 영역(버튼) 지름
export const MIN_GAP = 52; // 동그라미 중심 사이 최소 거리 = 누르는 영역 + 여유 4px

const NUT_TOP_MIN = 118;
const NUT_TOP_MAX = 160;
const NUT_HEIGHT = 16;
const FIRST_ROW_OFFSET = 26; // 줄받침(너트) 아래에서 개방현 동그라미까지
const BOTTOM_PAD = 44; // 4번 손가락 동그라미 아래 여백
const SPREAD = 1.22; // 아래로 갈수록 줄 간격이 넓어지는 비율
const NECK_MARGIN = 30; // 바깥 줄에서 지판 가장자리까지

// 손가락 자리 사이의 가장 좁은 세로 간격(지판 길이 비율): 기본 자리는 2→3번, 반음 포함이면 H3→4번
const RATIOS_BASIC = [0, 2, 4, 5, 7].map(posRatio);
const RATIOS_CHROMATIC = [0, 1, 2, 3, 4, 5, 6, 7].map(posRatio);

function smallestStep(ratios: number[]) {
  return Math.min(...ratios.slice(1).map((value, index) => value - ratios[index]));
}

/** 반음 포함 여부에 따라 지판이 가져야 할 최소 높이(px) */
export function requiredBoardHeight(includeChromatic: boolean) {
  const step = smallestStep(includeChromatic ? RATIOS_CHROMATIC : RATIOS_BASIC);
  return Math.ceil(NUT_TOP_MAX + NUT_HEIGHT + FIRST_ROW_OFFSET + MIN_GAP / step + BOTTOM_PAD);
}

export interface BoardGeometry {
  width: number;
  height: number;
  cx: number;
  nutTop: number;
  nutBottom: number;
  rowStart: number;
  rowEnd: number;
  gapTop: number;
  gapBottom: number;
  neckTopHalf: number;
  neckBottomHalf: number;
  /** 화면에 그리는 순서(왼쪽부터 0~3) 줄의, 지판 길이 비율 위치의 x */
  stringX: (visualIndex: number, ratio: number) => number;
  /** 지판 길이 비율 위치의 y */
  rowY: (ratio: number) => number;
}

export const FALLBACK_SIZE = { width: 360, height: 640 };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function computeBoardGeometry(size: { width: number; height: number }, includeChromatic: boolean): BoardGeometry {
  const width = size.width > 0 ? size.width : FALLBACK_SIZE.width;
  const height = Math.max(size.height > 0 ? size.height : FALLBACK_SIZE.height, requiredBoardHeight(includeChromatic));
  const cx = width / 2;
  // 줄 간격: 너비의 15%를 쓰되 52~76px. 아래쪽은 22% 더 넓게. 너무 좁은 화면에서는 가장자리에 맞춰 줄임(최소 52px 유지).
  const gapTop = clamp(width * 0.15, MIN_GAP, 76);
  const maxBottom = (width / 2 - NECK_MARGIN) / 1.5;
  const gapBottom = Math.max(gapTop, Math.min(gapTop * SPREAD, maxBottom));
  const nutTop = clamp(height * 0.2, NUT_TOP_MIN, NUT_TOP_MAX);
  const nutBottom = nutTop + NUT_HEIGHT;
  const rowStart = nutBottom + FIRST_ROW_OFFSET;
  const rowEnd = height - BOTTOM_PAD;
  const gapAt = (ratio: number) => gapTop + (gapBottom - gapTop) * ratio;
  return {
    width,
    height,
    cx,
    nutTop,
    nutBottom,
    rowStart,
    rowEnd,
    gapTop,
    gapBottom,
    neckTopHalf: 1.5 * gapTop + NECK_MARGIN,
    neckBottomHalf: 1.5 * gapBottom + NECK_MARGIN,
    stringX: (visualIndex, ratio) => cx + (visualIndex - 1.5) * gapAt(ratio),
    rowY: (ratio) => rowStart + (rowEnd - rowStart) * ratio
  };
}
