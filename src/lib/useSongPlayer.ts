import { useCallback, useEffect, useRef, useState } from "react";

export interface SongPlayerOptions<N> {
  notes: readonly N[];
  /** 그 음이 몇 박인지 */
  beatsOf: (note: N) => number;
  bpm: number;
  /**
   * 음을 낼 차례가 되었을 때(화면 강조·소리). due 는 원래 내야 할 때(performance.now 기준 ms)로, 실제로 불린 때보다 조금 이를 수 있다.
   * next 는 이어서 저절로 나올 음이다. 마지막 음이거나 한 음씩 들을 때는 없다
   */
  onNote: (note: N, index: number, due: number, next?: N) => void;
  /** 재생을 누른 뒤 첫 음까지의 준비 시간(ms). 3D 손이 활을 시작 자리로 옮기는 동안이다 */
  leadInMs?: number;
  /** 준비 시간이 시작될 때 */
  onLeadIn?: (ms: number) => void;
}

/** 이보다 늦었으면(다른 창에 다녀온 경우 등) 밀린 음을 몰아서 내지 않고 그때부터 다시 센다 */
const CATCH_UP_LIMIT_MS = 400;

/**
 * 연습곡 재생기.
 * - 재생·정지할 때마다 "회차 번호"를 올린다. 예약해 둔 다음 음은 자기 회차가 지금 회차일 때만 울린다.
 *   → 정지 후 곧바로 다시 재생해도 이전 회차의 예약은 버려진다(두 곡이 겹치지 않음).
 * - 박자는 타이머가 불린 때가 아니라 원래 낼 때에서 센다. 화면을 그리느라 타이머가 늦어도 그 지연이 쌓이지 않는다.
 * - 빠르기는 ref로 읽어서 재생 중에 바꾸면 다음 음부터 적용된다.
 * - 화면에서 사라지면(언마운트) 저절로 멈춘다.
 */
export function useSongPlayer<N>({ notes, beatsOf, bpm, onNote, leadInMs = 0, onLeadIn }: SongPlayerOptions<N>) {
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const run = useRef(0);
  const timer = useRef<number | null>(null);
  const indexRef = useRef(-1);
  const bpmRef = useRef(bpm);
  const onNoteRef = useRef(onNote);
  const beatsRef = useRef(beatsOf);
  const leadInRef = useRef({ ms: leadInMs, start: onLeadIn });
  bpmRef.current = bpm;
  onNoteRef.current = onNote;
  beatsRef.current = beatsOf;
  leadInRef.current = { ms: leadInMs, start: onLeadIn };

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const show = (i: number, due: number, next?: N) => {
    indexRef.current = i;
    setIndex(i);
    onNoteRef.current(notes[i], i, due, next);
  };

  const stop = useCallback(() => {
    run.current += 1;
    clearTimer();
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    run.current += 1;
    clearTimer();
    const myRun = run.current;
    setPlaying(true);
    const step = (i: number, planned: number) => {
      if (run.current !== myRun) return;
      if (i >= notes.length) {
        setPlaying(false);
        return;
      }
      const now = performance.now();
      const due = now - planned > CATCH_UP_LIMIT_MS ? now : planned;
      show(i, due, notes[i + 1]);
      const beatMs = 60000 / bpmRef.current;
      const next = due + beatMs * beatsRef.current(notes[i]);
      timer.current = window.setTimeout(() => step(i + 1, next), Math.max(0, next - now));
    };
    const { ms, start } = leadInRef.current;
    const first = performance.now() + Math.max(0, ms);
    if (ms <= 0) {
      step(0, first);
      return;
    }
    // 준비하는 동안은 아직 첫 음 전이다(앞 재생의 마지막 자리가 켜져 있지 않게)
    indexRef.current = -1;
    setIndex(-1);
    start?.(ms);
    timer.current = window.setTimeout(() => step(0, first), ms);
  }, [notes]);

  const stepOnce = useCallback(() => {
    stop();
    const current = indexRef.current;
    show(current < 0 ? 0 : (current + 1) % notes.length, performance.now());
  }, [notes, stop]);

  useEffect(() => stop, [stop]);

  return { index, playing, play, stop, stepOnce };
}
