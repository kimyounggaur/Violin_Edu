import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // 3D 엔진(three.js)은 3D 손을 켤 때만 받는 한 덩어리(약 590KB, 압축하면 150KB)라 경고 기준을 그 위로 둔다
  build: { chunkSizeWarningLimit: 620 },
  publicDir: command === "build" ? false : "public-safe"
}));
