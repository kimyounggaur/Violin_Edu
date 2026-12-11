import { RotateCcw } from "lucide-react";
import type { CSSProperties } from "react";
import { noteFromSongItem, SOLFEGE_SEQUENCES } from "../../lib/music/songs";
import { formatNoteName, formatSolfege, type AccidentalMode, type SelectedNote } from "../../lib/music/violinData";
import { FeedbackLine, type Feedback } from "../FeedbackLine";

interface SolfegeTaskProps {
  target: SelectedNote | null;
  feedback: Feedback;
  accidental: AccidentalMode;
}

/** 지금 누를 음과 결과 안내. 휴대폰에서는 지판 위(고정 띠), 넓은 화면에서는 패널 안에 놓인다. */
export function SolfegeTask({ target, feedback, accidental }: SolfegeTaskProps) {
  return (
    <div className="task">
      {target && (
        <div className="target-card">
          <span>지금 누를 음</span>
          <strong>
            {formatSolfege(target, accidental)} · {formatNoteName(target, accidental)}
          </strong>
          <small>
            {target.stringName} {target.fingerLabel}번
          </small>
        </div>
      )}
      {feedback && <FeedbackLine feedback={feedback} />}
    </div>
  );
}

export function SolfegePanel(
  props: SolfegeTaskProps & { sequenceId: number; sequenceIndex: number; onSequenceChange: (index: number) => void; onReset: () => void; showTask: boolean }
) {
  const { sequenceId, sequenceIndex, onSequenceChange, onReset, showTask } = props;
  const sequence = SOLFEGE_SEQUENCES[sequenceId];
  return (
    <section className="panel-section">
      <p className="eyebrow">계이름 모드</p>
      <h2>{sequence.title}</h2>
      <div className="segmented" role="group" aria-label="계이름 시퀀스 선택">
        {SOLFEGE_SEQUENCES.map((item, index) => (
          <button key={item.title} type="button" className={sequenceId === index ? "active" : ""} onClick={() => onSequenceChange(index)}>
            {item.title}
          </button>
        ))}
      </div>
      <p>{sequence.helper}</p>
      <div className="note-row">
        {sequence.notes.map((item, index) => {
          const note = noteFromSongItem(item);
          return (
            <span key={`${note.key}-${index}`} className={sequenceIndex === index ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
              {item[2]}
            </span>
          );
        })}
      </div>
      {showTask && <SolfegeTask {...props} />}
      <button type="button" className="secondary-button" onClick={onReset}>
        <RotateCcw size={18} />
        처음부터
      </button>
    </section>
  );
}
