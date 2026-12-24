import { beforeEach, describe, expect, it } from "vitest";
import { loadHandsAsset } from "../../test/handsAsset";
import { SONGS } from "../music/songs";
import { FINGER_NAMES } from "./asset";
import { planStrokes } from "./bowing";
import { HandsMotion, REST_LIFT, STRING_ORDER, Track } from "./motion";
import { PoseTable, rotate } from "./pose";
import { ArmSkin } from "./skin";

const asset = loadHandsAsset();
const { header } = asset;
const leftSkin = new ArmSkin(asset, "left", new PoseTable(asset, "left"));
const rightSkin = new ArmSkin(asset, "right", new PoseTable(asset, "right"));
let motion: HandsMotion;
beforeEach(() => {
  motion = new HandsMotion(asset);
});

/** 손끝이 지판에서 뜬 높이(mm) */
function tipHeight(finger: number, stringId: keyof typeof header.strings) {
  const tip = leftSkin.vertex(motion.left, header.left.tips[FINGER_NAMES[finger - 1]], new Float32Array(3));
  const press = header.strings[stringId].press[String(finger) as "1"];
  return tip[2] - (press[2] - header.strings[stringId].r);
}

/** 활 원점에서 본 손끝들의 자리(활 좌표) */
function gripInBow() {
  return header.right.grip.map((vertex) => {
    const p = rightSkin.vertex(motion.right, vertex, new Float32Array(3));
    const q = [-motion.bow.quat[0], -motion.bow.quat[1], -motion.bow.quat[2], motion.bow.quat[3]];
    return [...rotate(new Float32Array(3), q, 0, p[0] - motion.bow.pos[0], p[1] - motion.bow.pos[1], p[2] - motion.bow.pos[2])];
  });
}

describe("시간표(Track)", () => {
  it("자른 자리에서 값이 튀지 않고, 이어 붙인 계획을 따른다", () => {
    const track = new Track(0);
    track.then(0, 100, 10);
    const before = track.at(40);
    expect(track.cut(40)).toBe(before);
    expect(track.at(20)).toBeCloseTo(new Track(0).at(20) + 10 * 0.104, 3); // 자르기 전 부분은 그대로
    expect(track.at(500)).toBe(before);
    track.then(60, 160, 2);
    expect(track.at(60)).toBeCloseTo(before);
    expect(track.at(160)).toBe(2);
    expect(track.end).toBe(160);
  });
});

describe("연주 엔진", () => {
  it("소리가 나는 때에 맞춰 줄로 가고, 음 길이만큼 긋는다", () => {
    motion.play(0, { key: "E:1", at: 120, ms: 600, stroke: { dir: 1, from: 140, to: 320 } });
    expect(motion.status(60).bowing).toBe(false);
    expect(motion.status(120)).toMatchObject({ key: "E:1", bowing: true, sounding: "E", dir: 1 });
    expect(motion.status(120).uc).toBeCloseTo(140);
    expect(motion.status(120).lift).toBeCloseTo(0);
    expect(motion.status(420).uc).toBeCloseTo(230); // 가운데
    expect(motion.status(720).uc).toBeCloseTo(320);
    expect(motion.status(721).sounding).toBeNull();
    expect(motion.status(5000).lift).toBeCloseTo(REST_LIFT); // 쉬는 동안 활은 줄에서 떨어져 있다
  });

  it("짚는 손가락은 소리가 나기 전에 내려앉고, 떼는 손가락은 소리가 바뀔 때 뗀다", () => {
    motion.play(0, { key: "A:0", at: 100, ms: 400 });
    motion.play(400, { key: "A:2", at: 510, ms: 600 });
    motion.sample(505);
    expect(tipHeight(1, "A")).toBeLessThan(0.7);
    expect(tipHeight(2, "A")).toBeLessThan(0.7);
    motion.play(1000, { key: "A:1", at: 1110, ms: 600 });
    motion.sample(1090);
    expect(tipHeight(2, "A")).toBeLessThan(0.7); // 앞 음이 아직 나는 동안에는 그대로 누르고 있다
    motion.sample(1210);
    expect(tipHeight(2, "A")).toBeGreaterThan(6);
    expect(tipHeight(1, "A")).toBeLessThan(0.7); // 1번은 내내 누르고 있다
  });

  it("줄은 손가락이 내려앉은 뒤에 눌린 모양이 되고, 떼는 순간 풀린다", () => {
    motion.play(0, { key: "A:0", at: 100, ms: 400 });
    motion.play(1000, { key: "A:3", at: 1110, ms: 600 });
    expect(motion.status(1010).pressed).toBe("A:0");
    expect(motion.status(1100).pressed).toBe("A:3"); // 소리가 나기 전에 이미 눌려 있다
    motion.play(2000, { key: "A:1", at: 2110, ms: 600 });
    expect(motion.status(2090).pressed).toBe("A:3");
    expect(motion.status(2115).pressed).toBe("A:1");
    motion.play(3000, { key: "E:0", at: 3110, ms: 600 });
    motion.neutral(3050);
    expect(motion.status(4000).pressed).toBe("D:0");
  });

  it("작은별을 끝까지 켜는 동안 활은 음마다 그 줄에 있고, 앞 음에서 매끄럽게 이어진다", () => {
    const { notes } = SONGS[0];
    const strokes = planStrokes(notes.map((note) => note[3]));
    const beat = 60000 / 90;
    let at = 500;
    motion.prepare(0, "A:0", 140, 380);
    let last = motion.status(0).uc;
    let now = 0;
    let fastest = 0;
    notes.forEach(([string, finger, , beats], index) => {
      const call = at - 110; // 앱은 소리가 나기 약 0.1초 전에 알려 준다
      for (; now < call; now += 10) {
        const { uc } = motion.status(now);
        fastest = Math.max(fastest, Math.abs(uc - last));
        last = uc;
      }
      motion.play(call, { key: `${string}:${finger}`, at, ms: beats * beat, stroke: strokes[index] });
      const middle = at + (beats * beat) / 2;
      expect(motion.status(middle), `${index + 1}번째 음`).toMatchObject({ sounding: string, dir: strokes[index].dir, key: `${string}:${finger}` });
      motion.sample(middle);
      const { origin } = header.strings[string].bow;
      const along = rotate(new Float32Array(3), motion.bow.quat, 0, 1, 0, 0);
      const { uc } = motion.status(middle);
      expect(motion.bow.pos[1] + along[1] * uc, `${index + 1}번째 음에서 활이 닿는 자리`).toBeCloseTo(origin[1], 1);
      at += beats * beat;
    });
    // 90 BPM에서 가장 빠른 순간의 활 속도는 평균의 약 1.6배(초당 42cm쯤)다. 10ms에 6mm를 넘으면 활이 튄 것이다
    expect(fastest).toBeLessThan(6);
  });

  it("활을 쥔 손끝은 활이 어디에 있든 활에 붙어 있다", () => {
    const spread = [0, 1, 2, 3].map(() => ({ low: Infinity, high: -Infinity }));
    for (const level of [0, 0.5, 1, 1.5, 2, 2.5, 3]) {
      for (let uc = 140; uc <= 500; uc += 12) {
        motion.sampleRight(level, uc, 0);
        gripInBow().forEach(([, , w], index) => {
          spread[index].low = Math.min(spread[index].low, w);
          spread[index].high = Math.max(spread[index].high, w);
        });
      }
    }
    // 엄지는 활대 밑, 중지·약지는 프로그 옆, 소지는 활대 위: 활대 쪽으로 잰 높이가 거의 변하지 않는다
    spread.forEach(({ low, high }, index) => expect(high - low, `${index}번 손끝`).toBeLessThan(4));
    expect(spread[0].high).toBeLessThan(21.5);
    expect(spread[3].low).toBeGreaterThan(21.5);
  });

  it("퀴즈를 푸는 쉬는 자세는 앞에서 짚은 자리와 상관없이 늘 같다", () => {
    const poses = ["G:4", "E:3", "A:0"].map((key, index) => {
      const start = index * 10000;
      motion.play(start, { key, at: start + 100, ms: 500 });
      motion.neutral(start + 300);
      motion.sample(start + 5000);
      expect(motion.status(start + 5000)).toMatchObject({ key: null, sounding: null, bowing: false });
      return [...motion.left.pos, ...motion.right.pos, ...motion.bow.pos];
    });
    poses.slice(1).forEach((pose) => pose.forEach((value, i) => expect(value).toBeCloseTo(poses[0][i], 2)));
    for (let finger = 1; finger <= 4; finger += 1) expect(tipHeight(finger, "D")).toBeGreaterThan(5);
    expect(motion.status(99999).lift).toBeGreaterThan(30);
  });

  it("멈추면 활이 그 자리에서 줄을 떠나고, 빠르게 여러 번 눌러도 마지막 음으로 간다", () => {
    motion.play(0, { key: "A:0", at: 100, ms: 2000, stroke: { dir: 1, from: 140, to: 500 } });
    const stopped = motion.status(900).uc;
    motion.rest(900);
    expect(motion.status(3000).uc).toBeCloseTo(stopped);
    expect(motion.status(3000).lift).toBeCloseTo(REST_LIFT);
    expect(motion.status(901).sounding).toBeNull();

    ["G:1", "E:4", "D:2"].forEach((key, index) => motion.play(4000 + index * 30, { key, at: 4110 + index * 30, ms: 600 }));
    motion.sample(4400);
    expect(motion.status(4400)).toMatchObject({ key: "D:2", sounding: "D" });
    expect(tipHeight(1, "D")).toBeLessThan(0.7);
    expect(tipHeight(2, "D")).toBeLessThan(0.7);
    expect(motion.status(99999).lift).toBeCloseTo(REST_LIFT);
  });

  it("움직일 것이 없으면 다시 계산하지 않는다", () => {
    motion.play(0, { key: "A:0", at: 100, ms: 300 });
    expect(motion.sample(200)).toBe(true);
    expect(motion.sample(10000)).toBe(true);
    expect(motion.sample(10016)).toBe(false);
    motion.rest(10020);
    motion.play(10030, { key: "A:1", at: 10130, ms: 300 });
    expect(motion.sample(10040)).toBe(true);
  });

  it("움직임 줄이기를 켠 기기에서는 자세만 바뀌고 활은 움직이지 않는다", () => {
    motion.reduced = true;
    motion.play(0, { key: "E:2", at: 100, ms: 600, stroke: { dir: 1, from: 140, to: 320 } });
    motion.sample(1);
    expect(tipHeight(2, "E")).toBeLessThan(0.7);
    expect(motion.status(1).uc).toBe(motion.status(700).uc);
    expect(motion.status(300)).toMatchObject({ bowing: false, sounding: "E" });
    expect(STRING_ORDER[3]).toBe("E");
  });

  it("움직임 줄이기 모드에서 neutral 뒤 prepare를 부르면 활 높이가 준비 높이(4mm)로 내려온다", () => {
    motion.reduced = true;
    motion.neutral(0);
    expect(motion.status(0).lift).toBeGreaterThan(30);
    motion.prepare(100, "A:0", 140, 420);
    expect(motion.status(100).lift).toBe(4);
    expect(motion.sample(100)).toBe(true);
  });
});
