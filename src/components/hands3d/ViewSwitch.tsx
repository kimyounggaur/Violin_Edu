import { warmHands, type HandsFailure } from "./HandsHost";

const FAILURE_TEXT: Record<HandsFailure | "outdated", string> = {
  load: "3D 손을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 지판은 그대로 쓸 수 있어요.",
  outdated: "새 버전이 나와서 3D 손을 불러오지 못했어요. 앱을 새로 열면 볼 수 있어요.",
  webgl: "이 기기에서는 3D 화면을 그릴 수 없어서 지판으로 보여 드려요."
};

interface ViewSwitchProps {
  on: boolean;
  /** 넓은 화면에서는 지판을 그대로 두고 옆에 3D 손을 함께 보여 준다 */
  wide: boolean;
  failure: HandsFailure | null;
  /** 새 버전이 배포된 뒤라 이 화면의 3D 파일이 서버에 없을 수 있다 */
  outdated: boolean;
  onChange: (on: boolean) => void;
}

/** 지판만 볼지 3D 손을 볼지 고르는 단추 */
export function ViewSwitch({ on, wide, failure, outdated, onChange }: ViewSwitchProps) {
  return (
    <div className="view-switch-wrap">
      <div className="view-switch" role="group" aria-label="보기 방식">
        <button type="button" aria-pressed={!on} onClick={() => onChange(false)}>
          {wide ? "지판만" : "지판"}
        </button>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => onChange(true)}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") warmHands();
          }}
        >
          {wide ? "3D 손 함께 보기" : "3D 손"}
        </button>
      </div>
      {failure && !on && (
        <p className="view-notice" role="status">
          {FAILURE_TEXT[failure === "load" && outdated ? "outdated" : failure]}
        </p>
      )}
    </div>
  );
}
