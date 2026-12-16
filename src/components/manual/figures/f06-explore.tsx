import { HelpCircle, Play } from "lucide-react";
import { MiniStaff } from "../../MiniStaff";
import { getNote } from "../../../lib/music/violinData";
import { posRatio } from "../../../lib/music/violinData";
import { ART, Arrow, Marker, Svg, T } from "./kit";
import { Strip } from "./f03-fingers";
import { IconBook, IconSpeaker } from "./icons";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

const B4 = getNote("A", "1");

/* 6-1 선택한 음 카드(앱 화면) */
function NoteCardAnatomy() {
  return (
    <Ui>
      <section className="selected-note gutter">
        <div className="selected-main">
          <Pin n={1} at="l" block>
            <div>
              <p className="eyebrow">선택한 음</p>
              <strong>시</strong>
              <span>B4</span>
            </div>
          </Pin>
          <Pin n={2} at="tl">
            <button type="button" className="icon-button replay" tabIndex={-1}>
              <Play size={20} fill="currentColor" />
            </button>
          </Pin>
        </div>
        <Pin n={3} at="l" block>
          <p className="note-detail">
            {B4.stringName} · {B4.fingerLabel}번 · {B4.fingerName} 손가락({B4.handName}) · {B4.freq.toFixed(2)}Hz
          </p>
        </Pin>
        <Pin n={4} at="l" block>
          <MiniStaff color={B4.color} noteName={B4.note} />
        </Pin>
      </section>
    </Ui>
  );
}

/* 6-2 탐색 패널(앱 화면) */
function ExplorePanelUi() {
  return (
    <Ui>
      <section className="panel-section gutter">
        <p className="eyebrow">탐색</p>
        <Pin n={1} at="l" block>
          <h1>
            {B4.stringName} {B4.fingerLabel}번
          </h1>
        </Pin>
        <Pin n={2} at="l" block>
          <p style={{ margin: 0 }}>
            시 · B4 · {B4.freq.toFixed(2)}Hz
          </p>
        </Pin>
        <Pin n={3} at="l" block>
          <div className="tip-box">바이올린은 프렛이 없는 악기예요. 표시된 위치는 운지를 돕는 가이드이며, 실제 연주는 귀로 음정을 들으며 미세하게 조정합니다.</div>
        </Pin>
        <Pin n={4} at="l" block>
          <button type="button" className="secondary-button" tabIndex={-1}>
            <HelpCircle size={18} />
            학습 이미지 보기
          </button>
        </Pin>
      </section>
    </Ui>
  );
}

/* 6-3 탐색에서 해 볼 일 */
function ExploreTasks() {
  const x0 = 62;
  const scale = 214;
  const rows = [
    { title: "① 한 줄을 끝까지 올라가 보기", hint: "A현 개방 → 4번, 소리가 점점 높아져요", id: "A" as const, on: ["0", "1", "2", "3", "4"] as const },
    { title: "② 같은 번호를 줄마다 눌러 비교", hint: "G·D·A·E의 1번을 차례로 눌러요", id: "G" as const, on: ["1"] as const },
    { title: "③ 4번과 다음 줄 개방 비교", hint: "D현 4번과 A현 개방은 같은 소리", id: "D" as const, on: ["4"] as const },
    { title: "④ 가까운 두 자리 비교", hint: "A현 2번과 3번 — 반음이라 가까워요", id: "A" as const, on: ["2", "3"] as const }
  ];
  return (
    <Svg h={330}>
      {rows.map((row, i) => {
        const y = 8 + i * 80;
        return (
          <g key={row.title}>
            <rect x={8} y={y} width={304} height={72} rx={14} className="mf-fill-surface mf-stk-line" />
            <T x={18} y={y + 20} size={13} weight={800} cls="ink" bg="surface" fit={306}>
              {row.title}
            </T>
            <T x={18} y={y + 36} size={11.5} weight={600} cls="sub" bg="surface" fit={306}>
              {row.hint}
            </T>
            <Strip str={row.id} y={y + 54} x0={x0} scale={scale} names="none" on={[...row.on]} r={9.5} />
            <T x={14} y={y + 59} size={11.5} weight={800} cls="sub" bg="surface" fit={50}>
              {`${row.id}현`}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 6-4 동그라미는 가이드, 소리는 귀로 */
function GuideVsEar() {
  const x0 = 24;
  const scale = 240;
  const x = x0 + posRatio(2) * scale;
  return (
    <Svg h={204}>
      <rect x={x0 - 10} y={50} width={scale + 56} height={26} rx={7} fill={ART.wood} />
      <rect x={x0 - 6} y={48} width={6} height={30} rx={2} fill={ART.nut} />
      <line x1={x0 - 10} y1={63} x2={x0 + scale + 46} y2={63} stroke={ART.string} strokeWidth={2} strokeLinecap="round" />
      <rect x={x - 22} y={44} width={44} height={38} rx={19} fill="#ffffff" fillOpacity={0.14} stroke="#ffffff" strokeOpacity={0.5} strokeDasharray="3 3" />
      <Marker cx={x} cy={63} finger={1} r={14} label="1" />
      <Arrow x1={x - 24} y1={106} x2={x - 50} y2={106} tone="accent" head={7} width={2.2} />
      <Arrow x1={x + 24} y1={106} x2={x + 50} y2={106} tone="accent" head={7} width={2.2} />
      <T x={x} y={110} size={12.5} weight={800} anchor="middle" cls="accent">
        귀로 맞춰요
      </T>
      <T x={x} y={36} size={12} weight={800} anchor="middle" cls="ink">
        앱의 표시 위치
      </T>
      <IconSpeaker cx={x - 24} cy={150} s={26} waves={2} />
      <T x={x + 2} y={142} size={13} weight={800} cls="ink" fit={316}>
        소리를 듣고
      </T>
      <T x={x + 2} y={160} size={13} weight={800} cls="ink" fit={316}>
        미세하게 조정해요
      </T>
      <T x={8} y={196} size={12} weight={600} cls="sub">
        프렛이 없는 악기라 정확한 자리는 귀가 알려 줘요.
      </T>
    </Svg>
  );
}

/* 6-5 학습 이미지 보기 → 도움말 탭 */
function HelpImagesFlow() {
  const labels = ["부위", "활", "튜닝", "자세", "피치카토", "약음기"];
  return (
    <Svg h={188}>
      <rect x={8} y={14} width={150} height={46} rx={14} className="mf-fill-surface mf-stk-strong" strokeWidth={1.6} />
      <IconBook cx={32} cy={37} s={22} />
      <T x={50} y={42} size={12.5} weight={800} cls="ink" bg="surface" fit={156}>
        학습 이미지 보기
      </T>
      <Arrow x1={162} y1={37} x2={190} y2={37} tone="accent" head={8} width={2.4} />
      <rect x={196} y={8} width={116} height={172} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={206} y={28} size={12} weight={800} cls="ink" bg="surface" fit={310}>
        도움말 탭
      </T>
      {labels.map((label, i) => {
        const cx = 204 + (i % 2) * 54;
        const cy = 38 + Math.floor(i / 2) * 46;
        return (
          <g key={label}>
            <rect x={cx} y={cy} width={50} height={34} rx={8} className="mf-fill-soft mf-stk-line" />
            <T x={cx + 25} y={cy + 21} size={11} weight={700} anchor="middle" cls="sub" bg="soft" fit={cx + 49}>
              {label}
            </T>
          </g>
        );
      })}
      <T x={8} y={92} size={12} weight={700} cls="sub" fit={186}>
        {"탐색 패널의 버튼을\n누르면 보기 옵션의\n도움말 탭이 열려요."}
      </T>
      <T x={8} y={150} size={12} weight={700} cls="sub" fit={186}>
        {"사진 설명 여섯 장을\n볼 수 있어요."}
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "note-card-anatomy",
    kind: "ui",
    title: "선택한 음 카드 읽기",
    caption: "지판을 누르면 위쪽 카드가 바뀌어요. 오른쪽의 삼각형 버튼으로 같은 소리를 다시 들을 수 있어요.",
    alt: "선택한 음 카드의 실제 화면. 큰 글자 시와 B4, 다시 듣기 버튼, A현 1번 손가락 정보와 주파수, 오선보가 있습니다.",
    legend: ["큰 글자는 계이름, 작은 글자는 음이름(알파벳)과 높이 숫자예요.", "다시 듣기: 같은 소리를 한 번 더 들려줘요.", "줄 · 손가락 번호와 이름 · 소리 높이(Hz)가 한 줄로 나와요.", "오선보: 이 음이 악보 어디에 있는지 보여 줘요."],
    render: () => <NoteCardAnatomy />
  },
  {
    id: "explore-panel",
    kind: "ui",
    title: "탐색 패널",
    caption: "현재 선택한 자리의 이름과 소리 높이를 크게 보여 주고, 프렛이 없는 악기라는 안내와 도움말 버튼이 있어요.",
    alt: "탐색 패널의 실제 화면. 제목 A현 1번, 시 B4 493.88Hz, 프렛이 없는 악기라는 안내 상자와 학습 이미지 보기 버튼이 있습니다.",
    legend: ["선택한 줄과 손가락 번호", "계이름 · 음이름 · 소리 높이", "프렛이 없는 악기라는 안내", "학습 이미지 보기 버튼 — 도움말 사진을 열어요."],
    render: () => <ExplorePanelUi />
  },
  {
    id: "explore-tasks",
    kind: "svg",
    title: "탐색에서 해 볼 일 네 가지",
    caption: "그냥 누르기만 해도 좋지만, 이렇게 목표를 정하면 귀가 빨리 익어요.",
    alt: "탐색 연습 네 가지. A현을 개방부터 4번까지 올라가기, 네 줄의 1번을 비교하기, D현 4번과 A현 개방 비교하기, A현 2번과 3번의 가까운 간격 비교하기.",
    render: () => <ExploreTasks />
  },
  {
    id: "guide-vs-ear",
    kind: "svg",
    title: "동그라미는 가이드, 소리는 귀로",
    caption: "바이올린에는 프렛이 없어요. 앱의 동그라미는 대략의 자리이고, 실제로는 소리를 들으며 조금씩 맞춰요.",
    alt: "줄 위의 1번 동그라미 주변에 점선 영역이 있고 좌우 화살표로 귀로 맞춘다고 적혀 있습니다.",
    render: () => <GuideVsEar />
  },
  {
    id: "help-images-flow",
    kind: "svg",
    title: "학습 이미지 보는 길",
    caption: "탐색 패널의 '학습 이미지 보기'를 누르면 보기 옵션의 도움말 탭이 열리고, 바이올린 사진 설명을 볼 수 있어요.",
    alt: "탐색 패널의 학습 이미지 보기 버튼에서 오른쪽 화살표로 보기 옵션의 도움말 화면으로 이어지며, 사진 카드 여섯 개가 있습니다.",
    render: () => <HelpImagesFlow />
  }
];
