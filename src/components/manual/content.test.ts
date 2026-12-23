import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHAPTERS, CHAPTER_BY_ID } from "./chapters";
import { chapterOfFigure, figureIds, numberFigures, type Block } from "./content";
import { linkTargets, parseInline, plainText } from "./format";
import { ALL_FIGURES, FIGURES, FIGURE_GROUPS } from "./figures/registry";

const textOf = (block: Block): string[] => {
  switch (block.t) {
    case "h":
    case "p":
    case "note":
      return [block.text];
    case "ul":
    case "ol":
      return block.items;
    case "cta":
      return [block.label, ...(block.hint ? [block.hint] : [])];
    default:
      return [];
  }
};

describe("매뉴얼 본문 구조", () => {
  it("장은 14개이고 번호·id가 겹치지 않는다", () => {
    expect(CHAPTERS).toHaveLength(14);
    expect(CHAPTERS.map((chapter) => chapter.no)).toEqual(CHAPTERS.map((_, index) => index + 1));
    expect(new Set(CHAPTERS.map((chapter) => chapter.id)).size).toBe(CHAPTERS.length);
    for (const chapter of CHAPTERS) {
      expect(CHAPTER_BY_ID[chapter.id]).toBe(chapter);
      expect(chapter.title.trim()).not.toBe("");
      expect(chapter.summary.trim()).not.toBe("");
      expect(chapter.blocks.length).toBeGreaterThan(3);
    }
  });

  it("삽화는 89개이고, 모두 자기 장에 정확히 한 번씩 놓인다", () => {
    expect(ALL_FIGURES).toHaveLength(89);
    expect(new Set(ALL_FIGURES.map((def) => def.id)).size).toBe(89);
    expect(FIGURE_GROUPS).toHaveLength(CHAPTERS.length);

    const placed = CHAPTERS.flatMap((chapter) => figureIds(chapter));
    expect(placed).toHaveLength(89);
    expect(new Set(placed).size).toBe(89);

    CHAPTERS.forEach((chapter, index) => {
      expect([...figureIds(chapter)].sort(), `${chapter.no}장`).toEqual(FIGURE_GROUPS[index].map((def) => def.id).sort());
    });
  });

  it("본문이 부르는 삽화는 모두 등록돼 있고, 번호가 장-순서로 붙는다", () => {
    const numbers = numberFigures([...CHAPTERS]);
    const owner = chapterOfFigure([...CHAPTERS]);
    for (const chapter of CHAPTERS) {
      figureIds(chapter).forEach((id, index) => {
        expect(FIGURES[id], id).toBeDefined();
        expect(numbers[id]).toBe(`${chapter.no}-${index + 1}`);
        expect(owner[id]).toBe(chapter.id);
      });
    }
    expect(numbers["first-steps"]).toBe("1-1");
  });

  it("삽화마다 제목·설명·대체 글이 있다", () => {
    for (const def of ALL_FIGURES) {
      expect(def.title.trim(), def.id).not.toBe("");
      expect(def.caption.trim(), def.id).not.toBe("");
      expect(def.alt.trim().length, `${def.id} alt`).toBeGreaterThan(20);
      expect(["svg", "ui"]).toContain(def.kind);
    }
  });

  it("본문의 링크는 모두 실제 장이나 삽화를 가리킨다", () => {
    for (const chapter of CHAPTERS) {
      for (const block of chapter.blocks) {
        for (const text of textOf(block)) {
          for (const target of linkTargets(text)) {
            const [kind, id] = target.split(":");
            if (kind === "chapter") expect(CHAPTER_BY_ID[id], `${chapter.id}: ${target}`).toBeDefined();
            else if (kind === "fig") expect(FIGURES[id], `${chapter.id}: ${target}`).toBeDefined();
            else if (kind === "file") expect(readFileSync(`public-safe/${id}`, "utf8").length, `${chapter.id}: ${target}`).toBeGreaterThan(100);
            else throw new Error(`알 수 없는 링크 ${target}`);
          }
        }
      }
    }
  });

  it("'n장' 글자 링크는 그 번호의 장으로 간다", () => {
    for (const chapter of CHAPTERS) {
      for (const block of chapter.blocks) {
        for (const text of textOf(block)) {
          for (const match of text.matchAll(/\[(\d+)장\]\(chapter:([a-z]+)\)/g)) {
            expect(CHAPTER_BY_ID[match[2]].no, `${chapter.id}: ${match[0]}`).toBe(Number(match[1]));
          }
        }
      }
    }
  });

  it("장마다 모드나 시트를 여는 버튼이 올바른 값을 쓴다", () => {
    const modes = new Set(["explore", "solfege", "quiz", "song"]);
    const sheets = new Set(["view", "help", "settings"]);
    for (const chapter of CHAPTERS) {
      for (const block of chapter.blocks) {
        if (block.t !== "cta") continue;
        if (block.action.type === "mode") expect(modes.has(block.action.mode)).toBe(true);
        else expect(sheets.has(block.action.view)).toBe(true);
      }
    }
    const own = (id: string) => CHAPTER_BY_ID[id].blocks.some((block) => block.t === "cta" && block.action.type === "mode" && block.action.mode === CHAPTER_BY_ID[id].mode);
    for (const id of ["explore", "solfege", "quiz", "song"]) expect(own(id), `${id} 장에 자기 모드 버튼`).toBe(true);
  });

  it("글에 빈 칸·남은 표기·'undefined'가 없다", () => {
    for (const chapter of CHAPTERS) {
      for (const block of chapter.blocks) {
        for (const text of textOf(block)) {
          expect(text.trim(), chapter.id).not.toBe("");
          expect(plainText(text)).not.toMatch(/\*\*|\]\(|undefined|NaN/);
          expect(text).not.toMatch(/\s{2,}/);
        }
      }
    }
  });

  it("장마다 '선생님과 함께' 안내가 필요한 곳(3·10·13장)에는 선생님 확인 상자가 있다", () => {
    const teacherNotes = (id: string) => CHAPTER_BY_ID[id].blocks.filter((block) => block.t === "note" && block.kind === "teacher").length;
    expect(teacherNotes("basics")).toBeGreaterThanOrEqual(2);
    expect(teacherNotes("fingers")).toBeGreaterThanOrEqual(1);
    expect(teacherNotes("hands")).toBeGreaterThanOrEqual(2);
  });
});

describe("본문 표기 해석", () => {
  it("굵게와 링크를 중첩해 읽는다", () => {
    expect(parseInline("가 **나** [다](chapter:x) 라")).toEqual([
      { k: "text", v: "가 " },
      { k: "bold", c: [{ k: "text", v: "나" }] },
      { k: "text", v: " " },
      { k: "link", to: "chapter:x", c: [{ k: "text", v: "다" }] },
      { k: "text", v: " 라" }
    ]);
    expect(parseInline("[**굵은 링크**](fig:a)")).toEqual([{ k: "link", to: "fig:a", c: [{ k: "bold", c: [{ k: "text", v: "굵은 링크" }] }] }]);
  });

  it("닫히지 않은 표기는 글자 그대로 둔다", () => {
    expect(plainText("별표 ** 하나")).toBe("별표 ** 하나");
    expect(plainText("대괄호 [열림")).toBe("대괄호 [열림");
    expect(plainText("[글자](닫힘없음")).toBe("[글자](닫힘없음");
  });

  it("링크 대상만 뽑는다", () => {
    expect(linkTargets("[a](chapter:one) 그리고 [b](fig:two)")).toEqual(["chapter:one", "fig:two"]);
    expect(linkTargets("링크 없음")).toEqual([]);
  });
});
