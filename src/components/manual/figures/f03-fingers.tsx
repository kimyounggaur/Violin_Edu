import { FINGERS, FINGER_COLORS, getNote, posRatio } from "../../../lib/music/violinData";
import type { FingerLabel, StringId } from "../../../lib/music/violinData";
import { ART, Arrow, Leader, Marker, Svg, T } from "./kit";
import type { FigureDef } from "./types";

/* 3-1 왼손과 손가락 번호 */
function HandNumbers() {
  const dx = 44;
  const fingers = [
    { n: 1, name: "검지", cx: 120 + dx, top: 70 },
    { n: 2, name: "중지", cx: 150 + dx, top: 52 },
    { n: 3, name: "약지", cx: 180 + dx, top: 64 },
    { n: 4, name: "소지", cx: 207 + dx, top: 92 }
  ];
  return (
    <Svg h={292}>
      {/* 손목·팔 */}
      <rect x={118 + dx} y={226} width={86} height={34} rx={10} fill={ART.skin} stroke={ART.skinEdge} strokeWidth={1.6} />
      {/* 엄지 */}
      <line x1={110 + dx} y1={206} x2={64 + dx} y2={158} stroke={ART.skinEdge} strokeWidth={29} strokeLinecap="round" />
      <line x1={110 + dx} y1={206} x2={64 + dx} y2={158} stroke={ART.skin} strokeWidth={26} strokeLinecap="round" />
      {/* 손바닥 */}
      <rect x={100 + dx} y={132} width={124} height={108} rx={34} fill={ART.skin} stroke={ART.skinEdge} strokeWidth={1.6} />
      {/* 손가락 */}
      {fingers.map((f) => (
        <rect key={f.n} x={f.cx - 15} y={f.top} width={30} height={f.top < 80 ? 110 : 90} rx={15} fill={ART.skin} stroke={ART.skinEdge} strokeWidth={1.6} />
      ))}
      {/* 손바닥 덮기(손가락 뿌리 선 정리) */}
      <rect x={103 + dx} y={140} width={118} height={96} rx={32} fill={ART.skin} />
      {[135, 165, 193].map((x) => (
        <line key={x} x1={x + dx} y1={134} x2={x + dx} y2={146} stroke={ART.skinEdge} strokeWidth={1.2} strokeOpacity={0.7} />
      ))}
      {/* 손끝 표시 */}
      {fingers.map((f) => (
        <g key={`m${f.n}`}>
          <Marker cx={f.cx} cy={f.top + 16} finger={f.n} r={13} label={String(f.n)} />
          <T x={f.cx} y={f.top - 8} size={12} weight={800} anchor="middle" cls="ink">
            {f.name}
          </T>
        </g>
      ))}
      <T x={92} y={150} size={12} weight={800} anchor="end" cls="ink">
        엄지
      </T>
      <T x={92} y={166} size={11.5} weight={600} anchor="end" cls="sub">
        번호 없음
      </T>
      <T x={160} y={284} size={12} weight={700} anchor="middle" cls="sub">
        왼손 (손바닥 쪽에서 본 모습)
      </T>
    </Svg>
  );
}

/* 3-2 색 범례 */
function FingerColors() {
  const rows = [
    { f: 0, label: "0", name: "개방현", text: "손가락을 쓰지 않아요" },
    { f: 1, label: "1", name: "검지", text: "개방에서 온음 위" },
    { f: 2, label: "2", name: "중지", text: "1번에서 온음 위" },
    { f: 3, label: "3", name: "약지", text: "2번에서 반음 위" },
    { f: 4, label: "4", name: "소지", text: "3번에서 온음 위 · 다음 줄 개방음과 같아요" }
  ];
  return (
    <Svg h={306}>
      {rows.map((row, i) => {
        const y = 8 + i * 56;
        return (
          <g key={row.f}>
            <rect x={8} y={y} width={304} height={48} rx={14} className="mf-fill-surface mf-stk-line" />
            <rect x={16} y={y + 5} width={42} height={38} rx={9} fill={ART.wood} />
            <Marker cx={37} cy={y + 24} finger={row.f} r={14} label={row.label} />
            <T x={68} y={y + 21} size={13.5} weight={800} cls="ink" bg="surface" fit={308}>
              {row.name}
            </T>
            <T x={68} y={y + 38} size={11.5} weight={600} cls="sub" bg="surface" fit={308}>
              {row.text}
            </T>
          </g>
        );
      })}
      <T x={160} y={298} size={12} weight={600} anchor="middle" cls="sub">
        색만 보고도 어느 손가락인지 알 수 있어요.
      </T>
    </Svg>
  );
}

/** 줄 한 개를 가로로 눕힌 띠. 0~4번 자리에 마커를 놓는다(on에 든 번호만 진하게, 나머지는 흐리게). */
export function Strip({ str, y, x0, scale, names, on, r = 13, hideOff = false }: { str: StringId; y: number; x0: number; scale: number; names: "note" | "solfege" | "none"; on?: FingerLabel[]; r?: number; hideOff?: boolean }) {
  const px = (semi: number) => x0 + posRatio(semi) * scale;
  const list = (["0", "1", "2", "3", "4"] as FingerLabel[]).map((label) => ({ label, note: getNote(str, label) }));
  return (
    <g>
      <rect x={x0 - 10} y={y - 11} width={px(7) - x0 + 28} height={22} rx={6} fill={ART.wood} />
      <rect x={x0 - 6} y={y - 13} width={6} height={26} rx={2} fill={ART.nut} />
      <line x1={x0 - 10} y1={y} x2={px(7) + 18} y2={y} stroke={ART.string} strokeWidth={2} strokeLinecap="round" />
      {list.map(({ label, note }) => {
        const x = px(FINGERS.find((f) => f.label === label)!.semi);
        const lit = !on || on.includes(label);
        if (!lit && hideOff) return null;
        return (
          <g key={label}>
            <Marker cx={x} cy={y} finger={note.finger} r={r} label={label} ghost={!lit} />
            {names !== "none" && (
              <T x={x} y={y + 30} size={11.5} weight={700} anchor="middle" cls="ink">
                {names === "solfege" ? note.solfege : note.note}
              </T>
            )}
          </g>
        );
      })}
    </g>
  );
}

/* 3-3 A현의 다섯 자리 */
function AStringFive() {
  const x0 = 24;
  const scale = 232;
  const notes = (["0", "1", "2", "3", "4"] as FingerLabel[]).map((f) => getNote("A", f));
  return (
    <Svg h={206}>
      <Strip str="A" y={52} x0={x0} scale={scale} names="solfege" />
      {notes.map((n, i) => {
        const x = x0 + posRatio([0, 2, 4, 5, 7][i]) * scale;
        return (
          <T key={n.fingerLabel} x={x} y={102} size={11.5} weight={600} anchor="middle" cls="sub">
            {n.note}
          </T>
        );
      })}
      <T x={160} y={138} size={14} weight={800} anchor="middle" cls="ink">
        라 → 시 → 도# → 레 → 미
      </T>
      <T x={160} y={160} size={12.5} weight={600} anchor="middle" cls="sub">
        A현은 이 다섯 자리로 한 음씩 올라가요.
      </T>
      <T x={160} y={180} size={12} weight={600} anchor="middle" cls="sub">
        (줄받침 쪽이 왼쪽, 몸통 쪽이 오른쪽)
      </T>
      <T x={160} y={14} size={12} weight={700} anchor="middle" cls="sub">
        A현을 옆으로 눕혀서 그린 그림
      </T>
    </Svg>
  );
}

/* 3-4 네 줄 모두 같은 손 모양 */
function SamePattern() {
  const x0 = 62;
  const scale = 214;
  return (
    <Svg h={296}>
      {(["G", "D", "A", "E"] as StringId[]).map((id, i) => {
        const y = 36 + i * 66;
        return (
          <g key={id}>
            <T x={8} y={y + 5} size={13} weight={800} cls="ink" fit={46}>
              {`${id}현`}
            </T>
            <Strip str={id} y={y} x0={x0} scale={scale} names="note" />
          </g>
        );
      })}
      <T x={160} y={290} size={12} weight={600} anchor="middle" cls="sub">
        손 모양(자리)은 같고, 줄이 바뀌면 소리만 달라져요.
      </T>
    </Svg>
  );
}

/* 3-5 반음 자리(L1·L2·H3) */
function ChromaticSpots() {
  const x0 = 24;
  const scale = 232;
  const all = FINGERS.map((f) => ({ ...f, note: getNote("A", f.label) }));
  const px = (semi: number) => x0 + posRatio(semi) * scale;
  return (
    <Svg h={248}>
      <rect x={x0 - 10} y={30} width={px(7) - x0 + 28} height={22} rx={6} fill={ART.wood} />
      <rect x={x0 - 6} y={28} width={6} height={26} rx={2} fill={ART.nut} />
      <line x1={x0 - 10} y1={41} x2={px(7) + 18} y2={41} stroke={ART.string} strokeWidth={2} strokeLinecap="round" />
      {all.map((f) => (
        <Marker key={f.label} cx={px(f.semi)} cy={41} finger={f.finger} r={12} label={f.label} chromatic={f.isChromatic} />
      ))}
      {/* 이름 줄 */}
      {all.map((f, i) => {
        const x = px(f.semi);
        const dy = i % 2 === 0 ? 0 : 0;
        return (
          <g key={`n${f.label}`}>
            <T x={x} y={82 + dy} size={11.5} weight={800} anchor="middle" cls={f.isChromatic ? "accent" : "ink"}>
              {f.note.solfege}
            </T>
          </g>
        );
      })}
      <T x={8} y={106} size={12.5} weight={800} cls="ink">
        색이 연하고 점선인 자리가 반음 자리예요.
      </T>
      <g>
        <Marker cx={26} cy={138} finger={1} r={12} label="L1" chromatic />
        <T x={46} y={136} size={12.5} weight={800} cls="ink" fit={314}>
          L1 = 낮은 1번
        </T>
        <T x={46} y={152} size={11.5} weight={600} cls="sub" fit={314}>
          개방과 1번 사이
        </T>
        <Marker cx={26} cy={182} finger={2} r={12} label="L2" chromatic />
        <T x={46} y={180} size={12.5} weight={800} cls="ink" fit={314}>
          L2 = 낮은 2번
        </T>
        <T x={46} y={196} size={11.5} weight={600} cls="sub" fit={314}>
          1번과 2번 사이
        </T>
        <Marker cx={172} cy={138} finger={3} r={12} label="H3" chromatic />
        <T x={192} y={136} size={12.5} weight={800} cls="ink" fit={314}>
          H3 = 높은 3번
        </T>
        <T x={192} y={152} size={11.5} weight={600} cls="sub" fit={314}>
          3번과 4번 사이
        </T>
      </g>
      <T x={8} y={232} size={12} weight={600} cls="sub">
        앱에서는 &lsquo;반음 포함&rsquo;을 켰을 때만 나타나요.
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "hand-numbers",
    kind: "svg",
    title: "왼손 손가락 번호",
    caption: "검지가 1번, 중지가 2번, 약지가 3번, 소지(새끼손가락)가 4번이에요. 엄지는 번호가 없고, 개방현은 0번이에요.",
    alt: "손바닥 쪽에서 본 왼손 그림. 엄지는 번호 없이 왼쪽에 있고, 검지는 1번(파랑), 중지는 2번(초록), 약지는 3번(주황), 소지는 4번(보라)이에요.",
    render: () => <HandNumbers />
  },
  {
    id: "finger-colors",
    kind: "svg",
    title: "손가락 색 약속",
    caption: "이 앱은 손가락마다 색이 정해져 있어요. 개방현은 회색, 1번 파랑, 2번 초록, 3번 주황, 4번 보라예요.",
    alt: "손가락 번호별 색 범례. 0번 회색(개방현), 1번 파랑(검지), 2번 초록(중지), 3번 주황(약지), 4번 보라(소지).",
    render: () => <FingerColors />
  },
  {
    id: "a-string-five",
    kind: "svg",
    title: "A현의 다섯 자리",
    caption: "A현에서 개방, 1, 2, 3, 4번을 차례로 누르면 라·시·도#·레·미가 나요.",
    alt: "A현을 옆으로 눕힌 띠 위에 개방(라), 1번(시), 2번(도샵), 3번(레), 4번(미)이 오른쪽으로 갈수록 간격이 좁아지며 놓여 있습니다.",
    render: () => <AStringFive />
  },
  {
    id: "same-pattern",
    kind: "svg",
    title: "네 줄 모두 같은 손 모양",
    caption: "G·D·A·E 모두 개방, 1, 2, 3, 4번 자리가 같은 위치에 있어요. 줄마다 음 이름만 달라져요.",
    alt: "G, D, A, E 네 줄을 가로 띠로 그린 그림. 모든 줄에서 개방, 1, 2, 3, 4번 자리가 같은 위치에 있고 음 이름만 줄마다 다릅니다.",
    render: () => <SamePattern />
  },
  {
    id: "chromatic-spots",
    kind: "svg",
    title: "반음 자리(L1·L2·H3)",
    caption: "기본 5자리 사이에 있는 반음 자리예요. 연한 색과 점선으로 구분하고, 반음 포함을 켰을 때만 보여요.",
    alt: "A현 위의 여덟 자리. 개방, 1, 2, 3, 4번은 진한 색, L1(개방과 1번 사이), L2(1번과 2번 사이), H3(3번과 4번 사이)는 연한 색 점선 동그라미입니다.",
    render: () => <ChromaticSpots />
  }
];
