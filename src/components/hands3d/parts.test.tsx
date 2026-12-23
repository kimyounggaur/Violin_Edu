import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getNote } from "../../lib/music/violinData";
import { HandsCaption } from "./HandsCaption";
import { NotePad } from "./NotePad";
import { ViewSwitch } from "./ViewSwitch";
import { stageViews } from "./views";

afterEach(cleanup);

const text = { showFinger: true, showSolfege: true, showNoteName: false, accidental: "sharp" } as const;

describe("작은 지판", () => {
  const pad = (props: Partial<Parameters<typeof NotePad>[0]> = {}) => {
    const onSelect = vi.fn();
    render(<NotePad includeChromatic={false} leftHanded={false} onSelect={onSelect} {...text} {...props} />);
    return { onSelect, keys: screen.getAllByRole("button").map((button) => button.getAttribute("aria-label")!) };
  };

  it("기본 20자리를 큰 지판과 같은 방향으로 놓는다(왼쪽이 G현, 위가 개방현)", () => {
    const { keys } = pad();
    expect(keys).toHaveLength(20);
    expect(keys.slice(0, 5).map((name) => name.split(",")[0])).toEqual(["G현 개방현", "D현 개방현", "A현 개방현", "E현 개방현", "G현 1번 손가락"]);
  });

  it("반음을 켜면 32자리가 되고, 왼손잡이 보기에서는 줄 순서가 뒤집힌다", () => {
    const { keys } = pad({ includeChromatic: true, leftHanded: true });
    expect(keys).toHaveLength(32);
    expect(keys.slice(0, 4).map((name) => name[0])).toEqual(["E", "A", "D", "G"]);
  });

  it("누른 자리의 음을 넘기고, 고른 자리와 누를 자리를 표시한다", () => {
    const { onSelect } = pad({ selectedKey: "A:2", targetKey: "E:1" });
    const button = screen.getByRole("button", { name: /^A현 2번 손가락/ });
    expect(button).toHaveClass("is-active");
    expect(screen.getByRole("button", { name: /^E현 1번 손가락/ })).toHaveClass("is-target");
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ key: "A:2", note: "C#5" }));
  });
});

describe("보기 방식 버튼", () => {
  it("좁은 화면과 넓은 화면의 이름이 다르고, 고른 쪽을 알린다", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ViewSwitch on={false} wide={false} failure={null} outdated={false} onChange={onChange} />);
    const group = screen.getByRole("group", { name: "보기 방식" });
    expect(within(group).getByRole("button", { name: "지판" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(group).getByRole("button", { name: "3D 손" }));
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<ViewSwitch on wide failure={null} outdated={false} onChange={onChange} />);
    expect(within(group).getByRole("button", { name: "3D 손 함께 보기" })).toHaveAttribute("aria-pressed", "true");
  });

  it("3D를 열지 못한 까닭을 상황에 맞게 알린다", () => {
    const { rerender } = render(<ViewSwitch on={false} wide={false} failure="load" outdated={false} onChange={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("인터넷 연결을 확인하고");
    rerender(<ViewSwitch on={false} wide={false} failure="load" outdated onChange={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("새 버전이 나와서");
    rerender(<ViewSwitch on={false} wide={false} failure="webgl" outdated onChange={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("3D 화면을 그릴 수 없어서");
    rerender(<ViewSwitch on wide={false} failure="webgl" outdated onChange={() => undefined} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("무대의 지금 음 안내", () => {
  it("계이름, 음이름, 줄과 손가락, 활 방향을 적는다", () => {
    const { container, rerender } = render(<HandsCaption note={getNote("A", "2")} lead="시범 3/5" bow={1} accidental="sharp" />);
    expect(container).toHaveTextContent("시범 3/5도#C#5A현 2번내림활");
    rerender(<HandsCaption note={getNote("A", "2")} bow={-1} accidental="flat" />);
    expect(container).toHaveTextContent("레♭Db5A현 2번올림활");
    rerender(<HandsCaption note={getNote("E", "0")} bow={null} accidental="sharp" />);
    expect(container).toHaveTextContent("미E5E현 개방현");
  });

  it("쉬는 동안에는 음을 적지 않는다", () => {
    const { container } = render(<HandsCaption note={null} resting="문제를 푸는 동안 손은 쉬어요" bow={1} accidental="sharp" />);
    expect(container).toHaveTextContent(/^문제를 푸는 동안 손은 쉬어요$/);
  });
});

describe("시점", () => {
  it("왼손잡이 보기에서는 짚는 손이 오른손이다", () => {
    expect(stageViews(false).map((view) => view.label)).toEqual(["양손", "왼손", "오른손", "내 눈"]);
    expect(stageViews(true).map((view) => view.label)).toEqual(["양손", "오른손", "왼손", "내 눈"]);
    expect(stageViews(true).map((view) => view.id)).toEqual(["both", "left", "bow", "eye"]);
  });
});
