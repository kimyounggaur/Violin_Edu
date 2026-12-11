import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { preloadAudio } from "./lib/audio";
import { registerServiceWorker } from "./lib/pwa";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD) {
  registerServiceWorker();
}

// 첫 화면을 그린 뒤 한가할 때 소리 엔진을 미리 불러 둔다(첫 탭 반응을 빠르게)
const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1200));
whenIdle(() => void preloadAudio());
