import { bowName, type BowDirection } from "../../lib/hands3d/bowing";

/** 악보에서 쓰는 활 표시: 내림활은 ⊓, 올림활은 ∨ */
export function BowMark({ dir, label = true }: { dir: BowDirection; label?: boolean }) {
  return (
    <span className="bow-mark" data-dir={dir === 1 ? "down" : "up"}>
      <svg viewBox="0 0 14 14" width="13" height="13" role={label ? undefined : "img"} aria-hidden={label ? "true" : undefined} aria-label={label ? undefined : bowName(dir)}>
        {dir === 1 ? (
          <path d="M2.5 12V3.4h9V12" fill="none" stroke="currentColor" strokeWidth="1.8" />
        ) : (
          <path d="M2.8 2 7 12l4.2-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        )}
        {dir === 1 && <path d="M1.6 3.4h10.8" stroke="currentColor" strokeWidth="3.4" />}
      </svg>
      {label && bowName(dir)}
    </span>
  );
}
