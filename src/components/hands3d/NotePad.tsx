import type { CSSProperties } from "react";
import { markerText, type MarkerTextOptions } from "../../lib/markerText";
import { FINGERS, formatNoteAria, getNote, STRINGS, type SelectedNote } from "../../lib/music/violinData";

interface NotePadProps extends MarkerTextOptions {
  selectedKey?: string;
  targetKey?: string;
  includeChromatic: boolean;
  leftHanded: boolean;
  hideNoteAria?: boolean;
  onSelect: (note: SelectedNote) => void;
}

/**
 * 3D 손을 보는 동안 자리를 누르는 작은 지판(휴대폰·세로 태블릿).
 * 큰 지판과 방향이 같다: 가로가 줄(G D A E), 세로가 손가락(위가 너트 쪽). 줄 사이 간격만 고르게 폈다.
 */
export function NotePad({ selectedKey, targetKey, includeChromatic, leftHanded, hideNoteAria = false, onSelect, ...text }: NotePadProps) {
  const strings = leftHanded ? [...STRINGS].reverse() : STRINGS;
  const rows = FINGERS.filter((finger) => includeChromatic || !finger.isChromatic);
  return (
    <section className="note-pad" aria-label="바이올린 지판(작은 판)">
      <div className="note-pad-strings" aria-hidden="true">
        {strings.map((string) => (
          <span key={string.id}>{string.id}</span>
        ))}
      </div>
      <div className="note-pad-board">
        {rows.flatMap((row) =>
          strings.map((string) => {
            const note = getNote(string.id, row.label);
            return (
              <button
                key={note.key}
                type="button"
                data-finger={note.finger}
                aria-label={formatNoteAria(note, text.accidental, hideNoteAria)}
                className={[
                  "finger-marker",
                  selectedKey === note.key ? "is-active" : "",
                  targetKey === note.key ? "is-target" : "",
                  note.finger === 0 ? "is-open-string" : "",
                  note.isChromatic ? "is-chromatic" : ""
                ].join(" ")}
                style={{ "--finger-color": note.color } as CSSProperties}
                onClick={() => onSelect(note)}
              >
                <span>{markerText(note, text)}</span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
