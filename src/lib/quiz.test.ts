import { describe, expect, it } from "vitest";
import { getNote } from "./music/violinData";
import { createQuizQuestion, isCorrectAnswer, quizPool, sameSoundPositions, type QuizQuestion } from "./quiz";
import { QUIZ_LENGTH, quizReducer, startQuiz } from "./quizSession";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const question = (kind: QuizQuestion["kind"], key: string): QuizQuestion => {
  const [s, f] = key.split(":") as [Parameters<typeof getNote>[0], Parameters<typeof getNote>[1]];
  const target = getNote(s, f);
  return { kind, target, prompt: "", answer: kind === "nameByPos" ? "x" : key };
};

describe("quiz", () => {
  it("[A4] only asks positions that are drawn on the board", () => {
    expect(quizPool("all", false).some((note) => note.isChromatic)).toBe(false);
    expect(quizPool("all", true).filter((note) => note.isChromatic)).toHaveLength(12);
    expect(quizPool("easy", true).every((note) => !note.isChromatic && note.finger <= 1)).toBe(true);
    const random = seeded(7);
    for (let i = 0; i < 300; i++) {
      expect(createQuizQuestion("all", { accidental: "sharp", includeChromatic: false, random }).target.isChromatic).toBe(false);
    }
  });

  it("[A4] accepts the same pitch at another position for pitch-only questions", () => {
    expect(isCorrectAnswer(question("findByName", "D:0"), { key: "G:4" })).toBe(true);
    expect(isCorrectAnswer(question("listenAndFind", "E:0"), { key: "A:4" })).toBe(true);
    expect(isCorrectAnswer(question("findBySolfege", "D:0"), { key: "G:4" })).toBe(false); // 줄을 정해 묻는 문제
    expect(isCorrectAnswer(question("findByName", "D:0"), { key: "D:1" })).toBe(false);
    expect(sameSoundPositions(getNote("D", "0"), false).map((n) => n.key)).toEqual(["G:4"]);
  });

  it("[B5] writes prompts without a particle right after the quoted word", () => {
    const random = seeded(3);
    for (let i = 0; i < 200; i++) {
      const q = createQuizQuestion("basic", { accidental: i % 2 ? "flat" : "sharp", includeChromatic: false, random });
      expect(q.prompt).not.toMatch(/'[^']*'(을|를)/);
    }
  });

  it("gives four distinct choices including the answer", () => {
    const random = seeded(11);
    for (let i = 0; i < 200; i++) {
      const q = createQuizQuestion("basic", { accidental: "sharp", includeChromatic: false, random });
      if (q.kind !== "nameByPos") continue;
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.answer);
    }
  });

  it("does not repeat the previous target", () => {
    const random = seeded(5);
    let previous: string | undefined;
    for (let i = 0; i < 100; i++) {
      const q = createQuizQuestion("easy", { accidental: "sharp", includeChromatic: false, random, avoidKey: previous });
      expect(q.target.key).not.toBe(previous);
      previous = q.target.key;
    }
  });
});

describe("quizSession", () => {
  const q1 = question("findByName", "A:1");
  const q2 = question("findBySolfege", "D:2");

  it("[A5] ignores a second answer to the same question", () => {
    let s = startQuiz("basic", q1);
    s = quizReducer(s, { type: "answer", answer: { key: "G:3" } }); // 틀림
    s = quizReducer(s, { type: "answer", answer: { key: "A:1" } }); // 곧바로 정답 → 무시
    expect(s.correct).toBe(0);
    expect(s.last?.correct).toBe(false);
    s = quizReducer(s, { type: "next", question: q2 });
    s = quizReducer(s, { type: "next", question: q1 }); // 타이머가 두 번 와도 한 문제만 넘어감
    expect(s.number).toBe(2);
  });

  it("[A3] hint is counted, and a hinted answer does not score", () => {
    let s = startQuiz("basic", q1);
    s = quizReducer(s, { type: "hint" });
    s = quizReducer(s, { type: "answer", answer: { key: "A:1" } });
    expect(s.hintsUsed).toBe(1);
    expect(s.correct).toBe(0);
    expect(s.last?.correct).toBe(true);
  });

  it(`finishes after ${QUIZ_LENGTH} questions`, () => {
    let s = startQuiz("basic", q1);
    for (let i = 0; i < QUIZ_LENGTH; i++) {
      s = quizReducer(s, { type: "answer", answer: { key: "A:1" } });
      s = quizReducer(s, { type: "next", question: q1 });
    }
    expect(s.phase).toBe("done");
    expect(s.correct).toBe(QUIZ_LENGTH);
  });
});
