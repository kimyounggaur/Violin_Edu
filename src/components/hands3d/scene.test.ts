import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadHandsAsset } from "../../test/handsAsset";

const rendererState = vi.hoisted(() => ({
  render: vi.fn(),
  dispose: vi.fn(),
  forceContextLoss: vi.fn(),
  lastLostEvent: null as Event | null,
  canvas: null as HTMLCanvasElement | null
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class MockWebGLRenderer {
    domElement: HTMLCanvasElement;
    toneMapping = 0;
    toneMappingExposure = 1;
    shadowMap = { enabled: false, type: 0, autoUpdate: false, needsUpdate: false };

    constructor() {
      const canvas = document.createElement("canvas");
      this.domElement = canvas;
      rendererState.canvas = canvas;
      rendererState.forceContextLoss.mockImplementation(() => {
        const lost = new Event("webglcontextlost", { cancelable: true });
        rendererState.lastLostEvent = lost;
        canvas.dispatchEvent(lost);
      });
    }

    render = rendererState.render;
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    setClearColor = vi.fn();
    setScissorTest = vi.fn();
    setViewport = vi.fn();
    setScissor = vi.fn();
    dispose = rendererState.dispose;
    forceContextLoss = rendererState.forceContextLoss;
  }

  return {
    ...actual,
    WebGLRenderer: MockWebGLRenderer
  };
});

import { Quaternion } from "three";
import { HandsScene } from "./scene";

const asset = loadHandsAsset();

describe("HandsScene WebGL context loss", () => {
  let scene: HandsScene | null = null;

  beforeEach(() => {
    rendererState.render.mockClear();
    rendererState.dispose.mockClear();
    rendererState.forceContextLoss.mockClear();
    rendererState.lastLostEvent = null;
    rendererState.canvas = null;
  });

  afterEach(() => {
    scene?.dispose();
    scene = null;
  });

  it("webglcontextlost에서 preventDefault를 호출하고 frame/refresh 그리기를 멈춘다", () => {
    scene = new HandsScene(asset, { reduced: true });
    scene.resize(360, 280, 1);
    rendererState.render.mockClear();

    const lost = new Event("webglcontextlost", { cancelable: true });
    scene.canvas.dispatchEvent(lost);

    expect(lost.defaultPrevented).toBe(true);
    expect(scene.frame(performance.now())).toBe(false);
    scene.refresh();
    expect(rendererState.render).not.toHaveBeenCalled();
  });

  it("webglcontextrestored가 오면 onInteract를 부르고 그리기를 재개한다", () => {
    scene = new HandsScene(asset, { reduced: true });
    const onInteract = vi.fn();
    scene.onInteract = onInteract;
    scene.resize(360, 280, 1);
    rendererState.render.mockClear();

    const lost = new Event("webglcontextlost", { cancelable: true });
    scene.canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);

    scene.canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(onInteract).toHaveBeenCalledTimes(1);

    scene.refresh();
    expect(rendererState.render).toHaveBeenCalled();
  });

  it("dispose 시 forceContextLoss 전에 리스너를 제거해 preventDefault와 onInteract를 부르지 않는다", () => {
    scene = new HandsScene(asset, { reduced: true });
    const onInteract = vi.fn();
    scene.onInteract = onInteract;

    const current = scene;
    scene = null;
    current.dispose();

    expect(rendererState.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(rendererState.lastLostEvent).not.toBeNull();
    expect(rendererState.lastLostEvent!.defaultPrevented).toBe(false);
    expect(onInteract).not.toHaveBeenCalled();
  });

  it("OrbitControls의 _quat/_quatInverse를 유지하며 setView('left', false) 시 갱신된다", () => {
    scene = new HandsScene(asset, { reduced: true });
    const controls = (scene as unknown as { controls: { _quat?: Quaternion; _quatInverse?: Quaternion } }).controls;
    expect(controls._quat).toBeInstanceOf(Quaternion);
    expect(controls._quatInverse).toBeInstanceOf(Quaternion);

    const before = controls._quat!.clone();
    scene.setView("left", false);
    const angle = before.angleTo(controls._quat!);
    expect(angle).toBeGreaterThan(0.01);
  });

  it("크기가 0인 inset은 NaN 카메라 투영이나 두 번째 render를 만들지 않는다", () => {
    scene = new HandsScene(asset, { reduced: true });
    scene.resize(360, 280, 1);
    rendererState.render.mockClear();

    scene.setInset({ x: 0, y: 0, width: 0, height: 0 });
    const insetCamera = (scene as unknown as { insetCamera: { position: { x: number; y: number; z: number } } }).insetCamera;
    expect(Number.isNaN(insetCamera.position.x)).toBe(false);
    expect(Number.isNaN(insetCamera.position.y)).toBe(false);
    expect(Number.isNaN(insetCamera.position.z)).toBe(false);

    scene.refresh();
    expect(rendererState.render).toHaveBeenCalledTimes(1);
  });
});
