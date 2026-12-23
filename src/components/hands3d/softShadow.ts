/** 고르게 퍼진 원판 위의 점들(반지름 1) */
const DISK = Array.from({ length: 12 }, (_, i) => {
  const radius = Math.sqrt((i + 0.5) / 12);
  const angle = i * 2.399963;
  return `vec2(${(Math.cos(angle) * radius).toFixed(4)}, ${(Math.sin(angle) * radius).toFixed(4)})`;
});

/** three.js 의 그림자 셰이더에서, 화소마다 표본의 방향을 돌리는 부분 */
const NOISY = /float phi = interleavedGradientNoise\([^;]*;\s*shadow = \([\s\S]*?\) \* 0\.2;/;

/**
 * three.js 는 그림자 가장자리를 부드럽게 하려고 화소마다 표본 다섯 개를 다른 방향으로 뿌린다.
 * 매끈한 피부에서는 그것이 천을 짠 듯한 점무늬로 보인다 → 자리를 정해 둔 표본 열두 개의 평균으로 바꾼다.
 * three.js 를 올려서 셰이더가 달라지면 바꾸지 않고 그대로 둔다(softShadow.test.ts 가 알려 준다).
 */
export function steadyShadows(chunk: string) {
  return chunk.replace(
    NOISY,
    `const vec2 disk[ ${DISK.length} ] = vec2[]( ${DISK.join(", ")} );
				shadow = 0.0;
				for ( int i = 0; i < ${DISK.length}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + disk[ i ] * radius, shadowCoord.z ) );
				shadow /= ${DISK.length}.0;`
  );
}
