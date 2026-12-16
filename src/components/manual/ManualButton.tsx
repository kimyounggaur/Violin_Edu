import { BookOpenText } from "lucide-react";

/** 헤더 버튼의 겉모습(진짜 버튼과 매뉴얼 속 설명 그림이 같은 모양을 쓴다) */
export function ManualButtonFace() {
  return (
    <>
      <BookOpenText size={20} aria-hidden="true" />
      <span className="manual-button-label">매뉴얼</span>
    </>
  );
}

/** 상단 헤더의 "매뉴얼" 버튼. 좁은 화면에서는 아이콘만 보인다(이름은 aria-label로 항상 있음). */
export function ManualButton({ onOpen, onWarm }: { onOpen: () => void; onWarm: () => void }) {
  return (
    <button
      type="button"
      className="manual-button"
      aria-label="온라인 매뉴얼 열기"
      aria-haspopup="dialog"
      data-manual-trigger=""
      onClick={onOpen}
      onPointerEnter={onWarm}
      onFocus={onWarm}
      onTouchStart={onWarm}
    >
      <ManualButtonFace />
    </button>
  );
}
