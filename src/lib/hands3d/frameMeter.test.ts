import { describe, expect, it } from "vitest";
import { FrameMeter, METER_WINDOW } from "./frameMeter";

/** 간격이 gap(ms)인 장면을 count 장 넣고, 낮추라고 한 횟수를 센다 */
function feed(meter: FrameMeter, start: number, gap: number, count: number) {
  let asked = 0;
  for (let i = 0; i < count; i += 1) if (meter.tick(start + i * gap)) asked += 1;
  return asked;
}

describe("그리는 속도 재기", () => {
  it("초당 60장이면 그대로 두고, 초당 15장이면 낮추라고 알린다", () => {
    expect(feed(new FrameMeter(), 1, 16.7, 300)).toBe(0);
    expect(feed(new FrameMeter(), 1, 66, METER_WINDOW + 8)).toBe(1);
  });

  it("처음 준비하느라 느린 몇 장과 다른 창에 다녀온 시간은 세지 않는다", () => {
    const meter = new FrameMeter();
    let now = 1;
    for (const gap of [220, 180, 150, 90, 80, 60]) meter.tick((now += gap));
    expect(feed(meter, now + 16.7, 16.7, 100)).toBe(0);
    meter.pause();
    expect(feed(meter, now + 90000, 16.7, 100)).toBe(0);
    expect(meter.average).toBeLessThan(20);
  });
});
