# 온라인 매뉴얼

앱 맨 위 머리줄의 **매뉴얼** 버튼(휴대폰처럼 좁은 화면에서는 책 모양 아이콘만 보여요)으로 여는 설명서예요.
14개 장과 설명 삽화 89장으로 되어 있어요. 삽화는 코드로 그린 SVG이거나 앱 화면을 그대로 본뜬 HTML이고, 10장(3D 손 보기)만 앱의 3D 장면을 찍은 그림(webp 11장, 약 100KB)을 함께 써요.

## 열고 찾아가기

| 하는 일 | 방법 |
| --- | --- |
| 열기 | 머리줄의 **매뉴얼** 버튼 |
| 장 고르기 | 좁은 화면: **차례 열기** 서랍 · 넓은 화면(너비 860px 이상): 왼쪽 차례 |
| 그림으로 찾기 | 차례의 **그림 찾아보기** 탭(89장, 번호 "그림 3-2" 형식) |
| 앞뒤 장 | 장 맨 아래 **이전 장 / 다음 장** (마지막 장은 **앱으로 돌아가기**) |
| 앱 화면으로 이어 가기 | 장 끝의 버튼(예: "퀴즈 모드로 가기", "설정 열어 보기") — 매뉴얼을 닫고 그 화면을 열어요 |
| 닫기 | **닫기** 버튼 · `Esc` · 휴대폰/브라우저의 **뒤로 가기** |

### 주소로 바로 열기

| 주소 | 열리는 곳 |
| --- | --- |
| `/#manual` | 1장 |
| `/#manual/<장 id>` | 그 장 (예: `/#manual/quiz`) |
| `/#manual/<장 id>/<그림 id>` | 그 장의 그림 위치로 이동해 잠깐 강조 (예: `/#manual/fingers/finger-colors`) |

모르는 장·그림은 가까운 곳으로 바로잡아요. 매뉴얼을 열면 뒤로 가기 기록이 한 칸 생기고, 장을 옮길 때는 기록을 쌓지 않아요(그래서 뒤로 가기 한 번이면 앱으로 돌아와요).

장 id: `start` `board` `fingers` `map` `notes` `explore` `solfege` `quiz` `song` `hands` `options` `sound` `basics` `help`

## 구성

```
src/components/manual/
  ManualButton.tsx     머리줄 버튼(미리 불러오기 신호 포함)
  ManualHost.tsx       버튼이 눌릴 때만 매뉴얼 창을 불러오는 연결부(오류·재시도 처리)
  ManualDialog.tsx     창 본체: 포커스 가두기, 뒤쪽 앱 비활성화, 차례 서랍
  Toc.tsx              차례 / 그림 찾아보기
  Article.tsx          장 본문 그리기
  useManualRoute.ts    #manual 주소 ↔ 열림 상태
  content.ts           본문 데이터 형식과 쓰기 도우미
  format.tsx           본문 속 **굵게**, [글자](chapter:id), [글자](fig:id), [글자](file:주소)
  chapters/chNN-*.ts   장별 본문(14개)
  figures/fNN-*.tsx    장별 삽화(14개 묶음)
  figures/hands3d/      10장에 쓰는 3D 그림(webp)
  figures/kit.tsx      삽화 공용 부품(Svg, T, Marker, MiniBoard, Staff …)
  manual.css           매뉴얼 전용 스타일
```

매뉴얼 창은 처음 화면의 주 파일에 들어 있지 않아요. 버튼에 손이 닿거나 눌릴 때 `ManualDialog-*.js` 조각을 따로 받아 오고, 서비스 워커가 빌드 때 이 조각도 함께 미리 받아 두어서 한 번 앱을 연 뒤에는 인터넷이 없어도 열려요.

## 글 쓰기

장 하나는 `chapters/chNN-*.ts` 파일 하나이고, `content.ts`의 도우미로 블록을 늘어놓아요.

```ts
import { cta, fig, h, p, tip, type Chapter } from "../content";

export const chapter: Chapter = {
  id: "quiz",
  no: 8,
  title: "퀴즈 모드",
  summary: "열 문제로 실력 확인하기",
  mode: "quiz", // 앱이 이 모드일 때 "지금 화면" 안내가 이 장으로 이어 줘요
  blocks: [
    p("퀴즈는 열 문제로 실력을 확인하는 모드예요."),
    h("열 문제의 흐름"),
    fig("quiz-flow"),
    p("**난이도**는 [4장](chapter:map)의 자리 이름과 함께 보면 쉬워요."),
    tip("난이도를 바꾸면 퀴즈가 새로 시작돼요."),
    cta("퀴즈 모드로 가기", { type: "mode", mode: "quiz" })
  ]
};
```

- 블록: `h`(작은 제목) `p`(문단) `ul` `ol` `fig`(삽화) `tip` `warn` `teacher`(선생님과 함께 확인할 것) `cta`(앱 버튼)
- 문단 안 표기: `**굵게**`, `[글자](chapter:장id)`, `[글자](fig:삽화id)`, `[글자](file:주소)`(앱과 함께 나가는 `public-safe/`의 파일을 새 창으로 열어요)
- 그림 번호("그림 8-2")는 본문에 놓인 순서대로 자동으로 붙어요. 순서를 바꾸면 번호도 따라 바뀌어요.
- 새 장을 추가하려면 `chapters/index.ts`의 `CHAPTERS`(장 번호 = 배열 순서)와 `PARTS`(차례 묶음)에 넣어 주세요. 빠뜨리면 `content.test.ts`가 알려 줘요.

## 삽화 만들기

`figures/fNN-*.tsx`의 `figures` 배열에 `FigureDef`를 더하고, 본문에서 `fig("id")`로 불러요.

- `kind: "svg"` — 가로 **320**을 기준으로 그려요(`<Svg h={높이}>`). 글자는 `T` 컴포넌트로 쓰고, 색은 `mf-fill-*` / `mf-stk-*` 클래스와 `cls`/`bg` 이름을 써요(라이트·다크 모드를 자동으로 따라가요).
- `kind: "ui"` — 앱 화면을 그대로 본뜬 HTML이에요. `Ui` 안에 넣으면 눌리지도 읽히지도 않는(`inert`·`aria-hidden`) 그림이 돼요.
- 3D 그림(`f10-hands.tsx`의 `Shot`) — 바탕이 늘 밝은 사진이라, 그 위에 놓는 글자와 선은 테마를 따라 바뀌지 않는 고정색을 써요. 손이나 악기의 모습을 바꿨으면 `tools/hands3d/shots.mjs`로 다시 찍어요.
- 번호 배지(`Pin`)는 앱 화면 복제 안에 들어가는 `span`이라 앱 CSS의 영향을 받기 쉬워요. `manual.css`의 `.mf-ui .mf-pinwrap > .mf-pin`이 이를 막고, `e2e/manual.spec.ts`가 모든 배지의 글자 크기·색·여백을 확인해요. 앱 CSS에 새 `span` 규칙을 넣었다면 이 시험이 알려 줘요.
- `title`(굵은 제목), `caption`(설명 한두 문장), `alt`(눈으로 볼 수 없는 사람을 위한 설명)은 모두 써야 해요. 번호 배지(1·2·3)가 있으면 `legend`에 뜻을 적어요.

### 삽화가 지켜야 하는 것 — `figures.test.tsx`가 자동으로 확인해요

- 89장 모두 오류 없이 그려지고, SVG는 `viewBox="0 0 320 높이"`·`aria-hidden`이며 `id`가 겹치지 않아요.
- 설명 글자는 **11 이상**이고, 어느 글자도 그림 밖으로 나가거나 `fit`(오른쪽 한계)을 넘지 않아요. (글자 폭은 휴리스틱으로 재서 안전 여유를 둬요. 작은 글자를 넣고 싶으면 글을 줄이거나 두 줄로 나누세요.)
- 글자와 배경의 명암비가 라이트·다크 모두 **4.5:1 이상**이에요.

브라우저에서 실제로 확인하는 시험(`e2e/manual.spec.ts`)은 14개 장을 끝까지 넘겨 가며 라이트·다크 모두에서 그림이 본문 폭 안에 놓이고 글자가 그림 밖으로 나가지 않는지 재요.

## 시험

| 시험 | 확인하는 것 |
| --- | --- |
| `content.test.ts` | 장·그림 연결(모든 그림이 한 번씩 정확히 놓임), 링크 대상, 번호 |
| `figures.test.tsx` | 위의 삽화 규칙 |
| `useManualRoute.test.ts` | 주소 해석, 열기/이동/닫기 때의 기록 처리 |
| `ManualDialog.test.tsx` | 접근성(역할·이름·포커스·`Esc`·Tab 가두기), 차례, 이전/다음, 앱 버튼 |
| `App.test.tsx` | 머리줄 버튼 위치, 열기·닫기, 주소로 열기, 앱 버튼 연동 |
| `e2e/manual.spec.ts` | 4가지 화면 크기에서 머리줄 겹침·잘림·44px, 열기·닫기·뒤로 가기, 89장 배치, 다크 모드, 주소 이동, 앱과 이어지기, 오프라인, 파일 분리 |

```bash
npx vitest run src/components/manual src/App.test.tsx
PW_CHANNEL=chrome npx playwright test e2e/manual.spec.ts
```

## 알아둘 점

- 실제 휴대폰(iPhone·Android)에서의 확인, 그리고 10장(3D 손)과 13장(기초 자세·활 등)처럼 선생님 감수가 필요한 내용은 사람이 따로 확인해야 해요.
- 삽화는 가로 320 기준으로 그려서 화면 폭에 맞춰 같은 비율로 늘고 줄어요(그림 폭은 최대 520px). 그래서 가장 작은 글자(11)는 폭 360px 휴대폰에서 약 10.5px, 390px에서 약 11.6px, 320px 화면에서 약 9.4px, 태블릿·PC에서 약 17.9px로 보여요. 작은 휴대폰에서 더 읽기 편하게 하려면 글을 줄이거나 두 줄로 나누는 쪽이 낫고, 삽화를 새로 그릴 때 글자 크기를 11보다 키우는 걸 권해요.
- 매뉴얼을 열어 두면 뒤쪽 앱은 `inert`가 되어 키보드·보조기기가 닿지 않아요. 닫으면 원래 눌렀던 버튼으로 포커스가 돌아와요.
