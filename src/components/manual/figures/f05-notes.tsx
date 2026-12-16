import { STRINGS, getNote } from "../../../lib/music/violinData";
import type { FingerLabel, StringId } from "../../../lib/music/violinData";
import { DARK_INK, Marker, Staff, Svg, T } from "./kit";
import type { StaffNote } from "./kit";
import { Piano, pianoKeyX } from "./piano";
import type { FigureDef } from "./types";

const SOLFEGE = ["도", "레", "미", "파", "솔", "라", "시"];
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

/* 5-1 계이름과 음이름 */
function SolfegeLetters() {
  return (
    <Svg h={198}>
      {SOLFEGE.map((name, i) => {
        const x = 8 + i * 44;
        return (
          <g key={name}>
            <rect x={x} y={34} width={40} height={64} rx={11} className="mf-fill-surface mf-stk-line" />
            <T x={x + 20} y={61} size={17} weight={800} anchor="middle" cls="ink" bg="surface">
              {name}
            </T>
            <T x={x + 20} y={84} size={14} weight={700} anchor="middle" cls="accent" bg="surface">
              {LETTERS[i]}
            </T>
          </g>
        );
      })}
      <T x={8} y={24} size={12.5} weight={800} cls="ink">
        같은 소리를 부르는 두 가지 이름
      </T>
      <T x={8} y={126} size={13} weight={800} cls="ink">
        계이름
      </T>
      <T x={62} y={126} size={12.5} weight={600} cls="sub" fit={316}>
        도·레·미 (노래로 부르는 이름)
      </T>
      <T x={8} y={148} size={13} weight={800} cls="accent">
        음이름
      </T>
      <T x={62} y={148} size={12.5} weight={600} cls="sub" fit={316}>
        알파벳 C·D·E… (악보에 적는 이름)
      </T>
      <T x={8} y={176} size={12} weight={600} cls="sub" fit={316}>
        높이가 다른 같은 이름은 숫자로 구분해요(A4, A5).
      </T>
    </Svg>
  );
}

/* 5-2 한 옥타브 건반: 온음과 반음 */
function PianoOctave() {
  const opts = { from: 60, to: 72, x: 8, w: 304 };
  const whites = [60, 62, 64, 65, 67, 69, 71, 72];
  const kx = (m: number) => pianoKeyX(opts, m);
  const gaps = whites.slice(0, -1).map((m, i) => ({ x: (kx(m) + kx(whites[i + 1])) / 2, half: whites[i + 1] - m === 1 }));
  return (
    <Svg h={226}>
      <Piano y={8} h={94} {...opts} />
      {whites.map((m, i) => (
        <g key={m}>
          <T x={kx(m)} y={86} size={13} weight={800} anchor="middle" cls={DARK_INK} bg="#fbfaf7">
            {SOLFEGE[i % 7]}
          </T>
        </g>
      ))}
      {whites.map((m, i) => (
        <T key={`l${m}`} x={kx(m)} y={122} size={12} weight={700} anchor="middle" cls="sub">
          {LETTERS[i % 7]}
        </T>
      ))}
      {gaps.map((g) => (
        <g key={g.x}>
          <rect x={g.x - 17} y={134} width={34} height={22} rx={11} className={g.half ? "mf-fill-accent-solid" : "mf-fill-surface mf-stk-line"} />
          <T x={g.x} y={149.5} size={11.5} weight={800} anchor="middle" cls={g.half ? "#ffffff" : "ink"} bg={g.half ? "#0a6c94" : "surface"}>
            {g.half ? "반음" : "온음"}
          </T>
        </g>
      ))}
      <T x={160} y={182} size={12.5} weight={800} anchor="middle" cls="ink">
        미→파, 시→도는 검은 건반이 없어서 반음이에요.
      </T>
      <T x={160} y={200} size={12} weight={600} anchor="middle" cls="sub">
        {"나머지 이웃한 흰 건반 사이에는\n검은 건반이 하나 끼어 있어요."}
      </T>
    </Svg>
  );
}

/* 5-3 올림표와 내림표 */
function SharpFlat() {
  const opts = { from: 60, to: 64, x: 58, w: 204 };
  const bx = pianoKeyX(opts, 61);
  return (
    <Svg h={228}>
      <Piano y={40} h={100} {...opts} />
      <circle cx={bx} cy={96} r={5} fill="#0a6c94" stroke="#ffffff" strokeWidth={1.4} />
      {[60, 62, 64].map((m, i) => (
        <g key={m}>
          <T x={pianoKeyX(opts, m)} y={128} size={13} weight={800} anchor="middle" cls={DARK_INK} bg="#fbfaf7">
            {["도", "레", "미"][i]}
          </T>
        </g>
      ))}
      <T x={bx} y={22} size={13.5} weight={800} anchor="middle" cls="accent">
        도# = 레♭
      </T>
      <path d={`M ${bx} 28 L ${bx} 40`} stroke="currentColor" className="mf-c-accent" strokeWidth={1.6} />
      <T x={8} y={170} size={13} weight={800} cls="ink">
        ♯ (샵)
      </T>
      <T x={72} y={170} size={12.5} weight={600} cls="sub" fit={316}>
        반음 올려요 (도 → 도#)
      </T>
      <T x={8} y={192} size={13} weight={800} cls="ink">
        ♭ (플랫)
      </T>
      <T x={72} y={192} size={12.5} weight={600} cls="sub" fit={316}>
        반음 내려요 (레 → 레♭)
      </T>
      <T x={8} y={218} size={12} weight={600} cls="sub" fit={316}>
        같은 소리도 보는 방향에 따라 이름이 둘이에요.
      </T>
    </Svg>
  );
}

/* 5-4 오선과 음 이름(E4~F5) */
function StaffBasics() {
  const names = ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5"];
  const notes: StaffNote[] = names.map((name, i) => ({ name, x: 74 + i * 27, noStem: true }));
  return (
    <Svg h={182}>
      <Staff y={64} w={296} notes={notes} />
      {names.map((name, i) => (
        <g key={name}>
          <T x={74 + i * 27} y={104} size={11.5} weight={700} anchor="middle" cls="ink">
            {name[0]}
          </T>
          <T x={74 + i * 27} y={120} size={11.5} weight={600} anchor="middle" cls="sub">
            {SOLFEGE[LETTERS.indexOf(name[0])]}
          </T>
        </g>
      ))}
      <T x={160} y={148} size={12.5} weight={700} anchor="middle" cls="ink">
        {"맨 아래 줄이 첫째 줄(E4)이고,\n줄과 칸을 번갈아 올라가요."}
      </T>
    </Svg>
  );
}

/* 5-5 오선 밖의 음(보조선) */
function LedgerLines() {
  const low: StaffNote[] = ["G3", "A3", "B3", "C4", "D4", "E4"].map((name, i) => ({ name, x: 76 + i * 40 }));
  const high: StaffNote[] = ["E5", "F5", "G5", "A5", "B5"].map((name, i) => ({ name, x: 76 + i * 40 }));
  const names = (list: StaffNote[], y: number) =>
    list.map((n) => (
      <T key={n.name} x={n.x} y={y} size={11.5} weight={700} anchor="middle" cls="ink">
        {n.name}
      </T>
    ));
  return (
    <Svg h={304}>
      <T x={8} y={16} size={12.5} weight={800} cls="ink">
        아래로: 오선 밖에는 짧은 보조선을 그려요
      </T>
      <Staff y={84} w={296} notes={low} />
      {names(low, 130)}
      <T x={8} y={168} size={12.5} weight={800} cls="ink">
        위로도 마찬가지예요
      </T>
      <Staff y={236} w={296} notes={high} />
      {names(high, 266)}
      <T x={160} y={296} size={12} weight={600} anchor="middle" cls="sub">
        G3(맨 아래 솔)에는 보조선이 두 개 있어요.
      </T>
    </Svg>
  );
}

/* 5-6 개방현 네 음 */
function OpenStringsStaff() {
  const open: Array<{ id: StringId; name: string; x: number }> = [
    { id: "G", name: "G3", x: 104 },
    { id: "D", name: "D4", x: 160 },
    { id: "A", name: "A4", x: 216 },
    { id: "E", name: "E5", x: 272 }
  ];
  return (
    <Svg h={206}>
      <Staff y={58} w={296} notes={open.map((o) => ({ name: o.name, x: o.x, color: "#64748B", noStem: false }))} />
      {open.map((o) => {
        const n = getNote(o.id, "0");
        return (
          <g key={o.id}>
            <Marker cx={o.x} cy={128} finger={0} r={14} label={o.id} />
            <T x={o.x} y={160} size={13} weight={800} anchor="middle" cls="ink">
              {n.solfege}
            </T>
            <T x={o.x} y={176} size={11.5} weight={700} anchor="middle" cls="sub">
              {n.note}
            </T>
          </g>
        );
      })}
      <T x={160} y={198} size={12} weight={600} anchor="middle" cls="sub">
        개방 네 줄: 낮은 솔(G3), 레, 라, 미(E5)
      </T>
    </Svg>
  );
}

/* 5-7 A현의 다섯 음 */
function AStringStaff() {
  const list: Array<[FingerLabel, number]> = [
    ["0", 98],
    ["1", 146],
    ["2", 194],
    ["3", 242],
    ["4", 290]
  ];
  const notes: StaffNote[] = list.map(([f, x]) => {
    const n = getNote("A", f);
    return { name: n.note, x, color: n.color };
  });
  return (
    <Svg h={176}>
      <Staff y={62} w={296} notes={notes} />
      {list.map(([f, x]) => {
        const n = getNote("A", f);
        return (
          <g key={f}>
            <Marker cx={x} cy={112} finger={n.finger} r={13} label={f} />
            <T x={x} y={142} size={13} weight={800} anchor="middle" cls="ink">
              {n.solfege}
            </T>
            <T x={x} y={158} size={11.5} weight={700} anchor="middle" cls="sub">
              {n.note}
            </T>
          </g>
        );
      })}
    </Svg>
  );
}

/* 5-8 20음 한눈에 */
function AllNotesStaff() {
  const rows: Array<{ ids: [StringId, StringId]; y: number }> = [
    { ids: ["G", "D"], y: 74 },
    { ids: ["A", "E"], y: 212 }
  ];
  const labels: FingerLabel[] = ["0", "1", "2", "3", "4"];
  return (
    <Svg h={304}>
      {rows.map(({ ids, y }) => {
        const notes: StaffNote[] = ids.flatMap((id, gi) =>
          labels.map((f, i) => {
            const n = getNote(id, f);
            return { name: n.note, x: 62 + (gi * 5 + i) * 26.5, color: n.color };
          })
        );
        return (
          <g key={ids.join("")}>
            <Staff y={y} w={298} notes={notes} />
            <line x1={62 + 4.5 * 26.5} x2={62 + 4.5 * 26.5} y1={y - 50} y2={y + 52} className="mf-stk-sub" strokeWidth={1} strokeDasharray="3 3" />
            <T x={62 + 2 * 26.5} y={y - 58} size={12} weight={800} anchor="middle" cls="ink">
              {`${ids[0]}현`}
            </T>
            <T x={62 + 7 * 26.5} y={y - 58} size={12} weight={800} anchor="middle" cls="ink">
              {`${ids[1]}현`}
            </T>
            {notes.map((n, i) => (
              <T key={i} x={n.x} y={y + 40} size={11} weight={700} anchor="middle" cls="sub">
                {n.name}
              </T>
            ))}
          </g>
        );
      })}
      <T x={160} y={282} size={11.5} weight={600} anchor="middle" cls="sub">
        {"음표 색 = 손가락 색\n(회색 개방 · 파랑 1 · 초록 2 · 주황 3 · 보라 4)"}
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "solfege-letters",
    kind: "svg",
    title: "계이름과 음이름",
    caption: "도레미파솔라시는 C D E F G A B와 짝이에요. 앱에서는 둘 다 켜고 끌 수 있어요.",
    alt: "일곱 개 카드에 도는 C, 레는 D, 미는 E, 파는 F, 솔은 G, 라는 A, 시는 B가 짝지어 적혀 있고, 계이름은 부르는 이름, 음이름은 알파벳 이름이라는 설명이 있습니다.",
    render: () => <SolfegeLetters />
  },
  {
    id: "piano-octave",
    kind: "svg",
    title: "한 옥타브와 반음·온음",
    caption: "도에서 높은 도까지 흰 건반 여덟 개. 미→파와 시→도 사이만 반음이고, 나머지는 온음(반음 두 칸)이에요.",
    alt: "C4에서 C5까지 피아노 건반 한 옥타브. 아래에 온음, 온음, 반음, 온음, 온음, 온음, 반음 순서로 간격이 표시되어 있습니다.",
    render: () => <PianoOctave />
  },
  {
    id: "sharp-flat",
    kind: "svg",
    title: "올림표 ♯ 와 내림표 ♭",
    caption: "도와 레 사이의 검은 건반은 도#이라고도, 레♭이라고도 해요. 앱의 '# 기준 / ♭ 기준' 설정이 이 이름을 고릅니다.",
    alt: "피아노 건반의 도, 레, 미 흰 건반과 도와 레 사이의 검은 건반. 검은 건반은 도샵 또는 레플랫이라는 두 이름을 가집니다. 샵은 반음 올림, 플랫은 반음 내림입니다.",
    render: () => <SharpFlat />
  },
  {
    id: "staff-basics",
    kind: "svg",
    title: "오선보와 음의 높이",
    caption: "아래에서 위로 다섯 줄. 맨 아래 줄이 미(E4)이고, 줄과 칸을 번갈아 오를 때마다 한 음씩 높아져요.",
    alt: "높은음자리표가 붙은 오선에 미, 파, 솔, 라, 시, 도, 레, 미, 파 아홉 개 음표가 줄과 칸을 번갈아 오르며 놓여 있습니다. 맨 아래 첫째 줄이 E4입니다.",
    render: () => <StaffBasics />
  },
  {
    id: "ledger-lines",
    kind: "svg",
    title: "오선 밖의 음과 보조선",
    caption: "G3처럼 오선보다 낮은 음은 아래에, B5처럼 높은 음은 위에 보조선을 그려서 나타내요.",
    alt: "위쪽 오선에는 G3, A3, B3, C4, D4, E4가 놓이고 G3 아래에는 보조선 두 개가 있습니다. 아래쪽 오선에는 E5, F5, G5, A5, B5가 있고 A5에는 위쪽 보조선이 있습니다.",
    render: () => <LedgerLines />
  },
  {
    id: "open-strings-staff",
    kind: "svg",
    title: "개방현 네 음을 오선보로",
    caption: "G3은 오선 아래 보조선 두 개 밑, D4는 오선 바로 아래, A4는 둘째 칸, E5는 넷째 칸에 있어요.",
    alt: "오선보에 개방 네 줄 G3, D4, A4, E5 음표가 낮은 순서로 놓여 있고, 아래에 G, D, A, E 동그라미와 솔, 레, 라, 미 이름이 있습니다.",
    render: () => <OpenStringsStaff />
  },
  {
    id: "a-string-staff",
    kind: "svg",
    title: "A현의 다섯 음을 오선보로",
    caption: "라(A4)부터 미(E5)까지, 손가락 색과 같은 색의 음표예요. 도#에는 ♯가 붙어요.",
    alt: "오선보에 A4, B4, C#5, D5, E5 다섯 음표가 오르는 모양으로 놓여 있고 아래에 개방, 1, 2, 3, 4번 동그라미와 라, 시, 도샵, 레, 미 이름이 있습니다.",
    render: () => <AStringStaff />
  },
  {
    id: "all-notes-staff",
    kind: "svg",
    title: "20음을 오선보로 한눈에",
    caption: "G현·D현 열 음과 A현·E현 열 음. 음표 색은 손가락 색과 같아서 지판의 동그라미와 맞춰 볼 수 있어요.",
    alt: "두 개의 오선보에 열 개씩 음표가 있습니다. 첫 줄은 G현과 D현의 개방부터 4번까지, 둘째 줄은 A현과 E현의 개방부터 4번까지이며, 음표 색은 손가락 색과 같습니다.",
    render: () => <AllNotesStaff />
  }
];

void STRINGS;
