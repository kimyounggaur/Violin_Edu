import type { Page } from "@playwright/test";
import { expect, test, type AppDriver } from "./support/app";

// 3D 양손 보기. 시험용 크롬은 3D를 소프트웨어로 그려서 느리므로 빠르기는 재지 않는다.
// 무엇이 보이는지, 누른 자리와 소리와 손이 맞는지, 3D를 쓸 수 없을 때 지판으로 돌아오는지를 본다.

const stage = (page: Page) => page.locator(".hands-stage");
const caption = (page: Page) => page.locator(".hands-caption");
const toggle = (page: Page) => page.getByRole("button", { name: /^3D 손/ });
/** 손가락 번호 표시가 알려 주는, 지금 짚고 있는 손가락("0"이면 개방현) */
const pressed = (page: Page) => page.locator(".hands-badges").getAttribute("data-pressed");

/** t0 뒤에 울린 음들. 발진기를 새로 만들 때 같은 값을 거듭 적으므로 하나로 묶는다 */
async function played(app: AppDriver, t0: number) {
  const notes = await app.notesSince(t0);
  return notes.filter((note, i) => i === 0 || note.freq !== notes[i - 1].freq || note.t - notes[i - 1].t > 200).map(({ t, freq, at }) => ({ t, at, freq: Math.round(freq) }));
}

/** 화면 오류를 직접 모은다(app.errors 는 시험이 끝난 뒤에야 채워진다) */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

async function openHands(app: AppDriver) {
  await app.open();
  await toggle(app.page).click();
  await expect(stage(app.page)).toHaveAttribute("data-state", "ready", { timeout: 20_000 });
}

/** 소리 엔진을 미리 깨워 둔다(맨 처음에는 준비하면서 기본값 440Hz 도 적히므로, 음을 셀 때는 이 뒤부터 센다) */
async function warmSound(app: AppDriver) {
  await app.clickMarkerDirect("A현 개방현");
  await app.page.waitForTimeout(900);
}

/** 무대에 실제로 그려진 그림: 살색과 나무색 점의 비율(%)과, 두 그림을 견줄 때 쓰는 작은 그림 */
async function picture(page: Page) {
  const shot = (await page.locator(".hands-viewport").screenshot({ animations: "disabled" })).toString("base64");
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data: px } = context.getImageData(0, 0, canvas.width, canvas.height);
    let [skin, wood] = [0, 0];
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      if (r > 120 && r - g > 18 && g - b > 12 && r - b < 110 && g > 80) skin += 1;
      else if (r > 95 && r - g > 40 && g - b > 15 && b < 80) wood += 1;
    }
    const small = document.createElement("canvas");
    small.width = 48;
    small.height = 36;
    small.getContext("2d")!.drawImage(bitmap, 0, 0, 48, 36);
    const total = px.length / 400;
    return { skin: skin / total, wood: wood / total, small: [...small.getContext("2d")!.getImageData(0, 0, 48, 36).data] };
  }, shot);
}

const difference = (a: { small: number[] }, b: { small: number[] }) => a.small.reduce((sum, value, i) => sum + Math.abs(value - b.small[i]), 0) / a.small.length;

test.describe("3D 양손", () => {
  test("켜면 두 손과 악기가 그려지고, 끄면 지판으로 돌아온다", async ({ app, page }) => {
    const errors = collectErrors(page);
    await openHands(app);
    const { skin, wood } = await picture(page);
    expect(skin, "살색 점의 비율(%)").toBeGreaterThan(3);
    expect(wood, "나무색 점의 비율(%)").toBeGreaterThan(1);
    await expect(app.markers()).toHaveCount(20); // 좁은 화면은 작은 지판, 넓은 화면은 큰 지판
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: /^지판/ }).click();
    await expect(stage(page)).toHaveCount(0);
    await expect(app.markers()).toHaveCount(20);
    await expect(page.getByLabel("선택한 음")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("시점 단추와 자리 단추는 손가락으로 누를 만한 크기이고, 단추 줄이 두 줄로 접히지 않는다", async ({ app, page }) => {
    await openHands(app);
    await app.openTab("계이름"); // 단추가 가장 많은 화면(시범 보기가 더 있다)
    // 시험하는 컴퓨터보다 글꼴이 넓은 휴대폰도 있으므로 글자 사이를 벌려서 본다
    await page.addStyleTag({ content: ".hands-controls button { letter-spacing: 0.6px; }" });
    const boxes = await page.locator(".hands-controls button, .view-switch button").evaluateAll((all) =>
      all.map((el) => ({ name: el.textContent, height: el.getBoundingClientRect().height, width: el.getBoundingClientRect().width, top: Math.round(el.getBoundingClientRect().top) }))
    );
    expect(boxes.length).toBe(8);
    for (const box of boxes) {
      expect(box.height, box.name!).toBeGreaterThanOrEqual(44);
      expect(box.width, box.name!).toBeGreaterThanOrEqual(38);
    }
    const controls = boxes.slice(-6).map((box) => box.top);
    expect(new Set(controls).size, "시점·시범·천천히가 놓인 줄 수").toBe(1);
  });

  test("무대, 단추, 자리 단추가 서로 가리지 않는다", async ({ app, page }) => {
    await openHands(app);
    const rects = await page.evaluate(() =>
      [".view-switch", ".hands-viewport", ".hands-controls", ".note-pad, #mode-panel"].map((selector) => {
        const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
        return { selector, top, bottom };
      })
    );
    for (let i = 1; i < rects.length; i += 1) expect(rects[i].top, rects[i].selector).toBeGreaterThanOrEqual(rects[i - 1].bottom);
  });
});

test.describe("3D 양손: 넓은 화면", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop에서만 확인");
  });

  test("지판 옆에 나란히 놓이고, 무대와 재생 버튼이 한 화면에 들어온다", async ({ app, page }) => {
    await openHands(app);
    await expect(page.locator(".fingerboard")).toBeVisible();
    await app.openTab("연습곡");
    const [board, view, play] = [await page.locator(".fingerboard").boundingBox(), await page.locator(".hands-viewport").boundingBox(), await page.getByRole("button", { name: "재생", exact: true }).boundingBox()];
    expect(view!.x).toBeGreaterThanOrEqual(board!.x + board!.width);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(play!.y).toBeGreaterThan(view!.y + view!.height);
    expect(play!.y + play!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  });

  test("무대를 끌어 돌린 뒤 같은 시점 버튼을 다시 누르면 처음 각도로 돌아온다", async ({ app, page }) => {
    await openHands(app);
    const start = await picture(page);
    const box = (await page.locator(".hands-viewport").boundingBox())!;
    const [x, y] = [box.x + box.width * 0.35, box.y + box.height * 0.6];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 110, y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    expect(difference(start, await picture(page)), "끌었을 때 달라진 정도").toBeGreaterThan(3);
    await page.locator(".hands-views button", { hasText: "양손" }).click();
    // 느린 기기에서는 시점이 돌아오는 데 더 걸리므로 다 돌아올 때까지 본다.
    // 느린 기기로 보고 화질을 낮췄을 수 있어서 완전히 같지는 않다
    await expect.poll(async () => difference(start, await picture(page)), { message: "되돌린 뒤의 차이", timeout: 10_000 }).toBeLessThan(1.5);
  });
});

test.describe("3D 양손: 연주", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
  });

  test("작은 지판을 누르면 그 음이 나고, 왼손이 그 자리를 짚고, 활이 움직인다", async ({ app, page }) => {
    const errors = collectErrors(page);
    await openHands(app);
    await warmSound(app);
    await expect(caption(page)).toContainText("내림활");
    expect(await pressed(page)).toBe("0");
    const before = await picture(page);
    const t0 = await app.now();
    await app.tapCentre("A현 2번 손가락");
    await expect(caption(page)).toContainText("도#");
    await expect(caption(page)).toContainText("A현 2번");
    await expect(caption(page)).toContainText("올림활"); // 악보 없이 누르면 활이 번갈아 간다
    await expect.poll(() => pressed(page)).toBe("2");
    expect((await played(app, t0)).map((note) => note.freq)).toEqual([554]);
    expect(difference(before, await picture(page)), "그림이 달라진 정도").toBeGreaterThan(1);

    await app.tapCentre("A현 3번 손가락");
    await expect(caption(page)).toContainText("내림활");
    await expect.poll(() => pressed(page)).toBe("3");
    expect(errors).toEqual([]);
  });

  test("연습곡: 악보대로 활이 번갈아 가고, 다른 탭으로 옮기면 멈춘다", async ({ app, page }) => {
    await openHands(app);
    await app.openTab("연습곡");
    const marks = await page.locator(".song-strip > span").evaluateAll((all) => all.map((el) => el.querySelector(".bow-mark")?.getAttribute("data-dir")));
    expect(marks).toHaveLength(14);
    expect(marks).toEqual(marks.map((_, i) => (i % 2 === 0 ? "down" : "up")));

    const t0 = await app.now();
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await expect(caption(page)).toContainText("내림활");
    await expect(caption(page)).toContainText("올림활");
    await expect(page.locator(".song-strip > span").nth(4)).toHaveClass(/current/, { timeout: 8_000 });
    await expect.poll(() => pressed(page)).toBe("1"); // 다섯째 음 "작"은 E현 1번
    expect((await played(app, t0)).map((note) => note.freq).slice(0, 5)).toEqual([440, 440, 659, 659, 740]);

    await app.openTab("탐색");
    await page.waitForTimeout(300);
    const t1 = await app.now();
    await page.waitForTimeout(1600);
    expect(await app.notesSince(t1)).toHaveLength(0);
  });

  test("계이름 시범: 순서대로 켜서 보여 주고, 풀던 자리는 그대로 둔다", async ({ app, page }) => {
    await openHands(app);
    await app.openTab("계이름");
    await app.clickMarkerDirect("A현 개방현"); // 첫 음을 맞혀 둔다
    await expect(page.locator(".task-banner")).toContainText("시 · B4");
    const t0 = await app.now();
    await page.getByRole("button", { name: "시범 보기" }).click();
    await expect(caption(page)).toContainText("시범 1/5");
    await expect(caption(page)).toContainText("시범 5/5", { timeout: 10_000 });
    await expect(page.getByRole("button", { name: "시범 보기" })).toBeVisible({ timeout: 5_000 });
    expect((await played(app, t0)).map((note) => note.freq)).toEqual([440, 494, 554, 587, 659]);
    await expect(page.locator(".task-banner")).toContainText("시 · B4");
  });

  test("천천히: 연습곡이 절반 빠르기로 나오고, 저장된 빠르기는 그대로다", async ({ app, page }) => {
    await openHands(app);
    await warmSound(app);
    await app.openTab("연습곡");
    const saved = await page.evaluate(() => localStorage.getItem("fiddle-tap-settings-v1"));
    await page.getByRole("button", { name: "천천히" }).click();
    await expect(page.getByRole("button", { name: "천천히" })).toHaveAttribute("aria-pressed", "true");
    const t0 = await app.now();
    await page.getByRole("button", { name: "재생", exact: true }).click();
    await expect.poll(async () => (await played(app, t0)).length, { timeout: 14_000 }).toBeGreaterThanOrEqual(5);
    const notes = await played(app, t0);
    const beat = (notes[4].at - notes[1].at) / 3; // 소리가 나도록 예약된 때로 잰 한 박(초)
    expect(beat).toBeGreaterThan(1.2); // 90 BPM 의 한 박은 0.667초, 절반 빠르기면 1.333초
    expect(beat).toBeLessThan(1.47);
    expect(await page.evaluate(() => localStorage.getItem("fiddle-tap-settings-v1"))).toBe(saved);
  });

  test("퀴즈: 푸는 동안 손은 어느 자리도 짚지 않고, 틀리면 정답 자리를 짚어 보여 준다", async ({ app, page }) => {
    await openHands(app);
    await warmSound(app);
    await app.openTab("퀴즈");
    for (let i = 0; i < 60; i += 1) {
      await page.getByRole("button", { name: "개방+1번", exact: true }).click();
      await page.getByRole("button", { name: "1~3번", exact: true }).click();
      const host = page.locator("[data-quiz-target]").first();
      const [key, kind] = [await host.getAttribute("data-quiz-target"), await host.getAttribute("data-quiz-kind")];
      if (kind !== "listenAndFind" || key!.endsWith(":0")) continue;

      await expect(caption(page)).toContainText("손은 쉬어요");
      await expect.poll(() => pressed(page)).toBe("0");
      await page.waitForTimeout(700);
      const resting = await picture(page);
      const t0 = await app.now();
      await page.getByRole("button", { name: "소리 듣기" }).click();
      await page.waitForTimeout(900);
      expect(await played(app, t0), "문제의 소리").toHaveLength(1);
      expect(await pressed(page)).toBe("0");
      expect(difference(resting, await picture(page)), "소리를 듣는 동안 손이 움직인 정도").toBeLessThan(0.6);

      const wrong = key!.startsWith("G:") ? "E현 개방현" : "G현 개방현";
      await app.clickMarkerDirect(wrong);
      await expect(caption(page)).toContainText("정답 자리");
      await expect.poll(() => pressed(page)).toBe(key!.replace(/^.:[LH]?/, ""));
      return;
    }
    throw new Error("소리 문제를 찾지 못함");
  });

  test("왼손잡이 보기: 악기가 좌우로 뒤집히고 손 이름도 바뀐다", async ({ app, page }) => {
    await page.addInitScript(() => localStorage.setItem("fiddle-tap-settings-v1", JSON.stringify({ leftHanded: true })));
    await openHands(app);
    const inset = page.getByRole("button", { name: "오른손 크게 보기" });
    const [box, frame] = [(await inset.boundingBox())!, (await page.locator(".hands-viewport").boundingBox())!];
    expect(box.x + box.width / 2).toBeLessThan(frame.x + frame.width / 2);
    await inset.click();
    await expect(stage(page)).toHaveAttribute("data-view", "left");
    await expect(page.locator(".hands-views button[aria-pressed=true]")).toHaveText("오른손");
    const { skin } = await picture(page);
    expect(skin).toBeGreaterThan(10);
  });

  test("움직임 줄이기를 켠 기기에서는 활을 긋지 않고 자세만 바꾼다", async ({ app, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openHands(app);
    await app.tapCentre("A현 1번 손가락");
    await expect.poll(() => pressed(page)).toBe("1");
    await page.waitForTimeout(250);
    const first = await picture(page);
    await page.waitForTimeout(400);
    expect(difference(first, await picture(page))).toBeLessThan(0.6);
  });
});

test.describe("3D 양손: 쓸 수 없을 때", () => {
  test.use({ serviceWorkers: "block" }); // 서비스 워커가 대신 받으면 아래에서 내려받기를 막을 수 없다
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
  });

  test("3D를 그릴 수 없는 기기에서는 까닭을 알리고 지판으로 돌아온다", async ({ app, page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await app.open();
    await toggle(page).click();
    await expect(page.locator(".view-notice")).toContainText("3D 화면을 그릴 수 없어서", { timeout: 20_000 });
    await expect(stage(page)).toHaveCount(0);
    await expect(page.locator(".fingerboard")).toBeVisible();
    const t0 = await app.now();
    await app.tapCentre("A현 1번 손가락");
    await page.waitForTimeout(1200);
    expect((await app.notesSince(t0)).length).toBeGreaterThanOrEqual(1);
  });

  for (const [what, pattern] of [["3D 엔진을", /\/assets\/HandsStage-.*\.js/], ["손 자료를", /\/assets\/hands3d-.*\.bin/]] as const) {
    test(`${what} 내려받지 못하면 까닭을 알리고, 다시 누르면 열린다`, async ({ app, page }) => {
      await page.route(pattern, (route) => route.abort());
      await app.open();
      await toggle(page).click();
      await expect(page.locator(".view-notice")).toContainText("불러오지 못했어요", { timeout: 20_000 });
      await expect(page.locator(".fingerboard")).toBeVisible();

      await page.unroute(pattern);
      await toggle(page).click();
      await expect(stage(page)).toHaveAttribute("data-state", "ready", { timeout: 20_000 });
      await expect(page.locator(".view-notice")).toHaveCount(0);
      expect((await picture(page)).skin).toBeGreaterThan(3);
    });
  }
});
