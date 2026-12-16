import { PITCH_SHARP } from "../../../lib/music/violinData";
import { DARK_INK, Marker, T } from "./kit";

const WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
const isWhite = (midi: number) => WHITE.has(midi % 12);

export interface PianoMark {
  midi: number;
  /** 동그라미 안 글자 */
  text: string;
  /** 손가락 번호(0~4)로 색을 정한다 */
  finger?: number;
  /** 동그라미 대신 속이 찬 작은 점만 */
  dot?: boolean;
}

/** 피아노 건반 그림. from·to는 흰 건반의 MIDI 번호. 앱의 음 번호(MIDI)와 같은 기준이라 음 높이가 정확하다. */
export function Piano({ x = 8, y, w = 304, h = 92, from, to, marks = [], hidden = false }: { x?: number; y: number; w?: number; h?: number; from: number; to: number; marks?: PianoMark[]; hidden?: boolean }) {
  const whites: number[] = [];
  for (let m = from; m <= to; m += 1) if (isWhite(m)) whites.push(m);
  const kw = w / whites.length;
  const kx = (midi: number) => {
    // 흰 건반: 자기 칸, 검은 건반: 왼쪽 흰 건반의 오른쪽 경계
    if (isWhite(midi)) return x + whites.indexOf(midi) * kw + kw / 2;
    const left = whites.indexOf(midi - 1);
    return x + (left + 1) * kw;
  };
  const blacks: number[] = [];
  for (let m = from; m <= to; m += 1) if (!isWhite(m) && m - 1 >= from && m + 1 <= to) blacks.push(m);
  return (
    <g>
      {whites.map((m) => (
        <rect key={m} x={x + whites.indexOf(m) * kw} y={y} width={kw} height={h} fill="#fbfaf7" stroke="#6b6459" strokeWidth={1.1} />
      ))}
      {blacks.map((m) => (
        <rect key={m} x={kx(m) - kw * 0.3} y={y} width={kw * 0.6} height={h * 0.62} rx={2} fill="#241e18" stroke="#000000" strokeWidth={0.8} />
      ))}
      {!hidden &&
        marks.map((mark) => {
          const white = isWhite(mark.midi);
          const cy = white ? y + h - 15 : y + h * 0.62 - 13;
          return mark.dot ? (
            <circle key={mark.midi} cx={kx(mark.midi)} cy={cy} r={4.2} fill="#16a34a" stroke="#ffffff" strokeWidth={1} />
          ) : (
            <Marker key={mark.midi} cx={kx(mark.midi)} cy={cy} finger={mark.finger ?? 0} r={Math.min(11, kw * 0.58)} label={mark.text} />
          );
        })}
    </g>
  );
}

/** 건반 아래에 놓을 글자 위치(흰 건반 가운데) */
export function pianoKeyX(opts: { x?: number; w?: number; from: number; to: number }, midi: number) {
  const { x = 8, w = 304, from, to } = opts;
  const whites: number[] = [];
  for (let m = from; m <= to; m += 1) if (isWhite(m)) whites.push(m);
  const kw = w / whites.length;
  if (isWhite(midi)) return x + whites.indexOf(midi) * kw + kw / 2;
  return x + (whites.indexOf(midi - 1) + 1) * kw;
}

export const noteLetter = (midi: number) => PITCH_SHARP[midi % 12];

export { DARK_INK, T };
