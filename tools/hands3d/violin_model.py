"""앱에 보이는 바이올린의 겉모습(mm, 바이올린 좌표). 손이 닿는 곳(지판·목·줄·브리지 높이)은 violin.py 의 치수를 그대로 쓴다.

바이올린 좌표: 원점 = 너트 쪽 지판 윗면 가운데, +x = 브리지 쪽, +y = E현 쪽, +z = 지판 윗면에서 위.
parts() 는 [(이름, 정점(n,3), 면(m,3), 색, 거칠기, 금속성, 정점 색 또는 None)] 을 돌려준다.
모서리가 각진 곳은 정점을 나눠 두어 법선을 부드럽게 계산해도 뭉개지지 않는다.

치수는 표준 4/4 값을 가정한 것이고 실측이 아니다.
"""
import numpy as np
import mapbox_earcut as earcut
from shapely.geometry import Polygon
import violin as vn

L, NECK, BODY = vn.L, vn.NECK_LEN, vn.BODY_LEN
TILT = np.tan(np.radians(8.3))
PLATE_T, RIB_H, OVERHANG = 3.6, 28.0, 2.6          # 윗판·뒤판 가장자리 두께, 옆판 높이, 판이 옆판 밖으로 나온 폭
ARCH_TOP, ARCH_BACK = 15.0, 14.0

VARNISH, VARNISH_DARK = np.array([0xC6, 0x74, 0x2E]) / 255, np.array([0x7C, 0x36, 0x15]) / 255
EBONY, MAPLE, METAL = 0x1B1715, 0xB4702F, 0xC9CDD3

# ----- 몸통 윤곽: 자리 t(위 가장자리에서 잰 거리)와 반폭. 모서리(corner) 두 곳은 뾰족하게 -----
_OUT = [(0, 0), (1.2, 14), (4, 26), (10, 41), (20, 54.5), (34, 67.5), (50, 77.6), (68, 83), (86, 82), (102, 77), (115, 72.2), (122.5, 73), (129, 77.6),
        (131.2, 74.6), (134.5, 68.5), (140, 62.3), (148, 57.6), (158, 55.6), (168, 55.5), (180, 57.6), (192, 62.4), (202, 69.6), (209, 78), (213.5, 86.5), (217, 94.2),
        (220.5, 93.2), (227, 90.6), (238, 92.2), (252, 98), (268, 102.8), (285, 104), (302, 101.6), (317, 95), (330, 84), (340, 69.8), (347.5, 52.5), (352.5, 34), (355.2, 15.5), (356, 0)]
CORNERS = (129.0, 217.0)


def _outline(n_seg=4):
    """윤곽을 모서리 사이 조각마다 매끄럽게(단조 3차 보간) 잇고, 매끄러운 순서대로 (t, 반폭) 을 낸다."""
    P = np.array(_OUT, float); cut = [0] + [int(np.where(P[:, 0] == c)[0][0]) for c in CORNERS] + [len(P) - 1]
    out = []
    for a, b in zip(cut[:-1], cut[1:]):
        Q = P[a:b + 1]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        u = np.concatenate([np.linspace(s[i], s[i + 1], n_seg, endpoint=False) for i in range(len(s) - 1)] + [[s[-1]]])
        d = np.gradient(Q, s, axis=0, edge_order=1)                     # 호 길이로 잰 접선(끝은 한쪽 차분)
        k = np.clip(np.searchsorted(s, u, side='right') - 1, 0, len(s) - 2); h = s[k + 1] - s[k]; x = (u - s[k]) / h
        h00, h10, h01, h11 = 2 * x ** 3 - 3 * x ** 2 + 1, x ** 3 - 2 * x ** 2 + x, -2 * x ** 3 + 3 * x ** 2, x ** 3 - x ** 2
        C = h00[:, None] * Q[k] + (h10 * h)[:, None] * d[k] + h01[:, None] * Q[k + 1] + (h11 * h)[:, None] * d[k + 1]
        out.append(C if not out else C[1:])
    C = np.vstack(out); C[:, 1] = np.maximum(C[:, 1], 0); C[0] = (0, 0); C[-1] = (BODY, 0)
    return C


OUTLINE = _outline()


def half(t):
    """반폭 h(t). 윤곽은 t 의 함수로 봐도 되는 모양이다(모서리에서 t 가 되돌아가지 않게 정리)."""
    T, H = OUTLINE[:, 0].copy(), OUTLINE[:, 1]
    T = np.maximum.accumulate(T) + np.arange(len(T)) * 1e-9
    return np.interp(t, T, H)


def base(t):
    """몸통 판의 바탕 평면 높이(지판 연장선보다 13mm 아래에서 시작해 브리지 쪽으로 8.3도 내려간다)"""
    return -13.0 - TILT * np.asarray(t, float)


_TT = np.linspace(-60, BODY + 60, 953); _HH = half(np.clip(_TT, 0, BODY)); _k = np.exp(-0.5 * (np.arange(-60, 61) * (_TT[1] - _TT[0]) / 13.0) ** 2)
_HS = np.minimum(np.convolve(np.pad(_HH, 60, mode='edge'), _k / _k.sum(), mode='valid'), _HH + 2.0)
half_soft = lambda t: np.interp(t, _TT, _HS)            # 모서리를 둥글린 반폭(아치 모양에만 쓴다)


def _arch(t, y, amp):
    h = np.maximum(half_soft(t), 1.0); s = np.clip(np.abs(y) / h, 0, 1)
    along = np.clip(1 - np.abs((np.asarray(t, float) - 186) / 186) ** 2.6, 0, 1)
    return amp * along * np.cos(np.pi / 2 * s) ** 1.25


def top_z(x, y=0.0):
    """윗판 겉면 높이"""
    t = np.asarray(x, float) - NECK
    return base(t) + _arch(t, y, ARCH_TOP)


def back_z(x, y=0.0):
    t = np.asarray(x, float) - NECK
    return base(t) - 2 * PLATE_T - RIB_H - _arch(t, y, ARCH_BACK)


# ----- 메시 도구 -----
def _tri(rings, holes=()):
    """2차원 다각형(구멍 포함)을 삼각형으로"""
    P = np.vstack([np.asarray(r, float) for r in rings]); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    return P, earcut.triangulate_float64(P, ends).reshape(-1, 3).astype(int)


def _strip(A, B, closed=False):
    """점 줄 A, B 를 잇는 띠"""
    n = len(A); P = np.vstack([A, B]); F = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        F += [[i, j, n + i], [j, n + j, n + i]]
    return P, np.array(F)


def _join(items):
    P, F, C, k = [], [], [], 0
    for it in items:
        p, f = it[0], it[1]
        P.append(p); F.append(np.asarray(f) + k); k += len(p)
        if len(it) > 2: C.append(it[2])
    return (np.vstack(P), np.vstack(F), np.vstack(C)) if C else (np.vstack(P), np.vstack(F))


def _flip(P, F):
    return P, np.asarray(F)[:, ::-1]


def crease(P, F, angle=38.0, C=None):
    """면 사이 각이 angle 보다 크면 정점을 나눈다(법선이 뭉개지지 않게)."""
    F = np.asarray(F); n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ln = np.linalg.norm(n, axis=1); ok = ln > 1e-9
    F, n = F[ok], n[ok] / ln[ok, None]; cos = np.cos(np.radians(angle))
    q = np.round(P, 4); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel()      # 자리가 같은 정점은 한 점으로 보고 다시 나눈다
    corner = {}
    for fi, tri in enumerate(F):
        for k in range(3): corner.setdefault(inv[tri[k]], []).append((fi, k))
    outP, outC = [], []; outF = np.zeros_like(F)
    for v, cs in corner.items():
        groups = []
        for fi, k in cs:
            for g in groups:
                if any(n[fi] @ n[gi] > cos for gi, _ in g): g.append((fi, k)); break
            else: groups.append([(fi, k)])
        for g in groups:
            idx = len(outP); fi0, k0 = g[0]; outP.append(P[F[fi0][k0]])
            if C is not None: outC.append(C[F[fi0][k0]])
            for fi, k in g: outF[fi][k] = idx
    return (np.array(outP), outF, np.array(outC)) if C is not None else (np.array(outP), outF)


def outward(P, F):
    """닫힌 메시의 면이 바깥을 보게(부피가 음수면 뒤집는다)"""
    F = np.asarray(F); c = P.mean(0); a, b, d = P[F[:, 0]] - c, P[F[:, 1]] - c, P[F[:, 2]] - c
    return P, (F if np.einsum('ij,ij->', a, np.cross(b, d)) > 0 else F[:, ::-1])


def loft(sections):
    return outward(*vn._loft([np.asarray(s, float) for s in sections]))


def lathe(axis_a, axis_b, profile, n=16):
    """축 a→b 를 따라 (자리 0~1, 반지름) 을 돌려 만든 둥근 부품"""
    a, b = np.asarray(axis_a, float), np.asarray(axis_b, float); d = b - a; ln = np.linalg.norm(d); d /= ln
    e = np.array([0.0, 0, 1]) if abs(d[2]) < 0.9 else np.array([1.0, 0, 0]); u = np.cross(d, e); u /= np.linalg.norm(u); v = np.cross(d, u)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return loft([a + d * ln * s + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v) for s, r in profile])


# ----- 몸통 -----
def _varnish(t, y):
    """가장자리로 갈수록 짙어지는 바니시 색"""
    d = np.maximum(half(t) - np.abs(y), 0); d = np.minimum(d, np.minimum(t + 6, BODY - t + 6))
    k = np.exp(-(d / 17.0) ** 1.35)[:, None]
    return VARNISH * (1 - k) + VARNISH_DARK * k


def _plate(top=True, m=15):
    """판의 겉면(가운데가 볼록)과 가장자리 두께, 옆판까지 이어지는 턱"""
    T = OUTLINE[:, 0]; H = OUTLINE[:, 1]; keep = np.r_[True, np.diff(np.maximum.accumulate(T)) > 1e-6]; T, H = T[keep], H[keep]
    s = np.sin(np.linspace(-np.pi / 2, np.pi / 2, m)); zf = top_z if top else back_z
    rows = [np.stack([np.full(m, NECK + t), h * s, zf(NECK + t, h * s)], 1) for t, h in zip(T, H)]
    n = len(rows); P = np.vstack(rows); F = []
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            F += [[a, a + m, a + 1], [a + 1, a + m, a + m + 1]] if top else [[a, a + 1, a + m], [a + 1, a + m + 1, a + m]]
    F = np.array(F); C = _varnish(np.repeat(T, m), P[:, 1])
    ring = np.vstack([np.stack([T, H], 1), np.stack([T[::-1], -H[::-1]], 1)[1:-1]])                         # 윤곽 한 바퀴(+y 쪽을 내려갔다가 −y 쪽으로 돌아온다)
    e = np.roll(ring, -1, 0) - np.roll(ring, 1, 0); e /= np.linalg.norm(e, axis=1, keepdims=True) + 1e-12
    nrm = np.stack([e[:, 1], -e[:, 0]], 1)                                                                 # 안쪽
    if (nrm * (np.array([BODY / 2, 0]) - ring)).sum() < 0: nrm = -nrm
    inn = ring + nrm * OVERHANG
    z0 = base(ring[:, 0]) if top else base(ring[:, 0]) - 2 * PLATE_T - RIB_H                                # 겉면 가장자리
    z1 = z0 - PLATE_T if top else z0 + PLATE_T                                                              # 옆판 쪽 면
    lift = lambda xy, z: np.stack([NECK + xy[:, 0], xy[:, 1], z], 1)
    A, B, D = lift(ring, z0), lift(ring, z1), lift(inn, base(inn[:, 0]) - PLATE_T if top else base(inn[:, 0]) - PLATE_T - RIB_H)
    edge = np.tile(VARNISH_DARK * 1.05, (len(ring), 1))
    p1, f1 = _strip(A, B, True); p2, f2 = _strip(B, D, True)
    if not top: f1, f2 = f1[:, ::-1], f2[:, ::-1]
    return _join([(P, F, C), (p1, f1, np.vstack([edge, edge])), (p2, f2, np.vstack([edge, edge]) * 0.8)]), inn


def body_parts():
    (Pt, Ft, Ct), inn = _plate(True); (Pb, Fb, Cb), _ = _plate(False, 9)
    lift = lambda z: np.stack([NECK + inn[:, 0], inn[:, 1], z], 1)
    zt = base(inn[:, 0]) - PLATE_T
    Pr, Fr = _strip(lift(zt), lift(zt - RIB_H), True)
    Cr = np.tile(VARNISH * 0.86 + VARNISH_DARK * 0.14, (len(Pr), 1))
    out = []
    for name, P, F, C in (('top', Pt, Ft, Ct), ('back', Pb, Fb, Cb), ('ribs', Pr, Fr, Cr)):
        n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])                                      # 바깥을 보는지 확인
        c = P[F].mean(1); ctr = np.array([NECK + 185, 0, base(185) - PLATE_T - RIB_H / 2])
        if (n * (c - ctr)).sum() < 0: F = F[:, ::-1]
        P, F, C = crease(P, F, 40, C); out.append((name, P, F, 0xFFFFFF, 0.36, 0.0, C))
    # 테두리 선(퍼플링): 가장자리에서 4mm 안쪽의 가는 검은 선
    ring = np.vstack([OUTLINE, (OUTLINE * [1, -1])[::-1][1:-1]]); poly = Polygon(ring).buffer(0)
    a, b = poly.buffer(-3.7), poly.buffer(-4.9)
    P2, F2 = _tri([np.array(a.exterior.coords)[:-1], np.array(b.exterior.coords)[:-1]])
    P3 = np.stack([NECK + P2[:, 0], P2[:, 1], top_z(NECK + P2[:, 0], P2[:, 1]) + 0.35], 1)
    n = np.cross(P3[F2[:, 1]] - P3[F2[:, 0]], P3[F2[:, 2]] - P3[F2[:, 0]])
    F2 = np.where((n[:, 2] < 0)[:, None], F2[:, ::-1], F2)
    out.append(('purfling', P3, F2, 0x2A160B, 0.6, 0.0, None))
    return out


def fhole_parts():
    """f홀: 가운데 줄기를 따라 폭이 변하는 띠 + 양 끝의 눈. 윗판에 그린 것처럼 얇게 얹는다(뚫지 않는다)."""
    path = np.array([(167, 21.6), (160.5, 22.0), (156.6, 25.6), (157.4, 31.0), (163, 34.6), (176, 36.6), (196, 39.0), (216, 41.6), (229, 43.8), (234.6, 47.8), (234.8, 53.4), (229.8, 56.4), (224.6, 54.8)], float)
    from scipy.interpolate import splprep, splev
    tck, _ = splprep(path.T, s=0.5, k=3); u = np.linspace(0, 1, 64); C = np.array(splev(u, tck)).T; d = np.array(splev(u, tck, der=1)).T; d /= np.linalg.norm(d, axis=1, keepdims=True)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1); w = 0.9 + 2.5 * np.clip(np.sin(np.pi * np.clip((u - 0.16) / 0.68, 0, 1)), 0, 1) ** 0.8
    items = []
    A, B = C + nrm * w[:, None], C - nrm * w[:, None]; items.append(_strip(np.c_[A, np.zeros(len(A))], np.c_[B, np.zeros(len(B))]))
    for ctr, r in ((path[0], 3.3), (path[-1], 4.4)):
        th = np.linspace(0, 2 * np.pi, 18, endpoint=False); R = np.stack([ctr[0] + r * np.cos(th), ctr[1] + r * np.sin(th)], 1)
        items.append((np.c_[np.vstack([R, ctr]), np.zeros(19)], np.array([[18, i, (i + 1) % 18] for i in range(18)])))
    for sg in (1, -1):                                                                                     # 가운데 홈(노치)
        k = 32; c = C[k] + nrm[k] * sg * w[k]; e = d[k]; o = nrm[k] * sg
        items.append((np.array([[*(c - e * 1.5), 0], [*(c + e * 1.5), 0], [*(c + o * 1.9), 0]]), np.array([[0, 1, 2]])))
    P, F = _join(items); both = []
    for side in (1, -1):
        Q = P.copy(); Q[:, 1] *= side; X = np.stack([NECK + Q[:, 0], Q[:, 1], top_z(NECK + Q[:, 0], Q[:, 1]) + 0.45], 1)
        n = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); both.append((X, np.where((n[:, 2] < 0)[:, None], F[:, ::-1], F)))
    P, F = _join(both)
    return [('fholes', P, F, 0x140A05, 0.9, 0.0, None)]


# ----- 브리지, 줄걸이판, 턱받침, 끝부품 -----
def bridge_parts():
    zt = lambda y: float(vn.fb_z(y) + np.interp(y, [vn.BRIDGE_Y[s] for s in vn.STRINGS], [vn.string_open(s, L)[2] - vn.fb_z(vn.BRIDGE_Y[s]) - vn.STR_R[s] for s in vn.STRINGS]))
    z0 = lambda y: float(top_z(L, y))
    ys = np.linspace(20.6, 0, 9)
    c = top_z(L, 0.0)
    R = [(0, c + 8.6), (5.2, c + 7.8), (9.2, c + 5.2), (11.4, z0(12) + 1.6), (12.6, z0(12.6) - 0.3), (21.4, z0(21.4) - 0.3), (21.0, z0(21) + 2.0), (17.6, z0(17.6) + 4.4), (15.6, c + 6.6), (15.4, c + 10.2),
         (17.4, c + 12.6), (19.6, c + 14.4), (18.8, c + 16.2), (15.8, c + 16.2), (13.2, c + 15.6), (12.0, c + 17.2), (13.0, c + 19.4), (16.6, c + 20.2), (19.8, c + 22.4), (21.2, c + 25.6)] + [(y, zt(y)) for y in ys]
    right = np.array(R); ring = np.vstack([right, (right * [-1, 1])[::-1][1:-1]])
    th = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    heart = np.stack([3.6 * np.sin(th) ** 3 * 1.15, c + 16.4 + 0.27 * (13 * np.cos(th) - 5 * np.cos(2 * th) - 2 * np.cos(3 * th) - np.cos(4 * th))], 1)[::-1]
    P2, F2 = _tri([ring, heart]); thick = lambda z: np.interp(z, [c, zt(0)], [2.1, 0.75])
    f = np.stack([L - thick(P2[:, 1]), P2[:, 0], P2[:, 1]], 1); g = np.stack([L + thick(P2[:, 1]), P2[:, 0], P2[:, 1]], 1)
    n = np.cross(f[F2[:, 1]] - f[F2[:, 0]], f[F2[:, 2]] - f[F2[:, 0]]).sum(0)
    items = [(f, F2 if n[0] < 0 else F2[:, ::-1]), (g, F2[:, ::-1] if n[0] < 0 else F2)]
    for r in (ring, heart):
        a = np.stack([L - thick(r[:, 1]), r[:, 0], r[:, 1]], 1); b = np.stack([L + thick(r[:, 1]), r[:, 0], r[:, 1]], 1); items.append(_strip(a, b, True))
    P, F = _join(items); P, F = crease(P, F, 40)
    return [('bridge', P, F, 0xDDBF8C, 0.62, 0.0, None)]


TAIL_X0, TAIL_X1 = L + 55.0, L + 151.0


def tail_top(x):
    """줄걸이판 윗면 가운데의 높이"""
    return np.interp(x, [TAIL_X0, TAIL_X1], [float(top_z(TAIL_X0)) + 13.5, float(top_z(TAIL_X1)) + 9.5])


def tail_parts():
    secs = []
    for x, hw, h in ((TAIL_X0, 18.0, 6.0), (TAIL_X0 + 2, 20.4, 7.4), (TAIL_X0 + 10, 20.6, 8.0), (TAIL_X0 + 24, 18.0, 7.8), (TAIL_X0 + 50, 14.2, 7.0), (TAIL_X0 + 78, 11.4, 6.2), (TAIL_X1 - 2, 10.2, 5.4), (TAIL_X1, 9.0, 4.4)):
        y = np.linspace(-hw, hw, 13); top = tail_top(x) - 5.2 * (y / hw) ** 2 * (hw / 20.0)
        bot = np.full(4, tail_top(x) - h); yb = np.linspace(hw * 0.86, -hw * 0.86, 4)
        secs.append(np.vstack([np.stack([np.full(13, x), y, top], 1), np.stack([np.full(4, x), yb, bot], 1)]))
    P, F = loft(secs); P, F = crease(P, F, 45)
    out = [('tailpiece', P, F, EBONY, 0.36, 0.0, None)]
    ridge = [np.array([[x, -hw, tail_top(x) - 0.6], [x, -hw, tail_top(x) + 1.5], [x, hw, tail_top(x) + 1.5], [x, hw, tail_top(x) - 0.6]]) for x, hw in ((TAIL_X0 + 11, 17.5), (TAIL_X0 + 12.6, 17.5))]
    P, F = loft(ridge); P, F = crease(P, F, 30); out.append(('tailridge', P, F, 0x2A2420, 0.4, 0.0, None))
    # E현 조율 나사
    y = vn.BRIDGE_Y['E'] * 0.75; x = TAIL_X0 + 9
    P, F = _join([lathe([x, y, tail_top(x) - 2], [x, y, tail_top(x) + 7.5], [(0, 1.7), (0.55, 1.7), (0.56, 3.3), (0.97, 3.3), (1, 2.7)], 14), lathe([x - 13, y, tail_top(x - 9) + 0.3], [x, y, tail_top(x) + 0.8], [(0, 1.0), (1, 1.3)], 8)])
    P, F = crease(P, F, 40); out.append(('tuner', P, F, METAL, 0.28, 0.85, None))
    # 줄걸이판을 잡는 끈과 새들, 끝 단추
    xs, xe = NECK + BODY - 5.0, NECK + BODY
    P, F = _join([lathe([TAIL_X1 - 1, sg * 4.2, tail_top(TAIL_X1) - 3], [xs + 1, sg * 5.0, float(base(BODY)) + 3.2], [(0, 0.9), (1, 0.9)], 8) for sg in (1, -1)]
                 + [lathe([xs + 1, sg * 5.0, float(base(BODY)) + 3.2], [xe + 5, sg * 1.5, float(base(BODY)) - 16], [(0, 0.9), (1, 0.9)], 8) for sg in (1, -1)])
    out.append(('tailgut', P, F, 0x26221F, 0.5, 0.0, None))
    P, F = loft([np.array([[xs, -h, z0], [xs + 5.4, -h, z0], [xs + 5.4, h, z0], [xs, h, z0]]) for h, z0 in ((17.5, float(base(BODY)) - 3), (17.5, float(base(BODY)) + 1.2), (14.5, float(base(BODY)) + 2.6))])
    P, F = crease(P, F, 30); out.append(('saddle', P, F, EBONY, 0.42, 0.0, None))
    zc = float(base(BODY)) - PLATE_T - RIB_H / 2
    P, F = lathe([xe - 3, 0, zc], [xe + 13, 0, zc], [(0, 3.4), (0.35, 3.6), (0.4, 6.2), (0.62, 7.0), (0.85, 6.4), (1, 3.5)], 18); P, F = crease(P, F, 45)
    out.append(('endbutton', P, F, EBONY, 0.36, 0.0, None))
    return out


CHIN = dict(x=433.0, y=-57.0, rx=40.0, ry=30.0, z=-25.0)                                                  # 턱받침 접시(줄걸이판 왼쪽 = G현 쪽)


def chin_parts():
    c = CHIN; n, rings = 44, 9; th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    egg = lambda r: (c['x'] + r * c['rx'] * (np.cos(th) * (1 - 0.10 * np.sin(th))), c['y'] + r * c['ry'] * np.sin(th))
    tilt = lambda x, y: -0.10 * (x - c['x']) + 0.05 * (y - c['y'])
    topf = lambda r: c['z'] - 6.5 * (1 - r ** 2) ** 1.0 if r < 1 else c['z']
    P, rows = [], []
    for r in np.linspace(0.001, 0.93, rings):
        x, y = egg(r); P.append(np.stack([x, y, topf(r) + tilt(x, y)], 1))
    for r, dz in ((0.975, 0.9), (1.0, 0.0), (0.985, -2.4), (0.90, -5.4), (0.62, -9.8), (0.30, -11.8), (0.001, -12.4)):
        x, y = egg(r); P.append(np.stack([x, y, np.full(n, c['z'] + dz) + tilt(x, y)], 1))
    dish, F = loft(P); items = [(dish, F)]
    # 받침 기둥(접시 밑에서 아랫배 가장자리로)
    zb = lambda x, y: float(top_z(x, y)) + 0.2
    secs = []
    for k, (x0, x1, y0, y1) in enumerate(((432, 462, -70, -42), (438, 464, -66, -42), (440, 465, -64, -42))):
        z = [c['z'] - 9.0, c['z'] - 18.0, None][k]
        q = np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], float)
        secs.append(np.stack([q[:, 0], q[:, 1], np.array([zb(min(a, NECK + BODY - 4), b) if z is None else z + tilt(a, b) for a, b in q])], 1))
    items.append(loft(secs)); P, F = _join(items); P, F = crease(P, F, 44)
    out = [('chinrest', P, F, 0x231C18, 0.4, 0.0, None)]
    bars = []
    for y in (-46.0, -66.0):                                                                               # 옆판 바깥을 지나 뒤판을 잡는 나사 두 개
        t = np.interp(-abs(y), -OUTLINE[::-1, 1][:60], OUTLINE[::-1, 0][:60]); x = NECK + t + 3.2
        bars.append(lathe([x, y, float(base(t)) + 4], [x, y, float(base(t)) - 2 * PLATE_T - RIB_H - 3], [(0, 2.4), (0.3, 2.4), (0.31, 3.2), (0.62, 3.2), (0.63, 2.4), (1, 2.4)], 12))
    P, F = _join(bars); P, F = crease(P, F, 40); out.append(('chinclamp', P, F, METAL, 0.3, 0.85, None))
    return out


# ----- 목, 지판, 줄감개집, 스크롤 -----
def neck_parts():
    P, F = outward(*vn.fingerboard_mesh(34, 15)); P, F = crease(P, F, 40); out = [('fingerboard', P, F, EBONY, 0.34, 0.0, None)]
    P, F = outward(*vn.neck_mesh(34, 22)); P, F = crease(P, F, 40); out.append(('neck', P, F, MAPLE, 0.46, 0.0, None))
    # 너트(줄마다 홈이 있는 검은 받침)
    ys = np.linspace(-12.1, 12.1, 25); zt = np.array([vn.fb_z(min(abs(y), 12.0)) + 1.15 for y in ys])
    secs = [np.vstack([np.stack([np.full(25, x), ys, zt - dz], 1), np.stack([np.full(2, x), [12.1, -12.1], [-6.5, -6.5]], 1)]) for x, dz in ((-5.4, 1.1), (-4.6, 0.3), (-0.4, 0.0), (0.0, 0.25))]
    P, F = loft(secs); P, F = crease(P, F, 40); out.append(('nut', P, F, 0x15110F, 0.45, 0.0, None))
    return out


PEG_X = {'G': -18.0, 'D': -34.0, 'A': -50.0, 'E': -66.0}
_px = np.array([-5.0, -20.0, -40.0, -58.0, -74.0]); _pzt = np.array([-1.0, -2.4, -5.4, -8.6, -11.4]); _pzb = np.array([-19.6, -21.4, -24.2, -26.6, -28.0]); _phw = np.array([12.2, 11.9, 11.2, 10.4, 9.6])
peg_z = lambda x: float(np.interp(-x, -_px, (_pzt * 0.62 + _pzb * 0.38)))
SCROLL = dict(x=-90.0, z=-14.0, r0=14.4, turns=2.35, r1=3.4, w0=7.2, w1=17.4)


def pegbox_parts():
    wall = 4.3; xs = np.linspace(-3.5, -80, 20); iz = lambda v: np.interp(-xs, -_px, v)
    zt, zb, hw = iz(_pzt), iz(_pzb), iz(_phw); items = []
    for sg in (1, -1):                                                                                     # 양쪽 벽
        secs = []
        for x, a, b, h in zip(xs, zt, zb, hw):
            q = np.array([[h - wall, b + 5], [h - wall, a - 0.8], [h - wall * 0.75, a], [h - 0.9, a], [h, a - 1.1], [h, b + 8], [h * 0.86, b + 3], [h * 0.5, b]]); secs.append(np.stack([np.full(len(q), x), sg * q[:, 0], q[:, 1]], 1))
        P, F = loft(secs); items.append((P, F))
    secs = []
    for x, b, h in zip(xs, zb, hw):                                                                        # 바닥
        q = np.array([[-(h - wall) - 0.5, b + 5.2], [(h - wall) + 0.5, b + 5.2], [h * 0.5, b], [-h * 0.5, b]]); secs.append(np.stack([np.full(4, x), q[:, 0], q[:, 1]], 1))
    P, F = loft(secs); items.append((P, F))
    for x0, x1, dz in ((-2.0, -9.0, 0.6), (-74.0, -86.0, 0.4)):                                            # 앞뒤 막음
        q = lambda x: (lambda a, b, h: np.stack([np.full(4, x), [-(h - 0.7), (h - 0.7), h * 0.5, -h * 0.5], [a - dz, a - dz, b + 0.2, b + 0.2]], 1))(float(np.interp(-x, -_px, _pzt)), float(np.interp(-x, -_px, _pzb)), float(np.interp(-x, -_px, _phw)))
        items.append(loft([q(x0), q(x1)]))
    P, F = _join(items); P, F = crease(P, F, 42)
    return [('pegbox', P, F, 0xA9662C, 0.42, 0.0, None)]


def scroll_parts():
    """소용돌이: 바깥 테두리 한 바퀴 + 양옆으로 올라가며 작아지는 나선 턱"""
    s = SCROLL; tm = s['turns'] * 2 * np.pi; k = np.log(s['r0'] / s['r1']) / tm; n = 96
    r = lambda a: s['r0'] * np.exp(-k * a); w = lambda a: s['w0'] + (s['w1'] - s['w0']) * np.clip(a / tm, 0, 1) ** 0.85
    pos = lambda a, rr, y: np.stack([s['x'] - rr * np.sin(a), y, s['z'] - rr * np.cos(a)], 1)
    items = []
    a0 = np.linspace(-0.75, 2 * np.pi, 48); rr = np.where(a0 < 0, s['r0'] * (1 + 0.10 * a0 ** 2), r(np.maximum(a0, 0)))          # 바깥 테두리(뒤에서 줄감개집으로 이어지는 부분 포함)
    ww = np.where(a0 < 0, s['w0'] + 1.3 * np.maximum(-a0, 0) ** 1.2, w(np.maximum(a0, 0)))
    row = lambda f, inset: pos(a0, rr - inset, f * ww)
    ribs = [row(-1.0, 1.3), row(-0.86, 0.0), row(-0.45, 0.9), row(0.0, 1.5), row(0.45, 0.9), row(0.86, 0.0), row(1.0, 1.3)]                     # 등에 난 얕은 홈
    for A, B in zip(ribs[:-1], ribs[1:]): items.append(_strip(A, B))
    a = np.linspace(-0.75, tm, 48 + n)
    for sg in (1, -1):
        ra = np.where(a < 0, s['r0'] * (1 + 0.10 * a ** 2), r(np.maximum(a, 0))); wa = np.where(a < 0, s['w0'] + 1.3 * np.maximum(-a, 0) ** 1.2, w(np.maximum(a, 0)))
        nxt = np.minimum(a + 2 * np.pi, tm); ri = np.where(a + 2 * np.pi <= tm, r(nxt), 0.0); wi = np.where(a + 2 * np.pi <= tm, w(nxt), s['w1'])
        P0 = pos(a, ra - 1.3, sg * wa); P1 = pos(a, np.minimum(ri + 0.6, ra - 1.4), sg * (wa - 1.6)); P2 = pos(a, np.maximum(ri - 0.2, 0), sg * np.maximum(wi, wa) * 1.0)
        for A, B in ((P0, P1), (P1, P2)):
            p, f = _strip(A, B); items.append((p, f))
        # 가운데 눈
        th = np.linspace(0, 2 * np.pi, 16, endpoint=False); rim = pos(th, np.full(16, s['r1'] + 0.6), np.full(16, sg * (s['w1'] - 0.4))); cen = np.array([[s['x'], sg * (s['w1'] + 0.6), s['z']]])
        items.append((np.vstack([rim, cen]), np.array([[16, i, (i + 1) % 16] for i in range(16)])))
    items.append(lathe([s['x'], -(s['w1'] - 1.6), s['z']], [s['x'], s['w1'] - 1.6, s['z']], [(0, s['r1'] + 2.2), (1, s['r1'] + 2.2)], 20))       # 가운데 심(나선 사이로 뒤가 비치지 않게)
    P, F = _join(items)
    # 면 방향을 소용돌이 축 바깥으로 맞춘다
    c = P[F].mean(1); nn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); d = np.stack([c[:, 0] - s['x'], np.sign(c[:, 1]) * 9.0, c[:, 2] - s['z']], 1)
    F = np.where(((nn * d).sum(1) < 0)[:, None], F[:, ::-1], F)
    P, F = crease(P, F, 40)
    return [('scroll', P, F, 0xA9662C, 0.42, 0.0, None)]


def peg_parts():
    out = []
    for s, side in (('G', 1), ('D', -1), ('A', 1), ('E', -1)):
        x = PEG_X[s]; z = peg_z(x)
        out.append(lathe([x, -side * 13.0, z], [x, side * 22.0, z], [(0, 2.6), (0.1, 2.8), (0.80, 3.4), (0.81, 4.6), (0.86, 4.8), (0.90, 3.0), (1, 2.6)], 14))
        th = np.linspace(0, 2 * np.pi, 22, endpoint=False); secs = []                                      # 돌리는 손잡이(납작한 타원)
        for v, hx, hz in ((-3.0, 1.2, 1.2), (-2.4, 7.0, 4.6), (-1.0, 8.4, 5.6), (1.0, 8.4, 5.6), (2.4, 7.0, 4.6), (3.0, 1.2, 1.2)):
            secs.append(np.stack([x + v * 1.0 + 0 * th, side * (30.0 + hx * 1.12 * np.cos(th)), z + hz * 1.45 * np.sin(th)], 1))
        out.append(loft(secs)); out.append(lathe([x, side * 39.0, z], [x, side * 42.4, z], [(0, 1.5), (0.5, 1.9), (1, 0.6)], 10))
    P, F = _join(out); P, F = crease(P, F, 45)
    return [('pegs', P, F, 0x201A17, 0.38, 0.0, None)]


def parts():
    return body_parts() + fhole_parts() + bridge_parts() + tail_parts() + chin_parts() + neck_parts() + pegbox_parts() + scroll_parts() + peg_parts()


def string_ends():
    """줄마다: 줄걸이판에 걸리는 점, 줄감개에 감기는 점"""
    out = {}
    for s in vn.STRINGS:
        x = TAIL_X0 + 11.8; y = vn.BRIDGE_Y[s] * 0.75
        px = PEG_X[s]; out[s] = dict(tail=[round(x, 2), round(y, 2), round(float(tail_top(x)) + 1.7 - 5.2 * (y / 20.4) ** 2 * 0.0, 2)], peg=[px, round(vn.NUT_Y[s] * 0.5, 2), round(peg_z(px) + 3.2, 2)])
    return out


if __name__ == '__main__':
    tot = [0, 0]
    for name, P, F, c, r, m, C in parts():
        tot[0] += len(P); tot[1] += len(F); print(f'{name:12s} 정점 {len(P):5d} 삼각형 {len(F):5d}  x {P[:, 0].min():.0f}~{P[:, 0].max():.0f}  y {P[:, 1].min():.0f}~{P[:, 1].max():.0f}  z {P[:, 2].min():.0f}~{P[:, 2].max():.0f}')
    print('합계', tot)
