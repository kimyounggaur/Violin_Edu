import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("App shell", () => {
  it("renders the mobile-first violin learning shell", () => {
    render(<App />);

    expect(screen.getByRole("banner")).toHaveTextContent("운지 마스터");
    expect(screen.getByLabelText("선택한 음")).toHaveTextContent("A4");
    expect(screen.getByRole("tab", { name: "탐색" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "계이름" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "퀴즈" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "연습곡" })).toBeInTheDocument();
  });
});

describe("온라인 매뉴얼 버튼", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  beforeEach(() => {
    window.localStorage.setItem("fiddle-tap-onboarding-v1", "seen");
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  const openDialog = () => screen.findByRole("dialog", { name: "온라인 매뉴얼" }, { timeout: 15000 });

  it("상단 헤더에 있고, 소리·설정 버튼보다 앞에 놓인다", () => {
    render(<App />);
    const banner = screen.getByRole("banner");
    const buttons = within(banner).getAllByRole("button");
    const manual = within(banner).getByRole("button", { name: "온라인 매뉴얼 열기" });
    expect(manual).toHaveAttribute("aria-haspopup", "dialog");
    expect(manual).toHaveTextContent("매뉴얼");
    expect(buttons[0]).toBe(manual);
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it("누르면 매뉴얼 창이 열리고, 닫으면 그 버튼으로 돌아온다", async () => {
    render(<App />);
    const button = screen.getByRole("button", { name: "온라인 매뉴얼 열기" });
    button.focus();
    fireEvent.click(button);
    const dialog = await openDialog();
    expect(within(dialog).getByRole("heading", { level: 1, name: "시작하기" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#manual/start");
    fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "온라인 매뉴얼" })).toBeNull());
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(screen.getByRole("button", { name: "온라인 매뉴얼 열기" })).toHaveFocus();
  }, 30000);

  it("주소에 #manual/<장>이 있으면 처음부터 그 장으로 열린다", async () => {
    window.history.replaceState(null, "", "/#manual/quiz");
    render(<App />);
    const dialog = await openDialog();
    expect(within(dialog).getByRole("heading", { level: 1, name: "퀴즈 모드" })).toBeInTheDocument();
  }, 30000);

  it("'앱에서 해 보기' 버튼은 매뉴얼을 닫고 그 모드로 바꿔 준다", async () => {
    window.history.replaceState(null, "", "/#manual/quiz");
    render(<App />);
    const dialog = await openDialog();
    expect(screen.getByRole("tab", { name: "탐색", hidden: true })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(within(dialog).getByRole("button", { name: /퀴즈 모드로 가기/ }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "온라인 매뉴얼" })).toBeNull());
    expect(screen.getByRole("tab", { name: "퀴즈" })).toHaveAttribute("aria-selected", "true");
  }, 30000);

  it("'앱에서 해 보기'가 설정 시트를 열 수도 있다", async () => {
    window.history.replaceState(null, "", "/#manual/sound");
    render(<App />);
    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: /설정/ }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "온라인 매뉴얼" })).toBeNull());
    expect(screen.getByRole("dialog", { name: /옵션|설정/ })).toBeInTheDocument();
  }, 30000);
});
