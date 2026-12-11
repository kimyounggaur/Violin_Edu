import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CheckCircle2,
  ChevronUp,
  Gauge,
  HelpCircle,
  Music2,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useReducer, useState, type CSSProperties } from "react";
import violinBow from "./assets/help/violin-bow.png";
import violinMute from "./assets/help/violin-mute.png";
import violinParts from "./assets/help/violin-parts.png";
import violinPizzicato from "./assets/help/violin-pizzicato.png";
import violinPosture from "./assets/help/violin-posture.png";
import violinTuningRange from "./assets/help/violin-tuning-range.png";
import { Fingerboard } from "./components/Fingerboard";
import { SelectedNoteCard } from "./components/SelectedNoteCard";
import { playPitch, vibrate } from "./lib/audio";
import {
  formatNoteName,
  formatSolfege,
  getNote,
  getNoteByKey,
  type AppMode,
  type DisplayOptions,
  type SelectedNote
} from "./lib/music/violinData";
import { SOLFEGE_SEQUENCES, SONGS, type SongNote } from "./lib/music/songs";
import { onAppUpdateReady } from "./lib/pwa";
import { createQuizQuestion, isCorrectAnswer, sameSoundPositions, type QuizDifficulty } from "./lib/quiz";
import { QUIZ_LENGTH, quizReducer, startQuiz, type QuizState } from "./lib/quizSession";
import { DEFAULT_OPTIONS, hasSeenOnboarding, loadSettings, markOnboardingSeen, saveSettings } from "./lib/storage";
import { useSongPlayer } from "./lib/useSongPlayer";

type SheetView = "view" | "help" | "settings";
type Feedback = { tone: "good" | "try"; text: string } | null;

const MODES: Array<{ id: AppMode; label: string; icon: typeof Sparkles }> = [
  { id: "explore", label: "탐색", icon: Sparkles },
  { id: "solfege", label: "계이름", icon: Music2 },
  { id: "quiz", label: "퀴즈", icon: CheckCircle2 },
  { id: "song", label: "연습곡", icon: BookOpen }
];

const HELP_IMAGES = [
  {
    src: violinParts,
    title: "바이올린 부위별 명칭",
    body: "지판, 줄, 브리지, 턱받침의 위치를 먼저 익혀요. 오늘 누르는 손가락 위치는 모두 지판 위에서 움직입니다."
  },
  {
    src: violinBow,
    title: "활의 기본 구조",
    body: "활털이 현을 지나가며 소리를 만들어요. 지판에서 음을 찾은 뒤에는 활이 한 현만 지나가게 천천히 켜보세요."
  },
  {
    src: violinTuningRange,
    title: "튜닝과 음역대",
    body: "기본 조율은 G-D-A-E입니다. 이 앱의 모든 소리는 A4=440Hz와 MIDI 계산으로 만들어집니다."
  },
  {
    src: violinPosture,
    title: "현 잡기와 활 자세",
    body: "손가락은 세게 누르기보다 정확한 위치를 찾는 것이 먼저예요. 어깨와 손목에 힘을 빼고 시작해요."
  },
  {
    src: violinPizzicato,
    title: "피치카토",
    body: "활 없이 손가락으로 현을 뜯어도 음정을 확인할 수 있어요. 처음에는 피치카토로 위치를 익혀도 좋습니다."
  },
  {
    src: violinMute,
    title: "약음기",
    body: "소리를 작게 만드는 도구예요. 조용히 연습해야 할 때도 지판 위치와 계이름 학습은 계속할 수 있습니다."
  }
];

function noteFromSongItem(item: SongNote) {
  return getNote(item[0], item[1]);
}

export default function App() {
  const [options, setOptions] = useState<DisplayOptions>(() => {
    if (typeof window === "undefined") return DEFAULT_OPTIONS;
    return loadSettings();
  });
  const [mode, setMode] = useState<AppMode>("explore");
  const [selected, setSelected] = useState<SelectedNote>(() => getNote("A", "0"));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetView, setSheetView] = useState<SheetView>("view");
  const [showOnboarding, setShowOnboarding] = useState(() => (typeof window === "undefined" ? false : !hasSeenOnboarding()));
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [sequenceId, setSequenceId] = useState(0);
  const [quiz, dispatchQuiz] = useReducer(quizReducer, undefined, () =>
    startQuiz("easy", createQuizQuestion("easy", { accidental: options.accidental, includeChromatic: options.includeChromatic }))
  );
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => onAppUpdateReady(() => setUpdateReady(true)), []);

  const activeSequence = SOLFEGE_SEQUENCES[sequenceId];
  const sequenceTarget = mode === "solfege" ? noteFromSongItem(activeSequence.notes[sequenceIndex]) : null;
  const song = SONGS[0];
  const songPlayer = useSongPlayer({
    notes: song.notes,
    beatsOf: (item) => item[3],
    bpm: options.bpm,
    onNote: (item) => {
      const note = noteFromSongItem(item);
      setSelected(note);
      void playNote(note);
    }
  });
  const songTarget = mode === "song" && songPlayer.index >= 0 ? noteFromSongItem(song.notes[songPlayer.index]) : null;
  // 퀴즈에서 지판에 강조할 자리: 깜빡이는 자리 문제, 힌트를 본 문제, 그리고 채점 뒤(정답 위치를 보여 줌)
  const quizTarget =
    mode === "quiz" && quiz.phase !== "done" && (quiz.question.kind === "nameByPos" || quiz.hintShown || quiz.phase === "answered")
      ? quiz.question.target
      : null;
  const targetKey = sequenceTarget?.key ?? songTarget?.key ?? quizTarget?.key;

  useEffect(() => {
    saveSettings(options);
    document.documentElement.classList.toggle("dark", options.darkMode);
  }, [options]);

  function newQuestion(difficulty: QuizDifficulty, avoidKey?: string) {
    return createQuizQuestion(difficulty, { accidental: options.accidental, includeChromatic: options.includeChromatic, avoidKey });
  }

  // 표기(#/♭)나 반음 표시가 바뀌면 퀴즈를 새로 시작한다
  useEffect(() => {
    dispatchQuiz({ type: "restart", question: newQuestion(quiz.difficulty) });
  }, [options.accidental, options.includeChromatic]);

  // 채점 뒤 잠깐 결과를 보여 주고 다음 문제로(타이머는 하나만)
  useEffect(() => {
    if (quiz.phase !== "answered") return;
    const timer = window.setTimeout(
      () => dispatchQuiz({ type: "next", question: newQuestion(quiz.difficulty, quiz.question.target.key) }),
      quiz.last?.correct ? 900 : 1800
    );
    return () => window.clearTimeout(timer);
  }, [quiz.phase, quiz.number]);

  function patchOptions(patch: Partial<DisplayOptions>) {
    setOptions((current) => ({ ...current, ...patch }));
  }

  async function playNote(note: SelectedNote) {
    await playPitch(note.note, options.soundOn);
  }

  function openSheet(view: SheetView) {
    setSheetView(view);
    setSheetOpen(true);
  }

  function finishOnboarding() {
    markOnboardingSeen();
    setShowOnboarding(false);
  }

  function modeTitle() {
    if (mode === "solfege") return "계이름을 따라 눌러요";
    if (mode === "quiz") return "소리와 이름을 맞혀요";
    if (mode === "song") return "작은별을 박자대로 짚어요";
    return "지판을 눌러 바로 들어요";
  }

  function handleSelect(note: SelectedNote) {
    setSelected(note);
    setFeedback(null);
    vibrate(10, options.haptics);
    void playNote(note);

    if (mode === "solfege" && sequenceTarget) {
      if (note.key === sequenceTarget.key) {
        vibrate([10, 40, 10], options.haptics);
        setFeedback({ tone: "good", text: "정확해요! 다음 음으로 이어가 볼까요?" });
        setSequenceIndex((current) => Math.min(current + 1, activeSequence.notes.length - 1));
      } else {
        vibrate(60, options.haptics);
        setFeedback({
          tone: "try",
          text: `좋은 시도예요. 지금은 ${sequenceTarget.stringName} ${sequenceTarget.fingerLabel}번, ${formatSolfege(sequenceTarget, options.accidental)}를 찾아보세요.`
        });
      }
    }

    if (mode === "quiz" && quiz.question.kind !== "nameByPos") {
      answerQuiz({ key: note.key });
    }
  }

  function answerQuiz(answer: { key: string } | { choice: string }) {
    if (quiz.phase !== "asking") return;
    vibrate(isCorrectAnswer(quiz.question, answer) ? [10, 40, 10] : 60, options.haptics);
    dispatchQuiz({ type: "answer", answer });
  }

  function restartQuiz(difficulty: QuizDifficulty = quiz.difficulty) {
    dispatchQuiz({ type: "restart", difficulty, question: newQuestion(difficulty) });
  }

  // 연습곡 탭을 떠나면 재생을 멈춘다(다른 탭에서 노래가 계속 울리지 않게)
  const stopSong = songPlayer.stop;
  useEffect(() => {
    if (mode !== "song") stopSong();
  }, [mode, stopSong]);

  return (
    <div className="app-shell">
      <header className="topbar" role="banner">
        <div className="brand">
          <span aria-hidden="true">🎻</span>
          <div>
            <strong>운지 마스터</strong>
            <small>{modeTitle()}</small>
          </div>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="icon-button"
            onClick={() => patchOptions({ soundOn: !options.soundOn })}
            aria-label={options.soundOn ? "소리 끄기" : "소리 켜기"}
          >
            {options.soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button type="button" className="icon-button" onClick={() => openSheet("settings")} aria-label="설정 열기">
            <Settings size={20} />
          </button>
        </div>
      </header>

      <main className="main-layout">
        <div className="hero-column">
          <SelectedNoteCard note={selected} accidental={options.accidental} onReplay={() => void playNote(selected)} />
          <Fingerboard
            selectedKey={selected.key}
            targetKey={targetKey}
            includeChromatic={options.includeChromatic}
            leftHanded={options.leftHanded}
            showFinger={options.showFinger}
            showNoteName={options.showNoteName}
            showSolfege={options.showSolfege}
            accidental={options.accidental}
            onSelect={handleSelect}
          />
          <button type="button" className="sheet-handle" onClick={() => openSheet("view")} aria-label="보기 옵션 열기">
            <ChevronUp size={16} />
            보기 옵션
          </button>
        </div>

        <aside className="mode-panel" aria-live="polite">
          {mode === "explore" && <ExplorePanel selected={selected} accidental={options.accidental} onOpenHelp={() => openSheet("help")} />}
          {mode === "solfege" && (
            <SolfegePanel
              sequenceId={sequenceId}
              onSequenceChange={(next) => {
                setSequenceId(next);
                setSequenceIndex(0);
                setFeedback(null);
              }}
              sequenceIndex={sequenceIndex}
              target={sequenceTarget}
              feedback={feedback}
              onReset={() => {
                setSequenceIndex(0);
                setFeedback(null);
              }}
              accidental={options.accidental}
            />
          )}
          {mode === "quiz" && (
            <QuizPanel
              quiz={quiz}
              accidental={options.accidental}
              includeChromatic={options.includeChromatic}
              onDifficultyChange={(difficulty) => restartQuiz(difficulty)}
              onChoice={(choice) => answerQuiz({ choice })}
              onHint={() => dispatchQuiz({ type: "hint" })}
              onListen={() => void playNote(quiz.question.target)}
              onReset={() => restartQuiz()}
            />
          )}
          {mode === "song" && (
            <SongPanel
              songIndex={songPlayer.index}
              songPlaying={songPlayer.playing}
              bpm={options.bpm}
              onBpmChange={(bpm) => patchOptions({ bpm })}
              onPlay={songPlayer.play}
              onStop={songPlayer.stop}
              onStep={songPlayer.stepOnce}
              accidental={options.accidental}
            />
          )}
        </aside>
      </main>

      {updateReady && (
        <div className="update-toast" role="status">
          <span>새 버전이 준비됐어요.</span>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            지금 적용
          </button>
          <button type="button" className="secondary-button" onClick={() => setUpdateReady(false)}>
            나중에
          </button>
        </div>
      )}

      <nav className="bottom-tabs" aria-label="학습 모드">
        {MODES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? "is-selected" : ""}
            onClick={() => {
              setMode(id);
              setFeedback(null);
            }}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <OptionSheet
        open={sheetOpen}
        view={sheetView}
        options={options}
        onClose={() => setSheetOpen(false)}
        onViewChange={setSheetView}
        onPatchOptions={patchOptions}
      />

      <AnimatePresence>
        {showOnboarding && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.section
              className="onboarding"
              role="dialog"
              aria-modal="true"
              aria-label="첫 사용 안내"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
            >
              <Sparkles size={28} />
              <h2>지판을 탭하면 소리와 계이름이 바로 나와요</h2>
              <p>먼저 A현의 동그라미를 눌러보세요. 바이올린은 프렛이 없어서 표시 위치는 가이드이고, 실제 연주는 귀로 조금씩 맞춥니다.</p>
              <button type="button" className="primary-button" onClick={finishOnboarding}>
                시작하기
              </button>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ExplorePanel({ selected, accidental, onOpenHelp }: { selected: SelectedNote; accidental: DisplayOptions["accidental"]; onOpenHelp: () => void }) {
  return (
    <section className="panel-section">
      <p className="eyebrow">탐색</p>
      <h1>{selected.stringName} {selected.fingerLabel}번</h1>
      <p>
        {formatSolfege(selected, accidental)} · {formatNoteName(selected, accidental)} · {selected.freq.toFixed(2)}Hz
      </p>
      <div className="tip-box">
        바이올린은 프렛이 없는 악기예요. 표시된 위치는 운지를 돕는 가이드이며, 실제 연주는 귀로 음정을 들으며 미세하게 조정합니다.
      </div>
      <button type="button" className="secondary-button" onClick={onOpenHelp}>
        <HelpCircle size={18} />
        학습 이미지 보기
      </button>
    </section>
  );
}

function SolfegePanel({
  sequenceId,
  onSequenceChange,
  sequenceIndex,
  target,
  feedback,
  onReset,
  accidental
}: {
  sequenceId: number;
  onSequenceChange: (index: number) => void;
  sequenceIndex: number;
  target: SelectedNote | null;
  feedback: Feedback;
  onReset: () => void;
  accidental: DisplayOptions["accidental"];
}) {
  const sequence = SOLFEGE_SEQUENCES[sequenceId];

  return (
    <section className="panel-section">
      <p className="eyebrow">계이름 모드</p>
      <h2>{sequence.title}</h2>
      <div className="segmented" role="group" aria-label="계이름 시퀀스 선택">
        {SOLFEGE_SEQUENCES.map((item, index) => (
          <button key={item.title} type="button" className={sequenceId === index ? "active" : ""} onClick={() => onSequenceChange(index)}>
            {item.title}
          </button>
        ))}
      </div>
      <p>{sequence.helper}</p>
      {target && (
        <div className="target-card">
          <span>지금 누를 음</span>
          <strong>
            {formatSolfege(target, accidental)} · {formatNoteName(target, accidental)}
          </strong>
          <small>{target.stringName} {target.fingerLabel}번</small>
        </div>
      )}
      <div className="note-row">
        {sequence.notes.map((item, index) => {
          const note = noteFromSongItem(item);
          return (
            <span key={`${note.key}-${index}`} className={sequenceIndex === index ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
              {item[2]}
            </span>
          );
        })}
      </div>
      {feedback && <FeedbackLine feedback={feedback} />}
      <button type="button" className="secondary-button" onClick={onReset}>
        <RotateCcw size={18} />
        처음부터
      </button>
    </section>
  );
}

const QUIZ_DIFFICULTIES: Array<[QuizDifficulty, string]> = [
  ["easy", "개방+1번"],
  ["basic", "1~3번"],
  ["all", "4현 전체"]
];

function positionText(note: { stringName: string; fingerLabel: string }) {
  return `${note.stringName} ${note.fingerLabel === "0" ? "개방현" : `${note.fingerLabel}번`}`;
}

function quizFeedback(quiz: QuizState, accidental: DisplayOptions["accidental"], includeChromatic: boolean): Feedback {
  if (quiz.phase !== "answered" || !quiz.last) return null;
  const target = quiz.question.target;
  if (!quiz.last.correct) {
    return { tone: "try", text: `정답: ${positionText(target)} (${formatSolfege(target, accidental)} · ${formatNoteName(target, accidental)}). 지판에 표시했어요.` };
  }
  const answered = quiz.last.answeredKey;
  const others = [target, ...sameSoundPositions(target, includeChromatic)].filter((note) => note.key !== (answered ?? target.key));
  return { tone: "good", text: others.length ? `정확해요! 같은 음은 ${others.map(positionText).join(", ")}에서도 나요.` : "정확해요!" };
}

function QuizPanel({
  quiz,
  accidental,
  includeChromatic,
  onDifficultyChange,
  onChoice,
  onHint,
  onListen,
  onReset
}: {
  quiz: QuizState;
  accidental: DisplayOptions["accidental"];
  includeChromatic: boolean;
  onDifficultyChange: (difficulty: QuizDifficulty) => void;
  onChoice: (choice: string) => void;
  onHint: () => void;
  onListen: () => void;
  onReset: () => void;
}) {
  const { question, phase } = quiz;
  if (phase === "done") {
    return (
      <section className="panel-section">
        <p className="eyebrow">퀴즈 결과</p>
        <h2>
          {quiz.correct}/{QUIZ_LENGTH} 정답
        </h2>
        {quiz.hintsUsed > 0 && <p className="subtle">힌트를 본 문제 {quiz.hintsUsed}개는 점수에서 뺐어요.</p>}
        <p>좋아요! 기본 운지를 몸으로 연결하는 감각이 쌓이고 있어요.</p>
        <button type="button" className="primary-button" onClick={onReset}>
          다시 풀기
        </button>
      </section>
    );
  }

  const feedback = quizFeedback(quiz, accidental, includeChromatic);
  return (
    <section className="panel-section" data-quiz-target={question.target.key} data-quiz-kind={question.kind}>
      <p className="eyebrow">
        퀴즈 {quiz.number}/{QUIZ_LENGTH}
      </p>
      <h2>{question.prompt}</h2>
      <div className="segmented" role="group" aria-label="퀴즈 난이도">
        {QUIZ_DIFFICULTIES.map(([value, label]) => (
          <button key={value} type="button" className={quiz.difficulty === value ? "active" : ""} onClick={() => onDifficultyChange(value)}>
            {label}
          </button>
        ))}
      </div>
      {quiz.difficulty === "all" && !includeChromatic && <p className="subtle">반음 자리(L1·L2·H3)까지 풀려면 보기 옵션에서 ‘반음 포함’을 켜세요.</p>}
      <div className="score-line">
        <Gauge size={18} />
        정답 {quiz.correct}개
      </div>
      {feedback ? (
        <FeedbackLine feedback={feedback} />
      ) : (
        <>
          <div className="button-row">
            {(question.kind === "listenAndFind" || question.kind === "nameByPos") && (
              <button type="button" className="secondary-button" onClick={onListen}>
                <Volume2 size={18} />
                소리 듣기
              </button>
            )}
            <button type="button" className="secondary-button" onClick={onHint} disabled={quiz.hintShown}>
              <HelpCircle size={18} />
              힌트
            </button>
          </div>
          {quiz.hintShown && (
            <p className="subtle">
              힌트: {question.kind === "nameByPos" ? `${positionText(question.target)} 자리예요.` : "지판에 정답 자리를 표시했어요. 맞혀도 점수에는 들어가지 않아요."}
            </p>
          )}
        </>
      )}
      {question.choices && (
        <div className="choice-grid">
          {question.choices.map((choice) => (
            <button key={choice} type="button" onClick={() => onChoice(choice)} disabled={phase !== "asking"}>
              {choice}
            </button>
          ))}
        </div>
      )}
      <p className="subtle">음이름·소리 문제는 같은 음이 나는 다른 자리도 정답이에요. 계이름 문제는 말한 줄에서 찾아요.</p>
    </section>
  );
}

function SongPanel({
  songIndex,
  songPlaying,
  bpm,
  onBpmChange,
  onPlay,
  onStop,
  onStep,
  accidental
}: {
  songIndex: number;
  songPlaying: boolean;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  onPlay: () => void;
  onStop: () => void;
  onStep: () => void;
  accidental: DisplayOptions["accidental"];
}) {
  const song = SONGS[0];

  return (
    <section className="panel-section">
      <p className="eyebrow">연습곡</p>
      <h2>{song.title}</h2>
      <p>{song.key} · 박자에 맞춰 지판 위치가 차례로 강조됩니다.</p>
      <div className="song-strip">
        {song.notes.map((item, index) => {
          const note = noteFromSongItem(item);
          return (
            <span key={`${note.key}-${index}`} className={songIndex === index ? "current" : ""} style={{ "--chip-color": note.color } as CSSProperties}>
              <b>{item[2]}</b>
              <small>{note.stringId}{note.fingerLabel}</small>
            </span>
          );
        })}
      </div>
      <label className="range-control">
        <span>템포 {bpm} BPM</span>
        <input type="range" min="50" max="120" value={bpm} onChange={(event) => onBpmChange(Number(event.target.value))} />
      </label>
      <div className="button-row">
        <button type="button" className="primary-button" onClick={songPlaying ? onStop : onPlay}>
          {songPlaying ? "정지" : "재생"}
        </button>
        <button type="button" className="secondary-button" onClick={onStep}>
          한 음씩
        </button>
      </div>
    </section>
  );
}

function FeedbackLine({ feedback }: { feedback: Exclude<Feedback, null> }) {
  const Icon = feedback.tone === "good" ? CheckCircle2 : XCircle;
  return (
    <motion.div
      className={`feedback ${feedback.tone}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, x: feedback.tone === "try" ? [0, -6, 6, -4, 4, 0] : 0 }}
    >
      <Icon size={18} />
      {feedback.text}
    </motion.div>
  );
}

function OptionSheet({
  open,
  view,
  options,
  onClose,
  onViewChange,
  onPatchOptions
}: {
  open: boolean;
  view: SheetView;
  options: DisplayOptions;
  onClose: () => void;
  onViewChange: (view: SheetView) => void;
  onPatchOptions: (patch: Partial<DisplayOptions>) => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            className="bottom-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="보기 옵션과 설정"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
          >
            <div className="sheet-header">
              <div className="sheet-tabs" role="tablist" aria-label="시트 보기">
                {[
                  ["view", "보기"],
                  ["help", "도움말"],
                  ["settings", "설정"]
                ].map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => onViewChange(id as SheetView)}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" className="icon-button" onClick={onClose} aria-label="닫기">
                <XCircle size={20} />
              </button>
            </div>
            {view === "view" && <ViewOptions options={options} onPatchOptions={onPatchOptions} />}
            {view === "help" && <HelpPanel />}
            {view === "settings" && <SettingsPanel options={options} onPatchOptions={onPatchOptions} />}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function ViewOptions({ options, onPatchOptions }: { options: DisplayOptions; onPatchOptions: (patch: Partial<DisplayOptions>) => void }) {
  return (
    <div className="sheet-body">
      <h2>
        <SlidersHorizontal size={20} />
        보기 옵션
      </h2>
      <ToggleRow label="계이름" description="도레미를 마커에 함께 표시" checked={options.showSolfege} onChange={(showSolfege) => onPatchOptions({ showSolfege })} />
      <ToggleRow label="음이름" description="A4, C#5 같은 음높이 표시" checked={options.showNoteName} onChange={(showNoteName) => onPatchOptions({ showNoteName })} />
      <ToggleRow label="손가락 번호" description="색만으로 구분하지 않도록 번호 유지" checked={options.showFinger} onChange={(showFinger) => onPatchOptions({ showFinger })} />
      <ToggleRow label="반음 포함" description="L1, L2, H3를 흐리게 추가" checked={options.includeChromatic} onChange={(includeChromatic) => onPatchOptions({ includeChromatic })} />
      <ToggleRow label="왼손잡이 보기" description="현 순서를 반대로 확인" checked={options.leftHanded} onChange={(leftHanded) => onPatchOptions({ leftHanded })} />
      <div className="segmented full">
        <button type="button" className={options.accidental === "sharp" ? "active" : ""} onClick={() => onPatchOptions({ accidental: "sharp" })}>
          # 기준
        </button>
        <button type="button" className={options.accidental === "flat" ? "active" : ""} onClick={() => onPatchOptions({ accidental: "flat" })}>
          ♭ 기준
        </button>
      </div>
      <div className="legend-note">2·3번은 반음이라 손가락 사이가 가까워지는 자리예요. 반음 위치는 기본 운지를 익힌 뒤 켜보세요.</div>
    </div>
  );
}

function SettingsPanel({ options, onPatchOptions }: { options: DisplayOptions; onPatchOptions: (patch: Partial<DisplayOptions>) => void }) {
  return (
    <div className="sheet-body">
      <h2>
        <Settings size={20} />
        설정
      </h2>
      <ToggleRow label="소리" description="첫 탭에서 오디오를 켜고 음을 재생" checked={options.soundOn} onChange={(soundOn) => onPatchOptions({ soundOn })} />
      <ToggleRow label="햅틱" description="지원 기기에서만 짧게 진동" checked={options.haptics} onChange={(haptics) => onPatchOptions({ haptics })} />
      <ToggleRow label="다크 모드" description="OLED 친화 색상으로 전환" checked={options.darkMode} onChange={(darkMode) => onPatchOptions({ darkMode })} />
      <label className="range-control">
        <span>메트로놈 {options.bpm} BPM</span>
        <input type="range" min="50" max="120" value={options.bpm} onChange={(event) => onPatchOptions({ bpm: Number(event.target.value) })} />
      </label>
    </div>
  );
}

function HelpPanel() {
  const cards = useMemo(() => HELP_IMAGES, []);

  return (
    <div className="sheet-body">
      <h2>
        <HelpCircle size={20} />
        학습 이미지
      </h2>
      <div className="help-grid">
        {cards.map((item) => (
          <article className="help-card" key={item.src}>
            <img src={item.src} alt={item.title} loading="lazy" />
            <div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
