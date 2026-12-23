"""4/4 바이올린 활의 치수 모델(mm)과, 줄 위에 놓인 활의 자리.

활 좌표: 원점 = 프로그 앞 끝(페룰)에서 활털이 나오는 자리의 털 가운데.
  +u = 프로그 → 팁(활털을 따라), +w = 활털 → 활대(연주할 때 위쪽), +v = w × u (연주할 때 브리지·연주자 쪽 = 활의 '안쪽').
치수는 표준값을 가정한 것이다(실측 아님).
"""
import numpy as np, torch
import violin as vn

L_HAIR = 650.0                       # 페룰 ~ 팁의 활털 길이
HAIR_W0, HAIR_W1 = 11.0, 9.5         # 활털 띠의 폭(프로그 / 팁)
STICK_W = 21.5                       # 프로그 자리에서 활대 중심이 활털보다 높은 정도
HEAD_W = 22.0                        # 팁에서
CAMBER = 11.0                        # 가운데에서 활대가 활털 쪽으로 휘어 내려온 양
R0, R1 = 4.3, 2.75                   # 활대 반지름(프로그 쪽 / 팁 쪽)
STICK_U0, STICK_U1 = -52.0, 662.0    # 활대의 양 끝
BUTTON = (-68.0, -52.0, 4.6)         # 나사 단추(시작, 끝, 반지름)
FROG = dict(u0=-44.0, u1=0.0, half=6.5, w0=-1.0, w1=17.2, throat_u=-9.0, throat_w=9.0)   # 프로그: 위 앞쪽은 엄지 자리로 파여 있다
LEATHER = (2.0, 28.0, 0.5)           # 엄지 가죽(시작, 끝, 두께)
WINDING = (28.0, 80.0, 0.3)          # 감은 줄


def stick_w(u):
    """활대 중심의 높이(활털 위)"""
    if isinstance(u, torch.Tensor):
        t = (u / L_HAIR).clamp(0.0, 1.0)
        return STICK_W + (HEAD_W - STICK_W) * t - CAMBER * torch.sin(np.pi * t) ** 1.5
    t = np.clip(np.asarray(u, float) / L_HAIR, 0.0, 1.0)
    return STICK_W + (HEAD_W - STICK_W) * t - CAMBER * np.sin(np.pi * t) ** 1.5


def stick_r(u):
    """활대 반지름(가죽·감은 줄 두께 포함)"""
    if isinstance(u, torch.Tensor):
        t = ((u - STICK_U0) / (STICK_U1 - STICK_U0)).clamp(0.0, 1.0)
        extra = LEATHER[2] * ((u > LEATHER[0]) & (u < LEATHER[1])) + WINDING[2] * ((u >= WINDING[0]) & (u < WINDING[1]))
        return R0 + (R1 - R0) * t + extra
    u = np.asarray(u, float); t = np.clip((u - STICK_U0) / (STICK_U1 - STICK_U0), 0.0, 1.0)
    extra = LEATHER[2] * ((u > LEATHER[0]) & (u < LEATHER[1])) + WINDING[2] * ((u >= WINDING[0]) & (u < WINDING[1]))
    return R0 + (R1 - R0) * t + extra


# ----- 줄 위에 놓인 활 -----
def frame(s, uc, tilt=0.0, x=vn.BOW_X, semi=0):
    """줄 s 를 활털의 uc(mm, 프로그에서 잰 거리) 자리로 긋는 활의 자리.
    반환: R (행 = û, v̂, ŵ 를 바이올린 좌표로), O (활 좌표 원점의 바이올린 좌표).
    tilt(도): 활대를 지판 쪽으로 기울인 각(0 = 활털 전체가 줄에 닿음)."""
    m = vn.bow_slope(s, x)
    t = np.array([0.0, 1.0, m]) / np.hypot(1.0, m)          # 프로그 쪽(+y, E현 쪽)으로 가는 방향
    u = -t
    w = np.array([0.0, -m, 1.0]) / np.hypot(1.0, m)
    v = np.cross(w, u)
    if tilt:
        a = np.radians(tilt); w, v = np.cos(a) * w - np.sin(a) * v, np.cos(a) * v + np.sin(a) * w
    R = np.stack([u, v, w])
    O = vn.string_top(s, x, semi) - uc * u
    return R, O


def to_bow(p, R, O):
    """바이올린 좌표 → 활 좌표 (u, v, w)"""
    if isinstance(p, torch.Tensor):
        return (p - torch.as_tensor(O, dtype=p.dtype)) @ torch.as_tensor(R.T, dtype=p.dtype)
    return (p - O) @ R.T


def from_bow(p, R, O):
    if isinstance(p, torch.Tensor):
        return p @ torch.as_tensor(R, dtype=p.dtype) + torch.as_tensor(O, dtype=p.dtype)
    return p @ R + O


# ----- 부호 거리(활 좌표, mm, 바깥 +): 손과의 간섭 검사용. 프로그 둘레만 정확하면 된다 -----
def _box(p, lo, hi):
    lo, hi = torch.tensor(lo), torch.tensor(hi)
    q = torch.maximum(lo - p, p - hi)
    return torch.clamp(q, min=0).norm(dim=-1) + torch.clamp(q.max(-1).values, max=0)


def sdf(p, hair=True):
    u, v, w = p[..., 0], p[..., 1], p[..., 2]
    uc = u.clamp(STICK_U0, 300.0)
    stick = ((u - uc) ** 2 + v ** 2 + (w - stick_w(uc)) ** 2).sqrt() - stick_r(uc)
    ub = u.clamp(BUTTON[0], BUTTON[1])
    button = ((u - ub) ** 2 + v ** 2 + (w - STICK_W) ** 2).sqrt() - BUTTON[2]
    f = FROG
    a = _box(p, [f['u0'], -f['half'], f['w0']], [f['throat_u'], f['half'], f['w1']])
    b = _box(p, [f['throat_u'], -f['half'], f['w0']], [f['u1'], f['half'], f['throat_w']])
    d = torch.minimum(torch.minimum(stick, button), torch.minimum(a, b))
    if hair:
        d = torch.minimum(d, _box(p, [0.0, -HAIR_W0 / 2, -0.4], [320.0, HAIR_W0 / 2, 0.4]))
    return d


# ----- 그림용 메시(활 좌표) -----
def _tube(us, n=10):
    secs = []
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for u in us:
        r = float(stick_r(u)); w = float(stick_w(u)) if u > 0 else STICK_W
        secs.append(np.stack([np.full(n, u), r * np.cos(t), w + r * np.sin(t)], 1))
    return vn._loft(secs)


def _prism(poly, half):
    """(u, w) 다각형을 v 방향 ±half 로 밀어낸 덩어리. 다각형은 반시계, 첫 꼭짓점에서 부채꼴로 나눌 수 있어야 한다."""
    n = len(poly); P = np.array([[u, sgn * half, w] for sgn in (-1, 1) for u, w in poly])
    F = []
    for k in range(1, n - 1):
        F += [[0, k + 1, k], [n, n + k, n + k + 1]]
    for k in range(n):
        a, b = k, (k + 1) % n
        F += [[a, b, n + b], [a, n + b, n + a]]
    return P, np.array(F)


def parts():
    """활의 부품: [(이름, 정점(활 좌표), 면, 색, 거칠기)]"""
    f = FROG; out = []
    wood, ebony, silver, hairc = 0x5a2d16, 0x16110f, 0xc9cdd3, 0xf1ead8
    P, F = _tube(np.concatenate([np.linspace(STICK_U0, 0, 6), np.linspace(2, STICK_U1, 60)])); out.append(('stick', P, F, wood, 0.45))
    P, F = _tube(np.linspace(LEATHER[0] + 0.2, LEATHER[1] - 0.2, 5)); P[:, 1:] = (P[:, 1:] - [0, STICK_W]) * 1.03 + [0, STICK_W]; out.append(('leather', P, F, 0x231a16, 0.8))
    P, F = _tube(np.linspace(WINDING[0] + 0.2, WINDING[1] - 0.2, 8)); P[:, 1:] = (P[:, 1:] - [0, STICK_W]) * 1.03 + [0, STICK_W]; out.append(('winding', P, F, silver, 0.35))
    t = np.linspace(0, 2 * np.pi, 10, endpoint=False)
    P, F = vn._loft([np.stack([np.full(10, u), BUTTON[2] * np.cos(t), STICK_W + BUTTON[2] * np.sin(t)], 1) for u in (BUTTON[0], BUTTON[1])]); out.append(('button', P, F, silver, 0.3))
    # 프로그: 꼭짓점 (throat_u, 12) 에서 부채꼴로 나눈다(오목한 곳이 그 점 하나뿐)
    poly = [(f['throat_u'], f['throat_w'] + 3.0), (f['throat_u'], f['w1']), (f['u0'], f['w1']), (f['u0'], f['w0']), (f['u1'], f['w0']), (f['u1'], f['throat_w'])]
    P, F = _prism(poly, f['half']); out.append(('frog', P, F, ebony, 0.4))
    P, F = _prism([(-3.5, -1.3), (0.6, -1.3), (0.6, 5.0), (-3.5, 5.0)], f['half'] + 0.3); out.append(('ferrule', P, F, silver, 0.3))
    hw = float(stick_w(L_HAIR))
    P, F = _prism([(L_HAIR - 14, hw - 1.5), (L_HAIR - 10, -0.6), (L_HAIR + 4, -0.6), (L_HAIR + 10, 3.0), (L_HAIR + 12, hw + 2.6), (L_HAIR - 12, hw + 2.8)], 4.3); out.append(('head', P, F, wood, 0.45))
    us = np.linspace(0, L_HAIR, 14); hw_ = HAIR_W0 + (HAIR_W1 - HAIR_W0) * us / L_HAIR
    secs = [np.array([[u, -h / 2, -0.35], [u, h / 2, -0.35], [u, h / 2, 0.35], [u, -h / 2, 0.35]]) for u, h in zip(us, hw_)]
    P, F = vn._loft(secs); out.append(('hair', P, F, hairc, 0.9))
    return out


def scene_meshes(R, O):
    """그림 도구(scene.py)에 넘길 메시 목록(바이올린 좌표)"""
    out = []
    for name, P, F, color, rough in parts():
        out.append(dict(positions=np.round(from_bow(P, R, O), 2).ravel().tolist(), indices=F.ravel().tolist(), color=color, roughness=rough, doubleSide=True,
                        metalness=0.6 if name in ('winding', 'button', 'ferrule') else 0.0))
    return out


# ----- 검사: 활과 악기 -----
def violin_clearance(s, uc, tilt=0.0):
    """활(활털·프로그·활대)이 악기 윗판·지판·다른 줄에서 떨어진 거리의 최솟값(mm)과, 다른 줄과의 틈."""
    R, O = frame(s, uc, tilt)
    pts = []
    for u in np.linspace(-60, L_HAIR + 8, 180):
        for v in (-5.5, 0.0, 5.5):
            pts.append([u, v, -0.35])
        pts.append([u, 0.0, float(stick_w(u)) - float(stick_r(u))])
    for u in np.linspace(FROG['u0'], FROG['u1'], 8):
        for v in (-FROG['half'], FROG['half']):
            pts.append([u, v, FROG['w0']])
    P = from_bow(np.array(pts), R, O)
    best = 1e9
    for p in P:
        t = p[0] - vn.NECK_LEN
        if 0 < t < vn.BODY_LEN and abs(p[1]) < float(vn.body_halfwidth(t)):
            best = min(best, p[2] - float(vn.body_top_z(p[0], p[1])))
        if 0 <= p[0] <= vn.FB_LEN and abs(p[1]) < vn.width(p[0]) / 2:
            best = min(best, p[2] - float(vn.fb_z(p[1])))
    return best, vn.bow_clearance(s)


if __name__ == '__main__':
    print('활대 길이', STICK_U1 - BUTTON[0], '활털', L_HAIR, '가운데 활대 밑면과 활털 사이', round(float(stick_w(325.0) - stick_r(325.0)), 1))
    for s in vn.STRINGS:
        R, O = frame(s, 325.0)
        print(s, '활 방향(프로그→팁)', R[0].round(3), '활대 쪽', R[2].round(3), '안쪽', R[1].round(3))
        for uc in (40.0, 325.0, 620.0):
            c, cl = violin_clearance(s, uc)
            print(f'   활털 {uc:.0f}mm 자리: 악기와의 최소 거리 {c:.1f}mm, 프로그 자리(바이올린 좌표) {frame(s, uc)[1].round(0)}')
    p = torch.tensor([[4.0, 2.15, 17.76], [-20.0, -6.5, 8.0], [-38.0, 1.5, 25.5], [30.0, 0.0, 40.0], [-5.0, 0.0, 14.0]])
    print('부호 거리 시험', sdf(p).numpy().round(2))
