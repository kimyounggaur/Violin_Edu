import { expect, knownDefect, markerPrefix, positionOf, test } from "./support/app";

const SETTINGS_KEY = "fiddle-tap-settings-v1";

async function withSettings(page: import("@playwright/test").Page, patch: Record<string, unknown>) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem("fiddle-tap-onboarding-v1", "seen");
      localStorage.setItem(key as string, JSON.stringify(value));
    },
    [SETTINGS_KEY, patch] as const
  );
}

async function tapEveryMarker(app: import("./support/app").AppDriver) {
  const labels = await app.markers().evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  const wrong: string[] = [];
  for (const label of labels) {
    const want = positionOf(label);
    await app.tapCentre(markerPrefix(want));
    const got = await app.selectedPosition();
    if (got !== want) wrong.push(`${want} → ${got}`);
  }
  return { total: labels.length, wrong };
}

test.describe("지판 터치", () => {
  test("[A1] 동그라미 가운데를 누르면 바로 그 자리 음이 선택된다", async ({ app }) => {
    knownDefect("A1-tap");
    await app.open();
    const result = await tapEveryMarker(app);
    expect(result.total).toBe(20);
    expect(result.wrong, `틀리게 선택된 자리: ${result.wrong.join(", ")}`).toEqual([]);
  });

  test("[A1] 보이는 동그라미끼리 겹치지 않는다", async ({ app }) => {
    knownDefect("A1-overlap");
    await app.open();
    const overlaps = await app.page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>(".finger-marker")].map((el) => {
        const r = el.getBoundingClientRect();
        const d = parseFloat(getComputedStyle(el, "::before").width);
        return { label: el.getAttribute("aria-label")!.split(",")[0], x: r.left + r.width / 2, y: r.top + r.height / 2, d };
      });
      const out: string[] = [];
      for (let i = 0; i < items.length; i++)
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < (a.d + b.d) / 2 + 2) out.push(`${a.label}↔${b.label} ${Math.round(dist)}px`);
        }
      return out;
    });
    expect(overlaps).toEqual([]);
  });

  test("[A1] 줄 이름(G D A E)이 실제 줄 바로 위에 있다", async ({ app }) => {
    knownDefect("A1-labels");
    await app.open();
    const gaps = await app.page.evaluate(() => {
      const names: Record<string, string> = { G: "G현", D: "D현", A: "A현", E: "E현" };
      return [...document.querySelectorAll<HTMLElement>(".string-labels span")].map((span) => {
        const id = span.textContent!.trim();
        const open = document.querySelector<HTMLElement>(`.finger-marker[aria-label^="${names[id]} 개방현"]`)!;
        const a = span.getBoundingClientRect();
        const b = open.getBoundingClientRect();
        return { id, gap: Math.round(Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))) };
      });
    });
    for (const g of gaps) expect(g.gap, `${g.id} 줄 이름과 줄의 가로 차이`).toBeLessThanOrEqual(6);
  });

  test("[B4] 반음 포함을 켜도 32자리 모두 누른 자리가 선택된다", async ({ app, page }) => {
    knownDefect("B4-chromatic-tap");
    await withSettings(page, { includeChromatic: true });
    await app.open();
    const result = await tapEveryMarker(app);
    expect(result.total).toBe(32);
    expect(result.wrong, `틀리게 선택된 자리: ${result.wrong.join(", ")}`).toEqual([]);
  });

  test("[A1] 왼손잡이 보기에서도 줄 순서가 바뀌고 누른 자리가 선택된다", async ({ app, page }) => {
    knownDefect("A1-lefty");
    await withSettings(page, { leftHanded: true });
    await app.open();
    await expect(page.locator(".string-labels")).toHaveText(/E\s*A\s*D\s*G/);
    const result = await tapEveryMarker(app);
    expect(result.wrong).toEqual([]);
  });
});
