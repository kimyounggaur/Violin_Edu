"""바이올린 치수 모델(4/4, 현 길이 328mm = 앱의 violinData.ts 와 같은 값). 길이 단위 mm.

바이올린 좌표: 원점 = 너트 쪽 지판 윗면 가운데, +x = 브리지 쪽, +y = E현(높은 줄) 쪽, +z = 지판 윗면에서 위.
치수는 표준 4/4 값을 쓴 가정이다(실물 측정 아님). 앱과 맞춰야 하는 값은 현 길이와 반음 비율뿐이다.
"""
import numpy as np, torch

L = 328.0                                    # 현 길이(너트~브리지), 앱의 SCALE
STRINGS = ('G', 'D', 'A', 'E')
OPEN_MIDI = {'G': 55, 'D': 62, 'A': 69, 'E': 76}
SEMI = {'0': 0, 'L1': 1, '1': 2, 'L2': 3, '2': 4, '3': 5, 'H3': 6, '4': 7}   # 앱 FINGERS 의 semi
FINGER_OF = {'0': 0, 'L1': 1, '1': 1, 'L2': 2, '2': 2, '3': 3, 'H3': 3, '4': 4}
NUT_Y = {'G': -8.15, 'D': -2.72, 'A': 2.72, 'E': 8.15}        # 너트에서 줄 간격 16.3mm
BRIDGE_Y = {'G': -16.75, 'D': -5.58, 'A': 5.58, 'E': 16.75}   # 브리지에서 33.5mm
STR_R = {'G': 0.40, 'D': 0.34, 'A': 0.31, 'E': 0.13}          # 줄 반지름
H_NUT = {'G': 0.55, 'D': 0.50, 'A': 0.45, 'E': 0.35}          # 너트에서 줄 아래 틈
H_END = {'G': 5.5, 'D': 5.0, 'A': 4.2, 'E': 3.5}              # 지판 끝에서 줄 아래 틈
R_FB = 42.0                                  # 지판 윗면 곡률 반지름
FB_LEN, W0, W1, FB_EDGE = 270.0, 24.0, 42.0, 5.0             # 지판 길이, 너트 폭, 끝 폭, 옆면 두께
NECK_LEN = 130.0                             # 너트 ~ 몸통 위 가장자리
BODY_LEN = 356.0


def stop_x(semi):
    return L * (1 - 2 ** (-semi / 12))


def width(x):
    return W0 + (W1 - W0) * x / FB_LEN


def fb_z(y):
    y = torch.as_tensor(y) if isinstance(y, torch.Tensor) else y
    return (R_FB ** 2 - y ** 2) ** 0.5 - R_FB


def string_y(s, x):
    return NUT_Y[s] + (BRIDGE_Y[s] - NUT_Y[s]) * x / L


def string_open(s, x):
    """누르지 않은 줄의 중심 (x 는 스칼라나 배열)"""
    y = string_y(s, np.asarray(x, float))
    h = H_NUT[s] + (H_END[s] - H_NUT[s]) * np.asarray(x, float) / FB_LEN
    return np.stack([np.asarray(x, float) + 0 * y, y, fb_z(y) + STR_R[s] + h], -1)


def press_point(s, semi):
    """그 자리를 눌렀을 때 줄 중심이 놓이는 점(지판에 닿은 줄)"""
    x = stop_x(semi); y = string_y(s, x)
    return np.array([x, y, fb_z(y) + STR_R[s]])


BOW_X = 300.0                                 # 활이 닿는 자리: 브리지에서 28mm(지판 끝 270mm 와 브리지 328mm 사이)


def string_top(s, x=BOW_X, semi=0):
    """활 자리에서 줄 윗면의 점. semi > 0 이면 그 반음 자리를 누른 줄(누른 점과 브리지를 잇는 곧은 선)."""
    br = string_open(s, L)
    if semi:
        pp = press_point(s, semi); c = pp + (br - pp) * (x - pp[0]) / (L - pp[0])
    else:
        c = string_open(s, x)
    return np.array([x, c[1], c[2] + STR_R[s]])


def bow_slope(s, x=BOW_X):
    """그 줄만 긋는 활의 기울기 dz/dy (바이올린 좌표, y-z 평면). 가운데 두 줄은 양옆 줄과의 틈이 같아지는 각,
    바깥 두 줄은 같은 걸음만큼 더 기울인 각."""
    P = [string_top(t, x) for t in STRINGS]
    c = [(P[k + 1][2] - P[k][2]) / (P[k + 1][1] - P[k][1]) for k in range(3)]
    return {'G': (3 * c[0] - c[1]) / 2, 'D': (c[0] + c[1]) / 2, 'A': (c[1] + c[2]) / 2, 'E': (3 * c[2] - c[1]) / 2}[s]


def bow_clearance(s, x=BOW_X, semi=0, slope=None):
    """활털(곧은 선)이 줄 s 의 윗면에 닿아 있을 때 다른 줄 윗면과의 틈(mm). 다른 줄은 개방현으로 본다(가장 높은 상태)."""
    m = bow_slope(s, x) if slope is None else slope
    p = string_top(s, x, semi)
    return {t: float(p[2] + m * (string_top(t, x)[1] - p[1]) - string_top(t, x)[2]) for t in STRINGS if t != s}


def thickness(x):
    """지판 윗면 가운데 ~ 목 뒷면 (첫 포지션 18.5mm → 105mm 지점 21mm, 그 뒤는 굽으로 두꺼워짐)"""
    t = 18.1 + 0.0278 * x
    return t + torch.relu(x - 105.0) ** 2 * 0.045 if isinstance(x, torch.Tensor) else t + np.maximum(x - 105.0, 0) ** 2 * 0.045


def neck_sd(p):
    """목+지판 덩어리의 부호 거리 근사(mm, 바깥이 +). p: (...,3) torch. x 범위 밖은 끝 단면을 그대로 쓴다."""
    x = p[..., 0].clamp(-4.0, NECK_LEN); y, z = p[..., 1], p[..., 2]
    hw = width(x) / 2
    zs = fb_z(hw) - FB_EDGE                                   # 지판 아랫면 높이(음수)
    top = z - ((R_FB ** 2 - y.clamp(-R_FB * 0.9, R_FB * 0.9) ** 2) ** 0.5 - R_FB)   # 윗면 위쪽이면 +
    side = y.abs() - hw                                       # 옆면 바깥이면 +
    upper = torch.maximum(top, side)                          # 지판 부분(z >= zs)
    b = thickness(x) + zs                                     # 목 반타원 깊이
    k = ((y / hw) ** 2 + ((z - zs) / b) ** 2 + 1e-9) ** 0.5
    lower = (k - 1.0) * torch.minimum(hw, b)                  # 반타원 부분(z < zs)
    return torch.where(z >= zs, upper, lower)


# ----- 몸에 대한 악기 놓임: MHR 몸 좌표(cm, +X 왼쪽, +Y 위, +Z 앞) → 바이올린 좌표(mm) -----
def placement(azimuth=45.0, elevation=0.0, roll=30.0, chin=(5.5, 149.0, 8.5)):
    """스크롤이 몸 앞에서 왼쪽으로 azimuth 도, 위로 elevation 도, E현 쪽이 roll 도 내려간 자세.
    chin: 턱받침 윗면이 놓이는 몸 좌표(왼쪽 턱 밑, cm)."""
    az, el, ro = np.radians([azimuth, elevation, roll])
    d = np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)])     # 끝핀 → 스크롤
    ex = -d
    up = np.array([0.0, 1.0, 0.0])
    ey0 = np.cross(up, ex); ey0 /= np.linalg.norm(ey0)
    ez0 = np.cross(ex, ey0)
    ey = np.cos(ro) * ey0 - np.sin(ro) * ez0
    ez = np.cos(ro) * ez0 + np.sin(ro) * ey0
    R = np.stack([ex, ey, ez])                                 # 행 = 바이올린 축(몸 좌표)
    chin_v = np.array([445.0, -45.0, -23.0])                   # 턱받침 윗면의 바이올린 좌표(가정)
    origin = np.asarray(chin, float) - (chin_v / 10) @ R       # 너트 원점의 몸 좌표(cm)
    return R, origin


def to_violin(p_cm, R, origin):
    """몸 좌표(cm) → 바이올린 좌표(mm). torch/numpy 모두."""
    if isinstance(p_cm, torch.Tensor):
        return (p_cm - torch.as_tensor(origin, dtype=p_cm.dtype)) @ torch.as_tensor(R.T, dtype=p_cm.dtype) * 10
    return (p_cm - origin) @ R.T * 10


# ----- 그림용 메시 -----
def _loft(sections):
    """단면(각 (m,3)) 목록을 이어 붙인 닫힌 관 메시"""
    n, m = len(sections), len(sections[0])
    P = np.concatenate(sections)
    F = []
    for i in range(n - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            c, d = a + m, b + m
            F += [[a, b, c], [b, d, c]]
    for i, flip in ((0, True), (n - 1, False)):                # 끝 막기
        c = len(P); P = np.vstack([P, sections[i].mean(0)])
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            F.append([c, a, b] if flip else [c, b, a])
    return P, np.array(F)


def fingerboard_mesh(n=28, m=14):
    secs = []
    for x in np.linspace(0, FB_LEN, n):
        hw = width(x) / 2; ys = np.linspace(-hw, hw, m)
        top = np.stack([np.full(m, x), ys, fb_z(ys)], 1)
        zb = fb_z(hw) - FB_EDGE
        bot = np.stack([np.full(m, x), ys[::-1], np.full(m, zb)], 1)
        secs.append(np.vstack([top, bot]))
    return _loft(secs)


def neck_mesh(n=26, m=18):
    secs = []
    for x in np.linspace(-4, NECK_LEN + 6, n):
        xc = np.clip(x, 0, NECK_LEN); hw = width(xc) / 2 - 0.3; zs = fb_z(hw) - FB_EDGE; b = float(thickness(xc)) + zs
        t = np.linspace(0, np.pi, m)
        arc = np.stack([np.full(m, x), -hw * np.cos(t), zs - b * np.sin(t)], 1)
        secs.append(arc)
    return _loft(secs)


def box(lo, hi):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    P = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    return P, F


def pegbox_mesh():
    secs = []
    for x, hw, top, dep in ((-5, 12.0, 0.6, 19.5), (-30, 11.2, -0.5, 20.5), (-62, 10.0, -1.5, 21), (-78, 9.0, -3, 19)):
        secs.append(np.array([[x, -hw, top], [x, hw, top], [x, hw, top - dep * 0.7], [x, hw * 0.55, top - dep], [x, -hw * 0.55, top - dep], [x, -hw, top - dep * 0.7]]))
    P, F = _loft(secs[::-1])
    return P, F


def scroll_mesh(n=20):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    secs = [np.stack([-92 + 13 * np.cos(t), np.full(n, y), -9 + 13 * np.sin(t)], 1) for y in (-9.5, 9.5)]
    return _loft(secs)


def pegs():
    out = []
    for x, side in ((-18, 1), (-34, -1), (-50, 1), (-66, -1)):          # 줄감개 4개(좌우 번갈아)
        out.append(dict(a=[x, -side * 14, -9], b=[x, side * 38, -9], r=3.2, color=0x2b2420, roughness=0.5, metalness=0.0))
    return out


_BK = np.array([0, 2, 7, 20, 42, 65, 92, 115, 138, 158, 178, 200, 222, 250, 285, 318, 340, 351, 355, 356.0])
_BW = np.array([0, 17, 33, 58, 77, 84, 80, 69, 58.5, 55.5, 56.5, 62, 78, 97, 104, 94, 67, 39, 17, 0.0])


def body_halfwidth(t):
    """몸통 윤곽의 반폭(mm, 그림용 어림): 윗배 168 / 허리 111 / 아랫배 208mm. 조각마다 매끄럽게 잇는다."""
    t = np.asarray(t, float); i = np.clip(np.searchsorted(_BK, t) - 1, 0, len(_BK) - 2)
    h = _BK[i + 1] - _BK[i]; u = (t - _BK[i]) / h
    d = np.gradient(_BW, _BK); d[0], d[-1] = 12.0, -12.0                      # 양 끝은 둥글게 닫힌다
    h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    return np.maximum(h00 * _BW[i] + h10 * h * d[i] + h01 * _BW[i + 1] + h11 * h * d[i + 1], 0.0)


def body_mesh(n=84, tilt=8.3):
    """몸통(윗판 아치 포함, 그림용). 목 뿌리에서 지판 윗면보다 13mm 아래, 브리지 쪽으로 tilt 도 더 내려간다.
    tilt 8.3도: 브리지 자리(몸통 위 가장자리에서 약 198mm)에서 윗판 가운데가 지판 윗면의 연장선보다 27mm 아래(표준값 가정)."""
    ts = BODY_LEN * (0.5 - 0.5 * np.cos(np.linspace(0.02, np.pi - 0.02, n))); m = 15          # 양 끝을 촘촘하게
    top, bot = [], []
    for t in ts:
        hw = float(body_halfwidth(t)); ys = np.linspace(-hw, hw, m)
        base = -13.0 - np.tan(np.radians(tilt)) * t
        arch = 15.0 * np.clip(1 - ((t - 190) / 185) ** 2, 0, 1) * np.clip(1 - (ys / max(hw, 1)) ** 2, 0, 1) ** 0.8
        top.append(np.stack([np.full(m, NECK_LEN + t), ys, base + arch], 1))
        bot.append(np.stack([np.full(m, NECK_LEN + t), ys[::-1], np.full(m, base - 31.0) - 0 * ys], 1))
    return _loft([np.vstack([a, b]) for a, b in zip(top, bot)])


def body_top_z(x, y=0.0, tilt=8.3):
    t = x - NECK_LEN; hw = float(body_halfwidth(t))
    return -13.0 - np.tan(np.radians(tilt)) * t + 15.0 * np.clip(1 - ((t - 190) / 185) ** 2, 0, 1) * np.clip(1 - (y / max(hw, 1)) ** 2, 0, 1) ** 0.8


def scene_parts(pressed=None, sounding=None):
    """그림용 부품. pressed = {'A': 4} 처럼 줄마다 누른 반음 수를 주면 그 줄을 지판에 닿게 꺾어 그린다. sounding = 소리 나는 줄(눈에 띄게 칠함)."""
    meshes, tubes = [], []
    P, F = fingerboard_mesh(); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0x1f1b19, roughness=0.42))
    P, F = neck_mesh(); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0xb9783f, roughness=0.5))
    P, F = box([-5.2, -12.1, -6.5], [0, 12.1, 1.2]); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0x15110f, roughness=0.5))
    P, F = pegbox_mesh(); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0xa96a35, roughness=0.5))
    P, F = scroll_mesh(); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0xa96a35, roughness=0.5))
    P, F = body_mesh(); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0xb5672d, roughness=0.38))
    bz = body_top_z(L)
    P, F = box([L - 1.2, -20.5, bz - 1], [L + 1.2, 20.5, float(string_open('G', L)[2]) - 0.5]); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0xd9c39a, roughness=0.6))
    P, F = box([L + 55, -17, body_top_z(L + 55) + 6], [L + 150, 17, body_top_z(L + 150) + 14]); meshes.append(dict(doubleSide=True, positions=P, indices=F, color=0x17120f, roughness=0.45))
    tubes += pegs()
    for s in STRINGS:
        nut = string_open(s, 0.0); br = string_open(s, L)
        col = dict(color=0xd8d8d8, roughness=0.3, metalness=0.8)
        hot = dict(color=0xf59e0b, roughness=0.35, metalness=0.3) if s == sounding else col
        rr = max(STR_R[s], 0.42) if s == sounding else STR_R[s]
        if pressed and s in pressed and pressed[s] > 0:
            pp = press_point(s, pressed[s])
            tubes.append(dict(a=nut.tolist(), b=pp.tolist(), r=STR_R[s], **col)); tubes.append(dict(a=pp.tolist(), b=br.tolist(), r=rr, **hot))
        else:
            tubes.append(dict(a=nut.tolist(), b=br.tolist(), r=rr, **hot))
        tubes.append(dict(a=br.tolist(), b=[L + 58, BRIDGE_Y[s] * 0.75, body_top_z(L + 58) + 12], r=STR_R[s], **col))
        tubes.append(dict(a=nut.tolist(), b=[-18 - 16 * STRINGS.index(s), NUT_Y[s] * 0.5, -6], r=STR_R[s], **col))
    for m in meshes:
        m['positions'] = np.round(m['positions'], 2).ravel().tolist(); m['indices'] = np.asarray(m['indices']).ravel().tolist()
    return meshes, tubes


if __name__ == '__main__':
    for lab, semi in SEMI.items():
        print(lab, round(stop_x(semi), 1), [np.round(press_point(s, semi), 2).tolist() for s in STRINGS][2])
    R, o = placement(); print('원점(몸 좌표 cm)', o.round(1)); print(R.round(3))
    p = torch.tensor([[40.0, 0.0, 5.0], [40.0, 0.0, -3.0], [40.0, 20.0, -5.0], [40.0, -13.3, -8.0], [40.0, 0.0, -25.0], [40.0, 0.0, -19.0]])
    print('sd', neck_sd(p).numpy().round(2), 'w(40)', width(40.0), 'thick', thickness(40.0))
