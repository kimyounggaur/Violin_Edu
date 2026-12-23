import { expect, test as base, type Page } from "@playwright/test";
import defects from "../known-defects.json" with { type: "json" };

// 소리 확인용 기록 장치: 실제 귀로 듣는 대신, 브라우저 오디오가 어떤 주파수를 예약했는지 기록한다.
// Tone.js는 음을 낼 때 주파수 값을 AudioParam.setValueAtTime 으로 넣으므로 그 값을 모은다.
const AUDIO_HOOK = `
(() => {
  const A = (window.__audio = { params: [], starts: [] });
  const P = window.AudioParam && AudioParam.prototype;
  if (P && P.setValueAtTime) {
    const o = P.setValueAtTime;
    P.setValueAtTime = function (v, t) {
      try { A.params.push({ v, t: Math.round(performance.now()), at: t }); } catch (e) {}
      return o.call(this, v, t);
    };
  }
  const S = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype;
  if (S && S.start) {
    const o = S.start;
    S.start = function (...args) {
      try { A.starts.push({ type: this.constructor.name, state: this.context && this.context.state }); } catch (e) {}
      return o.apply(this, args);
    };
  }
})();
`;

// 바이올린 1포지션에서 나올 수 있는 모든 음(G3~B5)의 주파수
const NOTE_FREQS = Array.from({ length: 81 - 55 + 1 }, (_, i) => 440 * Math.pow(2, (55 + i - 69) / 12));

/** t: 예약한 때(performance.now), at: 소리가 나도록 예약된 오디오 시각(초) */
export type AudioNote = { t: number; freq: number; at: number };

export const test = base.extend<{ app: AppDriver }>({
  app: async ({ page }, use, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(AUDIO_HOOK);
    const driver = new AppDriver(page, testInfo.project.name);
    await use(driver);
    driver.errors = errors;
  }
});

export { expect };

export class AppDriver {
  errors: string[] = [];
  constructor(
    readonly page: Page,
    readonly project: string
  ) {}

  get isTouch() {
    return this.project.startsWith("phone") || this.project === "tablet";
  }

  /** 첫 화면을 열고 첫 사용 안내를 닫는다. */
  async open(path = "/") {
    await this.page.goto(path);
    const start = this.page.getByRole("button", { name: "시작하기" });
    if (await start.isVisible().catch(() => false)) await start.click();
    // 안내 창이 사라지는 동안(애니메이션) 화면을 누르면 그 창이 눌림을 가로챈다 → 완전히 사라질 때까지 기다림
    await expect(this.page.locator(".modal-backdrop")).toHaveCount(0);
    await expect(this.page.getByLabel("선택한 음")).toBeVisible();
  }

  markers() {
    return this.page.locator(".finger-marker");
  }

  marker(prefix: string) {
    return this.page.locator(`.finger-marker[aria-label^="${prefix}"]`);
  }

  /** 지금 선택된 자리. 예: "A현 1" (개방현은 "A현 0") */
  async selectedPosition() {
    const text = await this.page.getByLabel("선택한 음").innerText();
    const m = text.match(/([GDAE]현) · (\S+)번/);
    return m ? `${m[1]} ${m[2]}` : "?";
  }

  /** 사람이 손가락으로 동그라미 가운데를 누르는 것처럼 누른다. */
  async tapCentre(prefix: string) {
    const loc = this.marker(prefix);
    await loc.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await this.page.waitForTimeout(120);
    const box = await loc.boundingBox();
    if (!box) throw new Error(`no marker ${prefix}`);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (this.isTouch) await this.page.touchscreen.tap(x, y);
    else await this.page.mouse.click(x, y);
    await this.page.waitForTimeout(150);
  }

  /** 겹침과 상관없이 그 버튼의 동작만 확인할 때 쓴다(논리 확인용). */
  async clickMarkerDirect(prefix: string) {
    await this.marker(prefix).evaluate((el) => (el as HTMLButtonElement).click());
    await this.page.waitForTimeout(80);
  }

  async now() {
    return this.page.evaluate(() => Math.round(performance.now()));
  }

  /** t0 이후에 예약된 음(주파수)들 */
  async notesSince(t0: number): Promise<AudioNote[]> {
    const params: Array<{ v: number; t: number; at: number }> = await this.page.evaluate(() => (window as any).__audio.params);
    return params
      .filter((p) => p.t >= t0 && NOTE_FREQS.some((f) => Math.abs(f - p.v) < 0.01))
      .map((p) => ({ t: p.t, freq: p.v, at: p.at }));
  }

  async openTab(name: "탐색" | "계이름" | "퀴즈" | "연습곡") {
    await this.page.getByRole("tab", { name, exact: true }).click();
  }

  panel() {
    return this.page.locator(".mode-panel");
  }
}

/** "A현 1" 같은 자리 표기를 마커 이름 앞부분("A현 1번 손가락")으로 바꾼다. */
export function markerPrefix(position: string) {
  const [stringName, label] = position.split(" ");
  return `${stringName} ${label === "0" ? "개방현" : `${label}번 손가락`}`;
}

/** 마커 이름("A현 1번 손가락, 시 B4")을 자리 표기("A현 1")로 바꾼다. */
export function positionOf(ariaLabel: string) {
  const m = ariaLabel.match(/^([GDAE]현) (개방현|(\S+)번 손가락)/);
  if (!m) return "?";
  return `${m[1]} ${m[2] === "개방현" ? "0" : m[3]}`;
}

/**
 * 아직 안 고친 결함이면 "실패해야 정상"으로 표시한다(known-defects.json).
 * 고친 PR에서 목록의 줄을 지우면 보통 테스트로 돌아간다.
 */
export function knownDefect(id: string) {
  const projects = (defects as Record<string, unknown>)[id];
  const name = test.info().project.name;
  const listed = Array.isArray(projects) && (projects.includes("*") || projects.includes(name));
  test.fail(listed, `[${id}] 알려진 결함 — known-defects.json`);
}
