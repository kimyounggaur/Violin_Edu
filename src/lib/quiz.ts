import { formatNoteName, formatSolfege, getAllNotes, getNoteByKey, type AccidentalMode, type SelectedNote } from "./music/violinData";

export type QuizKind = "findByName" | "findBySolfege" | "nameByPos" | "listenAndFind";
export type QuizDifficulty = "easy" | "basic" | "all";

export interface QuizQuestion {
  kind: QuizKind;
  target: SelectedNote;
  prompt: string;
  /** nameByPos 문제의 보기 */
  choices?: string[];
  /** nameByPos는 보기 글자, 나머지는 정답 자리(key) */
  answer: string;
}

export interface QuizSettings {
  accidental: AccidentalMode;
  /** 지판에 반음 자리를 보여 주는지. 보이지 않는 자리는 문제로 내지 않는다(A4). */
  includeChromatic: boolean;
  /** 바로 앞 문제의 정답 자리(같은 자리가 연달아 나오지 않게) */
  avoidKey?: string;
  random?: () => number;
}

const KINDS: QuizKind[] = ["findBySolfege", "findByName", "nameByPos", "listenAndFind"];

/** 난이도와 지판 표시 상태에 맞는 출제 대상 */
export function quizPool(difficulty: QuizDifficulty, includeChromatic: boolean) {
  const allNotes = getAllNotes({ includeChromatic: difficulty === "all" && includeChromatic });
  if (difficulty === "easy") return allNotes.filter((note) => !note.isChromatic && note.finger <= 1);
  if (difficulty === "basic") return allNotes.filter((note) => !note.isChromatic && note.finger <= 3);
  return allNotes;
}

function pick<T>(items: readonly T[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function choiceLabel(note: SelectedNote, accidental: AccidentalMode) {
  return `${formatSolfege(note, accidental)} · ${formatNoteName(note, accidental)}`;
}

export function createQuizQuestion(difficulty: QuizDifficulty, settings: QuizSettings): QuizQuestion {
  const random = settings.random ?? Math.random;
  const pool = quizPool(difficulty, settings.includeChromatic);
  const candidates = pool.length > 1 && settings.avoidKey ? pool.filter((note) => note.key !== settings.avoidKey) : pool;
  const target = pick(candidates, random);
  const kind = pick(KINDS, random);
  const noteName = formatNoteName(target, settings.accidental);
  const solfege = formatSolfege(target, settings.accidental);

  // 문장 끝에 조사를 붙이지 않는 형태로 쓴다("'라'을" 같은 오류 방지)
  if (kind === "findByName") {
    return { kind, target, prompt: `${noteName} 자리를 찾아 눌러 보세요.`, answer: target.key };
  }
  if (kind === "findBySolfege") {
    return { kind, target, prompt: `${target.stringName}에서 계이름 '${solfege}' 자리를 찾아 눌러 보세요.`, answer: target.key };
  }
  if (kind === "listenAndFind") {
    return { kind, target, prompt: "소리를 듣고 같은 음이 나는 자리를 눌러 보세요.", answer: target.key };
  }

  const answer = choiceLabel(target, settings.accidental);
  const others = shuffle(
    [...new Set(pool.map((note) => choiceLabel(note, settings.accidental)))].filter((label) => label !== answer),
    random
  ).slice(0, 3);
  return {
    kind,
    target,
    prompt: "깜빡이는 자리의 계이름과 음이름을 골라 보세요.",
    choices: shuffle([answer, ...others], random),
    answer
  };
}

/** 음높이만 묻는 문제인지(같은 음이 나는 다른 자리도 정답) */
export function asksPitchOnly(kind: QuizKind) {
  return kind === "findByName" || kind === "listenAndFind";
}

export type QuizAnswer = { key: string } | { choice: string };

export function isCorrectAnswer(question: QuizQuestion, answer: QuizAnswer) {
  if ("choice" in answer) return question.kind === "nameByPos" && answer.choice === question.answer;
  if (question.kind === "nameByPos") return false;
  if (asksPitchOnly(question.kind)) return getNoteByKey(answer.key).midi === question.target.midi;
  return answer.key === question.target.key;
}

/** 같은 소리가 나는 다른 자리(예: D4 → G현 4번과 D현 개방현) */
export function sameSoundPositions(note: SelectedNote, includeChromatic: boolean) {
  return getAllNotes({ includeChromatic }).filter((other) => other.midi === note.midi && other.key !== note.key);
}
