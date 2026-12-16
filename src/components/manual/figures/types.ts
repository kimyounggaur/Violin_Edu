import type { ReactNode } from "react";

/** 매뉴얼 삽화 한 장의 정의. 번호("그림 3-2")는 본문에 놓인 순서대로 자동으로 붙는다. */
export interface FigureDef {
  id: string;
  /** 짧은 제목(그림 번호 옆에 굵게) */
  title: string;
  /** 그림 설명 한두 문장 */
  caption: string;
  /** 눈으로 볼 수 없는 사람을 위한 그림 설명 */
  alt: string;
  /** 번호 배지(1·2·3…)가 가리키는 것 */
  legend?: string[];
  /** svg: 가로 320 기준 SVG · ui: 앱 화면을 그대로 본뜬 HTML */
  kind: "svg" | "ui";
  render: () => ReactNode;
}
