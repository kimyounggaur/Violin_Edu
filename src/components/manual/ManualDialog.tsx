import { ChevronLeft, ChevronRight, Images, List, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import type { AppMode } from "../../lib/music/violinData";
import { useMediaQuery } from "../../lib/useMediaQuery";
import { ChapterBody, FIGURE_CHAPTER } from "./Article";
import { Toc, TOTAL_FIGURES, type TocTab } from "./Toc";
import { CHAPTERS, CHAPTER_BY_ID } from "./chapters";
import { figureIds, type ManualAction } from "./content";
import type { InlineNav } from "./format";
import { manualHash } from "./useManualRoute";
import "./manual.css";

/** 이 너비부터는 차례가 왼쪽에 늘 보인다(좁은 화면에서는 서랍으로 연다) */
export const SIDE_TOC_QUERY = "(min-width: 860px)";

const MODE_LABEL: Record<AppMode, string> = { explore: "탐색", solfege: "계이름", quiz: "퀴즈", song: "연습곡" };

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[inert], [hidden]") && getComputedStyle(el).visibility !== "hidden");
}

export interface ManualDialogProps {
  /** 주소에서 읽은 장(없거나 모르는 값이면 1장) */
  chapterId: string | null;
  figureId: string | null;
  /** 앱이 지금 보여 주는 학습 모드 */
  mode: AppMode;
  onClose: () => void;
  onNavigate: (chapterId: string, figureId?: string | null) => void;
  /** 장 끝의 "앱에서 해 보기" 버튼 */
  onAction: (action: ManualAction) => void;
}

/** 온라인 매뉴얼 창(처음 열 때 따로 내려받는다) */
export default function ManualDialog({ chapterId, figureId, mode, onClose, onNavigate, onAction }: ManualDialogProps) {
  const isSide = useMediaQuery(SIDE_TOC_QUERY);
  const chapter = (chapterId ? CHAPTER_BY_ID[chapterId] : undefined) ?? CHAPTERS[0];
  const figure = figureId && FIGURE_CHAPTER[figureId] === chapter.id ? figureId : null;
  const prev = CHAPTERS[chapter.no - 2];
  const next = CHAPTERS[chapter.no];
  const modeChapter = CHAPTERS.find((item) => item.mode === mode);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tocButtonRef = useRef<HTMLButtonElement>(null);
  const activeTabRef = useRef<HTMLButtonElement | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);

  const [tocOpen, setTocOpen] = useState(false);
  const [tab, setTab] = useState<TocTab>("chapters");
  const drawerOpen = !isSide && tocOpen;
  const drawerOpenRef = useRef(drawerOpen);
  drawerOpenRef.current = drawerOpen;

  /* 열려 있는 동안: 뒤쪽 앱은 반응하지 않게(inert), 바깥 스크롤 막기, 닫으면 열던 버튼으로 돌아가기 */
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const app = document.getElementById("root");
    app?.setAttribute("inert", "");
    app?.setAttribute("aria-hidden", "true");
    document.documentElement.classList.add("manual-open");
    return () => {
      app?.removeAttribute("inert");
      app?.removeAttribute("aria-hidden");
      document.documentElement.classList.remove("manual-open");
      const target = opener && opener.isConnected && opener !== document.body ? opener : document.querySelector<HTMLElement>("[data-manual-trigger]");
      target?.focus({ preventScroll: true });
    };
  }, []);

  /* Esc: 서랍이 열려 있으면 서랍만, 아니면 매뉴얼을 닫는다 */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      if (drawerOpenRef.current) {
        setTocOpen(false);
        tocButtonRef.current?.focus();
      } else {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  /* 주소가 모르는 장·그림을 가리키면 실제로 보여 주는 값으로 바로잡는다 */
  useEffect(() => {
    if (chapterId !== chapter.id || (figureId ?? null) !== figure) onNavigate(chapter.id, figure);
  }, [chapterId, figureId, chapter.id, figure, onNavigate]);

  const revealFigure = useCallback((id: string) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`#fig-${id}`);
    if (!el) return;
    el.scrollIntoView({ block: "start" });
    el.focus({ preventScroll: true });
    el.classList.remove("is-flash");
    void el.offsetWidth; // 같은 그림을 다시 찾아도 강조가 다시 시작되게
    el.classList.add("is-flash");
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => el.classList.remove("is-flash"), 1500);
  }, []);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  /* 장이 바뀌면 맨 위로, 그림을 찾아왔으면 그 그림으로 */
  useEffect(() => {
    if (figure) {
      revealFigure(figure);
      return;
    }
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    headingRef.current?.focus({ preventScroll: true });
  }, [chapter.id, figure, revealFigure]);

  /* 서랍이 열리면 안으로 포커스 */
  useEffect(() => {
    if (drawerOpen) activeTabRef.current?.focus();
  }, [drawerOpen, tab]);

  const closeDrawer = () => {
    setTocOpen(false);
    tocButtonRef.current?.focus();
  };

  const pickChapter = useCallback(
    (id: string) => {
      setTocOpen(false);
      if (id === chapter.id && !figure) {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
        window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
        return;
      }
      onNavigate(id, null);
    },
    [chapter.id, figure, onNavigate]
  );

  const pickFigure = useCallback(
    (id: string) => {
      setTocOpen(false);
      const target = FIGURE_CHAPTER[id];
      if (target === chapter.id && figure === id) {
        window.requestAnimationFrame(() => revealFigure(id));
        return;
      }
      onNavigate(target, id);
    },
    [chapter.id, figure, onNavigate, revealFigure]
  );

  const nav: InlineNav = useMemo(
    () => ({
      goChapter: pickChapter,
      goFigure: pickFigure,
      hrefFor: (to) => {
        const [kind, id] = to.split(":");
        return kind === "fig" ? manualHash(FIGURE_CHAPTER[id], id) : manualHash(id);
      }
    }),
    [pickChapter, pickFigure]
  );

  /* Tab 키가 매뉴얼 밖으로 나가지 않게 한 바퀴 돈다 */
  const onRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    const root = rootRef.current;
    if (!root) return;
    const items = focusables(root);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const outside = !active || !root.contains(active);
    if (event.shiftKey && (active === first || active === root || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  };

  const inertProps = drawerOpen ? ({ inert: "" } as Record<string, string>) : {};
  const chapterLink = (id: string) => (event: ReactMouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    pickChapter(id);
  };

  return createPortal(
    <div className="manual manual-root" ref={rootRef} role="dialog" aria-modal="true" aria-label="온라인 매뉴얼" data-chapter={chapter.id} onKeyDown={onRootKeyDown}>
      <div className="manual-bar">
        {!isSide && (
          <button
            ref={tocButtonRef}
            type="button"
            className="manual-bar-button"
            aria-expanded={drawerOpen}
            aria-controls="manual-toc"
            aria-label={drawerOpen ? "차례 닫기" : "차례 열기"}
            onClick={() => {
              setTab("chapters");
              setTocOpen((open) => !(open && tab === "chapters"));
            }}
          >
            <List size={20} aria-hidden="true" />
            <span className="manual-bar-label">차례</span>
          </button>
        )}
        <div className="manual-bar-title">
          <p className="manual-bar-name">온라인 매뉴얼</p>
          <p className="manual-bar-sub">
            {chapter.no}/{CHAPTERS.length}장 · {chapter.title}
          </p>
        </div>
        {!isSide && (
          <button
            type="button"
            className="manual-bar-button"
            aria-label={`그림 찾아보기, 그림 ${TOTAL_FIGURES}개`}
            onClick={() => {
              setTab("figures");
              setTocOpen(true);
            }}
          >
            <Images size={20} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="manual-bar-button is-close" aria-label="매뉴얼 닫기" onClick={onClose}>
          <X size={20} aria-hidden="true" />
          <span className="manual-bar-label">닫기</span>
        </button>
      </div>

      <div className="manual-main">
        {(isSide || drawerOpen) && (
          <>
            {drawerOpen && <button type="button" className="manual-scrim" aria-label="차례 닫기" tabIndex={-1} onClick={closeDrawer} />}
            <nav id="manual-toc" className={`manual-toc ${isSide ? "is-side" : "is-drawer"}`} aria-label="매뉴얼 차례">
              <Toc currentId={chapter.id} tab={tab} onTab={setTab} onPickChapter={pickChapter} onPickFigure={pickFigure} tabRef={(el) => (activeTabRef.current = el)} />
            </nav>
          </>
        )}

        <div className="manual-scroll" ref={scrollRef} {...inertProps}>
          <article className="manual-article" aria-labelledby="manual-chapter-title">
            <p className="manual-eyebrow">
              {chapter.no}장 / 총 {CHAPTERS.length}장 · 그림 {figureIds(chapter).length}개
            </p>
            <h1 id="manual-chapter-title" className="manual-title" ref={headingRef} tabIndex={-1}>
              {chapter.title}
            </h1>
            <p className="manual-summary">{chapter.summary}</p>
            {modeChapter && modeChapter.id !== chapter.id && (
              <p className="manual-here">
                지금 앱은 <strong>{MODE_LABEL[mode]} 모드</strong>예요.{" "}
                <a className="manual-link" href={manualHash(modeChapter.id)} onClick={chapterLink(modeChapter.id)}>
                  {modeChapter.no}장 {modeChapter.title} 보기
                </a>
              </p>
            )}
            <ChapterBody chapter={chapter} nav={nav} onAction={onAction} />
          </article>

          <nav className="manual-pager" aria-label="장 이동">
            {prev ? (
              <a className="is-prev" href={manualHash(prev.id)} onClick={chapterLink(prev.id)}>
                <small>
                  <ChevronLeft size={14} aria-hidden="true" /> 이전 장
                </small>
                <strong>
                  {prev.no}. {prev.title}
                </strong>
              </a>
            ) : (
              <span />
            )}
            <span className="manual-pager-count" aria-hidden="true">
              {chapter.no} / {CHAPTERS.length}
            </span>
            {next ? (
              <a className="is-next" href={manualHash(next.id)} onClick={chapterLink(next.id)}>
                <small>
                  다음 장 <ChevronRight size={14} aria-hidden="true" />
                </small>
                <strong>
                  {next.no}. {next.title}
                </strong>
              </a>
            ) : (
              <button type="button" className="manual-pager-done" onClick={onClose}>
                <small>마지막 장이에요</small>
                <strong>앱으로 돌아가기</strong>
              </button>
            )}
          </nav>
        </div>
      </div>
    </div>,
    document.body
  );
}
