import type { AccidentalMode, DisplayOptions } from "./music/violinData";

const SETTINGS_KEY = "fiddle-tap-settings-v1";
const ONBOARDING_KEY = "fiddle-tap-onboarding-v1";

export const MIN_BPM = 50;
export const MAX_BPM = 120;

export const DEFAULT_OPTIONS: DisplayOptions = {
  showSolfege: true,
  showNoteName: true,
  showFinger: true,
  includeChromatic: false,
  soundOn: true,
  haptics: true,
  leftHanded: false,
  accidental: "sharp",
  darkMode: false,
  bpm: 90
};

function readBool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function readAccidental(value: unknown, fallback: AccidentalMode): AccidentalMode {
  return value === "sharp" || value === "flat" ? value : fallback;
}

function readBpm(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
}

export function sanitizeSettings(raw: unknown): DisplayOptions {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return DEFAULT_OPTIONS;
  const input = raw as Record<string, unknown>;
  return {
    showSolfege: readBool(input.showSolfege, DEFAULT_OPTIONS.showSolfege),
    showNoteName: readBool(input.showNoteName, DEFAULT_OPTIONS.showNoteName),
    showFinger: readBool(input.showFinger, DEFAULT_OPTIONS.showFinger),
    includeChromatic: readBool(input.includeChromatic, DEFAULT_OPTIONS.includeChromatic),
    soundOn: readBool(input.soundOn, DEFAULT_OPTIONS.soundOn),
    haptics: readBool(input.haptics, DEFAULT_OPTIONS.haptics),
    leftHanded: readBool(input.leftHanded, DEFAULT_OPTIONS.leftHanded),
    accidental: readAccidental(input.accidental, DEFAULT_OPTIONS.accidental),
    darkMode: readBool(input.darkMode, DEFAULT_OPTIONS.darkMode),
    bpm: readBpm(input.bpm, DEFAULT_OPTIONS.bpm)
  };
}

export function loadSettings(): DisplayOptions {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? sanitizeSettings(JSON.parse(raw)) : DEFAULT_OPTIONS;
  } catch {
    return DEFAULT_OPTIONS;
  }
}

export function saveSettings(options: DisplayOptions) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(options));
  } catch {
    // Storage can fail in private mode. The app should keep teaching.
  }
}

export function hasSeenOnboarding() {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === "seen";
  } catch {
    return false;
  }
}

export function markOnboardingSeen() {
  try {
    window.localStorage.setItem(ONBOARDING_KEY, "seen");
  } catch {
    // Ignore persistence failure.
  }
}
