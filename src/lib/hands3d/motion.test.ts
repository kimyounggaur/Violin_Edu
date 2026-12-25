import { beforeEach, describe, expect, it } from "vitest";
import { loadHandsAsset } from "../../test/handsAsset";
import { SOLFEGE_SEQUENCES, SONGS, type SongNote } from "../music/songs";
import { FINGER_NAMES } from "./asset";
import { planStrokes } from "./bowing";
import { easeThrough, HandsMotion, REST_LIFT, STRING_ORDER, Track } from "./motion";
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

/** 활털과 각 줄 사이의 틈(mm). 0 이면 줄에 얹혀 있다 */
function stringGaps() {
  const up = rotate(new Float32Array(3), motion.bow.quat, 0, 0, 0, 1);
  return STRING_ORDER.map((id) => {
    const { nut, bridge, r } = header.strings[id];
    const t = header.bowX / 328;
    const [y, z] = [nut[1] + (bridge[1] - nut[1]) * t, nut[2] + (bridge[2] - nut[2]) * t];
    return (motion.bow.pos[1] - y) * up[1] + (motion.bow.pos[2] - z) * up[2] - r;
  });
}

/** 활의 기울기(도) */
function bowAngle() {
  const along = rotate(new Float32Array(3), motion.bow.quat, 0, 1, 0, 0);
  return (Math.atan(along[2] / along[1]) * 180) / Math.PI;
}

/**
 * 앱처럼 곡을 켠다: 소리가 나기 110ms 전에 그 음과 다음 음을 함께 알려 준다. 2ms 마다 look 을 부른다.
 * string 은 그때 소리 나는 줄(앱의 활 소리는 음 길이의 97%에서 끝난다. 그 뒤의 틈에는 null)
 */
function playScore(notes: readonly SongNote[], bpm: number, look: (t: number, string: string | null) => void) {
  const strokes = planStrokes(notes.map((note) => note[3]));
  const lengths = notes.map((note) => (note[3] * 60000) / bpm);
  const key = (note: SongNote) => `${note[0]}:${note[1]}`;
  motion.prepare(0, key(notes[0]), strokes[0].from, 380);
  let at = 600;
  notes.forEach((note, i) => {
    const next = notes[i + 1] && { key: key(notes[i + 1]), ms: lengths[i + 1] };
    motion.play(at - 110, { key: key(note), at, ms: lengths[i], stroke: strokes[i], next });
    for (let t = at - 108; t < at + lengths[i] - 110; t += 2) {
      motion.sample(t);
      const before = i > 0 && t < at - lengths[i - 1] * 0.03 ? notes[i - 1][0] : null;
      look(t, t >= at ? note[0] : before);
    }
    at += lengths[i];
  });
}

/** 앱에 있는 악보 전부(제목이 같은 것은 하나로) */
const SCORES = [...new Map<string, readonly SongNote[]>([...SONGS, ...SOLFEGE_SEQUENCES].map((song) => [song.title, song.notes]))];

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

describe("easeThrough", () => {
  it("정한 점을 지나고, 되돌아가거나 꺾이지 않는다", () => {
    for (const [x0, y0] of [[0.5, 0.5], [0.32, 0.5], [0.35, 0.9], [0.8, 0.4]]) {
      const curve = easeThrough(x0, y0);
      expect(curve(0)).toBeCloseTo(0);
      expect(curve(x0)).toBeCloseTo(y0);
      expect(curve(1)).toBeCloseTo(1);
      for (let x = 0.01; x <= 1; x += 0.01) expect(curve(x)).toBeGreaterThanOrEqual(curve(x - 0.01));
      const slope = (x: number) => (curve(x + 1e-4) - curve(x - 1e-4)) / 2e-4;
      expect(slope(x0 - 2e-4)).toBeCloseTo(slope(x0 + 2e-4), 1);
    }
    expect(easeThrough(0.5, 0.5)(0.25)).toBeCloseTo(0.15625); // 한가운데를 지나면 보통 ease 와 같다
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

  it.each(SCORES)("%s: 소리 나는 동안 활은 그 줄에만 닿아 있다", (_, notes) => {
    for (const bpm of [45, 90, 120]) {
      let [loose, near] = [0, Infinity];
      motion = new HandsMotion(asset);
      playScore(notes, bpm, (_t, string) => {
        if (!string) return;
        const gaps = stringGaps();
        const own = STRING_ORDER.findIndex((id) => id === string);
        loose = Math.max(loose, Math.abs(gaps[own]));
        near = Math.min(near, ...gaps.filter((_gap, i) => i !== own));
      });
      expect(loose, `${bpm}: 켜는 줄과 활털 사이`).toBeLessThan(0.1);
      expect(near, `${bpm}: 옆줄과 활털 사이`).toBeGreaterThan(0.02);
    }
  });

  it("줄을 바꿀 때는 앞 음이 끝나기 전부터 기울기 시작해, 새 음이 난 뒤에 다 돈다", () => {
    const angles: Array<[number, number]> = [];
    // 작은별 7번 음(E현, 두 박) → 8번 음(A현): 활 끝 쪽이라 손이 가장 크게 움직이는 곳
    const start = 600 + (60000 / 90) * 8;
    let [last, fastest] = [null as number[] | null, 0];
    playScore(SONGS[0].notes, 90, (t) => {
      if (Math.abs(t - start) > 320) return;
      angles.push([t - start, bowAngle()]);
      const frog = [...motion.bow.pos];
      if (last) fastest = Math.max(fastest, Math.hypot(...frog.map((value, k) => value - last![k])) / 0.002);
      last = frog;
    });
    const angleAt = (ms: number) => angles.find(([t]) => t >= ms)![1];
    const [e, a] = [angleAt(-300), angleAt(300)];
    const done = (ms: number) => (angleAt(ms) - e) / (a - e);
    expect(a - e).toBeGreaterThan(13);
    expect(done(-100)).toBeGreaterThan(0.05); // 앞 음이 아직 나는 동안 미리 기운다
    expect(done(-100)).toBeLessThan(0.45); // 그래도 새 줄에는 닿지 않는다
    expect(done(0)).toBeGreaterThan(0.5); // 소리가 날 때는 새 줄에 있다
    expect(done(0)).toBeLessThan(0.75);
    expect(done(150)).toBeCloseTo(1, 2);
    expect(fastest, "활 쥔 손의 가장 빠른 속도(mm/s)").toBeLessThan(750); // 0.11초에 넘어가던 때는 1,680
  });

  it("다음 음을 모를 때도 소리 전에 새 줄에 닿고, 줄을 건너뛸 때는 떴다가 그 줄에만 내려앉는다", () => {
    motion.prepare(0, "A:0", 140, 380);
    motion.play(600, { key: "A:0", at: 710, ms: 950 });
    motion.play(1550, { key: "E:0", at: 1660, ms: 950 });
    motion.sample(1660);
    expect(stringGaps()[3]).toBeLessThan(0.1);
    expect(stringGaps()[2]).toBeGreaterThan(0.02);
    motion.sample(1900);
    expect(stringGaps()[2]).toBeGreaterThan(1.2);

    motion.play(2500, { key: "G:0", at: 2610, ms: 950 });
    motion.sample(2555);
    expect(Math.min(...stringGaps())).toBeGreaterThan(5);
    motion.sample(2610);
    const [g, d] = stringGaps();
    expect(g).toBeLessThan(0.1);
    expect(d).toBeGreaterThan(0.5);
  });

  it("줄을 바꾸는 도중에 멈추거나 다른 자리를 누르면 그때부터 새로 간다", () => {
    const star = { key: "A:0", at: 710, ms: 667, next: { key: "E:0", ms: 667 } };
    motion.play(600, star);
    motion.rest(1300); // 활이 E현 쪽으로 기울던 중
    motion.sample(3000);
    expect(bowAngle()).toBeLessThan(-12.9);
    expect(bowAngle()).toBeGreaterThan(-20); // 넘어가지 않고 그 자리에서 들렸다
    expect(motion.status(3000).lift).toBeCloseTo(REST_LIFT);

    motion.play(4000, { ...star, at: 4110 });
    motion.play(4700, { key: "D:0", at: 4810, ms: 667 }); // E현으로 가던 활을 D현으로
    motion.sample(5200);
    expect(Math.abs(stringGaps()[1])).toBeLessThan(0.1);
    expect(motion.status(5000)).toMatchObject({ sounding: "D", bowing: true });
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
