import { formatNoteName, formatSolfege, type AccidentalMode, type SelectedNote } from "./music/violinData";

export interface MarkerTextOptions {
  showFinger?: boolean;
  showNoteName?: boolean;
  showSolfege?: boolean;
  accidental?: AccidentalMode;
}

/** 지판 동그라미 안의 글자: 켜 둔 표시 가운데 앞의 두 가지까지(손가락 번호 → 계이름 → 음이름) */
export function markerText(note: SelectedNote, { showFinger = true, showNoteName = false, showSolfege = false, accidental = "sharp" }: MarkerTextOptions) {
  const parts = [
    showFinger ? note.fingerLabel : "",
    showSolfege ? formatSolfege(note, accidental) : "",
    showNoteName ? formatNoteName(note, accidental).replace(/\d/, "") : ""
  ].filter(Boolean);

  return parts.length ? parts.slice(0, 2).join("\n") : note.fingerLabel;
}
