// 서비스 워커 등록.
// - 서비스 워커 파일(/sw.js)은 빌드 때 scripts/generate-sw.mjs 가 만든다.
// - updateViaCache: "none" — 브라우저가 서비스 워커 파일을 확인할 때 HTTP 캐시를 거치지 않는다.

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    } catch (error) {
      console.warn("Service worker registration failed", error);
    }
  });
}
