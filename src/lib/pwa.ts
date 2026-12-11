// 서비스 워커 등록과 "새 버전 준비됨" 알림.
// - 화면(HTML)은 서비스 워커가 네트워크 먼저 가져오므로, 앱을 새로 열면 늘 최신 판이다.
// - 앱을 오래 열어 둔 사이 새 판이 배포되면, 새 서비스 워커가 자리 잡을 때 알림을 띄운다.
//   (이 화면의 빌드 번호와 새 서비스 워커의 빌드 번호가 다를 때만)

type Listener = () => void;
const listeners = new Set<Listener>();
let pending = false;

export function onAppUpdateReady(listener: Listener) {
  listeners.add(listener);
  if (pending) listener();
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  pending = true;
  listeners.forEach((listener) => listener());
}

export function pageBuildId() {
  return document.querySelector<HTMLMetaElement>('meta[name="app-build"]')?.content ?? null;
}

function askBuildId(worker: ServiceWorker) {
  return new Promise<string | null>((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve(null), 2000);
    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer);
      resolve(typeof event.data === "string" ? event.data : null);
    };
    worker.postMessage({ type: "GET_BUILD_ID" }, [channel.port2]);
  });
}

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker.addEventListener("controllerchange", async () => {
    const worker = navigator.serviceWorker.controller;
    const mine = pageBuildId();
    if (!worker || !mine) return;
    const theirs = await askBuildId(worker);
    if (theirs && theirs !== mine) notify();
  });

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      let lastCheck = Date.now();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible" || Date.now() - lastCheck < UPDATE_CHECK_INTERVAL_MS) return;
        lastCheck = Date.now();
        void registration.update().catch(() => undefined);
      });
    } catch (error) {
      console.warn("Service worker registration failed", error);
    }
  });
}
