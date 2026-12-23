# 3D 양손 자료 만들기

앱의 "3D 손"이 읽는 `src/components/hands3d/hands3d.bin`을 만드는 도구예요. 앱을 빌드하거나 배포할 때는 쓰지 않아요.
자세를 손으로 잡아 저장한 것이 아니라, **악기 치수와 연주 규칙에서 계산**해요. 그래서 손 모델이나 규칙을 바꾸면 다시 계산하면 돼요.

> 자세와 활 쓰는 규칙은 아직 바이올린 선생님의 확인을 받지 않은 기본값이에요. 바꿀 곳은 아래 "규칙을 바꾸려면"에 있어요.

## 무엇이 들어 있나

| 파일 | 하는 일 |
| --- | --- |
| `violin.py` `bow.py` | 악기와 활의 치수(4/4 표준값 가정, 실측 아님), 줄 위의 접촉점, 줄마다의 활 기울기 |
| `violin_model.py` | 화면에 보이는 바이올린의 겉모습 |
| `crop.py` `hand.py` | 받아 온 사람 모델(MHR)에서 팔만 잘라 쓰고, 손끝 같은 기준점을 고른다 |
| `solve.py` `skel.py` `frames.py` `polish_frames.py` | 줄마다의 손 틀(네 손가락을 모두 내려놓은 자세)을 푼다 |
| `notes.py` `chromatic.py` | 손 틀에서 기본 20자리와 반음 12자리를 만든다 |
| `bowhold.py` `grip.py` `bowstroke.py` | 활 잡은 손, 활 위에서 손이 움직이는 모양, 네 줄을 긋는 오른팔 |
| `export_app.py` | 앱이 읽는 파일로 묶는다 |
| `check_overlap.py` `check_model.py` `play_check.py` | 손가락끼리, 팔과 악기, 이어 붙인 움직임을 잰다 |
| `results/*.json` | 계산 결과(관절 값과 검사값). 이것이 있으면 처음부터 다시 풀지 않아도 된다 |

길이는 mm, 좌표는 바이올린 좌표예요. 원점은 너트 쪽 지판 윗면 가운데, +x는 브리지 쪽, +y는 E현 쪽, +z는 지판 위예요. 현 길이 328mm와 자리 위치는 앱의 `src/lib/music/violinData.ts`와 같은 식이고, `src/lib/hands3d/asset.test.ts`가 둘이 같은지 확인해요.

## 준비

```bash
cd tools/hands3d
pip install torch numpy scipy trimesh rtree shapely mapbox-earcut
pip install mhr --no-deps && mhr-download-assets --lod 1   # 받은 rig.npz, lod1.npz, LICENSE.txt 를 assets/ 에 둔다(약 670MB)
python3 crop.py && python3 crop.py r                       # 팔만 잘라 mhr_arm/, mhr_arm_r/ 에
```

`assets/`와 `mhr_arm*/`은 저장소에 담지 않아요.

## 만들기

```bash
python3 export_app.py        # results/ 의 자세로 hands3d.bin 을 만든다(1분 안쪽). 끝에 오차와 크기가 나온다
npx vitest run src/lib/hands3d   # 저장소 맨 위에서: 자리, 접촉, 활 높이, 연주 엔진 확인
```

자세까지 다시 풀 때는 이 순서예요(CPU 2코어에서 모두 10분쯤).

```bash
python3 frames.py && python3 polish_frames.py   # 줄마다의 손 틀
python3 notes.py && python3 check_overlap.py --save
python3 chromatic.py
python3 bowhold.py && python3 grip.py && python3 bowstroke.py
python3 export_app.py && python3 check_model.py && python3 play_check.py
```

같은 `results/`로 만들면 언제나 같은 파일이 나와요.

## 지금 자료의 정확도

| 잰 것 | 가장 나쁜 값 |
| --- | --- |
| 누른 손끝과 줄 자리의 차이 | 0.20mm |
| 활 잡은 손끝과 활 사이의 틈(자세 사이를 이은 움직임 포함) | 0.75mm |
| 줄인 자료로 만든 손과 원래 계산의 차이 | 손끝 0.10mm, 손 0.96mm, 팔 3.0mm |
| 왼팔 / 오른팔과 악기 몸통 사이 | 3.2mm / 9.7mm(파고든 곳 없음) |

활털 650mm 가운데 G·D·A현은 50~525mm, E현은 125~525mm까지 곧게 그을 수 있어요. 앱은 140~500mm만 써요.

## 규칙을 바꾸려면

| 바꿀 것 | 어디서 |
| --- | --- |
| 낮은 번호 손가락도 함께 내려놓기(지금: 내려놓음), 든 손가락 높이(지금: 10mm) | `notes.py`, `solve.py`의 `HOVER` → 다시 풀기 |
| 활 잡는 모양 | `bowhold.py`의 접촉점 → 다시 풀기 |
| 내림활로 시작해 번갈아 긋기, 한 박에 18cm | `src/lib/hands3d/bowing.ts`(다시 풀 필요 없음) |
| 손가락이 소리보다 먼저 내려앉는 때, 줄을 바꾸는 시간 | `src/lib/hands3d/motion.ts` 맨 위의 상수(다시 풀 필요 없음) |

## 사용권

팔 메시와 관절은 Meta의 [Momentum Human Rig(MHR)](https://github.com/facebookresearch/MHR) v1.2.2, Apache License 2.0에서 가져와 자르고 자세를 바꾼 것이에요. 바이올린과 활은 이 저장소에서 치수대로 새로 만들었어요. 앱과 함께 나가는 사용권 전문은 `public-safe/licenses/3d-hands.txt`에 있어요.
