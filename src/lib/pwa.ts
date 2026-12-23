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

/**
 * 3D 손을 한 번 켠 기기에서는 인터넷이 없어도 3D가 열리도록, 서비스 워커에 3D 파일을 저장해 달라고 한다.
 * (켜지 않은 사람에게는 받지 않는다. 앱 첫 설치에 550KB 를 더하지 않으려고)
 */
export function keepHandsOffline() {
  if (!("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: "KEEP_HANDS" }));
}

/** 새 판이 나왔는지 지금 확인한다. 3D 파일을 못 받았다면 새로 배포되어 이 화면의 파일이 서버에서 없어졌을 수 있다 */
export function checkForUpdate() {
  if (!("serviceWorker" in navigator)) return;
  void navigator.serviceWorker
    .getRegistration()
    .then((registration) => registration?.update())
    .catch(() => undefined);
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
