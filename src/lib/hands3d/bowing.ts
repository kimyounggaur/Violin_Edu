// 활 배분: 음마다 활을 어느 쪽으로, 활털 어디에서 어디까지 긋는지 정한다.
// 규칙(기본값, 강사 확인 필요): 내림활로 시작해 음마다 번갈아 긋고, 4분음표 하나에 활 18cm를 쓴다.

/** 1: 내림활(밑에서 끝 쪽으로), -1: 올림활 */
export type BowDirection = 1 | -1;

export interface Stroke {
  dir: BowDirection;
  /** 활털 자리(프로그에서 잰 거리, mm) */
  from: number;
  to: number;
}

export const BOW = {
  /** 한 박에 쓰는 활 길이(mm) */
  perBeat: 180,
  /** 곡을 시작하는 자리 */
  start: 140,
  /** 쓰는 구간. 이 밖에서는 지금의 팔 모델로 곧게 그을 수 없는 자리가 있다 */
  min: 140,
  max: 500
} as const;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** 곡 전체의 활 배분. 박 수만 있으면 정해진다 */
export function planStrokes(beats: readonly number[]): Stroke[] {
  let at: number = BOW.start;
  let dir: BowDirection = 1;
  return beats.map((count) => {
    const to = clamp(at + dir * BOW.perBeat * count, BOW.min, BOW.max);
    const stroke: Stroke = { dir, from: at, to };
    at = to;
    dir = dir === 1 ? -1 : 1;
    return stroke;
  });
}

/** 악보 없이 한 음씩 켤 때: 앞 음과 반대쪽으로. 그쪽에 남은 활이 너무 짧으면 넓은 쪽으로 */
export function nextStroke(at: number, beats: number, last: BowDirection): Stroke {
  const from = clamp(at, BOW.min, BOW.max);
  const room = (dir: BowDirection) => (dir === 1 ? BOW.max - from : from - BOW.min);
  let dir: BowDirection = last === 1 ? -1 : 1;
  if (room(dir) < BOW.perBeat * 0.5) dir = room(1) >= room(-1) ? 1 : -1;
  return { dir, from, to: clamp(from + dir * BOW.perBeat * beats, BOW.min, BOW.max) };
}

export const bowName = (dir: BowDirection) => (dir === 1 ? "내림활" : "올림활");
