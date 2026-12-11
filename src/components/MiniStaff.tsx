import "@fontsource/noto-music/music-400.css";

// 높은음자리표 오선에 음표를 음높이대로 그린다(B2).
// 오선 맨 아래 줄 = E4. 한 칸(줄↔칸) 올라갈 때마다 4px 위로.
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const BOTTOM_LINE_STEP = 4 * 7 + 2; // E4
const TOP_LINE_STEP = BOTTOM_LINE_STEP + 8; // F5
const HALF_GAP = 4;
const BOTTOM_Y = 54;
const NOTE_X = 126;

export function staffStep(noteName: string) {
  const match = noteName.match(/^([A-G])([#b]?)(-?\d)$/);
  if (!match) throw new Error(`Unknown note name: ${noteName}`);
  const letter = match[1] as (typeof LETTERS)[number];
  return {
    step: Number(match[3]) * 7 + LETTERS.indexOf(letter),
    accidental: match[2] === "#" ? "♯" : match[2] === "b" ? "♭" : ""
  };
}

export function stepY(step: number) {
  return BOTTOM_Y - (step - BOTTOM_LINE_STEP) * HALF_GAP;
}

/** 오선 밖 음에 필요한 덧줄의 위치(줄 단계) */
export function ledgerSteps(step: number) {
  const out: number[] = [];
  for (let s = BOTTOM_LINE_STEP - 2; s >= step; s -= 2) out.push(s);
  for (let s = TOP_LINE_STEP + 2; s <= step; s += 2) out.push(s);
  return out;
}

export function MiniStaff({ color, noteName }: { color: string; noteName: string }) {
  const { step, accidental } = staffStep(noteName);
  const y = stepY(step);
  const stemUp = step < BOTTOM_LINE_STEP + 4; // 가운데 줄(B4)보다 낮으면 기둥은 위로
  return (
    <svg className="mini-staff" viewBox="0 0 240 84" role="img" aria-label={`${noteName}의 오선보 위치(높은음자리표)`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} className="staff-line" x1="8" x2="232" y1={BOTTOM_Y - i * HALF_GAP * 2} y2={BOTTOM_Y - i * HALF_GAP * 2} />
      ))}
      <text className="staff-clef" x="12" y={BOTTOM_Y + 4}>
        𝄞
      </text>
      {ledgerSteps(step).map((s) => (
        <line key={s} className="staff-line ledger" x1={NOTE_X - 11} x2={NOTE_X + 11} y1={stepY(s)} y2={stepY(s)} />
      ))}
      {accidental && (
        <text className="staff-accidental" x={NOTE_X - 20} y={y + 5}>
          {accidental}
        </text>
      )}
      <ellipse data-note-head="" cx={NOTE_X} cy={y} rx="6.4" ry="4.6" transform={`rotate(-20 ${NOTE_X} ${y})`} fill={color} />
      <line
        x1={stemUp ? NOTE_X + 5.8 : NOTE_X - 5.8}
        x2={stemUp ? NOTE_X + 5.8 : NOTE_X - 5.8}
        y1={y}
        y2={stemUp ? y - 26 : y + 26}
        stroke={color}
        strokeWidth="2"
      />
      <text className="staff-name" x="160" y="44">
        {noteName}
      </text>
    </svg>
  );
}
