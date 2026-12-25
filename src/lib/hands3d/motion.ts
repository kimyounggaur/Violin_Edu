// 연주 엔진: "이 음을 이때 켜라"는 지시를 받아, 어느 시각에든 두 팔과 활이 놓일 자리를 계산한다.
//
// - 왼손: 자리마다 계산해 둔 자세(32개) 사이를 옮겨 간다. 같은 줄 안에서는 손가락마다 따로 움직여서,
//   짚는 손가락은 소리보다 조금 먼저 내려앉고 떼는 손가락은 소리가 바뀌는 순간에 뗀다.
// - 오른손: 활의 상태를 숫자 셋(줄 높이 0~3, 활털 자리 mm, 줄에서 들린 높이 mm)으로 나타내고,
//   줄·활털 자리마다 계산해 둔 자세 사이를 이어 팔과 활을 놓는다.
// - 줄 바꾸기: 앞 음이 끝나기 전부터 앞 줄을 축으로 기울다가, 두 줄에 함께 닿는 각을 지나 새 줄을 축으로 마저 돈다.
//   그래서 활은 늘 소리 나는 줄에만 닿아 있고, 손은 천천히 움직인다. 다음 음을 미리 알아야 하므로 악보를 켤 때만 그렇다.
// - 소리와 맞추기: 소리가 귀에 들리는 때(at)를 받아서 활은 그때 긋기 시작하고, 그 전에 줄과 손가락을 준비한다.
//
// 화면을 모르는 순수한 계산이라 단위 시험으로 확인한다(motion.test.ts).
import type { StringId } from "../music/violinData";
import type { HandsAsset } from "./asset";
import { BOW, nextStroke, type BowDirection, type Stroke } from "./bowing";
import { clamp, copyPose, ease, mixPose, mixQuat, PoseTable, rotate, type Pose } from "./pose";

export const STRING_ORDER: readonly StringId[] = ["G", "D", "A", "E"];
/** 그 자리("A:2")가 놓인 줄의 높이(0~3) */
const levelOf = (key: string) => STRING_ORDER.indexOf(key[0] as StringId);

/** 줄 바꾸기에 쓰는 시간: 앞 음의 끝과 새 음의 처음을 이 비율(두 음 가운데 짧은 쪽 길이에 대한)만큼씩. 가장 짧은 값과 긴 값(ms) */
const CROSS_SHARE = 0.22;
const CROSS_MS: readonly [number, number] = [80, 260];
/** 활이 앞 줄을 떠나 새 줄에 닿는 때는 새 소리보다 이만큼 앞이다: 앞 음 길이의 비율(소리는 97%에서 끝나므로 그 틈에 든다)과, 가장 짧은 값(ms) */
const TOUCH_SHARE = 0.02;
const TOUCH_MS = 14;
/** 새 줄에 닿는 순간 아직 덜 돈 각(이웃한 두 줄 사이 = 1). 옆줄에서 이어 올 때는 두 줄에 함께 닿는 가운데, 떠서 오거나 건너뛸 때는 그 줄에만 닿는 자리다 */
const [SHARED_EDGE, OWN_EDGE] = [0.5, 0.3];
/** 짚는 손가락이 소리보다 먼저 내려앉는 시간대, 떼는 손가락이 떨어지는 시간대(소리가 나는 때 기준 ms) */
const PRESS: readonly [number, number] = [-95, -5];
const RELEASE: readonly [number, number] = [-10, 95];
/** 손이 옮겨 가는 데 드는 가장 짧은 시간 */
const MIN_MOVE_MS = 90;
/** 다 그은 뒤 활을 드는 데까지의 여유와 드는 시간, 쉴 때의 높이 */
const HOLD_MS = 420;
const LIFT_MS = 340;
export const REST_LIFT = 14;
const NEUTRAL_LIFT = 46;

/** 시간에 따라 변하는 숫자 하나(활털 자리, 줄 높이, 들린 높이) */
export class Track {
  private parts: Array<{ t0: number; t1: number; v0: number; v1: number; curve: (x: number) => number }>;

  constructor(value: number) {
    this.parts = [{ t0: -Infinity, t1: -Infinity, v0: value, v1: value, curve: ease }];
  }

  at(t: number) {
    let value = this.parts[0].v0;
    for (const part of this.parts) {
      if (t < part.t0) break;
      value = t >= part.t1 ? part.v1 : part.v0 + (part.v1 - part.v0) * part.curve((t - part.t0) / (part.t1 - part.t0));
    }
    return value;
  }

  /** t 이후의 계획을 지운다(그때의 값에서 멈춘다) */
  cut(t: number) {
    const value = this.at(t);
    this.parts = this.parts
      .filter((part) => part.t0 < t)
      .map((part) => (part.t1 > t ? { ...part, t1: t, v1: value, curve: slice(part.curve, (t - part.t0) / (part.t1 - part.t0)) } : part))
      .slice(-4);
    if (this.parts.length === 0) this.parts = [{ t0: -Infinity, t1: -Infinity, v0: value, v1: value, curve: ease }];
    return value;
  }

  /** 마지막 계획 뒤에 이어 붙인다 */
  then(t0: number, t1: number, target: number, curve: (x: number) => number = ease, start?: number) {
    this.parts.push({ t0, t1, v0: start ?? this.at(t0), v1: target, curve });
  }

  get end() {
    return this.parts[this.parts.length - 1].t1;
  }
}

/** 곡선의 앞부분만 0~1로 다시 편다(중간에서 자른 움직임이 튀지 않게) */
function slice(curve: (x: number) => number, until: number) {
  const top = curve(until) || 1;
  return (x: number) => curve(x * until) / top;
}

const bowCurve = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
const linear = (x: number) => x;

/** (x0, y0)을 지나는 ease. 양 끝에서는 멈춰 있고, 지나는 점에서 빠르기가 꺾이지 않는다 */
export function easeThrough(x0: number, y0: number) {
  const slope = 1.5 * Math.min(y0 / x0, (1 - y0) / (1 - x0));
  return (x: number) => {
    if (x < x0) {
      const t = x / x0;
      return y0 * ease(t) - slope * x0 * t * t * (1 - t);
    }
    const t = (x - x0) / (1 - x0);
    return y0 + (1 - y0) * ease(t) + slope * (1 - x0) * t * (1 - t) * (1 - t);
  };
}

/** 줄 바꾸기의 절반: 새 줄에 닿기 전과 닿은 뒤에 각각 쓰는 시간(ms) */
const halfCross = (ms: number) => clamp(ms * CROSS_SHARE, ...CROSS_MS);

export interface PlayRequest {
  /** 자리 이름("A:2") */
  key: string;
  /** 소리가 귀에 들리는 때(performance.now 기준 ms) */
  at: number;
  /** 긋는 시간(ms) */
  ms: number;
  /** 몇 박인지(활 길이를 정할 때 쓴다) */
  beats?: number;
  /** 악보에서 정해 둔 활. 없으면 앞 음과 반대쪽으로 긋는다 */
  stroke?: Stroke;
  /** 바로 이어서 나올 음. 알려 주면 이 음이 끝나기 전부터 활을 그 줄 쪽으로 기울인다 */
  next?: { key: string; ms: number };
}

export interface MotionStatus {
  /** 왼손이 짚고 있는(또는 옮겨 가는) 자리. 쉬는 자세면 null */
  key: string | null;
  /** 지금 소리 나는 줄(긋고 있을 때만) */
  sounding: StringId | null;
  dir: BowDirection;
  bowing: boolean;
  /** 활털 자리(mm) */
  uc: number;
  /** 활이 줄에서 들린 높이(mm) */
  lift: number;
  /** 줄이 눌려 있는 자리. 손가락이 닿은 뒤에 바뀐다 */
  pressed: string;
}

export class HandsMotion {
  readonly left: Pose;
  readonly right: Pose;
  /** 활의 자리와 방향(활 좌표 → 바이올린 좌표) */
  readonly bow = { pos: new Float32Array(3), quat: new Float32Array(4) };

  private readonly leftTable: PoseTable;
  private readonly rightTable: PoseTable;
  private readonly fingerOf: number[];
  private readonly from: Pose;
  private readonly to: Pose;
  private readonly tmp: Pose[];
  private readonly vec = new Float32Array(3);

  private readonly level = new Track(1);
  private readonly uc = new Track(BOW.start);
  private readonly lift = new Track(REST_LIFT);
  /** 계획해 둔 줄 바꾸기: 어느 줄로(0~3), 언제 닿는지 */
  private crossing: { to: number; touch: number } | null = null;
  /** 관절 묶음별 움직임 시간대: 0 손바닥·팔·엄지, 1~4 손가락 */
  private windows: Array<readonly [number, number]> = Array.from({ length: 5 }, () => [0, 0] as const);
  private leftEnd = 0;
  private key: string | null = null;
  private poseKey = "D:0";
  private press = { before: "D:0", after: "D:0", at: 0 };
  private stroke: { dir: BowDirection; t0: number; t1: number; string: StringId } = { dir: -1, t0: 0, t1: 0, string: "D" };
  private sampledAt = -Infinity;

  constructor(
    private readonly asset: HandsAsset,
    /** 움직임 줄이기를 켠 기기: 자세만 바꾸고 활은 긋지 않는다 */
    public reduced = false
  ) {
    this.leftTable = new PoseTable(asset, "left");
    this.rightTable = new PoseTable(asset, "right");
    this.left = this.leftTable.create();
    this.right = this.rightTable.create();
    this.from = this.leftTable.create();
    this.to = this.leftTable.create();
    this.tmp = Array.from({ length: 4 }, () => this.rightTable.create());
    // 관절마다 어느 손가락의 것인지(0: 손바닥·팔·엄지). pinky0 은 손바닥 안의 뼈다
    this.fingerOf = asset.header.left.joints.map((name) => {
      if (name.endsWith("pinky0")) return 0;
      const index = ["index", "middle", "ring", "pinky"].findIndex((finger) => name.includes(finger));
      return index + 1;
    });
    this.leftTable.read(this.poseIndex("D:0"), this.from);
    copyPose(this.to, this.from);
    copyPose(this.left, this.from);
  }

  private poseIndex(key: string) {
    const index = this.asset.header.left.poses.indexOf(key);
    if (index < 0) throw new Error(`3D 자세가 없는 자리: ${key}`);
    return index;
  }

  /** 왼손을 key 자세로. at: 소리가 나는 때(그 전에 준비를 마친다) */
  private moveLeft(now: number, key: string, at: number) {
    this.sample(now);
    copyPose(this.from, this.left);
    this.leftTable.read(this.poseIndex(key), this.to);
    const { down } = this.asset.header.left;
    const [before, after] = [down[this.poseKey], down[key]];
    const sameString = this.poseKey[0] === key[0];
    const base: [number, number] = this.reduced ? [now, now] : [now, Math.max(at - 5, now + MIN_MOVE_MS)];
    this.windows = [base, base, base, base, base];
    if (sameString && !this.reduced) {
      for (let finger = 1; finger <= 4; finger += 1) {
        const [was, will] = [before.includes(finger), after.includes(finger)];
        const span = !was && will ? PRESS : was && !will ? RELEASE : null;
        if (!span) continue;
        const start = Math.max(now, at + span[0]);
        this.windows[finger] = [start, Math.max(at + span[1], start + MIN_MOVE_MS)];
      }
    }
    this.leftEnd = Math.max(...this.windows.map(([, end]) => end));
    // 짚을 때는 손가락이 내려앉은 때, 뗄 때는 떨어지기 시작하는 때 줄의 모양이 바뀐다
    const finger = after[after.length - 1] ?? 0;
    const lifting = sameString && before.length > after.length;
    const changeAt = this.reduced ? now : lifting ? Math.max(now, at + RELEASE[0]) : this.windows[finger][1] - 12;
    this.press = { before: now >= this.press.at ? this.press.after : this.press.before, after: key, at: changeAt };
    this.poseKey = key;
    this.sampledAt = -Infinity;
  }

  /** 음 하나를 켠다: 왼손이 자리를 짚고, 활이 그 줄로 가서 at 에 긋기 시작한다 */
  play(now: number, request: PlayRequest) {
    const string = request.key[0] as StringId;
    const at = Math.max(now, request.at);
    const end = at + request.ms;
    this.moveLeft(now, request.key, at);
    this.key = request.key;

    const arrival = this.uc.at(at); // 앞 음의 활이 이어지고 있으면 그때 닿아 있을 자리
    const stroke = request.stroke ?? nextStroke(arrival, request.beats ?? 1, this.stroke.dir);
    if (this.reduced) {
      this.jump(this.uc, now, (stroke.from + stroke.to) / 2);
      this.jump(this.level, now, levelOf(request.key));
      this.jump(this.lift, now, 0);
    } else {
      const target = levelOf(request.key);
      const far = Math.abs(this.level.at(now) - target) > 1.5;
      // 앞 음을 켤 때 이미 이 줄로 돌기로 했으면 그대로 이어 간다
      if (this.crossing?.to !== target || this.crossing.touch > at + 30) this.turn(now, at, target, halfCross(request.ms));
      this.approach(now, at, stroke.from, 0, far);
      this.uc.then(at, end, stroke.to, bowCurve, stroke.from);
      this.lift.then(end + HOLD_MS, end + HOLD_MS + LIFT_MS, REST_LIFT);
      if (request.next) this.lean(end, request.ms, target, request.next);
    }
    this.stroke = { dir: stroke.dir, t0: at, t1: end, string };
    this.sampledAt = -Infinity;
  }

  /** 곡을 시작하기 전에 활을 시작 자리의 줄 바로 위로 옮기고 왼손을 첫 자리에 둔다 */
  prepare(now: number, key: string, uc: number, ms: number) {
    this.moveLeft(now, key, now + ms);
    this.key = key;
    if (this.reduced) {
      this.jump(this.uc, now, uc);
      this.jump(this.level, now, levelOf(key));
      this.jump(this.lift, now, 4);
    } else {
      const far = Math.abs(this.level.cut(now) - levelOf(key)) > 1.5;
      this.level.then(now, now + ms, levelOf(key));
      this.crossing = null;
      this.approach(now, now + ms, uc, 4, far);
    }
    // 다음 음이 내림활이면 올림활 뒤처럼 이어지게
    this.stroke = { dir: -1, t0: now, t1: now, string: key[0] as StringId };
    this.sampledAt = -Infinity;
  }

  /** 활 없이 왼손만 그 자리를 짚는다(퀴즈의 정답 보여 주기) */
  point(now: number, key: string) {
    this.moveLeft(now, key, now + MIN_MOVE_MS + 120);
    this.key = key;
    this.bowUp(now, REST_LIFT);
  }

  /** 멈춤: 왼손은 그대로 두고 활을 줄에서 든다 */
  rest(now: number) {
    this.bowUp(now, REST_LIFT);
  }

  /** 쉬는 자세: 어느 자리도 짚지 않고 활도 줄에서 멀리 든다(퀴즈를 푸는 동안 답이 보이지 않게) */
  neutral(now: number) {
    this.moveLeft(now, "D:0", now + 260);
    this.key = null;
    if (this.reduced) {
      this.jump(this.level, now, 1.5);
      this.jump(this.uc, now, 300);
      this.jump(this.lift, now, NEUTRAL_LIFT);
    } else {
      this.uc.cut(now);
      this.level.cut(now);
      this.crossing = null;
      this.lift.cut(now);
      this.uc.then(now, now + 520, 300);
      this.level.then(now, now + 520, 1.5);
      this.lift.then(now, now + 360, NEUTRAL_LIFT);
    }
    this.stroke = { ...this.stroke, t0: now, t1: now };
    this.sampledAt = -Infinity;
  }

  private bowUp(now: number, height: number) {
    if (this.reduced) {
      this.jump(this.lift, now, height);
    } else {
      this.uc.cut(now);
      this.level.cut(now);
      this.crossing = null;
      if (this.lift.cut(now) < height) this.lift.then(now + 40, now + 40 + LIFT_MS, height);
    }
    this.stroke = { ...this.stroke, t1: Math.min(this.stroke.t1, now) };
    this.sampledAt = -Infinity;
  }

  private jump(track: Track, now: number, value: number) {
    track.cut(now);
    track.then(now, now, value);
  }

  /** 활을 그 줄로 돌린다. 소리가 날 때까지 줄에 닿고, 남은 각은 그 뒤 half 동안 마저 돈다 */
  private turn(now: number, at: number, target: number, half: number) {
    const way = Math.abs(target - this.level.cut(now));
    const landing = way > 1 || this.lift.at(now) > 1;
    const edge = landing ? OWN_EDGE : SHARED_EDGE;
    const touch = Math.max(landing ? at : at - TOUCH_MS, now + MIN_MOVE_MS * 0.6);
    const start = Math.max(now, touch - half);
    this.crossing = { to: target, touch };
    if (way < 1e-3) return;
    this.level.then(start, touch + half, target, way > edge ? easeThrough((touch - start) / (touch + half - start), 1 - edge / way) : ease);
  }

  /**
   * 이어서 나올 음이 바로 옆줄이면 지금 음이 끝나기 전부터 활을 그쪽으로 기울인다.
   * 두 줄에 함께 닿는 순간을 두 소리 사이의 틈에 두고, 그 앞뒤로 같은 시간을 쓴다
   */
  private lean(end: number, ms: number, from: number, next: { key: string; ms: number }) {
    const to = levelOf(next.key);
    if (Math.abs(to - from) !== 1) return;
    const touch = end - Math.max(TOUCH_MS, ms * TOUCH_SHARE);
    const half = halfCross(Math.min(ms, next.ms));
    this.level.then(Math.max(touch - half, this.level.end), touch + half, to);
    this.crossing = { to, touch };
  }

  /** 활을 at 까지 활털 from 자리로 옮기고 줄에서 height 높이에 둔다. 앞 음의 긋기가 이어지는 중이면 그대로 이어 간다 */
  private approach(now: number, at: number, from: number, height: number, far: boolean) {
    const jump = Math.abs(this.uc.at(at) - from);
    if (jump > 2) {
      this.uc.cut(now);
      this.uc.then(now, at, from);
    } else {
      this.uc.cut(at);
    }

    const height0 = this.lift.cut(now);
    // 줄을 건너뛰거나 활을 멀리 옮길 때는 줄에서 살짝 들었다 놓는다
    const hop = jump > 45 ? 16 : far ? 7 : 0;
    if (hop > Math.max(height0, height)) {
      const middle = (now + at) / 2;
      this.lift.then(now, middle, hop);
      this.lift.then(middle, at, height);
    } else if (height0 !== height) {
      this.lift.then(now, at, height, height0 > 0 && at - now < 160 ? linear : ease);
    }
  }

  /** 그 시각의 자세를 계산한다. 앞서 계산한 뒤로 바뀐 것이 있으면 true */
  sample(now: number) {
    const still = Math.max(this.leftEnd, this.uc.end, this.level.end, this.lift.end);
    if (this.sampledAt >= still && now >= still) return false;
    this.sampledAt = now;

    mixPose(this.left, this.from, this.to, (joint) => this.leftWeight(this.fingerOf[joint], now), this.leftWeight(0, now));

    const lift = this.lift.at(now);
    this.sampleRight(this.level.at(now), this.uc.at(now), lift);
    return true;
  }

  private leftWeight(group: number, now: number) {
    const [start, end] = this.windows[group];
    return now >= end ? 1 : now <= start ? 0 : ease((now - start) / (end - start));
  }

  /** 줄 높이(0~3 사이의 값)와 활털 자리에서 오른팔과 활을 놓는다 */
  sampleRight(level: number, uc: number, lift: number) {
    const low = clamp(Math.floor(level), 0, 2);
    const blend = clamp(level - low, 0, 1);
    const [a, b, c, d] = this.tmp;
    this.poseOnString(STRING_ORDER[low], uc, a, c);
    if (blend > 0) {
      this.poseOnString(STRING_ORDER[low + 1], uc, b, d);
      mixPose(this.right, a, b, blend);
    } else {
      copyPose(this.right, a);
    }

    const { strings } = this.asset.header;
    const [first, second] = [strings[STRING_ORDER[low]].bow, strings[STRING_ORDER[low + 1]].bow];
    const { pos, quat } = this.bow;
    mixQuat(quat, 0, first.quat, 0, second.quat, 0, blend);
    const along = [rotate(this.vec, first.quat, 0, 1, 0, 0).slice(), rotate(this.vec, second.quat, 0, 1, 0, 0).slice()];
    const up = rotate(this.vec, quat, 0, 0, 0, 1);
    for (let k = 0; k < 3; k += 1) {
      const [p, q] = [first.origin[k] - along[0][k] * uc, second.origin[k] - along[1][k] * uc];
      pos[k] = p + (q - p) * blend;
    }
    // 활털은 두 줄 가운데 높은 쪽에 얹힌다. 줄을 바꾸는 동안에도 앞 줄에 붙어 돌다가 새 줄로 옮겨 앉는다
    const height = (top: readonly number[]) => up[0] * (top[0] - pos[0]) + up[1] * (top[1] - pos[1]) + up[2] * (top[2] - pos[2]);
    const raise = lift + (blend > 0 ? Math.max(height(first.origin), height(second.origin)) : 0);
    for (let k = 0; k < 3; k += 1) pos[k] += up[k] * raise;
    if (raise !== 0) for (let j = 0; j < this.right.pos.length; j += 1) this.right.pos[j] += up[j % 3] * raise;
  }

  private poseOnString(string: StringId, uc: number, out: Pose, other: Pose) {
    const { ucs, first } = this.asset.header.strings[string].bow;
    const at = clamp(uc, ucs[0], ucs[ucs.length - 1]);
    let i = 0;
    while (i < ucs.length - 2 && ucs[i + 1] <= at) i += 1;
    this.rightTable.read(first + i, out);
    this.rightTable.read(first + i + 1, other);
    mixPose(out, out, other, (at - ucs[i]) / (ucs[i + 1] - ucs[i]));
  }

  status(now: number): MotionStatus {
    const bowing = !this.reduced && now >= this.stroke.t0 && now < this.stroke.t1;
    const sounding = now >= this.stroke.t0 && now < this.stroke.t1 ? this.stroke.string : null;
    const pressed = now >= this.press.at ? this.press.after : this.press.before;
    return { key: this.key, sounding, dir: this.stroke.dir, bowing, uc: this.uc.at(now), lift: this.lift.at(now), pressed };
  }
}

