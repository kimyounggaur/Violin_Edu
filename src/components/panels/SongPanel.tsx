import type { CSSProperties } from "react";
import { planStrokes } from "../../lib/hands3d/bowing";
import { noteFromSongItem, SONGS } from "../../lib/music/songs";
import { BowMark } from "../hands3d/BowMark";

interface SongTaskProps {
  songIndex: number;
  songPlaying: boolean;
  onPlay: () => void;
  onStop: () => void;
  onStep: () => void;
}

/** 재생 조작과 지금 음. 휴대폰에서는 지판 위(고정 띠), 넓은 화면에서는 패널 안에 놓인다. */
export function SongTask({ songIndex, songPlaying, onPlay, onStop, onStep }: SongTaskProps) {
  const song = SONGS[0];
  const item = songIndex >= 0 ? song.notes[songIndex] : null;
  const note = item ? noteFromSongItem(item) : null;
  return (
    <div className="task">
      <p className="eyebrow task-meta">
        {song.title}
        <span>{item && note ? `${songIndex + 1}/${song.notes.length} · '${item[2]}' ${note.stringName} ${note.fingerLabel}번` : "재생을 누르면 박자대로 자리가 켜져요"}</span>
      </p>
      <div className="button-row compact">
        <button type="button" className="primary-button" onClick={songPlaying ? onStop : onPlay}>
          {songPlaying ? "정지" : "재생"}
        </button>
        <button type="button" className="secondary-button" onClick={onStep}>
          한 음씩
        </button>
      </div>
    </div>
  );
}

export function SongPanel(props: SongTaskProps & { bpm: number; onBpmChange: (bpm: number) => void; showTask: boolean; /** 음마다 활 방향 표시 */ showBowing: boolean }) {
  const { songIndex, bpm, onBpmChange, showTask, showBowing } = props;
  const song = SONGS[0];
  const strokes = showBowing ? planStrokes(song.notes.map((item) => item[3])) : null;
  return (
    <section className="panel-section">
      <p className="eyebrow">연습곡</p>
      <h2>{song.title}</h2>
      <p>{song.key} · 박자에 맞춰 지판 위치가 차례로 강조됩니다.</p>
      <div className={`song-strip${strokes ? " has-bowing" : ""}`}>
        {song.notes.map((item, index) => {
          const note = noteFromSongItem(item);
          return (
            <span key={`${note.key}-${index}`} className={songIndex === index ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
              <b>{item[2]}</b>
              <small>
                {note.stringId}
                {note.fingerLabel}
              </small>
              {strokes && <BowMark dir={strokes[index].dir} label={false} />}
            </span>
          );
        })}
      </div>
      <label className="range-control">
        <span>빠르기 {bpm} BPM</span>
        <input type="range" min="50" max="120" value={bpm} onChange={(event) => onBpmChange(Number(event.target.value))} />
      </label>
      {showTask && <SongTask {...props} />}
    </section>
  );
}
