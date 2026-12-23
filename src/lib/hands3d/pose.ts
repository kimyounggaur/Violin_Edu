// 관절 자세: 관절마다 위치(3)와 방향(사원수 4), 그리고 보정 모양의 세기.
// 위치와 방향은 모두 바이올린 좌표(mm)로 적혀 있어서, 두 자세를 섞을 때 관절을 차례로 따라갈 필요가 없다.
import type { HandsAsset } from "./asset";

export interface Pose {
  pos: Float32Array;
  quat: Float32Array;
  coef: Float32Array;
}

export type ArmSide = "left" | "right";

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** 천천히 시작해 천천히 멈춘다(0~1 → 0~1) */
export const ease = (x: number) => x * x * (3 - 2 * x);

export function createPose(joints: number, corr: number): Pose {
  const quat = new Float32Array(joints * 4);
  for (let j = 0; j < joints; j += 1) quat[j * 4 + 3] = 1;
  return { pos: new Float32Array(joints * 3), quat, coef: new Float32Array(corr) };
}

export function copyPose(out: Pose, from: Pose) {
  out.pos.set(from.pos);
  out.quat.set(from.quat);
  out.coef.set(from.coef);
}

/** a 에서 b 로 weight 만큼 간 자세. weight 를 함수로 주면 관절마다 다르게 섞는다 */
export function mixPose(out: Pose, a: Pose, b: Pose, weight: number | ((joint: number) => number), coefWeight = typeof weight === "number" ? weight : 1) {
  const joints = out.pos.length / 3;
  for (let j = 0; j < joints; j += 1) {
    const w = typeof weight === "number" ? weight : weight(j);
    const p = j * 3;
    for (let k = 0; k < 3; k += 1) out.pos[p + k] = a.pos[p + k] + (b.pos[p + k] - a.pos[p + k]) * w;
    mixQuat(out.quat, j * 4, a.quat, j * 4, b.quat, j * 4, w);
  }
  for (let k = 0; k < out.coef.length; k += 1) out.coef[k] = a.coef[k] + (b.coef[k] - a.coef[k]) * coefWeight;
}

export function mixQuat(out: Float32Array, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, w: number) {
  const sign = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -1 : 1;
  let length = 0;
  for (let k = 0; k < 4; k += 1) {
    const value = a[i + k] * (1 - w) + b[j + k] * w * sign;
    out[o + k] = value;
    length += value * value;
  }
  length = Math.sqrt(length) || 1;
  for (let k = 0; k < 4; k += 1) out[o + k] /= length;
}

/** 사원수 q(배열 i 자리)로 벡터를 돌려 out 에 넣는다 */
export function rotate(out: Float32Array, q: ArrayLike<number>, i: number, x: number, y: number, z: number) {
  const [qx, qy, qz, qw] = [q[i], q[i + 1], q[i + 2], q[i + 3]];
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[0] = x + qw * tx + qy * tz - qz * ty;
  out[1] = y + qw * ty + qz * tx - qx * tz;
  out[2] = z + qw * tz + qx * ty - qy * tx;
  return out;
}

/** 자료에 담긴 한쪽 팔의 자세 표 */
export class PoseTable {
  readonly joints: number;
  readonly corr: number;
  readonly count: number;
  private readonly pos: Float32Array;
  private readonly quat: Float32Array;
  private readonly coef: Float32Array;

  constructor(asset: HandsAsset, side: ArmSide) {
    const info = asset.header[side];
    this.joints = info.joints.length;
    this.corr = info.corr;
    this.pos = asset.values(`${side}.jointPos`);
    this.quat = asset.values(`${side}.jointQuat`);
    this.coef = asset.values(`${side}.coef`);
    this.count = this.pos.length / (this.joints * 3);
  }

  create() {
    return createPose(this.joints, this.corr);
  }

  read(index: number, out: Pose) {
    out.pos.set(this.pos.subarray(index * this.joints * 3, (index + 1) * this.joints * 3));
    out.quat.set(this.quat.subarray(index * this.joints * 4, (index + 1) * this.joints * 4));
    out.coef.set(this.coef.subarray(index * this.corr, (index + 1) * this.corr));
    return out;
  }
}
