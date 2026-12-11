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

  it("step plays the next note and stops playback", () => {
    const { hook, played } = setup();
    act(() => hook.result.current.play());
    act(() => hook.result.current.stepOnce());
    expect(hook.result.current.playing).toBe(false);
    expect(played.map(([, i]) => i)).toEqual([0, 1]);
    act(() => vi.advanceTimersByTime(BEAT_90 * 3));
    expect(played.map(([, i]) => i)).toEqual([0, 1]);
  });
});
