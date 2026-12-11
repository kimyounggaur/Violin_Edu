import { motion } from "framer-motion";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { computeBoardGeometry, requiredBoardHeight, TOUCH_SIZE, type BoardGeometry } from "../lib/fingerboardGeometry";
import {
  FINGER_COLORS,
  STRINGS,
  type StringId,
  formatNoteName,
  formatSolfege,
  getAllNotes,
  type AccidentalMode,
  type SelectedNote
} from "../lib/music/violinData";

interface FingerboardProps {
  selectedKey?: string;
  targetKey?: string;
  includeChromatic: boolean;
  leftHanded?: boolean;
  showSolfege?: boolean;
  showNoteName?: boolean;
  showFinger?: boolean;
  accidental?: AccidentalMode;
  onSelect: (note: SelectedNote) => void;
}

function markerText(
  note: SelectedNote,
  {
    showFinger = true,
    showNoteName = false,
    showSolfege = false,
    accidental = "sharp"
  }: Pick<FingerboardProps, "showFinger" | "showNoteName" | "showSolfege" | "accidental">
) {
  const parts = [
    showFinger ? note.fingerLabel : "",
    showSolfege ? formatSolfege(note, accidental) : "",
    showNoteName ? formatNoteName(note, accidental).replace(/\d/, "") : ""
  ].filter(Boolean);

  return parts.length ? parts.slice(0, 2).join("\n") : note.fingerLabel;
}

const STRING_WIDTH: Record<StringId, number> = {
  G: 2.9,
  D: 2.25,
  A: 1.72,
  E: 1.22
};
const WINDING_COLORS: Record<StringId, string> = {
  G: "#7c3aed",
  D: "#2563eb",
  A: "#16a34a",
  E: "#dc2626"
};

/** 지판 상자의 실제 크기(px)를 잰다. 그리기 전에 재서 첫 화면에서 자리가 튀지 않게 한다. */
function useBoardSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize((current) =>
        Math.abs(current.width - rect.width) < 0.5 && Math.abs(current.height - rect.height) < 0.5 ? current : { width: rect.width, height: rect.height }
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

/** 줄감개 쪽에서 줄받침을 지나 지판 끝까지 이어지는 줄 */
function stringPath(g: BoardGeometry, visualIndex: number, windingX: number, windingY: number) {
  const x0 = g.stringX(visualIndex, 0);
  const x1 = g.stringX(visualIndex, 1);
  const y0 = g.rowY(0);
  const y1 = g.rowY(1);
  const xAt = (y: number) => x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  const nutX = xAt(g.nutTop);
  const endY = g.height + 4;
  return `M ${windingX} ${windingY} L ${nutX} ${g.nutTop} L ${xAt(endY)} ${endY}`;
}

export function Fingerboard({
  selectedKey,
  targetKey,
  includeChromatic,
  leftHanded = false,
  showFinger = true,
  showNoteName = false,
  showSolfege = false,
  accidental = "sharp",
  onSelect
}: FingerboardProps) {
  const strings = leftHanded ? [...STRINGS].reverse() : STRINGS;
  const notes = getAllNotes({ includeChromatic });
  const { ref, size } = useBoardSize();
  const g = computeBoardGeometry(size, includeChromatic);
  const half = TOUCH_SIZE / 2;

  // 줄감개 상자 안에서 줄이 감기는 자리
  const pegboxHalf = g.neckTopHalf * 0.8;
  const cavityHalf = pegboxHalf * 0.56;
  const cavityTop = 36;
  const cavityHeight = g.nutTop - 56;
  const winding = (visualIndex: number) => ({
    x: g.cx + (visualIndex - 1.5) * cavityHalf * 0.5,
    y: cavityTop + cavityHeight * (visualIndex % 2 === 0 ? 0.22 : 0.58)
  });

  const boardStyle = {
    "--board-min": `${requiredBoardHeight(includeChromatic)}px`,
    "--cx": `${g.cx}px`,
    "--nut-top": `${g.nutTop}px`,
    "--neck-top-half": `${g.neckTopHalf}px`,
    "--neck-bottom-half": `${g.neckBottomHalf}px`,
    "--neck-taper": `${(1 - g.neckTopHalf / g.neckBottomHalf) * 50}%`,
    "--pegbox-half": `${pegboxHalf}px`,
    "--cavity-half": `${cavityHalf}px`,
    "--cavity-top": `${cavityTop}px`,
    "--cavity-height": `${cavityHeight}px`
  } as CSSProperties;

  return (
    <section className="fingerboard-wrap" aria-label="바이올린 지판">
      <div className="string-labels" aria-hidden="true">
        {strings.map((stringItem, index) => (
          <span key={stringItem.id} style={{ left: `${g.stringX(index, 0)}px` }}>
            {stringItem.id}
          </span>
        ))}
      </div>
      <div ref={ref} className={`fingerboard${includeChromatic ? " has-chromatic" : ""}`} style={boardStyle}>
        <div className="scroll-crown" aria-hidden="true">
          <span />
        </div>
        <div className="pegbox" aria-hidden="true">
          <div className="pegbox-body" />
          <div className="pegbox-cavity" />
          <div className="tuning-peg peg-left peg-upper">
            <span />
          </div>
          <div className="tuning-peg peg-right peg-upper">
            <span />
          </div>
          <div className="tuning-peg peg-left peg-lower">
            <span />
          </div>
          <div className="tuning-peg peg-right peg-lower">
            <span />
          </div>
          {strings.map((stringItem, stringIndex) => {
            const w = winding(stringIndex);
            return (
              <span
                key={`winding-${stringItem.id}`}
                className="string-winding"
                style={
                  {
                    left: `${w.x - 4}px`,
                    top: `${w.y - 22}px`,
                    "--winding-color": WINDING_COLORS[stringItem.id]
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
        <div className="neck-heel" aria-hidden="true" />
        <div className="fingerboard-core" aria-hidden="true" />
        <div className="nut" aria-hidden="true" />
        <svg className="string-web" aria-hidden="true" viewBox={`0 0 ${g.width} ${g.height}`} preserveAspectRatio="none">
          {strings.map((stringItem, stringIndex) => {
            const w = winding(stringIndex);
            const d = stringPath(g, stringIndex, w.x, w.y);
            return (
              <g key={stringItem.id}>
                <path className="instrument-string-shadow" d={d} vectorEffect="non-scaling-stroke" />
                <path
                  className={`instrument-string string-${stringItem.id.toLowerCase()}`}
                  d={d}
                  strokeWidth={STRING_WIDTH[stringItem.id]}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </svg>
        {notes.map((note) => {
          const stringIndex = strings.findIndex((stringItem) => stringItem.id === note.stringId);
          const left = g.stringX(stringIndex, note.posRatio) - half;
          const top = g.rowY(note.posRatio) - half;
          const active = selectedKey === note.key;
          const target = targetKey === note.key;

          return (
            <motion.button
              key={note.key}
              type="button"
              aria-label={note.aria}
              className={[
                "finger-marker",
                active ? "is-active" : "",
                target ? "is-target" : "",
                note.finger === 0 ? "is-open-string" : "",
                note.isChromatic ? "is-chromatic" : ""
              ].join(" ")}
              style={{
                left: `${left}px`,
                top: `${top}px`,
                "--finger-color": note.color
              } as CSSProperties}
              onClick={() => onSelect(note)}
              whileTap={{ scale: 1.06 }}
              animate={{
                scale: target ? [1, 1.06, 1] : 1,
                boxShadow: active ? `0 0 0 6px ${note.color}2A` : target ? `0 0 0 7px ${note.color}24` : "none"
              }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <span>{markerText(note, { showFinger, showNoteName, showSolfege, accidental })}</span>
            </motion.button>
          );
        })}
      </div>
      <div className="finger-legend" aria-label="손가락 색상 범례">
        {[
          ["0", "개방현", FINGER_COLORS[0]],
          ["1", "검지", FINGER_COLORS[1]],
          ["2", "중지", FINGER_COLORS[2]],
          ["3", "약지", FINGER_COLORS[3]],
          ["4", "소지", FINGER_COLORS[4]]
        ].map(([finger, name, color]) => (
          <span key={finger}>
            <i style={{ background: color }} />
            {finger} {name}
          </span>
        ))}
      </div>
    </section>
  );
}
