import { expect, knownDefect, test } from "./support/app";
import { FakeHost, makeVariant } from "./support/static-server";

// 서비스 워커(오프라인·업데이트) 확인. 빌드 결과물(dist)을 가짜 배포 서버에 올려서 본다.
let host: FakeHost | undefined;
let base: string;

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
  host = new FakeHost();
  base = await host.start();
});

test.afterEach(async () => {
  await host?.stop();
  host = undefined;
});

async function waitForOfflineReady(page: import("@playwright/test").Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10_000 });
  await page.waitForTimeout(1500); // 설치 중 내려받기가 끝날 시간
}

test.describe("오프라인·업데이트", () => {
  test("[A6] 새로 배포하면 전에 왔던 사람도 다음에 열 때 새 판을 본다", async ({ app, page }) => {
    knownDefect("A6-update");
    host!.deploy(makeVariant("dist", "V1"));
    await app.open(base);
    await waitForOfflineReady(page);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 V1");

    host!.deploy(makeVariant("dist", "V2"));
    await page.reload();
    await page.waitForTimeout(800);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 V2");
  });

  test("[B1] 첫 방문 직후 인터넷이 끊겨도 앱이 열리고 소리가 난다", async ({ app, page, context }) => {
    knownDefect("B1-offline-first-visit");
    host!.deploy("dist");
    await app.open(base);
    await waitForOfflineReady(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터");
    const t0 = await app.now();
    await app.clickMarkerDirect("E현 3번 손가락");
    await page.waitForTimeout(1500);
    expect((await app.notesSince(t0)).length).toBeGreaterThanOrEqual(1);
    await context.setOffline(false);
  });
});
