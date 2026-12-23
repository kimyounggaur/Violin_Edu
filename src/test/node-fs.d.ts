/**
 * 시험에서만 쓰는 최소 Node 선언이에요.
 * `@types/node`를 새로 설치하지 않으려고, 시험이 실제로 쓰는 함수만 적어 두었어요.
 */
declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readFileSync(path: string): Uint8Array;
}

declare module "node:zlib" {
  export function gzipSync(data: Uint8Array): Uint8Array;
}
