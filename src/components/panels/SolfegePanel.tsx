import { RotateCcw } from "lucide-react";
import type { CSSProperties } from "react";
import { noteFromSongItem, SOLFEGE_SEQUENCES } from "../../lib/music/songs";
import { formatNoteName, formatSolfege, type DisplayOptions, type SelectedNote } from "../../lib/music/violinData";
import { FeedbackLine, type Feedback } from "../FeedbackLine";

export function SolfegePanel({
  sequenceId,
  onSequenceChange,
  sequenceIndex,
  target,
  feedback,
  onReset,
  accidental
}: {
  sequenceId: number;
  onSequenceChange: (index: number) => void;
  sequenceIndex: number;
  target: SelectedNote | null;
  feedback: Feedback;
  onReset: () => void;
  accidental: DisplayOptions["accidental"];
}) {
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
      {target && (
        <div className="target-card">
          <span>지금 누를 음</span>
          <strong>
            {formatSolfege(target, accidental)} · {formatNoteName(target, accidental)}
          </strong>
          <small>{target.stringName} {target.fingerLabel}번</small>
        </div>
      )}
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
      {feedback && <FeedbackLine feedback={feedback} />}
      <button type="button" className="secondary-button" onClick={onReset}>
        <RotateCcw size={18} />
        처음부터
      </button>
    </section>
  );
}
