// 팔 메시의 바탕 모양과 관절 가중치. vertex() 는 정점 하나를 관절 자세에 맞춰 옮긴다.
// 화면에서는 그래픽 장치가 같은 식으로 계산하므로, vertex() 는 시험에서 손끝이 줄 자리에 놓이는지 잴 때 쓴다.
import type { HandsAsset } from "./asset";
import { PoseTable, rotate, type ArmSide, type Pose } from "./pose";

export class ArmSkin {
  readonly base: Float32Array;
  readonly skin: Uint8Array;
  readonly weight: Uint8Array;
  readonly corr: Float32Array[];
  /** 바탕 메시가 놓인 자세 */
  readonly bind: Pose;
  private readonly a = new Float32Array(3);
  private readonly b = new Float32Array(3);

  constructor(asset: HandsAsset, side: ArmSide, table: PoseTable) {
    const info = asset.header[side];
    this.base = asset.values(`${side}.position`);
    this.skin = asset.raw(`${side}.skin`) as Uint8Array;
    this.weight = asset.raw(`${side}.weight`) as Uint8Array;
    this.corr = Array.from({ length: info.corr }, (_, k) => asset.values(`${side}.corr${k}`));
    this.bind = table.read(info.ref, table.create());
  }

  vertex(pose: Pose, index: number, out: Float32Array) {
    const p = index * 3;
    let [x, y, z] = [this.base[p], this.base[p + 1], this.base[p + 2]];
    this.corr.forEach((shape, k) => {
      x += shape[p] * pose.coef[k];
      y += shape[p + 1] * pose.coef[k];
      z += shape[p + 2] * pose.coef[k];
    });
    let [ox, oy, oz] = [0, 0, 0];
    for (let i = 0; i < 4; i += 1) {
      const w = this.weight[index * 4 + i] / 255;
      if (w === 0) continue;
      const j = this.skin[index * 4 + i];
      const { pos, quat } = this.bind;
      const q = [-quat[j * 4], -quat[j * 4 + 1], -quat[j * 4 + 2], quat[j * 4 + 3]];
      const local = rotate(this.a, q, 0, x - pos[j * 3], y - pos[j * 3 + 1], z - pos[j * 3 + 2]);
      const world = rotate(this.b, pose.quat, j * 4, local[0], local[1], local[2]);
      ox += w * (world[0] + pose.pos[j * 3]);
      oy += w * (world[1] + pose.pos[j * 3 + 1]);
      oz += w * (world[2] + pose.pos[j * 3 + 2]);
    }
    out[0] = ox;
    out[1] = oy;
    out[2] = oz;
    return out;
  }
}
