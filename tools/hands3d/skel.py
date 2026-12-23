"""뼈대 수준의 빠른 자세 찾기: 메시 없이 관절 위치·방향과 '굵기를 가진 뼈(캡슐)'만으로
손끝 접촉, 손끝이 서는 각, 목·이웃 줄과의 간섭, 엄지·검지 뿌리, 관절 한계를 한꺼번에 본다.
여러 출발점에서 동시에 풀어(묶음) 가장 좋은 것을 메시 단계의 초기값으로 넘긴다."""
import numpy as np, torch
import violin as vn
from hand import FREE, FINGERS
from solve import A, ix, R_BV, O_BV, FINGER_NO, BASIC, HOVER, STEEP_MIN, targets, fb_normal, wall_sd, _unit, ARM7, wrist_excess, WRIST_MID

_J = A.J
RT = torch.tensor(R_BV.T, dtype=torch.float32)


def qrot(q, v):
    qv, w = q[..., :3], q[..., 3:4]
    t = 2 * torch.cross(qv, v.expand_as(qv), dim=-1)
    return v + w * t + torch.cross(qv, t, dim=-1)


def qinv_rot(q, v):
    return qrot(torch.cat([-q[..., :3], q[..., 3:4]], -1), v)


with torch.no_grad():
    _x0 = torch.zeros(1, len(FREE))
    _V0, _S0 = A.run(_x0, False)
    _V0, _S0 = _V0[0], _S0[0]
# 기준점이 따라가는 관절과, 그 관절 좌표에서의 위치
LM_JOINT = {f'{f}_tip': f'l_{f}3' for f in FINGERS}
LM_JOINT.update(thumb_pad='l_thumb3', thumb_tip='l_thumb3', index_base='l_index1')
LM_OFF = {k: qinv_rot(_S0[_J(j), 3:7], _V0[A.marks[k]] - _S0[_J(j), :3]) for k, j in LM_JOINT.items()}
CHAIN = {f: [f'l_{f}1', f'l_{f}2', f'l_{f}3', f'l_{f}_null'] for f in FINGERS}
CHAIN['thumb'] = ['l_thumb1', 'l_thumb2', 'l_thumb3', 'l_thumb_null']


def _radius(j0, j1):
    a, b = _S0[_J(j0), :3], _S0[_J(j1), :3]
    seg = torch.tensor(np.where(A.dom == _J(j0))[0])
    d = _V0[seg] - a; ax = (b - a) / (b - a).norm()
    t = d @ ax; keep = (t > 0.15 * (b - a).norm()) & (t < 0.85 * (b - a).norm())
    return float((d[keep] - t[keep, None] * ax).norm(dim=1).mean()) * 10       # mm


RAD = {f: [_radius(c[k], c[k + 1]) for k in range(3)] for f, c in CHAIN.items()}
RAD['thumb'][0] = min(RAD['thumb'][0], 11.0)          # 엄지 두덩의 살은 손바닥 쪽으로만 두껍다 → 뼈 둘레는 11mm 로 본다


def state(x):
    S = A.skeleton(x)
    P = (S[..., :3] - torch.tensor(O_BV, dtype=torch.float32)) @ RT * 10       # 관절 위치(바이올린 mm)
    return P, S[..., 3:7]


def landmark(P, Q, key):
    j = _J(LM_JOINT[key])
    return P[:, j] + (qrot(Q[:, j], LM_OFF[key]) @ RT) * 10


SK_W = dict(tip=3.0, hover=0.6, steep=6.0, side=3.0, neck=1.5, wall=2.0, thumb=2.0, thumb_pos=0.25, thumb_dir=3.0, ibase=0.12, ibase_x=0.1, palm=0.5,
            limit=30.0, wrist=14.0, wrist0=0.8, twistm=3.0, clav=6.0, couple=1.2, abd=0.5, curl=0.2, collapse=6.0, ref=0.0)
TS = torch.tensor([0.0, 0.25, 0.5, 0.75, 1.0])


def sk_loss(x, s, down=(1, 2, 3, 4), w=None, ref=None, semis=None, parts=False, lift=0.0):
    """묶음 손실 (B,). parts=True 면 항목별 값도 돌려준다."""
    W = dict(SK_W)
    if w: W.update(w)
    P, Q = state(x)
    tg = targets(s, semis)
    L = {}
    sq = lambda t: (t ** 2).reshape(t.shape[0], -1).sum(1)
    tip = hov = steep = side = neck = wall = 0
    for f in FINGERS:
        no = FINGER_NO[f]; c = [P[:, _J(n)] for n in CHAIN[f]]
        lm = landmark(P, Q, f + '_tip'); nfb = fb_normal(tg[f][1])
        ax = _unit(c[3] - c[2])
        if no in down:
            tip = tip + sq(lm - (tg[f] + lift * nfb))
            elev = torch.asin((-(ax @ nfb)).clamp(-0.999, 0.999))
            steep = steep + torch.relu(np.radians(STEEP_MIN[f] + 3) - elev) ** 2
            side = side + torch.relu(ax[:, 1] + 0.15) ** 2                          # 손가락은 E현 쪽에서 넘어온다(끝마디가 G현 쪽을 향함)
        else:
            d = lm - (tg[f] + HOVER * nfb)
            hov = hov + sq(torch.cat([0.5 * d[:, :2], d[:, 2:]], 1))
        for k in range(3):
            ts = TS if k < 2 else (TS[:3] if no in down else TS)                    # 누른 손가락의 끝마디 끝쪽은 지판에 닿으니 뺀다
            pts = c[k][:, None] + ts[None, :, None] * (c[k + 1] - c[k])[:, None]
            rad = RAD[f][k]
            neck = neck + sq(torch.relu(rad - 0.5 - vn.neck_sd(pts)))
            for st in vn.STRINGS:
                if st == s and no in down: continue
                wall = wall + sq(torch.relu(rad - 1.0 - wall_sd(pts, st, 0.0, 0.0)))
    L['tip'] = W['tip'] ** 2 * tip if torch.is_tensor(tip) else 0
    L['hover'] = W['hover'] ** 2 * hov if torch.is_tensor(hov) else 0
    L['steep'] = W['steep'] ** 2 * steep if torch.is_tensor(steep) else 0
    L['side'] = W['side'] ** 2 * side if torch.is_tensor(side) else 0
    # 엄지
    c = [P[:, _J(n)] for n in CHAIN['thumb']]
    for k in range(3):
        ts = TS[:4] if k == 2 else TS
        pts = c[k][:, None] + ts[None, :, None] * (c[k + 1] - c[k])[:, None]
        if k < 2:                                                                   # 끝마디는 지문면이 목에 닿으므로 빼고, 닿는 조건(thumb)에 맡긴다
            neck = neck + sq(torch.relu(RAD['thumb'][k] - 1.5 - vn.neck_sd(pts[:, :4] if k == 1 else pts)))
        for st in vn.STRINGS:
            wall = wall + sq(torch.relu(RAD['thumb'][k] - 1.0 - wall_sd(pts, st, 0.0, 0.0)))
    L['neck'] = W['neck'] ** 2 * neck; L['wall'] = W['wall'] ** 2 * wall
    tp = landmark(P, Q, 'thumb_pad'); hw = vn.width(tp[:, 0].clamp(0, 130)) / 2
    L['thumb'] = W['thumb'] ** 2 * (vn.neck_sd(tp) ** 2 + torch.relu(tp[:, 1] + hw * 0.6) ** 2)
    x1 = vn.stop_x(2)
    L['thumb_pos'] = W['thumb_pos'] ** 2 * ((torch.relu(tp[:, 0] - (x1 + 14)) + torch.relu((x1 - 16) - tp[:, 0])) ** 2 + (torch.relu(tp[:, 2] - 1.0) + torch.relu(-13.0 - tp[:, 2])) ** 2)
    ta = _unit(c[3] - c[2]); tt = landmark(P, Q, 'thumb_tip')
    L['thumb_dir'] = W['thumb_dir'] ** 2 * (torch.relu(torch.acos((ta @ _unit([-0.25, -0.15, 0.95])).clamp(-0.999, 0.999)) - np.radians(30.0)) ** 2
                                           + 0.01 * (torch.relu(tt[:, 2] - 12.0) + torch.relu(-3.0 - tt[:, 2])) ** 2)
    # 검지 뿌리: 첫마디 뼈의 뿌리 쪽 절반이 목 옆면에서 '굵기 + 3mm' 안쪽, 너트 가까이
    i1, i2 = P[:, _J('l_index1')], P[:, _J('l_index2')]
    ibp = i1[:, None] + torch.tensor([0.1, 0.3, 0.5])[None, :, None] * (i2 - i1)[:, None]
    L['ibase'] = W['ibase'] ** 2 * (torch.relu(vn.neck_sd(ibp).min(1).values - RAD['index'][0] - 3.0) ** 2 + torch.relu(-i1[:, 1]) ** 2)
    L['ibase_x'] = W['ibase_x'] ** 2 * (torch.relu(i1[:, 0] - 30.0) + torch.relu(4.0 - i1[:, 0])) ** 2
    # 손바닥(손목과 손가락 뿌리 사이)은 목에서 떨어져 있다
    wr = P[:, _J('l_wrist')]
    pal = torch.stack([wr + t * (P[:, _J(f'l_{f}1')] - wr) for f in FINGERS for t in (0.35, 0.7)], 1)
    L['palm'] = W['palm'] ** 2 * sq(torch.relu(14.0 - vn.neck_sd(pal)))
    # 관절 한계와 자연스러움
    L['limit'] = W['limit'] ** 2 * sq(torch.relu(x - A.hi) + torch.relu(A.lo - x))
    wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
    L['wrist'] = W['wrist'] ** 2 * sq(wrist_excess(wa)); L['wrist0'] = W['wrist0'] ** 2 * sq(wa - WRIST_MID)
    tw = ix['l_lowarm_twist']
    L['twistm'] = W['twistm'] ** 2 * torch.relu((A.lo[tw] + 0.12) - x[:, tw]) ** 2
    L['clav'] = W['clav'] ** 2 * sq(x[:, [ix['l_clavicle_ry'], ix['l_clavicle_rz']]])
    cp = ab = cu = co = 0
    for f in FINGERS:
        r1, r2, r3 = x[:, ix[f'l_{f}1_rz']], x[:, ix[f'l_{f}2_rz']], x[:, ix[f'l_{f}3_rz']]
        cp = cp + (r3 - 0.62 * r2) ** 2
        ab = ab + x[:, ix[f'l_{f}1_ry']] ** 2 + x[:, ix[f'l_{f}1_rx']] ** 2
        cu = cu + (r1 - 0.45) ** 2 + (r2 - 1.05) ** 2
        co = co + torch.relu((0.30 if f == 'pinky' else 0.45) - r3) ** 2 + torch.relu(0.45 - r2) ** 2      # 끝마디가 뒤로 꺾이거나 펴진 채 눕지 않게
    L['couple'] = W['couple'] ** 2 * cp; L['abd'] = W['abd'] ** 2 * ab; L['curl'] = W['curl'] ** 2 * cu; L['collapse'] = W['collapse'] ** 2 * co
    if ref is not None and W['ref']:
        L['ref'] = W['ref'] ** 2 * sq(x[:, :16] - ref[:, :16])
    tot = sum(v for v in L.values() if torch.is_tensor(v))
    return (tot, L) if parts else tot


def sk_solve(s, B=64, steps=600, seed=0, down=(1, 2, 3, 4), init=None, w=None, ref=None, semis=None, verbose=False):
    """여러 출발점에서 동시에 푼다. 반환: 손실 순으로 정렬한 자세 (B,36), 손실 (B,)"""
    g = torch.Generator().manual_seed(seed)
    x = torch.zeros(B, len(FREE))
    x[:, ARM7] = A.lo[ARM7] + torch.rand(B, 7, generator=g) * (A.hi[ARM7] - A.lo[ARM7])
    for f in FINGERS:
        x[:, ix[f'l_{f}1_rz']] = 0.5 + 0.3 * torch.rand(B, generator=g); x[:, ix[f'l_{f}2_rz']] = 1.1 + 0.3 * torch.rand(B, generator=g); x[:, ix[f'l_{f}3_rz']] = 0.7 + 0.2 * torch.rand(B, generator=g)
    if init is not None:
        n = init.shape[0]; x[:n] = init
        x[n:2 * n] = init + 0.05 * torch.randn(init.shape, generator=g)
    x.requires_grad_(True)
    opt = torch.optim.Adam([x], lr=0.04)
    for it in range(steps):
        opt.zero_grad()
        L = sk_loss(x, s, down, w, ref, semis)
        L.sum().backward(); opt.step()
        if it in (int(steps * 0.5), int(steps * 0.8)):
            for gr in opt.param_groups: gr['lr'] *= 0.4
    with torch.no_grad():
        L, parts = sk_loss(x, s, down, w, ref, semis, parts=True)
    o = torch.argsort(L)
    if verbose:
        b = int(o[0]); print('   뼈대 단계 최선:', {k: round(float(v[b]), 2) for k, v in parts.items() if torch.is_tensor(v)})
    return x.detach()[o], L.detach()[o]


with torch.no_grad():
    MCP_SPAN = float((_S0[_J('l_pinky1'), :3] - _S0[_J('l_index1'), :3]).norm()) * 10      # 검지 뿌리 ~ 소지 뿌리(mm)
PALM_SIGN = float(torch.sign(torch.cross(_S0[_J('l_index1'), :3] - _S0[_J('l_wrist'), :3], _S0[_J('l_pinky1'), :3] - _S0[_J('l_wrist'), :3], dim=-1) @ torch.tensor(A.marks['palm_dir'], dtype=torch.float32)))


def mcp_ik(Mi, Mp, n_t, B=48, steps=300, seed=0):
    """팔 7관절로 검지 뿌리·소지 뿌리 위치와 손바닥 방향을 맞춘다(뼈대만)."""
    g = torch.Generator().manual_seed(seed)
    Mi, Mp, n_t = torch.as_tensor(Mi, dtype=torch.float32), torch.as_tensor(Mp, dtype=torch.float32), _unit(n_t)
    x = torch.zeros(B, len(FREE))
    x[:, ARM7] = A.lo[ARM7] + torch.rand(B, 7, generator=g) * (A.hi[ARM7] - A.lo[ARM7])
    x.requires_grad_(True)
    opt = torch.optim.Adam([x], lr=0.05); mask = torch.zeros(len(FREE)); mask[ARM7] = 1
    tw = ix['l_lowarm_twist']
    for it in range(steps):
        opt.zero_grad()
        P, Q = state(x)
        w, i, p = P[:, _J('l_wrist')], P[:, _J('l_index1')], P[:, _J('l_pinky1')]
        n = PALM_SIGN * _unit(torch.cross(i - w, p - w, dim=-1))
        wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
        L = (((i - Mi) ** 2).sum(1) + ((p - Mp) ** 2).sum(1)) / 25 + 20 * (1 - n @ n_t) + 300 * ((torch.relu(x - A.hi) + torch.relu(A.lo - x)) ** 2).sum(1) \
            + 60 * (wrist_excess(wa) ** 2).sum(1) + ((wa - WRIST_MID) ** 2).sum(1) + 9 * torch.relu((A.lo[tw] + 0.12) - x[:, tw]) ** 2
        L.sum().backward(); x.grad *= mask; opt.step()
        if it == int(steps * 0.7):
            for gr in opt.param_groups: gr['lr'] = 0.012
    b = int(torch.argmin(L.detach()))
    return x.detach()[b:b + 1].clone(), float(L.detach()[b])


VARIANTS = {      # 손 틀의 출발 모양: (검지 뿌리 위치, 손가락 뿌리 줄 방향, 손바닥이 보는 쪽)
    'std': ([22.0, 24.0, -14.0], [0.80, 0.45, 0.40], [0.43, -0.80, 0.42]),
    'closed': ([24.0, 24.0, -14.0], [0.88, 0.36, 0.30], [0.33, -0.88, 0.34]),
    'low': ([20.0, 25.0, -20.0], [0.78, 0.50, 0.38], [0.45, -0.78, 0.44]),
}
CURL0 = {'index': (0.45, 1.45, 1.10), 'middle': (0.50, 1.30, 0.95), 'ring': (0.50, 1.20, 0.85), 'pinky': (0.45, 0.80, 0.60)}


def frame_init(s, variant='std'):
    Mi, k, n = VARIANTS[variant]
    dy = float(vn.string_y(s, 36.0) - vn.string_y('A', 36.0))
    k = _unit(k); n = _unit(_unit(n) - (_unit(n) @ k) * k)
    Mi = torch.tensor([Mi[0], Mi[1] + 0.15 * dy, Mi[2] - 0.6 * dy])
    Mp = Mi + MCP_SPAN * k + torch.tensor([0.0, 0.35 * dy, 0.1 * dy])
    x, l = mcp_ik(Mi, Mp, n)
    for f in FINGERS:
        for sfx, v in zip(('1_rz', '2_rz', '3_rz'), CURL0[f]):
            x[0, ix[f'l_{f}{sfx}']] = v
    return x, l


def sk_refine(x0, s, lifts=(12.0, 7.0, 3.0, 1.0, 0.0), iters=90, down=(1, 2, 3, 4), w=None, ref=None, semis=None, verbose=False):
    """뼈대 단계 다듬기: 손끝 목표를 위에서부터 차츰 내려 손가락이 위에서 내려앉게 한다."""
    x = x0.clone().requires_grad_(True)
    for lift in lifts:
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=iters, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l = sk_loss(x, s, down, w, ref, semis, lift=lift).sum(); l.backward(); return l
        opt.step(closure)
    with torch.no_grad():
        L, parts = sk_loss(x, s, down, w, ref, semis, parts=True)
    if verbose:
        print('    뼈대 단계:', round(float(L), 2), {k: round(float(v[0]), 2) for k, v in parts.items() if torch.is_tensor(v) and float(v[0]) > 0.01})
    return x.detach(), float(L)


if __name__ == '__main__':
    import sys, time
    # 기준점의 뼈대 예측이 실제 메시와 맞는지 확인
    torch.manual_seed(3)
    x = (A.lo + torch.rand(4, len(FREE)) * (A.hi - A.lo)) * 0.6
    with torch.no_grad():
        V, S = A.run(x, True); Vv = vn.to_violin(V, R_BV, O_BV)
        P, Q = state(x)
        for k in LM_JOINT:
            e = (landmark(P, Q, k) - Vv[:, A.marks[k]]).norm(dim=1)
            print(f'{k:12s} 뼈대 예측 오차 {e.mean():.2f}mm (최대 {e.max():.2f})')
    print('굵기(mm)', {f: [round(r, 1) for r in v] for f, v in RAD.items()})
    s = sys.argv[1] if len(sys.argv) > 1 else 'A'
    t = time.time(); X, L = sk_solve(s, verbose=True); print(f'{s}: {time.time() - t:.0f}초, 손실 상위', [round(float(v), 1) for v in L[:8]])
    torch.save(X[:8], f'results/sk_{s}.pt')
