import { useRef, type KeyboardEvent, type MouseEvent } from "react";
import { FIGURE_CHAPTER, FIGURE_NUMBER } from "./Article";
import { CHAPTERS, CHAPTER_BY_ID, PARTS } from "./chapters";
import { figureIds } from "./content";
import { FIGURES } from "./figures/registry";
import { manualHash } from "./useManualRoute";

export type TocTab = "chapters" | "figures";

const TABS: { id: TocTab; label: string }[] = [
  { id: "chapters", label: "차례" },
  { id: "figures", label: "그림 찾아보기" }
];

export const TOTAL_FIGURES = CHAPTERS.reduce((sum, chapter) => sum + figureIds(chapter).length, 0);

interface TocProps {
  currentId: string;
  tab: TocTab;
  onTab: (tab: TocTab) => void;
  onPickChapter: (id: string) => void;
  onPickFigure: (id: string) => void;
  /** 차례 탭 버튼(바깥에서 포커스를 옮길 때 쓴다) */
  tabRef: (el: HTMLButtonElement | null) => void;
}

/** 링크처럼 열 수 있게(주소 복사·새 탭) 하되 같은 창에서는 부드럽게 이동한다 */
function plainClick(event: MouseEvent, go: () => void) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  go();
}

export function Toc({ currentId, tab, onTab, onPickChapter, onPickFigure, tabRef }: TocProps) {
  const tabEls = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = TABS.length - 1;
    const next = event.key === "ArrowRight" ? (index === last ? 0 : index + 1) : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    if (next < 0) return;
    event.preventDefault();
    onTab(TABS[next].id);
    tabEls.current[next]?.focus();
  };

  return (
    <div className="manual-toc-inner">
      <div className="manual-toc-tabs" role="tablist" aria-label="차례 보기 방식">
        {TABS.map(({ id, label }, index) => (
          <button
            key={id}
            ref={(el) => {
              tabEls.current[index] = el;
              if (id === tab) tabRef(el);
            }}
            id={`manual-toc-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="manual-toc-panel"
            tabIndex={tab === id ? 0 : -1}
            className={tab === id ? "is-active" : undefined}
            onClick={() => onTab(id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {label}
            {id === "figures" && <small>{TOTAL_FIGURES}</small>}
          </button>
        ))}
      </div>

      <div id="manual-toc-panel" role="tabpanel" aria-labelledby={`manual-toc-tab-${tab}`} className="manual-toc-panel">
        {tab === "chapters"
          ? PARTS.map((part) => (
              <section key={part.title} className="manual-toc-part">
                <h2>{part.title}</h2>
                <ol className="manual-toc-list">
                  {part.ids.map((id) => {
                    const chapter = CHAPTER_BY_ID[id];
                    return (
                      <li key={id}>
                        <a
                          href={manualHash(id)}
                          aria-current={id === currentId ? "page" : undefined}
                          onClick={(event) => plainClick(event, () => onPickChapter(id))}
                        >
                          <span className="manual-toc-no" aria-hidden="true">
                            {chapter.no}
                          </span>
                          <span className="manual-toc-text">
                            <strong>
                              <span className="manual-sr">{chapter.no}장 </span>
                              {chapter.title}
                            </strong>
                            <small>{chapter.summary}</small>
                          </span>
                          <span className="manual-toc-count">그림 {figureIds(chapter).length}</span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))
          : CHAPTERS.map((chapter) => (
              <section key={chapter.id} className="manual-toc-part">
                <h2>
                  {chapter.no}장 {chapter.title}
                </h2>
                <ul className="manual-toc-list is-figures">
                  {figureIds(chapter).map((id) => {
                    const def = FIGURES[id];
                    return (
                      <li key={id}>
                        <a href={manualHash(FIGURE_CHAPTER[id], id)} onClick={(event) => plainClick(event, () => onPickFigure(id))}>
                          <span className="manual-fig-no">그림 {FIGURE_NUMBER[id]}</span>
                          <span className="manual-toc-text">
                            <strong>{def.title}</strong>
                          </span>
                          {def.kind === "ui" && <span className="manual-toc-count">앱 화면</span>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
      </div>
    </div>
  );
}
