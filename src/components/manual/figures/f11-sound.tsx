import { ART, Arrow, Badge, Svg, T } from "./kit";
import { IconCheck, IconHand, IconNote, IconSpeaker } from "./icons";
import { Pin, Ui } from "./ui";
import type { FigureDef } from "./types";

/* 11-1 소리가 나기까지 */
function SoundChain() {
  const steps = [
    { title: "지판을 눌러요", text: "손가락 자리를 탭해요", icon: "hand" },
    { title: "처음 한 번 오디오가 켜져요", text: "브라우저가 '사용자가 눌렀다'를 확인해요", icon: "check" },
    { title: "음 높이를 계산해요", text: "A4 = 440Hz 기준(MIDI 계산)", icon: "note" },
    { title: "소리가 짧게 울려요", text: "컴퓨터가 만든 소리(합성음)예요", icon: "speaker" }
  ] as const;
  return (
    <Svg h={282}>
      {steps.map((step, i) => {
        const y = 8 + i * 58;
        return (
          <g key={step.title}>
            <rect x={8} y={y} width={304} height={46} rx={13} className="mf-fill-surface mf-stk-line" />
            <rect x={16} y={y + 7} width={32} height={32} rx={10} className="mf-fill-accent" />
            <g className="mf-c-accent">
              {step.icon === "hand" && <IconHand cx={32} cy={y + 23} s={20} />}
              {step.icon === "check" && <IconCheck cx={32} cy={y + 23} s={20} />}
              {step.icon === "note" && <IconNote cx={32} cy={y + 23} s={20} />}
              {step.icon === "speaker" && <IconSpeaker cx={32} cy={y + 23} s={20} waves={2} />}
            </g>
            <T x={58} y={y + 20} size={13} weight={800} cls="ink" bg="surface" fit={310}>
              {step.title}
            </T>
            <T x={58} y={y + 37} size={11.5} weight={600} cls="sub" bg="surface" fit={310}>
              {step.text}
            </T>
            {i < steps.length - 1 && <Arrow x1={160} y1={y + 47} x2={160} y2={y + 57} tone="sub" head={5} width={1.8} />}
          </g>
        );
      })}
      <rect x={8} y={242} width={304} height={34} rx={11} className="mf-fill-accent" />
      <T x={160} y={256} size={11.5} weight={800} anchor="middle" cls="ink" bg="accent">
        바이올린을 녹음한 소리가 아니에요.
      </T>
      <T x={160} y={270} size={11.5} weight={600} anchor="middle" cls="sub" bg="accent">
        높이는 정확하지만 음색은 실제 바이올린과 달라요.
      </T>
    </Svg>
  );
}

/* 11-2 소리가 안 날 때 */
function NoSoundChecklist() {
  const items = [
    { title: "소리 아이콘이 켜져 있나요?", text: "맨 위 스피커 아이콘에 ✕ 표시가 있으면 꺼진 거예요. 눌러서 켜요." },
    { title: "화면을 한 번 눌러 보세요", text: "브라우저는 사용자가 누르기 전에는 소리를 켜지 못해요." },
    { title: "기기 음량을 확인해요", text: "음량을 올려요. 아이폰은 옆면 무음 스위치도 확인해요." },
    { title: "이어폰·블루투스를 확인해요", text: "소리가 다른 기기로 나가고 있을 수 있어요." }
  ];
  return (
    <Svg h={324}>
      {items.map((item, i) => {
        const y = 8 + i * 78;
        return (
          <g key={item.title}>
            <rect x={8} y={y} width={304} height={70} rx={13} className="mf-fill-surface mf-stk-line" />
            <Badge x={28} y={y + 22} n={i + 1} r={10} />
            <T x={46} y={y + 27} size={13} weight={800} cls="ink" bg="surface" fit={310}>
              {item.title}
            </T>
            <T x={18} y={y + 47} size={11.5} weight={600} cls="sub" bg="surface" wrap={284} fit={310}>
              {item.text}
            </T>
          </g>
        );
      })}
      <g className="mf-c-ink">
        <IconSpeaker cx={290} cy={28} s={20} waves={2} />
      </g>
    </Svg>
  );
}

/** 작은 와이파이 아이콘 */
function IconWifi({ cx, cy, s = 22, off = false }: { cx: number; cy: number; s?: number; off?: boolean }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
      <path d="M 3 9.5 C 8.4 5 15.6 5 21 9.5" />
      <path d="M 6.4 13.2 C 10 10.2 14 10.2 17.6 13.2" />
      <path d="M 9.8 16.8 C 11.2 15.8 12.8 15.8 14.2 16.8" />
      <circle cx={12} cy={20} r={1.2} fill="currentColor" />
      {off && <path d="M 4 4 L 20 21" strokeWidth={2.6} />}
    </g>
  );
}

/* 11-3 오프라인에서도 열려요 */
function OfflineFlow() {
  const cards = [
    { n: 1, title: "처음 한 번", text: "인터넷에 연결해 열어요", icon: "wifi" },
    { n: 2, title: "자동 저장", text: "필요한 파일이 기기에 저장돼요", icon: "save" },
    { n: 3, title: "그다음부터", text: "인터넷이 없어도 열려요", icon: "off" }
  ] as const;
  return (
    <Svg h={212}>
      {cards.map((card, i) => {
        const x = 8 + i * 104;
        return (
          <g key={card.n}>
            <rect x={x} y={8} width={96} height={134} rx={14} className="mf-fill-surface mf-stk-line" />
            <Badge x={x + 14} y={22} n={card.n} r={8.5} />
            <rect x={x + 28} y={36} width={40} height={40} rx={12} className="mf-fill-accent" />
            <g className="mf-c-accent">
              {card.icon === "wifi" && <IconWifi cx={x + 48} cy={56} s={26} />}
              {card.icon === "off" && <IconWifi cx={x + 48} cy={56} s={26} off />}
              {card.icon === "save" && (
                <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                  <path d={`M ${x + 48} ${46} L ${x + 48} ${60} M ${x + 42} ${55} L ${x + 48} ${61} L ${x + 54} ${55}`} />
                  <path d={`M ${x + 40} ${64} L ${x + 40} ${68} L ${x + 56} ${68} L ${x + 56} ${64}`} />
                </g>
              )}
            </g>
            <T x={x + 48} y={94} size={12.5} weight={800} anchor="middle" cls="ink" bg="surface" fit={x + 94}>
              {card.title}
            </T>
            <T x={x + 48} y={110} size={11} weight={600} anchor="middle" cls="sub" bg="surface" wrap={82} fit={x + 94}>
              {card.text}
            </T>
          </g>
        );
      })}
      {[0, 1].map((i) => (
        <Arrow key={i} x1={104 + i * 104} y1={72} x2={110 + i * 104} y2={72} tone="sub" head={5} width={1.8} />
      ))}
      <rect x={8} y={152} width={304} height={52} rx={12} className="mf-fill-soft mf-stk-line" />
      <T x={18} y={172} size={11.5} weight={800} cls="ink" fit={310}>
        새 버전은 인터넷이 있을 때 받아와요.
      </T>
      <T x={18} y={190} size={11.5} weight={600} cls="sub" fit={310}>
        처음에는 인터넷이 잘 되는 곳에서 한 번 열어 두세요.
      </T>
    </Svg>
  );
}

/* 11-4 새 버전 알림(앱 화면) */
function UpdateToastUi() {
  return (
    <Ui>
      <div className="update-toast gutter">
        <Pin n={1} at="l" block>
          <span>새 버전이 준비됐어요.</span>
        </Pin>
        <Pin n={2} at="tr">
          <button type="button" className="primary-button" tabIndex={-1}>
            지금 적용
          </button>
        </Pin>
        <Pin n={3} at="tr">
          <button type="button" className="secondary-button" tabIndex={-1}>
            나중에
          </button>
        </Pin>
      </div>
    </Ui>
  );
}

/* 11-5 홈 화면에 추가 */
/** 앱 화면을 아주 단순하게 줄인 그림(머리줄·지판·아래 탭) */
function MiniApp({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const boardY = y + 20;
  const boardH = h - 20 - 26;
  const lanes = [0, 1, 2, 3].map((i) => boardY + 10 + (i * (boardH - 20)) / 3);
  const dots: Array<[number, number, string]> = [
    [x + w * 0.32, lanes[2], "#2563EB"],
    [x + w * 0.5, lanes[1], "#16A34A"],
    [x + w * 0.68, lanes[0], "#EA580C"]
  ];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} className="mf-fill-soft" />
      <rect x={x} y={y} width={w} height={16} rx={8} className="mf-fill-surface" />
      <circle cx={x + 10} cy={y + 8} r={3.2} className="mf-fill-accent-solid" />
      <rect x={x + 18} y={y + 6} width={26} height={4} rx={2} className="mf-fill-sub" />
      <circle cx={x + w - 22} cy={y + 8} r={3.6} className="mf-fill-sub" />
      <circle cx={x + w - 10} cy={y + 8} r={3.6} className="mf-fill-sub" />
      <rect x={x + 5} y={boardY} width={w - 10} height={boardH} rx={5} fill={ART.wood} />
      {lanes.map((ly) => (
        <line key={ly} x1={x + 9} y1={ly} x2={x + w - 9} y2={ly} stroke="#c9c2b6" strokeWidth={1} opacity={0.75} />
      ))}
      {dots.map(([dx, dy, color]) => (
        <circle key={color} cx={dx} cy={dy} r={5.2} fill={color} stroke="#ffffff" strokeWidth={1} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={x + 5 + i * ((w - 10) / 4)} y={y + h - 18} width={(w - 10) / 4 - 3} height={12} rx={5} className={i === 0 ? "mf-fill-accent-solid" : "mf-fill-surface"} />
      ))}
    </g>
  );
}

/* 11-5 홈 화면에 추가 */
function AddToHome() {
  return (
    <Svg h={262}>
      {/* 브라우저로 열었을 때 */}
      <rect x={8} y={8} width={104} height={176} rx={14} className="mf-fill-surface mf-stk-strong" strokeWidth={2} />
      <rect x={14} y={14} width={92} height={20} rx={9} className="mf-fill-soft" />
      <T x={60} y={28} size={11} weight={700} anchor="middle" cls="sub" bg="soft" fit={106}>
        주소창 · 메뉴
      </T>
      <MiniApp x={14} y={40} w={92} h={138} />
      <T x={60} y={204} size={12} weight={800} anchor="middle" cls="ink">
        {"브라우저로\n열었을 때"}
      </T>
      {/* 홈 화면 앱 */}
      <rect x={208} y={8} width={104} height={176} rx={14} className="mf-fill-surface mf-stk-strong" strokeWidth={2} />
      <MiniApp x={214} y={14} w={92} h={164} />
      <T x={260} y={204} size={12} weight={800} anchor="middle" cls="ink">
        {"홈 화면 앱으로\n열었을 때"}
      </T>
      <T x={260} y={238} size={11.5} weight={600} anchor="middle" cls="sub">
        {"주소창 없이\n화면을 넓게 써요"}
      </T>
      {/* 가운데: 하는 일 */}
      <T x={160} y={80} size={12} weight={800} anchor="middle" cls="accent">
        홈 화면에 추가
      </T>
      <Arrow x1={118} y1={92} x2={202} y2={92} tone="accent" head={7} width={2.4} />
      <T x={160} y={112} size={11.5} weight={600} anchor="middle" cls="sub" wrap={92}>
        공유 또는 ⋮ 메뉴에서
      </T>
    </Svg>
  );
}

/* 11-6 이 기기에 저장되는 것 */
function SavedSettings() {
  const saved = ["보기 옵션 전부", "소리 · 햅틱 · 다크 모드", "연습곡 빠르기", "처음 안내를 봤는지"];
  const notSaved = ["퀴즈 진행과 점수", "지금 선택한 음", "연습곡 재생 위치"];
  return (
    <Svg h={274}>
      <rect x={8} y={8} width={304} height={126} rx={14} className="mf-fill-surface mf-stk-line" />
      <T x={20} y={30} size={13} weight={800} cls="success" bg="surface">
        이 기기에 저장돼요
      </T>
      {saved.map((item, i) => (
        <T key={item} x={32} y={54 + i * 20} size={11.5} weight={600} cls="ink" bg="surface" fit={308}>
          {item}
        </T>
      ))}
      <rect x={8} y={146} width={304} height={92} rx={14} className="mf-fill-soft mf-stk-line" />
      <T x={20} y={168} size={13} weight={800} cls="sub" bg="soft">
        저장되지 않아요
      </T>
      {notSaved.map((item, i) => (
        <T key={item} x={32} y={190 + i * 17} size={11.5} weight={600} cls="ink" bg="soft">
          {item}
        </T>
      ))}
      <T x={160} y={262} size={11.5} weight={600} anchor="middle" cls="sub" wrap={304} fit={316}>
        브라우저의 사이트 데이터를 지우면 처음 상태로 돌아가요.
      </T>
    </Svg>
  );
}

export const figures: FigureDef[] = [
  {
    id: "sound-chain",
    kind: "svg",
    title: "소리가 나기까지",
    caption: "지판을 누르면 소리가 나는 과정이에요. 소리는 컴퓨터가 만든 합성음이라 실제 바이올린 소리와는 음색이 달라요.",
    alt: "지판 누르기, 처음 한 번 오디오 켜기, 음 높이 계산(A4=440Hz), 합성음 재생의 네 단계. 바이올린 녹음이 아니라는 안내가 있습니다.",
    render: () => <SoundChain />
  },
  {
    id: "no-sound-checklist",
    kind: "svg",
    title: "소리가 안 날 때 확인할 것",
    caption: "위에서부터 차례로 확인해 보세요. 대부분은 소리가 꺼져 있거나, 화면을 아직 한 번도 누르지 않은 경우예요.",
    alt: "소리가 안 날 때 점검 네 가지. 소리 아이콘 켜기, 화면 한 번 누르기, 기기 음량과 무음 스위치 확인, 이어폰과 블루투스 연결 확인.",
    render: () => <NoSoundChecklist />
  },
  {
    id: "offline-flow",
    kind: "svg",
    title: "오프라인에서도 열려요",
    caption: "한 번 열어 두면 필요한 파일이 기기에 저장돼서, 이후에는 인터넷이 없어도 열려요.",
    alt: "처음 한 번 인터넷에 연결해 앱 열기, 필요한 파일 자동 저장, 그다음부터 인터넷 없이 열기의 세 단계. 새 버전은 인터넷이 있을 때 받아옵니다.",
    render: () => <OfflineFlow />
  },
  {
    id: "update-toast-ui",
    kind: "ui",
    title: "새 버전 알림",
    caption: "앱을 켜 둔 사이 새 버전이 준비되면 아래쪽에 이 막대가 떠요.",
    alt: "새 버전이 준비됐어요 안내 막대와 지금 적용, 나중에 두 버튼.",
    legend: ["새 버전이 준비됐다는 안내", "지금 적용 — 화면을 다시 불러와 새 버전으로 바꿔요.", "나중에 — 막대만 닫아요. 앱을 다시 열 때 새 버전이 보여요."],
    render: () => <UpdateToastUi />
  },
  {
    id: "add-to-home",
    kind: "svg",
    title: "홈 화면에 추가",
    caption: "브라우저 메뉴(공유 또는 ⋮)에서 '홈 화면에 추가'를 고르면 앱처럼 열 수 있어요. 메뉴 이름은 기기와 브라우저마다 조금 달라요.",
    alt: "브라우저로 열었을 때는 위쪽에 주소창이 있고, 홈 화면에 추가한 앱으로 열면 주소창 없이 화면을 더 넓게 쓰는 모습을 비교한 그림입니다.",
    render: () => <AddToHome />
  },
  {
    id: "saved-settings",
    kind: "svg",
    title: "이 기기에 저장되는 것",
    caption: "설정은 이 기기의 브라우저에만 저장돼요. 다른 기기나 다른 브라우저와는 나뉘어 있어요.",
    alt: "이 기기에 저장되는 것은 보기 옵션, 소리·햅틱·다크 모드, 연습곡 빠르기, 처음 안내를 봤는지입니다. 퀴즈 진행과 점수, 선택한 음, 연습곡 재생 위치는 저장되지 않습니다.",
    render: () => <SavedSettings />
  }
];
