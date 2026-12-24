import { beforeEach, describe, expect, it, vi } from "vitest";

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

describe("audio playBowed / stopBowed", () => {
  const triggerAttackRelease = vi.fn();
  const triggerRelease = vi.fn();
  const envelopeGetValueAtTime = vi.fn(() => 0.8);
  const envelopeCancel = vi.fn();
  const filterEnvelopeCancel = vi.fn();
  const oscillatorStop = vi.fn();
  let startGate: Deferred<void>;
  let currentTime = 1.5;

  beforeEach(() => {
    vi.resetModules();
    triggerAttackRelease.mockClear();
    triggerRelease.mockClear();
    envelopeGetValueAtTime.mockReset().mockReturnValue(0.8);
    envelopeCancel.mockClear();
    filterEnvelopeCancel.mockClear();
    oscillatorStop.mockClear();
    startGate = createDeferred<void>();
    currentTime = 1.5;

    vi.doMock("tone", () => {
      class MockMonoSynth {
        envelope = {
          getValueAtTime: envelopeGetValueAtTime,
          cancel: envelopeCancel
        };
        filterEnvelope = {
          cancel: filterEnvelopeCancel
        };
        oscillator = {
          stop: oscillatorStop
        };
        toDestination() {
          return this;
        }
        triggerAttackRelease = triggerAttackRelease;
        triggerRelease = triggerRelease;
      }
      class MockFMSynth {
        toDestination() {
          return this;
        }
        triggerAttackRelease = vi.fn();
      }
      return {
        MonoSynth: MockMonoSynth,
        FMSynth: MockFMSynth,
        getContext: () => ({
          state: "suspended",
          currentTime,
          rawContext: { baseLatency: 0 }
        }),
        start: () => startGate.promise,
        now: () => currentTime + 0.1
      };
    });
  });

  it("ensureTone 대기 중 stopBowed가 불리면 예약을 취소하고 null을 돌려준다", async () => {
    const audio = await import("./audio");
    const pending = audio.playBowed("A4", 0.9, true);
    audio.stopBowed();
    startGate.resolve();

    await expect(pending).resolves.toBeNull();
    expect(triggerAttackRelease).not.toHaveBeenCalled();
  });

  it("ensureTone 대기 중 연달아 playBowed를 부르면 마지막 음만 예약한다", async () => {
    const audio = await import("./audio");
    const first = audio.playBowed("A4", 0.9, true);
    const second = audio.playBowed("E5", 0.9, true);
    startGate.resolve();

    const [firstAt, secondAt] = await Promise.all([first, second]);
    expect(firstAt).toBeNull();
    expect(typeof secondAt).toBe("number");
    expect(triggerAttackRelease).toHaveBeenCalledTimes(1);
    expect(triggerAttackRelease).toHaveBeenCalledWith("E5", 0.9, expect.any(Number));
  });

  it("소리가 이미 나는 중 stopBowed를 부르면 현재 시각으로 triggerRelease를 호출한다", async () => {
    const audio = await import("./audio");
    envelopeGetValueAtTime.mockReturnValue(0.8);
    startGate.resolve();
    const at = await audio.playBowed("A4", 0.9, true);
    expect(typeof at).toBe("number");
    expect(triggerAttackRelease).toHaveBeenCalledTimes(1);

    currentTime = 2.25;
    audio.stopBowed();
    expect(triggerRelease).toHaveBeenCalledWith(2.25);
    expect(envelopeCancel).not.toHaveBeenCalled();
    expect(filterEnvelopeCancel).not.toHaveBeenCalled();
    expect(oscillatorStop).not.toHaveBeenCalled();
  });

  it("아직 시작 전인 예약 음에 stopBowed를 부르면 envelope와 oscillator를 즉시 취소한다", async () => {
    const audio = await import("./audio");
    envelopeGetValueAtTime.mockReturnValue(0);
    startGate.resolve();
    await audio.playBowed("A4", 0.9, true);

    currentTime = 1.52;
    audio.stopBowed();
    expect(envelopeCancel).toHaveBeenCalledWith(1.52);
    expect(filterEnvelopeCancel).toHaveBeenCalledWith(1.52);
    expect(oscillatorStop).toHaveBeenCalledWith(1.52);
    expect(triggerRelease).not.toHaveBeenCalled();
  });
});
