import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { parseHandsAsset, type HandsAsset } from "../../lib/hands3d/asset";
import { FrameMeter } from "../../lib/hands3d/frameMeter";
import { FINGER_COLORS } from "../../lib/music/violinData";
import { keepHandsOffline } from "../../lib/pwa";
import { useMediaQuery } from "../../lib/useMediaQuery";
import type { HandsFailure, HandsHandle } from "./HandsHost";
import { fetchHandsFile } from "./handsFile";
import { HandsLoading } from "./HandsLoading";
import { HandsScene } from "./scene";
import { fingeringHand, stageViews, type StageView } from "./views";

/** 안내를 위쪽에 얹을 때 손과 악기를 그만큼 내려 그린다(px) */
const CAPTION_ROOM = 46;

/** 자료는 한 번만 푼다(무대를 닫았다가 다시 열 때는 바로 뜬다) */
let parsed: Promise<HandsAsset> | null = null;
function loadAsset() {
  if (!parsed) {
    parsed = fetchHandsFile().then(parseHandsAsset);
    parsed.catch(() => {
      parsed = null;
    });
  }
  return parsed;
}

export interface HandsStageProps {
  handle: MutableRefObject<HandsHandle | null>;
  leftHanded: boolean;
  /** 무대 위에 얹는 지금 음 안내 */
  caption: ReactNode;
  /** 안내를 위쪽에 둔다. 두 박자 활이 아래로 길게 내려오는 연습곡에서 활 잡은 손을 가리지 않게 */
  captionOnTop: boolean;
  /** 시점 단추 옆에 놓는 조작(천천히, 시범 보기) */
  actions: ReactNode;
  /** 무대가 준비되었을 때(지금 음이나 쉬는 자세로 맞춘다) */
  onReady: () => void;
  onFail: (reason: HandsFailure) => void;
}

/** 3D 양손 무대. three.js 와 자료 파일은 이 화면을 처음 열 때만 내려받는다 */
export default function HandsStage({ handle, leftHanded, caption, captionOnTop, actions, onReady, onFail }: HandsStageProps) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const viewportRef = useRef<HTMLDivElement>(null);
  const insetRef = useRef<HTMLButtonElement>(null);
  const badgesRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HandsScene | null>(null);
  const wakeRef = useRef<() => void>(() => undefined);
  const callbacks = useRef({ onReady, onFail });
  callbacks.current = { onReady, onFail };
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<StageView>("both");
  const [quality, setQuality] = useState(0);

  useEffect(() => {
    let scene: HandsScene | null = null;
    let closed = false;
    let request = 0;
    const meter = new FrameMeter();

    const tick = (now: number) => {
      request = 0;
      if (!scene) return;
      // 화질을 낮추면 캔버스가 비워지므로 그리기 전에 한다
      if (meter.tick(now) && scene.lowerQuality()) {
        meter.restart();
        setQuality(scene.quality);
      }
      const more = scene.frame(now);
      placeBadges(scene, now);
      if (more) wake();
      else meter.pause();
    };
    const wake = () => {
      if (!request && scene) request = requestAnimationFrame(tick);
    };
    const placeBadges = (current: HandsScene, now: number) => {
      const host = badgesRef.current;
      if (!host) return;
      const places = current.labels();
      [...host.children].forEach((child, index) => {
        const place = places[index];
        const badge = child as HTMLElement;
        badge.hidden = !place?.visible;
        if (place?.visible) badge.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px)`;
      });
      const { pressed } = current.motion.status(now);
      host.dataset.pressed = pressed.replace(/^.:[LH]?/, "");
    };

    loadAsset().then(
      (asset) => {
        if (closed || !viewportRef.current) return;
        try {
          scene = new HandsScene(asset, { reduced });
        } catch (error) {
          console.warn("3D를 그릴 수 없습니다", error);
          callbacks.current.onFail("webgl");
          return;
        }
        const { motion } = scene;
        scene.canvas.className = "hands-canvas";
        scene.canvas.setAttribute("aria-hidden", "true");
        viewportRef.current.prepend(scene.canvas);
        scene.onInteract = wake;
        sceneRef.current = scene;
        wakeRef.current = wake;
        const act = (run: (now: number) => void) => {
          run(performance.now());
          wake();
        };
        handle.current = {
          play: (note) => {
            act((now) => motion.play(now, note));
            return motion.status(note.at).dir;
          },
          prepare: (key, uc, ms) => act((now) => motion.prepare(now, key, uc, ms)),
          point: (key) => act((now) => motion.point(now, key)),
          rest: () => act((now) => motion.rest(now)),
          neutral: () => act((now) => motion.neutral(now))
        };
        setReady(true);
        keepHandsOffline();
      },
      (error) => {
        if (closed) return;
        console.warn("3D 자료를 불러오지 못했습니다", error);
        callbacks.current.onFail("load");
      }
    );

    return () => {
      closed = true;
      cancelAnimationFrame(request);
      handle.current = null;
      sceneRef.current = null;
      scene?.dispose();
      scene = null;
      setReady(false);
    };
  }, [handle, reduced]);

  /** 무대와 작은 창의 크기를 장면에 알린다 */
  const measure = useCallback(() => {
    const scene = sceneRef.current;
    const box = viewportRef.current?.getBoundingClientRect();
    if (!scene || !box) return;
    scene.resize(box.width, box.height, window.devicePixelRatio || 1);
    const inset = insetRef.current;
    if (inset) {
      scene.setInset({ x: inset.offsetLeft + inset.clientLeft, y: inset.offsetTop + inset.clientTop, width: inset.clientWidth, height: inset.clientHeight });
    } else {
      scene.setInset(null);
    }
    scene.refresh();
    wakeRef.current();
  }, []);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    scene.setMirrored(leftHanded);
    scene.setHeadroom(captionOnTop ? CAPTION_ROOM : 0);
    measure();
  }, [ready, leftHanded, captionOnTop, measure]);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene) return;
    scene.setView(view, true);
    measure();
  }, [ready, view, measure]);

  useEffect(() => {
    if (ready) callbacks.current.onReady();
  }, [ready]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  /** 시점 고르기. 지금 시점을 다시 누르면 손으로 돌려 놓은 각도를 처음으로 되돌린다 */
  const chooseView = (next: StageView) => {
    if (next !== view) return setView(next);
    sceneRef.current?.setView(next, true);
    wakeRef.current();
  };

  return (
    <section
      className="hands-stage"
      aria-label="3D 양손"
      data-state={ready ? "ready" : "loading"}
      data-view={view}
      data-quality={quality}
      data-mirrored={leftHanded}
      data-caption={captionOnTop ? "top" : "bottom"}
    >
      <div className="hands-viewport" ref={viewportRef}>
        {!ready && <HandsLoading />}
        {ready && view === "both" && (
          // 두 손을 함께 보면 짚는 손이 작아지므로, 누르는 손가락을 작은 창에 따로 크게 보여 준다
          <button type="button" ref={insetRef} className="hands-inset" onClick={() => chooseView("left")} aria-label={`${fingeringHand(leftHanded)} 크게 보기`}>
            <span aria-hidden="true">{fingeringHand(leftHanded)}</span>
          </button>
        )}
        <div className="hands-badges" ref={badgesRef} aria-hidden="true">
          {[1, 2, 3, 4].map((finger) => (
            <i key={finger} hidden data-finger={finger} style={{ "--finger-color": FINGER_COLORS[finger as 1] } as CSSProperties}>
              {finger}
            </i>
          ))}
        </div>
        <div className="hands-caption">{caption}</div>
      </div>
      <div className="hands-controls">
        <div className="hands-views" role="group" aria-label="3D 시점">
          {stageViews(leftHanded).map((item) => (
            <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => chooseView(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="hands-actions">{actions}</div>
      </div>
    </section>
  );
}
