/** 무대의 시점. left 는 짚는 손, bow 는 활 잡은 손을 크게 본다 */
export type StageView = "both" | "left" | "bow" | "eye";

/** 시점 단추. 왼손잡이 보기에서는 악기를 거울처럼 뒤집으므로 짚는 손이 오른손이 된다 */
export function stageViews(leftHanded: boolean): ReadonlyArray<{ id: StageView; label: string }> {
  return [
    { id: "both", label: "양손" },
    { id: "left", label: fingeringHand(leftHanded) },
    { id: "bow", label: fingeringHand(!leftHanded) },
    { id: "eye", label: "내 눈" }
  ];
}

/** 줄을 짚는 손의 이름 */
export const fingeringHand = (leftHanded: boolean) => (leftHanded ? "오른손" : "왼손");
