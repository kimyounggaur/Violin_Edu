"""오른손 활 잡기 자세를 계산한다(MHR 오른팔, 임시 손).

활 좌표(bow.py)에서 접촉을 정한다:
  엄지 끝  → 프로그 앞, 활대 밑-안쪽 (굽힌 엄지)
  중지     → 엄지 맞은편에서 활대를 넘어 끝마디가 프로그 바깥면(페룰 곁)에
  약지     → 프로그 바깥면(자개 눈 곁)에 손끝
  검지     → 감은 줄 위에서 가운데마디가 활대에 얹힘
  소지     → 프로그 뒤쪽 활대 위에 손끝(굽힌 채)
단계: 손바닥 자리(팔로 맞춤) → 손가락 → 엄지 → 전체(뼈대) → 살로 다듬기.

  python3 bowhold.py          # results/bowhold.json
"""
import json, os, sys, time
import numpy as np, torch
import violin as vn, bow
from hand import Arm, FREE, FINGERS

torch.manual_seed(0)
OUT = 'results'
AR = Arm(side='r')
R_BV, O_BV = vn.placement()
HOLD_STRING, HOLD_UC = 'A', 300.0                      # 자세를 푸는 기준 자리: A현, 활털 300mm(가운데 조금 아래)
RB, OB = bow.frame(HOLD_STRING, HOLD_UC)
ix = {n: i for i, n in enumerate(FREE)}                # 이름은 'l_...' 로 적는다(오른팔에서는 r_ 로 읽힌다)
_J = AR.J
_unit = lambda v: torch.nn.functional.normalize(torch.as_tensor(v, dtype=torch.float32), dim=-1)
ARM9 = list(range(9)); ARM7 = list(range(2, 9))
THUMB = [ix[n] for n in ('l_thumb0_ry', 'l_thumb0_rz', 'l_thumb1_rx', 'l_thumb1_ry', 'l_thumb1_rz', 'l_thumb2_rz', 'l_thumb3_rz')]
FING = [ix[f'l_{f}{s}'] for f in FINGERS for s in ('1_ry', '1_rz', '2_rz', '3_rz', '1_rx')]
ALL = list(range(len(FREE)))
RT = torch.tensor(R_BV.T, dtype=torch.float32); RBT = torch.tensor(RB.T, dtype=torch.float32)
O_BV_T = torch.tensor(O_BV, dtype=torch.float32); OB_T = torch.tensor(OB, dtype=torch.float32)


def body_to_bow(p_cm, RBt=RBT, OBt=OB_T):
    return ((p_cm - O_BV_T) @ RT * 10 - OBt) @ RBt


def dir_to_bow(d, RBt=RBT):
    return d @ RT @ RBt


def qrot(q, v):
    qv, w = q[..., :3], q[..., 3:4]
    t = 2 * torch.cross(qv, v.expand_as(qv), dim=-1)
    return v + w * t + torch.cross(qv, t, dim=-1)


with torch.no_grad():
    _V0, _S0 = AR.run(torch.zeros(1, len(FREE)), False)
    _V0, _S0 = _V0[0], _S0[0]
LM_JOINT = {f'{f}_tip': f'l_{f}3' for f in FINGERS}
LM_JOINT.update({f'{f}_pad': f'l_{f}3' for f in FINGERS}, thumb_tip='l_thumb3', thumb_pad='l_thumb3')
_qinv = lambda q, v: qrot(torch.cat([-q[..., :3], q[..., 3:4]], -1), v)
LM_OFF = {k: _qinv(_S0[_J(j), 3:7], _V0[AR.marks[k]] - _S0[_J(j), :3]) for k, j in LM_JOINT.items()}
CHAIN = {f: [f'l_{f}1', f'l_{f}2', f'l_{f}3', f'l_{f}_null'] for f in FINGERS}
CHAIN['thumb'] = ['l_thumb1', 'l_thumb2', 'l_thumb3', 'l_thumb_null']


def _radius(j0, j1):
    a, b = _S0[_J(j0), :3], _S0[_J(j1), :3]
    d = _V0[torch.tensor(np.where(AR.dom == _J(j0))[0])] - a; ax = (b - a) / (b - a).norm(); t = d @ ax
    keep = (t > 0.15 * (b - a).norm()) & (t < 0.85 * (b - a).norm())
    return float((d[keep] - t[keep, None] * ax).norm(dim=1).mean()) * 10


RAD = {f: [_radius(c[k], c[k + 1]) for k in range(3)] for f, c in CHAIN.items()}
RAD['thumb'][0] = min(RAD['thumb'][0], 11.0)
PALM_SIGN = float(torch.sign(torch.cross(_S0[_J('l_index1'), :3] - _S0[_J('l_wrist'), :3], _S0[_J('l_pinky1'), :3] - _S0[_J('l_wrist'), :3], dim=-1) @ torch.tensor(AR.marks['palm_dir'], dtype=torch.float32)))
MCP_SPAN = float((_S0[_J('l_pinky1'), :3] - _S0[_J('l_index1'), :3]).norm()) * 10

# ----- 접촉 목표(활 좌표, mm) -----
SW = bow.STICK_W
RS = bow.R0
T_THUMB = torch.tensor([4.0, 0.0, SW]) + (RS + 0.5 + 0.2) * _unit([0.0, 0.55, -0.84])        # 프로그 앞, 가죽 감은 활대의 밑-안쪽
T_MIDDLE = torch.tensor([-2.0, -(bow.FROG['half'] + 0.4), 7.5])                                # 프로그 바깥면, 페룰 곁
T_RING = torch.tensor([-19.0, -(bow.FROG['half'] + 0.4), 9.5])                                 # 프로그 바깥면, 눈 곁
T_PINKY = torch.tensor([-38.0, 0.0, SW]) + (RS + 0.2) * _unit([0.0, 0.35, 0.94])               # 활대 위-안쪽
INDEX_U = (23.0, 33.0)                                                                         # 검지가 얹히는 구간(감은 줄 위)
THUMB_DIR = _unit([0.15, -0.65, 0.75])                                                         # 엄지 끝마디가 향하는 쪽(안쪽 아래에서 바깥 위로)

W0 = dict(thumb=3.0, thumb_dir=3.0, thumb_bend=4.0, mid_tip=2.5, mid_wrap=1.5, ring_tip=2.5, pinky_tip=3.0, index_wrap=2.0, index_u=0.3, index_tip=1.0, pen=2.0, palm=0.4,
          limit=30.0, wrist=10.0, wrist0=0.6, twistm=3.0, clav=5.0, couple=1.0, abd=0.6, curl=0.35, collapse=5.0, lean=1.0)
# 손목: 옆꺾임(ry, - 가 소지 쪽)과 굽힘(rz, + 가 손바닥 쪽)의 편한 범위
WR_LO, WR_HI, WR_MID = torch.tensor([-0.30, -0.10]), torch.tensor([0.15, 0.30]), torch.tensor([-0.05, 0.08])
CURL = {'index': (0.55, 0.95, 0.60), 'middle': (0.60, 0.80, 0.40), 'ring': (0.60, 0.80, 0.40), 'pinky': (0.45, 0.80, 0.45)}
TS = torch.tensor([0.0, 0.25, 0.5, 0.75, 1.0])


def axis_dist(p):
    """활대 중심선까지의 거리와, 중심선에서 본 방향 (v, w) 성분"""
    ws = bow.stick_w(p[..., 0])
    d = torch.stack([p[..., 1], p[..., 2] - ws], -1)
    return d.norm(dim=-1), d


def sk_state(x, RBt=RBT, OBt=OB_T):
    S = AR.skeleton(x)
    return body_to_bow(S[..., :3], RBt, OBt), S[..., 3:7], S


def landmark(P, S, key, RBt=RBT):
    j = _J(LM_JOINT[key])
    return P[:, j] + dir_to_bow(qrot(S[:, j, 3:7], LM_OFF[key]), RBt) * 10


def sk_loss(x, w=None, parts=False, lift=0.0):
    """뼈대 단계 손실(묶음). lift: 손가락 목표를 활대에서 띄운 거리(위에서 내려앉히기)."""
    W = dict(W0)
    if w: W.update(w)
    P, Q, S = sk_state(x)
    sq = lambda t: (t ** 2).reshape(t.shape[0], -1).sum(1)
    L = {}
    up = torch.tensor([0.0, 0.0, lift])
    # 엄지
    tt = landmark(P, S, 'thumb_tip')
    L['thumb'] = W['thumb'] ** 2 * sq(tt - (T_THUMB - 0.5 * up))
    c = [P[:, _J(n)] for n in CHAIN['thumb']]
    ta = _unit(c[3] - c[2])
    L['thumb_dir'] = W['thumb_dir'] ** 2 * torch.relu(torch.acos((ta @ THUMB_DIR).clamp(-0.999, 0.999)) - np.radians(30.0)) ** 2
    L['thumb_bend'] = W['thumb_bend'] ** 2 * (torch.relu(0.60 - x[:, ix['l_thumb3_rz']]) ** 2 + torch.relu(0.10 - x[:, ix['l_thumb2_rz']]) ** 2 + torch.relu(x[:, ix['l_thumb2_rz']] - 0.75) ** 2 + torch.relu(x[:, ix['l_thumb3_rz']] - 1.0) ** 2)
    # 중지: 손끝은 프로그 바깥면, 끝마디 관절은 활대를 감싼다(활대 위-바깥쪽)
    L['mid_tip'] = W['mid_tip'] ** 2 * sq(landmark(P, S, 'middle_tip') - (T_MIDDLE + up * torch.tensor([0.0, -0.6, 0.6])))
    j3 = P[:, _J('l_middle3')]; d, dv = axis_dist(j3)
    L['mid_wrap'] = W['mid_wrap'] ** 2 * ((d - (RS + 0.5 + RAD['middle'][1] * 0.95 + lift)) ** 2 + torch.relu(dv[:, 0] + 2.0) ** 2 + torch.relu(SW + 3.0 - j3[:, 2]) ** 2)
    # 약지·소지
    L['ring_tip'] = W['ring_tip'] ** 2 * sq(landmark(P, S, 'ring_tip') - (T_RING + up * torch.tensor([0.0, -0.6, 0.6])))
    L['pinky_tip'] = W['pinky_tip'] ** 2 * sq(landmark(P, S, 'pinky_tip') - (T_PINKY + up))
    # 검지: 가운데마디 가운데가 활대에 얹힌다
    m = P[:, _J('l_index2')] + 0.35 * (P[:, _J('l_index3')] - P[:, _J('l_index2')]); d, dv = axis_dist(m)
    L['index_wrap'] = W['index_wrap'] ** 2 * ((d - (RS + 0.3 + RAD['index'][1] * 0.95 + lift)) ** 2 + torch.relu(SW + 2.0 - m[:, 2]) ** 2)
    L['index_u'] = W['index_u'] ** 2 * (torch.relu(m[:, 0] - INDEX_U[1]) + torch.relu(INDEX_U[0] - m[:, 0])) ** 2
    it = landmark(P, S, 'index_tip')
    L['index_tip'] = W['index_tip'] ** 2 * (torch.relu(3.0 - it[:, 2]) ** 2 + torch.relu(it[:, 1] + RS + 2.0) ** 2 * 0 + torch.relu(it[:, 1] + 16.0) ** 2)   # 검지 끝은 활털보다 위, 활대에서 멀리 벌어지지 않게
    # 손가락이 활을 파고들지 않음(굵기를 가진 뼈로 어림, 1.5mm 눌림은 허용)
    pen = 0
    for f in FINGERS + ('thumb',):
        c = [P[:, _J(n)] for n in CHAIN[f]]
        for k in range(3):
            ts = TS[:4] if k == 2 else TS                                           # 끝마디의 끝은 접촉 조건이 맡는다
            pts = c[k][:, None] + ts[None, :, None] * (c[k + 1] - c[k])[:, None]
            pen = pen + sq(torch.relu(RAD[f][k] - 1.5 - bow.sdf(pts)))
    L['pen'] = W['pen'] ** 2 * pen
    wr = P[:, _J('l_wrist')]
    pal = torch.stack([wr + t * (P[:, _J(f'l_{f}1')] - wr) for f in FINGERS for t in (0.4, 0.75)], 1)
    L['palm'] = W['palm'] ** 2 * sq(torch.relu(16.0 - bow.sdf(pal)))
    # 손가락이 팁 쪽으로 조금 기운다(뿌리보다 손끝이 팁 쪽): 검지·중지
    L['lean'] = W['lean'] ** 2 * sum(torch.relu(P[:, _J(f'l_{f}1'), 0] + 4.0 - P[:, _J(f'l_{f}3'), 0]) ** 2 for f in ('index', 'middle')) * 0.01
    # 관절 한계와 자연스러움
    L['limit'] = W['limit'] ** 2 * sq(torch.relu(x - AR.hi) + torch.relu(AR.lo - x))
    wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
    L['wrist'] = W['wrist'] ** 2 * sq(torch.relu(wa - WR_HI) + torch.relu(WR_LO - wa)); L['wrist0'] = W['wrist0'] ** 2 * sq(wa - WR_MID)
    tw = ix['l_lowarm_twist']
    L['twistm'] = W['twistm'] ** 2 * (torch.relu((AR.lo[tw] + 0.15) - x[:, tw]) ** 2 + torch.relu(x[:, tw] - (AR.hi[tw] - 0.15)) ** 2)
    L['clav'] = W['clav'] ** 2 * sq(x[:, [ix['l_clavicle_ry'], ix['l_clavicle_rz']]])
    cp = ab = cu = co = 0
    for f in FINGERS:
        r1, r2, r3 = x[:, ix[f'l_{f}1_rz']], x[:, ix[f'l_{f}2_rz']], x[:, ix[f'l_{f}3_rz']]
        cp = cp + (r3 - 0.55 * r2) ** 2
        ab = ab + x[:, ix[f'l_{f}1_ry']] ** 2 + x[:, ix[f'l_{f}1_rx']] ** 2
        cu = cu + (r1 - CURL[f][0]) ** 2 + (r2 - CURL[f][1]) ** 2
        co = co + torch.relu(0.15 - r3) ** 2 + torch.relu(0.35 - r2) ** 2              # 손가락이 펴진 채 굳지 않게(특히 소지)
    L['couple'] = W['couple'] ** 2 * cp; L['abd'] = W['abd'] ** 2 * ab; L['curl'] = W['curl'] ** 2 * cu; L['collapse'] = W['collapse'] ** 2 * co
    tot = sum(L.values())
    return (tot, L) if parts else tot


def palm_ik(Mi, Mp, n_t, B=48, steps=300, seed=0):
    """팔 7관절로 검지 뿌리·소지 뿌리 자리와 손바닥 방향을 맞춘다(활 좌표 목표)."""
    g = torch.Generator().manual_seed(seed)
    Mi, Mp, n_t = torch.as_tensor(Mi, dtype=torch.float32), torch.as_tensor(Mp, dtype=torch.float32), _unit(n_t)
    x = torch.zeros(B, len(FREE)); x[:, ARM7] = AR.lo[ARM7] + torch.rand(B, 7, generator=g) * (AR.hi[ARM7] - AR.lo[ARM7])
    x.requires_grad_(True); opt = torch.optim.Adam([x], lr=0.05); mask = torch.zeros(len(FREE)); mask[ARM7] = 1
    for it in range(steps):
        opt.zero_grad()
        P, Q, S = sk_state(x)
        w, i, p = P[:, _J('l_wrist')], P[:, _J('l_index1')], P[:, _J('l_pinky1')]
        n = PALM_SIGN * _unit(torch.cross(i - w, p - w, dim=-1))
        wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
        L = (((i - Mi) ** 2).sum(1) + ((p - Mp) ** 2).sum(1)) / 25 + 20 * (1 - n @ n_t) + 300 * ((torch.relu(x - AR.hi) + torch.relu(AR.lo - x)) ** 2).sum(1) \
            + 40 * ((torch.relu(wa - WR_HI) + torch.relu(WR_LO - wa)) ** 2).sum(1) + ((wa - WR_MID) ** 2).sum(1)
        L.sum().backward(); x.grad *= mask; opt.step()
        if it == int(steps * 0.7):
            for gr in opt.param_groups: gr['lr'] = 0.012
    b = int(torch.argmin(L.detach()))
    return x.detach()[b:b + 1].clone(), float(L.detach()[b])


PALMS = {       # 손바닥 자리 후보(활 좌표): (검지 뿌리, 소지 뿌리 방향 단위벡터에 가까운 값, 손바닥이 보는 쪽)
    'flat': ([8.0, 20.0, 57.0], [-0.97, 0.07, 0.22], [0.0, -0.25, -0.97]),
    'pron': ([10.0, 18.0, 52.0], [-0.95, 0.05, 0.31], [0.05, -0.35, -0.93]),      # 검지 쪽으로 더 기운 손
}


def masked_lbfgs(x0, free, w=None, lifts=(0.0,), iters=120):
    x = x0.clone().requires_grad_(True); mask = torch.zeros(len(FREE)); mask[free] = 1
    for lift in lifts:
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=iters, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l = sk_loss(x, w=w, lift=lift).sum(); l.backward(); x.grad *= mask; return l
        opt.step(closure)
    with torch.no_grad():
        L, parts = sk_loss(x, w=w, parts=True)
    return x.detach(), float(L), {k: round(float(v[0]), 2) for k, v in parts.items() if float(v[0]) > 0.01}


def thumb_search(x0, B=40, steps=260, seed=0):
    g = torch.Generator().manual_seed(seed)
    x = x0.repeat(B, 1).clone(); x[:, THUMB] = AR.lo[THUMB] + torch.rand(B, 7, generator=g) * (AR.hi[THUMB] - AR.lo[THUMB]); x[0, THUMB] = 0.0
    x.requires_grad_(True); mask = torch.zeros(len(FREE)); mask[THUMB] = 1; opt = torch.optim.Adam([x], lr=0.05)
    only = {k: 0 for k in W0}; only.update(thumb=3.0, thumb_dir=3.0, thumb_bend=4.0, pen=2.0, limit=30.0)
    for it in range(steps):
        opt.zero_grad(); L = sk_loss(x, w=only); L.sum().backward(); x.grad *= mask; opt.step()
        if it == int(steps * 0.7):
            for gr in opt.param_groups: gr['lr'] = 0.012
    with torch.no_grad(): L = sk_loss(x, w=only)
    b = int(torch.argmin(L))
    return x.detach()[b:b + 1].clone(), float(L[b])


# ----- 살(메시) 단계 -----
HAND_J = [j for j, n in enumerate(AR.jn) if n.startswith('r_') and any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb')) and 'twist' not in n]
HAND_V = torch.tensor(np.where(np.isin(AR.dom, HAND_J))[0])


def geom(x, correctives=True, RBt=RBT, OBt=OB_T):
    V, S = AR.run(x, correctives)
    return body_to_bow(V, RBt, OBt), body_to_bow(S[..., :3], RBt, OBt), S


def mesh_loss(x, w=None, parts=False, correctives=True):
    W = dict(W0, pen_v=3.0)
    if w: W.update(w)
    Vb, Pb, S = geom(x, correctives)
    sq = lambda t: (t ** 2).reshape(t.shape[0], -1).sum(1)
    L = {}
    tip = lambda k: Vb[:, AR.marks[k]]
    L['thumb'] = W['thumb'] ** 2 * sq(tip('thumb_tip') - T_THUMB)
    c = [Pb[:, _J(n)] for n in CHAIN['thumb']]; ta = _unit(c[3] - c[2])
    L['thumb_dir'] = W['thumb_dir'] ** 2 * torch.relu(torch.acos((ta @ THUMB_DIR).clamp(-0.999, 0.999)) - np.radians(30.0)) ** 2
    L['thumb_bend'] = W['thumb_bend'] ** 2 * (torch.relu(0.60 - x[:, ix['l_thumb3_rz']]) ** 2 + torch.relu(0.10 - x[:, ix['l_thumb2_rz']]) ** 2 + torch.relu(x[:, ix['l_thumb2_rz']] - 0.75) ** 2 + torch.relu(x[:, ix['l_thumb3_rz']] - 1.0) ** 2)
    L['mid_tip'] = W['mid_tip'] ** 2 * sq(tip('middle_tip') - T_MIDDLE)
    L['ring_tip'] = W['ring_tip'] ** 2 * sq(tip('ring_tip') - T_RING)
    L['pinky_tip'] = W['pinky_tip'] ** 2 * sq(tip('pinky_tip') - T_PINKY)
    j3 = Pb[:, _J('l_middle3')]; d, dv = axis_dist(j3)
    L['mid_wrap'] = W['mid_wrap'] ** 2 * ((d - (RS + 0.5 + RAD['middle'][1] * 0.95)) ** 2 + torch.relu(dv[:, 0] + 2.0) ** 2 + torch.relu(SW + 3.0 - j3[:, 2]) ** 2)
    m = Pb[:, _J('l_index2')] + 0.35 * (Pb[:, _J('l_index3')] - Pb[:, _J('l_index2')]); d, dv = axis_dist(m)
    L['index_wrap'] = W['index_wrap'] ** 2 * ((d - (RS + 0.3 + RAD['index'][1] * 0.95)) ** 2 + torch.relu(SW + 2.0 - m[:, 2]) ** 2)
    L['index_u'] = W['index_u'] ** 2 * (torch.relu(m[:, 0] - INDEX_U[1]) + torch.relu(INDEX_U[0] - m[:, 0])) ** 2
    it = tip('index_tip')
    L['index_tip'] = W['index_tip'] ** 2 * (torch.relu(3.0 - it[:, 2]) ** 2 + torch.relu(it[:, 1] + 16.0) ** 2)
    L['pen_v'] = W['pen_v'] ** 2 * sq(torch.relu(-bow.sdf(Vb[:, HAND_V]) - 0.7))                 # 살이 활을 0.7mm 넘게 파고들지 않음
    L['limit'] = W['limit'] ** 2 * sq(torch.relu(x - AR.hi) + torch.relu(AR.lo - x))
    wa = x[:, [ix['l_wrist_ry'], ix['l_wrist_rz']]]
    L['wrist'] = W['wrist'] ** 2 * sq(torch.relu(wa - WR_HI) + torch.relu(WR_LO - wa)); L['wrist0'] = W['wrist0'] ** 2 * sq(wa - WR_MID)
    L['clav'] = W['clav'] ** 2 * sq(x[:, [ix['l_clavicle_ry'], ix['l_clavicle_rz']]])
    cp = ab = cu = co = 0
    for f in FINGERS:
        r1, r2, r3 = x[:, ix[f'l_{f}1_rz']], x[:, ix[f'l_{f}2_rz']], x[:, ix[f'l_{f}3_rz']]
        cp = cp + (r3 - 0.55 * r2) ** 2; ab = ab + x[:, ix[f'l_{f}1_ry']] ** 2 + x[:, ix[f'l_{f}1_rx']] ** 2
        cu = cu + (r1 - CURL[f][0]) ** 2 + (r2 - CURL[f][1]) ** 2
        co = co + torch.relu(0.15 - r3) ** 2 + torch.relu(0.35 - r2) ** 2
    L['couple'] = W['couple'] ** 2 * cp; L['abd'] = W['abd'] ** 2 * ab; L['curl'] = W['curl'] ** 2 * cu; L['collapse'] = W['collapse'] ** 2 * co
    tot = sum(L.values())
    return (tot, L) if parts else tot


def mesh_refine(x0, iters=(160, 80), w=None, verbose=True):
    x = x0.clone().requires_grad_(True)
    for k, n in enumerate(iters):
        ww = dict(w or {});
        if k == len(iters) - 1: ww.update(thumb=12.0, mid_tip=8.0, ring_tip=8.0, pinky_tip=10.0, pen_v=8.0, limit=100.0)
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=n, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l = mesh_loss(x, w=ww).sum(); l.backward(); return l
        opt.step(closure)
    with torch.no_grad():
        L, parts = mesh_loss(x, w=w, parts=True)
    if verbose: print('   살 단계:', round(float(L), 2), {k: round(float(v[0]), 2) for k, v in parts.items() if float(v[0]) > 0.01})
    return x.detach(), float(L)


def metrics(x):
    with torch.no_grad():
        Vb, Pb, S = geom(x)
        m = {}
        tip = lambda k: Vb[0, AR.marks[k]]
        m['thumb_gap'] = round(float(bow.sdf(tip('thumb_tip')[None], hair=False)), 2)
        m['thumb_off'] = round(float((tip('thumb_tip') - T_THUMB).norm()), 2)
        m['middle_gap'] = round(float(bow.sdf(tip('middle_tip')[None], hair=False)), 2); m['ring_gap'] = round(float(bow.sdf(tip('ring_tip')[None], hair=False)), 2)
        m['pinky_gap'] = round(float(bow.sdf(tip('pinky_tip')[None], hair=False)), 2)
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            seg = torch.tensor(np.where(np.isin(AR.dom, [_J(n) for n in CHAIN[f]]))[0])
            m[f'{f}_min'] = round(float(bow.sdf(Vb[0, seg]).min()), 2)                # 그 손가락 살과 활 사이의 가장 가까운 거리(음수 = 파고듦)
        m['palm_min'] = round(float(bow.sdf(Vb[0, torch.tensor(np.where(np.isin(AR.dom, [_J('l_wrist'), _J('l_pinky0'), _J('l_thumb0')]))[0])]).min()), 1)
        m['limit_over_deg'] = round(float(torch.maximum(x - AR.hi, AR.lo - x).max()) * 57.3, 2)
        m['wrist_deg'] = [round(float(x[0, ix[k]]) * 57.3, 1) for k in ('l_wrist_ry', 'l_wrist_rz')]
        m['thumb_bend_deg'] = [round(float(x[0, ix[k]]) * 57.3, 0) for k in ('l_thumb2_rz', 'l_thumb3_rz')]
        m['curl_deg'] = {f: [round(float(x[0, ix[f'l_{f}{s}']]) * 57.3) for s in ('1_rz', '2_rz', '3_rz')] for f in FINGERS}
        m['wrist_b'] = [round(float(v)) for v in Pb[0, _J('l_wrist')]]; m['mcp_b'] = {f: [round(float(v)) for v in Pb[0, _J(f'l_{f}1')]] for f in ('index', 'pinky')}
    return m


def solve(verbose=True):
    t0 = time.time(); cands = []
    for name, (Mi, k, n) in PALMS.items():
        k = _unit(k); n = _unit(_unit(n) - (_unit(n) @ k) * k)
        Mi = torch.tensor(Mi); Mp = Mi + MCP_SPAN * k
        x, l0 = palm_ik(Mi, Mp, n)
        for f in FINGERS:
            for sfx, v in zip(('1_rz', '2_rz', '3_rz'), CURL[f]): x[0, ix[f'l_{f}{sfx}']] = v
        nothumb = dict(thumb=0, thumb_dir=0, thumb_bend=0)
        x, L1, p1 = masked_lbfgs(x, FING, w=nothumb, lifts=(10.0, 4.0, 0.0))
        x, Lt = thumb_search(x)
        x, L3, p3 = masked_lbfgs(x, ALL, iters=220)
        if verbose: print(f'  [{name}] 팔 맞춤 {l0:.2f} → 손가락 {L1:.1f} → 엄지 {Lt:.1f} → 함께 {L3:.1f}', p3, flush=True)
        cands.append((L3, name, x))
    cands.sort(key=lambda c: c[0])
    L3, name, x = cands[0]
    xm, lm = mesh_refine(x, verbose=verbose)
    if verbose: print(f'활 잡기: [{name}] 뼈대 {L3:.1f} → 살 {lm:.1f}, {time.time() - t0:.0f}초')
    return xm, x, name


if __name__ == '__main__':
    print('굵기', {f: [round(r, 1) for r in v] for f, v in RAD.items()}, '뿌리 간격', round(MCP_SPAN, 1))
    xm, xs, name = solve()
    m = metrics(xm); print(m)
    json.dump(dict(x=xm[0].tolist(), x_skel=xs[0].tolist(), palm=name, string=HOLD_STRING, uc=HOLD_UC, metrics=m), open(f'{OUT}/bowhold.json', 'w'))
