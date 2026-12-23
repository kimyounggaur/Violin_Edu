import type { MouseEvent, ReactNode } from "react";

/** 본문 글에 쓰는 아주 작은 표기: **굵게**, [글자](chapter:장id), [글자](fig:삽화id), [글자](file:앱과 함께 나가는 파일) */
export type Token = { k: "text"; v: string } | { k: "bold"; c: Token[] } | { k: "link"; to: string; c: Token[] };

export function parseInline(src: string): Token[] {
  const out: Token[] = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) out.push({ k: "text", v: buf });
    buf = "";
  };
  while (i < src.length) {
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ k: "bold", c: parseInline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (src[i] === "[") {
      const close = src.indexOf("]", i + 1);
      if (close > i && src[close + 1] === "(") {
        const paren = src.indexOf(")", close + 2);
        if (paren > close) {
          flush();
          out.push({ k: "link", to: src.slice(close + 2, paren), c: parseInline(src.slice(i + 1, close)) });
          i = paren + 1;
          continue;
        }
      }
    }
    buf += src[i];
    i += 1;
  }
  flush();
  return out;
}

/** 글에서 링크 대상("chapter:fingers" / "fig:hand-numbers")만 모아 낸다(본문 검사용) */
export function linkTargets(src: string): string[] {
  const found: string[] = [];
  const walk = (tokens: Token[]) => {
    for (const token of tokens) {
      if (token.k === "link") found.push(token.to);
      if (token.k !== "text") walk(token.c);
    }
  };
  walk(parseInline(src));
  return found;
}

/** 표기를 지운 순수한 글(검색·검사용) */
export function plainText(src: string): string {
  const walk = (tokens: Token[]): string => tokens.map((token) => (token.k === "text" ? token.v : walk(token.c))).join("");
  return walk(parseInline(src));
}

export interface InlineNav {
  goChapter: (id: string) => void;
  goFigure: (id: string) => void;
  hrefFor: (to: string) => string;
}

function renderTokens(tokens: Token[], nav: InlineNav, prefix: string): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${prefix}${index}`;
    if (token.k === "text") return token.v;
    if (token.k === "bold") return <strong key={key}>{renderTokens(token.c, nav, `${key}.`)}</strong>;
    const [kind, id] = token.to.split(":");
    if (kind === "file") {
      return (
        <a key={key} className="manual-link" href={`/${id}`} target="_blank" rel="noreferrer">
          {renderTokens(token.c, nav, `${key}.`)}
        </a>
      );
    }
    return (
      <a
        key={key}
        className="manual-link"
        href={nav.hrefFor(token.to)}
        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
          event.preventDefault();
          if (kind === "fig") nav.goFigure(id);
          else nav.goChapter(id);
        }}
      >
        {renderTokens(token.c, nav, `${key}.`)}
      </a>
    );
  });
}

export function Inline({ text, nav }: { text: string; nav: InlineNav }) {
  return <>{renderTokens(parseInline(text), nav, "")}</>;
}
