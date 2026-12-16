import { Settings, SlidersHorizontal, XCircle } from "lucide-react";
import { getAllNotes, formatNoteName, formatSolfege, getNote, FINGERS, posRatio } from "../../../lib/music/violinData";
import type { FingerLabel, StringId } from "../../../lib/music/violinData";
import { IconBookText, IconGear, IconSpeaker } from "./icons";
import { ART, Arrow, Badge, DARK_INK, Marker, MiniBoard, Svg, T } from "./kit";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

/* 10-1 시트를 여는 길 */
function OpenOptions() {
  return (
    <Svg h={240}>
      {/* 휴대폰 */}
      <rect x={8} y={8} width={156} height={224} rx={18} className="mf-fill-surface mf-stk-strong" strokeWidth={2} />
      <rect x={16} y={16} width={140} height={32} rx={10} className="mf-fill-soft" />
      <T x={24} y={36} size={11} weight={800} cls="ink" fit={92}>
        운지 마스터
      </T>
      <g className="mf-c-ink">
        <IconBookText cx={106} cy={32} s={14} />
        <IconSpeaker cx={125} cy={32} s={14} />
        <IconGear cx={144} cy={32} s={14} />
      </g>
      <rect x={16} y={54} width={140} height={116} rx={10} fill={ART.wood} />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={52 + i * 24} x2={52 + i * 24} y1={58} y2={166} stroke={ART.string} strokeWidth={1.8} />
      ))}
      <rect x={16} y={176} width={140} height={24} rx={10} className="mf-fill-surface mf-stk-sub" strokeDasharray="4 3" strokeWidth={1.4} />
      <T x={86} y={192} size={11} weight={800} anchor="middle" cls="sub" bg="surface">
        보기 옵션
      </T>
      <rect x={16} y={204} width={140} height={20} rx={8} className="mf-fill-soft" />
      <Badge x={144} y={14} n={1} r={8} />
      <Badge x={22} y={176} n={2} r={8} />
      {/* 설명 */}
      {[
        { n: 1, y: 8, title: "설정 탭", text: "맨 위 오른쪽 톱니바퀴" },
        { n: 2, y: 84, title: "보기 탭", text: "지판 아래 '보기 옵션' 점선 띠" },
        { n: 3, y: 160, title: "도움말 탭", text: "탐색 화면의 '학습 이미지 보기' 버튼" }
      ].map((card) => (
        <g key={card.n}>
          <rect x={176} y={card.y} width={136} height={68} rx={12} className="mf-fill-surface mf-stk-line" />
          <Badge x={192} y={card.y + 18} n={card.n} r={8.5} />
          <T x={206} y={card.y + 23} size={12.5} weight={800} cls="ink" bg="surface" fit={310}>
            {card.title}
          </T>
          <T x={186} y={card.y + 43} size={11} weight={600} cls="sub" bg="surface" wrap={120} fit={310}>
            {card.text}
          </T>
        </g>
      ))}
      <Arrow x1={176} y1={30} x2={152} y2={34} tone="accent" head={6} width={1.8} />
      <Arrow x1={176} y1={112} x2={158} y2={190} tone="accent" head={6} width={1.8} />
    </Svg>
  );
}

/** 시트 머리(탭 + 닫기) */
function SheetHeader({ active }: { active: "view" | "help" | "settings" }) {
  const tabs: Array<["view" | "help" | "settings", string]> = [
    ["view", "보기"],
    ["help", "도움말"],
    ["settings", "설정"]
  ];
  return (
    <div className="sheet-header">
      <div className="sheet-tabs">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" tabIndex={-1} className={active === id ? "active" : ""}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="icon-button" tabIndex={-1}>
        <XCircle size={20} />
      </button>
    </div>
  );
}

function Toggle({ label, description, checked }: { label: string; description: string; checked: boolean }) {
  return (
    <div className="toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <input type="checkbox" defaultChecked={checked} tabIndex={-1} />
    </div>
  );
}

/* 10-2 보기 탭(앱 화면) */
function ViewTabUi() {
  return (
    <Ui>
      <div>
        <SheetHeader active="view" />
        <div className="sheet-body gutter">
          <h2>
            <SlidersHorizontal size={20} />
            보기 옵션
          </h2>
          <Pin n={1} at="l" block>
            <Toggle label="계이름" description="도레미를 마커에 함께 표시" checked />
            <Toggle label="음이름" description="A4, C#5 같은 음높이 표시" checked />
            <Toggle label="손가락 번호" description="색만으로 구분하지 않도록 번호 유지" checked />
          </Pin>
          <Pin n={2} at="l" block>
            <Toggle label="반음 포함" description="L1, L2, H3를 흐리게 추가" checked={false} />
          </Pin>
          <Pin n={3} at="l" block>
            <Toggle label="왼손잡이 보기" description="현 순서를 반대로 확인" checked={false} />
          </Pin>
          <Pin n={4} at="l" block>
            <div className="segmented full">
              <button type="button" className="active" tabIndex={-1}>
                # 기준
              </button>
              <button type="button" tabIndex={-1}>
                ♭ 기준
              </button>
            </div>
          </Pin>
        </div>
      </div>
    </Ui>
  );
}

/* 10-3 마커 글자 조합 */
function LabelCombos() {
  const rows: Array<{ remark: string; on: [boolean, boolean, boolean]; label: string; sub?: string }> = [
    { remark: "처음 상태", on: [true, true, true], label: "2", sub: "도#" },
    { remark: "", on: [true, true, false], label: "2", sub: "도#" },
    { remark: "", on: [true, false, true], label: "2", sub: "C#" },
    { remark: "", on: [false, true, true], label: "도#", sub: "C#" },
    { remark: "", on: [true, false, false], label: "2" },
    { remark: "", on: [false, true, false], label: "도#" },
    { remark: "", on: [false, false, true], label: "C#" },
    { remark: "모두 끔", on: [false, false, false], label: "2" }
  ];
  const cols = [112, 164, 216];
  return (
    <Svg h={358}>
      {["손가락", "계이름", "음이름"].map((name, i) => (
        <T key={name} x={cols[i]} y={18} size={11.5} weight={800} anchor="middle" cls="ink">
          {name}
        </T>
      ))}
      <T x={274} y={18} size={11.5} weight={800} anchor="middle" cls="ink">
        마커 모양
      </T>
      {rows.map((row, r) => {
        const cy = 52 + r * 36;
        return (
          <g key={r}>
            {r % 2 === 0 && <rect x={4} y={cy - 18} width={312} height={36} rx={10} className="mf-fill-surface" fillOpacity={0.7} />}
            {row.remark && (
              <T x={10} y={cy + 4} size={11} weight={700} cls="sub" fit={78}>
                {row.remark}
              </T>
            )}
            {row.on.map((on, i) => (
              <T key={i} x={cols[i]} y={cy + 5} size={14} weight={800} anchor="middle" cls={on ? "success" : "sub"} bg={r % 2 === 0 ? "surface" : "soft"}>
                {on ? "✓" : "–"}
              </T>
            ))}
            <Marker cx={274} cy={cy} finger={2} r={16} label={row.label} sub={row.sub} />
          </g>
        );
      })}
      <T x={160} y={332} size={11.5} weight={700} anchor="middle" cls="sub">
        {"손가락 → 계이름 → 음이름 순서로\n앞의 두 가지만 적혀요."}
      </T>
    </Svg>
  );
}

/** 줄 하나를 눕힌 띠(반음 자리 포함) */
function FullStrip({ str, y, x0, scale, chromatic }: { str: StringId; y: number; x0: number; scale: number; chromatic: boolean }) {
  const px = (semi: number) => x0 + posRatio(semi) * scale;
  const items = FINGERS.filter((f) => chromatic || !f.isChromatic);
  return (
    <g>
      <rect x={x0 - 10} y={y - 11} width={px(7) - x0 + 28} height={22} rx={6} fill={ART.wood} />
      <rect x={x0 - 6} y={y - 13} width={6} height={26} rx={2} fill={ART.nut} />
      <line x1={x0 - 10} y1={y} x2={px(7) + 18} y2={y} stroke={ART.string} strokeWidth={2} strokeLinecap="round" />
      {items.map((f) => {
        const note = getNote(str, f.label as FingerLabel);
        return <Marker key={f.label} cx={px(f.semi)} cy={y} finger={note.finger} r={10.5} label={f.label} chromatic={f.isChromatic} />;
      })}
    </g>
  );
}

/* 10-4 반음 포함 끔/켬 */
function ChromaticOnOff() {
  return (
    <Svg h={206}>
      <T x={8} y={20} size={13} weight={800} cls="ink">
        반음 포함 끔 — 한 줄에 5자리 (모두 20자리)
      </T>
      <FullStrip str="A" y={52} x0={22} scale={250} chromatic={false} />
      <T x={8} y={110} size={13} weight={800} cls="ink">
        반음 포함 켬 — 한 줄에 8자리 (모두 32자리)
      </T>
      <FullStrip str="A" y={142} x0={22} scale={250} chromatic />
      <T x={8} y={188} size={11.5} weight={600} cls="sub" wrap={304} fit={316}>
        L1·L2·H3는 흐린 점선 원으로 더해져요. 켜는 것은 기본 운지를 익힌 다음이 좋아요.
      </T>
    </Svg>
  );
}

/* 10-5 왼손잡이 보기 */
function LeftHanded() {
  const marks = (["G", "D", "A", "E"] as StringId[]).map((s) => ({ s, f: "1" as FingerLabel, label: "1" }));
  return (
    <Svg h={286}>
      <T x={85} y={16} size={12.5} weight={800} anchor="middle" cls="ink">
        기본
      </T>
      <T x={235} y={16} size={12.5} weight={800} anchor="middle" cls="ink">
        왼손잡이 보기
      </T>
      <MiniBoard cx={85} gap={30} h={248} nutY={66} marks={marks} names r={13} />
      <MiniBoard cx={235} gap={30} h={248} nutY={66} marks={marks} names lefty r={13} />
      <T x={85} y={278} size={11.5} weight={700} anchor="middle" cls="sub">
        왼쪽부터 G D A E
      </T>
      <T x={235} y={278} size={11.5} weight={700} anchor="middle" cls="sub">
        왼쪽부터 E A D G
      </T>
    </Svg>
  );
}

/* 10-6 # 기준 / ♭ 기준 */
function AccidentalMode() {
  const diff = getAllNotes({ includeChromatic: false }).filter((n) => formatNoteName(n, "sharp") !== formatNoteName(n, "flat"));
  return (
    <Svg h={38 + diff.length * 36 + 46}>
      {[
        { x: 20, t: "자리" },
        { x: 136, t: "# 기준" },
        { x: 232, t: "♭ 기준" }
      ].map((h) => (
        <T key={h.t} x={h.x} y={20} size={11.5} weight={800} cls="ink">
          {h.t}
        </T>
      ))}
      {diff.map((n, i) => {
        const y = 38 + i * 36;
        return (
          <g key={n.key}>
            <rect x={4} y={y} width={312} height={32} rx={10} className="mf-fill-surface" fillOpacity={i % 2 === 0 ? 0.8 : 0.4} />
            <Marker cx={26} cy={y + 16} finger={n.finger} r={10} label={n.fingerLabel} />
            <T x={44} y={y + 21} size={12} weight={700} cls="ink" bg={i % 2 === 0 ? "surface" : "soft"} fit={130}>
              {`${n.stringName} ${n.fingerLabel}번`}
            </T>
            <T x={136} y={y + 21} size={12} weight={800} cls="ink" bg={i % 2 === 0 ? "surface" : "soft"} fit={226}>
              {`${formatSolfege(n, "sharp")} · ${formatNoteName(n, "sharp").replace(/\d/, "")}`}
            </T>
            <T x={232} y={y + 21} size={12} weight={800} cls="ink" bg={i % 2 === 0 ? "surface" : "soft"} fit={316}>
              {`${formatSolfege(n, "flat")} · ${formatNoteName(n, "flat").replace(/\d/, "")}`}
            </T>
          </g>
        );
      })}
      <T x={8} y={38 + diff.length * 36 + 22} size={11.5} weight={600} cls="sub" wrap={304} fit={316}>
        기본 20자리 중 이름이 바뀌는 곳은 이 네 곳뿐이에요. 소리는 똑같아요.
      </T>
    </Svg>
  );
}

/* 10-7 설정 탭(앱 화면) */
function SettingsTabUi() {
  return (
    <Ui>
      <div>
        <SheetHeader active="settings" />
        <div className="sheet-body gutter">
          <h2>
            <Settings size={20} />
            설정
          </h2>
          <Pin n={1} at="l" block>
            <Toggle label="소리" description="첫 탭에서 오디오를 켜고 음을 재생" checked />
          </Pin>
          <Pin n={2} at="l" block>
            <Toggle label="햅틱" description="누를 때 짧게 진동" checked />
          </Pin>
          <Pin n={3} at="l" block>
            <Toggle label="다크 모드" description="OLED 친화 색상으로 전환" checked={false} />
          </Pin>
          <Pin n={4} at="l" block>
            <label className="range-control">
              <span>연습곡 빠르기 90 BPM</span>
              <input type="range" min="50" max="120" defaultValue={90} tabIndex={-1} />
            </label>
          </Pin>
        </div>
      </div>
    </Ui>
  );
}

/* 10-8 밝은 화면 / 다크 모드 */
function DarkMode() {
  const themes = [
    { x: 8, name: "기본(밝은 화면)", bg: "#f9f9f7", surface: "#ffffff", ink: "#2d2d2d", line: "#e7e2da", board: "#241e18" },
    { x: 168, name: "다크 모드", bg: "#0e0e10", surface: "#1b1b1f", ink: "#f3f3f3", line: "#35343b", board: "#15110d" }
  ];
  return (
    <Svg h={226}>
      {themes.map((t) => (
        <g key={t.name}>
          <rect x={t.x} y={8} width={144} height={178} rx={14} fill={t.bg} stroke={t.line} strokeWidth={1.4} />
          <rect x={t.x + 8} y={16} width={128} height={44} rx={10} fill={t.surface} stroke={t.line} strokeWidth={1} />
          <T x={t.x + 18} y={36} size={11} weight={600} cls={t.ink as `#${string}`} bg={t.surface as `#${string}`}>
            선택한 음
          </T>
          <T x={t.x + 18} y={54} size={15} weight={800} cls={t.ink as `#${string}`} bg={t.surface as `#${string}`}>
            시 B4
          </T>
          <rect x={t.x + 8} y={68} width={128} height={108} rx={10} fill={t.board} />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={t.x + 36 + i * 24} x2={t.x + 36 + i * 24} y1={72} y2={172} stroke="#d9d4c7" strokeOpacity={0.7} strokeWidth={1.6} />
          ))}
          <Marker cx={t.x + 60} cy={100} finger={1} r={13} label="1" />
          <Marker cx={t.x + 84} cy={136} finger={2} r={13} label="2" />
        </g>
      ))}
      <T x={80} y={204} size={12} weight={800} anchor="middle" cls="ink">
        기본(밝은 화면)
      </T>
      <T x={240} y={204} size={12} weight={800} anchor="middle" cls="ink">
        다크 모드
      </T>
      <T x={160} y={222} size={11} weight={600} anchor="middle" cls="sub">
        지판은 어느 쪽이든 어두운 바탕이라 마커가 또렷해요.
      </T>
    </Svg>
  );
}

/* 10-9 시트 닫는 방법 */
function CloseSheet() {
  const tabs = [
    { label: "보기", x: 16, w: 30 },
    { label: "도움말", x: 49, w: 40 },
    { label: "설정", x: 92, w: 30 }
  ];
  return (
    <Svg h={236}>
      <rect x={8} y={8} width={156} height={220} rx={18} className="mf-fill-surface mf-stk-strong" strokeWidth={2} />
      <path d="M 8 26 A 18 18 0 0 1 26 8 L 146 8 A 18 18 0 0 1 164 26 L 164 96 L 8 96 Z" fill="#000000" fillOpacity={0.42} />
      <rect x={8} y={96} width={156} height={132} rx={14} className="mf-fill-surface mf-stk-line" />
      {tabs.map((tab, i) => (
        <g key={tab.label}>
          <rect x={tab.x} y={106} width={tab.w} height={22} rx={8} className={i === 0 ? "mf-fill-accent" : "mf-fill-soft"} />
          <T x={tab.x + tab.w / 2} y={121} size={11} weight={800} anchor="middle" cls="ink" bg={i === 0 ? "accent" : "soft"}>
            {tab.label}
          </T>
        </g>
      ))}
      <g className="mf-c-ink">
        <circle cx={144} cy={117} r={9.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
        <path d="M 140 113 L 148 121 M 148 113 L 140 121" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      </g>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={16} y={140 + i * 26} width={140} height={18} rx={6} className="mf-fill-soft" />
      ))}
      <Badge x={157} y={103} n={1} r={8} />
      <Badge x={32} y={44} n={2} r={8.5} />
      {[
        { n: 1, y: 12, title: "오른쪽 위 닫기(X) 버튼", text: "가장 확실한 방법" },
        { n: 2, y: 86, title: "시트 바깥 어두운 곳 누르기", text: "시트 위쪽 빈 곳이에요" },
        { n: 3, y: 160, title: "키보드의 Esc 키", text: "키보드를 쓸 때" }
      ].map((card) => (
        <g key={card.n}>
          <rect x={176} y={card.y} width={136} height={64} rx={12} className="mf-fill-surface mf-stk-line" />
          <Badge x={192} y={card.y + 17} n={card.n} r={8.5} />
          <T x={206} y={card.y + 21} size={11.5} weight={800} cls="ink" bg="surface" wrap={100} fit={310}>
            {card.title}
          </T>
          <T x={186} y={card.y + 56} size={11} weight={600} cls="sub" bg="surface" fit={310}>
            {card.text}
          </T>
        </g>
      ))}
    </Svg>
  );
}

void DARK_INK;

export const figures: FigureDef[] = [
  {
    id: "open-options",
    kind: "svg",
    title: "보기 옵션·설정을 여는 길",
    caption: "맨 위 톱니바퀴는 설정, 지판 아래 '보기 옵션' 띠는 보기, 탐색 화면의 '학습 이미지 보기'는 도움말을 열어요.",
    alt: "휴대폰 화면 그림. 맨 위 오른쪽 톱니바퀴 아이콘은 설정 탭, 지판 아래 점선 띠 보기 옵션은 보기 탭, 탐색 화면의 학습 이미지 보기 버튼은 도움말 탭을 엽니다.",
    render: () => <OpenOptions />
  },
  {
    id: "view-tab-ui",
    kind: "ui",
    title: "보기 탭",
    caption: "맨 위 탭에서 보기·도움말·설정을 오가요. 보기 탭에서는 마커에 적을 글자와 반음, 손잡이 방향, 이름 표기를 골라요.",
    alt: "보기 옵션 시트. 위쪽에 보기, 도움말, 설정 탭과 닫기 버튼이 있고, 계이름·음이름·손가락 번호 스위치(켬), 반음 포함(끔), 왼손잡이 보기(끔), 샵 기준과 플랫 기준 선택 버튼이 있습니다.",
    legend: ["마커에 적을 글자 — 계이름·음이름·손가락 번호", "반음 포함 — 흐린 반음 자리 L1·L2·H3를 더해요.", "왼손잡이 보기 — 현 순서를 반대로 보여 줘요.", "# 기준 / ♭ 기준 — 반음 이름 표기 방식이에요."],
    render: () => <ViewTabUi />
  },
  {
    id: "label-combos",
    kind: "svg",
    title: "마커 글자 조합표",
    caption: "스위치 조합에 따라 마커에 적히는 글자가 달라져요. 세 가지를 모두 켜도 앞의 두 가지만 보여요.",
    alt: "손가락, 계이름, 음이름 스위치 조합 여덟 가지와 그때의 마커 모양. 셋 다 켜면 2와 도샵, 손가락과 음이름이면 2와 C샵, 계이름과 음이름이면 도샵과 C샵, 하나만 켜면 그 글자 하나, 모두 끄면 손가락 번호가 나옵니다.",
    render: () => <LabelCombos />
  },
  {
    id: "chromatic-onoff",
    kind: "svg",
    title: "반음 포함: 끔과 켬",
    caption: "켜면 한 줄에 흐린 점선 원 L1·L2·H3 세 개가 더해져 모두 32자리가 돼요.",
    alt: "A현 한 줄을 두 번 그린 그림. 위는 반음 포함을 끈 상태로 0, 1, 2, 3, 4번 다섯 자리, 아래는 켠 상태로 0, L1, 1, L2, 2, 3, H3, 4번 여덟 자리입니다.",
    render: () => <ChromaticOnOff />
  },
  {
    id: "left-handed",
    kind: "svg",
    title: "왼손잡이 보기",
    caption: "줄 순서만 좌우로 뒤집혀요. 손가락 자리와 소리는 그대로예요.",
    alt: "지판 그림 두 개. 기본은 왼쪽부터 G D A E, 왼손잡이 보기는 왼쪽부터 E A D G 순서이고 각 줄의 1번 자리가 같은 높이에 표시됩니다.",
    render: () => <LeftHanded />
  },
  {
    id: "accidental-mode",
    kind: "svg",
    title: "# 기준과 ♭ 기준",
    caption: "같은 자리를 샵으로 부를지 플랫으로 부를지 고르는 거예요. 소리는 같고 이름만 달라져요.",
    alt: "이름이 바뀌는 자리 표. D현 2번은 파샵 또는 솔플랫, A현 2번은 도샵 또는 레플랫, E현 1번은 파샵 또는 솔플랫, E현 2번은 솔샵 또는 라플랫입니다.",
    render: () => <AccidentalMode />
  },
  {
    id: "settings-tab-ui",
    kind: "ui",
    title: "설정 탭",
    caption: "소리, 진동(햅틱), 다크 모드, 연습곡 빠르기를 정해요. 바꾸면 바로 적용되고 다음에 열어도 기억돼요.",
    alt: "설정 시트. 설정 탭이 선택되어 있고, 소리(켬), 햅틱(켬), 다크 모드(끔) 스위치와 연습곡 빠르기 90 BPM 슬라이더가 있습니다.",
    legend: ["소리 — 처음 화면을 한 번 누를 때 오디오가 켜져요.", "햅틱 — 진동을 지원하는 기기에서만 보여요(예: 아이폰 Safari에서는 숨겨져요).", "다크 모드 — 어두운 색 화면으로 바꿔요.", "연습곡 빠르기 — 연습곡 화면의 슬라이더와 같은 값이에요."],
    render: () => <SettingsTabUi />
  },
  {
    id: "dark-mode",
    kind: "svg",
    title: "밝은 화면과 다크 모드",
    caption: "다크 모드를 켜면 바탕과 카드가 어두워지고, 글자는 밝아져요.",
    alt: "같은 화면을 두 가지 색으로 그린 그림. 왼쪽은 밝은 바탕에 어두운 글자, 오른쪽은 어두운 바탕에 밝은 글자이고, 두 경우 모두 어두운 지판 위에 1번과 2번 마커가 있습니다.",
    render: () => <DarkMode />
  },
  {
    id: "close-sheet",
    kind: "svg",
    title: "시트를 닫는 세 가지 방법",
    caption: "닫으면 시트를 열기 전에 눌렀던 버튼으로 돌아가요.",
    alt: "옵션 시트 그림. 오른쪽 위 닫기 버튼, 시트 바깥 어두운 영역 누르기, 키보드 Esc 키, 세 가지 닫는 방법을 보여 줍니다.",
    render: () => <CloseSheet />
  }
];
