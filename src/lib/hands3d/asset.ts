// 3D 양손 자료(hands3d.bin)를 읽는다. 만드는 쪽은 tools/hands3d/export_app.py.
//
// 파일은 gzip 으로 묶여 있다(.bin 은 서버가 알아서 압축해 주지 않을 수 있다). 푼 뒤의 형식(little endian):
// 'VH3D' | u32 판 | u32 머리말 길이 | 머리말 JSON | 자료
// 머리말의 arrays[이름] = { type, offset, length, size, scale?, bias? }. 실제 값 = 저장값 × scale + bias[축]
import { gunzipSync } from "three/examples/jsm/libs/fflate.module.js";
import type { FingerLabel, StringId } from "../music/violinData";

export const HANDS_ASSET_VERSION = 1;

/** 자료에 들어 있는 손가락 이름(1번~4번 순서) */
export const FINGER_NAMES = ["index", "middle", "ring", "pinky"] as const;
export type FingerName = (typeof FINGER_NAMES)[number];

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
type TypedArray = Int16Array | Uint16Array | Uint8Array | Float32Array;

interface ArrayInfo {
  type: "i16" | "u16" | "u8" | "f32";
  offset: number;
  length: number;
  /** 한 묶음의 숫자 개수(좌표면 3) */
  size: number;
  scale?: number;
  bias?: number[];
}

export interface StringInfo {
  /** 줄 반지름(mm) */
  r: number;
  nut: Vec3;
  bridge: Vec3;
  tail: Vec3;
  peg: Vec3;
  /** 그 자리를 눌렀을 때 줄이 지판에 닿는 점 */
  press: Record<Exclude<FingerLabel, "0">, Vec3>;
  /** 이 줄을 긋는 활: 방향(활 좌표 → 바이올린 좌표), 활털 0mm 자리가 줄에 닿을 때의 원점, 오른팔 자세가 있는 활털 자리들 */
  bow: { quat: Quat; origin: Vec3; first: number; ucs: number[] };
}

interface ArmInfo {
  /** 관절 이름(jointPos·jointQuat 의 순서) */
  joints: string[];
  /** 바탕 메시가 놓인 자세의 번호 */
  ref: number;
  /** 보정 모양의 개수 */
  corr: number;
}

export interface HandsHeader {
  license: string;
  left: ArmInfo & {
    /** 자세 이름("A:2" — 앱의 자리 이름과 같다) */
    poses: string[];
    /** 자세마다 내려놓은 손가락 번호 */
    down: Record<string, number[]>;
    /** 누르는 손끝의 정점 번호 */
    tips: Record<FingerName, number>;
  };
  right: ArmInfo & { poses: number; grip: number[] };
  strings: Record<StringId, StringInfo>;
  /** 활털 길이(mm) */
  hair: number;
  bowX: number;
  board: { radius: number; length: number; w0: number; w1: number; scale: number };
  /** 몸을 세웠을 때의 위쪽, 연주자 앞에서 본 방향('양손' 시점) */
  up: Vec3;
  front: { eye: Vec3; target: Vec3 };
  /** 만들 때 잰 오차(mm) */
  checks: Record<"left" | "right" | "bowGrip", Record<string, number>> & { press: number };
  arrays: Record<string, ArrayInfo>;
}

export interface HandsAsset {
  header: HandsHeader;
  /** 저장된 그대로의 배열 */
  raw: (name: string) => TypedArray;
  /** 배율과 원점을 적용한 실수 배열 */
  values: (name: string) => Float32Array;
}

const TYPES = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array, f32: Float32Array } as const;

export function parseHandsAsset(file: ArrayBuffer): HandsAsset {
  const packed = new Uint8Array(file);
  if (packed[0] !== 0x1f || packed[1] !== 0x8b) throw new Error("3D 자료 파일이 아닙니다");
  const { buffer, byteOffset, byteLength } = gunzipSync(packed);
  return readHands(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
}

function readHands(buffer: ArrayBuffer): HandsAsset {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (magic !== "VH3D") throw new Error("3D 자료 파일이 아닙니다");
  const version = view.getUint32(4, true);
  if (version !== HANDS_ASSET_VERSION) throw new Error(`3D 자료의 판이 다릅니다: ${version}`);
  const headerLength = view.getUint32(8, true);
  const start = 12 + headerLength;
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, headerLength))) as HandsHeader;

  const raw = (name: string) => {
    const info = header.arrays[name];
    if (!info) throw new Error(`3D 자료에 없는 배열: ${name}`);
    return new TYPES[info.type](buffer, start + info.offset, info.length);
  };
  const values = (name: string) => {
    const info = header.arrays[name];
    const source = raw(name);
    const out = new Float32Array(source.length);
    const scale = info.scale ?? 1;
    for (let i = 0; i < out.length; i += 1) out[i] = source[i] * scale + (info.bias ? info.bias[i % info.size] : 0);
    return out;
  };
  return { header, raw, values };
}
