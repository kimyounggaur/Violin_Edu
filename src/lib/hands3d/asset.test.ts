import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { loadHandsAsset } from "../../test/handsAsset";
import { FINGERS, getAllNotes, posRatio, type FingerLabel, type StringId } from "../music/violinData";
import { FINGER_NAMES, parseHandsAsset } from "./asset";
import { PoseTable, rotate } from "./pose";
import { ArmSkin } from "./skin";

const asset = loadHandsAsset();
const { header } = asset;
const table = new PoseTable(asset, "left");
const skin = new ArmSkin(asset, "left", table);
const SCALE = 328; // 앱 violinData.ts 의 현 길이(mm)
const semiOf = (label: FingerLabel) => FINGERS.find((finger) => finger.label === label)!.semi;
/** 앱 지판의 자리(비율)를 mm 로 */
const placeOf = (label: FingerLabel) => posRatio(semiOf(label)) * SCALE * (1 - Math.pow(2, -7 / 12));

function tipOf(key: string, finger: number) {
  const pose = table.read(header.left.poses.indexOf(key), table.create());
  return skin.vertex(pose, header.left.tips[FINGER_NAMES[finger - 1]], new Float32Array(3));
}

describe("3D 자료", () => {
  it("앱의 32자리마다 왼손 자세가 하나씩 있다", () => {
    const keys = getAllNotes({ includeChromatic: true }).map((note) => note.key);
    expect([...header.left.poses].sort()).toEqual([...keys].sort());
    expect(table.count).toBe(32);
  });

  it("줄을 누른 점이 앱 지판의 자리와 같은 식을 따른다", () => {
    for (const stringId of ["G", "D", "A", "E"] as StringId[]) {
      for (const { label } of FINGERS) {
        if (label === "0") continue;
        expect(header.strings[stringId].press[label][0], `${stringId}${label}`).toBeCloseTo(placeOf(label), 2);
      }
    }
  });

  it("내려놓은 손끝은 줄 자리에서 0.5mm 안에 있고, 든 손가락은 지판에서 5mm 넘게 떠 있다", () => {
    let worst = 0;
    for (const key of header.left.poses) {
      const [stringId, label] = key.split(":") as [StringId, FingerLabel];
      const sounding = FINGERS.find((finger) => finger.label === label)!.finger;
      const string = header.strings[stringId];
      for (let finger = 1; finger <= 4; finger += 1) {
        const tip = tipOf(key, finger);
        const place = finger === sounding ? label : (String(finger) as FingerLabel);
        const [x, y, z] = string.press[place as Exclude<FingerLabel, "0">];
        const board = z - string.r; // 누른 줄 밑의 지판 윗면
        if (header.left.down[key].includes(finger)) {
          worst = Math.max(worst, Math.hypot(tip[0] - x, tip[1] - y, tip[2] - (board + 0.2)));
        } else {
          expect(tip[2] - board, `${key}에서 ${finger}번 손가락의 높이`).toBeGreaterThan(5);
        }
      }
    }
    expect(worst).toBeLessThan(0.5);
  });

  it("누르는 손가락은 그 번호까지 차례로 내려놓는다", () => {
    for (const key of header.left.poses) {
      const finger = FINGERS.find((item) => item.label === key.split(":")[1])!.finger;
      expect(header.left.down[key], key).toEqual(Array.from({ length: finger }, (_, i) => i + 1));
    }
  });

  it("활은 긋는 줄에만 닿고 옆줄과는 1mm 넘게 떨어진다", () => {
    const order: StringId[] = ["G", "D", "A", "E"];
    /** 활 자리에서 줄 윗면의 점 */
    const top = (id: StringId) => {
      const { nut, bridge, r } = header.strings[id];
      const t = header.bowX / SCALE;
      return [nut[1] + (bridge[1] - nut[1]) * t, nut[2] + (bridge[2] - nut[2]) * t + r];
    };
    for (const id of order) {
      const { quat, origin } = header.strings[id].bow;
      const along = rotate(new Float32Array(3), quat, 0, 1, 0, 0);
      const slope = along[2] / along[1];
      for (const other of order) {
        const [y, z] = top(other);
        const gap = origin[2] + slope * (y - origin[1]) - z;
        if (other === id) expect(Math.abs(gap), `${id}현`).toBeLessThan(0.35);
        else expect(gap, `${id}현을 긋는 활과 ${other}현`).toBeGreaterThan(1);
      }
    }
  });

  it("만들 때 잰 정확도가 기준 안에 있다", () => {
    const { press, bowGrip, left, right } = header.checks;
    expect(press).toBeLessThan(0.5);
    for (const value of Object.values(bowGrip)) expect(value).toBeLessThan(1);
    for (const arm of [left, right]) {
      expect(arm.tip).toBeLessThan(0.2);
      expect(arm.hand).toBeLessThan(1);
    }
  });

  it("다른 파일이나 다른 판은 거절한다", () => {
    const packed = (...bytes: number[]) => new Uint8Array(gzipSync(Uint8Array.from([...bytes, ...Array(16).fill(0)]))).buffer;
    expect(() => parseHandsAsset(new ArrayBuffer(16))).toThrow(/3D 자료 파일이 아닙니다/);
    expect(() => parseHandsAsset(packed(1, 2, 3, 4))).toThrow(/3D 자료 파일이 아닙니다/);
    expect(() => parseHandsAsset(packed(0x56, 0x48, 0x33, 0x44, 9))).toThrow(/판이 다릅니다/);
  });
});
