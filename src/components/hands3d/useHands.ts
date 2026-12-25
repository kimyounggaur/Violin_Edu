import { useCallback, useRef, useState } from "react";
import { playBowed, stopBowed, unlockAudio } from "../../lib/audio";
import type { BowDirection, Stroke } from "../../lib/hands3d/bowing";
import type { SelectedNote } from "../../lib/music/violinData";
import { checkForUpdate } from "../../lib/pwa";
import type { HandsFailure, HandsHandle } from "./HandsHost";

/** 곡이나 시범을 시작하기 전에 활이 시작 자리로 가는 시간(ms) */
export const LEAD_IN_MS = 480;
/** 악보 없이 한 음을 켤 때의 길이(초) */
const SINGLE_NOTE_SECONDS = 0.95;

export interface BowRequest {
  /** 긋는 시간(초) */
  seconds: number;
  beats: number;
  /** 악보에서 정해 둔 활. 없으면 앞 음과 반대쪽으로 긋는다 */
  stroke?: Stroke;
  /** 박자에 맞춰 원래 내야 할 때(performance.now 기준 ms) */
  due?: number;
  /** 바로 이어서 나올 음(활을 그 줄 쪽으로 미리 기울인다) */
  next?: { key: string; seconds: number };
}

/** 3D 손 보기의 상태와, 소리에 맞춰 두 손을 움직이는 일 */
export function useHands(soundOn: boolean) {
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<HandsFailure | null>(null);
  const [slow, setSlow] = useState(false);
  const [bow, setBow] = useState<BowDirection | null>(null);
  const handle = useRef<HandsHandle | null>(null);
  const bowSeq = useRef(0);

  const show = () => {
    if (open) return;
    bowSeq.current += 1;
    setFailure(null);
    setAttempt((count) => count + 1);
    setOpen(true);
    unlockAudio(); // 단추를 누른 이 동작 안에서 소리를 켜 두면 첫 음부터 손과 맞는다
  };

  const hide = useCallback(() => {
    bowSeq.current += 1;
    stopBowed();
    setBow(null);
    setOpen(false);
  }, []);

  const fail = useCallback((reason: HandsFailure) => {
    bowSeq.current += 1;
    stopBowed();
    setBow(null);
    setOpen(false);
    setFailure(reason);
    if (reason === "load") checkForUpdate();
  }, []);

  /** 음 하나를 활로 켠다. 소리가 들리는 때를 알아낸 뒤 그 시각에 맞춰 손과 활을 보낸다 */
  const bowNote = async (note: SelectedNote, request?: BowRequest) => {
    const seq = ++bowSeq.current;
    const { seconds, beats, stroke, due, next }: BowRequest = request ?? { seconds: SINGLE_NOTE_SECONDS * (slow ? 2 : 1), beats: 1 };
    const at = await playBowed(note.note, seconds * 0.97, soundOn, due);
    if (at === null || seq !== bowSeq.current || !handle.current) return;
    const upcoming = next && { key: next.key, ms: next.seconds * 1000 };
    setBow(handle.current.play({ key: note.key, at, ms: seconds * 1000, beats, stroke, next: upcoming }));
  };

  /** 소리와 활을 멈춘다(왼손은 그 자리에 둔다) */
  const quiet = useCallback(() => {
    bowSeq.current += 1;
    stopBowed();
    setBow(null);
    handle.current?.rest();
  }, []);

  return { open, attempt, failure, slow, setSlow, bow, setBow, handle, show, hide, fail, bowNote, quiet };
}
