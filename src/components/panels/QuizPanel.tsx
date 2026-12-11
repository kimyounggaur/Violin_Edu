import { Gauge, HelpCircle, Volume2 } from "lucide-react";
import { formatNoteName, formatSolfege, type AccidentalMode } from "../../lib/music/violinData";
import { sameSoundPositions, type QuizDifficulty } from "../../lib/quiz";
import { QUIZ_LENGTH, type QuizState } from "../../lib/quizSession";
import { FeedbackLine, type Feedback } from "../FeedbackLine";

const DIFFICULTIES: Array<[QuizDifficulty, string]> = [
  ["easy", "개방+1번"],
  ["basic", "1~3번"],
  ["all", "4현 전체"]
];

interface QuizTaskProps {
  quiz: QuizState;
  accidental: AccidentalMode;
  includeChromatic: boolean;
  onChoice: (choice: string) => void;
  onHint: () => void;
  onListen: () => void;
  onReset: () => void;
}

function positionText(note: { stringName: string; fingerLabel: string }) {
  return `${note.stringName} ${note.fingerLabel === "0" ? "개방현" : `${note.fingerLabel}번`}`;
}

function quizFeedback(quiz: QuizState, accidental: AccidentalMode, includeChromatic: boolean): Feedback {
  if (quiz.phase !== "answered" || !quiz.last) return null;
  const target = quiz.question.target;
  if (!quiz.last.correct) {
    return { tone: "try", text: `정답: ${positionText(target)} (${formatSolfege(target, accidental)} · ${formatNoteName(target, accidental)}). 지판에 표시했어요.` };
  }
  const answered = quiz.last.answeredKey;
  const others = [target, ...sameSoundPositions(target, includeChromatic)].filter((note) => note.key !== (answered ?? target.key));
  return { tone: "good", text: others.length ? `정확해요! 같은 음은 ${others.map(positionText).join(", ")}에서도 나요.` : "정확해요!" };
}

/** 문제·보기·결과 안내. 휴대폰에서는 지판 위(고정 띠), 넓은 화면에서는 패널 안에 놓인다. */
export function QuizTask({ quiz, accidental, includeChromatic, onChoice, onHint, onListen, onReset }: QuizTaskProps) {
  const { question, phase } = quiz;
  if (phase === "done") {
    return (
      <div className="task">
        <p className="eyebrow">퀴즈 결과</p>
        <h2>
          {quiz.correct}/{QUIZ_LENGTH} 정답
        </h2>
        {quiz.hintsUsed > 0 && <p className="subtle">힌트를 본 문제 {quiz.hintsUsed}개는 점수에서 뺐어요.</p>}
        <button type="button" className="primary-button" onClick={onReset}>
          다시 풀기
        </button>
      </div>
    );
  }
  const feedback = quizFeedback(quiz, accidental, includeChromatic);
  return (
    <div className="task" data-quiz-target={question.target.key} data-quiz-kind={question.kind}>
      <p className="eyebrow task-meta">
        퀴즈 {quiz.number}/{QUIZ_LENGTH}
        <span className="score-line">
          <Gauge size={14} />
          정답 {quiz.correct}개
        </span>
      </p>
      <h2>{question.prompt}</h2>
      {feedback ? (
        <FeedbackLine feedback={feedback} />
      ) : (
        <>
          <div className="button-row compact">
            {(question.kind === "listenAndFind" || question.kind === "nameByPos") && (
              <button type="button" className="secondary-button" onClick={onListen}>
                <Volume2 size={18} />
                소리 듣기
              </button>
            )}
            <button type="button" className="secondary-button" onClick={onHint} disabled={quiz.hintShown}>
              <HelpCircle size={18} />
              힌트
            </button>
          </div>
          {quiz.hintShown && (
            <p className="subtle">
              힌트: {question.kind === "nameByPos" ? `${positionText(question.target)} 자리예요.` : "지판에 정답 자리를 표시했어요. 맞혀도 점수에는 들어가지 않아요."}
            </p>
          )}
        </>
      )}
      {question.choices && (
        <div className="choice-grid">
          {question.choices.map((choice) => (
            <button key={choice} type="button" onClick={() => onChoice(choice)} disabled={phase !== "asking"}>
              {choice}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function QuizPanel(props: QuizTaskProps & { onDifficultyChange: (difficulty: QuizDifficulty) => void; showTask: boolean }) {
  const { quiz, includeChromatic, onDifficultyChange, showTask } = props;
  return (
    <section className="panel-section">
      <p className="eyebrow">퀴즈 · 난이도</p>
      <div className="segmented" role="group" aria-label="퀴즈 난이도">
        {DIFFICULTIES.map(([value, label]) => (
          <button key={value} type="button" className={quiz.difficulty === value ? "active" : ""} onClick={() => onDifficultyChange(value)}>
            {label}
          </button>
        ))}
      </div>
      {quiz.difficulty === "all" && !includeChromatic && <p className="subtle">반음 자리(L1·L2·H3)까지 풀려면 보기 옵션에서 ‘반음 포함’을 켜세요.</p>}
      {showTask && <QuizTask {...props} />}
      <p className="subtle">음이름·소리 문제는 같은 음이 나는 다른 자리도 정답이에요. 계이름 문제는 말한 줄에서 찾아요.</p>
    </section>
  );
}
