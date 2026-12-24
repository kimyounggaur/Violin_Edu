/*
 * Fiddle Tap 서비스 워커 (scripts/generate-sw.mjs 가 빌드 때 BUILD_ID·PRECACHE·HANDS 를 채워 dist/sw.js 로 만든다)
 *
 * 원칙
 * 1. 화면(HTML)은 "네트워크 먼저": 인터넷이 되면 항상 최신 판을 연다. 안 되면(또는 4초 넘게 걸리면) 저장본.
 * 2. 나머지 파일(JS·CSS·그림·아이콘)은 "저장본 먼저": 이름에 내용 지문이 들어 있어 바뀌면 이름도 바뀐다.
 * 3. 설치할 때 이 빌드의 파일을 미리 받는다 → 첫 방문 직후부터 오프라인과 소리가 된다.
 *    3D 손 파일만 예외: 3D 손을 한 번 켠 기기에만 저장한다. 그 뒤로는 새 빌드도 설치할 때 함께 받는다.
 * 4. 바로 앞 빌드의 저장본은 한 세대 더 남긴다 → 업데이트 순간 열려 있던 옛 화면도 계속 동작한다.
 */
const BUILD_ID = self.__BUILD_ID__;
const PRECACHE = self.__PRECACHE__;
const HANDS = self.__HANDS__;

const PREFIX = "fiddle-tap-";
const CURRENT = `${PREFIX}precache-${BUILD_ID}`;
const META = `${PREFIX}meta`;
const LEGACY = "fiddle-tap-v1"; // 0.1.0의 캐시 우선 서비스 워커가 쓰던 이름
const PAGE_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CURRENT);
      // HTTP 캐시를 거치지 않고 새로 받는다(cache: "reload")
      await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })));
      // 3D 손을 써 온 기기: 새 빌드의 3D 파일도 받아 둔다. 못 받아도 앱 업데이트는 그대로 진행한다
      if ((await readMeta()).hands) await keepHands().catch(() => undefined);
      await self.skipWaiting();
    })()
  );
});

async function readMeta() {
  const cache = await caches.open(META);
  const res = await cache.match("/__meta__");
  return res ? res.json() : {};
}

async function writeMeta(meta) {
  const cache = await caches.open(META);
  await cache.put("/__meta__", new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));
}

let metaQueue = Promise.resolve();

function updateMeta(updater) {
  const run = metaQueue.then(async () => {
    const current = await readMeta();
    const next = updater(current);
    await writeMeta(next);
    return next;
  });
  metaQueue = run.catch(() => undefined);
  return run;
}

/** 3D 손 파일을 이 빌드의 저장본에 넣는다. 앞 빌드에 같은 이름이 있으면(이름에 내용 지문이 있다) 받지 않고 옮긴다 */
async function keepHands() {
  const cache = await caches.open(CURRENT);
  await Promise.all(
    HANDS.map(async (url) => {
      const saved = await caches.match(url);
      await (saved ? cache.put(url, saved.clone()) : cache.add(url));
    })
  );
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const meta = await updateMeta((current) => {
        let previous = current.previous ?? null;
        if (current.current && current.current !== CURRENT) previous = current.current;
        // 0.1.0(캐시 우선)에서 처음 넘어올 때는 옛 캐시를 "바로 앞 세대"로 한 번 남긴다
        if (!current.current && keys.includes(LEGACY)) previous = LEGACY;
        return { ...current, current: CURRENT, previous };
      });
      const keep = new Set([CURRENT, meta.previous, META]);
      await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && !keep.has(key)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "GET_BUILD_ID" && event.ports[0]) {
    event.ports[0].postMessage(BUILD_ID);
  }
  // 화면이 3D 손을 켰다고 알려 온다(lib/pwa.ts keepHandsOffline)
  if (event.data && event.data.type === "KEEP_HANDS") {
    event.waitUntil(
      (async () => {
        await updateMeta((meta) => (meta.hands ? meta : { ...meta, hands: true }));
        await keepHands().catch(() => undefined);
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(request.mode === "navigate" ? pageNetworkFirst(request) : fileCacheFirst(request));
});

async function savedPage() {
  return (
    (await caches.match("/index.html", { cacheName: CURRENT })) ||
    (await caches.match("/index.html")) ||
    (await caches.match("/")) ||
    Response.error()
  );
}

async function pageNetworkFirst(request) {
  const network = fetch(request).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  });
  // 타임아웃 뒤에 늦게 실패해도 unhandledrejection 이 나지 않게 미리 받아 둔다
  network.catch(() => undefined);
  let timer;
  try {
    return await Promise.race([
      network,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), PAGE_TIMEOUT_MS);
      })
    ]);
  } catch {
    return savedPage();
  } finally {
    clearTimeout(timer);
  }
}

async function fileCacheFirst(request) {
  const cached = await caches.match(request);
  return cached || fetch(request);
}
