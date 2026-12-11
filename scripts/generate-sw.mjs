// 빌드 결과물 폴더를 훑어 서비스 워커(sw.js)를 만든다.
// 사용: node scripts/generate-sw.mjs [폴더, 기본 dist]
// - BUILD_ID: 결과물 전체 내용으로 만든 지문(같은 코드면 같은 값)
// - PRECACHE: 설치 때 미리 받을 파일 목록(sw.js·.map·숨김 파일 제외)
// - index.html 에 <meta name="app-build"> 를 넣어 화면이 자기 빌드 번호를 알게 한다
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const dir = process.argv[2] ?? "dist";
const template = readFileSync(new URL("./sw-template.js", import.meta.url), "utf8");
const META_RE = /\s*<meta name="app-build"[^>]*>/g;

function walk(folder) {
  return readdirSync(folder).flatMap((name) => {
    const full = join(folder, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const htmlPath = join(dir, "index.html");
writeFileSync(htmlPath, readFileSync(htmlPath, "utf8").replace(META_RE, ""));

const files = walk(dir)
  .map((file) => relative(dir, file).split(sep).join("/"))
  .filter((path) => path !== "sw.js" && !path.endsWith(".map") && !path.split("/").some((part) => part.startsWith(".")))
  .sort();

const hash = createHash("sha256");
for (const path of files) {
  hash.update(path);
  hash.update("\0");
  hash.update(readFileSync(join(dir, path)));
  hash.update("\0");
}
const buildId = hash.digest("hex").slice(0, 12);

writeFileSync(
  htmlPath,
  readFileSync(htmlPath, "utf8").replace("</head>", `  <meta name="app-build" content="${buildId}" />\n  </head>`)
);

const sw = template
  .replace("self.__BUILD_ID__", JSON.stringify(buildId))
  .replace("self.__PRECACHE__", JSON.stringify(files.map((path) => `/${path}`), null, 2));
writeFileSync(join(dir, "sw.js"), sw);

console.log(`sw.js 생성: 빌드 ${buildId}, 미리 받을 파일 ${files.length}개`);
