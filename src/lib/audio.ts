let toneModule: typeof import("tone") | null = null;
let loading: Promise<typeof import("tone")> | null = null;
let synth: import("tone").FMSynth | null = null;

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

async function ensureSynth() {
  if (!toneModule) {
    toneModule = await preloadAudio();
  }

  if (toneModule.getContext().state !== "running") {
    await toneModule.start();
  }

  if (!synth) {
    synth = new toneModule.FMSynth({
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

export function vibrate(pattern: number | number[], enabled: boolean) {
  if (!enabled || !("vibrate" in navigator)) return;
  navigator.vibrate(pattern);
}
