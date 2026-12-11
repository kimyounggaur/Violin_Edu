import { expect, knownDefect, test } from "./support/app";

test.describe("화면 기본", () => {
  test("첫 화면이 오류 없이 열리고 20자리가 보인다", async ({ app }) => {
    await app.open();
    await expect(app.markers()).toHaveCount(20);
    const overflow = await app.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(app.errors).toEqual([]);
  });
});

test.describe("학습 안내 위치", () => {
  test("[C1] 계이름·퀴즈·연습곡의 안내가 첫 화면에 보이고, 아래쪽 자리를 눌러도 결과가 보인다", async ({ app, page }) => {
    knownDefect("C1-task-visible");
    await app.open();
    for (const tab of ["계이름", "퀴즈", "연습곡"] as const) {
      await app.openTab(tab);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(200);
      const top = await page.evaluate(() => {
        const el = document.querySelector(".task-banner .task, .mode-panel h2") as HTMLElement;
        return el.getBoundingClientRect().top;
      });
      expect(top, `${tab} 안내의 화면 위치`).toBeLessThan(await page.evaluate(() => innerHeight - 120));
    }
    await app.openTab("계이름");
    await app.tapCentre("G현 4번 손가락"); // 지판 맨 아래쪽 자리(틀린 답)
    const feedbackBox = await page.locator(".feedback").first().boundingBox();
    const viewport = page.viewportSize()!;
    expect(feedbackBox, "결과 안내가 있어야 함").not.toBeNull();
    expect(feedbackBox!.y).toBeGreaterThanOrEqual(0);
    expect(feedbackBox!.y + feedbackBox!.height).toBeLessThanOrEqual(viewport.height);
  });
});

test.describe("학습 화면", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
  });

  test("[B2] 미니 오선보가 음높이에 따라 다른 자리에 음표를 그린다", async ({ app, page }) => {
    knownDefect("B2-staff");
    await app.open();
    const noteY = async () =>
      page.locator(".mini-staff").evaluate((svg) => {
        const head = svg.querySelector("[data-note-head], circle, ellipse") as SVGGraphicsElement;
        const r = head.getBoundingClientRect();
        return Math.round(r.top + r.height / 2);
      });
    await app.clickMarkerDirect("G현 개방현");
    const low = await noteY();
    await app.clickMarkerDirect("E현 4번 손가락");
    const high = await noteY();
    expect(low - high).toBeGreaterThan(20);
  });

  test("[B3] 계이름 순서를 끝까지 맞히면 완료 안내가 나온다", async ({ app, page }) => {
    knownDefect("B3-complete");
    await app.open();
    await app.openTab("계이름");
    for (const p of ["A현 개방현", "A현 1번 손가락", "A현 2번 손가락", "A현 3번 손가락", "E현 개방현"]) {
      await app.clickMarkerDirect(p);
    }
    await expect(page.getByText(/완성!/)).toBeVisible();
  });

  test("[B6] 보기 옵션 창은 바깥을 누르거나 Esc로 닫힌다", async ({ app, page }) => {
    knownDefect("B6-sheet-close");
    await app.open();
    const sheet = page.getByRole("dialog", { name: "보기 옵션과 설정" });
    await page.getByRole("button", { name: "보기 옵션 열기" }).click();
    await expect(sheet).toBeVisible();
    await page.mouse.click(195, 40);
    await expect(sheet).toBeHidden();
    await page.getByRole("button", { name: "보기 옵션 열기" }).click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("[B7] 다크 모드에서는 지판 바탕도 어둡다", async ({ app, page }) => {
    knownDefect("B7-dark-board");
    await app.open();
    await page.getByRole("button", { name: "설정 열기" }).click();
    await page.getByText("다크 모드").click();
    await page.getByRole("button", { name: "닫기" }).click();
    const lum = await page.locator(".fingerboard").evaluate((el) => {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const ctx = c.getContext("2d")!;
      const bg = getComputedStyle(el).backgroundColor;
      ctx.fillStyle = bg === "rgba(0, 0, 0, 0)" ? "#fff" : bg;
      ctx.fillRect(0, 0, 1, 1);
      const img = getComputedStyle(el).backgroundImage;
      // 배경 그림의 첫 색도 확인(밝은 흰 그라디언트가 남아 있으면 실패)
      const first = img.match(/rgba?\([^)]*\)/);
      if (first) {
        ctx.fillStyle = first[0];
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    });
    expect(lum).toBeLessThan(0.35);
  });

  test("[D4] 아래쪽 학습 모드 버튼은 탭 목록으로 묶여 있다", async ({ app, page }) => {
    knownDefect("D4-tablist");
    await app.open();
    const list = page.getByRole("tablist", { name: "학습 모드" });
    await expect(list.getByRole("tab")).toHaveCount(4);
  });
});
