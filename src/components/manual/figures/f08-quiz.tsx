import { CheckCircle2, Gauge, HelpCircle, Volume2, XCircle } from "lucide-react";
import { Marker, Svg, T, ART } from "./kit";
import { IconHand, IconSpeaker } from "./icons";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

/* 8-1 열 문제의 흐름 */
function QuizFlow() {
  return (
    <Svg h={250}>
      {Array.from({ length: 10 }, (_, i) => {
        const x = 21 + i * 30.4;
        const done = i < 4;
        const now = i === 4;
        return (
          <g key={i}>
            <circle cx={x} cy={24} r={12.5} className={done ? "mf-fill-accent-solid" : "mf-fill-surface mf-stk-line"} stroke={now ? "currentColor" : undefined} strokeWidth={now ? 2.4 : undefined} style={now ? { color: "var(--mf-accent)" } : undefined} />
            <T x={x} y={28.5} size={11.5} weight={800} anchor="middle" cls={done ? "#ffffff" : now ? "accent" : "sub"} bg={done ? "#0a6c94" : "surface"}>
              {String(i + 1)}
            </T>
          </g>
        );
      })}
      <T x={160} y={58} size={12} weight={700} anchor="middle" cls="sub">
        문제는 모두 10개예요
      </T>
      {[
        { n: "①", title: "문제가 나와요", text: "질문을 읽고 자리나 이름을 골라요" },
        { n: "②", title: "답을 눌러요", text: "지판을 누르거나 보기 중에서 골라요" },
        { n: "③", title: "결과가 잠깐 보여요", text: "맞으면 약 1초, 틀리면 약 2초 뒤 다음 문제" }
      ].map((step, i) => {
        const y = 76 + i * 50;
        return (
          <g key={step.title}>
            <rect x={8} y={y} width={304} height={42} rx={13} className="mf-fill-surface mf-stk-line" />
            <T x={20} y={y + 18} size={13} weight={800} cls="ink" bg="surface" fit={310}>
              {`${step.n} ${step.title}`}
            </T>
            <T x={20} y={y + 34} size={11.5} weight={600} cls="sub" bg="surface" fit={310}>
              {step.text}
            </T>
          </g>
        );
      })}
      <rect x={8} y={226} width={304} height={20} rx={10} className="mf-fill-accent mf-stk-line" />
      <T x={160} y={240.5} size={12} weight={800} anchor="middle" cls="ink" bg="accent">
        열 문제가 끝나면 점수가 나와요 (예: 7/10 정답)
      </T>
    </Svg>
  );
}

/* 8-2 문제 종류 네 가지 */
function QuestionKinds() {
  const cards = [
    { title: "계이름으로 자리 찾기", text: "A현에서 계이름 '시' 자리를 찾아 눌러 보세요.", icon: "hand" },
    { title: "음이름으로 자리 찾기", text: "B4 자리를 찾아 눌러 보세요.", icon: "abc" },
    { title: "자리의 이름 고르기", text: "깜빡이는 자리의 계이름과 음이름을 골라 보세요.", icon: "grid" },
    { title: "소리 듣고 자리 찾기", text: "소리를 듣고 같은 음이 나는 자리를 눌러 보세요.", icon: "speaker" }
  ] as const;
  return (
    <Svg h={296}>
      {cards.map((card, i) => {
        const y = 8 + i * 72;
        return (
          <g key={card.title}>
            <rect x={8} y={y} width={304} height={64} rx={14} className="mf-fill-surface mf-stk-line" />
            <rect x={18} y={y + 10} width={44} height={44} rx={12} className="mf-fill-accent" />
            {card.icon === "hand" && <IconHand cx={40} cy={y + 32} s={26} />}
            {card.icon === "speaker" && <IconSpeaker cx={38} cy={y + 32} s={26} waves={2} />}
            {card.icon === "abc" && (
              <T x={40} y={y + 38} size={16} weight={800} anchor="middle" cls="accent" bg="accent">
                B4
              </T>
            )}
            {card.icon === "grid" &&
              [0, 1, 2, 3].map((k) => (
                <rect key={k} x={29 + (k % 2) * 13} y={y + 21 + Math.floor(k / 2) * 13} width={11} height={11} rx={3} className={k === 1 ? "mf-fill-accent-solid" : "mf-fill-sub"} />
              ))}
            <T x={72} y={y + 24} size={13} weight={800} cls="ink" bg="surface" fit={312}>
              {card.title}
            </T>
            <T x={72} y={y + 40} size={11.5} weight={600} cls="sub" bg="surface" wrap={232} fit={312}>
              {card.text}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 8-3 난이도 = 쓰는 손가락 범위 */
function DifficultyRanges() {
  const rows = [
    { label: "개방+1번", on: 2, count: "8자리" },
    { label: "1~3번", on: 4, count: "16자리" },
    { label: "4현 전체", on: 5, count: "20자리" }
  ];
  return (
    <Svg h={268}>
      {rows.map((row, r) => {
        const y = 8 + r * 56;
        return (
          <g key={row.label}>
            <rect x={8} y={y} width={304} height={48} rx={14} className="mf-fill-surface mf-stk-line" />
            <T x={18} y={y + 29} size={13} weight={800} cls="ink" bg="surface" fit={86}>
              {row.label}
            </T>
            <rect x={88} y={y + 8} width={172} height={32} rx={9} fill={ART.wood} />
            {[0, 1, 2, 3, 4].map((f) => (
              <Marker key={f} cx={106 + f * 35} cy={y + 24} finger={f} r={11.5} label={String(f)} ghost={f >= row.on} />
            ))}
            <T x={302} y={y + 29} size={12.5} weight={800} anchor="end" cls="ink" bg="surface" fit={306}>
              {row.count}
            </T>
          </g>
        );
      })}
      <T x={8} y={192} size={12} weight={600} cls="sub" wrap={304} fit={316}>
        밝은 동그라미가 문제에 나오는 손가락이에요. 네 줄 모두에서 출제돼요.
      </T>
      <T x={8} y={232} size={12} weight={700} cls="ink" wrap={304} fit={316}>
        4현 전체에서 보기 옵션의 '반음 포함'을 켜면 12자리가 더해져 32자리가 돼요.
      </T>
    </Svg>
  );
}

/* 8-4 문제 화면(앱 화면) */
function QuizScreen() {
  return (
    <Ui>
      <div className="task gutter">
        <Pin n={1} at="l" block>
          <p className="eyebrow task-meta">
            퀴즈 3/10
            <span className="score-line">
              <Gauge size={14} />
              정답 2개
            </span>
          </p>
        </Pin>
        <Pin n={2} at="l" block>
          <h2>깜빡이는 자리의 계이름과 음이름을 골라 보세요.</h2>
        </Pin>
        <Pin n={3} at="l" block>
          <div className="button-row compact">
            <button type="button" className="secondary-button" tabIndex={-1}>
              <Volume2 size={18} />
              소리 듣기
            </button>
            <button type="button" className="secondary-button" tabIndex={-1}>
              <HelpCircle size={18} />
              힌트
            </button>
          </div>
        </Pin>
        <Pin n={4} at="l" block>
          <div className="choice-grid">
            {["도# · C#5", "시 · B4", "레 · D5", "라 · A4"].map((choice) => (
              <button key={choice} type="button" tabIndex={-1} style={{ minHeight: 44 }}>
                {choice}
              </button>
            ))}
          </div>
        </Pin>
      </div>
    </Ui>
  );
}

/* 8-5 힌트를 본 뒤(앱 화면) */
function QuizHintUi() {
  return (
    <Ui>
      <div className="task gutter">
        <h2>A현에서 계이름 '시' 자리를 찾아 눌러 보세요.</h2>
        <Pin n={1} at="l" block>
          <div className="button-row compact">
            <button type="button" className="secondary-button" disabled tabIndex={-1}>
              <HelpCircle size={18} />
              힌트
            </button>
          </div>
        </Pin>
        <Pin n={2} at="l" block>
          <p className="subtle">힌트: 지판에 정답 자리를 표시했어요. 맞혀도 점수에는 들어가지 않아요.</p>
        </Pin>
      </div>
    </Ui>
  );
}

/* 8-6 정답과 오답 안내(앱 화면) */
function QuizFeedbackUi() {
  return (
    <Ui>
      <div className="task gutter">
        <Pin n={1} at="l" block>
          <div className="feedback good">
            <CheckCircle2 size={18} />
            정확해요! 같은 음은 A현 개방현에서도 나요.
          </div>
        </Pin>
        <Pin n={2} at="l" block>
          <div className="feedback try">
            <XCircle size={18} />
            정답: D현 4번 (라 · A4). 지판에 표시했어요.
          </div>
        </Pin>
      </div>
    </Ui>
  );
}

/* 8-7 결과 화면(앱 화면) */
function QuizResultUi() {
  return (
    <Ui>
      <div className="task gutter">
        <Pin n={1} at="l" block>
          <p className="eyebrow">퀴즈 결과</p>
          <h2>7/10 정답</h2>
        </Pin>
        <Pin n={2} at="l" block>
          <p className="subtle">힌트를 본 문제 1개는 점수에서 뺐어요.</p>
        </Pin>
        <Pin n={3} at="l">
          <button type="button" className="primary-button" tabIndex={-1} style={{ marginTop: 4 }}>
            다시 풀기
          </button>
        </Pin>
      </div>
    </Ui>
  );
}

export const figures: FigureDef[] = [
  {
    id: "quiz-flow",
    kind: "svg",
    title: "열 문제가 이어지는 모습",
    caption: "문제는 모두 열 개예요. 답을 고르면 결과가 잠깐 보이고 곧 다음 문제로 넘어가요.",
    alt: "1번부터 10번까지 문제 번호가 나란히 있고 4번까지 완료, 5번이 지금 문제입니다. 문제가 나오고, 답을 누르고, 결과가 잠깐 보인 뒤 다음 문제로 넘어가며, 끝나면 점수가 나온다는 세 단계 설명입니다.",
    render: () => <QuizFlow />
  },
  {
    id: "question-kinds",
    kind: "svg",
    title: "문제 종류 네 가지",
    caption: "계이름·음이름으로 자리를 찾거나, 깜빡이는 자리의 이름을 고르거나, 소리를 듣고 자리를 찾아요. 종류는 무작위로 섞여 나와요.",
    alt: "문제 종류 네 가지 카드. 계이름으로 자리 찾기, 음이름으로 자리 찾기, 깜빡이는 자리의 이름 고르기, 소리 듣고 자리 찾기.",
    render: () => <QuestionKinds />
  },
  {
    id: "difficulty-ranges",
    kind: "svg",
    title: "난이도 = 쓰는 손가락 범위",
    caption: "개방+1번은 8자리, 1~3번은 16자리, 4현 전체는 20자리에서 문제가 나와요. 반음 자리는 4현 전체에서 반음 포함을 켰을 때만 더해져요.",
    alt: "난이도 세 가지 표. 개방과 1번 손가락만 쓰는 8자리, 개방부터 3번까지 16자리, 개방부터 4번까지 20자리. 4현 전체에서 반음 포함을 켜면 32자리입니다.",
    render: () => <DifficultyRanges />
  },
  {
    id: "quiz-screen",
    kind: "ui",
    title: "퀴즈 문제 화면",
    caption: "문제 번호와 맞힌 개수, 질문, 소리 듣기·힌트 버튼, 네 가지 보기가 한 화면에 있어요(보기는 '이름 고르기' 문제일 때만 나와요).",
    alt: "퀴즈 화면의 실제 모습. 퀴즈 3/10과 정답 2개, 질문, 소리 듣기와 힌트 버튼, 도샵 C#5·시 B4·레 D5·라 A4 네 개의 보기가 있습니다.",
    legend: ["지금 몇 번째 문제인지, 지금까지 맞힌 개수", "질문", "소리 듣기(소리 문제·이름 고르기 문제에서 나와요)와 힌트", "네 가지 보기 중 하나를 눌러요."],
    render: () => <QuizScreen />
  },
  {
    id: "quiz-hint-ui",
    kind: "ui",
    title: "힌트를 누른 뒤",
    caption: "힌트를 보면 지판에 정답 자리가 표시돼요. 대신 그 문제는 맞혀도 점수에 들어가지 않아요.",
    alt: "질문 아래 힌트 버튼이 눌려 있고, 지판에 정답 자리를 표시했으며 맞혀도 점수에는 들어가지 않는다는 안내가 보입니다.",
    legend: ["한 문제에 힌트는 한 번만 쓸 수 있어요.", "힌트를 본 문제는 점수에서 빠져요."],
    render: () => <QuizHintUi />
  },
  {
    id: "quiz-feedback",
    kind: "ui",
    title: "정답과 오답 안내",
    caption: "맞으면 같은 소리가 나는 다른 자리까지 알려 주고, 틀리면 정답 자리를 지판에 표시해 줘요.",
    alt: "맞았을 때 정확해요 같은 음은 A현 개방현에서도 나요(초록), 틀렸을 때 정답 D현 4번 라 A4 지판에 표시했어요(빨강).",
    legend: ["맞았을 때 — 같은 음이 나는 다른 자리도 알려 줘요.", "틀렸을 때 — 정답 자리와 이름을 알려 주고 지판에도 표시해요."],
    render: () => <QuizFeedbackUi />
  },
  {
    id: "quiz-result",
    kind: "ui",
    title: "결과 화면",
    caption: "열 문제를 끝내면 맞힌 개수가 나와요. 힌트를 본 문제는 점수에서 빠지고, 다시 풀기로 새 문제를 풀 수 있어요.",
    alt: "퀴즈 결과 화면. 7/10 정답, 힌트를 본 문제 1개는 점수에서 뺐어요, 다시 풀기 버튼이 있습니다.",
    legend: ["맞힌 문제 수 / 전체 10문제", "힌트를 본 문제 수(점수에서 빠진 개수)", "다시 풀기 — 새 문제 열 개가 나와요."],
    render: () => <QuizResultUi />
  }
];
