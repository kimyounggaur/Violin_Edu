// 매뉴얼 삽화를 그리는 공통 도구.
// - 숫자·이름은 lib/music(앱과 같은 데이터)에서 가져와 그린다 → 앱과 삽화가 어긋나지 않는다.
// - 모든 SVG는 가로 320 기준(W). 휴대폰(360px)에서는 거의 1:1, 더 좁으면 조금 줄어든다 → 글자는 12 이상.
// - 글자는 T 컴포넌트로만 쓴다: 색(cls)·바탕(bg)·예상 폭을 data-* 로 남겨 두어 테스트가 대비와 넘침을 검사한다.
import type { ReactNode } from "react";
import { FINGER_COLORS, STRINGS, getNote, posRatio, type FingerLabel, type StringId } from "../../../lib/music/violinData";
import { ledgerSteps, staffStep } from "../../MiniStaff";

export const W = 320;

/** 지판·악기 그림에 쓰는 고정색(라이트·다크 모두 같은 모양으로 보인다) */
/** 띄어쓰기 단위로 줄을 나눈다(그림 속 글자 너비 추정 기준) */
export function wrapLines(text: string, size: number, bold: boolean, max: number) {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, size, bold) > max) {
        out.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    out.push(line);
  }
  return out;
}

export const ART = {
  wood: "#2a2018",
  woodEdge: "#5a4632",
  maple: "#c98a45",
  mapleDark: "#8f5a24",
  varnish: "#b8692d",
  nut: "#ece6d6",
  string: "#d9dbd6",
  boardText: "#f4efe6",
  skin: "#efc7a2",
  skinEdge: "#a8704a"
} as const;

/** 글자 위에 놓이는 색 중 어두운 쪽(초록·주황 위의 숫자) */
export const DARK_INK = "#10151c";

/* ───────────── 글자 ───────────── */

/** 글자 폭 어림값(em 단위 합). 한글은 1em, 영문·숫자는 더 좁게. */
export function textWidth(text: string, size: number, bold = false) {
  let em = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x2190 || (code >= 0x1100 && code <= 0x11ff) || (code >= 0x3130 && code <= 0x318f) || (code >= 0xac00 && code <= 0xd7a3)) em += 1;
    else if (ch === " ") em += 0.32;
    else if (ch >= "A" && ch <= "Z") em += 0.7;
    else if (ch >= "a" && ch <= "z") em += 0.57;
    else if (ch >= "0" && ch <= "9") em += 0.6;
    else if (ch === "#") em += 0.7;
    else if ("·.,:;!'|".includes(ch)) em += 0.5;
    else if ("()[]/-–~+=<>".includes(ch)) em += 0.6;
    else em += 0.8;
  }
  return em * size * (bold ? 1.05 : 1);
}

export type Tone = "ink" | "sub" | "accent" | "danger" | "success" | "white" | "dark";

interface TProps {
  x: number;
  y: number;
  size?: number;
  weight?: 400 | 600 | 700 | 800;
  anchor?: "start" | "middle" | "end";
  /** 이 글자가 넘지 말아야 할 오른쪽 경계(카드 안쪽 끝). 단위 테스트가 확인한다 */
  fit?: number;
  /** 이 너비(그림 단위)를 넘으면 띄어쓰기에서 줄을 바꾼다 */
  wrap?: number;
  /** 테마를 따라 바뀌는 색(ink·sub·accent·danger·success) 또는 고정색(white·dark) 또는 #rrggbb */
  cls?: Tone | `#${string}`;
  /** 글자 뒤 바탕: soft(그림 바탕) · surface(카드) · accent(옅은 파랑 카드) · #rrggbb(고정색) */
  bg?: string;
  lh?: number;
  children: string;
}

/** 한 줄 또는 여러 줄(\n) 글자. y는 첫 줄의 밑선. */
export function T({ x, y, size = 13, weight = 600, anchor = "start", cls = "ink", bg = "soft", lh = 1.3, fit, wrap, children }: TProps) {
  const lines = wrap ? wrapLines(children, size, weight >= 700, wrap) : children.split("\n");
  const width = Math.max(...lines.map((line) => textWidth(line, size, weight >= 700)));
  const x0 = anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
  const hex = cls.startsWith("#");
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      className={hex ? "mf-t" : `mf-t mf-${cls}`}
      style={hex ? { fill: cls } : undefined}
      data-fg={cls}
      data-bg={bg}
      data-size={size}
      data-x0={x0.toFixed(1)}
      data-x1={(x0 + width).toFixed(1)}
      data-fit={fit === undefined ? undefined : fit}
    >
      {lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 0 : size * lh}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/* ───────────── 기본 모양 ───────────── */

export function Svg({ h, children }: { h: number; children: ReactNode }) {
  return (
    <svg className="mf-svg" viewBox={`0 0 ${W} ${h}`} aria-hidden="true" focusable="false" data-vbw={W} data-vbh={h}>
      {children}
    </svg>
  );
}

/** 선 + 화살촉. tone은 선 색(테마 따라 바뀜), color는 고정색(사진처럼 바탕이 늘 같은 곳) */
export function Arrow({ x1, y1, x2, y2, tone = "ink", color, head = 7, width = 2, dashed = false }: { x1: number; y1: number; x2: number; y2: number; tone?: "ink" | "sub" | "accent" | "white" | "success" | "danger"; color?: string; head?: number; width?: number; dashed?: boolean }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const bx = x2 - Math.cos(angle) * head;
  const by = y2 - Math.sin(angle) * head;
  const px = Math.cos(angle + Math.PI / 2) * head * 0.55;
  const py = Math.sin(angle + Math.PI / 2) * head * 0.55;
  return (
    <g className={`mf-c-${tone}`} style={color ? { color } : undefined}>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? "4 3" : undefined} />
      <polygon points={`${x2},${y2} ${bx + px},${by + py} ${bx - px},${by - py}`} fill="currentColor" />
    </g>
  );
}

/** 가리키는 점(●)에서 글자 자리까지 이어지는 가는 선 */
export function Leader({ from, to, tone = "sub", color }: { from: [number, number]; to: [number, number]; tone?: "ink" | "sub" | "accent"; color?: string }) {
  return (
    <g className={`mf-c-${tone}`} style={color ? { color } : undefined}>
      <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="currentColor" strokeWidth={1.2} />
      <circle cx={from[0]} cy={from[1]} r={2.6} fill="currentColor" />
    </g>
  );
}

/** 번호 배지(●1). 안쪽 글자는 항상 흰 바탕 위 어두운 글자라 대비가 높다. */
export function Badge({ x, y, n, r = 9 }: { x: number; y: number; n: number | string; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#ffffff" stroke={DARK_INK} strokeWidth={1.6} />
      <T x={x} y={y + 4.4} size={12.5} weight={800} anchor="middle" cls={DARK_INK} bg="#ffffff">
        {String(n)}
      </T>
    </g>
  );
}

/* ───────────── 마커(지판 위 동그라미) ───────────── */

/** 마커 안 글자색: 흰 글자가 4.5:1 미만인 초록·주황에서는 어두운 글자 */
export function markerInk(finger: number) {
  return finger === 2 || finger === 3 ? DARK_INK : "#ffffff";
}

function mix(hex: string, withHex: string, amount: number) {
  const a = hex.replace("#", "");
  const b = withHex.replace("#", "");
  const c = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - amount) + parseInt(b.slice(i, i + 2), 16) * amount);
  return `#${[0, 2, 4].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
}

export interface MarkerProps {
  cx: number;
  cy: number;
  finger: number;
  r?: number;
  /** 첫 줄(보통 손가락 번호) */
  label?: string;
  /** 둘째 줄(계이름 등) */
  sub?: string;
  /** 반음 자리: 연한 색 + 점선 테두리 */
  chromatic?: boolean;
  /** 흐리게(지금 설명하지 않는 자리) */
  ghost?: boolean;
  /** 강조 고리 */
  ring?: boolean;
  /** 개방현 */
  open?: boolean;
  /** 글자 배율(큰 마커 설명용) */
  fs?: number;
}

export function Marker({ cx, cy, finger, r = 15, label, sub, chromatic = false, ghost = false, ring = false, fs = 1 }: MarkerProps) {
  const base = FINGER_COLORS[finger];
  const fill = chromatic ? mix(base, "#ffffff", 0.55) : ghost ? mix(base, ART.wood, 0.55) : base;
  const ink = chromatic ? DARK_INK : ghost ? "#ffffff" : markerInk(finger);
  const textBg = fill;
  const two = label !== undefined && sub !== undefined;
  return (
    <g>
      {ring && <circle cx={cx} cy={cy} r={r + 6} fill={base} opacity={0.3} />}
      {ring && <circle cx={cx} cy={cy} r={r + 3.5} fill="none" stroke="#ffffff" strokeWidth={1.6} />}
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#ffffff" strokeOpacity={0.7} strokeWidth={1.3} strokeDasharray={chromatic ? "3.2 2.4" : undefined} />
      {label !== undefined &&
        label !== "" &&
        (two ? (
          <>
            <T x={cx} y={cy - 1.2 * fs} size={12 * fs} weight={800} anchor="middle" cls={ink as `#${string}`} bg={textBg}>
              {label}
            </T>
            <T x={cx} y={cy + 11 * fs} size={11.5 * fs} weight={800} anchor="middle" cls={ink as `#${string}`} bg={textBg}>
              {sub}
            </T>
          </>
        ) : (
          <T x={cx} y={cy + 4.6 * fs} size={(label.length > 2 ? 11.5 : 13.5) * fs} weight={800} anchor="middle" cls={ink as `#${string}`} bg={textBg}>
            {label}
          </T>
        ))}
    </g>
  );
}

/* ───────────── 지판 ───────────── */

export interface BoardMark {
  s: StringId;
  f: FingerLabel;
  label?: string;
  sub?: string;
  ghost?: boolean;
  ring?: boolean;
  /** 순서 번호(작은 배지) */
  order?: number;
}

export interface BoardOptions {
  w?: number;
  h?: number;
  /** 지판 가운데 x(기본: 가로 중앙) */
  cx?: number;
  /** 줄 사이 간격(위쪽 기준) */
  gap?: number;
  /** 줄받침(너트)의 y */
  nutY?: number;
  lefty?: boolean;
  r?: number;
}

/** 지판 그림 좌표: 줄(화면 순서 0~3)과 지판 길이 비율(0~1)로 x, y를 구한다. 앱 지판과 같은 비율. */
export function makeBoard({ w = W, h = 300, nutY = 46, lefty = false, r = 15, cx: cxOpt, gap: gapOpt }: BoardOptions = {}) {
  const cx = cxOpt ?? w / 2;
  const gapTop = gapOpt ?? w * 0.145;
  const gapBottom = gapTop * 1.2;
  const rowStart = nutY + 28;
  const rowEnd = h - 28;
  const y = (ratio: number) => rowStart + (rowEnd - rowStart) * ratio;
  const gap = (yy: number) => gapTop + ((gapBottom - gapTop) * (yy - rowStart)) / (rowEnd - rowStart);
  const x = (visual: number, yy: number) => cx + (visual - 1.5) * gap(yy);
  const order = lefty ? [...STRINGS].reverse() : [...STRINGS];
  const visualOf = (id: StringId) => order.findIndex((item) => item.id === id);
  const at = (s: StringId, f: FingerLabel) => {
    const ratio = getNote(s, f).posRatio;
    const yy = y(ratio);
    return { x: x(visualOf(s), yy), y: yy };
  };
  const half = (yy: number) => 1.5 * gap(yy) + 21;
  return { w, h, cx, nutY, r, order, x, y, gap, visualOf, at, half, rowStart, rowEnd };
}

export type BoardGeom = ReturnType<typeof makeBoard>;

const STRING_WIDTH: Record<StringId, number> = { G: 3, D: 2.4, A: 1.9, E: 1.4 };

interface MiniBoardProps extends BoardOptions {
  marks?: BoardMark[];
  /** 줄 이름(G D A E)을 줄받침 위에 */
  names?: boolean;
  /** 손가락 자리마다 옅은 가로선과 번호 */
  guides?: boolean | "chromatic";
  /** 마크를 이은 화살표(순서대로) */
  path?: Array<[StringId, FingerLabel]>;
  /** 지판 위에 줄받침(너트) 띠를 그릴지 */
  nut?: boolean;
  children?: ReactNode;
  /** 마커를 모두 지금 모양 그대로(전체 20자리) 채울지: "basic" | "chromatic" */
  fill?: "basic" | "chromatic";
}

/** 지판 + 줄 + (선택) 마커. 부모 <svg>의 좌표를 그대로 쓴다. 위치 계산은 makeBoard와 같다. */
export function MiniBoard({ marks = [], names = true, guides = false, path, nut = true, fill, children, ...options }: MiniBoardProps) {
  const g = makeBoard(options);
  const { w, h, cx, nutY } = g;
  const topHalf = g.half(nutY);
  const botHalf = g.half(h);
  const endY = h;
  const list: BoardMark[] =
    fill === undefined
      ? marks
      : STRINGS.flatMap((str) =>
          (["0", "L1", "1", "L2", "2", "3", "H3", "4"] as FingerLabel[])
            .filter((f) => fill === "chromatic" || !getNote(str.id, f).isChromatic)
            .map((f) => ({ s: str.id, f, ...(marks.find((m) => m.s === str.id && m.f === f) ?? {}) }))
        );
  const rows = guides === "chromatic" ? (["0", "L1", "1", "L2", "2", "3", "H3", "4"] as FingerLabel[]) : (["0", "1", "2", "3", "4"] as FingerLabel[]);
  return (
    <g>
      {/* 지판(검은 나무) */}
      <polygon points={`${cx - topHalf},${nutY} ${cx + topHalf},${nutY} ${cx + botHalf},${endY} ${cx - botHalf},${endY}`} fill={ART.wood} stroke={ART.woodEdge} strokeWidth={1.4} />
      {guides &&
        rows.map((f) => {
          const yy = g.y(posRatio(semiOf(f)));
          return (
            <g key={f}>
              <line x1={cx - g.half(yy) + 4} x2={cx + g.half(yy) - 4} y1={yy} y2={yy} stroke="#ffffff" strokeOpacity={0.14} strokeWidth={1} strokeDasharray="2 4" />
              <T x={cx - g.half(yy) - 6} y={yy + 4.5} size={12.5} weight={800} anchor="end" cls="sub">
                {f === "0" ? "개방" : f}
              </T>
            </g>
          );
        })}
      {/* 줄받침 */}
      {nut && <rect x={cx - topHalf - 2} y={nutY - 7} width={topHalf * 2 + 4} height={9} rx={2.5} fill={ART.nut} stroke="#00000033" />}
      {/* 줄 */}
      {g.order.map((str, visual) => (
        <g key={str.id}>
          <line x1={g.x(visual, nutY - 20)} y1={nutY - 20} x2={g.x(visual, nutY)} y2={nutY} stroke={ART.string} strokeWidth={STRING_WIDTH[str.id]} strokeOpacity={0.55} strokeLinecap="round" />
          <line x1={g.x(visual, nutY)} y1={nutY} x2={g.x(visual, endY)} y2={endY} stroke={ART.string} strokeWidth={STRING_WIDTH[str.id]} strokeLinecap="round" />
        </g>
      ))}
      {names &&
        g.order.map((str, visual) => (
          <T key={str.id} x={g.x(visual, nutY - 26)} y={nutY - 27} size={14} weight={800} anchor="middle" cls="ink">
            {str.id}
          </T>
        ))}
      {path &&
        path.slice(1).map(([s, f], index) => {
          const a = g.at(path[index][0], path[index][1]);
          const b = g.at(s, f);
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / len;
          const uy = (b.y - a.y) / len;
          const pad = g.r + 3;
          return <Arrow key={index} x1={a.x + ux * pad} y1={a.y + uy * pad} x2={b.x - ux * pad} y2={b.y - uy * pad} tone="white" head={7} width={2.2} />;
        })}
      {list.map((mark) => {
        const note = getNote(mark.s, mark.f);
        const p = g.at(mark.s, mark.f);
        return (
          <g key={`${mark.s}${mark.f}`}>
            <Marker cx={p.x} cy={p.y} finger={note.finger} r={g.r} label={mark.label ?? mark.f} sub={mark.sub} chromatic={note.isChromatic} ghost={mark.ghost} ring={mark.ring} />
            {mark.order !== undefined && <Badge x={p.x + g.r * 0.85} y={p.y - g.r * 0.85} n={mark.order} r={8} />}
          </g>
        );
      })}
      {children}
    </g>
  );
}

function semiOf(f: FingerLabel) {
  return ({ "0": 0, L1: 1, "1": 2, L2: 3, "2": 4, "3": 5, H3: 6, "4": 7 } as const)[f];
}

/* ───────────── 오선보 ───────────── */

export const STAFF_HALF = 4; // 줄과 칸 사이 높이
const STAFF_BOTTOM_STEP = 30; // 맨 아래 줄 = E4

export function staffY(step: number, bottomY: number) {
  return bottomY - (step - STAFF_BOTTOM_STEP) * STAFF_HALF;
}

export interface StaffNote {
  /** C#5 처럼 # 기준 음이름 */
  name: string;
  x: number;
  color?: string;
  /** 음표 아래쪽 작은 글자(손가락 번호 등) */
  under?: string;
  /** 음표 위쪽 글자 */
  over?: string;
  /** 속이 빈 음표(2분음표) */
  hollow?: boolean;
  /** 기둥 없음(온음표 모양 설명용) */
  noStem?: boolean;
}

/** 오선 한 줄. y = 맨 아래 줄(E4)의 y. 높은음자리표는 앱 미니 오선보와 같은 글꼴을 쓴다. */
export function Staff({ x = 8, y, w, notes, clef = true, sharps = 0, lineTone = "sub" }: { x?: number; y: number; w: number; notes: StaffNote[]; clef?: boolean; sharps?: number; lineTone?: "sub" | "ink" }) {
  const SHARP_STEPS = [38, 35, 39]; // F5 C5 G5 (A장조는 앞의 3개)
  return (
    <g>
      <g className={`mf-c-${lineTone}`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1={x} x2={x + w} y1={y - i * STAFF_HALF * 2} y2={y - i * STAFF_HALF * 2} stroke="currentColor" strokeWidth={1.2} strokeOpacity={0.8} />
        ))}
      </g>
      {clef && (
        <text className="mf-clef mf-ink" x={x + 4} y={y + 4} fontSize={40}>
          𝄞
        </text>
      )}
      {SHARP_STEPS.slice(0, sharps).map((step, index) => (
        <text key={step} className="mf-accidental mf-ink" x={x + 40 + index * 9} y={staffY(step, y) + 5} fontSize={18}>
          ♯
        </text>
      ))}
      {notes.map((note, index) => {
        const { step, accidental } = staffStep(note.name);
        const ny = staffY(step, y);
        const color = note.color ?? "currentColor";
        const stemUp = step < STAFF_BOTTOM_STEP + 4;
        return (
          <g key={`${note.name}-${index}`} className="mf-c-ink">
            {ledgerSteps(step).map((s) => (
              <line key={s} x1={note.x - 11} x2={note.x + 11} y1={staffY(s, y)} y2={staffY(s, y)} stroke="currentColor" className="mf-c-sub" strokeWidth={1.2} />
            ))}
            {accidental && !sharps && (
              <text className="mf-accidental mf-ink" x={note.x - 21} y={ny + 5} fontSize={18}>
                {accidental}
              </text>
            )}
            <ellipse cx={note.x} cy={ny} rx={6.4} ry={4.6} transform={`rotate(-20 ${note.x} ${ny})`} fill={note.hollow ? "none" : color} stroke={color} strokeWidth={note.hollow ? 2 : 0} />
            {!note.noStem && <line x1={stemUp ? note.x + 5.8 : note.x - 5.8} x2={stemUp ? note.x + 5.8 : note.x - 5.8} y1={ny} y2={stemUp ? ny - 26 : ny + 26} stroke={color} strokeWidth={2} />}
            {note.over && (
              <T x={note.x} y={stemUp ? Math.min(ny - 36, y - 42) : Math.min(ny - 12, y - 42)} size={12.5} weight={800} anchor="middle" cls="ink">
                {note.over}
              </T>
            )}
            {note.under && (
              <T x={note.x} y={Math.max(y + 24, ny + 20)} size={12.5} weight={800} anchor="middle" cls="ink">
                {note.under}
              </T>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** 보조: 오선의 한 칸 위/아래에 놓을 글자의 y */
export function staffTop(y: number) {
  return y - 4 * STAFF_HALF * 2;
}
