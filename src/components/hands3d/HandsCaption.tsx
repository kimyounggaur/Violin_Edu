import type { BowDirection } from "../../lib/hands3d/bowing";
import { formatNoteName, formatSolfege, type AccidentalMode, type SelectedNote } from "../../lib/music/violinData";
import { BowMark } from "./BowMark";

interface HandsCaptionProps {
  /** 손이 짚고 있는 음. 쉬는 자세면 null */
  note: SelectedNote | null;
  /** 손이 쉬는 까닭 */
  resting?: string;
  /** 음 앞에 붙이는 말(정답 자리, 시범 3/5) */
  lead?: string;
  bow: BowDirection | null;
  accidental: AccidentalMode;
}

/** 무대 위의 지금 음 안내: 계이름 · 음이름, 줄과 손가락, 활 방향 */
export function HandsCaption({ note, resting, lead, bow, accidental }: HandsCaptionProps) {
  if (!note) return <p className="hands-resting">{resting}</p>;
  return (
    <p className="hands-note">
      {lead && <em>{lead}</em>}
      <strong>{formatSolfege(note, accidental)}</strong>
      <span>{formatNoteName(note, accidental)}</span>
      <span>
        {note.stringName} {note.fingerLabel === "0" ? "개방현" : `${note.fingerLabel}번`}
      </span>
      {bow && <BowMark dir={bow} />}
    </p>
  );
}
