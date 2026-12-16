import { ArrowRight, GraduationCap, Lightbulb, TriangleAlert } from "lucide-react";
import { memo } from "react";
import { CHAPTERS } from "./chapters";
import { chapterOfFigure, numberFigures, type Block, type Chapter, type ManualAction } from "./content";
import { FIGURES } from "./figures/registry";
import { Inline, type InlineNav } from "./format";

/** 삽화 id → "3-2" 같은 그림 번호 / 삽화 id → 놓인 장 */
export const FIGURE_NUMBER = numberFigures(CHAPTERS);
export const FIGURE_CHAPTER = chapterOfFigure(CHAPTERS);

export const NOTE_META = {
  tip: { label: "알아두기", Icon: Lightbulb },
  warn: { label: "조심해요", Icon: TriangleAlert },
  teacher: { label: "선생님과 함께", Icon: GraduationCap }
} as const;

/** 삽화 한 장: 그림(대체 글 포함) + 번호 범례 + 그림 번호와 설명 */
export const ManualFigure = memo(function ManualFigure({ id }: { id: string }) {
  const def = FIGURES[id];
  const number = FIGURE_NUMBER[id];
  return (
    <figure className="mf-fig" id={`fig-${id}`} data-figure={id} tabIndex={-1}>
      <div className={def.kind === "svg" ? "mf-art" : undefined} role="img" aria-label={`그림 ${number}. ${def.title}. ${def.alt}`}>
        {def.render()}
      </div>
      {def.legend && (
        <ol className="mf-legend">
          {def.legend.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      )}
      <figcaption>
        <strong>그림 {number}</strong> {def.title} — {def.caption}
      </figcaption>
    </figure>
  );
});

interface ChapterBodyProps {
  chapter: Chapter;
  nav: InlineNav;
  onAction: (action: ManualAction) => void;
}

function BlockView({ block, nav, onAction }: { block: Block; nav: InlineNav; onAction: (action: ManualAction) => void }) {
  switch (block.t) {
    case "h":
      return <h2 className="manual-h">{block.text}</h2>;
    case "p":
      return (
        <p>
          <Inline text={block.text} nav={nav} />
        </p>
      );
    case "ul":
      return (
        <ul className="manual-list">
          {block.items.map((item) => (
            <li key={item}>
              <Inline text={item} nav={nav} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="manual-list is-numbered">
          {block.items.map((item) => (
            <li key={item}>
              <Inline text={item} nav={nav} />
            </li>
          ))}
        </ol>
      );
    case "fig":
      return <ManualFigure id={block.id} />;
    case "note": {
      const { label, Icon } = NOTE_META[block.kind];
      return (
        <div className={`manual-note is-${block.kind}`} role="note" aria-label={label}>
          <span className="manual-note-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div>
            <strong className="manual-note-label">{label}</strong>
            <p>
              <Inline text={block.text} nav={nav} />
            </p>
          </div>
        </div>
      );
    }
    case "cta":
      return (
        <div className="manual-cta">
          <button type="button" className="manual-cta-button" onClick={() => onAction(block.action)}>
            <span>{block.label}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          {block.hint && <small>{block.hint}</small>}
        </div>
      );
  }
}

export function ChapterBody({ chapter, nav, onAction }: ChapterBodyProps) {
  return (
    <>
      {chapter.blocks.map((block, index) => (
        <BlockView key={index} block={block} nav={nav} onAction={onAction} />
      ))}
    </>
  );
}
