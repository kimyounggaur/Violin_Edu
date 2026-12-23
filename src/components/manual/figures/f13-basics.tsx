import { getNote } from "../../../lib/music/violinData";
import type { StringId } from "../../../lib/music/violinData";
import { IconCheck, IconSpeaker } from "./icons";
import { ART, Arrow, Badge, Leader, Svg, T } from "./kit";
import type { FigureDef } from "./types";

const HAIR = "#f1ecdf";
const HAIR_EDGE = "#8a8275";
const STICK = "#a0673a";

/* 13-1 활의 구조 */
function BowAnatomy() {
  return (
    <Svg h={226}>
      <path d="M 20 78 Q 160 44 300 70" fill="none" stroke={STICK} strokeWidth={5} strokeLinecap="round" />
      <path d="M 52 88 L 296 80" fill="none" stroke={HAIR_EDGE} strokeWidth={6.4} strokeLinecap="round" />
      <path d="M 52 88 L 296 80" fill="none" stroke={HAIR} strokeWidth={3.6} strokeLinecap="round" />
      <rect x={16} y={70} width={38} height={24} rx={6} fill="#241e18" stroke="#9a958c" strokeWidth={1.2} />
      <rect x={20} y={76} width={30} height={3} rx={1.5} fill="#b9a46a" />
      <circle cx={11} cy={84} r={5.5} fill="#b9a46a" stroke="#6b5a2e" strokeWidth={1.4} />
      <path d="M 291 64 L 307 64 L 305 78 L 292 83 Z" fill={HAIR} stroke={HAIR_EDGE} strokeWidth={1.6} />
      <Leader from={[160, 59]} to={[160, 36]} />
      <T x={160} y={28} size={12.5} weight={800} anchor="middle" cls="ink">
        활대(스틱)
      </T>
      <Leader from={[300, 68]} to={[292, 44]} />
      <T x={292} y={36} size={12.5} weight={800} anchor="middle" cls="ink">
        활끝
      </T>
      <Leader from={[170, 84]} to={[170, 118]} />
      <T x={170} y={134} size={12.5} weight={800} anchor="middle" cls="ink">
        활털
      </T>
      <Leader from={[38, 94]} to={[84, 118]} />
      <T x={84} y={134} size={12.5} weight={800} anchor="middle" cls="ink">
        프로그
      </T>
      <Leader from={[11, 90]} to={[22, 148]} />
      <T x={8} y={166} size={12.5} weight={800} cls="ink" fit={80}>
        스크루
      </T>
      <rect x={8} y={178} width={304} height={40} rx={12} className="mf-fill-surface mf-stk-line" />
      <T x={18} y={196} size={11.5} weight={600} cls="ink" bg="surface" fit={312}>
        프로그는 손으로 잡는 곳이에요.
      </T>
      <T x={18} y={212} size={11.5} weight={600} cls="ink" bg="surface" fit={312}>
        스크루를 돌리면 활털의 팽팽함이 바뀌어요.
      </T>
    </Svg>
  );
}

/* 13-2 활이 지나는 자리 */
function BowPath() {
  const xs = [108, 128, 148, 168];
  const names = ["G", "D", "A", "E"];
  const lanes = [
    { y: 62, title: "지판 쪽", text: "부드럽고 작은 소리", main: false },
    { y: 112, title: "가운데", text: "처음에는 여기서", main: true },
    { y: 162, title: "브리지 쪽", text: "거칠고 센 소리", main: false }
  ];
  return (
    <Svg h={222}>
      <path d="M 96 8 L 180 8 L 184 42 L 92 42 Z" fill={ART.wood} stroke="#9a958c" strokeWidth={1.2} />
      <rect x={90} y={186} width={96} height={10} rx={3} fill={ART.maple} stroke={ART.woodEdge} strokeWidth={1} />
      {xs.map((x, i) => (
        <g key={x}>
          <line x1={x} y1={42} x2={x} y2={186} className="mf-stk-strong" strokeWidth={2.2 - i * 0.3} />
          <T x={x} y={212} size={11} weight={800} anchor="middle" cls="ink">
            {names[i]}
          </T>
        </g>
      ))}
      {lanes.map((lane) => (
        <g key={lane.title}>
          {lane.main ? (
            <rect x={78} y={lane.y - 4} width={120} height={8} rx={4} className="mf-fill-accent-solid" />
          ) : (
            <rect x={78} y={lane.y - 4} width={120} height={8} rx={4} fill="none" className="mf-stk-sub" strokeWidth={1.6} strokeDasharray="4 3" />
          )}
          <T x={208} y={lane.y - 1} size={12.5} weight={800} cls={lane.main ? "accent" : "ink"} fit={316}>
            {lane.title}
          </T>
          <T x={208} y={lane.y + 15} size={11} weight={600} cls="sub" fit={316}>
            {lane.text}
          </T>
        </g>
      ))}
      <T x={8} y={30} size={11} weight={700} cls="sub" fit={88}>
        지판 끝
      </T>
      <T x={8} y={196} size={11} weight={700} cls="sub" fit={88}>
        브리지
      </T>
    </Svg>
  );
}

/* 13-3 조율 순서 */
function TuningOrder() {
  const order: StringId[] = ["A", "D", "G", "E"];
  return (
    <Svg h={232}>
      <Arrow x1={30} y1={22} x2={292} y2={22} tone="accent" head={8} width={2.4} />
      {order.map((id, i) => {
        const note = getNote(id, "0");
        const x = 8 + i * 78;
        return (
          <g key={id}>
            <Badge x={x + 35} y={22} n={i + 1} r={10} />
            <rect x={x} y={42} width={70} height={118} rx={13} className={i === 0 ? "mf-fill-accent mf-stk-accent" : "mf-fill-surface mf-stk-line"} strokeWidth={i === 0 ? 1.6 : 1} />
            <T x={x + 35} y={68} size={14} weight={800} anchor="middle" cls="ink" bg={i === 0 ? "accent" : "surface"}>
              {`${id}현`}
            </T>
            <T x={x + 35} y={90} size={12.5} weight={700} anchor="middle" cls="ink" bg={i === 0 ? "accent" : "surface"}>
              {note.solfege}
            </T>
            <T x={x + 35} y={110} size={12.5} weight={700} anchor="middle" cls="ink" bg={i === 0 ? "accent" : "surface"}>
              {note.note}
            </T>
            <T x={x + 35} y={132} size={12.5} weight={800} anchor="middle" cls={i === 0 ? "accent" : "sub"} bg={i === 0 ? "accent" : "surface"}>
              {`${Math.round(note.freq)}Hz`}
            </T>
            {i === 0 && (
              <T x={x + 35} y={150} size={11} weight={800} anchor="middle" cls="accent" bg="accent">
                기준음
              </T>
            )}
          </g>
        );
      })}
      <rect x={8} y={172} width={304} height={52} rx={12} className="mf-fill-surface mf-stk-line" />
      <T x={18} y={192} size={11.5} weight={700} cls="ink" bg="surface" fit={312}>
        A(라) 440Hz를 먼저 맞추고, D → G → E 순서예요.
      </T>
      <T x={18} y={210} size={11.5} weight={600} cls="sub" bg="surface" fit={312}>
        처음에는 선생님이나 조율기와 함께 해요.
      </T>
    </Svg>
  );
}

/* 13-4 활로 켜기 / 피치카토 */
function PizzicatoArco() {
  return (
    <Svg h={196}>
      <rect x={8} y={8} width={148} height={150} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={82} y={28} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface">
        활로 켜기
      </T>
      <line x1={82} y1={40} x2={82} y2={148} className="mf-stk-strong" strokeWidth={2.4} />
      <rect x={34} y={88} width={96} height={8} rx={4} className="mf-fill-accent-solid" />
      <Arrow x1={44} y1={112} x2={18} y2={112} tone="accent" head={6} width={2} />
      <Arrow x1={120} y1={112} x2={146} y2={112} tone="accent" head={6} width={2} />
      <rect x={164} y={8} width={148} height={150} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={238} y={28} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface">
        피치카토
      </T>
      <line x1={238} y1={40} x2={238} y2={148} className="mf-stk-sub" strokeWidth={1.6} strokeDasharray="4 4" />
      <path d="M 238 40 Q 268 94 238 148" fill="none" className="mf-stk-strong" strokeWidth={2.4} />
      <circle cx={262} cy={94} r={10} fill={ART.skin} stroke={ART.skinEdge} strokeWidth={1.6} />
      <Arrow x1={276} y1={94} x2={300} y2={94} tone="accent" head={6} width={2} />
      <T x={82} y={180} size={11.5} weight={600} anchor="middle" cls="sub" fit={156}>
        활털이 현을 스쳐요
      </T>
      <T x={238} y={180} size={11.5} weight={600} anchor="middle" cls="sub" fit={312}>
        손가락으로 현을 뜯어요
      </T>
    </Svg>
  );
}

/** 브리지(앞에서 본 모양) */
function Bridge({ cx, y, mute = false }: { cx: number; y: number; mute?: boolean }) {
  return (
    <g>
      {[-15, -5, 5, 15].map((dx) => (
        <line key={dx} x1={cx + dx * 0.5} y1={y - 76} x2={cx + dx} y2={y + 4} className="mf-stk-strong" strokeWidth={1.6} />
      ))}
      <path d={`M ${cx - 28} ${y + 28} Q ${cx - 28} ${y - 8} ${cx} ${y - 12} Q ${cx + 28} ${y - 8} ${cx + 28} ${y + 28} L ${cx + 18} ${y + 28} L ${cx + 14} ${y + 12} L ${cx - 14} ${y + 12} L ${cx - 18} ${y + 28} Z`} fill={ART.maple} stroke={ART.woodEdge} strokeWidth={1.4} />
      {mute && (
        <g>
          <rect x={cx - 15} y={y - 24} width={30} height={22} rx={5} fill="#241e18" stroke="#6b665d" strokeWidth={1.2} />
          <rect x={cx - 9} y={y - 18} width={4} height={14} rx={2} fill="#6b665d" />
          <rect x={cx + 5} y={y - 18} width={4} height={14} rx={2} fill="#6b665d" />
        </g>
      )}
    </g>
  );
}

/* 13-5 약음기 */
function MuteEffect() {
  return (
    <Svg h={212}>
      {[0, 1].map((i) => {
        const x = 8 + i * 156;
        const cx = x + 74;
        return (
          <g key={i}>
            <rect x={x} y={8} width={148} height={196} rx={14} className="mf-fill-surface mf-stk-line" />
            <T x={cx} y={28} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface">
              {i === 0 ? "약음기 없이" : "약음기를 끼우면"}
            </T>
            <Bridge cx={cx} y={110} mute={i === 1} />
            <g className="mf-c-ink">
              <IconSpeaker cx={cx} cy={160} s={i === 0 ? 30 : 22} waves={i === 0 ? 2 : 1} />
            </g>
            <T x={cx} y={192} size={11.5} weight={700} anchor="middle" cls="sub" bg="surface">
              {i === 0 ? "보통 크기의 소리" : "작아진 소리"}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/** 활(스틱+활털)을 현 끝에서 본 모습: 활털이 닿는 선 위에 스틱이 얹혀 있다 */
function BowLine({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const ox = Math.sin(angle) * 5;
  const oy = -Math.cos(angle) * 5;
  return (
    <g strokeLinecap="round">
      <line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} stroke={STICK} strokeWidth={4.6} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={HAIR_EDGE} strokeWidth={4.4} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={HAIR} strokeWidth={2.4} />
    </g>
  );
}

/* 13-6 한 현만 지나가기 */
function StringCrossing() {
  const names = ["G", "D", "A", "E"];
  const xs = [26, 58, 90, 122];
  const ys = [114, 92, 92, 114];
  return (
    <Svg h={204}>
      {[0, 1].map((p) => {
        const x0 = 8 + p * 156;
        const good = p === 0;
        return (
          <g key={p}>
            <rect x={x0} y={8} width={148} height={170} rx={14} className="mf-fill-surface mf-stk-line" />
            <T x={x0 + 74} y={30} size={12.5} weight={800} anchor="middle" cls={good ? "success" : "danger"} bg="surface">
              {good ? "✓ 한 현만" : "✗ 두 현이 같이"}
            </T>
            <path d={`M ${x0 + 14} 122 Q ${x0 + 74} 62 ${x0 + 134} 122`} fill="none" className="mf-stk-sub" strokeWidth={1.4} strokeDasharray="3 3" />
            {names.map((n, i) => {
              const touched = good ? i === 2 : i === 1 || i === 2;
              return (
                <g key={n}>
                  <circle cx={x0 + xs[i]} cy={ys[i]} r={7} className={touched ? "mf-fill-accent-solid" : "mf-fill-ink"} stroke="#ffffff" strokeWidth={1.6} />
                  <T x={x0 + xs[i]} y={ys[i] + 26} size={11} weight={800} anchor="middle" cls="ink" bg="surface">
                    {n}
                  </T>
                </g>
              );
            })}
            {good ? <BowLine x1={x0 + 28} y1={64} x2={x0 + 142} y2={104} /> : <BowLine x1={x0 + 22} y1={85} x2={x0 + 138} y2={85} />}
            <T x={x0 + 74} y={166} size={11} weight={600} anchor="middle" cls="sub" bg="surface" fit={x0 + 146}>
              {good ? "소리가 맑아요" : "소리가 섞여요"}
            </T>
          </g>
        );
      })}
      <T x={160} y={198} size={11} weight={600} anchor="middle" cls="sub">
        현의 끝에서 본 모습이에요. 갈색 선이 활이에요.
      </T>
    </Svg>
  );
}

/* 13-7 연습 순서 */
function PracticeFlow() {
  const steps = [
    { title: "피치카토로 위치 확인", text: "활 없이 손가락으로 현을 뜯어요", chip: "탐색" },
    { title: "활로 한 현씩 천천히", text: "활이 한 현만 지나가게 켜 봐요", chip: "계이름" },
    { title: "앱으로 확인·연습", text: "맞히고, 연습곡으로 이어가요", chip: "퀴즈·연습곡" }
  ];
  return (
    <Svg h={218}>
      {steps.map((step, i) => {
        const y = 8 + i * 68;
        return (
          <g key={step.title}>
            <rect x={8} y={y} width={304} height={56} rx={13} className="mf-fill-surface mf-stk-line" />
            <Badge x={28} y={y + 28} n={i + 1} r={10.5} />
            <T x={48} y={y + 24} size={13} weight={800} cls="ink" bg="surface" fit={230}>
              {step.title}
            </T>
            <T x={48} y={y + 42} size={11} weight={600} cls="sub" bg="surface" fit={232}>
              {step.text}
            </T>
            <rect x={236} y={y + 16} width={68} height={24} rx={12} className="mf-fill-accent mf-stk-accent" strokeWidth={1.2} />
            <T x={270} y={y + 32} size={11} weight={800} anchor="middle" cls="accent" bg="accent" fit={302}>
              {step.chip}
            </T>
            {i < steps.length - 1 && <Arrow x1={160} y1={y + 57} x2={160} y2={y + 67} tone="sub" head={5} width={1.8} />}
          </g>
        );
      })}
    </Svg>
  );
}

/* 13-8 시작 자세 점검 */
function PostureChecklist() {
  const items = ["어깨와 손목에 힘을 빼고 시작해요.", "세게 누르기보다 정확한 위치가 먼저예요.", "소리는 귀로 듣고 조금씩 맞춰요.", "아프거나 힘이 들어가면 잠깐 쉬어요."];
  return (
    <Svg h={254}>
      {items.map((item, i) => {
        const y = 8 + i * 52;
        return (
          <g key={item}>
            <rect x={8} y={y} width={304} height={44} rx={13} className="mf-fill-surface mf-stk-line" />
            <g className="mf-c-success">
              <IconCheck cx={30} cy={y + 22} s={22} />
            </g>
            <T x={50} y={y + 27} size={12.5} weight={700} cls="ink" bg="surface" wrap={252} fit={312}>
              {item}
            </T>
          </g>
        );
      })}
      <rect x={8} y={216} width={304} height={30} rx={11} className="mf-fill-accent" />
      <T x={160} y={236} size={11.5} weight={800} anchor="middle" cls="ink" bg="accent">
        자세는 선생님이 직접 봐 주실 때 가장 정확해요.
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "bow-anatomy",
    kind: "svg",
    title: "활의 구조",
    caption: "활대(스틱)에 활털이 걸려 있어요. 활털이 현을 지나가며 소리를 만들어요.",
    alt: "활 그림. 길게 휜 활대(스틱), 활대 아래에 팽팽한 활털, 왼쪽에 손으로 잡는 프로그와 스크루, 오른쪽 끝에 활끝이 표시되어 있습니다.",
    render: () => <BowAnatomy />
  },
  {
    id: "bow-path",
    kind: "svg",
    title: "활이 지나는 자리",
    caption: "활은 현과 직각으로, 지판 끝과 브리지 사이를 지나가요. 처음에는 가운데에서 시작하는 것이 편해요(선생님과 함께 확인해 주세요).",
    alt: "위에서 본 지판 끝, 네 현, 브리지 그림. 지판 쪽은 부드럽고 작은 소리, 가운데는 처음에 시작하기 좋은 자리, 브리지 쪽은 거칠고 센 소리가 납니다.",
    render: () => <BowPath />
  },
  {
    id: "tuning-order",
    kind: "svg",
    title: "조율 순서와 기준음",
    caption: "기준음 A(라) 440Hz를 먼저 맞추고 D, G, E 순서로 맞춰요. 줄감개를 돌릴 때는 줄이 끊어지지 않게 선생님과 함께 해요.",
    alt: "조율 순서 네 칸. 1번 A현 라 A4 440Hz 기준음, 2번 D현 레 D4 294Hz, 3번 G현 솔 G3 196Hz, 4번 E현 미 E5 659Hz.",
    render: () => <TuningOrder />
  },
  {
    id: "pizzicato-arco",
    kind: "svg",
    title: "활로 켜기와 피치카토",
    caption: "처음에는 피치카토로 위치를 익혀도 좋아요. 음정은 활 없이도 확인할 수 있어요.",
    alt: "두 칸 그림. 왼쪽은 활이 현을 가로질러 좌우로 움직이는 모습, 오른쪽은 손가락이 현을 옆으로 당겨 뜯는 피치카토입니다.",
    render: () => <PizzicatoArco />
  },
  {
    id: "mute-effect",
    kind: "svg",
    title: "약음기",
    caption: "약음기는 브리지에 끼우는 작은 도구예요. 소리가 작아져서 조용히 연습할 때 좋아요.",
    alt: "브리지 그림 두 개. 왼쪽은 약음기 없이 보통 크기의 소리, 오른쪽은 브리지 위에 약음기를 끼워 소리가 작아지는 모습입니다.",
    render: () => <MuteEffect />
  },
  {
    id: "string-crossing",
    kind: "svg",
    title: "한 현만 지나가기",
    caption: "활이 옆 줄을 건드리지 않게 지나가야 소리가 맑아요. 지판에서 음을 찾은 뒤에는 한 현만 천천히 켜 보세요.",
    alt: "현의 끝에서 본 그림 두 개. 왼쪽은 활이 기울어 A현 하나에만 닿아 소리가 맑고, 오른쪽은 활이 수평으로 놓여 D현과 A현에 같이 닿아 소리가 섞입니다.",
    render: () => <StringCrossing />
  },
  {
    id: "practice-flow",
    kind: "svg",
    title: "연습 순서 한눈에",
    caption: "피치카토로 위치를 익히고, 활로 한 현씩 켜 본 다음, 앱에서 맞히고 연습곡으로 이어가요.",
    alt: "연습 순서 세 단계. 1 피치카토로 위치 확인(탐색 모드), 2 활로 한 현씩 천천히(계이름 모드), 3 앱으로 확인하고 연습(퀴즈와 연습곡).",
    render: () => <PracticeFlow />
  },
  {
    id: "posture-checklist",
    kind: "svg",
    title: "시작 자세 점검",
    caption: "연습을 시작하기 전에 네 가지를 떠올려 보세요.",
    alt: "시작 자세 점검 네 가지. 어깨와 손목에 힘 빼기, 세게 누르기보다 정확한 위치 먼저, 귀로 듣고 조금씩 맞추기, 아프거나 힘이 들어가면 쉬기. 자세는 선생님이 직접 봐 주실 때 가장 정확하다는 안내가 있습니다.",
    render: () => <PostureChecklist />
  }
];
