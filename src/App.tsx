import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { BookOpen, CheckCircle2, ChevronUp, Music2, Settings, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Fingerboard } from "./components/Fingerboard";
import type { Feedback } from "./components/FeedbackLine";
import { HandsCaption } from "./components/hands3d/HandsCaption";
import { HandsHost } from "./components/hands3d/HandsHost";
import { NotePad } from "./components/hands3d/NotePad";
import { useHands, type BowRequest } from "./components/hands3d/useHands";
import { useScorePlayer } from "./components/hands3d/useScorePlayer";
import { ViewSwitch } from "./components/hands3d/ViewSwitch";
import { ManualButton } from "./components/manual/ManualButton";
import { ManualHost, warmManual } from "./components/manual/ManualHost";
import { useManualRoute } from "./components/manual/useManualRoute";
import type { ManualAction } from "./components/manual/content";
import { OptionSheet, type SheetView } from "./components/OptionSheet";
import { ExplorePanel } from "./components/panels/ExplorePanel";
import { QuizPanel, QuizTask } from "./components/panels/QuizPanel";
import { SolfegePanel, SolfegeTask } from "./components/panels/SolfegePanel";
import { SongPanel, SongTask } from "./components/panels/SongPanel";
import { SelectedNoteCard } from "./components/SelectedNoteCard";
import { playBowed, playPitch, vibrate } from "./lib/audio";
import { BOW } from "./lib/hands3d/bowing";
import { noteFromSongItem, SOLFEGE_SEQUENCES, SONGS } from "./lib/music/songs";
import { formatSolfege, getNote, getNoteByKey, type AppMode, type DisplayOptions, type SelectedNote } from "./lib/music/violinData";
import { onAppUpdateReady } from "./lib/pwa";
import { createQuizQuestion, isCorrectAnswer, type QuizDifficulty } from "./lib/quiz";
import { quizReducer, startQuiz } from "./lib/quizSession";
import { DEFAULT_OPTIONS, hasSeenOnboarding, loadSettings, markOnboardingSeen, saveSettings } from "./lib/storage";
import { useMediaQuery, WIDE_LAYOUT_QUERY } from "./lib/useMediaQuery";

const MODES: Array<{ id: AppMode; label: string; icon: typeof Sparkles }> = [
  { id: "explore", label: "탐색", icon: Sparkles },
  { id: "solfege", label: "계이름", icon: Music2 },
  { id: "quiz", label: "퀴즈", icon: CheckCircle2 },
  { id: "song", label: "연습곡", icon: BookOpen }
];

export default function App() {
  const [options, setOptions] = useState<DisplayOptions>(() => {
    if (typeof window === "undefined") return DEFAULT_OPTIONS;
    return loadSettings();
  });
  const [mode, setMode] = useState<AppMode>("explore");
  const [selected, setSelected] = useState<SelectedNote>(() => getNote("A", "0"));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetView, setSheetView] = useState<SheetView>("view");
  const manual = useManualRoute();
  const [showOnboarding, setShowOnboarding] = useState(() => (typeof window === "undefined" ? false : !hasSeenOnboarding()));
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [sequenceId, setSequenceId] = useState(0);
  const [sequenceDone, setSequenceDone] = useState(false);
  const [quiz, dispatchQuiz] = useReducer(quizReducer, undefined, () =>
    startQuiz("easy", createQuizQuestion("easy", { accidental: options.accidental, includeChromatic: options.includeChromatic }))
  );
  const [updateReady, setUpdateReady] = useState(false);
  const modeTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onboardingStartRef = useRef<HTMLButtonElement>(null);
  const onboardingRef = useRef<HTMLElement>(null);
  // 넓은 화면이면 학습 안내를 오른쪽 패널에, 좁은 화면(휴대폰·세로 태블릿)이면 지판 위 고정 띠에 둔다(C1)
  const isWide = useMediaQuery(WIDE_LAYOUT_QUERY);
  const hands = useHands(options.soundOn);
  /** 퀴즈를 채점한 뒤 3D 손이 짚어 보여 주는 정답 자리 */
  const [revealKey, setRevealKey] = useState<string | null>(null);

  useEffect(() => onAppUpdateReady(() => setUpdateReady(true)), []);

  const activeSequence = SOLFEGE_SEQUENCES[sequenceId];
  const sequenceTarget = mode === "solfege" && !sequenceDone ? noteFromSongItem(activeSequence.notes[sequenceIndex]) : null;
  const song = SONGS[0];
  // 3D 손의 "천천히"는 저장된 빠르기를 바꾸지 않고 그때만 절반으로 켠다
  const playBpm = hands.open && hands.slow ? options.bpm / 2 : options.bpm;
  const playScoreNote = (note: SelectedNote, bow: BowRequest) => {
    setSelected(note);
    void playNote(note, bow);
  };
  const songPlayer = useScorePlayer(song.notes, playBpm, hands, playScoreNote);
  const demoPlayer = useScorePlayer(activeSequence.notes, playBpm, hands, playScoreNote);
  const songTarget = mode === "song" && songPlayer.index >= 0 ? noteFromSongItem(song.notes[songPlayer.index]) : null;
  /** 계이름 순서의 양손 시범이 지금 켜고 있는 음 */
  const demoTarget = mode === "solfege" && demoPlayer.playing && demoPlayer.index >= 0 ? noteFromSongItem(activeSequence.notes[demoPlayer.index]) : null;
  // 퀴즈에서 지판에 강조할 자리: 깜빡이는 자리 문제, 힌트를 본 문제, 그리고 채점 뒤(정답 위치를 보여 줌)
  const quizTarget =
    mode === "quiz" && quiz.phase !== "done" && (quiz.question.kind === "nameByPos" || quiz.hintShown || quiz.phase === "answered")
      ? quiz.question.target
      : null;
  const targetKey = demoTarget?.key ?? sequenceTarget?.key ?? songTarget?.key ?? quizTarget?.key;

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

  /** 음 하나를 낸다. 3D 손이 켜져 있으면 두 손이 활로 켜고(길게 이어지는 소리), 아니면 짧은 확인음을 낸다 */
  async function playNote(note: SelectedNote, bow?: BowRequest) {
    if (hands.open) await hands.bowNote(note, bow);
    else await playPitch(note.note, options.soundOn);
  }

  /** 손은 그대로 두고 소리만 낸다(퀴즈의 소리 듣기: 손이 움직이면 답이 보인다) */
  async function playSoundOnly(note: SelectedNote) {
    if (hands.open) await playBowed(note.note, 0.95, options.soundOn);
    else await playPitch(note.note, options.soundOn);
  }

  const closeSheet = useMemo(() => () => setSheetOpen(false), []);

  function openSheet(view: SheetView) {
    setSheetView(view);
    setSheetOpen(true);
  }

  /** 매뉴얼 장 끝의 "앱에서 해 보기" 버튼: 매뉴얼을 닫고 그 모드나 창으로 간다 */
  function handleManualAction(action: ManualAction) {
    manual.closeManual();
    if (action.type === "mode") {
      setMode(action.mode);
      setFeedback(null);
    } else {
      openSheet(action.view);
    }
  }

  function finishOnboarding() {
    markOnboardingSeen();
    setShowOnboarding(false);
  }

  useEffect(() => {
    if (!showOnboarding) return;
    const app = document.getElementById("root");
    app?.setAttribute("inert", "");
    app?.setAttribute("aria-hidden", "true");
    onboardingStartRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        markOnboardingSeen();
        setShowOnboarding(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      app?.removeAttribute("inert");
      app?.removeAttribute("aria-hidden");
    };
  }, [showOnboarding]);

  const onModeTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = MODES.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    if (next < 0) return;
    event.preventDefault();
    setMode(MODES[next].id);
    setFeedback(null);
    modeTabRefs.current[next]?.focus();
  };

  const onOnboardingKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    const root = onboardingRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")];
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !active || !root.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !active || !root.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  function modeTitle() {
    if (mode === "solfege") return "계이름을 따라 눌러요";
    if (mode === "quiz") return "소리와 이름을 맞혀요";
    if (mode === "song") return "작은별을 박자대로 짚어요";
    return "지판을 눌러 바로 들어요";
  }

  function handleSelect(note: SelectedNote) {
    if (mode === "quiz" && (quiz.phase !== "asking" || quiz.question.kind === "nameByPos")) return;
    demoPlayer.stop();
    setSelected(note);
    setFeedback(null);
    vibrate(10, options.haptics);
    void playNote(note);

    if (mode === "solfege" && sequenceTarget) {
      if (note.key === sequenceTarget.key) {
        vibrate([10, 40, 10], options.haptics);
        const isLast = sequenceIndex >= activeSequence.notes.length - 1;
        if (isLast) {
          setSequenceDone(true);
          setFeedback({ tone: "good", text: `완성! ${activeSequence.notes.length}음을 모두 짚었어요.` });
        } else {
          const next = noteFromSongItem(activeSequence.notes[sequenceIndex + 1]);
          setFeedback({ tone: "good", text: `정확해요! 다음은 ${next.stringName} ${next.fingerLabel}번(${formatSolfege(next, options.accidental)})이에요.` });
          setSequenceIndex(sequenceIndex + 1);
        }
      } else {
        vibrate(60, options.haptics);
        setFeedback({
          tone: "try",
          text: `좋은 시도예요. 지금 누를 자리는 ${sequenceTarget.stringName} ${sequenceTarget.fingerLabel}번(${formatSolfege(sequenceTarget, options.accidental)})이에요.`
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
  const stopDemo = demoPlayer.stop;
  useEffect(() => {
    if (mode !== "song") stopSong();
    if (mode !== "solfege") stopDemo();
  }, [mode, stopSong, stopDemo]);

  // 3D 손: 문제를 푸는 동안에는 어느 자리도 짚지 않고, 채점한 뒤에 정답 자리를 짚어 보여 준다
  const quizAsking = mode === "quiz" && quiz.phase === "asking";
  const quizResting = mode === "quiz" && quiz.phase !== "answered";
  const syncHands = () => {
    if (quizResting) hands.handle.current?.neutral();
    else hands.handle.current?.prepare(selected.key, BOW.start, 420);
  };
  useEffect(() => {
    setRevealKey(null);
    hands.quiet();
    syncHands();
  }, [mode]);
  useEffect(() => {
    if (mode !== "quiz") return;
    if (quiz.phase !== "answered") {
      setRevealKey(null);
      hands.quiet();
      hands.handle.current?.neutral();
      return;
    }
    if (quiz.last?.correct && quiz.last.answeredKey) return; // 맞힌 자리를 이미 켜고 있다
    const target = quiz.question.target.key;
    const timer = window.setTimeout(
      () => {
        setRevealKey(target);
        hands.quiet();
        hands.handle.current?.point(target);
      },
      quiz.last?.answeredKey ? 700 : 0
    );
    return () => window.clearTimeout(timer);
  }, [quiz.phase, quiz.number, quiz.question]);

  const stopPlayback = () => {
    songPlayer.stop();
    demoPlayer.stop();
    hands.quiet();
  };
  const toggleHands = (on: boolean) => {
    // 소리와 재생 방식이 바뀌므로 켜고 끌 때는 재생을 멈춘다
    songPlayer.stop();
    demoPlayer.stop();
    if (on) hands.show();
    else hands.hide();
  };

  const resetSequence = () => {
    stopDemo();
    setSequenceIndex(0);
    setSequenceDone(false);
    setFeedback(null);
  };
  const changeSequence = (next: number) => {
    setSequenceId(next);
    resetSequence();
  };
  const solfegeTask = {
    sequenceId,
    done: sequenceDone,
    target: demoTarget ?? sequenceTarget,
    demo: demoTarget ? `시범 ${demoPlayer.index + 1}/${activeSequence.notes.length}` : null,
    feedback,
    accidental: options.accidental,
    onReset: resetSequence,
    onSequenceChange: changeSequence
  };
  const quizTask = {
    quiz,
    accidental: options.accidental,
    includeChromatic: options.includeChromatic,
    onChoice: (choice: string) => answerQuiz({ choice }),
    onHint: () => dispatchQuiz({ type: "hint" }),
    onListen: () => void playSoundOnly(quiz.question.target),
    onReset: () => restartQuiz()
  };
  const songTask = {
    songIndex: songPlayer.index,
    songPlaying: songPlayer.playing,
    onPlay: songPlayer.play,
    onStop: stopPlayback,
    onStep: songPlayer.stepOnce
  };

  const viewSwitch = <ViewSwitch on={hands.open} wide={isWide} failure={hands.failure} outdated={updateReady} onChange={toggleHands} />;
  const captionNote = quizResting ? null : revealKey ? getNoteByKey(revealKey) : selected;
  const handsStage = hands.open && (
    <HandsHost
      handle={hands.handle}
      attempt={hands.attempt}
      leftHanded={options.leftHanded}
      onReady={syncHands}
      onFail={hands.fail}
      captionOnTop={mode === "song"}
      caption={
        <HandsCaption
          note={captionNote}
          resting={quizAsking ? "문제를 푸는 동안 손은 쉬어요" : "손이 쉬고 있어요"}
          lead={revealKey ? "정답 자리" : demoTarget ? solfegeTask.demo ?? undefined : undefined}
          bow={hands.bow}
          accidental={options.accidental}
        />
      }
      actions={
        <>
          {mode === "solfege" && (
            <button type="button" className="hands-demo" onClick={demoPlayer.playing ? stopPlayback : demoPlayer.play}>
              {demoPlayer.playing ? "멈추기" : "시범 보기"}
            </button>
          )}
          <button type="button" aria-pressed={hands.slow} onClick={() => hands.setSlow(!hands.slow)}>
            천천히
          </button>
        </>
      }
    />
  );
  const handsNote = hands.open && <p className="hands-note-line">손 모양과 움직임은 계산으로 만들었어요. 바른 자세는 선생님과 함께 확인해 주세요.</p>;
  const stageInHero = hands.open && !isWide;
  const stageClass = `has-stage in-${mode}`;
  const hideQuizLabels = mode === "quiz" && quiz.phase === "asking";
  const boardProps = {
    selectedKey: quizResting ? undefined : selected.key,
    targetKey,
    includeChromatic: options.includeChromatic,
    leftHanded: options.leftHanded,
    showFinger: options.showFinger,
    showNoteName: hideQuizLabels ? false : options.showNoteName,
    showSolfege: hideQuizLabels ? false : options.showSolfege,
    accidental: options.accidental,
    hideNoteAria: hideQuizLabels,
    onSelect: handleSelect
  };

  const onboardingModal = (
    <AnimatePresence>
      {showOnboarding && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) finishOnboarding();
          }}
        >
          <motion.section
            ref={onboardingRef}
            className="onboarding"
            role="dialog"
            aria-modal="true"
            aria-label="첫 사용 안내"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            onKeyDown={onOnboardingKeyDown}
          >
            <Sparkles size={28} />
            <h2>지판을 탭하면 소리와 계이름이 바로 나와요</h2>
            <p>먼저 A현의 동그라미를 눌러보세요. 바이올린은 프렛이 없어서 표시 위치는 가이드이고, 실제 연주는 귀로 조금씩 맞춥니다.</p>
            <button ref={onboardingStartRef} type="button" className="primary-button" onClick={finishOnboarding}>
              시작하기
            </button>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <MotionConfig reducedMotion="user">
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
          <ManualButton onOpen={() => manual.openManual()} onWarm={warmManual} />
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
        <div className={`hero-column ${stageInHero ? stageClass : ""}`}>
          {mode === "explore" || isWide ? (
            // 좁은 화면에서 3D 손을 보는 동안은 같은 내용이 무대 위에 적혀 있다
            !stageInHero && mode !== "quiz" && (
              <SelectedNoteCard note={selected} accidental={options.accidental} onReplay={() => void playNote(selected)} />
            )
          ) : (
            <section className="task-banner" aria-label="지금 할 일" aria-live="polite">
              {mode === "solfege" && <SolfegeTask {...solfegeTask} />}
              {mode === "quiz" && <QuizTask {...quizTask} />}
              {mode === "song" && <SongTask {...songTask} />}
            </section>
          )}
          {!isWide && viewSwitch}
          {stageInHero && handsStage}
          {stageInHero ? mode !== "song" && <NotePad {...boardProps} /> : <Fingerboard {...boardProps} />}
          {stageInHero && handsNote}
          <button type="button" className="sheet-handle" onClick={() => openSheet("view")} aria-label="보기 옵션 열기">
            <ChevronUp size={16} />
            보기 옵션
          </button>
        </div>

        <div className={`side-column ${hands.open && isWide ? stageClass : ""}`}>
          {isWide && viewSwitch}
          {isWide && handsStage}
          <aside id="mode-panel" className="mode-panel" role="tabpanel" aria-labelledby={`mode-tab-${mode}`}>
            {mode === "explore" && <ExplorePanel selected={selected} accidental={options.accidental} onOpenHelp={() => openSheet("help")} />}
            {mode === "solfege" && <SolfegePanel {...solfegeTask} sequenceIndex={demoTarget ? demoPlayer.index : sequenceIndex} showTask={isWide} />}
            {mode === "quiz" && <QuizPanel {...quizTask} onDifficultyChange={(difficulty) => restartQuiz(difficulty)} showTask={isWide} />}
            {mode === "song" && (
              <SongPanel {...songTask} bpm={options.bpm} onBpmChange={(bpm) => patchOptions({ bpm })} showTask={isWide} showBowing={hands.open} />
            )}
          </aside>
          {isWide && handsNote}
        </div>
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

      <nav className="bottom-tabs" role="tablist" aria-label="학습 모드">
        {MODES.map(({ id, label, icon: Icon }, index) => (
          <button
            key={id}
            ref={(el) => {
              modeTabRefs.current[index] = el;
            }}
            id={`mode-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={mode === id}
            aria-controls="mode-panel"
            tabIndex={mode === id ? 0 : -1}
            className={mode === id ? "is-selected" : ""}
            onClick={() => {
              setMode(id);
              setFeedback(null);
            }}
            onKeyDown={(event) => onModeTabKeyDown(event, index)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <ManualHost
        open={manual.open}
        chapterId={manual.chapterId}
        figureId={manual.figureId}
        mode={mode}
        onClose={manual.closeManual}
        onNavigate={manual.goTo}
        onAction={handleManualAction}
      />

      <OptionSheet
        open={sheetOpen}
        view={sheetView}
        options={options}
        onClose={closeSheet}
        onViewChange={setSheetView}
        onPatchOptions={patchOptions}
      />

      {typeof document === "undefined" ? onboardingModal : createPortal(onboardingModal, document.body)}
    </div>
    </MotionConfig>
  );
}
