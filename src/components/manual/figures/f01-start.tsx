import { Settings, Volume2 } from "lucide-react";
import { ManualButtonFace } from "../ManualButton";
import { IconBook, IconCheck, IconNote, IconSparkles, IconSpeaker } from "./icons";
import { ART, Arrow, Badge, Leader, Marker, Svg, T } from "./kit";
import type { FigureDef } from "./types";
import { Pin, Ui } from "./ui";

const SKIN = "#e8b88a";

/** 폰 모양 틀 */
function Phone({ x, y, w, h, r = 14, children }: { x: number; y: number; w: number; h: number; r?: number; children?: React.ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={r} className="mf-fill-surface mf-stk-strong" strokeWidth={2} />
      {children}
    </g>
  );
}

function BoardBlock({ x, y, w, h, dots = true }: { x: number; y: number; w: number; h: number; dots?: boolean }) {
  const cx = x + w / 2;
  const topHalf = w * 0.3;
  const botHalf = w * 0.42;
  const colors = ["#64748B", "#2563EB", "#16A34A", "#EA580C", "#9333EA"];
  return (
    <g>
      <polygon points={`${cx - topHalf},${y} ${cx + topHalf},${y} ${cx + botHalf},${y + h} ${cx - botHalf},${y + h}`} fill={ART.wood} />
      {[0, 1, 2, 3].map((i) => {
        const x0 = cx + (i - 1.5) * (topHalf * 0.66);
        const x1 = cx + (i - 1.5) * (botHalf * 0.66);
        return <line key={i} x1={x0} y1={y} x2={x1} y2={y + h} stroke={ART.string} strokeWidth={1.2} />;
      })}
      {dots &&
        colors.map((color, i) => (
          <circle key={color} cx={cx + (i % 2 === 0 ? -1 : 1) * (topHalf * 0.33 + i * 1.5)} cy={y + 8 + i * (h - 14) * 0.2} r={4.2} fill={color} stroke="#fff" strokeOpacity={0.7} />
        ))}
    </g>
  );
}

/* 1-1 화면 구성 */
function ScreenMap() {
  const labelX = 184;
  const rows: Array<{ y: number; fromX: number; title: string; sub: string }> = [
    { y: 30, fromX: 132, title: "헤더", sub: "매뉴얼·소리·설정" },
    { y: 78, fromX: 132, title: "선택한 음 카드", sub: "계이름·음이름·오선보" },
    { y: 129, fromX: 130, title: "보기 방식", sub: "지판 또는 3D 손" },
    { y: 190, fromX: 124, title: "지판", sub: "동그라미를 눌러\n소리를 들어요" },
    { y: 262, fromX: 132, title: "보기 옵션", sub: "표시를 바꾸는 창 열기" },
    { y: 300, fromX: 132, title: "학습 모드 탭", sub: "탐색 · 계이름\n퀴즈 · 연습곡" }
  ];
  return (
    <Svg h={340}>
      <Phone x={12} y={8} w={128} h={326}>
        {/* 헤더 */}
        <rect x={20} y={18} width={112} height={24} rx={6} className="mf-fill-soft" />
        <circle cx={30} cy={30} r={5} fill={ART.varnish} />
        <rect x={40} y={28} width={40} height={4} rx={2} className="mf-fill-sub" />
        {[88, 102, 116].map((bx) => (
          <rect key={bx} x={bx} y={24.5} width={12} height={11} rx={3.5} className="mf-fill-surface mf-stk-line" />
        ))}
        {/* 선택한 음 카드 */}
        <rect x={20} y={48} width={112} height={70} rx={8} className="mf-fill-soft" />
        <T x={30} y={72} size={20} weight={800} cls="ink">
          라
        </T>
        <T x={58} y={72} size={13} weight={700} cls="sub">
          A4
        </T>
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1={28} x2={124} y1={84 + i * 6} y2={84 + i * 6} className="mf-stk-sub" strokeWidth={1} />
        ))}
        <ellipse cx={92} cy={96} rx={4.4} ry={3.2} transform="rotate(-20 92 96)" fill="#16A34A" />
        {/* 지판 */}
        <rect x={20} y={122} width={112} height={14} rx={6} className="mf-fill-soft" />
        <rect x={22} y={124} width={54} height={10} rx={4} className="mf-fill-surface mf-stk-line" />
        <rect x={38} y={127.4} width={22} height={3.2} rx={1.6} className="mf-fill-ink" />
        <rect x={93} y={127.4} width={22} height={3.2} rx={1.6} className="mf-fill-sub" />
        <BoardBlock x={26} y={141} w={100} h={108} />
        {/* 보기 옵션 */}
        <rect x={20} y={254} width={112} height={16} rx={8} fill="none" className="mf-stk-strong" strokeDasharray="4 3" strokeWidth={1.4} />
        {/* 탭 */}
        <rect x={20} y={278} width={112} height={44} rx={10} className="mf-fill-soft" />
        <rect x={24} y={282} width={26} height={36} rx={8} className="mf-fill-accent" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx={37 + i * 27.5} cy={297} r={5} className={i === 0 ? "mf-fill-ink" : "mf-fill-sub"} />
            <rect x={31 + i * 27.5} y={307} width={12} height={3.5} rx={1.7} className={i === 0 ? "mf-fill-ink" : "mf-fill-sub"} />
          </g>
        ))}
      </Phone>
      {rows.map((row, index) => (
        <g key={row.title}>
          <Leader from={[row.fromX, row.y]} to={[labelX - 25, row.y]} />
          <Badge x={labelX - 15} y={row.y} n={index + 1} />
          <T x={labelX} y={row.y - 2} size={13.5} weight={800} cls="ink">
            {row.title}
          </T>
          <T x={labelX} y={row.y + 13} size={12.5} weight={600} cls="sub">
            {row.sub}
          </T>
        </g>
      ))}
    </Svg>
  );
}

/* 1-2 첫 세 걸음 */
function FirstSteps() {
  const rows = [
    { title: "눌러 보기", text: "A현의 회색 동그라미\n(개방현)를 눌러요." },
    { title: "소리 듣기", text: "누른 자리의 소리가\n바로 나와요." },
    { title: "카드 읽기", text: "계이름·음이름·오선보가\n위쪽 카드에 나와요." }
  ];
  return (
    <Svg h={322}>
      {rows.map((row, i) => {
        const y0 = 10 + i * 104;
        return (
          <g key={row.title}>
            <rect x={8} y={y0} width={304} height={96} rx={14} className="mf-fill-surface mf-stk-line" />
            <circle cx={30} cy={y0 + 48} r={13} className="mf-fill-accent-solid" />
            <T x={30} y={y0 + 53} size={15} weight={800} anchor="middle" cls="#ffffff" bg="#0a6c94">
              {String(i + 1)}
            </T>
            <T x={174} y={y0 + 34} size={14.5} weight={800} cls="ink" bg="surface">
              {row.title}
            </T>
            <T x={174} y={y0 + 54} size={12.5} weight={600} cls="sub" bg="surface">
              {row.text}
            </T>
            {i === 0 && (
              <g>
                <rect x={54} y={y0 + 8} width={102} height={80} rx={10} fill={ART.wood} />
                {[0, 1, 2, 3].map((s) => (
                  <line key={s} x1={78 + s * 17} y1={y0 + 8} x2={78 + s * 17} y2={y0 + 88} stroke={ART.string} strokeWidth={[3, 2.4, 1.9, 1.4][s]} />
                ))}
                {[0, 1, 2, 3].map((s) => (
                  <Marker key={s} cx={78 + s * 17} cy={y0 + 26} finger={0} r={7.4} label="0" ghost={s !== 2} />
                ))}
                <circle cx={112} cy={y0 + 26} r={14} fill="none" stroke="#fff" strokeOpacity={0.9} strokeWidth={1.6} />
                <circle cx={112} cy={y0 + 26} r={20} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.4} />
                <ellipse cx={116} cy={y0 + 52} rx={9} ry={14} fill={SKIN} stroke="#8a5a34" strokeWidth={1.4} transform={`rotate(-18 116 ${y0 + 52})`} />
              </g>
            )}
            {i === 1 && (
              <g className="mf-c-accent">
                <IconSpeaker cx={96} cy={y0 + 40} s={52} waves={2} />
                <T x={104} y={y0 + 84} size={12.5} weight={800} anchor="middle" cls="accent" bg="surface">
                  A4 · 440Hz
                </T>
              </g>
            )}
            {i === 2 && (
              <g>
                <rect x={54} y={y0 + 8} width={104} height={80} rx={9} className="mf-fill-soft mf-stk-line" />
                <T x={64} y={y0 + 34} size={22} weight={800} cls="ink">
                  라
                </T>
                <T x={92} y={y0 + 33} size={14} weight={700} cls="sub">
                  A4
                </T>
                {[0, 1, 2, 3, 4].map((k) => (
                  <line key={k} x1={62} x2={150} y1={y0 + 46 + k * 7.5} y2={y0 + 46 + k * 7.5} className="mf-stk-sub" strokeWidth={1} />
                ))}
                <ellipse cx={118} cy={y0 + 46 + 2 * 7.5 - 3.7} rx={5.2} ry={3.8} transform={`rotate(-20 118 ${y0 + 46 + 2 * 7.5 - 3.7})`} fill="#2563EB" />
              </g>
            )}
          </g>
        );
      })}
    </Svg>
  );
}

/* 1-3 헤더 버튼 */
function HeaderButtons() {
  return (
    <Ui>
      <header className="topbar">
        <div className="brand">
          <span aria-hidden="true">🎻</span>
          <div>
            <strong>운지 마스터</strong>
            <small>지판을 눌러 바로 들어요</small>
          </div>
        </div>
        <div className="top-actions">
          <Pin n={1} at="b">
            <span className="manual-button">
              <ManualButtonFace />
            </span>
          </Pin>
          <Pin n={2} at="b">
            <span className="icon-button">
              <Volume2 size={20} />
            </span>
          </Pin>
          <Pin n={3} at="b">
            <span className="icon-button">
              <Settings size={20} />
            </span>
          </Pin>
        </div>
      </header>
    </Ui>
  );
}

/* 1-4 학습 모드 4가지 */
function FourModes() {
  const cards = [
    { name: "탐색", text: "눌러서 소리와\n이름 알아보기", icon: IconSparkles },
    { name: "계이름", text: "순서대로 자리를\n따라 누르기", icon: IconNote },
    { name: "퀴즈", text: "10문제로\n실력 확인하기", icon: IconCheck },
    { name: "연습곡", text: "작은별을 박자에\n맞춰 연습하기", icon: IconBook }
  ];
  return (
    <Svg h={236}>
      {cards.map((card, i) => {
        const x = 8 + (i % 2) * 156;
        const y = 8 + Math.floor(i / 2) * 114;
        const Icon = card.icon;
        return (
          <g key={card.name}>
            <rect x={x} y={y} width={148} height={106} rx={14} className="mf-fill-surface mf-stk-line" />
            <circle cx={x + 28} cy={y + 30} r={19} className="mf-fill-accent" />
            <g className="mf-c-ink">
              <Icon cx={x + 28} cy={y + 30} s={22} />
            </g>
            <T x={x + 54} y={y + 36} size={16} weight={800} cls="ink" bg="surface">
              {card.name}
            </T>
            <T x={x + 14} y={y + 68} size={12.5} weight={600} cls="sub" bg="surface">
              {card.text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 1-5 휴대폰과 넓은 화면 */
function WideVsPhone() {
  return (
    <Svg h={242}>
      {/* 휴대폰 */}
      <Phone x={14} y={10} w={92} h={170} r={12}>
        <rect x={20} y={16} width={80} height={12} rx={4} className="mf-fill-soft" />
        <rect x={20} y={32} width={80} height={18} rx={5} className="mf-fill-accent" />
        <T x={60} y={45} size={11} weight={800} anchor="middle" cls="ink" bg="soft">
          학습 안내
        </T>
        <rect x={20} y={53} width={80} height={6} rx={3} className="mf-fill-soft mf-stk-line" />
        <BoardBlock x={26} y={62} w={68} h={79} />
        <rect x={20} y={146} width={80} height={9} rx={4} fill="none" className="mf-stk-strong" strokeDasharray="3 2.5" strokeWidth={1.2} />
        <rect x={20} y={160} width={80} height={14} rx={5} className="mf-fill-soft" />
      </Phone>
      {/* 넓은 화면 */}
      <Phone x={122} y={36} w={190} h={118} r={10}>
        <rect x={128} y={42} width={110} height={14} rx={4} className="mf-fill-soft" />
        <rect x={128} y={60} width={110} height={28} rx={5} className="mf-fill-soft" />
        <BoardBlock x={138} y={92} w={90} h={56} dots={false} />
        <rect x={246} y={42} width={60} height={6} rx={3} className="mf-fill-soft mf-stk-line" />
        <rect x={246} y={51} width={60} height={97} rx={7} className="mf-fill-soft" />
        <rect x={250} y={54} width={52} height={20} rx={4} className="mf-fill-accent" />
        <T x={276} y={68} size={11} weight={800} anchor="middle" cls="ink" bg="soft">
          학습 안내
        </T>
        {[80, 89, 98].map((ly) => (
          <rect key={ly} x={250} y={ly} width={52} height={4} rx={2} className="mf-fill-sub" />
        ))}
        <rect x={246} y={134} width={60} height={14} rx={5} className="mf-fill-surface mf-stk-strong" />
      </Phone>
      <T x={60} y={202} size={13} weight={800} anchor="middle" cls="ink">
        휴대폰·세로 화면
      </T>
      <T x={60} y={218} size={12} weight={600} anchor="middle" cls="sub" wrap={100}>
        안내가 지판 위에 붙어요
      </T>
      <T x={217} y={178} size={13} weight={800} anchor="middle" cls="ink">
        넓은 화면 (가로 태블릿·PC)
      </T>
      <T x={217} y={194} size={12} weight={600} anchor="middle" cls="sub">
        안내가 오른쪽 패널에 있어요
      </T>
    </Svg>
  );
}

/* 1-6 추천 학습 순서 */
function StudyPath() {
  const steps = [
    { name: "탐색", text: "자리마다 소리와 이름을 들어 보기" },
    { name: "계이름", text: "정해진 순서대로 자리 찾아 누르기" },
    { name: "연습곡", text: "작은별을 박자에 맞춰 이어 짚기" },
    { name: "퀴즈", text: "10문제로 기억한 자리 확인하기" }
  ];
  return (
    <Svg h={262}>
      {steps.map((step, i) => {
        const y = 8 + i * 58;
        return (
          <g key={step.name}>
            <rect x={8} y={y} width={304} height={46} rx={12} className="mf-fill-surface mf-stk-line" />
            <circle cx={34} cy={y + 23} r={14} className="mf-fill-accent-solid" />
            <T x={34} y={y + 28} size={14} weight={800} anchor="middle" cls="#ffffff" bg="#0a6c94">
              {String(i + 1)}
            </T>
            <T x={60} y={y + 20} size={14} weight={800} cls="ink" bg="surface">
              {step.name}
            </T>
            <T x={60} y={y + 37} size={12} weight={600} cls="sub" bg="surface">
              {step.text}
            </T>
          </g>
        );
      })}
      {steps.slice(1).map((step, i) => (
        <Arrow key={step.name} x1={34} y1={8 + i * 58 + 47} x2={34} y2={8 + (i + 1) * 58 - 1} tone="accent" head={5} width={2} />
      ))}
      <T x={160} y={250} size={12.5} weight={700} anchor="middle" cls="sub">
        퀴즈에서 헷갈린 자리는 다시 탐색에서 눌러 보세요
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "screen-map",
    kind: "svg",
    title: "화면 구성",
    caption: "휴대폰 화면의 여섯 구역. 위에서부터 헤더, 선택한 음 카드, 보기 방식, 지판, 보기 옵션, 학습 모드 탭이에요.",
    alt: "휴대폰 화면 그림. 맨 위 헤더, 그 아래 선택한 음 카드, 지판과 3D 손을 고르는 보기 방식 버튼, 가운데 검은 지판, 지판 아래 보기 옵션 줄, 맨 아래 학습 모드 탭 네 개가 있고 각각 번호 1~6으로 설명되어 있습니다.",
    render: () => <ScreenMap />
  },
  {
    id: "first-steps",
    kind: "svg",
    title: "첫 세 걸음",
    caption: "개방현 하나만 눌러 봐도 소리 → 계이름 → 오선보까지 한 번에 확인돼요.",
    alt: "세 단계 그림. 1 A현의 회색 개방현 동그라미를 손가락으로 누른다, 2 스피커에서 A4 440헤르츠 소리가 난다, 3 카드에 라, A4와 오선보가 나타난다.",
    render: () => <FirstSteps />
  },
  {
    id: "header-buttons",
    kind: "ui",
    title: "헤더의 버튼 세 개",
    caption: "오른쪽 위의 버튼 세 개. 매뉴얼 버튼은 좁은 화면에서 책 아이콘만 보여요.",
    alt: "앱 맨 위 헤더 그림. 왼쪽에 운지 마스터 이름, 오른쪽에 매뉴얼 버튼, 소리 버튼, 설정 버튼이 순서대로 있습니다.",
    legend: ["매뉴얼: 지금 보고 있는 이 설명서를 열어요.", "소리 켜기/끄기: 스피커 모양이 바뀌어요.", "설정: 소리·진동·다크 모드·빠르기를 바꿔요."],
    render: () => <HeaderButtons />
  },
  {
    id: "four-modes",
    kind: "svg",
    title: "학습 모드 네 가지",
    caption: "화면 아래 탭으로 모드를 바꿔요. 같은 지판에서 목적만 달라집니다.",
    alt: "네 장의 카드. 탐색은 눌러서 소리와 이름 알아보기, 계이름은 순서대로 자리 따라 누르기, 퀴즈는 열 문제로 실력 확인, 연습곡은 작은별을 박자에 맞춰 연습하기.",
    render: () => <FourModes />
  },
  {
    id: "wide-vs-phone",
    kind: "svg",
    title: "휴대폰과 넓은 화면",
    caption: "휴대폰에서는 학습 안내가 지판 위에 붙고, 넓은 화면에서는 지판 옆 패널에 나와요.",
    alt: "왼쪽은 세로 휴대폰 화면으로 학습 안내가 지판 위에 있고, 오른쪽은 가로로 넓은 화면으로 지판 옆 패널에 학습 안내가 있습니다.",
    render: () => <WideVsPhone />
  },
  {
    id: "study-path",
    kind: "svg",
    title: "추천 학습 순서",
    caption: "탐색 → 계이름 → 연습곡 → 퀴즈 순서로 하면 부담 없이 늘어요.",
    alt: "네 단계 순서도. 1 탐색 2 계이름 3 연습곡 4 퀴즈 순서이며, 퀴즈에서 헷갈린 자리는 다시 탐색에서 눌러 보라는 안내가 있습니다.",
    render: () => <StudyPath />
  }
];
