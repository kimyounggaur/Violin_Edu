import type { CSSProperties } from "react";
import { noteFromSongItem, SONGS } from "../../lib/music/songs";
import type { DisplayOptions } from "../../lib/music/violinData";

export function SongPanel({
  songIndex,
  songPlaying,
  bpm,
  onBpmChange,
  onPlay,
  onStop,
  onStep,
  accidental
}: {
  songIndex: number;
  songPlaying: boolean;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  onPlay: () => void;
  onStop: () => void;
  onStep: () => void;
  accidental: DisplayOptions["accidental"];
}) {
  const song = SONGS[0];

  return (
    <section className="panel-section">
      <p className="eyebrow">연습곡</p>
      <h2>{song.title}</h2>
      <p>{song.key} · 박자에 맞춰 지판 위치가 차례로 강조됩니다.</p>
      <div className="song-strip">
        {song.notes.map((item, index) => {
          const note = noteFromSongItem(item);
          return (
            <span key={`${note.key}-${index}`} className={songIndex === index ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
              <b>{item[2]}</b>
              <small>{note.stringId}{note.fingerLabel}</small>
            </span>
          );
        })}
      </div>
      <label className="range-control">
        <span>템포 {bpm} BPM</span>
        <input type="range" min="50" max="120" value={bpm} onChange={(event) => onBpmChange(Number(event.target.value))} />
      </label>
      <div className="button-row">
        <button type="button" className="primary-button" onClick={songPlaying ? onStop : onPlay}>
          {songPlaying ? "정지" : "재생"}
        </button>
        <button type="button" className="secondary-button" onClick={onStep}>
          한 음씩
        </button>
      </div>
    </section>
  );
}
