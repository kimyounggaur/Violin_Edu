import { expect, knownDefect, test } from "./support/app";

// 연습곡 테스트는 화면 크기와 상관없는 동작이라 휴대폰 한 가지에서만 돌린다.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
});

async function currentIndex(page: import("@playwright/test").Page) {
  return page.evaluate(() => [...document.querySelectorAll(".song-strip span")].findIndex((s) => s.classList.contains("current")));
}

async function unlockAudio(app: import("./support/app").AppDriver) {
  await app.clickMarkerDirect("E현 3번 손가락");
  await app.page.waitForTimeout(800);
}

test.describe("연습곡", () => {
  test("[A2] 정지 후 한 박 안에 다시 재생해도 노래가 하나만 흐른다", async ({ app, page }) => {
    knownDefect("A2-restart");
    await app.open();
    await unlockAudio(app);
    await app.openTab("연습곡");
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await page.waitForFunction(() => [...document.querySelectorAll(".song-strip span")].findIndex((s) => s.classList.contains("current")) === 2);
    await page.getByRole("button", { name: "정지" }).click();
    await page.waitForTimeout(100);
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await page.waitForFunction(() => [...document.querySelectorAll(".song-strip span")].findIndex((s) => s.classList.contains("current")) === 0);
    const t0 = await app.now();
    const seq: number[] = [];
    const end = Date.now() + 3000;
    while (Date.now() < end) {
      const i = await currentIndex(page);
      if (seq[seq.length - 1] !== i) seq.push(i);
      await page.waitForTimeout(25);
    }
    const notes = await app.notesSince(t0);
    // 90 BPM이면 3초 동안 4~5음. 강조 위치는 0,1,2,3,4처럼 앞으로만 가야 한다.
    expect(seq.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(notes.length).toBeLessThanOrEqual(6);
  });

  test("[A2] 다른 탭으로 옮기면 연습곡이 멈춘다", async ({ app, page }) => {
    knownDefect("A2-leave-tab");
    await app.open();
    await unlockAudio(app);
    await app.openTab("연습곡");
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await page.waitForTimeout(800);
    await app.openTab("탐색");
    await page.waitForTimeout(300);
    const before = await app.selectedPosition();
    const t0 = await app.now();
    await page.waitForTimeout(2000);
    expect(await app.notesSince(t0)).toHaveLength(0);
    expect(await app.selectedPosition()).toBe(before);
  });

  test("[B5] 재생 중에 빠르기를 바꾸면 다음 음부터 적용된다", async ({ app, page }) => {
    knownDefect("B5-live-tempo");
    await app.open();
    await unlockAudio(app);
    await app.openTab("연습곡");
    const slider = page.locator(".mode-panel input[type=range]");
    await slider.fill("60");
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await page.waitForTimeout(1300); // 60 BPM: 두 번째 음까지
    await slider.fill("120");
    const t0 = await app.now();
    await page.waitForTimeout(2600);
    const notes = await app.notesSince(t0);
    const gaps = notes.slice(1).map((n, i) => n.t - notes[i].t);
    // 120 BPM의 한 박은 500ms. 바뀐 뒤 두 번째 간격부터는 500ms 근처여야 한다.
    expect(gaps.length).toBeGreaterThanOrEqual(2);
    expect(gaps[1]).toBeLessThan(700);
    await page.getByRole("button", { name: "정지" }).click();
  });
});
