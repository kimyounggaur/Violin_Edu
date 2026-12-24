import { useCallback, useEffect, useState } from "react";

/** 주소로 나타내는 매뉴얼 상태. #manual · #manual/<장> · #manual/<장>/<그림> */
export interface ManualRoute {
  open: boolean;
  chapterId: string | null;
  figureId: string | null;
}

const PREFIX = "#manual";
const CLOSED: ManualRoute = { open: false, chapterId: null, figureId: null };

function decode(part: string | undefined): string | null {
  if (!part) return null;
  try {
    return decodeURIComponent(part) || null;
  } catch {
    return null;
  }
}

export function parseManualHash(hash: string): ManualRoute {
  if (hash !== PREFIX && !hash.startsWith(`${PREFIX}/`)) return CLOSED;
  const [, chapter, figure] = hash.slice(1).split("/");
  return { open: true, chapterId: decode(chapter), figureId: decode(figure) };
}

export function manualHash(chapterId?: string | null, figureId?: string | null): string {
  if (!chapterId) return PREFIX;
  const base = `${PREFIX}/${encodeURIComponent(chapterId)}`;
  return figureId ? `${base}/${encodeURIComponent(figureId)}` : base;
}

function urlFor(hash: string) {
  return `${window.location.pathname}${window.location.search}${hash}`;
}

/** 마지막으로 읽은 장(이 페이지를 닫기 전까지만 기억한다. 저장소에는 쓰지 않는다) */
let lastChapterId: string | null = null;

/**
 * 매뉴얼의 열림·장 위치를 주소(#manual/…)와 맞춘다.
 * - 열면 기록(pushState)을 하나 쌓아서, 휴대폰의 뒤로 가기로 닫힌다.
 * - 장을 옮길 때는 기록을 쌓지 않고 바꿔 쓴다(replaceState). 그래서 뒤로 한 번이면 매뉴얼에서 나온다.
 * - 주소로 바로 들어온 경우(기록이 없음)에는 닫을 때 주소에서 #manual만 지운다.
 */
export function useManualRoute() {
  const [route, setRoute] = useState<ManualRoute>(() => (typeof window === "undefined" ? CLOSED : parseManualHash(window.location.hash)));

  useEffect(() => {
    const sync = () => setRoute(parseManualHash(window.location.hash));
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const openManual = useCallback((chapterId?: string | null, figureId?: string | null) => {
    const id = chapterId ?? lastChapterId;
    if (id) lastChapterId = id;
    const alreadyOpen = parseManualHash(window.location.hash).open;
    const hash = manualHash(id, figureId);
    if (alreadyOpen) window.history.replaceState(window.history.state, "", urlFor(hash));
    else window.history.pushState({ manual: true }, "", urlFor(hash));
    setRoute({ open: true, chapterId: id ?? null, figureId: figureId ?? null });
  }, []);

  const goTo = useCallback((chapterId: string, figureId?: string | null) => {
    lastChapterId = chapterId;
    window.history.replaceState(window.history.state, "", urlFor(manualHash(chapterId, figureId)));
    setRoute({ open: true, chapterId, figureId: figureId ?? null });
  }, []);

  const closeManual = useCallback(() => {
    setRoute(CLOSED);
    if ((window.history.state as { manual?: boolean } | null)?.manual) {
      window.history.back();
    } else if (parseManualHash(window.location.hash).open) {
      window.history.replaceState(null, "", urlFor(""));
    }
  }, []);

  return { ...route, openManual, goTo, closeManual };
}
