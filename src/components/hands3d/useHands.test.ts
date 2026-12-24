import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNote } from "../../lib/music/violinData";
import type { HandsHandle } from "./HandsHost";
import { useHands } from "./useHands";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const mockPlayBowed = vi.fn();
const mockStopBowed = vi.fn();
const mockUnlockAudio = vi.fn();

vi.mock("../../lib/audio", () => ({
  playBowed: (...args: unknown[]) => mockPlayBowed(...args),
  stopBowed: (...args: unknown[]) => mockStopBowed(...args),
  unlockAudio: (...args: unknown[]) => mockUnlockAudio(...args)
}));

function makeHandle(): HandsHandle {
  return {
    play: vi.fn(() => 1 as const),
    prepare: vi.fn(),
    point: vi.fn(),
    rest: vi.fn(),
    neutral: vi.fn()
  };
}

describe("useHands bowNote race condition", () => {
  beforeEach(() => {
    mockPlayBowed.mockReset();
    mockStopBowed.mockReset();
    mockUnlockAudio.mockReset();
  });

  it("playBowed 대기 중 quiet를 부르면 뒤늦게 도착한 응답으로 손을 움직이지 않는다", async () => {
    const deferred = createDeferred<number | null>();
    mockPlayBowed.mockReturnValue(deferred.promise);
    const { result } = renderHook(() => useHands(true));
    const handle = makeHandle();
    result.current.handle.current = handle;

    let task!: Promise<void>;
    act(() => {
      task = result.current.bowNote(getNote("A", "2"));
      result.current.quiet();
    });

    await act(async () => {
      deferred.resolve(1234);
      await task;
    });

    expect(handle.rest).toHaveBeenCalledTimes(1);
    expect(handle.play).not.toHaveBeenCalled();
    expect(result.current.bow).toBeNull();
  });

  it("playBowed 대기 중 hide를 부르면 뒤늦게 도착한 응답으로 손을 움직이지 않는다", async () => {
    const deferred = createDeferred<number | null>();
    mockPlayBowed.mockReturnValue(deferred.promise);
    const { result } = renderHook(() => useHands(true));
    const handle = makeHandle();
    result.current.handle.current = handle;

    let task!: Promise<void>;
    act(() => {
      task = result.current.bowNote(getNote("A", "2"));
      result.current.hide();
    });

    await act(async () => {
      deferred.resolve(1234);
      await task;
    });

    expect(handle.play).not.toHaveBeenCalled();
    expect(result.current.bow).toBeNull();
  });

  it("bowNote를 두 번 연달아 부르면 먼저 보낸 오래된 응답은 무시한다", async () => {
    const first = createDeferred<number | null>();
    const second = createDeferred<number | null>();
    mockPlayBowed.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useHands(true));
    const handle = makeHandle();
    result.current.handle.current = handle;

    let task1!: Promise<void>;
    let task2!: Promise<void>;
    act(() => {
      task1 = result.current.bowNote(getNote("G", "1"));
      task2 = result.current.bowNote(getNote("E", "2"));
    });

    await act(async () => {
      first.resolve(1000);
      await task1;
    });
    expect(handle.play).not.toHaveBeenCalled();

    await act(async () => {
      second.resolve(2000);
      await task2;
    });
    expect(handle.play).toHaveBeenCalledTimes(1);
    expect(handle.play).toHaveBeenCalledWith(expect.objectContaining({ key: "E:2", at: 2000 }));
  });
});
