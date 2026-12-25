import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { manualHash, parseManualHash, useManualRoute } from "./useManualRoute";

describe("parseManualHash / manualHash", () => {
  it("#manual 로 시작하는 주소만 매뉴얼이 열린 상태로 읽는다", () => {
    expect(parseManualHash("")).toEqual({ open: false, chapterId: null, figureId: null });
    expect(parseManualHash("#other")).toMatchObject({ open: false });
    expect(parseManualHash("#manuals")).toMatchObject({ open: false });
    expect(parseManualHash("#manual")).toEqual({ open: true, chapterId: null, figureId: null });
    expect(parseManualHash("#manual/quiz")).toEqual({ open: true, chapterId: "quiz", figureId: null });
    expect(parseManualHash("#manual/fingers/finger-colors")).toEqual({ open: true, chapterId: "fingers", figureId: "finger-colors" });
  });

  it("깨진 퍼센트 표기나 빈 칸은 없는 값으로 읽고 오류를 내지 않는다", () => {
    expect(parseManualHash("#manual/%E0%A4%A")).toEqual({ open: true, chapterId: null, figureId: null });
    expect(parseManualHash("#manual//finger-colors")).toEqual({ open: true, chapterId: null, figureId: "finger-colors" });
  });

  it("주소를 만들고 다시 읽으면 같은 값이 나온다", () => {
    expect(manualHash()).toBe("#manual");
    expect(manualHash("quiz")).toBe("#manual/quiz");
    expect(manualHash("fingers", "finger-colors")).toBe("#manual/fingers/finger-colors");
    expect(manualHash(null, "finger-colors")).toBe("#manual");
    for (const [chapter, figure] of [["start", null], ["fingers", "finger-colors"], ["a b", "c/d"]] as const) {
      expect(parseManualHash(manualHash(chapter, figure))).toEqual({ open: true, chapterId: chapter, figureId: figure });
    }
  });
});

describe("useManualRoute", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("열면 기록을 하나 쌓고 주소에 #manual/<장>을 적는다", () => {
    const before = window.history.length;
    const { result } = renderHook(() => useManualRoute());
    expect(result.current.open).toBe(false);
    act(() => result.current.openManual("board"));
    expect(result.current).toMatchObject({ open: true, chapterId: "board", figureId: null });
    expect(window.location.hash).toBe("#manual/board");
    expect(window.history.length).toBe(before + 1);
    expect(window.history.state).toEqual({ manual: true });
  });

  it("이미 열려 있을 때 다시 열거나 장을 옮겨도 기록을 더 쌓지 않는다", () => {
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.openManual("start"));
    const length = window.history.length;
    act(() => result.current.openManual("quiz"));
    act(() => result.current.goTo("song", "song-score"));
    expect(window.history.length).toBe(length);
    expect(window.location.hash).toBe("#manual/song/song-score");
    expect(result.current).toMatchObject({ open: true, chapterId: "song", figureId: "song-score" });
  });

  it("장을 주지 않고 열면 마지막으로 읽던 장으로 열린다", () => {
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.openManual("start"));
    act(() => result.current.goTo("options"));
    act(() => result.current.closeManual());
    return waitFor(() => expect(window.location.hash).toBe("")).then(() => {
      act(() => result.current.openManual());
      expect(window.location.hash).toBe("#manual/options");
    });
  });

  it("버튼으로 열었다면 닫을 때 뒤로 가서 기록을 되돌린다", async () => {
    const before = window.history.length;
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.openManual("start"));
    expect(window.history.length).toBe(before + 1);
    act(() => result.current.closeManual());
    expect(result.current.open).toBe(false);
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(result.current.open).toBe(false);
  });

  it("주소로 바로 들어온 경우에는 기록을 건드리지 않고 #manual만 지운다", () => {
    window.history.replaceState(null, "", "/#manual/quiz");
    const length = window.history.length;
    const { result } = renderHook(() => useManualRoute());
    expect(result.current).toMatchObject({ open: true, chapterId: "quiz" });
    act(() => result.current.closeManual());
    expect(result.current.open).toBe(false);
    expect(window.location.hash).toBe("");
    expect(window.history.length).toBe(length);
  });

  it("주소가 바뀌면(뒤로·앞으로·직접 수정) 열림 상태가 따라간다", async () => {
    const { result } = renderHook(() => useManualRoute());
    act(() => {
      window.history.pushState(null, "", "/#manual/notes");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(result.current).toMatchObject({ open: true, chapterId: "notes" });
    act(() => {
      window.history.pushState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(result.current.open).toBe(false);
  });

  it("주소로 바로 들어온 뒤 장을 옮겨도 닫을 때 history.back을 호출하지 않고 #manual만 지운다", () => {
    window.history.replaceState(null, "", "/#manual/quiz");
    const back = vi.spyOn(window.history, "back");
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.goTo("song"));
    expect(window.location.hash).toBe("#manual/song");
    expect(window.history.state).toBeNull();
    act(() => result.current.closeManual());
    expect(back).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
    expect(window.location.hash).toBe("");
    back.mockRestore();
  });

  it("#manual 주소로 바로 들어와 1장으로 보정된 뒤에도 닫을 때 history.back을 호출하지 않는다", () => {
    window.history.replaceState(null, "", "/#manual");
    const back = vi.spyOn(window.history, "back");
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.goTo("start", null));
    expect(window.location.hash).toBe("#manual/start");
    expect(window.history.state).toBeNull();
    act(() => result.current.closeManual());
    expect(back).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
    expect(window.location.hash).toBe("");
    back.mockRestore();
  });

  it("버튼으로 연 뒤 장을 옮겨도 기록 표시가 유지되어 닫을 때 history.back을 호출한다", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    const { result } = renderHook(() => useManualRoute());
    act(() => result.current.openManual("start"));
    act(() => result.current.goTo("song"));
    expect(window.history.state).toEqual({ manual: true });
    act(() => result.current.closeManual());
    expect(back).toHaveBeenCalledTimes(1);
    expect(result.current.open).toBe(false);
    back.mockRestore();
  });
});
