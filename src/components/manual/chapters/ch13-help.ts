import { cta, fig, h, p, ul, type Chapter } from "../content";

export const chapter: Chapter = {
  id: "help",
  no: 13,
  title: "용어와 문제 해결",
  summary: "낯선 낱말 풀이와 자주 막히는 일",
  blocks: [
    p("마지막 장은 찾아보는 용도예요. 앱과 이 매뉴얼에 나오는 낱말을 모아 두었고, 자주 막히는 일의 해결 방법도 적어 두었어요."),

    h("악기 용어"),
    p("악기의 부위와 손가락 번호에 관한 말이에요."),
    fig("glossary-instrument"),

    h("음악 용어"),
    p("소리와 악보에 관한 말이에요."),
    fig("glossary-music"),

    h("자주 막히는 일"),
    p("빨간 글씨가 증상, 아래 글씨가 해결 방법이에요."),
    fig("troubleshooting"),

    h("더 찾아보려면"),
    ul(
      "화면 맨 위의 **그림 찾아보기** 탭에서 그림 이름으로 찾아가요.",
      "소리 문제는 [11장](chapter:sound), 마커에 적히는 글자는 [10장](chapter:options), 손가락 번호는 [3장](chapter:fingers)을 보세요.",
      "처음 화면으로 돌아가려면 [1장](chapter:start)의 '화면 구성'을 보세요."
    ),
    cta("탐색 모드로 돌아가기", { type: "mode", mode: "explore" })
  ]
};
