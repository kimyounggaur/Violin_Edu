import { useMemo } from "react";
import { planStrokes } from "../../lib/hands3d/bowing";
import { noteFromSongItem, type SongNote } from "../../lib/music/songs";
import type { SelectedNote } from "../../lib/music/violinData";
import { useSongPlayer } from "../../lib/useSongPlayer";
import { LEAD_IN_MS, type BowRequest, type useHands } from "./useHands";

/**
 * 악보(연습곡·계이름 순서)를 차례로 켜는 재생기.
 * 3D 손이 켜져 있으면 활 배분을 함께 넘기고, 첫 음 전에 활과 왼손이 시작 자리로 갈 시간을 둔다.
 */
export function useScorePlayer(notes: readonly SongNote[], bpm: number, hands: ReturnType<typeof useHands>, onPlay: (note: SelectedNote, bow: BowRequest) => void) {
  const strokes = useMemo(() => planStrokes(notes.map((item) => item[3])), [notes]);
  return useSongPlayer({
    notes,
    beatsOf: (item) => item[3],
    bpm,
    leadInMs: hands.open ? LEAD_IN_MS : 0,
    onLeadIn: (ms) => {
      hands.setBow(null);
      hands.handle.current?.prepare(noteFromSongItem(notes[0]).key, strokes[0].from, ms - 60);
    },
    onNote: (item, index, due, next) =>
      onPlay(noteFromSongItem(item), {
        seconds: (item[3] * 60) / bpm,
        beats: item[3],
        stroke: strokes[index],
        due,
        next: next && { key: noteFromSongItem(next).key, seconds: (next[3] * 60) / bpm }
      })
  });
}
