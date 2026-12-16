import type { CSSProperties } from "react";
import { SONGS, noteFromSongItem } from "../../../lib/music/songs";
import { Strip } from "./f03-fingers";
import { Arrow, Badge, Staff, Svg, T } from "./kit";
import type { StaffNote } from "./kit";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

const SONG = SONGS[0];

/** 곡 한 음을 그림에 쓰기 좋게 */
function noteAt(index: number) {
  const item = SONG.notes[index];
  return { item, note: noteFromSongItem(item), lyric: String(item[2]), beats: Number(item[3]) };
}

/* 9-1 작은별 악보 */
function LittleStarScore() {
  const xs = [96, 122, 148, 174, 210, 236, 272];
  const systems = [
    { start: 0, y: 74 },
    { start: 7, y: 186 }
  ];
  return (
    <Svg h={262}>
      {systems.map(({ start, y }) => {
        const notes: StaffNote[] = [];
        for (let k = 0; k < 7; k += 1) {
          const { note, lyric, beats } = noteAt(start + k);
          notes.push({ name: note.note, x: xs[k], color: note.color, hollow: beats === 2, under: lyric });
        }
        return (
          <g key={start}>
            <Staff x={8} y={y} w={304} sharps={3} notes={notes} />
            <g className="mf-c-ink">
              {[190, 308].map((bx) => (
                <line key={bx} x1={bx} x2={bx} y1={y - 32} y2={y} stroke="currentColor" strokeWidth={bx === 308 ? 2.2 : 1.4} />
              ))}
            </g>
            {Array.from({ length: 7 }, (_, k) => (
              <T key={k} x={xs[k]} y={y + 46} size={11} weight={700} anchor="middle" cls="sub">
                {`${noteAt(start + k).beats}박`}
              </T>
            ))}
          </g>
        );
      })}
      <Badge x={58} y={20} n={1} />
      <Badge x={190} y={20} n={2} />
      <Badge x={272} y={20} n={3} />
      <T x={160} y={256} size={11.5} weight={600} anchor="middle" cls="sub">
        음표 색은 지판의 손가락 색과 같아요.
      </T>
    </Svg>
  );
}

/* 9-2 곡에 쓰는 자리 */
function SongPositions() {
  const x0 = 70;
  const scale = 200;
  return (
    <Svg h={206}>
      <T x={8} y={18} size={13} weight={800} cls="ink">
        작은별에 쓰는 자리 — 모두 여섯 곳
      </T>
      <T x={8} y={63} size={12} weight={800} cls="sub" fit={60}>
        A현
      </T>
      <Strip str="A" y={58} x0={x0} scale={scale} names="note" on={["0", "1", "2", "3"]} />
      <T x={8} y={143} size={12} weight={800} cls="sub" fit={60}>
        E현
      </T>
      <Strip str="E" y={138} x0={x0} scale={scale} names="note" on={["0", "1"]} />
      <T x={160} y={196} size={11.5} weight={600} anchor="middle" cls="sub">
        밝은 동그라미가 곡에 나오는 자리예요. A현 4곳 + E현 2곳.
      </T>
    </Svg>
  );
}

/* 9-3 박과 마디 */
function SongBeats() {
  const unit = 37;
  const rows = [
    { start: 0, count: 7, top: 30 },
    { start: 7, count: 7, top: 124 }
  ];
  return (
    <Svg h={218}>
      {rows.map(({ start, count, top }) => {
        let beat = 0;
        return (
          <g key={start}>
            {Array.from({ length: 8 }, (_, b) => (
              <T key={b} x={8 + b * unit + unit / 2} y={top - 8} size={11} weight={700} anchor="middle" cls="sub">
                {String(b + 1)}
              </T>
            ))}
            {Array.from({ length: count }, (_, k) => {
              const { note, lyric, beats } = noteAt(start + k);
              const x = 8 + beat * unit;
              const w = beats * unit;
              beat += beats;
              return (
                <g key={k}>
                  <rect x={x + 1.5} y={top} width={w - 3} height={56} rx={10} fill={note.color} fillOpacity={0.18} stroke={note.color} strokeOpacity={0.65} strokeWidth={1.4} />
                  <T x={x + w / 2} y={top + 27} size={15} weight={800} anchor="middle" cls="ink">
                    {lyric}
                  </T>
                  <T x={x + w / 2} y={top + 45} size={11} weight={700} anchor="middle" cls="sub">
                    {`${note.stringId}${note.fingerLabel}`}
                  </T>
                </g>
              );
            })}
            <g className="mf-c-sub">
              <line x1={8 + 4 * unit} x2={8 + 4 * unit} y1={top - 4} y2={top + 60} stroke="currentColor" strokeWidth={1.4} strokeDasharray="3 3" />
            </g>
          </g>
        );
      })}
      <T x={160} y={212} size={11.5} weight={600} anchor="middle" cls="sub">
        한 마디는 4박. '별'과 '네'만 2박씩 길게 가요.
      </T>
    </Svg>
  );
}

/* 9-4 연습곡 패널(앱 화면) */
function SongPanelUi() {
  return (
    <Ui>
      <section className="panel-section gutter">
        <p className="eyebrow">연습곡</p>
        <Pin n={1} at="l" block>
          <h2>{SONG.title}</h2>
          <p style={{ margin: "4px 0 0" }}>{SONG.key} · 박자에 맞춰 지판 위치가 차례로 강조됩니다.</p>
        </Pin>
        <Pin n={2} at="l" block>
          <div className="song-strip">
            {SONG.notes.map((_, index) => {
              const { note, lyric } = noteAt(index);
              return (
                <span key={index} className={index === 0 ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
                  <b>{lyric}</b>
                  <small>
                    {note.stringId}
                    {note.fingerLabel}
                  </small>
                </span>
              );
            })}
          </div>
        </Pin>
        <Pin n={3} at="l" block>
          <label className="range-control">
            <span>빠르기 90 BPM</span>
            <input type="range" min="50" max="120" defaultValue={90} tabIndex={-1} />
          </label>
        </Pin>
        <Pin n={4} at="l" block>
          <div className="task" style={{ marginTop: 10 }}>
            <p className="eyebrow task-meta">
              {SONG.title}
              <span>재생을 누르면 박자대로 자리가 켜져요</span>
            </p>
            <div className="button-row compact">
              <button type="button" className="primary-button" tabIndex={-1}>
                재생
              </button>
              <button type="button" className="secondary-button" tabIndex={-1}>
                한 음씩
              </button>
            </div>
          </div>
        </Pin>
      </section>
    </Ui>
  );
}

/* 9-5 재생 중(앱 화면) */
function SongPlayingUi() {
  return (
    <Ui>
      <section className="panel-section gutter">
        <Pin n={1} at="l" block>
          <div className="song-strip">
            {SONG.notes.slice(0, 7).map((_, index) => {
              const { note, lyric } = noteAt(index);
              return (
                <span key={index} className={index === 4 ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
                  <b>{lyric}</b>
                  <small>
                    {note.stringId}
                    {note.fingerLabel}
                  </small>
                </span>
              );
            })}
          </div>
        </Pin>
        <div className="task">
          <Pin n={2} at="l" block>
            <p className="eyebrow task-meta">
              {SONG.title}
              <span>5/14 · '작' E현 1번</span>
            </p>
          </Pin>
          <Pin n={3} at="l" block>
            <div className="button-row compact">
              <button type="button" className="primary-button" tabIndex={-1}>
                정지
              </button>
              <button type="button" className="secondary-button" tabIndex={-1}>
                한 음씩
              </button>
            </div>
          </Pin>
        </div>
      </section>
    </Ui>
  );
}

/* 9-6 빠르기(BPM) */
function BpmScale() {
  const x = (bpm: number) => 24 + ((bpm - 50) / 70) * 272;
  const cards = [
    { bpm: 50, title: "아주 천천히", beat: "1박 1.2초", all: "곡 전체 약 19초" },
    { bpm: 90, title: "기본", beat: "1박 0.67초", all: "곡 전체 약 11초" },
    { bpm: 120, title: "빠르게", beat: "1박 0.5초", all: "곡 전체 8초" }
  ];
  return (
    <Svg h={188}>
      <rect x={24} y={34} width={272} height={8} rx={4} className="mf-fill-sub" fillOpacity={0.35} />
      <rect x={24} y={34} width={x(90) - 24} height={8} rx={4} className="mf-fill-accent-solid" />
      {[50, 60, 70, 80, 90, 100, 110, 120].map((bpm) => (
        <g key={bpm}>
          <g className="mf-c-sub">
            <line x1={x(bpm)} x2={x(bpm)} y1={46} y2={52} stroke="currentColor" strokeWidth={1.4} />
          </g>
          <T x={x(bpm)} y={66} size={11} weight={bpm === 90 ? 800 : 600} anchor="middle" cls={bpm === 90 ? "accent" : "sub"}>
            {String(bpm)}
          </T>
        </g>
      ))}
      <circle cx={x(90)} cy={38} r={11} className="mf-fill-accent-solid" stroke="#ffffff" strokeWidth={2.5} />
      <T x={x(90)} y={18} size={12} weight={800} anchor="middle" cls="accent">
        빠르기 90 BPM
      </T>
      {cards.map((card, i) => {
        const cx = 8 + i * 104;
        return (
          <g key={card.bpm}>
            <rect x={cx} y={84} width={96} height={92} rx={12} className="mf-fill-surface mf-stk-line" />
            <T x={cx + 48} y={104} size={12} weight={800} anchor="middle" cls="ink" bg="surface">
              {`${card.bpm} BPM`}
            </T>
            <T x={cx + 48} y={122} size={11.5} weight={700} anchor="middle" cls="accent" bg="surface">
              {card.title}
            </T>
            <T x={cx + 48} y={144} size={11} weight={600} anchor="middle" cls="sub" bg="surface">
              {card.beat}
            </T>
            <T x={cx + 48} y={162} size={11} weight={600} anchor="middle" cls="sub" bg="surface">
              {card.all}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 9-7 한 음씩 */
function StepMode() {
  const picks = [0, 1, 2, 12, 13];
  const labels = ["1번째", "2번째", "3번째", "13번째", "14번째"];
  const w = 50;
  const gap = 13.5;
  const x = (i: number) => 8 + i * (w + gap);
  return (
    <Svg h={212}>
      <T x={8} y={18} size={13} weight={800} cls="ink">
        '한 음씩'을 누를 때마다 한 음씩
      </T>
      {picks.map((index, i) => {
        const { note, lyric } = noteAt(index);
        return (
          <g key={index}>
            <T x={x(i) + w / 2} y={44} size={11} weight={700} anchor="middle" cls="sub">
              {labels[i]}
            </T>
            <rect x={x(i)} y={52} width={w} height={54} rx={12} fill={note.color} fillOpacity={0.18} stroke={note.color} strokeOpacity={0.65} strokeWidth={1.4} />
            <T x={x(i) + w / 2} y={76} size={15} weight={800} anchor="middle" cls="ink">
              {lyric}
            </T>
            <T x={x(i) + w / 2} y={94} size={11} weight={700} anchor="middle" cls="sub">
              {`${note.stringId}${note.fingerLabel}`}
            </T>
            {i < picks.length - 1 && i !== 2 && <Arrow x1={x(i) + w + 1} y1={79} x2={x(i + 1) - 1} y2={79} tone="sub" head={5} width={1.8} />}
          </g>
        );
      })}
      <T x={x(2) + w + gap / 2} y={84} size={14} weight={800} anchor="middle" cls="sub">
        …
      </T>
      <path d="M 283 112 C 283 150, 33 150, 33 114" fill="none" strokeWidth={2.2} className="mf-stk-accent" markerEnd="url(#mf-step-arrow)" />
      <defs>
        <marker id="mf-step-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" className="mf-fill-accent-solid" />
        </marker>
      </defs>
      <T x={158} y={164} size={12} weight={800} anchor="middle" cls="accent">
        마지막 다음에는 처음으로
      </T>
      <T x={8} y={192} size={11.5} weight={600} cls="sub" wrap={304} fit={316}>
        누르면 재생이 멈추고, 그 음의 소리가 한 번 나요. 처음 누르면 첫 음부터 시작해요.
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "little-star-score",
    kind: "svg",
    title: "작은별 악보",
    caption: "A장조(♯ 3개)로 쓴 작은별이에요. 두 줄이 한 곡이고, 줄마다 마디가 둘씩 있어요.",
    alt: "작은별 악보 두 줄. 높은음자리표와 샵 세 개, 반 짝 반 짝 작 은 별 / 아 름 답 게 빛 나 네 가사가 음표 아래 있고 별과 네는 속이 빈 2분음표입니다.",
    legend: ["조표(♯ 3개) — 이 곡은 A장조라 파·도·솔에 ♯이 붙어요.", "마디 구분선 — 한 마디는 4박이에요.", "속이 빈 음표 — 2박 동안 길게 소리 내요."],
    render: () => <LittleStarScore />
  },
  {
    id: "song-positions",
    kind: "svg",
    title: "곡에 쓰는 여섯 자리",
    caption: "작은별은 A현 4곳과 E현 2곳, 모두 6곳으로 칠 수 있어요.",
    alt: "A현에서 개방, 1번, 2번, 3번 손가락 자리와 E현에서 개방, 1번 손가락 자리가 밝게 표시된 지판 그림입니다.",
    render: () => <SongPositions />
  },
  {
    id: "song-beats",
    kind: "svg",
    title: "박과 마디",
    caption: "상자 하나가 한 음이에요. 상자의 길이가 곧 박 수라서, 별과 네는 두 칸을 차지해요.",
    alt: "여덟 칸 줄이 둘. 첫 줄은 반 짝 반 짝 작 은 별, 둘째 줄은 아 름 답 게 빛 나 네. 별과 네만 두 칸 길이이고 4박마다 마디 구분선이 있습니다.",
    render: () => <SongBeats />
  },
  {
    id: "song-panel-ui",
    kind: "ui",
    title: "연습곡 화면",
    caption: "곡 제목, 음 칩, 빠르기 슬라이더, 재생 조작이 한 곳에 있어요. 휴대폰에서는 재생 조작이 지판 위쪽 띠에 붙어 나와요.",
    alt: "연습곡 패널의 실제 화면. 제목 작은별, A장조 안내, 작은별 14음 칩(첫 칩 강조), 빠르기 90 BPM 슬라이더, 재생과 한 음씩 버튼이 있습니다.",
    legend: ["곡 제목과 조(A장조)", "음 칩: 가사와 줄·손가락(A0은 A현 개방)이에요. 지금 음은 진하게 채워져요.", "빠르기 슬라이더(50~120 BPM)", "재생 / 한 음씩"],
    render: () => <SongPanelUi />
  },
  {
    id: "song-playing-ui",
    kind: "ui",
    title: "재생하는 동안",
    caption: "재생을 누르면 박자에 맞춰 음 칩과 지판의 자리가 차례로 켜지고, 버튼은 '정지'로 바뀌어요.",
    alt: "재생 중인 화면. 다섯 번째 칩 작이 진하게 강조되고, 5/14 작 E현 1번 이라는 진행 표시와 정지 버튼이 보입니다.",
    legend: ["지금 소리 나는 음은 색이 진하게 채워져요.", "몇 번째 음인지, 가사, 줄과 손가락 번호", "재생 중에는 '재생'이 '정지'로 바뀌어요."],
    render: () => <SongPlayingUi />
  },
  {
    id: "bpm-scale",
    kind: "svg",
    title: "빠르기(BPM)",
    caption: "빠르기 슬라이더로 50~120 BPM 사이를 고를 수 있어요. 처음에는 천천히, 익숙해지면 조금씩 올려 보세요.",
    alt: "50에서 120까지 눈금이 있는 슬라이더에 90이 표시되어 있고, 50, 90, 120 BPM일 때 한 박의 길이와 곡 전체 길이를 보여 주는 카드 세 장입니다.",
    render: () => <BpmScale />
  },
  {
    id: "step-mode",
    kind: "svg",
    title: "'한 음씩' 눌러 보기",
    caption: "재생이 너무 빠르면 '한 음씩'으로 한 음만 켜고 천천히 확인해요. 마지막 음 다음에는 처음으로 돌아가요.",
    alt: "한 음씩 버튼을 누를 때마다 첫 번째, 두 번째, 세 번째 음으로 이어지다가 열네 번째 음 다음에 다시 첫 음으로 돌아가는 순환 그림입니다.",
    render: () => <StepMode />
  }
];
