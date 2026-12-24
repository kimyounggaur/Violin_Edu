import { AnimatePresence, motion } from "framer-motion";
import { HelpCircle, Settings, SlidersHorizontal, XCircle } from "lucide-react";
import { useEffect, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import violinBow from "../assets/help/violin-bow.png";
import violinMute from "../assets/help/violin-mute.png";
import violinParts from "../assets/help/violin-parts.png";
import violinPizzicato from "../assets/help/violin-pizzicato.png";
import violinPosture from "../assets/help/violin-posture.png";
import violinTuningRange from "../assets/help/violin-tuning-range.png";
import type { DisplayOptions } from "../lib/music/violinData";

export type SheetView = "view" | "help" | "settings";

const SHEET_TABS: ReadonlyArray<readonly [SheetView, string]> = [
  ["view", "보기"],
  ["help", "도움말"],
  ["settings", "설정"]
];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[inert], [hidden]") && getComputedStyle(el).visibility !== "hidden");
}

// 진동을 지원하지 않는 브라우저(예: 아이폰 Safari)에서는 햅틱 설정을 숨긴다
const CAN_VIBRATE = typeof navigator !== "undefined" && "vibrate" in navigator;

const HELP_IMAGES = [
  {
    src: violinParts,
    title: "바이올린 부위별 명칭",
    body: "지판, 줄, 브리지, 턱받침의 위치를 먼저 익혀요. 오늘 누르는 손가락 위치는 모두 지판 위에서 움직입니다."
  },
  {
    src: violinBow,
    title: "활의 기본 구조",
    body: "활털이 현을 지나가며 소리를 만들어요. 지판에서 음을 찾은 뒤에는 활이 한 현만 지나가게 천천히 켜보세요."
  },
  {
    src: violinTuningRange,
    title: "튜닝과 음역대",
    body: "기본 조율은 G-D-A-E입니다. 이 앱의 모든 소리는 A4=440Hz와 MIDI 계산으로 만들어집니다."
  },
  {
    src: violinPosture,
    title: "현 잡기와 활 자세",
    body: "손가락은 세게 누르기보다 정확한 위치를 찾는 것이 먼저예요. 어깨와 손목에 힘을 빼고 시작해요."
  },
  {
    src: violinPizzicato,
    title: "피치카토",
    body: "활 없이 손가락으로 현을 뜯어도 음정을 확인할 수 있어요. 처음에는 피치카토로 위치를 익혀도 좋습니다."
  },
  {
    src: violinMute,
    title: "약음기",
    body: "소리를 작게 만드는 도구예요. 조용히 연습해야 할 때도 지판 위치와 계이름 학습은 계속할 수 있습니다."
  }
];

export function OptionSheet({
  open,
  view,
  options,
  onClose,
  onViewChange,
  onPatchOptions
}: {
  open: boolean;
  view: SheetView;
  options: DisplayOptions;
  onClose: () => void;
  onViewChange: (view: SheetView) => void;
  onPatchOptions: (patch: Partial<DisplayOptions>) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // 열리면 뒤쪽 앱을 비활성화하고 닫기 버튼으로 초점을 옮기며 Esc로 닫는다. 닫히면 연 버튼으로 초점을 돌려준다(B6).
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const app = document.getElementById("root");
    app?.setAttribute("inert", "");
    app?.setAttribute("aria-hidden", "true");
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      app?.removeAttribute("inert");
      app?.removeAttribute("aria-hidden");
      opener?.focus?.();
    };
  }, [open]);

  const onSheetKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    const root = sheetRef.current;
    if (!root) return;
    const items = focusables(root);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const outside = !active || !root.contains(active);
    if (event.shiftKey && (active === first || active === root || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  };

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = SHEET_TABS.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    if (next < 0) return;
    event.preventDefault();
    onViewChange(SHEET_TABS[next][0]);
    tabRefs.current[next]?.focus();
  };

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            ref={sheetRef}
            className="bottom-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="보기 옵션과 설정"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            onKeyDown={onSheetKeyDown}
          >
            <div className="sheet-header">
              <div className="sheet-tabs" role="tablist" aria-label="시트 보기">
                {SHEET_TABS.map(([id, label], index) => (
                  <button
                    key={id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`sheet-tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={view === id}
                    aria-controls="sheet-tabpanel"
                    tabIndex={view === id ? 0 : -1}
                    onClick={() => onViewChange(id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="닫기">
                <XCircle size={20} />
              </button>
            </div>
            <div id="sheet-tabpanel" role="tabpanel" aria-labelledby={`sheet-tab-${view}`}>
              {view === "view" && <ViewOptions options={options} onPatchOptions={onPatchOptions} />}
              {view === "help" && <HelpPanel />}
              {view === "settings" && <SettingsPanel options={options} onPatchOptions={onPatchOptions} />}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document === "undefined" ? content : createPortal(content, document.body);
}

function ToggleRow({
  label,
  description,
  checked,
  onChange
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function ViewOptions({ options, onPatchOptions }: { options: DisplayOptions; onPatchOptions: (patch: Partial<DisplayOptions>) => void }) {
  return (
    <div className="sheet-body">
      <h2>
        <SlidersHorizontal size={20} />
        보기 옵션
      </h2>
      <ToggleRow label="계이름" description="도레미를 마커에 함께 표시" checked={options.showSolfege} onChange={(showSolfege) => onPatchOptions({ showSolfege })} />
      <ToggleRow label="음이름" description="A4, C#5 같은 음높이 표시" checked={options.showNoteName} onChange={(showNoteName) => onPatchOptions({ showNoteName })} />
      <ToggleRow label="손가락 번호" description="색만으로 구분하지 않도록 번호 유지" checked={options.showFinger} onChange={(showFinger) => onPatchOptions({ showFinger })} />
      <ToggleRow label="반음 포함" description="L1, L2, H3를 흐리게 추가" checked={options.includeChromatic} onChange={(includeChromatic) => onPatchOptions({ includeChromatic })} />
      <ToggleRow label="왼손잡이 보기" description="현 순서를 반대로 확인" checked={options.leftHanded} onChange={(leftHanded) => onPatchOptions({ leftHanded })} />
      <div className="segmented full">
        <button type="button" className={options.accidental === "sharp" ? "active" : ""} onClick={() => onPatchOptions({ accidental: "sharp" })}>
          # 기준
        </button>
        <button type="button" className={options.accidental === "flat" ? "active" : ""} onClick={() => onPatchOptions({ accidental: "flat" })}>
          ♭ 기준
        </button>
      </div>
      <div className="legend-note">2·3번은 반음이라 손가락 사이가 가까워지는 자리예요. 반음 위치는 기본 운지를 익힌 뒤 켜보세요.</div>
    </div>
  );
}

function SettingsPanel({ options, onPatchOptions }: { options: DisplayOptions; onPatchOptions: (patch: Partial<DisplayOptions>) => void }) {
  return (
    <div className="sheet-body">
      <h2>
        <Settings size={20} />
        설정
      </h2>
      <ToggleRow label="소리" description="첫 탭에서 오디오를 켜고 음을 재생" checked={options.soundOn} onChange={(soundOn) => onPatchOptions({ soundOn })} />
      {CAN_VIBRATE && (
        <ToggleRow label="햅틱" description="누를 때 짧게 진동" checked={options.haptics} onChange={(haptics) => onPatchOptions({ haptics })} />
      )}
      <ToggleRow label="다크 모드" description="OLED 친화 색상으로 전환" checked={options.darkMode} onChange={(darkMode) => onPatchOptions({ darkMode })} />
      <label className="range-control">
        <span>연습곡 빠르기 {options.bpm} BPM</span>
        <input type="range" min="50" max="120" value={options.bpm} onChange={(event) => onPatchOptions({ bpm: Number(event.target.value) })} />
      </label>
    </div>
  );
}

function HelpPanel() {
  const cards = useMemo(() => HELP_IMAGES, []);

  return (
    <div className="sheet-body">
      <h2>
        <HelpCircle size={20} />
        학습 이미지
      </h2>
      <div className="help-grid">
        {cards.map((item) => (
          <article className="help-card" key={item.src}>
            <img src={item.src} alt={item.title} loading="lazy" />
            <div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
