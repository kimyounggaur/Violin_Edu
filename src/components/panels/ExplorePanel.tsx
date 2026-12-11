import { HelpCircle } from "lucide-react";
import { formatNoteName, formatSolfege, type AccidentalMode, type SelectedNote } from "../../lib/music/violinData";

export function ExplorePanel({ selected, accidental, onOpenHelp }: { selected: SelectedNote; accidental: AccidentalMode; onOpenHelp: () => void }) {
  return (
    <section className="panel-section">
      <p className="eyebrow">탐색</p>
      <h1>
        {selected.stringName} {selected.fingerLabel}번
      </h1>
      <p>
        {formatSolfege(selected, accidental)} · {formatNoteName(selected, accidental)} · {selected.freq.toFixed(2)}Hz
      </p>
      <div className="tip-box">
        바이올린은 프렛이 없는 악기예요. 표시된 위치는 운지를 돕는 가이드이며, 실제 연주는 귀로 음정을 들으며 미세하게 조정합니다.
      </div>
      <button type="button" className="secondary-button" onClick={onOpenHelp}>
        <HelpCircle size={18} />
        학습 이미지 보기
      </button>
    </section>
  );
}
