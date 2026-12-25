import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_OPTIONS, loadSettings, MAX_BPM, MIN_BPM, sanitizeSettings } from "./storage";

const SETTINGS_KEY = "fiddle-tap-settings-v1";

afterEach(() => {
  window.localStorage.clear();
});

describe("storage settings validation", () => {
  it("저장값이 없거나 깨진 JSON이면 기본값을 돌려준다", () => {
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
    window.localStorage.setItem(SETTINGS_KEY, "{broken");
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
    for (const raw of ["null", "123", "[]", '"hello"']) {
      window.localStorage.setItem(SETTINGS_KEY, raw);
      expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
    }
  });

  it("bpm이 범위를 벗어나거나 숫자가 아니면 클램핑하거나 기본값으로 돌린다", () => {
    expect(sanitizeSettings({ bpm: 0 }).bpm).toBe(MIN_BPM);
    expect(sanitizeSettings({ bpm: -5 }).bpm).toBe(MIN_BPM);
    expect(sanitizeSettings({ bpm: 999 }).bpm).toBe(MAX_BPM);
    expect(sanitizeSettings({ bpm: 84.6 }).bpm).toBe(85);
    expect(sanitizeSettings({ bpm: "fast" }).bpm).toBe(DEFAULT_OPTIONS.bpm);
    expect(sanitizeSettings({ bpm: null }).bpm).toBe(DEFAULT_OPTIONS.bpm);
    expect(sanitizeSettings({ bpm: Number.NaN }).bpm).toBe(DEFAULT_OPTIONS.bpm);
  });

  it("잘못된 필드만 기본값으로 되돌리고 유효한 설정은 유지한다", () => {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        showSolfege: false,
        darkMode: "yes",
        accidental: "double-sharp",
        leftHanded: true,
        bpm: 100
      })
    );

    expect(loadSettings()).toEqual({
      ...DEFAULT_OPTIONS,
      showSolfege: false,
      darkMode: DEFAULT_OPTIONS.darkMode,
      accidental: DEFAULT_OPTIONS.accidental,
      leftHanded: true,
      bpm: 100
    });
  });
});
