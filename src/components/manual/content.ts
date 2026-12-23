// 매뉴얼 본문 구조와 쓰기 도우미.
// 본문은 "데이터"로 쓴다(장마다 파일 하나). 삽화는 id로 불러 쓰고, 번호("그림 3-2")는 놓인 순서대로 자동으로 붙는다.

/** 앱의 학습 모드 */
export type ManualMode = "explore" | "solfege" | "quiz" | "song";
/** 보기 옵션 창(시트)의 탭 */
export type ManualSheet = "view" | "help" | "settings";

/** 장 끝의 "앱에서 해 보기" 버튼이 하는 일 */
export type ManualAction = { type: "mode"; mode: ManualMode } | { type: "sheet"; view: ManualSheet };

export type Block =
  | { t: "h"; text: string }
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "fig"; id: string }
  | { t: "note"; kind: "tip" | "warn" | "teacher"; text: string }
  | { t: "cta"; label: string; hint?: string; action: ManualAction };

export interface Chapter {
  /** 주소(#manual/<id>)에 쓰는 이름 */
  id: string;
  /** 장 번호(1부터) */
  no: number;
  title: string;
  /** 차례에 함께 나오는 한 줄 */
  summary: string;
  /** 이 장이 설명하는 학습 모드(앱에서 그 모드를 보고 있을 때 "지금 화면" 안내에 쓴다) */
  mode?: ManualMode;
  blocks: Block[];
}

/* ───────────── 쓰기 도우미 ───────────── */

/** 작은 제목 */
export const h = (text: string): Block => ({ t: "h", text });
/** 문단. **굵게**, [글자](chapter:장id), [글자](fig:삽화id), [글자](file:파일 주소) 를 쓸 수 있다 */
export const p = (text: string): Block => ({ t: "p", text });
export const ul = (...items: string[]): Block => ({ t: "ul", items });
export const ol = (...items: string[]): Block => ({ t: "ol", items });
export const fig = (id: string): Block => ({ t: "fig", id });
export const tip = (text: string): Block => ({ t: "note", kind: "tip", text });
export const warn = (text: string): Block => ({ t: "note", kind: "warn", text });
/** 선생님과 함께 확인해야 하는 내용(자세·활·조율 같은 것) */
export const teacher = (text: string): Block => ({ t: "note", kind: "teacher", text });
export const cta = (label: string, action: ManualAction, hint?: string): Block => ({ t: "cta", label, action, hint });

/* ───────────── 번호 ───────────── */

/** 장 안에서 삽화가 놓인 순서(id 목록) */
export function figureIds(chapter: Chapter): string[] {
  return chapter.blocks.flatMap((block) => (block.t === "fig" ? [block.id] : []));
}

/** 삽화 id → "3-2" 같은 번호(장 번호-장 안의 순서) */
export function numberFigures(chapters: readonly Chapter[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const chapter of chapters) {
    figureIds(chapter).forEach((id, index) => {
      out[id] = `${chapter.no}-${index + 1}`;
    });
  }
  return out;
}

/** 삽화 id → 그 삽화가 놓인 장 id */
export function chapterOfFigure(chapters: readonly Chapter[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const chapter of chapters) for (const id of figureIds(chapter)) out[id] = chapter.id;
  return out;
}
