import type { Page } from "@playwright/test";
import { expect, knownDefect, test } from "./support/app";

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-390", "phone-390에서만 확인");
});

const TWIN: Record<string, string> = { "G:4": "D:0", "D:0": "G:4", "D:4": "A:0", "A:0": "D:4", "A:4": "E:0", "E:0": "A:4" };
const STRING_NAME: Record<string, string> = { G: "G현", D: "D현", A: "A현", E: "E현" };

function prefixOfKey(key: string) {
  const [s, label] = key.split(":");
  return `${STRING_NAME[s]} ${label === "0" ? "개방현" : `${label}번 손가락`}`;
}

/** 문제의 정답 자리(예: "A:L2")와 종류를 읽는다. 고친 뒤에는 data-* 속성, 고치기 전에는 화면 글자에서. */
async function readQuestion(page: Page) {
  // 고친 뒤에는 문제 영역(data-quiz-target)이 휴대폰에서 지판 위 고정 띠에 있다. 고치기 전에는 패널 전체.
  const hostCount = await page.locator("[data-quiz-target]").count();
  const panel = hostCount ? page.locator("[data-quiz-target]").first() : page.locator(".mode-panel");
  const text = await panel.innerText();
  const host = page.locator("[data-quiz-target]");
  let key: string | null = (await host.count()) ? await host.first().getAttribute("data-quiz-target") : null;
  let kind: string | null = (await host.count()) ? await host.first().getAttribute("data-quiz-kind") : null;
  if (!key) {
    const m = text.match(/정답 기준: ([GDAE])현 (\S+)번/);
    key = m ? `${m[1]}:${m[2]}` : null;
  }
  if (!kind) {
    kind = /소리를 듣고/.test(text) ? "listenAndFind" : /현에서/.test(text) ? "findBySolfege" : /깜빡이는/.test(text) ? "nameByPos" : "findByName";
  }
  const prompt = (await panel.locator("h2").first().innerText()).trim();
  const number = Number(text.match(/퀴즈 (\d+)\/10/)?.[1] ?? NaN);
  const score = Number(text.match(/정답 (\d+)개/)?.[1] ?? NaN);
  return { key, kind, prompt, text, number, score };
}

/** 난이도를 바꿔 새 문제를 만든다. */
async function nextQuestion(page: Page, difficulty: "개방+1번" | "1~3번" | "4현 전체") {
  const other = difficulty === "1~3번" ? "개방+1번" : "1~3번";
  await page.getByRole("button", { name: other, exact: true }).click();
  await page.getByRole("button", { name: difficulty, exact: true }).click();
  await page.waitForTimeout(40);
}

test.describe("퀴즈", () => {
  test("[A3] 답하기 전에는 정답 자리가 화면에 보이지 않는다", async ({ app, page }) => {
    knownDefect("A3-answer-hidden");
    await app.open();
    await app.openTab("퀴즈");
    for (let i = 0; i < 10; i++) {
      await nextQuestion(page, "1~3번");
      const q = await readQuestion(page);
      const [s, label] = (q.key ?? ":").split(":");
      expect(q.text).not.toContain("정답 기준");
      expect(q.text).not.toContain(`${STRING_NAME[s]} ${label}번`);
    }
  });

  test("[A4] 반음 표시를 끈 상태의 '4현 전체'는 지판에 보이는 자리만 묻는다", async ({ app, page }) => {
    knownDefect("A4-visible-pool");
    await app.open();
    await app.openTab("퀴즈");
    const missing: string[] = [];
    for (let i = 0; i < 40; i++) {
      await nextQuestion(page, "4현 전체");
      const q = await readQuestion(page);
      if (q.key && (await app.marker(prefixOfKey(q.key)).count()) === 0) missing.push(q.key);
    }
    expect(missing, `지판에 없는 정답 자리: ${missing.join(", ")}`).toEqual([]);
  });

  test("[A4] 음높이만 묻는 문제는 같은 음의 다른 자리도 정답이다", async ({ app, page }) => {
    knownDefect("A4-same-pitch");
    await app.open();
    await app.openTab("퀴즈");
    let checked = false;
    for (let i = 0; i < 300 && !checked; i++) {
      await nextQuestion(page, "4현 전체");
      const q = await readQuestion(page);
      if (!q.key || !TWIN[q.key] || (q.kind !== "findByName" && q.kind !== "listenAndFind")) continue;
      if ((await app.marker(prefixOfKey(TWIN[q.key])).count()) === 0) continue;
      await app.clickMarkerDirect(prefixOfKey(TWIN[q.key]));
      await expect(page.locator(".feedback")).toHaveClass(/good/);
      checked = true;
    }
    expect(checked, "같은 음이 두 자리에 있는 문제를 찾지 못함").toBe(true);
  });

  test("[A5] 틀린 직후 정답을 빨리 눌러도 점수가 오르거나 문제를 건너뛰지 않는다", async ({ app, page }) => {
    knownDefect("A5-answer-lock");
    await app.open();
    await app.openTab("퀴즈");
    for (let i = 0; i < 40; i++) {
      await nextQuestion(page, "1~3번");
      const q = await readQuestion(page);
      if (q.kind === "nameByPos" || !q.key) continue;
      const wrong = q.key.startsWith("G:3") ? "E현 3번 손가락" : "G현 3번 손가락";
      await app.clickMarkerDirect(wrong);
      await app.clickMarkerDirect(prefixOfKey(q.key));
      await page.waitForTimeout(2000);
      const after = await readQuestion(page);
      expect(after.score).toBe(q.score);
      expect(after.number).toBe(q.number + 1);
      return;
    }
    throw new Error("지판에서 답하는 문제를 찾지 못함");
  });

  test("[B5] 문제 문장에 어색한 조사('라'을 등)가 없다", async ({ app, page }) => {
    knownDefect("B5-particle");
    await app.open();
    await app.openTab("퀴즈");
    for (let i = 0; i < 30; i++) {
      await nextQuestion(page, "1~3번");
      const q = await readQuestion(page);
      expect(q.prompt).not.toMatch(/'[^']*'(을|를)/);
    }
  });

  test("10문제를 풀면 결과 화면이 나온다", async ({ app, page }) => {
    await app.open();
    await app.openTab("퀴즈");
    for (let i = 0; i < 10; i++) {
      const q = await readQuestion(page);
      if (q.kind === "nameByPos") {
        await page.locator(".choice-grid button").first().click();
      } else {
        await app.clickMarkerDirect("G현 3번 손가락");
      }
      await page.waitForTimeout(1900);
    }
    await expect(page.getByText(/\d+\/10 정답/)).toBeVisible();
  });
});
