import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, knownDefect, test } from "./support/app";
import { FakeHost, makeVariant } from "./support/static-server";

// 서비스 워커(오프라인·업데이트) 확인. 빌드 결과물(dist)을 가짜 배포 서버에 올려서 본다.
//
// 새 서비스 워커는 평소 0.2초 안에 자리 잡는데, 전체 시험을 돌릴 때 10초가 지나도 바뀌지 않은 적이 한 번 있다.
// 따로 100번 넘게 반복해도 다시 나오지 않아 까닭을 모른다. 그래서 이 파일만 한 번 더 시도하고(보고서에는 flaky 로 남는다),
// 실패하면 그때의 상태를 결과에 붙여 둔다.
test.describe.configure({ retries: 1 });

let host: FakeHost | undefined;
let base: string;

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
  host = new FakeHost();
  base = await host.start();
});

test.afterEach(async ({ page }, testInfo) => {
  if (host && testInfo.status !== testInfo.expectedStatus) {
    const worker = await page
      .evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        const state = (worker?: ServiceWorker | null) => worker?.state ?? null;
        return { installing: state(registration?.installing), waiting: state(registration?.waiting), active: state(registration?.active), caches: await caches.keys() };
      })
      .catch(String);
    const path = testInfo.outputPath("service-worker.json");
    writeFileSync(path, JSON.stringify({ worker, requests: host.requests }, null, 1));
    await testInfo.attach("서비스 워커 상태와 서버가 받은 요청", { path, contentType: "application/json" });
  }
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

/** 저장본 이름 → 그 안의 3D 손 파일들 */
async function savedHands(page: Page) {
  return page.evaluate(async () => {
    const found: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      const urls = (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname);
      const hands = urls.filter((path) => /\/(HandsStage|hands3d)-/.test(path)).sort();
      if (hands.length) found[name] = hands;
    }
    return found;
  });
}

const handsButton = (page: Page) => page.getByRole("button", { name: "3D 손" });
const readyStage = (page: Page) => page.locator('.hands-stage[data-state="ready"]');

test.describe("3D 손의 오프라인·업데이트", () => {
  test("처음에는 3D 파일을 받지 않고, 한 번 켜면 인터넷이 없어도 열린다", async ({ app, page, context }) => {
    host!.deploy("dist");
    await app.open(base);
    await waitForOfflineReady(page);
    expect(await savedHands(page)).toEqual({});

    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => Object.values(await savedHands(page)).flat().length).toBe(2);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터");
    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
    await context.setOffline(false);
  });

  test("켠 적이 없으면 인터넷이 없을 때 까닭을 알리고 지판에 남는다", async ({ app, page, context }) => {
    host!.deploy("dist");
    await app.open(base);
    await waitForOfflineReady(page);
    await context.setOffline(true);
    await page.reload();
    await handsButton(page).click();
    await expect(page.locator(".view-notice")).toContainText("인터넷 연결을 확인하고", { timeout: 20_000 });
    await expect(page.locator(".fingerboard")).toBeVisible();
    await context.setOffline(false);
    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
  });

  test("3D 손을 쓰던 기기는 새 판을 받을 때 3D 파일도 함께 받아 둔다", async ({ app, page, context }) => {
    host!.deploy(makeVariant("dist", "V1"));
    await app.open(base);
    await waitForOfflineReady(page);
    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => Object.values(await savedHands(page)).flat()).toContain("/assets/HandsStage-V1TEST.js");

    host!.deploy(makeVariant("dist", "V2"));
    await updateNow(page);
    await expect(page.getByText("새 버전이 준비됐어요.")).toBeVisible({ timeout: 15_000 });
    expect(Object.values(await savedHands(page)).flat()).toContain("/assets/HandsStage-V2TEST.js");
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 V2");
    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
    await context.setOffline(false);
  });

  test("열어 둔 사이 새 판이 배포되어 3D 파일이 없어졌으면, 새 판을 열라고 알린다", async ({ app, page }) => {
    host!.deploy(makeVariant("dist", "V1"));
    await app.open(base);
    await waitForOfflineReady(page);
    host!.deploy(makeVariant("dist", "V2"));
    await handsButton(page).click();
    await expect(page.locator(".view-notice")).toContainText("새 버전이 나와서", { timeout: 20_000 });
    await page.getByRole("button", { name: "지금 적용" }).click();
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 V2");
    await handsButton(page).click();
    await expect(readyStage(page)).toBeVisible({ timeout: 20_000 });
  });
});
