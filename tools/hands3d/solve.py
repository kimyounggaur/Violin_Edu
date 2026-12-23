"""바이올린 왼손 자세 계산기 v0.2.

줄마다 '손 틀'(네 손가락을 모두 내려놓은 자세)을 접촉 목표와 연주 규칙으로 풀고,
그 틀에서 손가락을 들어 20음(4현 × 0~4번) 자세를 만든다. 손 모델은 MHR 왼팔(cm), 악기는 violin.py(mm).

  python3 solve.py frames [현...]   # 손 틀을 풀어 results/frames.json
  python3 solve.py notes            # 20음 자세를 results/notes.json
"""
import json, os, sys, time
import numpy as np, torch
import violin as vn
from hand import Arm, FREE, FINGERS

torch.manual_seed(0); np.random.seed(0)
OUT = 'results'; os.makedirs(OUT, exist_ok=True)
A = Arm()
R_BV, O_BV = vn.placement()
ix = {n: i for i, n in enumerate(FREE)}
FINGER_NO = {'index': 1, 'middle': 2, 'ring': 3, 'pinky': 4}
BASIC = {1: 2, 2: 4, 3: 5, 4: 7}                       # 손가락 번호 → 반음 수(기본 자리)
TIP_LIFT = 0.2                                         # 누른 손끝 기준점은 지판 위 0.2mm(줄이 살에 묻힌 상태)
HOVER = 10.0                                           # 든 손가락은 제 자리 위 10mm 에 떠 있다
_unit = lambda v: torch.nn.functional.normalize(torch.as_tensor(v, dtype=torch.float32), dim=-1)

# ----- 정점 묶음 -----
_J = A.J
HAND_JOINTS = [j for j, n in enumerate(A.jn) if n.startswith('l_') and any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb')) and 'twist' not in n]
HAND_V = torch.tensor(np.where(np.isin(A.dom, HAND_JOINTS))[0])
PALM_V = torch.tensor(np.where(np.isin(A.dom, [_J('l_wrist'), _J('l_pinky0'), _J('l_thumb0'), _J('l_thumb1')]))[0])
FT = torch.tensor(A.F)
ADJ = {k: torch.tensor(np.where((A.F == v).any(1))[0]) for k, v in A.marks.items() if isinstance(v, int)}


def _samples(joint_names, dense=False):
    """그 관절들을 따라가는 면 위의 표본점(정점·모서리 가운데·면 가운데). 반환: 정점 번호 (n,3), 무게 (n,3)"""
    js = [_J(n) for n in joint_names]
    vs = np.isin(A.dom, js)
    F = A.F[vs[A.F].any(1)]
    if dense:
        bw = [(i / 4, j / 4, 1 - i / 4 - j / 4) for i in range(5) for j in range(5 - i)]
    else:
        bw = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (1 / 3, 1 / 3, 1 / 3)]
    I = np.repeat(F, len(bw), 0); Wt = np.tile(np.array(bw, np.float32), (len(F), 1))
    return torch.tensor(I), torch.tensor(Wt)


_FJ = lambda f: [f'l_{f}1', f'l_{f}2', f'l_{f}3', f'l_{f}_null']      # 손끝 살은 끝관절(null)에 붙어 있다
FSAMP = {f: _samples(_FJ(f)) for f in FINGERS + ('thumb',)}
FSAMP_D = {f: _samples(_FJ(f), dense=True) for f in FINGERS + ('thumb',)}
IB_V = torch.tensor(np.where(A.dom == _J('l_index1'))[0])      # 검지 첫마디의 정점(목 옆면에 닿는 후보)


def _seg_radius(j0, j1):
    """뼈 j0→j1 둘레 살의 평균 굵기(mm, 기본 자세)"""
    with torch.no_grad():
        V0, S0 = A.run(torch.zeros(1, len(FREE)), False)
    V0, S0 = V0[0], S0[0, :, :3]
    a, b = S0[_J(j0)], S0[_J(j1)]
    d = V0[torch.tensor(np.where(A.dom == _J(j0))[0])] - a; ax = (b - a) / (b - a).norm(); t = d @ ax
    keep = (t > 0.15 * (b - a).norm()) & (t < 0.85 * (b - a).norm())
    return float((d[keep] - t[keep, None] * ax).norm(dim=1).mean()) * 10


SEP_PAIRS = [('index', 'middle'), ('middle', 'ring'), ('ring', 'pinky')]
SEP_T = torch.tensor([0.0, 0.25, 0.5, 0.75, 1.0])
SEP_RAD = {f: torch.tensor([_seg_radius(f'l_{f}2', f'l_{f}3')] * 5 + [_seg_radius(f'l_{f}3', f'l_{f}_null')] * 5) for f in FINGERS}
SQUEEZE = 0.8          # 이웃 손가락끼리 살이 눌려 붙는 것은 이만큼까지 허용(mm)


def finger_sep(Sv):
    """이웃 손가락의 가운데마디·끝마디가 서로 파고든 깊이(뼈 둘레 굵기로 어림). (B, n)"""
    def chain(f):
        j2, j3, jn = Sv[:, _J(f'l_{f}2')], Sv[:, _J(f'l_{f}3')], Sv[:, _J(f'l_{f}_null')]
        return torch.cat([j2[:, None] + SEP_T[None, :, None] * (j3 - j2)[:, None], j3[:, None] + SEP_T[None, :, None] * (jn - j3)[:, None]], 1)
    out = []
    for a, b in SEP_PAIRS:
        d = torch.cdist(chain(a), chain(b))
        out.append(torch.relu(SEP_RAD[a][None, :, None] + SEP_RAD[b][None, None, :] - SQUEEZE - d).flatten(1))
    return torch.cat(out, 1)


def pts(Vv, samp):
    I, Wt = samp
    return (Vv[:, I] * Wt[None, :, :, None]).sum(2)


def geom(x, correctives=True):
    V, S = A.run(x, correctives)
    return vn.to_violin(V, R_BV, O_BV), vn.to_violin(S[..., :3], R_BV, O_BV)       # mm, 바이올린 좌표


def fb_normal(y):
    y = float(y); return torch.tensor([0.0, y / vn.R_FB, float(np.sqrt(1 - (y / vn.R_FB) ** 2))])


def targets(s, semis=None):
    """손가락별 손끝 목표(누른 상태). semis: 손가락 번호 → 반음 수"""
    semis = semis or BASIC; out = {}
    for f, no in FINGER_NO.items():
        p = vn.press_point(s, semis[no]); p[2] += -vn.STR_R[s] + TIP_LIFT
        out[f] = torch.tensor(p, dtype=torch.float32)
    return out


def wall_sd(P, st, m_lat=0.4, m_top=0.4):
    """누르지 않은 줄 st 와 그 아래(지판까지)를 얇은 벽으로 본 부호 거리(바깥 +). 손가락 살이 이 벽에 들어가면 그 줄을 건드린 것."""
    x = P[..., 0].clamp(0.0, vn.FB_LEN)
    y = vn.NUT_Y[st] + (vn.BRIDGE_Y[st] - vn.NUT_Y[st]) * x / vn.L
    base = vn.fb_z(y)
    top = base + vn.H_NUT[st] + (vn.H_END[st] - vn.H_NUT[st]) * x / vn.FB_LEN + 2 * vn.STR_R[st]
    sd = torch.maximum((P[..., 1] - y).abs() - (vn.STR_R[st] + m_lat), P[..., 2] - (top + m_top))
    return torch.maximum(sd, (base - 1.5) - P[..., 2])            # 벽은 줄에서 지판 윗면까지만(그 아래는 목 자체가 막는다)


# 손목: ry = 옆꺾임(− 가 소지 쪽), rz = 굽힘(+ 가 손바닥 쪽). 소지 쪽 23도, 손바닥 쪽 11도, 손등 쪽 6도까지는 자유롭게 둔다(손등 쪽으로 꺾인 '무너진 손목'은 피한다).
WRIST_LO, WRIST_HI = torch.tensor([-0.40, -0.10]), torch.tensor([0.10, 0.20])
WRIST_MID = torch.tensor([-0.15, 0.05])


def wrist_excess(wa):
    return torch.relu(wa - WRIST_HI) + torch.relu(WRIST_LO - wa)


WEIGHTS = dict(tip=3.0, hover=0.6, steep=6.0, wall=3.0, pen=3.0, thumb=2.0, thumb_pos=0.25, thumb_dir=3.0, ibase=0.12, ibase_x=0.1, gap=0.35,
               limit=30.0, wrist=14.0, wrist0=0.8, twistm=3.0, clav=4.0, couple=1.2, abd=0.5, curl=0.25, collapse=6.0, ref=0.0, ref_f=0.0, ref_up=0.0, anchor=0.0, sep=2.0)
STEEP_MIN = {'index': 45.0, 'middle': 45.0, 'ring': 42.0, 'pinky': 30.0}     # 끝마디가 지판과 이루는 각의 하한(도)


def anchors(Vv, Sv):
    """손 틀의 자리표: 손목·검지 뿌리·소지 뿌리 관절과 엄지 지문면의 위치 (B,4,3)"""
    return torch.stack([Sv[:, _J('l_wrist')], Sv[:, _J('l_index1')], Sv[:, _J('l_pinky1')], Vv[:, A.marks['thumb_pad']]], 1)


def residuals(x, s, down=(1, 2, 3, 4), correctives=True, w=None, ref=None, semis=None, anchor=None):
    """잔차 묶음(이름 → 텐서). 제곱합이 목적 함수. down: 누르는 손가락 번호, ref: 붙어 있을 기준 자세(손 틀)."""
    W = dict(WEIGHTS)
    if w: W.update(w)
    Vv, Sv = geom(x, correctives)
    r = {}
    tg = targets(s, semis)
    tips, hov, st_ = [], [], []
    for f in FINGERS:
        no = FINGER_NO[f]; tip = Vv[:, A.marks[f + '_tip']]; nfb = fb_normal(tg[f][1])
        if no in down:
            tips.append(tip - tg[f])
            ax = _unit(Sv[:, _J(f'l_{f}_null')] - Sv[:, _J(f'l_{f}3')])             # 끝마디 방향(손끝 쪽)
            elev = torch.asin((-(ax @ nfb)).clamp(-0.999, 0.999))                   # 지판에 내리꽂는 각
            st_.append(torch.relu(np.radians(STEEP_MIN[f]) - elev))
        else:
            d = tip - (tg[f] + HOVER * nfb)
            hov.append(torch.cat([0.15 * d[:, :2], d[:, 2:]], 1))                   # 든 손가락: 제 자리 위에 떠 있음(높이만 맞추고 옆으로는 느슨하게)
    if tips: r['tip'] = W['tip'] * torch.cat(tips, 1)
    if hov: r['hover'] = W['hover'] * torch.cat(hov, 1)
    if st_: r['steep'] = W['steep'] * torch.stack(st_, 1)
    # 다른 줄을 건드리지 않음: 손가락 살이 이웃 줄(과 그 아래)에 들어가지 않는다
    wl = []
    for f in FINGERS + ('thumb',):
        P = pts(Vv, FSAMP[f])
        for st in vn.STRINGS:
            if st == s and (f == 'thumb' or FINGER_NO[f] in down):
                continue
            wl.append(torch.relu(-wall_sd(P, st)))
    r['wall'] = W['wall'] * torch.cat(wl, 1)
    # 손이 목·지판을 파고들지 않음
    r['pen'] = W['pen'] * torch.relu(-vn.neck_sd(Vv[:, HAND_V]) - 0.4)
    if W.get('sep'): r['sep'] = W['sep'] * finger_sep(Sv)                           # 이웃 손가락끼리 겹치지 않음(살짝 눌려 붙는 정도만)
    # 엄지 지문면이 목의 G현 쪽 옆면에, 첫째 손가락 맞은편 언저리에
    tp = Vv[:, A.marks['thumb_pad']]
    hw = vn.width(tp[:, 0].clamp(0, 130)) / 2
    r['thumb'] = W['thumb'] * torch.stack([vn.neck_sd(tp), torch.relu(tp[:, 1] + hw * 0.6)], 1)
    x1 = vn.stop_x(2)
    r['thumb_pos'] = W['thumb_pos'] * torch.stack([torch.relu(tp[:, 0] - (x1 + 14)) + torch.relu((x1 - 16) - tp[:, 0]), torch.relu(tp[:, 2] - 1.0) + torch.relu(-13.0 - tp[:, 2])], 1)
    ta = _unit(Sv[:, _J('l_thumb_null')] - Sv[:, _J('l_thumb3')])
    tt = Vv[:, A.marks['thumb_tip']]
    r['thumb_dir'] = W['thumb_dir'] * torch.stack([torch.relu(torch.acos((ta @ _unit([-0.25, -0.15, 0.95])).clamp(-0.999, 0.999)) - np.radians(30.0)),
                                                   0.1 * (torch.relu(tt[:, 2] - 12.0) + torch.relu(-3.0 - tt[:, 2]))], 1)
    # 검지 뿌리 옆면이 너트 가까이에서 목의 E현 쪽 옆면에 닿거나 3mm 안쪽
    ibv = Vv[:, IB_V]; sd = vn.neck_sd(ibv)
    k = 0.6; soft = -torch.logsumexp(-sd / k, 1) * k + k * np.log(sd.shape[1])      # 부드러운 최솟값(가장 가까운 곳)
    ib = Vv[:, A.marks['index_base']]
    r['ibase'] = W['ibase'] * torch.stack([torch.relu(soft - 3.0), torch.relu(-ib[:, 1])], 1)
    r['ibase_x'] = W['ibase_x'] * (torch.relu(ib[:, 0] - 30.0) + torch.relu(4.0 - ib[:, 0]))[:, None]
    # 손바닥과 엄지 두덩은 목에서 떨어져 있다
    r['gap'] = W['gap'] * torch.relu(2.5 - vn.neck_sd(Vv[:, PALM_V]))
    # 관절 한계와 자연스러움
    r['limit'] = W['limit'] * (torch.relu(x - A.hi) + torch.relu(A.lo - x))
    wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
    r['wrist'] = W['wrist'] * wrist_excess(wa)
    r['wrist0'] = W['wrist0'] * (wa - WRIST_MID)
    tw = ix['l_lowarm_twist']
    r['twistm'] = W['twistm'] * torch.relu((A.lo[tw] + 0.12) - x[:, tw:tw + 1])     # 아래팔 뒤침은 한계에서 7도 여유 → 팔꿈치가 안쪽으로 든다
    r['clav'] = W['clav'] * x[:, [ix['l_clavicle_ry'], ix['l_clavicle_rz']]]
    cp, ab, cu, co = [], [], [], []
    for f in FINGERS:
        r1, r2, r3 = x[:, ix[f'l_{f}1_rz']], x[:, ix[f'l_{f}2_rz']], x[:, ix[f'l_{f}3_rz']]
        cp.append(r3 - 0.62 * r2)
        ab += [x[:, ix[f'l_{f}1_ry']], x[:, ix[f'l_{f}1_rx']]]
        cu += [r1 - 0.45, r2 - 1.05]
        co += [torch.relu((0.30 if f == 'pinky' else 0.45) - r3), torch.relu(0.45 - r2)]      # 끝마디가 펴진 채 눕지 않게
    r['couple'] = W['couple'] * torch.stack(cp, 1); r['abd'] = W['abd'] * torch.stack(ab, 1)
    r['curl'] = W['curl'] * torch.stack(cu, 1); r['collapse'] = W['collapse'] * torch.stack(co, 1)
    if anchor is not None and W.get('anchor'):
        r['anchor'] = W['anchor'] * (anchors(Vv, Sv) - anchor)                      # 손바닥과 엄지는 손 틀의 자리에 그대로(같은 현에서는 손가락만 움직인다)
    if ref is not None and (W['ref'] or W['ref_f']):
        nf = len(FREE) - 20
        r['ref'] = W['ref'] * (x[:, :nf] - ref[:, :nf])                             # 팔·손목·엄지는 손 틀에 붙어 있다
        keep = [ix[f'l_{f}{sfx}'] for f in FINGERS if FINGER_NO[f] in down for sfx in ('1_ry', '1_rz', '2_rz', '3_rz', '1_rx')]
        if keep: r['ref_f'] = W['ref_f'] * (x[:, keep] - ref[:, keep])
        up = [ix[f'l_{f}{sfx}'] for f in FINGERS if FINGER_NO[f] not in down for sfx in ('1_ry', '2_rz', '3_rz', '1_rx')]
        if up and W.get('ref_up'): r['ref_up'] = W['ref_up'] * (x[:, up] - ref[:, up])      # 든 손가락은 굽은 모양 그대로, 뿌리 관절로 든다
    return r


def loss(x, s, **kw):
    r = residuals(x, s, **kw)
    return sum((v ** 2).sum() for v in r.values()), r


# ----- 초기값: 뼈대만으로 팔 자세 -----
ARM7 = [ix[k] for k in ('l_uparm_twist', 'l_uparm_ry', 'l_uparm_rz', 'l_elbow_bend', 'l_lowarm_twist', 'l_wrist_ry', 'l_wrist_rz')]
with torch.no_grad():
    _S0 = A.skeleton(torch.zeros(1, len(FREE)))[0, :, :3]
_n0 = torch.cross(_S0[_J('l_index1')] - _S0[_J('l_wrist')], _S0[_J('l_pinky1')] - _S0[_J('l_wrist')], dim=-1)
PALM_SIGN = float(torch.sign(_n0 @ torch.tensor(A.marks['palm_dir'], dtype=torch.float32)))


def hand_axes(Sv):
    """뼈대(바이올린 좌표)에서 손목 위치, 손바닥 법선(손바닥이 보는 쪽), 손가락 뿌리 줄의 방향(검지→소지), 팔꿈치"""
    w, i, p = Sv[:, _J('l_wrist')], Sv[:, _J('l_index1')], Sv[:, _J('l_pinky1')]
    n = PALM_SIGN * _unit(torch.cross(i - w, p - w, dim=-1))
    return w, n, _unit(p - i), Sv[:, _J('l_lowarm')]


def arm_ik(w_t, n_t, k_t, B=48, steps=320, seed=0):
    """뼈대만으로: 손목 위치·손바닥 방향·손가락 뿌리 줄 방향을 맞추는 팔 자세(관절 한계 안)."""
    g = torch.Generator().manual_seed(seed)
    w_t, n_t, k_t = torch.as_tensor(w_t, dtype=torch.float32), _unit(n_t), _unit(k_t)
    x = torch.zeros(B, len(FREE))
    x[:, ARM7] = A.lo[ARM7] + torch.rand(B, 7, generator=g) * (A.hi[ARM7] - A.lo[ARM7])
    x.requires_grad_(True)
    opt = torch.optim.Adam([x], lr=0.05)
    mask = torch.zeros(len(FREE)); mask[ARM7] = 1
    for it in range(steps):
        opt.zero_grad()
        w, n, k, e = hand_axes(vn.to_violin(A.skeleton(x)[..., :3], R_BV, O_BV))
        L = ((w - w_t) ** 2).sum(1) / 25 + 30 * (1 - n @ n_t) + 30 * (1 - k @ k_t) \
            + 300 * (torch.relu(x - A.hi + 0.1) ** 2 + torch.relu(A.lo + 0.1 - x) ** 2).sum(1) + (x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]] ** 2).sum(1)
        L.sum().backward(); x.grad *= mask; opt.step()
        if it == int(steps * 0.7):
            for gr in opt.param_groups: gr['lr'] = 0.012
    b = int(torch.argmin(L.detach()))
    return x.detach()[b:b + 1].clone(), float(L.detach()[b])


HAND_SHAPES = {     # (손목 위치 mm, 손바닥 법선, 손가락 뿌리 줄 방향) — 초기값일 뿐, 최종 자세는 접촉 조건이 정한다
    'open': ([100.0, 32.0, -72.0], [0.45, -0.85, 0.27], [0.90, 0.30, -0.30]),      # 검지 뿌리가 너트 곁, 손가락이 브리지 쪽으로 기움
    'closed': ([110.0, 22.0, -75.0], [0.18, -0.976, 0.127], [0.95, 0.2, 0.2]),     # 손가락 뿌리 줄이 목과 나란함
}


def start_pose(s, shape='open'):
    w_t, n_t, k_t = HAND_SHAPES[shape]
    w_t = [w_t[0], w_t[1] + 0.6 * vn.NUT_Y[s], w_t[2] + 0.2 * abs(vn.NUT_Y[s])]
    x, l = arm_ik(w_t, n_t, k_t)
    for f in FINGERS:
        x[0, ix[f'l_{f}1_rz']] = 0.45; x[0, ix[f'l_{f}2_rz']] = 1.05; x[0, ix[f'l_{f}3_rz']] = 0.65
    return x, l


# ----- 풀이 -----
def minimize(x0, s, iters=(250, 120), w=None, verbose=False, polish=0, **kw):
    x = x0.clone().requires_grad_(True)
    stages = [(n, k > 0, w) for k, n in enumerate(iters) if n] + ([(polish, True, dict(w or {}, tip=30.0, wall=10.0, limit=max(100.0, (w or {}).get('limit', 0))))] if polish else [])
    for n, cor, ww in stages:
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=n, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l, _ = loss(x, s, correctives=cor, w=ww, **kw); l.backward(); return l
        opt.step(closure)
    with torch.no_grad():
        l, r = loss(x, s, correctives=True, w=w, **kw)
    if verbose:
        print('   ', {k: round(float((v ** 2).sum()), 3) for k, v in r.items()})
    return x.detach(), float(l), r


def solve_frame(s, init=None, verbose=True, shapes=('open', 'closed')):
    t0 = time.time(); cands = []
    if init is not None:
        cands.append(('이웃 현에서 이어받음', init))
    for sh in shapes:
        x0, l0 = start_pose(s, sh); cands.append((sh, x0))
    best = None
    for name, xi in cands:
        x, l, r = minimize(xi, s, iters=(220, 60))
        if verbose: print(f'  {s} 후보 {name}: 손실 {l:.2f}')
        if best is None or l < best[1]: best = (x, l, name)
    x, l, r = minimize(best[0], s, iters=(0, 200), verbose=verbose, polish=80)
    if verbose: print(f'{s}현 손 틀: 손실 {l:.2f} ({best[2]}), {time.time() - t0:.0f}초')
    return x, l


def metrics(x, s, down=(1, 2, 3, 4), semis=None):
    """자세 검사값(mm, 도)."""
    with torch.no_grad():
        Vv, Sv = geom(x)
        tg = targets(s, semis); m = {}
        m['tip_err'] = {FINGER_NO[f]: round(float((Vv[0, A.marks[f + '_tip']] - tg[f]).norm()), 2) for f in FINGERS if FINGER_NO[f] in down}
        m['hover'] = {FINGER_NO[f]: round(float(Vv[0, A.marks[f + '_tip'], 2] - tg[f][2]), 1) for f in FINGERS if FINGER_NO[f] not in down}
        cl = {}
        for st in vn.STRINGS:
            d = []
            for f in FINGERS + ('thumb',):
                if st == s and (f == 'thumb' or FINGER_NO[f] in down): continue
                d.append(float(wall_sd(pts(Vv, FSAMP_D[f]), st, 0.0, 0.0).min()))
            if d: cl[st] = round(min(d), 2)
        m['string_clear'] = cl                                           # 다른 줄(과 그 아래)까지의 여유. 음수면 닿음
        m['touch'] = {f'{f}>{st}': round(float(wall_sd(pts(Vv, FSAMP_D[f]), st, 0.0, 0.0).min()), 2) for f in FINGERS + ('thumb',) for st in vn.STRINGS
                      if not (st == s and (f == 'thumb' or FINGER_NO[f] in down)) and float(wall_sd(pts(Vv, FSAMP_D[f]), st, 0.0, 0.0).min()) < 0.3}
        m['neck_pen'] = round(float(-vn.neck_sd(Vv[0, HAND_V]).min()), 2)  # 목·지판을 파고든 깊이(양수면 파고듦)
        lim = torch.maximum(x - A.hi, A.lo - x)[0]
        m['limit_over'] = round(float(lim.max()), 3)
        m['wrist_deg'] = [round(float(np.degrees(x[0, ix[k]])), 1) for k in ('l_wrist_ry', 'l_wrist_rz')]
        m['twist_margin_deg'] = round(float(np.degrees(x[0, ix['l_lowarm_twist']] - A.lo[ix['l_lowarm_twist']])), 1)
        m['thumb_gap'] = round(float(vn.neck_sd(Vv[0, A.marks['thumb_pad']][None])), 2)
        m['ibase_gap'] = round(float(vn.neck_sd(Vv[0, IB_V]).min()), 2)
        m['steep_deg'] = {}
        for f in FINGERS:
            if FINGER_NO[f] in down:
                ax = _unit(Sv[0, _J(f'l_{f}_null')] - Sv[0, _J(f'l_{f}3')])
                m['steep_deg'][FINGER_NO[f]] = round(float(np.degrees(torch.asin(-(ax @ fb_normal(tg[f][1]))))), 0)
        m['elbow_v'] = [round(float(v)) for v in Sv[0, _J('l_lowarm')]]
        m['wrist_v'] = [round(float(v)) for v in Sv[0, _J('l_wrist')]]
        eb = O_BV + (Sv[0, _J('l_lowarm')].numpy() @ R_BV) / 10
        m['elbow_body_cm'] = [round(float(v), 1) for v in eb]
    return m


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'frames'
    if cmd == 'frames':
        order = sys.argv[2:] or ['A', 'D', 'G', 'E']
        frames = json.load(open(f'{OUT}/frames.json')) if os.path.exists(f'{OUT}/frames.json') else {}
        for s in order:
            nb = {'D': 'A', 'G': 'D', 'E': 'A'}.get(s)
            init = torch.tensor([frames[nb]['x']]) if nb in frames else None
            x, l = solve_frame(s, init=init)
            m = metrics(x, s)
            frames[s] = dict(x=x[0].tolist(), loss=l, metrics=m)
            print('   ', m)
            json.dump(frames, open(f'{OUT}/frames.json', 'w'))
