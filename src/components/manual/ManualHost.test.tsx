import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  failNext: true,
  checkForUpdate: vi.fn()
}));

vi.mock("../../lib/pwa", () => ({
  checkForUpdate: (...args: unknown[]) => state.checkForUpdate(...args)
}));

vi.mock("./ManualDialog", () => ({
  default: function MockManualDialog() {
    if (state.failNext) {
      throw new Error("chunk load failed");
    }
    return <div role="dialog" aria-label="온라인 매뉴얼">매뉴얼 본문</div>;
  }
}));

import { ManualHost } from "./ManualHost";

describe("ManualHost 오류 복구", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    state.failNext = true;
    state.checkForUpdate.mockReset();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    consoleErrorSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  it("불러오기 실패 시 checkForUpdate를 호출하고, 닫았다가 다시 열면 재시도해 열린다", async () => {
    const onClose = vi.fn();
    const baseProps = {
      chapterId: "start",
      figureId: null,
      mode: "explore" as const,
      onClose,
      onNavigate: vi.fn(),
      onAction: vi.fn()
    };

    const { rerender } = render(<ManualHost {...baseProps} open />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("매뉴얼을 불러오지 못했어요.");
    expect(state.checkForUpdate).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    state.failNext = false;
    rerender(<ManualHost {...baseProps} open={false} />);
    rerender(<ManualHost {...baseProps} open />);

    await waitFor(() => expect(screen.getByRole("dialog", { name: "온라인 매뉴얼" })).toBeInTheDocument());
  });

  it("불러오기 실패 후 '다시 시도'를 누르면 곧바로 재시도해 열린다", async () => {
    render(
      <ManualHost
        open
        chapterId="start"
        figureId={null}
        mode="explore"
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onAction={vi.fn()}
      />
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("매뉴얼을 불러오지 못했어요.");
    expect(state.checkForUpdate).toHaveBeenCalledTimes(1);

    state.failNext = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: "온라인 매뉴얼" })).toBeInTheDocument());
  });
});
