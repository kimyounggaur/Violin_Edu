import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { getNote } from "./lib/music/violinData";
import * as audio from "./lib/audio";
import * as quiz from "./lib/quiz";

vi.mock("./lib/audio", () => ({
  playPitch: vi.fn().mockResolvedValue(undefined),
  playBowed: vi.fn().mockResolvedValue(null),
  stopBowed: vi.fn(),
  unlockAudio: vi.fn(),
  preloadAudio: vi.fn().mockResolvedValue(undefined),
  vibrate: vi.fn()
}));

vi.mock("./lib/quiz", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./lib/quiz")>();
  return {
    ...actual,
    createQuizQuestion: vi.fn(actual.createQuizQuestion)
  };
});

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

describe("퀴즈 모드 지판 가림 및 탭 가드", () => {
  const mockCreateQuizQuestion = vi.mocked(quiz.createQuizQuestion);
  const mockPlayPitch = vi.mocked(audio.playPitch);
  const mockPlayBowed = vi.mocked(audio.playBowed);

  function mockWideLayout(wide: boolean) {
    window.matchMedia = ((query: string) => ({
      matches: wide,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false
    })) as unknown as typeof window.matchMedia;
  }

  beforeEach(() => {
    window.localStorage.setItem("fiddle-tap-onboarding-v1", "seen");
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    delete (window as { matchMedia?: unknown }).matchMedia;
    mockCreateQuizQuestion.mockReset();
  });

  it("문제를 푸는 동안 지판 마커와 aria-label에 계이름·음이름을 노출하지 않는다", () => {
    const target = getNote("A", "2");
    mockCreateQuizQuestion.mockReturnValue({
      kind: "nameByPos",
      target,
      prompt: "깜빡이는 자리의 계이름과 음이름을 골라 보세요.",
      choices: ["도# · C#5", "시 · B4", "레 · D5", "라 · A4"],
      answer: "도# · C#5"
    });

    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "퀴즈" }));

    const marker = screen.getByRole("button", { name: "A현 2번 손가락" });
    expect(marker).toHaveTextContent(/^2$/);
    expect(marker.getAttribute("aria-label")).toBe("A현 2번 손가락");
    expect(screen.getByRole("button", { name: "A현 개방현" })).toHaveTextContent(/^0$/);
  });

  it("nameByPos 문제에서는 지판 탭을 무시하고 넓은 화면에서도 선택한 음 카드를 숨긴다", () => {
    mockWideLayout(true);
    const target = getNote("A", "2");
    mockCreateQuizQuestion.mockReturnValue({
      kind: "nameByPos",
      target,
      prompt: "깜빡이는 자리의 계이름과 음이름을 골라 보세요.",
      choices: ["도# · C#5", "시 · B4", "레 · D5", "라 · A4"],
      answer: "도# · C#5"
    });

    render(<App />);
    expect(screen.getByLabelText("선택한 음")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "퀴즈" }));
    expect(screen.queryByLabelText("선택한 음")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "A현 2번 손가락" }));
    expect(mockPlayPitch).not.toHaveBeenCalled();
    expect(mockPlayBowed).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByLabelText("선택한 음")).toBeNull();
  });

  it("채점 직후(answered)에는 다른 지판 자리를 눌러도 소리나 상태가 바뀌지 않는다", () => {
    const target = getNote("A", "1");
    mockCreateQuizQuestion.mockReturnValue({
      kind: "findByName",
      target,
      prompt: "B4 자리를 찾아 눌러 보세요.",
      answer: target.key
    });

    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "퀴즈" }));

    fireEvent.click(screen.getByRole("button", { name: "G현 3번 손가락" }));
    expect(mockPlayPitch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("정답: A현 1번");

    mockPlayPitch.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^A현 1번 손가락/ }));
    expect(mockPlayPitch).not.toHaveBeenCalled();
    expect(mockPlayBowed).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("정답: A현 1번");
    expect(screen.getByText(/정답 0개/)).toBeInTheDocument();
  });
});

describe("온보딩 모달 및 모드 탭 접근성", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("첫 사용 안내가 열리면 시작하기 버튼에 포커스되고 Esc로 닫힌다", async () => {
    render(<App />);
    const dialog = screen.getByRole("dialog", { name: "첫 사용 안내" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "시작하기" })).toHaveFocus();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "첫 사용 안내" })).toBeNull());
    expect(window.localStorage.getItem("fiddle-tap-onboarding-v1")).toBe("seen");
  });

  it("첫 사용 안내는 바깥 배경을 누르면 닫힌다", async () => {
    render(<App />);
    const backdrop = document.querySelector<HTMLElement>(".modal-backdrop")!;
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "첫 사용 안내" })).toBeNull());
  });

  it("아래쪽 학습 모드 탭은 ArrowRight/ArrowLeft 키로 이동한다", () => {
    window.localStorage.setItem("fiddle-tap-onboarding-v1", "seen");
    render(<App />);

    const exploreTab = screen.getByRole("tab", { name: "탐색" });
    const solfegeTab = screen.getByRole("tab", { name: "계이름" });
    const songTab = screen.getByRole("tab", { name: "연습곡" });

    fireEvent.keyDown(exploreTab, { key: "ArrowRight" });
    expect(solfegeTab).toHaveAttribute("aria-selected", "true");
    expect(solfegeTab).toHaveFocus();

    fireEvent.keyDown(exploreTab, { key: "ArrowLeft" });
    expect(songTab).toHaveAttribute("aria-selected", "true");
    expect(songTab).toHaveFocus();
  });
});
