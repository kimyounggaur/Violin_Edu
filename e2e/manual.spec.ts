import { readdirSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/app";
import { FakeHost, makeVariant } from "./support/static-server";

// 온라인 매뉴얼: 상단 헤더 버튼, 열고 닫기, 14개 장과 삽화 89장, 주소 이동, 오프라인.
// ※ support/app.ts 의 app.errors 는 시험이 읽을 수 없는 상태라(아래 collectErrors 참고) 이 파일은 오류를 직접 모은다.

const CHAPTER_IDS = ["start", "board", "fingers", "map", "notes", "explore", "solfege", "quiz", "song", "hands", "options", "sound", "basics", "help"];
const TOTAL_FIGURES = 89;
const WIDE = 860; // 이 너비부터 차례가 왼쪽에 늘 보인다

const trigger = (page: Page) => page.getByRole("button", { name: "온라인 매뉴얼 열기" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "온라인 매뉴얼" });
const toc = (page: Page) => page.getByRole("navigation", { name: "매뉴얼 차례" });
const hashOf = (page: Page) => new URL(page.url()).hash;

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

/** 첫 사용 안내를 이미 본 것으로 두고(주소로 바로 열 때 안내 창이 겹치지 않게) 앱을 연다. */
async function openApp(page: Page, path = "/", settings?: Record<string, unknown>) {
  await page.addInitScript(
    ({ seen, stored }) => {
      window.localStorage.setItem("fiddle-tap-onboarding-v1", seen);
      if (stored) window.localStorage.setItem("fiddle-tap-settings-v1", JSON.stringify(stored));
    },
    { seen: "seen", stored: settings ?? null }
  );
  await page.goto(path);
  // getByLabel("선택한 음")은 1장의 그림 설명에도 들어 있어서 겹친다 → 앱의 카드만 정확히 가리킨다
  await expect(page.locator("section.selected-note")).toBeVisible();
}

const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= WIDE;

/** 좁은 화면에서는 차례 서랍을 연다(넓은 화면에서는 이미 보인다). */
async function showToc(page: Page) {
  if (!isWide(page)) await page.getByRole("button", { name: "차례 열기" }).click();
  await expect(toc(page)).toBeVisible();
}

/** 지금 보이는 장의 삽화가 제대로 놓였는지 브라우저에서 직접 잰다. */
async function inspectChapter(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const scroller = document.querySelector<HTMLElement>(".manual-scroll")!;
    if (scroller.scrollWidth > scroller.clientWidth + 1) out.push(`가로로 넘침 ${scroller.scrollWidth} > ${scroller.clientWidth}`);
    const eyebrow = document.querySelector(".manual-eyebrow")?.textContent ?? "";
    const expected = Number(eyebrow.match(/그림 (\d+)개/)?.[1] ?? "-1");
    const figures = [...document.querySelectorAll<HTMLElement>("figure.mf-fig")];
    if (figures.length !== expected) out.push(`그림 수 ${figures.length} ≠ 안내 ${expected}`);
    for (const figure of figures) {
      const id = figure.dataset.figure;
      const art = figure.querySelector<HTMLElement>('[role="img"]')!;
      const box = art.getBoundingClientRect();
      const article = document.querySelector(".manual-article")!.getBoundingClientRect();
      if (box.width < 200 || box.height < 50) out.push(`${id}: 너무 작음 ${Math.round(box.width)}×${Math.round(box.height)}`);
      if (box.right > article.right + 1 || box.left < article.left - 1) out.push(`${id}: 본문 폭을 벗어남`);
      const svg = art.querySelector<SVGSVGElement>("svg.mf-svg");
      if (svg) {
        const frame = svg.getBoundingClientRect();
        for (const text of svg.querySelectorAll<SVGTextElement>("text")) {
          const r = text.getBoundingClientRect();
          if (r.width === 0) continue;
          if (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1.5 || r.bottom > frame.bottom + 1.5) {
            out.push(`${id}: "${(text.textContent ?? "").trim().slice(0, 18)}" 그림 밖으로 나감`);
          }
        }
      }
      if (art.querySelector(".mf-ui") && !art.querySelector(".mf-ui-inner")) out.push(`${id}: 앱 화면 복제 안쪽 상자 없음`);
      // 번호 배지는 앱 화면 복제 안에 놓여서, 앱 CSS가 크기·색·여백을 바꿔 버리기 쉽다
      for (const pin of art.querySelectorAll<HTMLElement>(".mf-pin")) {
        const style = getComputedStyle(pin);
        if (style.fontSize !== "12.5px" || style.marginLeft !== "0px" || style.color !== "rgb(16, 21, 28)") {
          out.push(`${id}: 번호 배지 ${pin.textContent}가 앱 스타일을 따라감(${style.fontSize}, 왼쪽 여백 ${style.marginLeft}, ${style.color})`);
        }
      }
    }
    return { out, count: figures.length };
  });
}

test.describe("매뉴얼 버튼(상단 헤더)", () => {
  test("머리줄 맨 앞에 있고 44px 이상이며, 다른 것과 겹치지 않고 화면을 넘치지 않는다", async ({ app, page }) => {
    const errors = collectErrors(page);
    await app.open();
    const button = trigger(page);
    await expect(button).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: "온라인 매뉴얼 열기" })).toHaveCount(1);
    const width = page.viewportSize()!.width;
    if (width > 520) await expect(button.locator(".manual-button-label")).toBeVisible();
    else await expect(button.locator(".manual-button-label")).toBeHidden();

    for (const mode of ["탐색", "계이름", "퀴즈", "연습곡"] as const) {
      await app.openTab(mode);
      const m = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".topbar")!;
        const rects = [bar.querySelector(".brand")!, ...bar.querySelectorAll(".top-actions > *")].map((el) => el.getBoundingClientRect());
        const overlaps: string[] = [];
        rects.forEach((a, i) =>
          rects.slice(i + 1).forEach((b, j) => {
            if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) overlaps.push(`${i}-${i + 1 + j}`);
          })
        );
        const strong = bar.querySelector<HTMLElement>(".brand strong")!;
        const small = bar.querySelector<HTMLElement>(".brand small")!;
        const buttons = [...bar.querySelectorAll<HTMLElement>(".top-actions > *")].map((el) => ({ label: el.getAttribute("aria-label"), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }));
        return {
          overlaps,
          barOverflow: bar.scrollWidth - bar.clientWidth,
          docOverflow: document.documentElement.scrollWidth - innerWidth,
          strongCut: strong.scrollWidth - strong.clientWidth,
          smallCut: small.scrollWidth - small.clientWidth,
          buttons,
          first: (bar.querySelector(".top-actions > *") as HTMLElement).getAttribute("aria-label")
        };
      });
      expect(m.overlaps, `${mode}: 겹침`).toEqual([]);
      expect(m.barOverflow, `${mode}: 머리줄 넘침`).toBeLessThanOrEqual(0);
      expect(m.docOverflow, `${mode}: 화면 가로 넘침`).toBeLessThanOrEqual(0);
      expect(m.strongCut, `${mode}: 앱 이름이 잘림`).toBeLessThanOrEqual(1);
      expect(m.smallCut, `${mode}: 부제가 잘림`).toBeLessThanOrEqual(1);
      expect(m.first).toBe("온라인 매뉴얼 열기");
      for (const b of m.buttons) {
        expect(b.w, `${b.label} 너비`).toBeGreaterThanOrEqual(43.5);
        expect(b.h, `${b.label} 높이`).toBeGreaterThanOrEqual(43.5);
      }
    }
    expect(errors).toEqual([]);
  });

  test("320px 화면에서도 머리줄이 겹치거나 잘리지 않는다", async ({ app, page }, testInfo) => {
    test.skip(testInfo.project.name !== "phone-360", "phone-360에서만 확인");
    await page.setViewportSize({ width: 320, height: 640 });
    await app.open();
    for (const mode of ["탐색", "계이름", "퀴즈", "연습곡"] as const) {
      await app.openTab(mode);
      const m = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".topbar")!;
        const small = bar.querySelector<HTMLElement>(".brand small")!;
        const strong = bar.querySelector<HTMLElement>(".brand strong")!;
        const brand = bar.querySelector(".brand")!.getBoundingClientRect();
        const firstAction = (bar.querySelector(".top-actions > *") as HTMLElement).getBoundingClientRect();
        return { cut: Math.max(small.scrollWidth - small.clientWidth, strong.scrollWidth - strong.clientWidth), gap: firstAction.left - brand.right, doc: document.documentElement.scrollWidth - innerWidth };
      });
      expect(m.cut, `${mode}: 글자 잘림`).toBeLessThanOrEqual(1);
      expect(m.gap, `${mode}: 브랜드와 버튼 사이`).toBeGreaterThanOrEqual(0);
      expect(m.doc).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("열기·닫기", () => {
  test("버튼으로 열고 Esc로 닫는다: 포커스·주소·뒤쪽 앱 비활성", async ({ app, page }) => {
    const errors = collectErrors(page);
    await app.open();
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "시작하기" })).toBeFocused();
    expect(hashOf(page)).toBe("#manual/start");
    await expect(page.locator("#root")).toHaveAttribute("inert", "");
    await expect(page.getByRole("banner")).toHaveCount(0); // 뒤쪽 앱의 머리줄은 보조기기에서 가려진다
    await expect(page.locator("html")).toHaveClass(/manual-open/);

    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
    await expect.poll(() => hashOf(page)).toBe("");
    await expect(page.locator("#root")).not.toHaveAttribute("inert");
    await expect(page.locator("html")).not.toHaveClass(/manual-open/);
    expect(errors).toEqual([]);
  });

  test("닫기 버튼으로도 닫히고, 다시 열면 읽던 장으로 열린다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    await showToc(page);
    await toc(page).getByRole("link", { name: /3장 손가락 번호와 색/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "손가락 번호와 색" })).toBeFocused();
    expect(hashOf(page)).toBe("#manual/fingers");
    await page.getByRole("button", { name: "매뉴얼 닫기" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await trigger(page).click();
    await expect(page.getByRole("heading", { level: 1, name: "손가락 번호와 색" })).toBeVisible();
    expect(hashOf(page)).toBe("#manual/fingers");
  });

  test("뒤로 가기로 닫히고 앞으로 가기로 다시 열린다(휴대폰 뒤로 가기)", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await page.goBack();
    await expect(dialog(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
    expect(hashOf(page)).toBe("");
    await page.goForward();
    await expect(dialog(page)).toBeVisible();
    expect(hashOf(page)).toBe("#manual/start");
  });

  test("열려 있는 동안 Tab 키는 창 밖으로 나가지 않는다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    const outside = async () => page.evaluate(() => !document.querySelector(".manual-root")!.contains(document.activeElement));
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      expect(await outside(), `Tab ${i + 1}번째`).toBe(false);
    }
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await outside(), `Shift+Tab ${i + 1}번째`).toBe(false);
    }
  });

  test("매뉴얼 안의 눌러야 하는 것들은 44px 이상이다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    await showToc(page);
    const tooSmall = await page.evaluate(() => {
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      return [...document.querySelectorAll<HTMLElement>(".manual-bar-button, .manual-toc a, .manual-toc [role='tab']")]
        .filter(visible)
        .map((el) => ({ name: el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 16), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }))
        .filter((item) => item.w < 43.5 || item.h < 43.5);
    });
    expect(tooSmall).toEqual([]);
  });
});

test.describe("차례와 그림 찾아보기", () => {
  test("차례에서 장을 고르면 그 장으로 가고 제목에 포커스가 간다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    await showToc(page);
    await expect(toc(page).getByRole("link", { name: /1장 시작하기/ })).toHaveAttribute("aria-current", "page");
    await toc(page).getByRole("link", { name: /5장 계이름·음이름·오선보/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "계이름·음이름·오선보" })).toBeFocused();
    expect(hashOf(page)).toBe("#manual/notes");
    if (!isWide(page)) await expect(toc(page)).toHaveCount(0);
    else await expect(toc(page).getByRole("link", { name: /5장 계이름·음이름·오선보/ })).toHaveAttribute("aria-current", "page");
  });

  test("좁은 화면은 서랍, 넓은 화면은 옆 차례로 보인다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    if (isWide(page)) {
      await expect(toc(page)).toBeVisible();
      await expect(page.getByRole("button", { name: "차례 열기" })).toHaveCount(0);
    } else {
      await expect(toc(page)).toHaveCount(0);
      await page.getByRole("button", { name: "차례 열기" }).click();
      await expect(toc(page)).toBeVisible();
      await page.keyboard.press("Escape"); // 서랍만 닫힌다
      await expect(toc(page)).toHaveCount(0);
      await expect(dialog(page)).toBeVisible();
      await expect(page.getByRole("button", { name: "차례 열기" })).toBeFocused();
    }
  });

  test("그림 찾아보기에는 89장이 번호와 함께 있고, 고르면 그 그림으로 간다", async ({ app, page }) => {
    await app.open();
    await trigger(page).click();
    if (isWide(page)) await page.getByRole("tab", { name: /그림 찾아보기/ }).click();
    else await page.getByRole("button", { name: /그림 찾아보기, 그림 89개/ }).click();
    await expect(toc(page).getByRole("tab", { name: /그림 찾아보기/ })).toHaveAttribute("aria-selected", "true");
    await expect(toc(page).getByRole("link")).toHaveCount(TOTAL_FIGURES);
    await expect(toc(page).getByRole("link").first()).toContainText("그림 1-1");

    await toc(page).locator('a[href="#manual/fingers/finger-colors"]').click();
    expect(hashOf(page)).toBe("#manual/fingers/finger-colors");
    const figure = page.locator("#fig-finger-colors");
    await expect(figure).toBeFocused();
    await expect(figure).toBeInViewport();
    await expect(figure).toHaveClass(/is-flash/);
  });
});

test.describe("14개 장과 삽화 89장", () => {
  test("다음 장 버튼으로 끝까지 읽어 가며 모든 그림이 제대로 놓인다", async ({ app, page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await app.open();
    await trigger(page).click();
    let total = 0;
    for (let index = 0; index < CHAPTER_IDS.length; index += 1) {
      await expect(page.locator(".manual-root")).toHaveAttribute("data-chapter", CHAPTER_IDS[index]);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      const { out, count } = await inspectChapter(page);
      expect(out, `${index + 1}장(${CHAPTER_IDS[index]})`).toEqual([]);
      total += count;
      if (index < CHAPTER_IDS.length - 1) {
        await page.getByRole("link", { name: /다음 장/ }).click();
        expect(hashOf(page)).toBe(`#manual/${CHAPTER_IDS[index + 1]}`);
      }
    }
    expect(total).toBe(TOTAL_FIGURES);
    await expect(page.getByRole("link", { name: /다음 장/ })).toHaveCount(0);
    await page.getByRole("button", { name: /앱으로 돌아가기/ }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("다크 모드에서도 모든 장의 그림이 제대로 놓인다", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await openApp(page, "/#manual/start", { darkMode: true });
    await expect(page.locator("html")).toHaveClass(/dark/);
    for (const id of CHAPTER_IDS) {
      await page.evaluate((target) => {
        window.location.hash = `manual/${target}`;
      }, id);
      await expect(page.locator(".manual-root")).toHaveAttribute("data-chapter", id);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      const { out } = await inspectChapter(page);
      expect(out, `${id}(다크)`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
});

test.describe("주소로 바로 열기", () => {
  test("/#manual/<장>은 그 장을 연다", async ({ page }) => {
    const errors = collectErrors(page);
    await openApp(page, "/#manual/quiz");
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "퀴즈 모드" })).toBeFocused();
    await page.getByRole("button", { name: "매뉴얼 닫기" }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(hashOf(page)).toBe("");
    expect(errors).toEqual([]);
  });

  test("/#manual/<장>/<그림>은 그 그림으로 가서 강조한다", async ({ page }) => {
    await openApp(page, "/#manual/fingers/finger-colors");
    const figure = page.locator("#fig-finger-colors");
    await expect(figure).toBeFocused();
    await expect(figure).toBeInViewport();
    await expect(figure).toHaveClass(/is-flash/);
  });

  test("모르는 장이나 그림은 알맞은 곳으로 바로잡는다", async ({ page }) => {
    await openApp(page, "/#manual/nope");
    await expect(page.getByRole("heading", { level: 1, name: "시작하기" })).toBeVisible();
    await expect.poll(() => hashOf(page)).toBe("#manual/start");
    await page.evaluate(() => {
      window.location.hash = "manual/start/finger-colors"; // 다른 장의 그림
    });
    await expect.poll(() => hashOf(page)).toBe("#manual/start");
  });

  test("#manual 만 있으면 1장을 연다", async ({ page }) => {
    await openApp(page, "/#manual");
    await expect(page.getByRole("heading", { level: 1, name: "시작하기" })).toBeVisible();
  });
});

test.describe("앱과 이어지기", () => {
  test("'퀴즈 모드로 가기'는 매뉴얼을 닫고 퀴즈 탭을 연다", async ({ page }) => {
    await openApp(page, "/#manual/quiz");
    await expect(dialog(page)).toBeVisible();
    await page.getByRole("button", { name: /퀴즈 모드로 가기/ }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "퀴즈", exact: true })).toHaveAttribute("aria-selected", "true");
  });

  test("'설정 열어 보기'는 매뉴얼을 닫고 설정 시트를 연다", async ({ page }) => {
    await openApp(page, "/#manual/sound");
    await page.getByRole("button", { name: /설정 열어 보기/ }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(page.getByRole("tab", { name: "설정", selected: true })).toBeVisible();
  });

  test("앱이 연습곡 모드일 때 연습곡 장으로 안내하는 줄이 나온다", async ({ app, page }) => {
    await app.open();
    await app.openTab("연습곡");
    await trigger(page).click();
    const here = page.locator(".manual-here");
    await expect(here).toContainText("연습곡 모드");
    await here.getByRole("link", { name: /9장 연습곡 보기/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "연습곡" })).toBeFocused();
    await expect(page.locator(".manual-here")).toHaveCount(0);
  });
});

test.describe("배포·오프라인", () => {
  let host: FakeHost | undefined;
  let base = "";

  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
    host = new FakeHost();
    base = await host.start();
  });
  test.afterEach(async () => {
    await host?.stop();
    host = undefined;
  });

  async function waitForOfflineReady(page: Page) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10_000 });
    await page.waitForTimeout(1500); // 설치 중 내려받기가 끝날 시간
  }

  test("한 번 열어 둔 뒤에는 인터넷이 없어도 매뉴얼이 열린다", async ({ app, page, context }) => {
    host!.deploy("dist");
    await app.open(base);
    await waitForOfflineReady(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("section.selected-note")).toBeVisible();
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "시작하기" })).toBeVisible();
    await expect(page.locator("figure.mf-fig").first()).toBeVisible();
    const { out } = await inspectChapter(page);
    expect(out).toEqual([]);
    await context.setOffline(false);
  });

  test("파일 이름이 바뀐 새 배포에서도 매뉴얼이 열린다", async ({ app, page }) => {
    const errors = collectErrors(page);
    host!.deploy(makeVariant("dist", "M1"));
    await app.open(base);
    await expect(page.locator(".brand strong")).toHaveText("운지 마스터 M1");
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator("figure.mf-fig").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("매뉴얼 본문은 처음 받는 주 파일이 아니라 따로 받는 파일에 들어 있다", async () => {
    const html = readFileSync("dist/index.html", "utf8");
    const main = html.match(/src="\/assets\/(index-[^"]+\.js)"/)?.[1];
    expect(main, "주 파일").toBeTruthy();
    const mainText = readFileSync(`dist/assets/${main}`, "utf8");
    const chunk = readdirSync("dist/assets").find((name) => /^ManualDialog-.+\.js$/.test(name));
    expect(chunk, "매뉴얼 조각 파일").toBeTruthy();
    const chunkText = readFileSync(`dist/assets/${chunk}`, "utf8");
    expect(mainText).toContain(`import("./${chunk}")`);
    expect(mainText).not.toContain("첫 세 걸음");
    expect(chunkText).toContain("첫 세 걸음");
    expect(chunkText.length).toBeGreaterThan(100_000);
    expect(html).not.toContain(chunk!); // 처음 화면이 매뉴얼 파일을 미리 받지 않는다
  });
});
