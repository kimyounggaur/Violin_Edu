import { readFileSync } from "node:fs";
import { parseHandsAsset } from "../lib/hands3d/asset";

/** 앱이 실제로 내려받는 3D 자료를 시험에서 읽는다 */
export function loadHandsAsset() {
  const bytes = readFileSync("src/components/hands3d/hands3d.bin");
  return parseHandsAsset(new Uint8Array(bytes).buffer as ArrayBuffer);
}
