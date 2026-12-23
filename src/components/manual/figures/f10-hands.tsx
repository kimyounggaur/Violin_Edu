import { planStrokes } from "../../../lib/hands3d/bowing";
import { FINGER_COLORS, STRINGS } from "../../../lib/music/violinData";
import { SONGS } from "../../../lib/music/songs";
import bothShot from "./hands3d/both.webp";
import bowShot from "./hands3d/bow.webp";
import eyeShot from "./hands3d/eye.webp";
import fingersShot from "./hands3d/fingers.webp";
import frogShot from "./hands3d/frog.webp";
import leftShot from "./hands3d/left.webp";
import levelA from "./hands3d/level-A.webp";
import levelD from "./hands3d/level-D.webp";
import levelE from "./hands3d/level-E.webp";
import levelG from "./hands3d/level-G.webp";
import tipShot from "./hands3d/tip.webp";
import { IconBook, IconCheck, IconNote, IconSparkles } from "./icons";
import { Arrow, Badge, DARK_INK, Leader, markerInk, Svg, T } from "./kit";
import type { FigureDef } from "./types";
import { Pin, Ui } from "./ui";

/** 사진 바탕의 색(밝은 무대). 사진 위에 놓는 글자는 다크 모드에서도 이 색을 기준으로 고른다 */
const STAGE = "#efebe3";

/** fingers.webp(480×300)에서 1~4번 손가락 번호의 자리. 그림을 다시 찍으면 도구가 알려 준다 */
const FINGER_TAGS: ReadonlyArray<readonly [number, number]> = [
  [204.6, 41.6],
  [217.9, 88.2],
  [261.4, 107.4],
  [281.1, 161.6]
];

/** 앱의 3D 장면을 찍은 그림(다시 찍기: tools/hands3d/shots.mjs). 바탕이 밝은 사진이라 다크 모드에서도 그대로 보인다 */
function Shot({ id, href, x, y, w, h, r = 12 }: { id: string; href: string; x: number; y: number; w: number; h: number; r?: number }) {
  return (
    <g>
      <clipPath id={`mf-shot-${id}`}>
        <rect x={x} y={y} width={w} height={h} rx={r} />
      </clipPath>
      <image href={href} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#mf-shot-${id})`} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill="none" className="mf-stk-line" />
    </g>
  );
}

/** 손가락 위의 번호: 누르는 손가락은 색을 채우고, 든 손가락은 테두리만 */
function FingerTag({ x, y, finger, down, r = 8.5 }: { x: number; y: number; finger: number; down: boolean; r?: number }) {
  const color = FINGER_COLORS[finger];
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={down ? color : "#ffffff"} stroke={down ? "#ffffff" : color} strokeWidth={1.8} />
      <T x={x} y={y + 4.1} size={11.5} weight={800} anchor="middle" cls={down ? markerInk(finger) : DARK_INK} bg={down ? color : "#ffffff"}>
        {String(finger)}
      </T>
    </g>
  );
}

/** 악보의 활 표시. dir 1 내림활(⊓), -1 올림활(∨) */
function BowSign({ x, y, dir, s = 14 }: { x: number; y: number; dir: 1 | -1; s?: number }) {
  return (
    <g transform={`translate(${x - s / 2} ${y - s / 2}) scale(${s / 14})`} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round">
      {dir === 1 ? <path d="M2.5 12.5V3.4h9v9.1M1.6 2.7h10.8" /> : <path d="M2.6 2 7 12.4 11.4 2" />}
    </g>
  );
}

/** 단추 모양 */
function Chip({ x, y, w, on = false, children }: { x: number; y: number; w: number; on?: boolean; children: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={27} rx={9} className={on ? "mf-fill-accent mf-stk-accent" : "mf-fill-surface mf-stk-line"} strokeWidth={1.3} />
      <T x={x + w / 2} y={y + 18} size={12} weight={on ? 800 : 700} anchor="middle" cls="ink" bg={on ? "accent" : "surface"}>
        {children}
      </T>
    </g>
  );
}

/* 10-1 켜고 끄는 단추(앱 화면) */
function HandsSwitch() {
  const Row = ({ label, off, on, pins }: { label: string; off: string; on: string; pins: boolean }) => (
    <div className="gutter" style={{ display: "grid", gap: 6 }}>
      <p className="eyebrow" style={{ margin: 0 }}>
        {label}
      </p>
      <div className="view-switch">
        {pins ? (
          <Pin n={1} at="tl" block>
            <button type="button" aria-pressed="false" tabIndex={-1} style={{ width: "100%" }}>
              {off}
            </button>
          </Pin>
        ) : (
          <button type="button" aria-pressed="false" tabIndex={-1}>
            {off}
          </button>
        )}
        {pins ? (
          <Pin n={2} at="tr" block>
            <button type="button" aria-pressed="true" tabIndex={-1} style={{ width: "100%" }}>
              {on}
            </button>
          </Pin>
        ) : (
          <button type="button" aria-pressed="true" tabIndex={-1}>
            {on}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <Ui>
      <div style={{ display: "grid", gap: 16, padding: "14px 0" }}>
        <Row label="휴대폰·세로 화면" off="지판" on="3D 손" pins />
        <Row label="넓은 화면" off="지판만" on="3D 손 함께 보기" pins={false} />
      </div>
    </Ui>
  );
}

/* 10-2 무대 읽기 */
function HandsStageMap() {
  const inset = { x: 180, y: 110, w: 126, h: 78.75 };
  const k = inset.w / 480;
  return (
    <Svg h={262}>
      <Shot id="stage" href={bothShot} x={8} y={8} w={304} h={190} />
      <Shot id="stage-inset" href={fingersShot} x={inset.x} y={inset.y} w={inset.w} h={inset.h} r={8} />
      <rect x={inset.x} y={inset.y} width={inset.w} height={inset.h} rx={8} fill="none" stroke="#ffffff" strokeWidth={2.4} />
      {FINGER_TAGS.map(([x, y], i) => (
        <circle key={i} cx={inset.x + x * k} cy={inset.y + y * k} r={4.6} fill={i < 2 ? FINGER_COLORS[i + 1] : "#ffffff"} stroke={i < 2 ? "#ffffff" : FINGER_COLORS[i + 1]} strokeWidth={1.4} />
      ))}
      <rect x={13} y={164} width={163} height={27} rx={8} fill="#ffffff" />
      <T x={20} y={183} size={16} weight={800} cls={DARK_INK} bg="#ffffff">
        도#
      </T>
      <T x={51} y={182} size={11.5} weight={600} cls={DARK_INK} bg="#ffffff" fit={78}>
        C#5
      </T>
      <T x={80} y={182} size={11.5} weight={700} cls={DARK_INK} bg="#ffffff" fit={126}>
        A현 2번
      </T>
      <g style={{ color: DARK_INK }}>
        <BowSign x={130} y={178} dir={1} s={10.5} />
      </g>
      <T x={138} y={182} size={11.5} weight={800} cls={DARK_INK} bg="#ffffff" fit={175}>
        내림활
      </T>

      <Leader from={[245, 38]} to={[272, 66]} color="#4a453b" />
      <Badge x={278} y={72} n={1} />
      <Leader from={[119, 78]} to={[96, 46]} color="#4a453b" />
      <Badge x={92} y={40} n={2} />
      <Badge x={inset.x} y={inset.y} n={3} />
      <Badge x={18} y={160} n={4} />

      <Chip x={8} y={208} w={45} on>
        양손
      </Chip>
      <Chip x={58} y={208} w={45}>
        왼손
      </Chip>
      <Chip x={108} y={208} w={56}>
        오른손
      </Chip>
      <Chip x={169} y={208} w={50}>
        내 눈
      </Chip>
      <Chip x={254} y={208} w={58}>
        천천히
      </Chip>
      <g className="mf-c-sub">
        <path d="M 12 240 v 5 h 203 v -5 M 258 240 v 5 h 50 v -5" fill="none" stroke="currentColor" strokeWidth={1.3} />
      </g>
      <Badge x={113} y={249} n={5} />
      <Badge x={283} y={249} n={6} />
    </Svg>
  );
}

/* 10-3 네 가지 시점 */
function HandsViews() {
  const cards = [
    { id: "both", href: bothShot, title: "양손", text: "두 손과 활을 한눈에" },
    { id: "left", href: leftShot, title: "왼손", text: "짚는 손가락을 크게" },
    { id: "bow", href: bowShot, title: "오른손", text: "활 잡은 손을 크게" },
    { id: "eye", href: eyeShot, title: "내 눈", text: "연주하는 사람의 눈으로" }
  ];
  return (
    <Svg h={306}>
      {cards.map((card, i) => {
        const x = 8 + (i % 2) * 156;
        const y = 8 + Math.floor(i / 2) * 149;
        return (
          <g key={card.id}>
            <Shot id={`view-${card.id}`} href={card.href} x={x} y={y} w={148} h={104} />
            <T x={x + 4} y={y + 121} size={13} weight={800} cls="ink">
              {card.title}
            </T>
            <T x={x + 4} y={y + 137} size={11.5} weight={600} cls="sub" fit={x + 148}>
              {card.text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 10-4 무대 돌려 보기 */
function HandsDrag() {
  const cards = [
    { title: "옆으로 끌기", text: "무대가 돌아가요" },
    { title: "벌려서 키우기", text: "가까이 보여요" },
    { title: "위아래로 쓸기", text: "화면이 넘어가요" }
  ];
  const tip = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={9} fill="#e8b88a" stroke="#8a5a34" strokeWidth={1.5} />;
  return (
    <Svg h={186}>
      {cards.map((card, i) => {
        const x = 8 + i * 103;
        const cx = x + 49;
        return (
          <g key={card.title}>
            <rect x={x} y={8} width={98} height={122} rx={13} className="mf-fill-surface mf-stk-line" />
            <rect x={x + 10} y={18} width={78} height={62} rx={8} className="mf-fill-soft" />
            {i === 0 && (
              <>
                <Arrow x1={cx - 11} y1={49} x2={cx - 33} y2={49} tone="accent" width={2.4} />
                <Arrow x1={cx + 11} y1={49} x2={cx + 33} y2={49} tone="accent" width={2.4} />
                {tip(cx, 49)}
              </>
            )}
            {i === 1 && (
              <>
                <Arrow x1={cx - 4} y1={52} x2={cx - 15} y2={62} tone="accent" head={6} width={2.4} />
                <Arrow x1={cx + 4} y1={46} x2={cx + 15} y2={36} tone="accent" head={6} width={2.4} />
                {tip(cx - 23, 68)}
                {tip(cx + 23, 30)}
              </>
            )}
            {i === 2 && (
              <>
                <Arrow x1={cx} y1={38} x2={cx} y2={21} tone="accent" width={2.4} />
                <Arrow x1={cx} y1={60} x2={cx} y2={77} tone="accent" width={2.4} />
                {tip(cx, 49)}
              </>
            )}
            <T x={cx} y={101} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface" fit={x + 97}>
              {card.title}
            </T>
            <T x={cx} y={119} size={11.5} weight={600} anchor="middle" cls="sub" bg="surface" fit={x + 97}>
              {card.text}
            </T>
          </g>
        );
      })}
      <T x={160} y={154} size={11.5} weight={700} anchor="middle" cls="sub">
        컴퓨터: 마우스로 끌기, Ctrl(⌘)을 누르고 바퀴 굴리기
      </T>
      <T x={160} y={174} size={11.5} weight={700} anchor="middle" cls="sub">
        보고 있는 시점 버튼을 다시 누르면 처음 각도로 돌아와요
      </T>
    </Svg>
  );
}

/* 10-5 손가락 번호와 색 */
function HandsFingers() {
  const k = 304 / 480;
  const rows = ["색을 채운 번호 — 줄을 누르고 있는 손가락", "테두리만 있는 번호 — 들고 있는 손가락", "지판의 색 띠 — 그 색 손가락이 짚는 자리", "주황색으로 빛나는 줄 — 지금 소리 나는 줄"];
  return (
    <Svg h={308}>
      <Shot id="fingers" href={fingersShot} x={8} y={8} w={304} h={190} />
      {[3, 4, 1, 2].map((finger) => (
        <FingerTag key={finger} finger={finger} down={finger <= 2} x={8 + FINGER_TAGS[finger - 1][0] * k} y={8 + FINGER_TAGS[finger - 1][1] * k} />
      ))}
      <T x={18} y={170} size={13} weight={800} cls={DARK_INK} bg={STAGE}>
        A현 2번
      </T>
      <T x={18} y={186} size={11.5} weight={600} cls="#4a453b" bg={STAGE}>
        도# 소리
      </T>
      {rows.map((text, i) => {
        const y = 214 + i * 24;
        return (
          <g key={text}>
            {i === 0 && <FingerTag finger={2} down x={24} y={y} />}
            {i === 1 && <FingerTag finger={4} down={false} x={24} y={y} />}
            {i === 2 && <rect x={14} y={y - 2.5} width={20} height={5} rx={1.5} fill={FINGER_COLORS[4]} />}
            {i === 3 && <rect x={14} y={y - 1.6} width={20} height={3.2} rx={1.6} fill="#f59e0b" />}
            <T x={44} y={y + 4.5} size={12} weight={700} cls="ink" fit={314}>
              {text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 10-6 내림활과 올림활 */
function HandsBowing() {
  const notes = SONGS[0].notes.slice(0, 7);
  const strokes = planStrokes(notes.map((item) => item[3]));
  const cards = [
    { id: "frog", href: frogShot, dir: 1 as const, title: "내림활", text: "손 쪽에서 끝 쪽으로", arrow: [74, 44, 38, 82] },
    { id: "tip", href: tipShot, dir: -1 as const, title: "올림활", text: "끝 쪽에서 손 쪽으로", arrow: [42, 84, 76, 48] }
  ];
  const chip = 304 / 7;
  return (
    <Svg h={254}>
      {cards.map((card, i) => {
        const x = 8 + i * 156;
        const [x1, y1, x2, y2] = card.arrow;
        return (
          <g key={card.id}>
            <Shot id={card.id} href={card.href} x={x} y={8} w={148} h={92.5} />
            <Arrow x1={x + x1} y1={y1} x2={x + x2} y2={y2} color="#b91c1c" head={9} width={3} />
            <g className="mf-c-ink">
              <BowSign x={x + 13} y={117} dir={card.dir} s={17} />
            </g>
            <T x={x + 28} y={122} size={14} weight={800} cls="ink">
              {card.title}
            </T>
            <T x={x + 4} y={140} size={11.5} weight={600} cls="sub" fit={x + 148}>
              {card.text}
            </T>
          </g>
        );
      })}
      <T x={8} y={170} size={12.5} weight={800} cls="ink">
        작은별 첫 줄의 활
      </T>
      {notes.map((item, i) => (
        <g key={i}>
          <rect x={8 + i * chip} y={180} width={chip - 4} height={42} rx={9} className="mf-fill-surface mf-stk-line" />
          <T x={8 + i * chip + (chip - 4) / 2} y={197} size={13} weight={800} anchor="middle" cls="ink" bg="surface">
            {String(item[2])}
          </T>
          <g className="mf-c-ink">
            <BowSign x={8 + i * chip + (chip - 4) / 2} y={211} dir={strokes[i].dir} s={13} />
          </g>
        </g>
      ))}
      <T x={8} y={243} size={11.5} weight={600} cls="sub" fit={316}>
        음마다 번갈아 긋고, 두 박짜리 '별'은 활을 두 배로 써요.
      </T>
    </Svg>
  );
}

/* 10-7 줄마다 다른 팔 높이 */
function HandsLevels() {
  const shots = { G: levelG, D: levelD, A: levelA, E: levelE } as const;
  const text = { G: "팔이 가장 높아요", D: "조금 내려와요", A: "더 내려와요", E: "팔이 가장 낮아요" } as const;
  return (
    <Svg h={272}>
      {STRINGS.map((string, i) => {
        const x = 8 + (i % 2) * 156;
        const y = 8 + Math.floor(i / 2) * 132;
        return (
          <g key={string.id}>
            <Shot id={`level-${string.id}`} href={shots[string.id]} x={x} y={y} w={148} h={92.5} />
            <T x={x + 4} y={y + 110} size={13} weight={800} cls="ink">
              {`${string.id}현`}
            </T>
            <T x={x + 36} y={y + 110} size={11.5} weight={600} cls="sub" fit={x + 148}>
              {text[string.id]}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 10-8 모드마다 두 손이 하는 일 */
function HandsModes() {
  const rows = [
    { icon: IconSparkles, title: "탐색", text: "누른 자리를 한 번 켜요. 누를 때마다 활 방향이 바뀌어요." },
    { icon: IconNote, title: "계이름", text: "'시범 보기'를 누르면 순서를 처음부터 끝까지 켜 보여요." },
    { icon: IconCheck, title: "퀴즈", text: "문제를 푸는 동안에는 쉬고, 틀리면 정답 자리를 짚어 보여요." },
    { icon: IconBook, title: "연습곡", text: "'재생'을 누르면 작은별을 박자대로 끝까지 켜요." }
  ];
  return (
    <Svg h={268}>
      {rows.map((row, i) => {
        const y = 8 + i * 64;
        const Icon = row.icon;
        return (
          <g key={row.title}>
            <rect x={8} y={y} width={304} height={57} rx={13} className="mf-fill-surface mf-stk-line" />
            <circle cx={35} cy={y + 28.5} r={17} className="mf-fill-accent" />
            <g className="mf-c-ink">
              <Icon cx={35} cy={y + 28.5} s={20} />
            </g>
            <T x={62} y={y + 19} size={13} weight={800} cls="ink" bg="surface">
              {row.title}
            </T>
            <T x={62} y={y + 35} size={11.5} weight={600} cls="sub" bg="surface" wrap={244} fit={310}>
              {row.text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 10-9 처음 한 번만 내려받기 */
function HandsDownload() {
  const steps = [
    { title: "처음 켤 때", text: "인터넷으로 받아요\n(약 0.6MB)" },
    { title: "기기에 저장", text: "다음부터는\n바로 열려요" },
    { title: "인터넷 없이", text: "비행기 모드에서도\n볼 수 있어요" }
  ];
  return (
    <Svg h={118}>
      {steps.map((step, i) => {
        const x = 8 + i * 106;
        return (
          <g key={step.title}>
            <rect x={x} y={8} width={92} height={102} rx={13} className="mf-fill-surface mf-stk-line" />
            <circle cx={x + 46} cy={30} r={12} className="mf-fill-accent-solid" />
            <T x={x + 46} y={34.8} size={13.5} weight={800} anchor="middle" cls="#ffffff" bg="#0a6c94">
              {String(i + 1)}
            </T>
            <T x={x + 46} y={60} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface">
              {step.title}
            </T>
            <T x={x + 46} y={78} size={11} weight={600} anchor="middle" cls="sub" bg="surface" fit={x + 92}>
              {step.text}
            </T>
            {i > 0 && <Arrow x1={x - 12} y1={59} x2={x - 1} y2={59} tone="accent" head={6} width={2.2} />}
          </g>
        );
      })}
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "hands-switch",
    kind: "ui",
    title: "3D 손을 켜는 버튼",
    caption: "휴대폰에서는 지판과 3D 손을 바꿔 보고, 넓은 화면에서는 지판 옆에 함께 봐요.",
    alt: "보기 방식 버튼의 실제 화면 두 가지. 휴대폰에서는 지판과 3D 손, 넓은 화면에서는 지판만과 3D 손 함께 보기이며 둘 다 3D 쪽이 골라져 있습니다.",
    legend: ["지판만 봐요.", "3D 손을 봐요. 다시 끄려면 왼쪽 버튼을 눌러요."],
    render: () => <HandsSwitch />
  },
  {
    id: "hands-stage",
    kind: "svg",
    title: "3D 무대 읽기",
    caption: "A현 2번(도#)을 내림활로 켜는 순간이에요.",
    alt: "3D 무대 그림. 왼손이 바이올린 목을 잡고 오른손이 활을 잡고 있으며, 오른쪽 아래에 왼손 확대 창, 왼쪽 아래에 도# A현 2번 내림활이라는 안내, 무대 밑에 양손·왼손·오른손·내 눈·천천히 버튼이 있습니다.",
    legend: [
      "왼손 — 누른 자리를 짚어요.",
      "오른손과 활 — 그 줄로 가서 활을 그어요.",
      "확대 창 — 왼손 손가락을 크게 보여 줘요. 누르면 왼손만 크게 봐요.",
      "지금 음 — 계이름과 음이름, 줄과 손가락, 활 방향이 나와요.",
      "시점 버튼 — 보는 쪽을 바꿔요.",
      "천천히 — 연습곡과 시범을 절반 빠르기로 보여 줘요."
    ],
    render: () => <HandsStageMap />
  },
  {
    id: "hands-views",
    kind: "svg",
    title: "네 가지 시점",
    caption: "'내 눈'은 큰 지판과 방향이 같아요. G현이 왼쪽, 줄받침이 위예요.",
    alt: "같은 순간을 네 시점으로 본 3D 그림. 양손은 두 손과 활 전체, 왼손은 지판을 짚는 손가락, 오른손은 활을 잡은 손, 내 눈은 연주자가 악기를 내려다본 모습입니다.",
    render: () => <HandsViews />
  },
  {
    id: "hands-drag",
    kind: "svg",
    title: "무대 돌려 보기",
    caption: "손가락으로 무대를 돌리고 키울 수 있어요.",
    alt: "손짓 세 가지. 옆으로 끌면 무대가 돌아가고, 두 손가락을 벌리면 가까이 보이고, 위아래로 쓸면 화면이 넘어갑니다. 컴퓨터에서는 마우스로 끌고 컨트롤 키를 누른 채 바퀴를 굴립니다.",
    render: () => <HandsDrag />
  },
  {
    id: "hands-fingers",
    kind: "svg",
    title: "손가락 번호와 색",
    caption: "2번으로 누를 때 1번도 함께 내려놓은 모습이에요.",
    alt: "왼손을 크게 본 3D 그림. 1번과 2번 손가락에는 색을 채운 번호가, 3번과 4번에는 테두리만 있는 번호가 붙어 있고, 지판에 파랑·초록·주황·보라 띠가 있으며 A현이 주황색으로 빛납니다.",
    render: () => <HandsFingers />
  },
  {
    id: "hands-bowing",
    kind: "svg",
    title: "내림활과 올림활",
    caption: "3D 손을 켜면 무대의 안내와 연습곡의 음 칩에 이 표시가 함께 나와요.",
    alt: "내림활은 활을 손 쪽에서 끝 쪽으로, 올림활은 끝 쪽에서 손 쪽으로 긋는 3D 그림. 아래에는 작은별 첫 줄 반짝반짝 작은별의 일곱 음에 내림활과 올림활 표시가 번갈아 적혀 있습니다.",
    render: () => <HandsBowing />
  },
  {
    id: "hands-levels",
    kind: "svg",
    title: "줄마다 다른 팔 높이",
    caption: "활이 한 줄에만 닿도록, 낮은 줄(G현)로 갈수록 오른팔이 올라가요.",
    alt: "G현, D현, A현, E현을 켤 때의 3D 그림 네 장. G현에서 활 잡은 팔이 가장 높고 E현에서 가장 낮습니다.",
    render: () => <HandsLevels />
  },
  {
    id: "hands-modes",
    kind: "svg",
    title: "모드마다 두 손이 하는 일",
    caption: "어느 모드에서나 같은 버튼으로 켜고 꺼요.",
    alt: "네 모드 설명. 탐색은 누른 자리를 한 번 켜고, 계이름은 시범 보기를 누르면 순서를 끝까지 켜고, 퀴즈는 푸는 동안 쉬다가 틀리면 정답 자리를 짚고, 연습곡은 재생을 누르면 작은별을 끝까지 켭니다.",
    render: () => <HandsModes />
  },
  {
    id: "hands-download",
    kind: "svg",
    title: "처음 한 번만 내려받아요",
    caption: "3D 손을 켜지 않으면 내려받지 않아요.",
    alt: "세 단계. 1 처음 켤 때 인터넷으로 약 0.6메가바이트를 받고, 2 기기에 저장해 다음부터 바로 열리고, 3 인터넷이 없어도 볼 수 있습니다.",
    render: () => <HandsDownload />
  }
];
