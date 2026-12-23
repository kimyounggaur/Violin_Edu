import { Component, lazy, Suspense, useMemo, type MutableRefObject, type ReactNode } from "react";
import type { BowDirection, Stroke } from "../../lib/hands3d/bowing";
import { fetchHandsFile } from "./handsFile";
import { HandsLoading } from "./HandsLoading";
import type { HandsStageProps } from "./HandsStage";
// 무대의 꾸밈은 앱 본체에 넣는다. 지연 로딩한 CSS 는 한 번 실패하면 Vite 가 다시 받지 않아서, 다시 켰을 때 꾸밈 없이 뜬다
import "./hands.css";

/** 3D 무대(three.js 와 손·악기 자료)는 "3D 손"을 처음 누를 때 따로 내려받는다. 앱의 첫 화면에는 영향이 없다. */
const importStage = () => import("./HandsStage");

/** 엔진과 자료를 함께 받기 시작한다(마우스가 단추에 올라올 때, 그리고 무대를 열 때) */
export function warmHands() {
  void importStage().catch(() => undefined);
  void fetchHandsFile().catch(() => undefined);
}

/** load: 내려받지 못함(인터넷이 끊겼거나 새 버전으로 바뀜), webgl: 이 기기에서 3D를 그릴 수 없음 */
export type HandsFailure = "load" | "webgl";

/** 앱이 두 손에게 시키는 일. 시각은 모두 performance.now 기준 ms */
export interface HandsHandle {
  /** 음 하나를 켠다. at 은 소리가 귀에 들리는 때다. 고른 활 방향을 돌려준다 */
  play: (note: { key: string; at: number; ms: number; beats?: number; stroke?: Stroke }) => BowDirection;
  /** 곡을 시작하기 전: 활을 활털 uc(mm) 자리로 옮기고 왼손을 첫 자리에 둔다 */
  prepare: (key: string, uc: number, ms: number) => void;
  /** 활 없이 왼손만 그 자리를 짚는다 */
  point: (key: string) => void;
  /** 활을 줄에서 든다 */
  rest: () => void;
  /** 어느 자리도 짚지 않는 쉬는 자세(퀴즈의 답이 보이지 않게) */
  neutral: () => void;
}

class LoadBoundary extends Component<{ onFail: (reason: HandsFailure) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D 무대를 열지 못했습니다", error);
    this.props.onFail("load");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface HostProps extends Omit<HandsStageProps, "handle"> {
  handle: MutableRefObject<HandsHandle | null>;
  /** 열 때마다 늘어나는 번호. 실패한 뒤 다시 누르면 새로 내려받게 한다 */
  attempt: number;
}

export function HandsHost({ attempt, ...props }: HostProps) {
  // React 는 lazy 컴포넌트의 실패를 기억하므로, 다시 열 때는 새로 만든다
  const Stage = useMemo(() => {
    warmHands();
    return lazy(importStage);
  }, [attempt]);
  return (
    <LoadBoundary key={attempt} onFail={props.onFail}>
      <Suspense
        fallback={
          <section className="hands-stage" aria-label="3D 양손" data-state="loading">
            <div className="hands-viewport">
              <HandsLoading />
            </div>
          </section>
        }
      >
        <Stage {...props} />
      </Suspense>
    </LoadBoundary>
  );
}
