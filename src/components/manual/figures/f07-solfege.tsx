import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { CSSProperties } from "react";
import { SOLFEGE_SEQUENCES, noteFromSongItem } from "../../../lib/music/songs";
import { FINGER_COLORS, posRatio } from "../../../lib/music/violinData";
import { ART, Arrow, Marker, Svg, T } from "./kit";
import { Strip } from "./f03-fingers";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

/* 7-1 계이름 모드 화면(앱 화면) */
function SolfegeScreen() {
  const seq = SOLFEGE_SEQUENCES[0];
  return (
    <Ui>
      <section className="panel-section gutter">
        <p className="eyebrow">계이름 모드</p>
        <Pin n={1} at="l" block>
          <h2>{seq.title}</h2>
        </Pin>
        <Pin n={2} at="l" block>
          <div className="segmented">
            {SOLFEGE_SEQUENCES.map((item, index) => (
              <button key={item.title} type="button" tabIndex={-1} className={index === 0 ? "active" : ""}>
                {item.title}
              </button>
            ))}
          </div>
        </Pin>
        <Pin n={3} at="l" block>
          <p style={{ margin: 0 }}>{seq.helper}</p>
        </Pin>
        <Pin n={4} at="l" block>
          <div className="note-row">
            {seq.notes.map((item, index) => {
              const note = noteFromSongItem(item);
              return (
                <span key={`${note.key}-${index}`} className={index === 0 ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
                  {item[2]}
                </span>
              );
            })}
          </div>
        </Pin>
        <Pin n={5} at="l">
          <button type="button" className="secondary-button" tabIndex={-1}>
            <RotateCcw size={18} />
            처음부터
          </button>
        </Pin>
      </section>
    </Ui>
  );
}

/* 7-2 지금 누를 음과 안내(앱 화면) */
function TargetCardUi() {
  return (
    <Ui>
      <div className="task gutter">
        <Pin n={1} at="l" block>
          <div className="target-card">
            <span>지금 누를 음</span>
            <strong>도# · C#5</strong>
            <small>A현 2번</small>
          </div>
        </Pin>
        <Pin n={2} at="l" block>
          <div className="feedback good">
            <CheckCircle2 size={18} />
            정확해요! 다음은 A현 2번(도#)이에요.
          </div>
        </Pin>
      </div>
    </Ui>
  );
}

/* 7-3 안내 세 가지(앱 화면) */
function FeedbackStates() {
  return (
    <Ui>
      <div className="task gutter">
        <Pin n={1} at="l" block>
          <div className="feedback good">
            <CheckCircle2 size={18} />
            정확해요! 다음은 A현 1번(시)이에요.
          </div>
        </Pin>
        <Pin n={2} at="l" block>
          <div className="feedback try">
            <XCircle size={18} />
            좋은 시도예요. 지금 누를 자리는 A현 1번(시)이에요.
          </div>
        </Pin>
        <Pin n={3} at="l" block>
          <div className="feedback good">
            <CheckCircle2 size={18} />
            완성! 5음을 모두 짚었어요.
          </div>
          <div className="solfege-complete button-row">
            <button type="button" className="primary-button" tabIndex={-1}>
              <RotateCcw size={18} />
              다시 하기
            </button>
            <button type="button" className="secondary-button" tabIndex={-1}>
              다음 순서
            </button>
          </div>
        </Pin>
      </div>
    </Ui>
  );
}

/* 7-4 두 가지 순서의 길 */
function SequencePaths() {
  const x0 = 58;
  const scale = 206;
  const px = (semi: number) => x0 + posRatio(semi) * scale;
  const semis = [0, 2, 4, 5];
  const rows = [
    { title: "라 시 도# 레 미", str: "A" as const, next: { id: "E", solfege: "미" }, y: 56 },
    { title: "레 미 파# 솔 라", str: "D" as const, next: { id: "A", solfege: "라" }, y: 168 }
  ];
  return (
    <Svg h={232}>
      {rows.map((row) => (
        <g key={row.title}>
          <T x={8} y={row.y - 36} size={13} weight={800} cls="ink">
            {row.title}
          </T>
          <T x={8} y={row.y + 4} size={12} weight={800} cls="sub" fit={50}>
            {`${row.str}현`}
          </T>
          <Strip str={row.str} y={row.y} x0={x0} scale={scale} names="solfege" on={["0", "1", "2", "3"]} hideOff r={12} />
          {semis.slice(1).map((semi, i) => (
            <Arrow key={semi} x1={px(semis[i]) + 13} y1={row.y} x2={px(semi) - 13} y2={row.y} tone="white" head={6} width={2} />
          ))}
          <rect x={274} y={row.y - 15} width={38} height={30} rx={8} fill={ART.wood} />
          <line x1={274} y1={row.y} x2={312} y2={row.y} stroke={ART.string} strokeWidth={2} />
          <Marker cx={293} cy={row.y} finger={0} r={12} label="0" />
          <T x={293} y={row.y - 22} size={11.5} weight={800} anchor="middle" cls="ink">
            {`${row.next.id}현`}
          </T>
          <T x={293} y={row.y + 30} size={11.5} weight={700} anchor="middle" cls="ink">
            {row.next.solfege}
          </T>
          <Arrow x1={px(5) + 15} y1={row.y} x2={274 - 4} y2={row.y} tone="accent" head={7} width={2.4} />
        </g>
      ))}
      <T x={160} y={224} size={11.5} weight={600} anchor="middle" cls="sub">
        마지막 음은 옆 줄의 개방현이에요(오른쪽 상자).
      </T>
    </Svg>
  );
}

/* 7-5 한 음씩 이어 가는 흐름 */
function SolfegeFlow() {
  return (
    <Svg h={312}>
      <rect x={8} y={8} width={304} height={44} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={160} y={35} size={13} weight={800} anchor="middle" cls="ink" bg="surface">
        ① 지금 누를 음을 확인해요
      </T>
      <Arrow x1={160} y1={54} x2={160} y2={76} tone="sub" head={7} width={2} />
      <rect x={8} y={80} width={304} height={44} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={160} y={107} size={13} weight={800} anchor="middle" cls="ink" bg="surface">
        ② 지판에서 그 자리를 눌러요
      </T>
      <Arrow x1={110} y1={126} x2={86} y2={150} tone="success" head={7} width={2} />
      <Arrow x1={210} y1={126} x2={234} y2={150} tone="danger" head={7} width={2} />
      <rect x={8} y={154} width={146} height={64} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={81} y={178} size={12.5} weight={800} anchor="middle" cls="success" bg="surface">
        맞았어요
      </T>
      <T x={81} y={196} size={11.5} weight={600} anchor="middle" cls="sub" bg="surface">
        다음 음을 알려 줘요
      </T>
      <rect x={166} y={154} width={146} height={64} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={239} y={178} size={12.5} weight={800} anchor="middle" cls="danger" bg="surface">
        틀렸어요
      </T>
      <T x={239} y={196} size={11.5} weight={600} anchor="middle" cls="sub" bg="surface">
        같은 음을 다시 눌러요
      </T>
      <Arrow x1={81} y1={220} x2={81} y2={246} tone="sub" head={7} width={2} />
      <rect x={8} y={250} width={304} height={52} rx={14} className="mf-fill-accent mf-stk-line" />
      <T x={160} y={273} size={13} weight={800} anchor="middle" cls="ink" bg="accent">
        마지막 음까지 맞히면 완성!
      </T>
      <T x={160} y={291} size={11.5} weight={600} anchor="middle" cls="sub" bg="accent">
        다시 하기 · 다음 순서
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "solfege-screen",
    kind: "ui",
    title: "계이름 모드 화면",
    caption: "순서를 고르면 음 칩이 나란히 나와요. 지금 누를 칩은 색이 채워져 있어요.",
    alt: "계이름 모드의 실제 화면. 제목 라 시 도# 레 미, 순서 선택 버튼 두 개, 안내 문장, 라 시 도# 레 미 다섯 개 칩(첫 번째가 강조), 처음부터 버튼이 있습니다.",
    legend: ["지금 연습하는 순서의 이름", "순서 고르기: 두 가지 중에서 바꿀 수 있어요.", "한 줄 안내(어느 줄에서 시작해 어디로 이어지는지)", "음 칩: 손가락 색으로 칠해지고, 지금 누를 칩이 진하게 강조돼요.", "처음부터 다시 시작해요."],
    render: () => <SolfegeScreen />
  },
  {
    id: "target-card-ui",
    kind: "ui",
    title: "지금 누를 음 카드",
    caption: "휴대폰에서는 이 카드가 지판 위에 붙어 있고, 넓은 화면에서는 패널 안에 나와요.",
    alt: "지금 누를 음 카드: 시 B4, A현 1번. 아래에는 정확해요! 다음은 A현 2번(도#)이에요 라는 초록색 안내가 있습니다.",
    legend: ["지금 눌러야 할 음의 계이름·음이름, 그리고 줄과 손가락 번호", "방금 누른 결과와 다음에 누를 자리"],
    render: () => <TargetCardUi />
  },
  {
    id: "feedback-states",
    kind: "ui",
    title: "결과 안내 세 가지",
    caption: "맞으면 초록, 틀리면 붉은 안내가 나와요. 틀려도 점수는 없고, 다시 누르면 돼요.",
    alt: "정확해요 다음은 A현 1번(시)이에요(초록), 좋은 시도예요 지금 누를 자리는 A현 1번(시)이에요(빨강), 완성 5음을 모두 짚었어요와 다시 하기 · 다음 순서 버튼이 보입니다.",
    legend: ["맞았을 때 — 다음에 누를 자리를 알려 줘요.", "틀렸을 때 — 지금 누를 자리를 다시 알려 줘요.", "마지막 음까지 맞혔을 때 — 다시 하기 또는 다음 순서로 이어져요."],
    render: () => <FeedbackStates />
  },
  {
    id: "sequence-paths",
    kind: "svg",
    title: "두 가지 순서의 길",
    caption: "라 시 도# 레 미는 A현에서 올라가 E현 개방으로, 레 미 파# 솔 라는 D현에서 올라가 A현 개방으로 이어져요.",
    alt: "첫 번째 순서는 A현의 개방, 1, 2, 3번 다음 E현 개방. 두 번째 순서는 D현의 개방, 1, 2, 3번 다음 A현 개방입니다.",
    render: () => <SequencePaths />
  },
  {
    id: "solfege-flow",
    kind: "svg",
    title: "한 음씩 이어 가는 흐름",
    caption: "누를 음을 확인하고, 누르고, 맞으면 다음으로. 틀리면 같은 음을 다시 누르면 돼요.",
    alt: "지금 누를 음 확인, 지판 누르기, 맞으면 다음 음 안내, 틀리면 같은 음 다시, 마지막 음까지 맞히면 완성으로 이어지는 흐름도입니다.",
    render: () => <SolfegeFlow />
  }
];

void FINGER_COLORS;
void Marker;
