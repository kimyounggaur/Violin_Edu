// 온라인 매뉴얼 10장(3D 손 보기)의 그림을 앱의 장면 코드로 찍어 webp 로 저장한다.
// 손·악기 자료(hands3d.bin)나 장면(scene.ts)의 모습을 바꿨을 때 다시 찍는다.
//
//   npm run dev -- --port 5199                     # 다른 창에서 개발 서버를 띄운 뒤
//   PW_CHANNEL=chrome node tools/hands3d/shots.mjs [이름...]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const SERVER = process.env.DEV_URL ?? "http://localhost:5199/";
const OUT = new URL("../../src/components/manual/figures/hands3d/", import.meta.url);

// w×h 는 그림에 놓이는 크기의 1.5배쯤(CSS px). 저장은 그 두 배로 한다. uc 는 활털 자리(mm)
const SHOTS = [
  { name: "both", w: 480, h: 300, view: "both", key: "A:2", uc: 250 },
  { name: "fingers", w: 480, h: 300, view: "fingers", key: "A:2", uc: 250 },
  { name: "left", w: 240, h: 170, view: "left", key: "A:2", uc: 250 },
  { name: "bow", w: 240, h: 170, view: "bow", key: "A:2", uc: 250 },
  { name: "eye", w: 240, h: 170, view: "eye", key: "A:2", uc: 250 },
  { name: "level-G", w: 240, h: 150, view: "both", key: "G:0", uc: 300 },
  { name: "level-D", w: 240, h: 150, view: "both", key: "D:0", uc: 300 },
  { name: "level-A", w: 240, h: 150, view: "both", key: "A:0", uc: 300 },
  { name: "level-E", w: 240, h: 150, view: "both", key: "E:0", uc: 300 },
  { name: "frog", w: 240, h: 150, view: "both", key: "A:0", uc: 150 },
  { name: "tip", w: 240, h: 150, view: "both", key: "A:0", uc: 490 }
];

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.goto(SERVER);
for (const shot of SHOTS.filter(({ name }) => only.length === 0 || only.includes(name))) {
  const { data, labels } = await page.evaluate(async (shot) => {
    const { HandsScene } = await import("/src/components/hands3d/scene.ts");
    const { parseHandsAsset } = await import("/src/lib/hands3d/asset.ts");
    const asset = parseHandsAsset(await (await fetch("/src/components/hands3d/hands3d.bin")).arrayBuffer());
    const scene = new HandsScene(asset, { reduced: false });
    // 네 배로 그려서 두 배로 줄인다(가장자리가 매끈하게)
    scene.resize(shot.w, shot.h, 2);
    scene.renderer.setPixelRatio(4);
    scene.renderer.setSize(shot.w, shot.h, false);
    scene.motion.play(0, { key: shot.key, at: 1000, ms: 1000, stroke: { from: shot.uc, to: shot.uc, dir: 1 } });
    const close = shot.view === "fingers"; // 확대 창의 시점을 그림 전체에 그린다
    scene.setView(close ? "both" : shot.view, false);
    if (close) scene.setInset({ x: 0, y: 0, width: shot.w, height: shot.h });
    scene.frame(1500);
    const labels = scene.labels().map(({ finger, x, y }) => [finger, Number(x.toFixed(1)), Number(y.toFixed(1))]);
    const flat = document.createElement("canvas");
    flat.width = shot.w * 2;
    flat.height = shot.h * 2;
    const context = flat.getContext("2d");
    const paper = context.createLinearGradient(0, 0, 0, flat.height);
    paper.addColorStop(0, "#f8f6f1");
    paper.addColorStop(1, "#e9e4da");
    context.fillStyle = paper;
    context.fillRect(0, 0, flat.width, flat.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(scene.canvas, 0, 0, flat.width, flat.height);
    scene.dispose();
    return { data: flat.toDataURL("image/webp", 0.8), labels };
  }, shot);
  const bytes = Buffer.from(data.split(",")[1], "base64");
  writeFileSync(new URL(`${shot.name}.webp`, OUT), bytes);
  // fingers 의 손가락 번호 자리는 f10-hands.tsx 의 FINGER_TAGS 에 옮겨 적는다
  console.log(`${shot.name}.webp ${(bytes.length / 1024).toFixed(1)}KB`, shot.view === "fingers" ? JSON.stringify(labels) : "");
}
await browser.close();
