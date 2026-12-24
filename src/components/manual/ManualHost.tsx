import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import type { AppMode } from "../../lib/music/violinData";
import { checkForUpdate } from "../../lib/pwa";
import type { ManualAction } from "./content";

/** 매뉴얼 본체(본문·삽화 80장)는 처음 열 때 따로 내려받는다. 앱의 첫 화면에는 영향이 없다. */
const importDialog = () => import("./ManualDialog");

/** 버튼에 손가락·포인터가 닿을 때 미리 내려받기 시작한다(열 때 기다림을 줄이려는 것) */
export function warmManual() {
  void importDialog().catch(() => undefined);
}

interface HostProps {
  open: boolean;
  chapterId: string | null;
  figureId: string | null;
  mode: AppMode;
  onClose: () => void;
  onNavigate: (chapterId: string, figureId?: string | null) => void;
  onAction: (action: ManualAction) => void;
}

/** 내려받기에 실패했을 때(인터넷이 끊겼거나 새 버전으로 바뀌어 파일이 사라진 경우) */
class LoadBoundary extends Component<{ onRetry: () => void; onClose: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("매뉴얼을 열지 못했습니다", error);
    checkForUpdate();
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="manual-notice is-error" role="alert">
        <span>매뉴얼을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</span>
        <button type="button" className="primary-button" onClick={this.props.onRetry}>
          다시 시도
        </button>
        <button type="button" className="secondary-button" onClick={this.props.onClose}>
          닫기
        </button>
      </div>
    );
  }
}

export function ManualHost({ open, chapterId, figureId, mode, onClose, onNavigate, onAction }: HostProps) {
  const [attempt, setAttempt] = useState(0);
  // 실패한 뒤 다시 시도할 때는 새 lazy 컴포넌트가 필요하다(React는 실패한 결과를 기억한다)
  const Dialog = useMemo(() => lazy(importDialog), [attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const retry = () => setAttempt((count) => count + 1);
  const closeAfterError = () => {
    setAttempt((count) => count + 1);
    onClose();
  };
  return (
    <LoadBoundary key={attempt} onRetry={retry} onClose={closeAfterError}>
      <Suspense
        fallback={
          <div className="manual-notice" role="status">
            매뉴얼을 여는 중이에요…
          </div>
        }
      >
        <Dialog chapterId={chapterId} figureId={figureId} mode={mode} onClose={onClose} onNavigate={onNavigate} onAction={onAction} />
      </Suspense>
    </LoadBoundary>
  );
}
