import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ALL_FIGURES } from "./registry";

/** 테마 색을 CSS에서 직접 읽는다(시험은 저장소 루트에서 실행돼요). */
const appCss = readFileSync("src/styles.css", "utf8");
const manualCss = readFileSync("src/components/manual/manual.css", "utf8");

/* ───── CSS에서 색을 읽어 온다(테마 값이 바뀌어도 시험이 따라가도록 숫자를 따로 적지 않는다) ───── */

/** "selector { --a: b; … }" 의 변수들 */
function varsOf(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`CSS 규칙 없음: ${selector}`);
  const out: Record<string, string> = {};
  for (const [, name, value] of match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[name] = value.trim();
  return out;
}

function declOf(css: string, selector: string, prop: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  const value = match?.[1].match(new RegExp(`${prop}\\s*:\\s*([^;]+);`))?.[1].trim();
  if (!value) throw new Error(`CSS 값 없음: ${selector} ${prop}`);
  return value;
}

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function luminance([r, g, b]: Rgb) {
  const lin = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(a: Rgb, b: Rgb) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

type Theme = "light" | "dark";

function themeVars(theme: Theme) {
  const light = { ...varsOf(appCss, ":root"), ...varsOf(manualCss, ".manual") };
  return theme === "light" ? light : { ...light, ...varsOf(appCss, ".dark"), ...varsOf(manualCss, ".dark .manual") };
}

/** "var(--x)" · "#abc" · "color-mix(in srgb, var(--a) 20%, var(--b))" 를 색으로 */
function resolveColor(value: string, vars: Record<string, string>): Rgb {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return resolveColor(vars[ref[1]], vars);
  if (v.startsWith("#")) return hexToRgb(v);
  const mix = v.match(/^color-mix\(in srgb,\s*(.+?)\s+(\d+)%,\s*(.+)\)$/);
  if (mix) {
    const a = resolveColor(mix[1], vars);
    const b = resolveColor(mix[3], vars);
    const t = Number(mix[2]) / 100;
    return [0, 1, 2].map((i) => a[i] * t + b[i] * (1 - t)) as Rgb;
  }
  throw new Error(`색을 읽을 수 없음: ${value}`);
}

function textColor(token: string, vars: Record<string, string>): Rgb {
  if (token.startsWith("#")) return hexToRgb(token);
  return resolveColor(declOf(manualCss, `.mf-${token}`, "fill"), vars);
}

/** 글자 뒤 바탕: soft(그림 바탕) · surface(카드) · accent(옅은 파랑 카드) · #rrggbb(고정색) */
function backgroundColor(token: string, vars: Record<string, string>): Rgb {
  if (token.startsWith("#")) return hexToRgb(token);
  if (token === "soft") return resolveColor("var(--surface-soft)", vars);
  if (token === "surface") return resolveColor("var(--surface)", vars);
  if (token === "accent") return resolveColor(declOf(manualCss, ".mf-fill-accent", "fill"), vars);
  throw new Error(`알 수 없는 바탕 이름: ${token}`);
}

/* ───── 삽화를 한 번씩 그려서 살펴본다 ───── */

interface TextInfo {
  figure: string;
  text: string;
  fg: string;
  bg: string;
  /** 그림 좌표로 바꾼 뒤의 글자 크기 */
  size: number;
  /** 그림 좌표로 바꾼 뒤의 왼쪽·오른쪽 끝(예상 폭 기준) */
  x0: number;
  x1: number;
  /** 넘지 말아야 할 오른쪽 경계(그림 좌표) */
  fit: number | null;
  /** 첫 줄 밑선·마지막 줄 밑선(그림 좌표) */
  y: number;
  yLast: number;
}

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5]
  ];
}

/** transform="translate(a b) scale(k) rotate(deg cx cy)" 를 행렬로 */
function parseTransform(value: string | null): Matrix {
  let m = IDENTITY;
  for (const [, name, args] of (value ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = args.split(/[\s,]+/).filter(Boolean).map(Number);
    if (n.some(Number.isNaN)) throw new Error(`transform을 읽을 수 없음: ${value}`);
    if (name === "translate") m = multiply(m, [1, 0, 0, 1, n[0], n[1] ?? 0]);
    else if (name === "scale") m = multiply(m, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    else if (name === "rotate") {
      const rad = (n[0] * Math.PI) / 180;
      const [cos, sin] = [Math.cos(rad), Math.sin(rad)];
      const [cx, cy] = [n[1] ?? 0, n[2] ?? 0];
      m = multiply(m, [1, 0, 0, 1, cx, cy]);
      m = multiply(m, [cos, sin, -sin, cos, 0, 0]);
      m = multiply(m, [1, 0, 0, 1, -cx, -cy]);
    } else throw new Error(`지원하지 않는 transform: ${name}`);
  }
  return m;
}

function accumulated(el: Element): Matrix {
  const chain: Element[] = [];
  for (let node: Element | null = el; node && node.tagName.toLowerCase() !== "svg"; node = node.parentElement) chain.unshift(node);
  return chain.reduce((m, node) => multiply(m, parseTransform(node.getAttribute("transform"))), IDENTITY);
}

function inspect(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host;
}

const svgFigures = ALL_FIGURES.filter((def) => def.kind === "svg");
const rendered = new Map(ALL_FIGURES.map((def) => [def.id, inspect(renderToStaticMarkup(<>{def.render()}</>))]));

function textsOf(id: string): TextInfo[] {
  return [...rendered.get(id)!.querySelectorAll<SVGTextElement>("text[data-x0]")].map((el) => {
    const m = accumulated(el);
    if (Math.abs(m[1]) > 1e-9 || Math.abs(m[2]) > 1e-9) throw new Error(`${id}: 회전된 글자는 점검할 수 없어요`);
    const scale = m[0];
    const lines = el.querySelectorAll("tspan").length;
    const size = Number(el.getAttribute("data-size"));
    const y = Number(el.getAttribute("y"));
    return {
      figure: id,
      text: (el.textContent ?? "").trim(),
      fg: el.getAttribute("data-fg") ?? "ink",
      bg: el.getAttribute("data-bg") ?? "soft",
      size: size * scale,
      x0: m[0] * Number(el.getAttribute("data-x0")) + m[4],
      x1: m[0] * Number(el.getAttribute("data-x1")) + m[4],
      fit: el.hasAttribute("data-fit") ? m[0] * Number(el.getAttribute("data-fit")) + m[4] : null,
      y: m[3] * y + m[5],
      yLast: m[3] * (y + (lines - 1) * size * 1.3) + m[5]
    };
  });
}

describe("삽화 89장", () => {
  it("모두 오류 없이 그려진다(NaN·undefined가 없다)", () => {
    expect(rendered.size).toBe(89);
    for (const [id, host] of rendered) {
      const html = host.innerHTML;
      expect(html.length, id).toBeGreaterThan(80);
      expect(html, id).not.toMatch(/NaN|undefined|Infinity|\[object/);
    }
  });

  it("SVG 삽화는 가로 320 기준이고 그림 안의 id가 겹치지 않는다", () => {
    const seen = new Map<string, string>();
    for (const def of svgFigures) {
      const svg = rendered.get(def.id)!.querySelector("svg.mf-svg");
      expect(svg, def.id).not.toBeNull();
      expect(svg!.getAttribute("viewBox"), def.id).toMatch(/^0 0 320 \d+$/);
      expect(svg!.getAttribute("aria-hidden"), def.id).toBe("true");
    }
    for (const def of ALL_FIGURES) {
      for (const el of rendered.get(def.id)!.querySelectorAll("[id]")) {
        const id = el.getAttribute("id")!;
        expect(seen.has(id), `${def.id}의 id "${id}"가 ${seen.get(id)}와 겹침`).toBe(false);
        seen.set(id, def.id);
      }
    }
  });

  it("앱 화면을 본뜬 삽화는 숨김(aria-hidden·inert) 안에 있다", () => {
    for (const def of ALL_FIGURES.filter((item) => item.kind === "ui")) {
      const inner = rendered.get(def.id)!.querySelector(".mf-ui-inner");
      expect(inner, def.id).not.toBeNull();
      expect(inner!.getAttribute("aria-hidden"), def.id).toBe("true");
      expect(inner!.hasAttribute("inert"), def.id).toBe(true);
    }
  });

  it("그림 속 글자는 11 이상이고 비어 있지 않다", () => {
    const failures: string[] = [];
    let count = 0;
    for (const def of svgFigures) {
      for (const info of textsOf(def.id)) {
        count += 1;
        if (info.text === "") failures.push(`${def.id}: 빈 글자`);
        if (info.size < 11) failures.push(`${def.id}: "${info.text}" 크기 ${info.size}`);
      }
    }
    expect(count).toBeGreaterThan(400);
    expect(failures).toEqual([]);
  });

  it("글자가 그림 가장자리나 정한 경계를 넘지 않는다(예상 폭 기준)", () => {
    const failures: string[] = [];
    for (const def of svgFigures) {
      const height = Number(rendered.get(def.id)!.querySelector("svg.mf-svg")!.getAttribute("data-vbh"));
      for (const info of textsOf(def.id)) {
        const where = `${def.id}: "${info.text}"`;
        if (info.x0 < 1) failures.push(`${where} 왼쪽 ${info.x0.toFixed(1)}`);
        if (info.x1 > 319) failures.push(`${where} 오른쪽 ${info.x1.toFixed(1)}`);
        if (info.fit !== null && info.x1 > info.fit + 0.5) failures.push(`${where} 경계 fit ${info.fit} < ${info.x1.toFixed(1)}`);
        if (info.yLast + info.size * 0.2 > height) failures.push(`${where} 아래 ${(info.yLast + info.size * 0.2).toFixed(1)} > ${height}`);
        if (info.y - info.size * 0.9 < 0) failures.push(`${where} 위 ${(info.y - info.size * 0.9).toFixed(1)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  for (const theme of ["light", "dark"] as Theme[]) {
    it(`글자와 바탕의 대비가 4.5:1 이상이다(${theme === "light" ? "라이트" : "다크"})`, () => {
      const vars = themeVars(theme);
      const failures: string[] = [];
      let checked = 0;
      for (const def of svgFigures) {
        for (const info of textsOf(def.id)) {
          const ratio = contrast(textColor(info.fg, vars), backgroundColor(info.bg, vars));
          checked += 1;
          if (ratio < 4.5) failures.push(`${def.id}: "${info.text}" ${info.fg} on ${info.bg} = ${ratio.toFixed(2)}`);
        }
      }
      expect(checked).toBeGreaterThan(400);
      expect(failures).toEqual([]);
    });
  }

  it("대비 계산 도구가 맞는 값을 낸다(흰색 대 검정 21:1, 같은 색 1:1)", () => {
    expect(contrast([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 0);
    expect(contrast([120, 120, 120], [120, 120, 120])).toBeCloseTo(1, 5);
    const vars = themeVars("light");
    expect(backgroundColor("accent", vars).every((v) => v > 200)).toBe(true);
    const dark = themeVars("dark");
    expect(backgroundColor("accent", dark).every((v) => v < 90)).toBe(true);
  });
});
