import { FINGERS, STRINGS, getNote } from "../../../lib/music/violinData";
import type { FingerLabel, StringId } from "../../../lib/music/violinData";
import { ART, Arrow, Marker, MiniBoard, Svg, T } from "./kit";
import type { BoardMark } from "./kit";
import { Piano, pianoKeyX } from "./piano";
import type { FigureDef } from "./types";

const BASIC: FingerLabel[] = ["0", "1", "2", "3", "4"];

/* 4-1 4줄 × 5자리 = 20음 */
function AllPositions() {
  const marks: BoardMark[] = STRINGS.flatMap((str) => BASIC.map((f) => ({ s: str.id as StringId, f, sub: getNote(str.id, f).solfege })));
  return (
    <Svg h={372}>
      <MiniBoard h={372} cx={136} gap={44} guides marks={marks} />
      <T x={246} y={118} size={13} weight={800} cls="ink" fit={316}>
        {"4줄 ×\n5자리 =\n20음"}
      </T>
      <T x={246} y={210} size={11.5} weight={600} cls="sub" fit={316}>
        {"동그라미 안:\n손가락 번호\n+ 계이름"}
      </T>
    </Svg>
  );
}

/* 4-2 음 표 */
function NoteTable() {
  const colX = (i: number) => 74 + i * 60;
  return (
    <Svg h={332}>
      {STRINGS.map((str, i) => (
        <g key={str.id}>
          <Marker cx={colX(i) + 26} cy={24} finger={0} r={15} label={str.id} />
          <T x={colX(i) + 26} y={52} size={11.5} weight={700} anchor="middle" cls="sub">
            {`${str.strNo}번 줄`}
          </T>
        </g>
      ))}
      {BASIC.map((f, r) => {
        const y = 66 + r * 52;
        const finger = FINGERS.find((item) => item.label === f)!.finger;
        return (
          <g key={f}>
            <Marker cx={24} cy={y + 24} finger={finger} r={14} label={f} />
            <T x={43} y={y + 28} size={12} weight={700} cls="sub" fit={72}>
              {f === "0" ? "개방" : `${f}번`}
            </T>
            {STRINGS.map((str, i) => {
              const n = getNote(str.id, f);
              return (
                <g key={str.id}>
                  <rect x={colX(i)} y={y} width={54} height={48} rx={10} className="mf-fill-surface mf-stk-line" />
                  <T x={colX(i) + 27} y={y + 22} size={15} weight={800} anchor="middle" cls="ink" bg="surface">
                    {n.solfege}
                  </T>
                  <T x={colX(i) + 27} y={y + 39} size={11.5} weight={700} anchor="middle" cls="sub" bg="surface">
                    {n.note}
                  </T>
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
}

/* 4-3 5도 간격으로 올라가는 네 줄 */
function Fifths() {
  const xs = [38, 118, 198, 278];
  return (
    <Svg h={176}>
      {STRINGS.map((str, i) => {
        const n = getNote(str.id, "0");
        return (
          <g key={str.id}>
            <Marker cx={xs[i]} cy={44} finger={0} r={21} label={str.id} fs={1.3} />
            <T x={xs[i]} y={92} size={14} weight={800} anchor="middle" cls="ink">
              {n.note}
            </T>
            <T x={xs[i]} y={109} size={11.5} weight={700} anchor="middle" cls="sub">
              {`${n.freq.toFixed(0)}Hz`}
            </T>
          </g>
        );
      })}
      {xs.slice(1).map((x, i) => (
        <g key={x}>
          <Arrow x1={xs[i] + 26} y1={44} x2={x - 26} y2={44} tone="accent" head={7} width={2.4} />
          <T x={(xs[i] + x) / 2} y={32} size={12} weight={800} anchor="middle" cls="accent">
            +7
          </T>
        </g>
      ))}
      <T x={160} y={140} size={13} weight={800} anchor="middle" cls="ink">
        옆 줄과의 간격은 7반음(완전5도)
      </T>
      <T x={160} y={160} size={12} weight={600} anchor="middle" cls="sub">
        그래서 4번 손가락이 다음 줄의 개방음과 같아져요.
      </T>
    </Svg>
  );
}

/* 4-4 같은 소리가 나는 두 자리 */
function SameSound() {
  const pairs: Array<{ a: StringId; b: StringId }> = [
    { a: "G", b: "D" },
    { a: "D", b: "A" },
    { a: "A", b: "E" }
  ];
  return (
    <Svg h={236}>
      {pairs.map((p, i) => {
        const y = 8 + i * 74;
        const na = getNote(p.a, "4");
        const nb = getNote(p.b, "0");
        return (
          <g key={p.a}>
            <rect x={8} y={y} width={304} height={66} rx={14} className="mf-fill-surface mf-stk-line" />
            <T x={20} y={y + 28} size={12.5} weight={800} cls="ink" bg="surface" fit={72}>
              {`${p.a}현`}
            </T>
            <Marker cx={84} cy={y + 24} finger={4} r={16} label="4" />
            <T x={122} y={y + 30} size={18} weight={800} anchor="middle" cls="ink" bg="surface">
              =
            </T>
            <Marker cx={160} cy={y + 24} finger={0} r={16} label="0" />
            <T x={188} y={y + 28} size={12.5} weight={800} cls="ink" bg="surface" fit={250}>
              {`${p.b}현`}
            </T>
            <T x={258} y={y + 22} size={14} weight={800} anchor="middle" cls="ink" bg="surface">
              {nb.note}
            </T>
            <T x={258} y={y + 39} size={12} weight={700} anchor="middle" cls="sub" bg="surface">
              {nb.solfege}
            </T>
            <T x={20} y={y + 56} size={11.5} weight={600} cls="sub" bg="surface" fit={306}>
              {`${p.a}현 4번(${na.note})과 ${p.b}현 개방(${nb.note})은 같은 높이예요`}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 4-5 피아노 건반에서 본 바이올린의 범위 */
function PianoRange() {
  const opts = { from: 55, to: 83 };
  const open = [
    { midi: 55, text: "G" },
    { midi: 62, text: "D" },
    { midi: 69, text: "A" },
    { midi: 76, text: "E" }
  ];
  return (
    <Svg h={188}>
      <Piano y={36} h={92} {...opts} marks={open} />
      {[60, 72].map((m) => (
        <T key={m} x={pianoKeyX(opts, m)} y={146} size={11.5} weight={800} anchor="middle" cls="ink">
          {m === 60 ? "도 C4" : "도 C5"}
        </T>
      ))}
      <path d={`M ${pianoKeyX(opts, 55) - 6} 156 L ${pianoKeyX(opts, 55) - 6} 162 L ${pianoKeyX(opts, 83) + 6} 162 L ${pianoKeyX(opts, 83) + 6} 156`} fill="none" className="mf-stk-strong" strokeWidth={1.6} />
      <T x={160} y={180} size={12.5} weight={800} anchor="middle" cls="ink">
        이 앱의 범위: G3 ~ B5 (두 옥타브 남짓)
      </T>
      <T x={160} y={14} size={12} weight={700} anchor="middle" cls="sub">
        회색 동그라미 = 네 줄의 개방음(G3 · D4 · A4 · E5)
      </T>
      <T x={8} y={30} size={11.5} weight={600} cls="sub">
        낮은 소리
      </T>
      <T x={312} y={30} size={11.5} weight={600} anchor="end" cls="sub">
        높은 소리
      </T>
    </Svg>
  );
}

/* 4-6 소리의 높낮이 = 떨리는 빠르기 */
function PitchVibration() {
  const wave = (y: number, cycles: number, amp: number) => {
    const pts: string[] = [];
    const x0 = 16;
    const x1 = 304;
    const n = 160;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      pts.push(`${(x0 + (x1 - x0) * t).toFixed(1)},${(y - Math.sin(t * cycles * Math.PI * 2) * amp).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  return (
    <Svg h={258}>
      <rect x={8} y={8} width={304} height={98} rx={14} className="mf-fill-surface mf-stk-line" />
      <polyline points={wave(66, 3, 20)} fill="none" className="mf-stk-strong" strokeWidth={2.6} strokeLinejoin="round" />
      <T x={20} y={30} size={13} weight={800} cls="ink" bg="surface">
        낮은 소리 · 느리게 떨려요
      </T>
      <T x={20} y={98} size={11.5} weight={700} cls="sub" bg="surface">
        예: G3 196Hz
      </T>
      <rect x={8} y={118} width={304} height={98} rx={14} className="mf-fill-surface mf-stk-line" />
      <polyline points={wave(176, 10, 20)} fill="none" className="mf-stk-strong" strokeWidth={2.6} strokeLinejoin="round" />
      <T x={20} y={140} size={13} weight={800} cls="ink" bg="surface">
        높은 소리 · 빠르게 떨려요
      </T>
      <T x={20} y={208} size={11.5} weight={700} cls="sub" bg="surface">
        예: E5 659Hz
      </T>
      <T x={160} y={236} size={11.5} weight={600} anchor="middle" cls="sub">
        {"1초 동안의 떨림 횟수가 Hz예요.\n(그림은 비율만 맞춘 설명용이에요.)"}
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "all-positions",
    kind: "svg",
    title: "네 줄 × 다섯 자리 = 20음",
    caption: "이 앱의 기본 지판이에요. 동그라미 안 글자는 손가락 번호와 계이름이고, 왼쪽 글자는 손가락 자리예요.",
    alt: "G·D·A·E 네 줄 위에 개방, 1, 2, 3, 4번 자리를 모두 표시한 지판. 각 동그라미에 손가락 번호와 계이름이 적혀 있고 총 20개입니다.",
    render: () => <AllPositions />
  },
  {
    id: "note-table",
    kind: "svg",
    title: "네 줄의 음 표",
    caption: "줄과 손가락 번호를 만나는 칸에 그 자리의 계이름과 음 이름이 있어요.",
    alt: "열은 G, D, A, E 줄이고 행은 개방과 1에서 4번 손가락인 표. 개방은 솔 G3, 레 D4, 라 A4, 미 E5이고, 4번은 레 D4, 라 A4, 미 E5, 시 B5입니다.",
    render: () => <NoteTable />
  },
  {
    id: "fifths",
    kind: "svg",
    title: "5도씩 높아지는 네 줄",
    caption: "G→D→A→E는 줄마다 7반음(완전5도)씩 올라가요. 그래서 한 줄의 4번과 다음 줄의 개방이 같은 소리예요.",
    alt: "G3 196헤르츠에서 D4, A4, E5로 가며 줄마다 7반음씩 올라간다는 그림.",
    render: () => <Fifths />
  },
  {
    id: "same-sound",
    kind: "svg",
    title: "같은 소리가 나는 두 자리",
    caption: "G현 4번=D현 개방, D현 4번=A현 개방, A현 4번=E현 개방. 퀴즈에서는 이런 자리가 모두 정답이에요.",
    alt: "G현 4번과 D현 개방이 같은 D4, D현 4번과 A현 개방이 같은 A4, A현 4번과 E현 개방이 같은 E5라는 세 쌍을 보여 줍니다.",
    render: () => <SameSound />
  },
  {
    id: "piano-range",
    kind: "svg",
    title: "피아노로 보는 바이올린의 범위",
    caption: "개방 네 줄은 G3·D4·A4·E5. 이 앱은 G3부터 B5까지, 피아노 건반으로 두 옥타브 남짓을 다뤄요.",
    alt: "G3에서 B5까지 피아노 건반 그림. G3, D4, A4, E5 위에 G, D, A, E 동그라미가 있고, 가운데 도(C4)와 C5가 표시되어 있습니다.",
    render: () => <PianoRange />
  },
  {
    id: "pitch-vibration",
    kind: "svg",
    title: "소리의 높낮이는 떨리는 빠르기",
    caption: "높은 소리는 줄이 더 빠르게 떨려요. 1초에 떨리는 횟수를 Hz로 나타내요.",
    alt: "위쪽은 느리게 떨리는 낮은 소리 G3 196헤르츠의 물결, 아래쪽은 같은 시간에 더 많이 떨리는 높은 소리 E5 659헤르츠의 물결입니다.",
    render: () => <PitchVibration />
  }
];

void ART;
