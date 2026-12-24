import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, posix, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream"
};

/**
 * 배포를 흉내 내는 작은 정적 서버.
 * - 모든 파일에 "매번 확인"(max-age=0, must-revalidate) 캐시 머리말을 붙인다(일반 정적 호스팅 기본값).
 * - deploy(dir)로 사이트 전체를 다른 빌드로 바꾼다(옛 파일은 사라짐 = 새 배포).
 */
export class FakeHost {
  private server: Server;
  readonly root = mkdtempSync(join(tmpdir(), "violin-host-"));
  /** 받은 요청(시험이 실패했을 때 까닭을 찾으려고 남긴다) */
  readonly requests: string[] = [];
  port = 0;

  constructor() {
    this.server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://x");
      let rel = posix.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.\/)+/, "").replace(/^\/+/, "");
      if (rel === "" || rel.endsWith("/")) rel += "index.html";
      const rootPrefix = this.root.endsWith(sep) ? this.root : `${this.root}${sep}`;
      const file = resolve(this.root, rel);
      if (!file.startsWith(rootPrefix) || !existsSync(file) || statSync(file).isDirectory()) {
        this.note(404, url.pathname);
        res.writeHead(404, { "Cache-Control": "no-store" });
        res.end("not found");
        return;
      }
      this.note(200, url.pathname);
      res.writeHead(200, {
        "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=0, must-revalidate"
      });
      res.end(readFileSync(file));
    });
  }

  private note(status: number, path: string) {
    this.requests.push(`${new Date().toISOString().slice(14, 23)} ${status} ${path}`);
  }

  async start() {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    const address = this.server.address();
    this.port = typeof address === "object" && address ? address.port : 0;
    return `http://127.0.0.1:${this.port}/`;
  }

  deploy(dir: string) {
    for (const name of readdirSync(this.root)) rmSync(join(this.root, name), { recursive: true, force: true });
    cpSync(dir, this.root, { recursive: true });
  }

  async stop() {
    const closed = new Promise<void>((resolve) => this.server.close(() => resolve()));
    // 크롬이 미리 열어만 두고 요청을 보내지 않은 연결이 있으면 close() 가 끝나지 않는다 → 연결도 끊는다
    this.server.closeAllConnections();
    await closed;
    rmSync(this.root, { recursive: true, force: true });
  }
}

/**
 * dist를 복사해 "글자 하나 바뀐 새 빌드"를 만든다.
 * 실제 재배포처럼 index.html과 주 JS 파일 이름이 바뀐다.
 * 서비스 워커 생성 스크립트가 있으면(R1 이후) 새 빌드에 맞게 sw.js도 다시 만든다.
 */
export function makeVariant(dist: string, label: string, options: { swSource?: string; renameLazyChunk?: boolean } = {}) {
  const out = mkdtempSync(join(tmpdir(), `violin-${label}-`));
  cpSync(dist, out, { recursive: true });
  const htmlPath = join(out, "index.html");
  let html = readFileSync(htmlPath, "utf8");
  const main = html.match(/src="\/assets\/(index-[^"]+\.js)"/)?.[1];
  if (!main) throw new Error("main bundle not found");
  let js = readFileSync(join(out, "assets", main), "utf8").replaceAll("운지 마스터", `운지 마스터 ${label}`);
  if (options.renameLazyChunk) {
    // 소리 엔진(Tone.js)처럼 나중에 불러오는 파일의 이름도 바꿔, 새 배포에는 옛 이름 파일이 없게 만든다
    const lazy = js.match(/import\("\.\/(index-[^"]+\.js)"\)/)?.[1];
    if (!lazy) throw new Error("lazy chunk not found");
    const lazyRenamed = `tone-${label}TEST.js`;
    writeFileSync(join(out, "assets", lazyRenamed), readFileSync(join(out, "assets", lazy)));
    rmSync(join(out, "assets", lazy));
    js = js.replaceAll(`./${lazy}`, `./${lazyRenamed}`);
  }
  rmSync(join(out, "assets", main));
  const renamed = `index-${label}TEST.js`;
  // 주 파일을 불러오는 다른 조각(온라인 매뉴얼, 3D 손)도 새 이름을 가리키게 한다. 안 그러면 옛 이름 파일이 없어서 열리지 않는다.
  // 진짜 빌드에서는 내용이 바뀐 그 조각들의 이름도 함께 바뀐다.
  for (const name of readdirSync(join(out, "assets"))) {
    if (!name.endsWith(".js") || name === renamed) continue;
    const path = join(out, "assets", name);
    const text = readFileSync(path, "utf8");
    if (!text.includes(`./${main}`)) continue;
    const chunk = `${name.split("-")[0]}-${label}TEST.js`;
    rmSync(path);
    writeFileSync(join(out, "assets", chunk), text.replaceAll(`./${main}`, `./${renamed}`));
    js = js.replaceAll(name, chunk);
  }
  writeFileSync(join(out, "assets", renamed), js);
  html = html.replace(main, renamed);
  writeFileSync(htmlPath, html);
  if (options.swSource) {
    writeFileSync(join(out, "sw.js"), readFileSync(options.swSource));
  } else if (existsSync("scripts/generate-sw.mjs")) {
    execFileSync(process.execPath, ["scripts/generate-sw.mjs", out], { stdio: "pipe" });
  }
  return out;
}
