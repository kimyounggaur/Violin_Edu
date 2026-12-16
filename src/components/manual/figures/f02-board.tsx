import { STRINGS, getNote, posRatio } from "../../../lib/music/violinData";
import { ART, Arrow, Leader, Marker, MiniBoard, Svg, T, makeBoard } from "./kit";
import type { FigureDef } from "./types";

/* 2-1 바이올린 부위 */
function ViolinAnatomy() {
  const cx = 118;
  const mirror = (x: number) => 2 * cx - x;
  const right = "M 118 146 C 144 146 165 156 165 186 C 165 208 149 218 149 237 C 149 256 175 268 175 296 C 175 326 148 344 118 344";
  const left = "C 88 344 61 326 61 296 C 61 268 87 256 87 237 C 87 218 71 208 71 186 C 71 156 92 146 118 146 Z";
  const strings = [0, 1, 2, 3].map((i) => {
    const k = i - 1.5;
    return `${cx + k * 3.4},88 ${cx + k * 5.6},262 ${cx + k * 3.2},288`;
  });
  const labels: Array<{ text: string; target: [number, number]; y: number }> = [
    { text: "스크롤", target: [cx + 9, 27], y: 30 },
    { text: "줄감개(펙)", target: [cx + 25, 65], y: 56 },
    { text: "줄감개 상자", target: [cx + 10, 76], y: 80 },
    { text: "줄받침(너트)", target: [cx + 7, 86], y: 104 },
    { text: "지판", target: [cx + 5, 130], y: 130 },
    { text: "몸통", target: [cx + 47, 190], y: 170 },
    { text: "현(줄)", target: [cx + 7, 250], y: 206 },
    { text: "f홀", target: [cx + 27, 256], y: 240 },
    { text: "브리지", target: [cx + 16, 263], y: 272 },
    { text: "줄걸이판", target: [cx + 8, 312], y: 306 }
  ];
  return (
    <Svg h={358}>
      {/* 줄감개 상자와 스크롤 */}
      <ellipse cx={cx} cy={30} rx={12} ry={15} fill={ART.varnish} stroke={ART.mapleDark} strokeWidth={1.4} />
      <path d={`M ${cx + 6} 24 C ${cx + 1} 20 ${cx - 8} 24 ${cx - 7} 31 C ${cx - 6} 37 ${cx + 1} 38 ${cx + 3} 33`} fill="none" stroke={ART.mapleDark} strokeWidth={2} strokeLinecap="round" />
      <path d={`M ${cx - 9} 44 L ${cx + 9} 44 L ${cx + 11} 86 L ${cx - 11} 86 Z`} fill={ART.varnish} stroke={ART.mapleDark} strokeWidth={1.4} />
      <rect x={cx - 5} y={50} width={10} height={32} rx={2} fill="#3b2a1c" />
      {[56, 74].map((y) => (
        <g key={`l${y}`}>
          <rect x={cx - 25} y={y - 3} width={16} height={6} rx={2} fill={ART.wood} />
          <ellipse cx={cx - 26} cy={y} rx={4} ry={6.4} fill={ART.wood} />
        </g>
      ))}
      {[65, 83].map((y) => (
        <g key={`r${y}`}>
          <rect x={cx + 9} y={y - 3} width={16} height={6} rx={2} fill={ART.wood} />
          <ellipse cx={cx + 26} cy={y} rx={4} ry={6.4} fill={ART.wood} />
        </g>
      ))}
      {/* 목 */}
      <polygon points={`${cx - 8.5},86 ${cx + 8.5},86 ${cx + 10.5},152 ${cx - 10.5},152`} fill={ART.varnish} stroke={ART.mapleDark} strokeWidth={1.2} />
      {/* 몸통 */}
      <path d={`${right} ${left}`} fill={ART.varnish} stroke={ART.mapleDark} strokeWidth={2} />
      <ellipse cx={cx + 6} cy={292} rx={30} ry={22} fill="#d98f4a" opacity={0.28} />
      {/* 지판 */}
      <polygon points={`${cx - 6.2},88 ${cx + 6.2},88 ${cx + 11},237 ${cx - 11},237`} fill={ART.wood} stroke={ART.woodEdge} strokeWidth={1} />
      <rect x={cx - 7.6} y={84} width={15.2} height={4.6} rx={1.4} fill={ART.nut} stroke="#00000044" strokeWidth={0.8} />
      {/* f홀 */}
      {[1, -1].map((side) => {
        const X = (x: number) => (side === 1 ? x : mirror(x));
        return (
          <g key={side}>
            <path d={`M ${X(cx + 26)} 243 C ${X(cx + 20)} 252 ${X(cx + 30)} 262 ${X(cx + 25)} 274 C ${X(cx + 23)} 280 ${X(cx + 26)} 285 ${X(cx + 30)} 287`} fill="none" stroke={ART.wood} strokeWidth={3.4} strokeLinecap="round" />
            <circle cx={X(cx + 27.5)} cy={241} r={2.8} fill={ART.wood} />
            <circle cx={X(cx + 31)} cy={288.5} r={2.8} fill={ART.wood} />
          </g>
        );
      })}
      {/* 브리지 */}
      <path d={`M ${cx - 18} 268 L ${cx - 14} 257 Q ${cx} 252 ${cx + 14} 257 L ${cx + 18} 268 Q ${cx + 9} 263 ${cx} 263 Q ${cx - 9} 263 ${cx - 18} 268 Z`} fill="#ead6ac" stroke={ART.mapleDark} strokeWidth={1.2} />
      {/* 줄걸이판 */}
      <path d={`M ${cx - 11} 284 L ${cx + 11} 284 L ${cx + 6} 334 L ${cx - 6} 334 Z`} fill={ART.wood} stroke={ART.woodEdge} strokeWidth={1.2} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={cx + (i - 1.5) * 4.6} cy={291} r={1.6} fill="#cfcfcf" />
      ))}
      <circle cx={cx} cy={342} r={3.8} fill={ART.wood} stroke={ART.nut} strokeWidth={1} />
      {/* 줄 */}
      {strings.map((points, i) => (
        <polyline key={i} points={points} fill="none" stroke={ART.string} strokeWidth={0.9 + (3 - i) * 0.12} strokeLinejoin="round" />
      ))}
      {/* 턱받침 */}
      <path d={`M ${cx - 52} 318 C ${cx - 52} 300 ${cx - 26} 298 ${cx - 13} 304 L ${cx - 13} 334 C ${cx - 28} 344 ${cx - 52} 338 ${cx - 52} 318 Z`} fill={ART.wood} stroke={ART.woodEdge} strokeWidth={1.4} />
      {/* 이름표 */}
      {labels.map((label) => (
        <g key={label.text}>
          <Leader from={label.target} to={[223, label.y - 4]} />
          <T x={229} y={label.y} size={13.5} weight={800} cls="ink">
            {label.text}
          </T>
        </g>
      ))}
      <Leader from={[cx - 51, 322]} to={[52, 322]} />
      <T x={8} y={326} size={13.5} weight={800} cls="ink">
        턱받침
      </T>
    </Svg>
  );
}

/* 2-2 네 줄 */
function FourStrings() {
  return (
    <Svg h={274}>
      {STRINGS.map((str, i) => {
        const x = 8 + i * 78;
        const note = getNote(str.id, "0");
        const cx = x + 35;
        return (
          <g key={str.id}>
            <rect x={x} y={8} width={70} height={226} rx={14} className="mf-fill-surface mf-stk-line" />
            <Marker cx={cx} cy={38} finger={0} r={17} label={str.id} fs={1.25} />
            <T x={cx} y={74} size={13.5} weight={800} anchor="middle" cls="ink" bg="surface">
              {str.koreanName}
            </T>
            <T x={cx} y={90} size={12} weight={600} anchor="middle" cls="sub" bg="surface">
              {`${str.strNo}번 줄`}
            </T>
            <rect x={cx - 15} y={102} width={30} height={84} rx={8} fill={ART.wood} />
            <line x1={cx} y1={102} x2={cx} y2={186} stroke={ART.string} strokeWidth={5.6 - i * 1.2} strokeLinecap="round" />
            <T x={cx} y={208} size={15} weight={800} anchor="middle" cls="ink" bg="surface">
              {note.note}
            </T>
            <T x={cx} y={225} size={12} weight={600} anchor="middle" cls="sub" bg="surface">
              {`${Math.round(note.freq)}Hz`}
            </T>
          </g>
        );
      })}
      <Arrow x1={18} y1={254} x2={302} y2={254} tone="sub" head={7} width={2} />
      <T x={18} y={270} size={12.5} weight={700} cls="sub">
        굵은 줄 · 낮은 소리
      </T>
      <T x={302} y={270} size={12.5} weight={700} anchor="end" cls="sub">
        가는 줄 · 높은 소리
      </T>
    </Svg>
  );
}

/* 2-3 지판의 위·아래 */
function BoardOrientation() {
  const o = { w: 320, h: 316, cx: 110, gap: 34 };
  const g = makeBoard(o);
  return (
    <Svg h={316}>
      <MiniBoard {...o} guides marks={(["0", "1", "2", "3", "4"] as const).map((f) => ({ s: "A", f }))} />
      <Leader from={[g.cx + g.half(g.nutY) + 2, g.nutY - 2]} to={[200, 24]} />
      <T x={206} y={28} size={13} weight={800} cls="ink" fit={314}>
        줄받침(너트)
      </T>
      <Arrow x1={206} y1={g.y(0) + 6} x2={206} y2={g.y(1) + 8} tone="accent" head={9} width={3} />
      <T x={218} y={g.y(0.45) - 8} size={13} weight={800} cls="accent" fit={314}>
        {"아래로 갈수록\n소리가 높아요"}
      </T>
      <T x={218} y={g.y(0) + 4} size={12} weight={600} cls="sub" fit={314}>
        {"손가락 없이\n= 개방"}
      </T>
    </Svg>
  );
}

/* 2-4 프렛이 없는 지판: 간격이 좁아지는 모양 */
function FretlessRuler() {
  const x0 = 44;
  const scale = 158;
  const px = (semi: number) => x0 + posRatio(semi) * scale;
  const basic: Array<{ semi: number; f: string; finger: number }> = [
    { semi: 0, f: "0", finger: 0 },
    { semi: 2, f: "1", finger: 1 },
    { semi: 4, f: "2", finger: 2 },
    { semi: 5, f: "3", finger: 3 },
    { semi: 7, f: "4", finger: 4 }
  ];
  const chroma = [
    { semi: 1, f: "L1" },
    { semi: 3, f: "L2" },
    { semi: 6, f: "H3" }
  ];
  const stepNames = ["온음", "온음", "반음", "온음"];
  return (
    <Svg h={246}>
      {/* 범위 괄호 */}
      <path d={`M ${px(0)} 24 L ${px(0)} 16 L ${px(7)} 16 L ${px(7)} 24`} fill="none" className="mf-stk-strong" strokeWidth={1.6} />
      <T x={(px(0) + px(7)) / 2} y={12.5} size={12} weight={800} anchor="middle" cls="ink">
        이 앱이 다루는 범위 (1포지션)
      </T>
      <path d={`M ${px(7) + 6} 24 L ${px(7) + 6} 16 L ${px(12)} 16 L ${px(12)} 24`} fill="none" className="mf-stk-sub" strokeWidth={1.4} strokeDasharray="3 3" />
      {/* 지판 띠 */}
      <rect x={x0 - 12} y={84} width={px(12) - x0 + 20} height={18} rx={6} fill={ART.wood} />
      <rect x={x0 - 4} y={82} width={7} height={22} rx={2} fill={ART.nut} />
      <line x1={x0 - 12} y1={93} x2={px(12) + 8} y2={93} stroke={ART.string} strokeWidth={2} strokeLinecap="round" />
      {[8, 9, 10, 11, 12].map((semi) => (
        <line key={semi} x1={px(semi)} y1={85} x2={px(semi)} y2={101} stroke="#ffffff" strokeOpacity={0.3} strokeWidth={1.4} />
      ))}
      {chroma.map((c) => (
        <g key={c.f}>
          <line x1={px(c.semi)} y1={84} x2={px(c.semi)} y2={102} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="2 2" />
          <T x={px(c.semi)} y={118} size={11.5} weight={700} anchor="middle" cls="sub">
            {c.f}
          </T>
        </g>
      ))}
      {basic.map((b) => (
        <g key={b.f}>
          <line x1={px(b.semi)} y1={84} x2={px(b.semi)} y2={102} stroke="#ffffff" strokeWidth={2} />
          <Marker cx={px(b.semi)} cy={54} finger={b.finger} r={13} label={b.f} />
          <line x1={px(b.semi)} y1={67} x2={px(b.semi)} y2={84} className="mf-stk-sub" strokeWidth={1.2} />
        </g>
      ))}
      <T x={8} y={118} size={11.5} weight={700} cls="sub">
        줄받침
      </T>
      {/* 간격 이름 */}
      {basic.slice(1).map((b, i) => {
        const a = px(basic[i].semi);
        const z = px(b.semi);
        const half = stepNames[i] === "반음";
        return (
          <g key={b.f}>
            <path d={`M ${a + 1} 136 L ${a + 1} 142 L ${z - 1} 142 L ${z - 1} 136`} fill="none" className={half ? "mf-stk-strong" : "mf-stk-sub"} strokeWidth={half ? 2.4 : 1.4} />
            <T x={(a + z) / 2} y={160} size={12} weight={800} anchor="middle" cls={half ? "accent" : "ink"}>
              {stepNames[i]}
            </T>
          </g>
        );
      })}
      <T x={(px(8) + px(12)) / 2} y={118} size={11.5} weight={700} anchor="middle" cls="sub" fit={316}>
        더 높은 자리
      </T>
      <T x={8} y={196} size={13} weight={700} cls="ink">
        현이 짧아질수록 자리 사이 간격이 좁아져요.
      </T>
      <T x={8} y={214} size={12} weight={600} cls="sub">
        2번→3번은 반음이라 특히 가까워요.
      </T>
      <T x={8} y={232} size={12} weight={600} cls="sub">
        L1·L2·H3는 반음 자리예요(켰을 때만 보여요).
      </T>
    </Svg>
  );
}

/* 2-5 마커의 모양 */
function MarkerStates() {
  const states: Array<{ title: string; text: string; finger: number; label: string; ring?: boolean; chromatic?: boolean }> = [
    { title: "기본 자리", text: "눌러서 소리를 듣는 동그라미", finger: 2, label: "2" },
    { title: "선택된 자리", text: "방금 누른 자리. 커지고 고리가 생겨요", finger: 2, label: "2", ring: true },
    { title: "개방현", text: "손가락 없이 울리는 줄(회색)", finger: 0, label: "0" },
    { title: "반음 자리", text: "연한 색 + 점선(반음 포함을 켜면)", finger: 2, label: "L2", chromatic: true }
  ];
  return (
    <Svg h={382}>
      <rect x={8} y={8} width={304} height={112} rx={14} className="mf-fill-surface mf-stk-line" />
      <rect x={20} y={26} width={100} height={78} rx={10} fill={ART.wood} />
      <Marker cx={70} cy={65} finger={2} r={30} label="2" sub="도#" fs={1.7} />
      {[
        { y: 44, t: "손가락 번호", to: [96, 50] as [number, number] },
        { y: 70, t: "계이름", to: [98, 78] as [number, number] },
        { y: 96, t: "색 = 어느 손가락", to: [92, 88] as [number, number] }
      ].map((row) => (
        <g key={row.t}>
          <Leader from={row.to} to={[136, row.y - 4]} />
          <T x={142} y={row.y} size={13} weight={800} cls="ink" bg="surface" fit={304}>
            {row.t}
          </T>
        </g>
      ))}
      {states.map((state, i) => {
        const y = 130 + i * 58;
        return (
          <g key={state.title}>
            <rect x={8} y={y} width={304} height={50} rx={14} className="mf-fill-surface mf-stk-line" />
            <rect x={16} y={y + 6} width={44} height={38} rx={9} fill={ART.wood} />
            <Marker cx={38} cy={y + 25} finger={state.finger} r={state.ring ? 17 : 14} label={state.label} ring={state.ring} chromatic={state.chromatic} />
            <T x={70} y={y + 21} size={13.5} weight={800} cls="ink" bg="surface" fit={306}>
              {state.title}
            </T>
            <T x={70} y={y + 38} size={11.5} weight={600} cls="sub" bg="surface" fit={306}>
              {state.text}
            </T>
          </g>
        );
      })}
      <T x={160} y={374} size={12} weight={600} anchor="middle" cls="sub" fit={316}>
        학습 중에는 지금 누를 자리가 깜빡이며 강조돼요.
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "violin-anatomy",
    kind: "svg",
    title: "바이올린 부위 이름",
    caption: "위쪽의 스크롤부터 아래쪽 줄걸이판까지. 이 앱의 지판 그림은 '지판' 부분을 위에서 내려다본 모양이에요.",
    alt: "바이올린 앞모습. 위에서부터 스크롤, 줄감개와 줄감개 상자, 줄받침(너트), 지판, 몸통, 현, f홀, 브리지, 줄걸이판이 있고, 왼쪽 아래에 턱받침이 있습니다.",
    render: () => <ViolinAnatomy />
  },
  {
    id: "four-strings",
    kind: "svg",
    title: "네 줄의 이름과 소리",
    caption: "왼쪽부터 G·D·A·E. 굵은 줄일수록 낮은 소리가 나요. 이 앱은 A4 = 440Hz 기준이에요.",
    alt: "네 줄을 나란히 그린 그림. G현(4번 줄) G3 약 196헤르츠, D현(3번 줄) D4 약 294헤르츠, A현(2번 줄) A4 440헤르츠, E현(1번 줄) E5 약 659헤르츠. 왼쪽이 굵고 낮은 소리, 오른쪽이 가늘고 높은 소리입니다.",
    render: () => <FourStrings />
  },
  {
    id: "board-orientation",
    kind: "svg",
    title: "지판의 위와 아래",
    caption: "위쪽 끝이 줄받침(너트)이에요. 손가락을 아래로 옮길수록 줄이 짧아져 소리가 높아집니다.",
    alt: "A현을 따라 개방, 1번, 2번, 3번, 4번 자리를 위에서 아래로 그린 지판. 위쪽 끝이 줄받침이고 아래로 내려갈수록 소리가 높아진다는 화살표가 있습니다.",
    render: () => <BoardOrientation />
  },
  {
    id: "fretless-spacing",
    kind: "svg",
    title: "프렛이 없어서 생기는 간격",
    caption: "바이올린에는 칸막이(프렛)가 없어요. 자리 사이 간격은 줄이 짧아질수록 좁아지고, 2번→3번은 반음이라 가까워요.",
    alt: "줄받침에서 오른쪽으로 뻗은 줄 위에 개방, 1, 2, 3, 4번 자리가 있고 오른쪽으로 갈수록 간격이 좁아집니다. 사이 간격은 온음, 온음, 반음, 온음 순서이고 이 앱은 4번까지의 1포지션 범위를 다룹니다.",
    render: () => <FretlessRuler />
  },
  {
    id: "marker-states",
    kind: "svg",
    title: "지판 위 동그라미 읽기",
    caption: "색은 손가락, 글자는 번호와 계이름. 선택하면 커지고, 반음 자리는 연한 점선으로 나타나요.",
    alt: "지판 위 동그라미의 구성과 네 가지 모양. 큰 동그라미에는 손가락 번호와 계이름이 적혀 있고 색이 손가락을 뜻합니다. 기본 자리, 선택된 자리(고리), 개방현(회색), 반음 자리(연한 점선)를 보여 줍니다.",
    render: () => <MarkerStates />
  }
];
