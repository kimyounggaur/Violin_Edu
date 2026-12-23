import { describe, expect, it } from "vitest";
import { SOLFEGE_SEQUENCES, SONGS } from "../music/songs";
import { BOW, bowName, nextStroke, planStrokes } from "./bowing";

describe("활 배분", () => {
  it("작은별은 내림활로 시작해 번갈아 긋고, 둘째 줄은 올림활로 시작한다", () => {
    const strokes = planStrokes(SONGS[0].notes.map((note) => note[3]));
    expect(strokes.map((stroke) => (stroke.dir === 1 ? "↓" : "↑")).join("")).toBe("↓↑↓↑↓↑↓↑↓↑↓↑↓↑");
    expect(strokes[0]).toEqual({ dir: 1, from: 140, to: 320 });
    expect(strokes[6]).toEqual({ dir: 1, from: 140, to: 500 }); // 두 박 '별'
    expect(strokes[7]).toEqual({ dir: -1, from: 500, to: 320 }); // 둘째 줄 '아'
    expect(strokes[13]).toEqual({ dir: -1, from: 500, to: 140 }); // 두 박 '네'
  });

  it("앞 음이 끝난 자리에서 다음 음이 시작되고, 쓸 수 있는 구간을 벗어나지 않는다", () => {
    for (const notes of [SONGS[0].notes, SONGS[1].notes, ...SOLFEGE_SEQUENCES.map((item) => item.notes)]) {
      const strokes = planStrokes(notes.map((note) => note[3]));
      strokes.forEach((stroke, index) => {
        if (index) expect(stroke.from).toBe(strokes[index - 1].to);
        expect(Math.sign(stroke.to - stroke.from)).toBe(stroke.dir);
        for (const at of [stroke.from, stroke.to]) {
          expect(at).toBeGreaterThanOrEqual(BOW.min);
          expect(at).toBeLessThanOrEqual(BOW.max);
        }
      });
    }
  });

  it("한 음씩 켤 때는 앞 음과 반대쪽으로 긋고, 남은 활이 짧으면 넓은 쪽을 고른다", () => {
    expect(nextStroke(140, 1, -1)).toEqual({ dir: 1, from: 140, to: 320 });
    expect(nextStroke(320, 1, 1)).toEqual({ dir: -1, from: 320, to: 140 });
    expect(nextStroke(480, 1, -1)).toEqual({ dir: -1, from: 480, to: 300 }); // 내림활 차례지만 끝에 거의 다 왔다
    expect(nextStroke(20, 1, 1).from).toBe(BOW.min);
    expect(bowName(1)).toBe("내림활");
    expect(bowName(-1)).toBe("올림활");
  });
});
