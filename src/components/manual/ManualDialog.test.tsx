import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ManualDialog, { type ManualDialogProps } from "./ManualDialog";
import { CHAPTERS } from "./chapters";
import { figureIds } from "./content";
import { ALL_FIGURES } from "./figures/registry";

/* jsdom에는 없는 브라우저 기능 */
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

function mockMatchMedia(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide && query.includes("min-width: 860px"),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false
  })) as unknown as typeof window.matchMedia;
}

function setup(overrides: Partial<ManualDialogProps> = {}) {
  const props: ManualDialogProps = {
    chapterId: "start",
    figureId: null,
    mode: "explore",
    onClose: vi.fn(),
    onNavigate: vi.fn(),
    onAction: vi.fn(),
    ...overrides
  };
  const view = render(<ManualDialog {...props} />);
  return { props, ...view };
}

describe("ManualDialog", () => {
  beforeEach(() => {
    mockMatchMedia(false);
    document.body.innerHTML = '<div id="root"><button data-manual-trigger type="button">온라인 매뉴얼 열기</button></div>';
  });
  afterEach(() => {
    cleanup();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("이름 있는 모달 창으로 열리고 장 제목에 포커스가 간다", () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: "온라인 매뉴얼" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const heading = within(dialog).getByRole("heading", { level: 1, name: "시작하기" });
    expect(heading).toHaveFocus();
    expect(within(dialog).queryByRole("banner")).toBeNull();
  });

  it("열려 있는 동안 뒤쪽 앱을 비활성화하고, 닫으면 되돌려서 열던 버튼에 포커스를 준다", () => {
    const opener = document.querySelector<HTMLElement>("[data-manual-trigger]")!;
    opener.focus();
    const { unmount } = setup();
    const root = document.getElementById("root")!;
    expect(root).toHaveAttribute("inert");
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(document.documentElement).toHaveClass("manual-open");
    unmount();
    expect(root).not.toHaveAttribute("inert");
    expect(root).not.toHaveAttribute("aria-hidden");
    expect(document.documentElement).not.toHaveClass("manual-open");
    expect(opener).toHaveFocus();
  });

  it("Esc 키와 닫기 버튼으로 닫는다", () => {
    const { props } = setup();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "매뉴얼 닫기" }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("이전·다음 장 링크는 주소(href)와 이동 동작을 함께 가진다", () => {
    const { props } = setup({ chapterId: "board" });
    expect(screen.getByRole("link", { name: /이전 장/ })).toHaveAttribute("href", "#manual/start");
    const next = screen.getByRole("link", { name: /다음 장/ });
    expect(next).toHaveAttribute("href", "#manual/fingers");
    fireEvent.click(next);
    expect(props.onNavigate).toHaveBeenCalledWith("fingers", null);
  });

  it("Ctrl·Shift를 누른 클릭은 가로채지 않는다(새 탭 열기 등)", () => {
    const { props } = setup({ chapterId: "board" });
    fireEvent.click(screen.getByRole("link", { name: /다음 장/ }), { ctrlKey: true });
    expect(props.onNavigate).not.toHaveBeenCalled();
  });

  it("마지막 장에는 다음 장 대신 앱으로 돌아가기 버튼이 있다", () => {
    const last = CHAPTERS[CHAPTERS.length - 1];
    const { props } = setup({ chapterId: last.id });
    expect(screen.queryByRole("link", { name: /다음 장/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /앱으로 돌아가기/ }));
    expect(props.onClose).toHaveBeenCalled();
  });

  it("앱이 다른 모드일 때 그 모드의 장으로 안내하는 줄이 나온다", () => {
    const { props } = setup({ mode: "quiz" });
    const here = screen.getByText(/지금 앱은/).closest("p")!;
    expect(here).toHaveTextContent("퀴즈 모드");
    fireEvent.click(within(here).getByRole("link", { name: /8장 퀴즈 모드 보기/ }));
    expect(props.onNavigate).toHaveBeenCalledWith("quiz", null);
  });

  it("지금 보고 있는 장이 앱 모드의 장이면 그 안내 줄이 나오지 않는다", () => {
    setup({ chapterId: "quiz", mode: "quiz" });
    expect(screen.queryByText(/지금 앱은/)).toBeNull();
  });

  it("모르는 장 주소는 1장으로 바로잡아 알린다", () => {
    const { props } = setup({ chapterId: "nope" });
    expect(screen.getByRole("heading", { level: 1, name: "시작하기" })).toBeInTheDocument();
    expect(props.onNavigate).toHaveBeenCalledWith("start", null);
  });

  it("다른 장에 속한 그림 주소는 그림 없이 그 장만 보여 준다", () => {
    const { props } = setup({ chapterId: "start", figureId: "finger-colors" });
    expect(props.onNavigate).toHaveBeenCalledWith("start", null);
  });

  it("장 끝의 '앱에서 해 보기' 버튼이 동작 정보를 넘긴다", () => {
    const { props } = setup({ chapterId: "quiz", mode: "explore" });
    fireEvent.click(screen.getByRole("button", { name: /퀴즈 모드로 가기/ }));
    expect(props.onAction).toHaveBeenCalledWith({ type: "mode", mode: "quiz" });
  });

  it("좁은 화면: 차례 서랍이 열리면 본문이 비활성화되고, Esc는 서랍만 닫는다", () => {
    const { props } = setup();
    expect(screen.queryByRole("navigation", { name: "매뉴얼 차례" })).toBeNull();
    const toggle = screen.getByRole("button", { name: "차례 열기" });
    fireEvent.click(toggle);
    const toc = screen.getByRole("navigation", { name: "매뉴얼 차례" });
    expect(within(toc).getByRole("link", { name: /1장 시작하기/ })).toHaveAttribute("aria-current", "page");
    expect(document.querySelector(".manual-scroll")).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "차례 닫기", hidden: false, expanded: true })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("navigation", { name: "매뉴얼 차례" })).toBeNull();
    expect(document.querySelector(".manual-scroll")).not.toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "차례 열기" })).toHaveFocus();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("차례에서 장을 고르면 이동하고 서랍이 닫힌다", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "차례 열기" }));
    fireEvent.click(within(screen.getByRole("navigation", { name: "매뉴얼 차례" })).getByRole("link", { name: /9장 연습곡/ }));
    expect(props.onNavigate).toHaveBeenCalledWith("song", null);
    expect(screen.queryByRole("navigation", { name: "매뉴얼 차례" })).toBeNull();
  });

  it("그림 찾아보기: 그림 80개가 번호와 함께 나열되고, 고르면 그 그림으로 이동한다", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: /그림 찾아보기, 그림 80개/ }));
    const toc = screen.getByRole("navigation", { name: "매뉴얼 차례" });
    expect(within(toc).getByRole("tab", { name: /그림 찾아보기/ })).toHaveAttribute("aria-selected", "true");
    const links = within(toc).getAllByRole("link");
    expect(links).toHaveLength(ALL_FIGURES.length);
    expect(links[0]).toHaveTextContent("그림 1-1");
    const colors = within(toc).getByRole("link", { name: /그림 3-\d+\s*손가락 색/ });
    fireEvent.click(colors);
    expect(props.onNavigate).toHaveBeenCalledWith("fingers", expect.any(String));
  });

  it("차례 탭은 화살표 키로 옮겨 다닌다", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "차례 열기" }));
    const chapters = screen.getByRole("tab", { name: "차례" });
    fireEvent.keyDown(chapters, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: /그림 찾아보기/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tab", { name: /그림 찾아보기/ }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "차례" })).toHaveAttribute("aria-selected", "true");
  });

  it("넓은 화면: 차례가 왼쪽에 늘 보이고 차례 열기 버튼은 없다", () => {
    mockMatchMedia(true);
    setup();
    expect(screen.getByRole("navigation", { name: "매뉴얼 차례" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "차례 열기" })).toBeNull();
    expect(document.querySelector(".manual-scrim")).toBeNull();
  });

  it("Tab 키는 창 밖으로 나가지 않고 한 바퀴 돈다", () => {
    setup({ chapterId: "board" });
    const dialog = screen.getByRole("dialog");
    const buttons = [...dialog.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
    const last = buttons[buttons.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(buttons[0], { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("13개 장이 모두 그려지고, 장마다 정해진 수의 그림이 번호와 함께 들어 있다", () => {
    let total = 0;
    for (const chapter of CHAPTERS) {
      cleanup();
      setup({ chapterId: chapter.id });
      const figures = [...document.querySelectorAll<HTMLElement>("figure.mf-fig")];
      expect(figures, chapter.id).toHaveLength(figureIds(chapter).length);
      figures.forEach((figure, index) => {
        const art = figure.querySelector('[role="img"]');
        expect(art, `${chapter.id} 그림 ${index + 1}`).not.toBeNull();
        expect(art!.getAttribute("aria-label"), chapter.id).toMatch(new RegExp(`^그림 ${chapter.no}-${index + 1}\\. `));
        expect(figure.querySelector("figcaption"), chapter.id).not.toBeNull();
      });
      expect(screen.getByRole("heading", { level: 1, name: chapter.title })).toBeInTheDocument();
      total += figures.length;
    }
    expect(total).toBe(ALL_FIGURES.length);
  });

  it("그림 주소로 열면 그 그림으로 스크롤하고 포커스를 준다", async () => {
    vi.useFakeTimers();
    try {
      setup({ chapterId: "fingers", figureId: "finger-colors" });
      const figure = document.getElementById("fig-finger-colors")!;
      expect(figure).toHaveFocus();
      expect(figure).toHaveClass("is-flash");
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(1600);
      });
      expect(figure).not.toHaveClass("is-flash");
    } finally {
      vi.useRealTimers();
    }
  });

  it("본문 안의 [n장](chapter:…) 링크가 실제 장 주소를 가리킨다", () => {
    setup({ chapterId: "start" });
    const inline = [...document.querySelectorAll<HTMLAnchorElement>("article a.manual-link")];
    expect(inline.length).toBeGreaterThan(0);
    for (const link of inline) expect(link.getAttribute("href"), link.textContent ?? "").toMatch(/^#manual\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
  });
});
