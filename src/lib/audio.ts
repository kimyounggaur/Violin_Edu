let toneModule: typeof import("tone") | null = null;
let loading: Promise<typeof import("tone")> | null = null;
let synth: import("tone").FMSynth | null = null;
let bowSynth: import("tone").MonoSynth | null = null;
/** 마지막으로 예약한 활 소리의 시작(오디오 시각, 초). 뒤의 음이 이보다 앞에 예약되지 않게 한다 */
let lastBowStart = 0;
/** 활 소리 예약 세대 번호. 기다리는 동안 정지되거나 새 음이 요청되면 이전 예약을 버린다 */
let bowGeneration = 0;

/**
 * 소리 엔진(Tone.js)을 미리 불러 둔다. 첫 화면이 뜬 뒤 한가할 때 부른다.
 * 미리 불러 두면 첫 탭에서 기다림(await) 없이 바로 오디오를 켤 수 있다
 * (아이폰 Safari는 손가락 동작 안에서 바로 켜야 소리가 나는 경우가 있음 — 실기기 확인 필요).
 */
export function preloadAudio() {
  loading ??= import("tone").then((module) => {
    toneModule = module;
    return module;
  });
  return loading;
}

/** 소리 엔진을 불러 켠다. 이미 켜져 있으면 바로 돌려준다 */
async function ensureTone() {
  if (!toneModule) {
    toneModule = await preloadAudio();
  }

  if (toneModule.getContext().state !== "running") {
    await toneModule.start();
  }

  return toneModule;
}

async function ensureSynth() {
  const tone = await ensureTone();

  if (!synth) {
    synth = new tone.FMSynth({
      harmonicity: 1.08,
      modulationIndex: 2.2,
      envelope: {
        attack: 0.018,
        decay: 0.16,
        sustain: 0.28,
        release: 0.5
      },
      modulationEnvelope: {
        attack: 0.02,
        decay: 0.2,
        sustain: 0.12,
        release: 0.35
      }
    }).toDestination();
  }

  return synth;
}

export async function playPitch(noteName: string, enabled: boolean) {
  if (!enabled) return;

  try {
    const unlockedSynth = await ensureSynth();
    unlockedSynth.triggerAttackRelease(noteName, "8n");
  } catch (error) {
    console.warn("Audio playback failed", error);
  }
}

/** 소리를 끈 채로 볼 때 손이 준비하는 시간(ms). 소리가 있을 때 예약 때문에 생기는 여유와 비슷하게 둔다 */
export const SILENT_LEAD_MS = 110;

/** 소리는 여유(Tone.js 기본 100ms)를 두고 예약한다. 박자보다 늦게 불리면 그 여유 안에서 이만큼까지 당긴다(ms) */
const MAX_CATCH_UP_MS = 85;

/** 손가락 동작 안에서 부르면, 다음 음부터 기다림 없이 소리가 난다 */
export function unlockAudio() {
  void ensureTone().catch(() => undefined);
}

/** 소리가 스피커까지 가는 데 걸리는 시간(초). 기기가 알려 주지 않으면 0으로 본다 */
function outputDelay(tone: typeof import("tone")) {
  // Tone.js 가 감싼 오디오 문맥에는 outputLatency 가 없어서 안쪽의 진짜 문맥에서 읽는다
  const raw = tone.getContext().rawContext as unknown as { baseLatency?: number; _nativeContext?: AudioContext };
  const seconds = raw._nativeContext?.outputLatency || raw.baseLatency || 0;
  return Math.min(0.3, Math.max(0, seconds));
}

/**
 * 활로 켜는 소리: 음 길이만큼 이어진다(3D 손이 활을 긋는 동안 난다).
 * 돌려주는 값은 그 소리가 귀에 들리기 시작하는 때(performance.now 기준 ms)다. 손과 활이 이 시각에 맞춰 움직인다.
 * due(원래 내야 할 때)를 주면, 화면을 그리느라 늦게 불린 만큼 소리를 당겨 예약해서 박자가 흔들리지 않는다.
 */
export async function playBowed(noteName: string, seconds: number, enabled: boolean, due?: number): Promise<number | null> {
  const gen = ++bowGeneration;
  const lateness = () => (due === undefined ? 0 : Math.min(MAX_CATCH_UP_MS, Math.max(0, performance.now() - due)));
  if (!enabled) return performance.now() - lateness() + SILENT_LEAD_MS;

  try {
    const tone = await ensureTone();
    if (gen !== bowGeneration) return null;
    bowSynth ??= new tone.MonoSynth({
      volume: -15,
      oscillator: { type: "sawtooth" },
      filter: { type: "lowpass", rolloff: -12, Q: 0.7 },
      envelope: { attack: 0.055, decay: 0.12, sustain: 0.88, release: 0.12 },
      filterEnvelope: { attack: 0.08, decay: 0.2, sustain: 0.75, release: 0.2, baseFrequency: 700, octaves: 2 }
    }).toDestination();
    const start = Math.max(tone.now() - lateness() / 1000, lastBowStart + 0.02);
    lastBowStart = start;
    bowSynth.triggerAttackRelease(noteName, seconds, start);
    return performance.now() + (start - tone.getContext().currentTime + outputDelay(tone)) * 1000;
  } catch (error) {
    if (gen !== bowGeneration) return null;
    console.warn("Audio playback failed", error);
    return performance.now() - lateness() + SILENT_LEAD_MS;
  }
}

/** 이어지고 있는 활 소리를 바로 멈춘다 */
export function stopBowed() {
  bowGeneration += 1;
  if (!bowSynth || !toneModule) return;
  const now = toneModule.getContext().currentTime;
  if (bowSynth.envelope.getValueAtTime(now) <= 0) {
    bowSynth.envelope.cancel(now);
    bowSynth.filterEnvelope.cancel(now);
    bowSynth.oscillator.stop(now);
  } else {
    bowSynth.triggerRelease(now);
  }
  lastBowStart = Math.max(lastBowStart, now);
}

export function vibrate(pattern: number | number[], enabled: boolean) {
  if (!enabled || !("vibrate" in navigator)) return;
  navigator.vibrate(pattern);
}
