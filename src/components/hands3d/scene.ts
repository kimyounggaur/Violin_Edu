// 3D 무대: 연주 엔진(HandsMotion)이 계산한 자세대로 두 팔·활·악기를 그린다.
// three.js 를 쓰는 파일은 이것 하나뿐이고, 3D 보기를 처음 열 때만 내려받는다(HandsHost 참고).
//
// 좌표는 모두 바이올린 좌표(mm): 원점 = 너트 쪽 지판 윗면 가운데, +x 브리지 쪽, +y E현 쪽, +z 지판 위.
// 왼손잡이 보기는 장면 전체를 y 방향으로 뒤집어 만든다(카메라도 같은 거울로 옮기면 화면이 정확히 좌우로 바뀐다).
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DetachedBindMode,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderChunk,
  Skeleton,
  SkinnedMesh,
  Vector3,
  WebGLRenderer
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FINGER_NAMES, type HandsAsset } from "../../lib/hands3d/asset";
import { BOW } from "../../lib/hands3d/bowing";
import { HandsMotion, STRING_ORDER } from "../../lib/hands3d/motion";
import { ease, PoseTable, rotate, type ArmSide, type Pose } from "../../lib/hands3d/pose";
import { ArmSkin } from "../../lib/hands3d/skin";
import { FINGER_COLORS, type FingerLabel, type StringId } from "../../lib/music/violinData";
import { steadyShadows } from "./softShadow";
import type { StageView } from "./views";

ShaderChunk.shadowmap_pars_fragment = steadyShadows(ShaderChunk.shadowmap_pars_fragment);

const SKIN = 0xdcb095;
const STEEL = 0xd7dae0;
const SOUNDING = 0xf59e0b;

/** 확대 창처럼 화면 위에 겹치는 상자(무대의 왼쪽 위에서 잰 CSS px) */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 손가락 번호를 붙일 자리(무대의 왼쪽 위에서 잰 CSS px) */
export interface FingerLabelPlace {
  finger: number;
  x: number;
  y: number;
  visible: boolean;
}

/** 화질 단계: 0 가장 좋음 ~ 2 가장 가벼움 */
const QUALITY = [
  { ratio: 2, shadow: 1024 },
  { ratio: 1.5, shadow: 512 },
  { ratio: 1, shadow: 0 }
] as const;

const Y_AXIS = new Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** 관절을 사슬로 잇지 않고, 계산해 둔 위치와 방향을 그대로 쓰는 뼈대 */
class PoseSkeleton extends Skeleton {
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3(1, 1, 1);

  constructor(bind: Pose) {
    const count = bind.pos.length / 3;
    const bones = Array.from({ length: count }, () => {
      const bone = new Bone();
      bone.matrixAutoUpdate = false;
      bone.matrixWorldAutoUpdate = false;
      return bone;
    });
    super(bones, Array.from({ length: count }, () => new Matrix4()));
    this.pose_(bind);
    this.boneInverses.forEach((inverse, j) => inverse.copy(this.bones[j].matrixWorld).invert());
  }

  pose_(pose: Pose) {
    this.bones.forEach((bone, j) => {
      this.p.fromArray(pose.pos, j * 3);
      this.q.fromArray(pose.quat, j * 4);
      bone.matrixWorld.compose(this.p, this.q, this.s);
    });
  }
}

function buildSurface(asset: HandsAsset, tag: string, colored: boolean) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(asset.values(`${tag}.position`), 3));
  geometry.setIndex(new BufferAttribute(asset.raw(`${tag}.index`) as Uint16Array, 1));
  geometry.computeVertexNormals();
  if (colored) {
    // 저장된 색은 보통 색(sRGB). 조명 계산에 쓰는 선형 값으로 바꾼다
    const source = asset.raw(`${tag}.color`);
    const linear = new Float32Array(source.length);
    for (let i = 0; i < source.length; i += 1) {
      const c = source[i] / 255;
      linear[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    geometry.setAttribute("color", new BufferAttribute(linear, 3));
  }
  return geometry;
}

/** 한쪽 팔: 메시 하나 + 뼈대 + 보정 모양 */
class Arm {
  readonly mesh: SkinnedMesh;
  readonly skin: ArmSkin;
  private readonly bones: PoseSkeleton;

  constructor(asset: HandsAsset, side: ArmSide) {
    const table = new PoseTable(asset, side);
    this.skin = new ArmSkin(asset, side, table);
    const geometry = buildSurface(asset, side, false);
    geometry.setAttribute("skinIndex", new BufferAttribute(this.skin.skin, 4));
    geometry.setAttribute("skinWeight", new BufferAttribute(this.skin.weight, 4, true));
    geometry.setAttribute("fade", new BufferAttribute(asset.raw(`${side}.alpha`) as Uint8Array, 1, true));
    this.addCorrections(asset, side, geometry, table.count);

    // 위팔은 어깨 쪽으로 갈수록 흐려져 사라진다(잘린 단면이 보이지 않게)
    const material = new MeshStandardMaterial({ color: SKIN, roughness: 0.6, transparent: true });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute float fade;\nvarying float vFade;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vFade = fade;");
      shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`.replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.a *= vFade;");
    };
    this.mesh = new SkinnedMesh(geometry, material);
    this.mesh.bindMode = DetachedBindMode;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.bones = new PoseSkeleton(this.skin.bind);
    this.mesh.bind(this.bones, new Matrix4());
  }

  /** 관절 근처의 살을 자세에 맞게 고치는 보정 모양(그래픽 장치가 자세마다의 세기로 더한다) */
  private addCorrections(asset: HandsAsset, side: ArmSide, geometry: BufferGeometry, poses: number) {
    const coef = asset.values(`${side}.coef`);
    const count = this.skin.corr.length;
    const base = this.skin.base;
    const normals = (geometry.getAttribute("normal") as BufferAttribute).array as Float32Array;
    const probe = new BufferGeometry();
    probe.setIndex(geometry.getIndex());
    geometry.morphAttributes.normal = this.skin.corr.map((shape, k) => {
      let step = 0;
      for (let b = 0; b < poses; b += 1) step = Math.max(step, Math.abs(coef[b * count + k]));
      step = step * 0.6 || 1;
      probe.setAttribute("position", new BufferAttribute(base.map((value, i) => value + shape[i] * step), 3));
      probe.deleteAttribute("normal");
      probe.computeVertexNormals();
      const moved = (probe.getAttribute("normal") as BufferAttribute).array;
      return new BufferAttribute(normals.map((value, i) => (moved[i] - value) / step), 3);
    });
    geometry.morphAttributes.position = this.skin.corr.map((shape) => new BufferAttribute(shape, 3));
    geometry.morphTargetsRelative = true;
    probe.dispose();
  }

  apply(pose: Pose) {
    this.bones.pose_(pose);
    pose.coef.forEach((value, k) => {
      this.mesh.morphTargetInfluences![k] = value;
    });
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.bones.dispose();
  }
}

interface Frame {
  eye: Vector3;
  target: Vector3;
  up: Vector3;
  fov: number;
}

/**
 * 정해진 방향에서 바라볼 때, 점들이 모두 화면에 들어오는 가장 가까운 카메라 자리.
 * 위아래가 남으면 가운데에 둔다. headroom(화면 높이에 대한 비율)을 주면 위쪽을 그만큼만 비우고 붙인다.
 */
export function fitView(points: readonly Vector3[], direction: Vector3, up: Vector3, fov: number, aspect: number, margin = 1.06, headroom?: number): Frame {
  const back = direction.clone().normalize();
  const right = new Vector3().crossVectors(up, back).normalize();
  const top = new Vector3().crossVectors(back, right);
  const ty = Math.tan((fov * Math.PI) / 360) / margin;
  const tx = ty * aspect;
  const seen = points.map((point) => [point.dot(right), point.dot(top), point.dot(back)]);
  const max = (value: (p: number[]) => number) => Math.max(...seen.map(value));
  const [xp, xn, yp, yn] = [max(([x, , z]) => z + x / tx), max(([x, , z]) => z - x / tx), max(([, y, z]) => z + y / ty), max(([, y, z]) => z - y / ty)];
  const distance = Math.max((xp + xn) / 2, (yp + yn) / 2);
  // 이 거리에서 카메라를 옮겨도 모든 점이 화면에 남는 범위
  const [low, high] = [max(([, y, z]) => y - ty * (distance - z)), -max(([, y, z]) => -y - ty * (distance - z))];
  const depth = seen.reduce((sum, [, , z]) => sum + z, 0) / seen.length;
  const level = headroom === undefined ? (low + high) / 2 : Math.min(high, low + headroom * 2 * ty * (distance - depth));
  const center = right
    .clone()
    .multiplyScalar(((xp - xn) / 2) * tx)
    .addScaledVector(top, level);
  return { eye: center.clone().addScaledVector(back, distance), target: center.addScaledVector(back, depth), up: up.clone(), fov };
}

export class HandsScene {
  readonly canvas: HTMLCanvasElement;
  readonly motion: HandsMotion;
  quality = 0;
  /** 손가락이나 마우스로 무대를 돌리기 시작했을 때(멈춰 있던 그리기를 다시 돌린다) */
  onInteract: () => void = () => undefined;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly root = new Group();
  private readonly camera = new PerspectiveCamera(30, 1, 20, 6000);
  private readonly insetCamera = new PerspectiveCamera(24, 1, 20, 6000);
  private readonly key = new DirectionalLight(0xfff3e4, 2.5);
  private readonly left: Arm;
  private readonly right: Arm;
  private readonly bow = new Group();
  private readonly strings = new Map<StringId, Mesh[]>();
  private readonly steel = new MeshStandardMaterial({ color: STEEL, roughness: 0.34, metalness: 0.55 });
  private readonly glow = new MeshStandardMaterial({ color: SOUNDING, roughness: 0.4, metalness: 0.1, emissive: 0x9a5a00, emissiveIntensity: 0.55 });
  private readonly controls: OrbitControls;
  private readonly points: Record<"both" | "left" | "fingers" | "bow", Vector3[]>;
  /** 손가락 번호를 붙이는 관절(1~4번 손가락의 끝마디) */
  private readonly tagJoints: number[];

  private size = { width: 1, height: 1, dpr: 1 };
  private view: StageView = "both";
  private inset: Box | null = null;
  private mirrored = false;
  /** 양손 시점에서 위쪽에 비워 둘 높이(px). 위에 안내를 얹을 때 쓴다 */
  private headroom = 0;
  private fly: { from: Frame; to: Frame; start: number } | null = null;
  private touched = false;
  private dirty = true;
  private contextLost = false;
  private disposed = false;
  private settleUntil = 0;
  private stringState = "";
  private readonly followed = new Vector3();
  private readonly tmp = new Vector3();
  private readonly onContextLost = (event: Event) => {
    if (this.disposed) return;
    event.preventDefault();
    this.contextLost = true;
  };
  private readonly onContextRestored = () => {
    if (this.disposed) return;
    this.contextLost = false;
    this.dirty = true;
    this.onInteract();
  };

  constructor(
    private readonly asset: HandsAsset,
    options: { reduced: boolean }
  ) {
    // 그래픽 장치를 쓸 수 없으면 여기서 오류가 난다 → 부르는 쪽이 2D 지판으로 돌아간다
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.canvas = this.renderer.domElement;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setScissorTest(true);

    this.motion = new HandsMotion(asset, options.reduced);
    this.left = new Arm(asset, "left");
    this.right = new Arm(asset, "right");
    this.scene.add(this.root);
    this.root.add(this.left.mesh, this.right.mesh, this.bow);
    this.buildInstrument();
    this.buildLights();
    this.points = this.viewPoints();
    this.tagJoints = FINGER_NAMES.map((name) => asset.header.left.joints.findIndex((joint) => joint.endsWith(`${name}3`)));

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = !options.reduced;
    this.controls.dampingFactor = 0.14;
    this.controls.enablePan = false;
    this.controls.minDistance = 120;
    this.controls.maxDistance = 3200;
    this.canvas.style.touchAction = "pan-y"; // 세로로 쓸면 화면이 넘어가고, 가로로 끌면 무대가 돈다
    this.controls.addEventListener("start", () => {
      this.fly = null;
      this.touched = true;
      this.settleUntil = Infinity;
      this.onInteract();
    });
    this.controls.addEventListener("end", () => {
      this.settleUntil = performance.now() + 700;
      this.onInteract();
    });
    // 그냥 바퀴를 굴리면 화면이 넘어가고, Ctrl(⌘)을 누르거나 두 손가락으로 벌리면 확대된다
    this.canvas.addEventListener("wheel", (event) => (this.controls.enableZoom = event.ctrlKey || event.metaKey), { capture: true });
    this.canvas.addEventListener("pointerdown", () => (this.controls.enableZoom = true), { capture: true });
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    this.motion.sample(0);
    this.place();
  }

  /* ───────────── 장면 만들기 ───────────── */

  private surface(tag: string, material: MeshStandardMaterial) {
    const mesh = new Mesh(buildSurface(this.asset, tag, true), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildInstrument() {
    const satin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
    const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 });
    this.root.add(this.surface("violin", satin), this.surface("violinMetal", metal));
    this.bow.add(this.surface("bow", satin), this.surface("bowMetal", metal));

    // 줄: 너트~누른 자리 / 누른 자리~브리지 / 브리지~줄걸이판 / 너트~줄감개
    const rod = new CylinderGeometry(1, 1, 1, 7, 1, true);
    for (const id of STRING_ORDER) {
      const parts = Array.from({ length: 4 }, () => {
        const mesh = new Mesh(rod, this.steel);
        mesh.castShadow = true;
        this.root.add(mesh);
        return mesh;
      });
      this.strings.set(id, parts);
      const info = this.asset.header.strings[id];
      this.span(parts[2], info.bridge, info.tail, Math.max(info.r, 0.24));
      this.span(parts[3], info.nut, info.peg, Math.max(info.r, 0.24));
    }
    this.updateStrings(null, null);

    // 손가락 자리를 알려 주는 색 띠(초급용 악기에 붙이는 운지 테이프와 같은 자리, 앱의 손가락 색)
    const { radius, w0, w1, length, scale } = this.asset.header.board;
    for (const [finger, semi] of [[1, 2], [2, 4], [3, 5], [4, 7]] as const) {
      const x = scale * (1 - Math.pow(2, -semi / 12));
      const half = (w0 + ((w1 - w0) * x) / length) / 2;
      const steps = 12;
      const positions: number[] = [];
      const index: number[] = [];
      for (let i = 0; i <= steps; i += 1) {
        const y = -half + (2 * half * i) / steps;
        const z = Math.sqrt(radius * radius - y * y) - radius + 0.09;
        positions.push(x - 0.85, y, z, x + 0.85, y, z);
        if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: FINGER_COLORS[finger], roughness: 0.75, side: DoubleSide }));
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  private buildLights() {
    this.root.add(new HemisphereLight(0xffffff, 0xa08f80, 1.35));
    this.key.position.set(430, -420, 760);
    this.key.target.position.set(190, 60, -60);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(QUALITY[0].shadow, QUALITY[0].shadow);
    this.key.shadow.bias = -0.0008;
    this.key.shadow.normalBias = 1.1;
    this.key.shadow.radius = 2.6;
    Object.assign(this.key.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 200, far: 1700 });
    const fill = new DirectionalLight(0xdce8ff, 0.75);
    fill.position.set(-420, 420, 260);
    const rim = new DirectionalLight(0xffffff, 0.55);
    rim.position.set(500, 420, -300);
    this.root.add(this.key, this.key.target, fill, rim);
  }

  private span(mesh: Mesh, a: ArrayLike<number>, b: ArrayLike<number>, radius: number) {
    const from = this.tmp.set(a[0], a[1], a[2]).clone();
    const to = v(b[0], b[1], b[2]);
    const along = to.clone().sub(from);
    const length = along.length();
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, along.normalize());
    mesh.scale.set(radius, length, radius);
  }

  /** 누른 줄은 지판에 닿게 꺾고, 소리 나는 줄은 울리는 부분만 밝게 칠한다 */
  private updateStrings(pressed: string | null, sounding: StringId | null) {
    const state = `${pressed}|${sounding}`;
    if (state === this.stringState) return;
    this.stringState = state;
    for (const id of STRING_ORDER) {
      const [near, far] = this.strings.get(id)!;
      const info = this.asset.header.strings[id];
      const label = pressed?.startsWith(id) ? (pressed.slice(2) as FingerLabel) : "0";
      const radius = Math.max(info.r, 0.24);
      const loud = sounding === id;
      far.material = loud ? this.glow : this.steel;
      far.visible = true;
      if (label === "0") {
        near.visible = false;
        this.span(far, info.nut, info.bridge, loud ? Math.max(radius, 0.46) : radius);
      } else {
        near.visible = true;
        this.span(near, info.nut, info.press[label], radius);
        this.span(far, info.press[label], info.bridge, loud ? Math.max(radius, 0.46) : radius);
      }
    }
    this.dirty = true;
  }

  /** 시점마다 화면에 꼭 들어와야 하는 점들 */
  private viewPoints() {
    const { header } = this.asset;
    const jointPoints = (side: ArmSide, pose: Pose, pattern: RegExp) =>
      header[side].joints.flatMap((name, j) => (pattern.test(name) ? [v(pose.pos[j * 3], pose.pos[j * 3 + 1], pose.pos[j * 3 + 2])] : []));
    const probe = new HandsMotion(this.asset);
    const table = new PoseTable(this.asset, "left");
    const leftPoses = ["G:0", "E:4"].map((key) => table.read(header.left.poses.indexOf(key), table.create()));

    const both = [v(-104, 0, -14), v(486, 0, -62), v(420, -100, -56), v(190, 84, -40)];
    leftPoses.forEach((pose) => both.push(...jointPoints("left", pose, /lowarm|wrist|middle/)));
    for (const [level, uc] of [[0, BOW.start], [0, BOW.max], [3, BOW.start], [3, BOW.max]]) {
      probe.sampleRight(level, uc, 0);
      both.push(...jointPoints("right", probe.right, /lowarm|wrist$|middle|pinky/));
    }
    const left = [v(-30, -14, -4), v(-30, 14, -4), v(146, -18, -2), v(146, 18, -2)];
    leftPoses.forEach((pose) => left.push(...jointPoints("left", pose, /index|middle|ring|pinky|thumb/)));
    // 작은 창: 손바닥은 빼고 손가락과 지판의 1~4번 자리만 크게
    const fingers = [v(-8, -13, 0), v(-8, 13, 0), v(128, -18, 0), v(128, 18, 0)];
    leftPoses.forEach((pose) => fingers.push(...jointPoints("left", pose, /(index|middle|ring|pinky)(2|3|_null)/)));
    probe.sampleRight(1.5, 300, 0);
    const bow = jointPoints("right", probe.right, /index|middle|ring|pinky|thumb|wrist$/);
    const { pos, quat } = probe.bow;
    for (const [x, y, z] of [[-70, 0, 20], [95, 0, 20], [40, 0, -6]]) {
      const p = rotate(new Float32Array(3), quat, 0, x, y, z);
      bow.push(v(p[0] + pos[0], p[1] + pos[1], p[2] + pos[2]));
    }
    // 활은 움직이므로 활 원점에서 잰 값으로 바꿔 둔다
    const origin = v(pos[0], pos[1], pos[2]);
    bow.forEach((point) => point.sub(origin));
    return { both, left, fingers, bow };
  }

  /* ───────────── 시점 ───────────── */

  private frameFor(view: StageView, aspect: number): Frame {
    const { front, up } = this.asset.header;
    const bodyUp = v(...up);
    let frame: Frame;
    if (view === "left") {
      frame = fitView(this.points.left, v(235, -45, 190), v(0, 0, 1), 24, aspect, 1.08);
    } else if (view === "bow") {
      const origin = this.bowOrigin();
      frame = fitView(this.points.bow.map((point) => point.clone().add(origin)), this.bowDirection(-0.42, -1, 0.5), bodyUp, 26, aspect, 1.2);
    } else if (view === "eye") {
      // 턱받침 위의 눈에서 줄을 따라 내려다본 모습. 큰 지판과 방향이 같다(G현이 왼쪽, 너트가 위)
      const fov = (Math.atan(Math.tan((23 * Math.PI) / 180) * Math.max(1, 1.15 / aspect)) * 360) / Math.PI;
      frame = { eye: v(522, -58, 150), target: v(128, 14, -12), up: v(0, 0, 1), fov };
    } else {
      frame = fitView(this.points.both, v(...front.eye).sub(v(...front.target)), bodyUp, 26, aspect, 1.04, this.headroom / this.size.height);
    }
    return this.mirror(frame);
  }

  /** 작은 창에 그리는 왼손 */
  private insetFrame(aspect: number) {
    return this.mirror(fitView(this.points.fingers, v(170, -50, 235), v(0, 0, 1), 22, aspect, 1.05));
  }

  private mirror(frame: Frame) {
    if (this.mirrored) for (const vector of [frame.eye, frame.target, frame.up]) vector.y *= -1;
    return frame;
  }

  private bowOrigin() {
    const { pos } = this.motion.bow;
    return v(pos[0], pos[1], pos[2]);
  }

  /** 활 좌표의 방향을 바이올린 좌표로 */
  private bowDirection(x: number, y: number, z: number) {
    const { strings } = this.asset.header;
    const p = rotate(new Float32Array(3), strings.A.bow.quat, 0, x, y, z);
    return v(p[0], p[1], p[2]);
  }

  private useFrame(frame: Frame) {
    this.camera.up.copy(frame.up);
    this.camera.position.copy(frame.eye);
    this.camera.fov = frame.fov;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(frame.target);
    this.controls.update();
    this.dirty = true;
  }

  setView(view: StageView, animate: boolean) {
    this.view = view;
    this.touched = false;
    this.settleUntil = 0;
    const to = this.frameFor(view, this.camera.aspect);
    // 위쪽 방향이 다른 시점으로는 날아가지 않고 바로 바꾼다(도중에 화면이 기운다)
    const near = this.camera.position.distanceTo(to.eye) < 1;
    if (!animate || near || this.motion.reduced || this.camera.up.distanceTo(to.up) > 0.01) {
      this.fly = null;
      this.resetControls(to);
    } else {
      this.fly = { from: { eye: this.camera.position.clone(), target: this.controls.target.clone(), up: this.camera.up.clone(), fov: this.camera.fov }, to, start: performance.now() };
    }
    this.followed.copy(this.bowOrigin());
    this.fitInset();
    this.dirty = true;
  }

  /** OrbitControls 는 만들 때의 위쪽 방향을 기억한다 → 위쪽이 바뀌면 그 기준도 다시 맞춘다 */
  private resetControls(frame: Frame) {
    const controls = this.controls as unknown as { _quat?: Quaternion; _quatInverse?: Quaternion };
    controls._quat?.setFromUnitVectors(frame.up, Y_AXIS);
    if (controls._quat) controls._quatInverse?.copy(controls._quat).invert();
    this.useFrame(frame);
  }

  setInset(box: Box | null) {
    this.inset = box;
    this.fitInset();
    this.dirty = true;
  }

  private fitInset() {
    if (!this.inset || this.inset.width < 2 || this.inset.height < 2) return;
    const aspect = this.inset.width / this.inset.height;
    const frame = this.insetFrame(aspect);
    this.insetCamera.up.copy(frame.up);
    this.insetCamera.position.copy(frame.eye);
    this.insetCamera.fov = frame.fov;
    this.insetCamera.aspect = aspect;
    this.insetCamera.lookAt(frame.target);
    this.insetCamera.updateProjectionMatrix();
    this.insetCamera.updateMatrixWorld();
  }

  setMirrored(mirrored: boolean) {
    if (mirrored === this.mirrored) return;
    this.mirrored = mirrored;
    this.root.scale.set(1, mirrored ? -1 : 1, 1);
    this.setView(this.view, false);
  }

  setHeadroom(px: number) {
    if (px === this.headroom) return;
    this.headroom = px;
    if (!this.touched) this.setView(this.view, false);
  }

  resize(width: number, height: number, dpr: number) {
    const same = Math.abs(width - this.size.width) < 0.5 && Math.abs(height - this.size.height) < 0.5 && dpr === this.size.dpr;
    if (same || width < 2 || height < 2) return;
    this.size = { width, height, dpr };
    this.applySize();
  }

  private applySize() {
    const { width, height, dpr } = this.size;
    this.renderer.setPixelRatio(Math.min(dpr, QUALITY[this.quality].ratio));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // 손으로 돌려 놓은 시점은 그대로 두고, 정해진 시점은 새 비율에 맞춘다
    if (!this.touched) this.setView(this.view, false);
    this.fitInset();
    this.dirty = true;
  }

  /** 느린 기기에서 한 단계씩 가볍게 한다. 더 낮출 수 없으면 false */
  lowerQuality() {
    if (this.quality >= QUALITY.length - 1) return false;
    this.quality += 1;
    const { shadow } = QUALITY[this.quality];
    if (shadow) {
      this.key.shadow.mapSize.set(shadow, shadow);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    } else {
      this.key.castShadow = false;
    }
    this.applySize();
    return true;
  }

  /* ───────────── 그리기 ───────────── */

  /** 계산된 자세를 장면에 놓는다 */
  private place() {
    this.left.apply(this.motion.left);
    this.right.apply(this.motion.right);
    this.bow.position.fromArray(this.motion.bow.pos);
    this.bow.quaternion.fromArray(this.motion.bow.quat);
    this.dirty = true;
  }

  /** 한 장 그린다. 앞으로도 그릴 것이 남아 있으면 true */
  frame(now: number) {
    if (this.contextLost) return false;
    const moving = this.motion.sample(now);
    if (moving) this.place();
    const status = this.motion.status(now);
    this.updateStrings(status.pressed, status.sounding);

    if (this.view === "bow" && moving) this.follow();
    if (this.fly) {
      const x = Math.min(1, (now - this.fly.start) / 420);
      const { from, to } = this.fly;
      const k = ease(x);
      this.useFrame({ eye: from.eye.clone().lerp(to.eye, k), target: from.target.clone().lerp(to.target, k), up: to.up, fov: from.fov + (to.fov - from.fov) * k });
      if (x >= 1) this.fly = null;
    } else if (this.controls.update()) {
      this.dirty = true;
    }

    this.refresh();
    return moving || this.fly !== null || status.sounding !== null || now < this.settleUntil;
  }

  /** 바뀐 것이 있으면 지금 바로 그린다. 크기나 화질을 바꾸면 캔버스가 비워지므로 그 자리에서 불러야 한다(빈 화면이 한 장 보인다) */
  refresh() {
    if (!this.dirty || this.contextLost) return;
    this.dirty = false;
    this.draw();
  }

  /** 활 잡은 손을 크게 볼 때는 카메라가 활을 따라간다 */
  private follow() {
    const origin = this.bowOrigin();
    const shift = origin.clone().sub(this.followed);
    this.followed.copy(origin);
    if (this.mirrored) shift.y *= -1;
    if (this.fly) {
      this.fly.to.eye.add(shift);
      this.fly.to.target.add(shift);
    } else {
      this.camera.position.add(shift);
      this.controls.target.add(shift);
    }
  }

  private draw() {
    const { width, height } = this.size;
    this.renderer.shadowMap.needsUpdate = this.key.castShadow;
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.setScissor(0, 0, width, height);
    this.renderer.render(this.scene, this.camera);
    if (this.inset && this.inset.width >= 2 && this.inset.height >= 2) {
      const { x, y, width: w, height: h } = this.inset;
      const bottom = height - y - h;
      this.renderer.setViewport(x, bottom, w, h);
      this.renderer.setScissor(x, bottom, w, h);
      this.renderer.render(this.scene, this.insetCamera);
    }
  }

  /**
   * 손가락 번호를 붙일 자리. 왼손이 크게 보이는 곳(작은 창, 왼손 시점)에서만 돌려준다.
   * 끝마디 관절에 붙인다: 손톱에 붙이면 G현에서는 손톱이 화면 반대쪽을 향해 번호가 손 밖으로 밀려난다.
   */
  labels(): FingerLabelPlace[] {
    const inInset = this.inset !== null;
    if (!inInset && this.view !== "left") return [];
    const camera = inInset ? this.insetCamera : this.camera;
    const box = inInset ? this.inset! : { x: 0, y: 0, ...this.size };
    camera.updateMatrixWorld();
    const { pos } = this.motion.left;
    return this.tagJoints.map((joint, index) => {
      const point = this.tmp.set(pos[joint * 3], (this.mirrored ? -1 : 1) * pos[joint * 3 + 1], pos[joint * 3 + 2]).project(camera);
      return {
        finger: index + 1,
        x: box.x + ((point.x + 1) / 2) * box.width,
        y: box.y + ((1 - point.y) / 2) * box.height,
        visible: point.z < 1 && Math.abs(point.x) < 0.97 && Math.abs(point.y) < 0.97
      };
    });
  }

  dispose() {
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.controls.dispose();
    this.left.dispose();
    this.right.dispose();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
    });
    this.steel.dispose();
    this.glow.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
