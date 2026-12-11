import type { Page } from "@playwright/test";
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

async function controllerBuild(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const worker = navigator.serviceWorker.controller;
        if (!worker) return resolve(null);
        const channel = new MessageChannel();
        channel.port1.onmessage = (e) => resolve(e.data);
        worker.postMessage({ type: "GET_BUILD_ID" }, [channel.port2]);
        setTimeout(() => resolve(null), 2000);
      })
  );
}

async function cacheNames(page: Page) {
  return page.evaluate(() => caches.keys());
}

async function updateNow(page: Page) {
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
  });
}

test.describe("오프라인·업데이트 (R1 새 서비스 워커)", () => {
  test("0.1.0의 옛 서비스 워커에서 새 판으로 넘어오고, 옛 저장본은 한 세대 뒤에 지워진다", async ({ app, page }) => {
    host!.deploy(makeVariant("dist", "OLD", { swSource: "e2e/fixtures/legacy-sw.js" }));
    await app.open(base);
    await waitForOfflineReady(page);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 OLD");
    expect(await cacheNames(page)).toContain("fiddle-tap-v1");

    host!.deploy(makeVariant("dist", "NEW"));
    await page.reload(); // 옛 서비스 워커가 옛 화면을 주는 동안, 브라우저가 새 sw.js를 받아 설치한다(몇 초 걸림)
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 OLD");
    await expect.poll(() => cacheNames(page), { timeout: 15_000 }).toContain("fiddle-tap-meta");
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 NEW");
    expect(await cacheNames(page)).toContain("fiddle-tap-v1"); // 한 세대는 남김

    host!.deploy(makeVariant("dist", "NEWER"));
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 NEWER"); // 새 서비스 워커부터는 바로 새 판
    await expect.poll(() => cacheNames(page), { timeout: 15_000 }).not.toContain("fiddle-tap-v1");
    const names = await cacheNames(page);
    expect(names.filter((n) => n.startsWith("fiddle-tap-precache-"))).toHaveLength(2);
  });

  test("업데이트되는 순간 열려 있던 옛 화면도 소리 파일을 받아 소리가 난다", async ({ app, page }) => {
    host!.deploy(makeVariant("dist", "V1", { renameLazyChunk: true }));
    await app.open(base);
    await waitForOfflineReady(page);
    const v1 = await controllerBuild(page);
    host!.deploy(makeVariant("dist", "V2", { renameLazyChunk: true }));
    await updateNow(page);
    await expect.poll(() => controllerBuild(page), { timeout: 10_000 }).not.toBe(v1);
    const t0 = await app.now();
    await app.clickMarkerDirect("E현 3번 손가락");
    await page.waitForTimeout(1500);
    expect((await app.notesSince(t0)).length).toBeGreaterThanOrEqual(1);
  });

  test("열어 둔 화면에 새 버전 알림이 뜨고, 적용하면 새 판이 열린다", async ({ app, page }) => {
    host!.deploy(makeVariant("dist", "V1"));
    await app.open(base);
    await waitForOfflineReady(page);
    await expect(page.getByRole("status").filter({ hasText: "새 버전" })).toHaveCount(0);
    host!.deploy(makeVariant("dist", "V2"));
    await updateNow(page);
    await expect(page.getByText("새 버전이 준비됐어요.")).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "지금 적용" }).click();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 V2");
    await expect(page.getByText("새 버전이 준비됐어요.")).toHaveCount(0);
  });
});
