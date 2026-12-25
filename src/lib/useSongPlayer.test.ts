import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSongPlayer } from "./useSongPlayer";

const NOTES = ["a", "b", "c", "d", "e", "f"] as const;
const BEAT_90 = 60000 / 90;

function setup(bpm = 90) {
  const played: Array<[string, number]> = [];
  const hook = renderHook(
    ({ bpm: b }) => useSongPlayer({ notes: NOTES, beatsOf: () => 1, bpm: b, onNote: (n, i) => played.push([n, i]) }),
    { initialProps: { bpm } }
  );
  return { hook, played };
}

describe("useSongPlayer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("plays notes one beat apart", () => {
    const { hook, played } = setup();
    act(() => hook.result.current.play());
    act(() => vi.advanceTimersByTime(BEAT_90 * 2 + 10));
    expect(played.map(([, i]) => i)).toEqual([0, 1, 2]);
    expect(hook.result.current.index).toBe(2);
    expect(hook.result.current.playing).toBe(true);
  });

  it("[A2] stop then play within a beat restarts once — the old run never plays again", () => {
    const { hook, played } = setup();
    act(() => hook.result.current.play());
    act(() => vi.advanceTimersByTime(BEAT_90 * 2 + 10)); // 0,1,2
    act(() => hook.result.current.stop());
    act(() => vi.advanceTimersByTime(100));
    played.length = 0;
    act(() => hook.result.current.play());
    act(() => vi.advanceTimersByTime(BEAT_90 * 3 + 10));
    expect(played.map(([, i]) => i)).toEqual([0, 1, 2, 3]);
  });

  it("[A2] stops by itself when unmounted", () => {
    const { hook, played } = setup();
    act(() => hook.result.current.play());
    hook.unmount();
    played.length = 0;
    vi.advanceTimersByTime(BEAT_90 * 4);
    expect(played).toEqual([]);
  });

  it("[B5] a tempo change applies from the next note", () => {
    const { hook, played } = setup(60);
    act(() => hook.result.current.play()); // 0 at t=0, next after 1000ms
    hook.rerender({ bpm: 120 });
    act(() => vi.advanceTimersByTime(1000)); // 1 at t=1000 (already scheduled with 60), next after 500ms
    act(() => vi.advanceTimersByTime(500)); // 2 at t=1500
    expect(played.map(([, i]) => i)).toEqual([0, 1, 2]);
  });

  it("ends after the last note", () => {
    const { hook } = setup();
    act(() => hook.result.current.play());
    act(() => vi.advanceTimersByTime(BEAT_90 * NOTES.length + 10));
    expect(hook.result.current.playing).toBe(false);
    expect(hook.result.current.index).toBe(NOTES.length - 1);
  });

  it("tells each note what follows by itself, but not when stepping", () => {
    const following: Array<string | undefined> = [];
    const hook = renderHook(() => useSongPlayer({ notes: NOTES, beatsOf: () => 1, bpm: 90, onNote: (_, __, ___, next) => following.push(next) }));
    act(() => hook.result.current.play());
    act(() => vi.advanceTimersByTime(BEAT_90 * NOTES.length + 10));
    expect(following).toEqual(["b", "c", "d", "e", "f", undefined]);
    act(() => hook.result.current.stepOnce());
    expect(following[6]).toBeUndefined();
  });

  it("step plays the next note and stops playback", () => {
    const { hook, played } = setup();
    act(() => hook.result.current.play());
    act(() => hook.result.current.stepOnce());
    expect(hook.result.current.playing).toBe(false);
    expect(played.map(([, i]) => i)).toEqual([0, 1]);
    act(() => vi.advanceTimersByTime(BEAT_90 * 3));
    expect(played.map(([, i]) => i)).toEqual([0, 1]);
  });

  it("waits for the lead-in before the first note, and stop during the lead-in cancels it", () => {
    const played: number[] = [];
    const leadIns: number[] = [];
    const hook = renderHook(
      ({ leadInMs }) => useSongPlayer({ notes: NOTES, beatsOf: () => 1, bpm: 90, onNote: (_, i) => played.push(i), leadInMs, onLeadIn: (ms) => leadIns.push(ms) }),
      { initialProps: { leadInMs: 450 } }
    );
    act(() => hook.result.current.play());
    expect(hook.result.current.playing).toBe(true);
    expect(leadIns).toEqual([450]);
    act(() => vi.advanceTimersByTime(440));
    expect(played).toEqual([]);
    act(() => vi.advanceTimersByTime(20));
    expect(played).toEqual([0]);

    act(() => hook.result.current.play());
    expect(hook.result.current.index).toBe(-1); // 다시 시작하면 준비하는 동안 앞 자리를 켜 두지 않는다
    act(() => hook.result.current.stop());
    act(() => vi.advanceTimersByTime(BEAT_90 * 3));
    expect(played).toEqual([0]);

    hook.rerender({ leadInMs: 0 });
    act(() => hook.result.current.play());
    expect(played).toEqual([0, 0]); // 준비 시간이 없으면 예전처럼 바로 시작한다
    expect(leadIns).toHaveLength(2);
  });

  it("keeps the beat when timers fire late, and does not rush after a long pause", () => {
    let clock = 1000;
    let fire = () => undefined as void;
    const delays: number[] = [];
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.spyOn(window, "setTimeout").mockImplementation(((run: () => void, ms: number) => {
      delays.push(ms);
      fire = run;
      return delays.length;
    }) as never);
    const dues: number[] = [];
    const hook = renderHook(() => useSongPlayer({ notes: NOTES, beatsOf: () => 1, bpm: 60, onNote: (_, __, due) => dues.push(due) }));
    act(() => hook.result.current.play());
    clock = 2060; // 화면을 그리느라 60ms 늦게 불렸다
    act(() => fire());
    clock = 3045;
    act(() => fire());
    expect(dues).toEqual([1000, 2000, 3000]); // 늦은 때가 아니라 원래 낼 때에서 센다
    expect(delays).toEqual([1000, 940, 955]);
    clock = 9000; // 다른 창에 다녀왔다
    act(() => fire());
    expect(dues[3]).toBe(9000);
    expect(delays[3]).toBe(1000);
    vi.restoreAllMocks();
  });
});
