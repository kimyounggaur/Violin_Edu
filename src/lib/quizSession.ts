import { isCorrectAnswer, type QuizAnswer, type QuizDifficulty, type QuizQuestion } from "./quiz";

export const QUIZ_LENGTH = 10;

export interface QuizState {
  difficulty: QuizDifficulty;
  question: QuizQuestion;
  /** 지금 문제 번호(1~10) */
  number: number;
  correct: number;
  hintsUsed: number;
  /** asking: 답을 기다림 · answered: 채점함(다음 문제로 넘어가기 전, 추가 입력은 무시) · done: 10문제 끝 */
  phase: "asking" | "answered" | "done";
  hintShown: boolean;
  last: { correct: boolean; answeredKey?: string } | null;
}

export type QuizAction =
  | { type: "answer"; answer: QuizAnswer }
  | { type: "hint" }
  | { type: "next"; question: QuizQuestion }
  | { type: "restart"; question: QuizQuestion; difficulty?: QuizDifficulty };

export function startQuiz(difficulty: QuizDifficulty, question: QuizQuestion): QuizState {
  return { difficulty, question, number: 1, correct: 0, hintsUsed: 0, phase: "asking", hintShown: false, last: null };
}

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case "answer": {
      // 한 문제에는 한 번만 답한다(A5: 틀린 뒤 빨리 정답을 눌러도 점수·번호가 바뀌지 않음)
      if (state.phase !== "asking") return state;
      const correct = isCorrectAnswer(state.question, action.answer);
      return {
        ...state,
        phase: "answered",
        // 힌트를 본 문제는 맞혀도 점수에 넣지 않는다
        correct: state.correct + (correct && !state.hintShown ? 1 : 0),
        last: { correct, answeredKey: "key" in action.answer ? action.answer.key : undefined }
      };
    }
    case "hint":
      if (state.phase !== "asking" || state.hintShown) return state;
      return { ...state, hintShown: true, hintsUsed: state.hintsUsed + 1 };
    case "next":
      if (state.phase !== "answered") return state;
      if (state.number >= QUIZ_LENGTH) return { ...state, phase: "done" };
      return { ...state, question: action.question, number: state.number + 1, phase: "asking", hintShown: false, last: null };
    case "restart":
      return startQuiz(action.difficulty ?? state.difficulty, action.question);
  }
}
