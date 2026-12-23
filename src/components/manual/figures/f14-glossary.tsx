import { ART, Marker, Svg, T } from "./kit";
import type { FigureDef } from "./types";

type Term = { title: string; text: string; icon: React.ReactNode };

function TermGrid({ terms }: { terms: Term[] }) {
  const rowH = 70;
  return (
    <Svg h={8 + Math.ceil(terms.length / 2) * rowH}>
      {terms.map((term, i) => {
        const x = 8 + (i % 2) * 154;
        const y = 8 + Math.floor(i / 2) * rowH;
        return (
          <g key={term.title}>
            <rect x={x} y={y} width={150} height={rowH - 6} rx={12} className="mf-fill-surface mf-stk-line" />
            <rect x={x + 6} y={y + 8} width={34} height={34} rx={10} className="mf-fill-accent" />
            <g transform={`translate(${x + 23} ${y + 25})`}>{term.icon}</g>
            <T x={x + 46} y={y + 21} size={12.5} weight={800} cls="ink" bg="surface" fit={x + 148}>
              {term.title}
            </T>
            <T x={x + 46} y={y + 38} size={11.5} weight={600} cls="sub" bg="surface" fit={x + 148}>
              {term.text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/** 아이콘은 테마를 따라 색이 바뀐다(어두운 부품은 --ink, 강조 글자는 --mf-accent). */
const INSTRUMENT: Term[] = [
  { title: "지판", text: "손가락으로\n누르는 판", icon: <rect x={-5} y={-14} width={10} height={28} rx={3} className="mf-fill-ink" /> },
  {
    title: "줄받침(너트)",
    text: "지판 위쪽 끝에\n있는 받침",
    icon: (
      <g>
        <rect x={-6} y={-2} width={12} height={16} rx={2} className="mf-fill-ink" />
        <rect x={-8} y={-6} width={16} height={5} rx={2} fill="#efe6d2" stroke="#8a8275" strokeWidth={0.8} />
      </g>
    )
  },
  {
    title: "브리지",
    text: "줄을 받치는\n작은 다리",
    icon: <path d="M -11 10 Q -11 -8 0 -10 Q 11 -8 11 10 L 6 10 L 4 3 L -4 3 L -6 10 Z" fill={ART.maple} stroke={ART.woodEdge} strokeWidth={1} />
  },
  { title: "턱받침", text: "턱을 얹는 부분", icon: <ellipse cx={0} cy={0} rx={12} ry={8} className="mf-fill-ink" transform="rotate(-20)" /> },
  {
    title: "줄감개(펙)",
    text: "줄의 음높이를\n맞춰요",
    icon: (
      <g className="mf-fill-ink">
        <rect x={-3} y={-12} width={6} height={20} rx={2} />
        <rect x={-9} y={-14} width={18} height={6} rx={3} />
      </g>
    )
  },
  {
    title: "스크롤",
    text: "악기 맨 위의\n소용돌이",
    icon: <path d="M 0 0 m -2 0 a 2 2 0 1 1 4 0 a 5 5 0 1 1 -9 0 a 8.5 8.5 0 1 1 15 0" fill="none" className="mf-stk-ink" strokeWidth={2.4} strokeLinecap="round" />
  },
  {
    title: "f홀",
    text: "몸통의 소리구멍",
    icon: (
      <text x={0} y={7} textAnchor="middle" fontSize={22} fontStyle="italic" fontFamily="Georgia, 'Times New Roman', serif" className="mf-ink">
        f
      </text>
    )
  },
  {
    title: "활",
    text: "현을 켜는 도구",
    icon: (
      <g fill="none" strokeLinecap="round">
        <path d="M -13 6 Q 0 -8 13 2" stroke="#a0673a" strokeWidth={2.6} />
        <path d="M -9 10 L 12 6" className="mf-stk-strong" strokeWidth={1.6} />
      </g>
    )
  }
];

/** 글자 아이콘: 연한 파랑 타일 위 강조색 글자 */
function Glyph({ children, size = 14, y = 5 }: { children: string; size?: number; y?: number }) {
  return (
    <text x={0} y={y} textAnchor="middle" fontSize={size} fontWeight={800} className="mf-accent">
      {children}
    </text>
  );
}

const MUSIC: Term[] = [
  { title: "개방현", text: "손가락 없이\n내는 소리", icon: <Marker cx={0} cy={0} finger={0} r={11} label="0" /> },
  { title: "계이름", text: "도 레 미\n같은 이름", icon: <Glyph>도</Glyph> },
  { title: "음이름", text: "C D E 같은 이름\n(높이 숫자 포함)", icon: <Glyph>C4</Glyph> },
  { title: "반음", text: "피아노 건반\n한 칸 차이", icon: <Glyph size={20} y={7}>♯</Glyph> },
  { title: "손가락 번호", text: "검지부터\n1·2·3·4번", icon: <Marker cx={0} cy={0} finger={1} r={11} label="1" /> },
  {
    title: "오선보",
    text: "음을 그리는\n다섯 줄",
    icon: (
      <g className="mf-stk-accent" strokeWidth={1.6}>
        {[-8, -4, 0, 4, 8].map((y) => (
          <line key={y} x1={-12} x2={12} y1={y} y2={y} />
        ))}
      </g>
    )
  },
  { title: "내림활", text: "손 쪽에서\n끝 쪽으로 긋기", icon: <path d="M -7 8 V -6 H 7 V 8" fill="none" className="mf-stk-accent" strokeWidth={2.6} strokeLinejoin="round" /> },
  { title: "올림활", text: "끝 쪽에서\n손 쪽으로 긋기", icon: <path d="M -7 -7 L 0 8 L 7 -7" fill="none" className="mf-stk-accent" strokeWidth={2.6} strokeLinejoin="round" /> },
  { title: "BPM", text: "1분에\n몇 박인지", icon: <Glyph size={11} y={4}>90</Glyph> },
  { title: "Hz", text: "소리가 떨리는\n빠르기", icon: <Glyph size={11} y={4}>Hz</Glyph> }
];

/* 14-3 문제와 해결 */
function Troubleshooting() {
  const rows = [
    { q: "소리가 안 나요", a: "소리 아이콘 켜기, 화면 한 번 누르기, 기기 음량 확인(12장)" },
    { q: "진동(햅틱) 설정이 안 보여요", a: "진동을 지원하지 않는 기기에서는 숨겨져요(예: 아이폰 Safari)" },
    { q: "마커에 음이름이 안 보여요", a: "손가락 → 계이름 → 음이름 순으로 앞의 두 가지만 적혀요(11장)" },
    { q: "반음 자리(L1·L2·H3)가 없어요", a: "보기 옵션에서 '반음 포함'을 켜요. 퀴즈는 '4현 전체'에서만 나와요" },
    { q: "3D 손이 안 켜져요", a: "처음 켤 때는 인터넷이 필요해요. 3D를 그릴 수 없는 기기면 지판으로 보여 줘요(10장)" },
    { q: "새 버전이 안 보여요", a: "인터넷이 연결된 상태에서 앱을 다시 열거나, 알림의 '지금 적용'을 눌러요" },
    { q: "설정이 처음으로 돌아갔어요", a: "사이트 데이터를 지웠거나 비공개(시크릿) 창이면 저장되지 않을 수 있어요" }
  ];
  return (
    <Svg h={8 + rows.length * 72}>
      {rows.map((row, i) => {
        const y = 8 + i * 72;
        return (
          <g key={row.q}>
            <rect x={8} y={y} width={304} height={64} rx={13} className="mf-fill-surface mf-stk-line" />
            <T x={18} y={y + 22} size={12.5} weight={800} cls="danger" bg="surface" fit={312}>
              {row.q}
            </T>
            <T x={18} y={y + 40} size={11.5} weight={600} cls="ink" bg="surface" wrap={284} fit={312}>
              {row.a}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "glossary-instrument",
    kind: "svg",
    title: "악기 용어 카드",
    caption: "이 앱과 안내 글에 나오는 악기 용어예요.",
    alt: "악기 용어 여덟 개. 지판, 줄받침(너트), 브리지, 턱받침, 줄감개(펙), 스크롤, f홀, 활과 각각의 한 줄 설명.",
    render: () => <TermGrid terms={INSTRUMENT} />
  },
  {
    id: "glossary-music",
    kind: "svg",
    title: "음악 용어 카드",
    caption: "이 앱에 나오는 음악 용어예요.",
    alt: "음악 용어 열 개. 개방현, 계이름, 음이름, 반음, 손가락 번호, 오선보, 내림활, 올림활, BPM, Hz와 각각의 한 줄 설명.",
    render: () => <TermGrid terms={MUSIC} />
  },
  {
    id: "troubleshooting",
    kind: "svg",
    title: "자주 막히는 일",
    caption: "빨간 글씨가 증상, 아래 글씨가 해결 방법이에요.",
    alt: "문제와 해결 일곱 가지. 소리가 안 날 때, 진동 설정이 안 보일 때, 마커에 음이름이 안 보일 때, 반음 자리가 없을 때, 3D 손이 안 켜질 때, 새 버전이 안 보일 때, 설정이 처음으로 돌아갔을 때.",
    render: () => <Troubleshooting />
  }
];
