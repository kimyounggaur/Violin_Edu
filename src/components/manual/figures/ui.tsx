import type { ReactNode } from "react";

/**
 * 앱 화면을 본뜬 HTML 그림의 바깥틀.
 * 안쪽은 앱의 실제 CSS 클래스를 그대로 쓰되 눌러지지 않고(inert) 화면 읽기 프로그램에도 읽히지 않는다.
 * (설명은 그림 설명과 번호 범례가 맡는다)
 */
export function Ui({ children }: { children: ReactNode }) {
  const inert = { inert: "" } as Record<string, string>;
  return (
    <div className="mf-ui">
      <div className="mf-ui-inner" aria-hidden="true" {...inert}>
        {children}
      </div>
    </div>
  );
}

/** 번호 배지를 붙인 자리 표시 */
export function Pin({ n, at = "tr", children, block = false }: { n: number; at?: "tl" | "tr" | "bl" | "br" | "b" | "l"; children: ReactNode; block?: boolean }) {
  return (
    <div className={`mf-pinwrap${block ? " is-block" : ""}`}>
      {children}
      <span className="mf-pin" data-at={at} aria-hidden="true">
        {n}
      </span>
    </div>
  );
}
