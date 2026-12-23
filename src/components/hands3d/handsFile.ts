import fileUrl from "./hands3d.bin?url";

let pending: Promise<ArrayBuffer> | null = null;

/**
 * 손과 악기 자료 파일을 받는다. 한 번 받으면 무대를 닫았다 열어도 다시 받지 않는다.
 * 앱 본체에 두는 까닭: 3D 엔진(지연 로딩)을 받는 동안 이 파일도 함께 받기 시작하려고.
 */
export function fetchHandsFile() {
  if (!pending) {
    pending = fetch(fileUrl).then((response) => {
      if (!response.ok) throw new Error(`3D 자료를 받지 못했습니다(${response.status})`);
      return response.arrayBuffer();
    });
    pending.catch(() => {
      pending = null; // 실패하면 다음에 다시 받는다
    });
  }
  return pending;
}
