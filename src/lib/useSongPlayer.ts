import { useCallback, useEffect, useRef, useState } from "react";

export interface SongPlayerOptions<N> {
  notes: readonly N[];
  /** 그 음이 몇 박인지 */
  beatsOf: (note: N) => number;
  bpm: number;
  /** 음을 낼 차례가 되었을 때(화면 강조·소리) */
  onNote: (note: N, index: number) => void;
}

/**
 * 연습곡 재생기.
 * - 재생·정지할 때마다 "회차 번호"를 올린다. 예약해 둔 다음 음은 자기 회차가 지금 회차일 때만 울린다.
 *   → 정지 후 곧바로 다시 재생해도 이전 회차의 예약은 버려진다(두 곡이 겹치지 않음).
 * - 빠르기는 ref로 읽어서 재생 중에 바꾸면 다음 음부터 적용된다.
 * - 화면에서 사라지면(언마운트) 저절로 멈춘다.
 */
export function useSongPlayer<N>({ notes, beatsOf, bpm, onNote }: SongPlayerOptions<N>) {
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const run = useRef(0);
  const timer = useRef<number | null>(null);
  const indexRef = useRef(-1);
  const bpmRef = useRef(bpm);
  const onNoteRef = useRef(onNote);
  const beatsRef = useRef(beatsOf);
  bpmRef.current = bpm;
  onNoteRef.current = onNote;
  beatsRef.current = beatsOf;

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const show = (i: number) => {
    indexRef.current = i;
    setIndex(i);
    onNoteRef.current(notes[i], i);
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
    const step = (i: number) => {
      if (run.current !== myRun) return;
      if (i >= notes.length) {
        setPlaying(false);
        return;
      }
      show(i);
      const beatMs = 60000 / bpmRef.current;
      timer.current = window.setTimeout(() => step(i + 1), beatMs * beatsRef.current(notes[i]));
    };
    step(0);
  }, [notes]);

  const stepOnce = useCallback(() => {
    stop();
    const current = indexRef.current;
    show(current < 0 ? 0 : (current + 1) % notes.length);
  }, [notes, stop]);

  useEffect(() => stop, [stop]);

  return { index, playing, play, stop, stepOnce };
}
