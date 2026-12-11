import { describe, expect, it } from "vitest";
import { computeBoardGeometry, MIN_GAP, requiredBoardHeight } from "./fingerboardGeometry";
import { getAllNotes, STRINGS } from "./music/violinData";

function centres(width: number, height: number, includeChromatic: boolean) {
  const g = computeBoardGeometry({ width, height }, includeChromatic);
  return getAllNotes({ includeChromatic }).map((note) => {
    const index = STRINGS.findIndex((s) => s.id === note.stringId);
    return { key: note.key, x: g.stringX(index, note.posRatio), y: g.rowY(note.posRatio), g };
  });
}

describe("fingerboardGeometry", () => {
  const widths = [250, 296, 336, 366, 500, 569, 744, 1100];
  const heights = [0, 560, 635, 900];

  for (const includeChromatic of [false, true]) {
    it(`keeps every touch target at least ${MIN_GAP}px apart (반음 ${includeChromatic ? "포함" : "제외"})`, () => {
      for (const width of widths) {
        for (const height of heights) {
          const points = centres(width, height, includeChromatic);
          let min = Infinity;
          for (let i = 0; i < points.length; i++)
            for (let j = i + 1; j < points.length; j++) min = Math.min(min, Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y));
          expect(min, `${width}x${height}`).toBeGreaterThanOrEqual(MIN_GAP - 0.01);
        }
      }
    });

    it(`keeps every target inside the board (반음 ${includeChromatic ? "포함" : "제외"})`, () => {
      for (const width of widths) {
        for (const height of heights) {
          for (const p of centres(width, height, includeChromatic)) {
            expect(p.x - 24).toBeGreaterThanOrEqual(0);
            expect(p.x + 24).toBeLessThanOrEqual(p.g.width);
            expect(p.y + 24).toBeLessThanOrEqual(p.g.height);
          }
        }
      }
    });
  }

  it("asks for a taller board when chromatic positions are shown", () => {
    expect(requiredBoardHeight(true)).toBeGreaterThan(requiredBoardHeight(false));
    expect(computeBoardGeometry({ width: 336, height: 500 }, true).height).toBe(requiredBoardHeight(true));
  });
});
