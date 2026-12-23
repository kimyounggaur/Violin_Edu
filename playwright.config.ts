import { defineConfig, devices } from "@playwright/test";

// 브라우저 테스트 설정.
// - 테스트는 빌드된 결과물(dist)을 띄워서 실제 사용자와 같은 코드로 확인한다.
// - PW_CHANNEL=chrome 이면 컴퓨터에 설치된 Chrome을 쓴다(브라우저를 따로 내려받지 못하는 환경용).
const channel = process.env.PW_CHANNEL || undefined;
const phone = { ...devices["Pixel 7"], channel };
// 그래픽 카드가 없는 시험용 컴퓨터(CI)에서도 3D 손을 그리도록 WebGL 을 소프트웨어로 돌린다
const launchOptions = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] };

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    locale: "ko-KR",
    launchOptions,
    trace: "retain-on-failure"
  },
  projects: [
    { name: "phone-360", use: { ...phone, viewport: { width: 360, height: 640 } } },
    { name: "phone-390", use: { ...phone, viewport: { width: 390, height: 844 } } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1440, height: 900 } } }
  ],
  webServer: {
    // CI에서는 앞 단계에서 이미 빌드하므로(PW_SKIP_BUILD=1) 미리보기 서버만 띄운다.
    command: `${process.env.PW_SKIP_BUILD ? "" : "npm run build && "}npx vite preview --host 127.0.0.1 --port 4173 --strictPort`,
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000
  }
});
