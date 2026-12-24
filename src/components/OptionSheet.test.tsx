import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPTIONS } from "../lib/storage";
import { OptionSheet, type SheetView } from "./OptionSheet";

function Harness({ initialOpen = false, initialView = "view" as SheetView, onCloseSpy }: { initialOpen?: boolean; initialView?: SheetView; onCloseSpy?: () => void }) {
  const [open, setOpen] = useState(initialOpen);
  const [view, setView] = useState<SheetView>(initialView);
  const close = () => {
    onCloseSpy?.();
    setOpen(false);
  };
  return (
    <>
      <div id="root">
        <button type="button" onClick={() => setOpen(true)}>
          시트 열기
        </button>
      </div>
      <OptionSheet open={open} view={view} options={DEFAULT_OPTIONS} onClose={close} onViewChange={setView} onPatchOptions={vi.fn()} />
    </>
  );
}

describe("OptionSheet 접근성", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
  });

  it("열리면 #root가 inert/aria-hidden 되고, Esc로 닫으면 해제 및 원래 버튼으로 포커스가 돌아온다", async () => {
    render(<Harness />);
    const root = document.getElementById("root")!;
    const opener = screen.getByRole("button", { name: "시트 열기" });
    opener.focus();
    fireEvent.click(opener);

    const dialog = screen.getByRole("dialog", { name: "보기 옵션과 설정" });
    expect(dialog).toBeInTheDocument();
    expect(root).toHaveAttribute("inert");
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "닫기" })).toHaveFocus();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "보기 옵션과 설정" })).toBeNull());
    expect(root).not.toHaveAttribute("inert");
    expect(root).not.toHaveAttribute("aria-hidden");
    expect(opener).toHaveFocus();
  });

  it("Tab/Shift+Tab 포커스가 시트 안에 갇혀 순환한다", () => {
    render(<Harness initialOpen />);
    const dialog = screen.getByRole("dialog", { name: "보기 옵션과 설정" });
    const items = [...dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")];
    const first = items[0];
    const last = items[items.length - 1];

    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(first).toHaveFocus();

    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("탭 목록은 ArrowRight/Home/End 키로 전환되고 tabpanel과 연결된다", () => {
    render(<Harness initialOpen />);
    const dialog = screen.getByRole("dialog", { name: "보기 옵션과 설정" });
    const viewTab = within(dialog).getByRole("tab", { name: "보기" });
    const helpTab = within(dialog).getByRole("tab", { name: "도움말" });
    const settingsTab = within(dialog).getByRole("tab", { name: "설정" });

    expect(viewTab).toHaveAttribute("aria-controls", "sheet-tabpanel");
    expect(within(dialog).getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "sheet-tab-view");

    fireEvent.keyDown(viewTab, { key: "ArrowRight" });
    expect(helpTab).toHaveAttribute("aria-selected", "true");
    expect(helpTab).toHaveFocus();
    expect(within(dialog).getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "sheet-tab-help");

    fireEvent.keyDown(helpTab, { key: "End" });
    expect(settingsTab).toHaveAttribute("aria-selected", "true");
    expect(settingsTab).toHaveFocus();

    fireEvent.keyDown(settingsTab, { key: "Home" });
    expect(viewTab).toHaveAttribute("aria-selected", "true");
    expect(viewTab).toHaveFocus();
  });
});
