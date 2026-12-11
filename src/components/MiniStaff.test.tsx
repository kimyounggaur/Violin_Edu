import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getAllNotes } from "../lib/music/violinData";
import { ledgerSteps, MiniStaff, staffStep, stepY } from "./MiniStaff";

describe("MiniStaff", () => {
  it("[B2] places notes by pitch on the treble staff", () => {
    expect(stepY(staffStep("E4").step)).toBe(54); // 맨 아래 줄
    expect(stepY(staffStep("F5").step)).toBe(22); // 맨 위 줄
    expect(stepY(staffStep("A4").step)).toBe(42); // 아래에서 둘째 칸
    expect(stepY(staffStep("G4").step)).toBe(46); // 아래에서 둘째 줄
    expect(stepY(staffStep("G3").step)).toBeGreaterThan(stepY(staffStep("B5").step));
  });

  it("uses the letter of the chosen spelling and shows the accidental", () => {
    expect(staffStep("C#5")).toEqual({ step: staffStep("C5").step, accidental: "♯" });
    expect(staffStep("Db5")).toEqual({ step: staffStep("D5").step, accidental: "♭" });
  });

  it("adds ledger lines only outside the staff", () => {
    expect(ledgerSteps(staffStep("A4").step)).toEqual([]);
    expect(ledgerSteps(staffStep("G3").step)).toHaveLength(2); // C4, A3 덧줄
    expect(ledgerSteps(staffStep("B5").step)).toHaveLength(1); // A5 덧줄
  });

  it("renders every first-position note without error", () => {
    for (const note of getAllNotes({ includeChromatic: true })) {
      const { container, unmount } = render(<MiniStaff color={note.color} noteName={note.note} />);
      expect(container.querySelector("[data-note-head]")).not.toBeNull();
      unmount();
    }
  });
});
