import { ShaderChunk } from "three";
import { describe, expect, it } from "vitest";
import { steadyShadows } from "./softShadow";

describe("부드러운 그림자", () => {
  it("지금 쓰는 three.js 의 그림자 셰이더에서 점무늬를 만드는 부분이 바뀐다", () => {
    const original = ShaderChunk.shadowmap_pars_fragment;
    const steady = steadyShadows(original);
    expect(steady).not.toBe(original);
    const getShadow = steady.slice(steady.indexOf("float getShadow("), steady.indexOf("SHADOWMAP_TYPE_VSM"));
    expect(getShadow).not.toContain("interleavedGradientNoise");
    expect(getShadow).toContain("disk[ i ]");
  });

  it("모르는 셰이더는 건드리지 않는다", () => {
    expect(steadyShadows("void main() {}")).toBe("void main() {}");
  });
});
