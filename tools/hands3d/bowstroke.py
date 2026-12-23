"""네 줄에서 활을 밑에서 끝까지 그을 때의 오른팔을 계산하고 검사한다.

활은 줄과 직각을 지키며 제 축을 따라 미끄러진다(bow.frame). 손은 grip.py 의 '숨쉬는' 모음에서
φ(손바닥이 활 위에서 돌아간 각)를 골라 쓰고, 어깨·팔꿈치·아래팔·손목이 그 손바닥 자리를 맞춘다.
손목 옆꺾임과 φ 가 아래팔-활 사이 각의 변화를 나눠 가진다.

  python3 bowstroke.py            # results/strokes.json 과 표
"""
import json, sys, time
import numpy as np, torch
from scipy.spatial import cKDTree
import violin as vn, bow
import bowhold as bh, grip
from hand import FREE

AR, ix, _J = bh.AR, bh.ix, bh._J
ARM = list(range(9))
UCS = [float(u) for u in range(50, 651, 25)]
UC0 = 300.0
PHI_UNIT = 20.0                                                     # 변수 1 = 20°
# 손목의 편한 범위(rad): 옆꺾임 ry(- 가 소지 쪽) / 굽힘 rz(+ 가 손바닥 쪽)
WR_LO, WR_HI = torch.tensor([-0.44, -0.61]), torch.tensor([0.26, 0.61])
W = dict(anchor=3.0, limit=30.0, wrist=8.0, share=1.2, clav=2.5, twistm=3.0, cont=0.6, plane=0.012, phi_out=25.0)
# 판정 기준
OK = dict(resid=0.5, limit=0.5, dev=(-30.0, 20.0), flex=(-45.0, 45.0), hand_violin=5.0, arm_torso=0.0)
UC_JOINT = 575.0                                                    # 이보다 끝 쪽은 팔이 닿지 않는다(첫 계산에서 관절 한계 5° 이상 초과) → 함께 다듬는 구간에서 뺀다
SMOOTH = dict(d1=0.5, d2=7.0)


def solve_one(G, z0, s, uc, prev=None, iters=160):
    R, O = bow.frame(s, uc)
    RBt, OBt = torch.tensor(R.T, dtype=torch.float32), torch.tensor(O, dtype=torch.float32)
    z = z0.clone().requires_grad_(True)
    lo, hi = AR.lo[ARM], AR.hi[ARM]

    def state():
        phi = z[:, 9] * PHI_UNIT
        x = G.full(z[:, :9], phi)
        P, Q, S = bh.sk_state(x, RBt, OBt)
        return phi, x, P, S

    def loss(parts=False):
        phi, x, P, S = state()
        a = torch.stack([P[:, _J(n)] for n in grip.ANCH], 1)
        L = {}
        L['anchor'] = W['anchor'] ** 2 * ((a - G.anchors(phi)) ** 2).sum()
        arm = z[:, :9]
        L['limit'] = W['limit'] ** 2 * ((torch.relu(arm - hi) + torch.relu(lo - arm)) ** 2).sum()
        wa = arm[:, [7, 8]]
        L['wrist'] = W['wrist'] ** 2 * ((torch.relu(wa - WR_HI) + torch.relu(WR_LO - wa)) ** 2).sum()
        L['share'] = W['share'] ** 2 * (wa[:, 0] ** 2 + 0.35 * wa[:, 1] ** 2 + torch.deg2rad(phi) ** 2).sum()
        L['phi_out'] = W['phi_out'] ** 2 * (torch.deg2rad(torch.relu(phi - G.hi) + torch.relu(G.lo - phi)) ** 2).sum()
        L['clav'] = W['clav'] ** 2 * (arm[:, :2] ** 2).sum()
        tw = arm[:, 6]
        L['twistm'] = W['twistm'] ** 2 * (torch.relu((lo[6] + 0.1) - tw) ** 2 + torch.relu(tw - (hi[6] - 0.1)) ** 2).sum()
        e, sh = P[:, _J('l_lowarm')], P[:, _J('l_uparm')]            # 팔꿈치는 어깨와 손 사이 높이 가까이(활 좌표의 w)
        L['plane'] = W['plane'] ** 2 * ((e[:, 2] - 0.5 * (sh[:, 2] + bh.SW + 45.0)) ** 2).sum()
        if prev is not None:
            L['cont'] = W['cont'] ** 2 * ((z - prev) ** 2).sum()
        tot = sum(L.values())
        return (tot, L) if parts else tot
    opt = torch.optim.LBFGS([z], lr=1.0, max_iter=iters, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-11, tolerance_grad=1e-9)

    def closure():
        opt.zero_grad(); l = loss(); l.backward(); return l
    opt.step(closure)
    with torch.no_grad():
        tot, L = loss(parts=True)
        phi, x, P, S = state()
        a = torch.stack([P[:, _J(n)] for n in grip.ANCH], 1)
        arm = z[0, :9]
        info = dict(uc=uc, phi=round(float(phi), 2), x=[round(float(v), 5) for v in x[0]], resid=round(float((a - G.anchors(phi)).norm(dim=-1).max()), 2), loss=round(float(tot), 3),
                    limit_over_deg=round(float(torch.maximum(arm - hi, lo - arm).max()) * 57.3, 2),
                    wrist_deg=[round(float(arm[7]) * 57.3, 1), round(float(arm[8]) * 57.3, 1)], twist_deg=round(float(arm[6]) * 57.3, 1),
                    clav_deg=[round(float(arm[0]) * 57.3, 1), round(float(arm[1]) * 57.3, 1)])
        Sb = S[0, :, :3]
        for n, key in (('l_uparm', 'shoulder'), ('l_lowarm', 'elbow'), ('l_wrist', 'wrist')):
            info[key + '_body'] = [round(float(v), 1) for v in Sb[_J(n)]]
        d = Sb[_J('l_uparm')] - Sb[_J('l_lowarm')]; f = Sb[_J('l_wrist')] - Sb[_J('l_lowarm')]
        info['elbow_inner_deg'] = round(float(torch.rad2deg(torch.acos((d @ f) / (d.norm() * f.norm())))), 0)
        fa = f / f.norm(); bu = torch.tensor(vn_dir_body(R[0]), dtype=torch.float32)
        info['forearm_bow_deg'] = round(float(torch.rad2deg(torch.acos((fa @ bu).clamp(-1, 1)))), 0)      # 아래팔(팔꿈치→손목)과 활(프로그→팁) 사이 각
    return z.detach(), info


def smooth_string(G, s, Z0, ucs, iters=500):
    """한 줄의 모든 자리(K개)를 함께 다듬는다: 자리마다의 조건 + 이웃 자리와 매끄럽게 이어지는 조건.
    활은 제 축을 따라 미끄러질 뿐이므로, 활털 0mm 자리의 활 좌표에서 u 에 uc 를 더하면 그 자리의 활 좌표가 된다."""
    R, O = bow.frame(s, 0.0)
    RBt, OBt = torch.tensor(R.T, dtype=torch.float32), torch.tensor(O, dtype=torch.float32)
    U = torch.tensor(ucs, dtype=torch.float32)
    Z = Z0.clone().requires_grad_(True)
    lo, hi = AR.lo[ARM], AR.hi[ARM]

    def loss():
        phi = Z[:, 9] * PHI_UNIT
        x = G.full(Z[:, :9], phi)
        P, Q, S = bh.sk_state(x, RBt, OBt)
        P = P + torch.stack([U, torch.zeros_like(U), torch.zeros_like(U)], -1)[:, None]
        a = torch.stack([P[:, _J(n)] for n in grip.ANCH], 1)
        arm = Z[:, :9]; wa = arm[:, [7, 8]]; tw = arm[:, 6]
        e, sh = P[:, _J('l_lowarm')], P[:, _J('l_uparm')]
        L = W['anchor'] ** 2 * ((a - G.anchors(phi)) ** 2).sum() + W['limit'] ** 2 * ((torch.relu(arm - hi) + torch.relu(lo - arm)) ** 2).sum() \
            + W['wrist'] ** 2 * ((torch.relu(wa - WR_HI) + torch.relu(WR_LO - wa)) ** 2).sum() \
            + W['share'] ** 2 * (wa[:, 0] ** 2 + 0.35 * wa[:, 1] ** 2 + torch.deg2rad(phi) ** 2).sum() \
            + W['phi_out'] ** 2 * (torch.deg2rad(torch.relu(phi - G.hi) + torch.relu(G.lo - phi)) ** 2).sum() + W['clav'] ** 2 * (arm[:, :2] ** 2).sum() \
            + W['twistm'] ** 2 * (torch.relu((lo[6] + 0.1) - tw) ** 2 + torch.relu(tw - (hi[6] - 0.1)) ** 2).sum() \
            + W['plane'] ** 2 * ((e[:, 2] - 0.5 * (sh[:, 2] + bh.SW + 45.0)) ** 2).sum()
        d1 = Z[1:] - Z[:-1]; d2 = Z[2:] - 2 * Z[1:-1] + Z[:-2]
        return L + SMOOTH['d1'] ** 2 * (d1 ** 2).sum() + SMOOTH['d2'] ** 2 * (d2 ** 2).sum()
    for rounds in range(3):
        opt = torch.optim.LBFGS([Z], lr=1.0, max_iter=iters, history_size=40, line_search_fn='strong_wolfe', tolerance_change=1e-12, tolerance_grad=1e-9)

        def closure():
            opt.zero_grad(); l = loss(); l.backward(); return l
        opt.step(closure)
    return Z.detach()


def describe(G, z, s, uc):
    """한 자리의 값들을 표에 쓸 숫자로 정리한다."""
    R, O = bow.frame(s, uc)
    RBt, OBt = torch.tensor(R.T, dtype=torch.float32), torch.tensor(O, dtype=torch.float32)
    lo, hi = AR.lo[ARM], AR.hi[ARM]
    with torch.no_grad():
        phi = z[:, 9] * PHI_UNIT; x = G.full(z[:, :9], phi)
        P, Q, S = bh.sk_state(x, RBt, OBt)
        a = torch.stack([P[:, _J(n)] for n in grip.ANCH], 1); arm = z[0, :9]
        info = dict(uc=uc, phi=round(float(phi), 2), x=[round(float(v), 5) for v in x[0]], resid=round(float((a - G.anchors(phi)).norm(dim=-1).max()), 2),
                    limit_over_deg=round(float(torch.maximum(arm - hi, lo - arm).max()) * 57.3, 2),
                    wrist_deg=[round(float(arm[7]) * 57.3, 1), round(float(arm[8]) * 57.3, 1)], twist_deg=round(float(arm[6]) * 57.3, 1),
                    clav_deg=[round(float(arm[0]) * 57.3, 1), round(float(arm[1]) * 57.3, 1)])
        Sb = S[0, :, :3]
        for n, key in (('l_uparm', 'shoulder'), ('l_lowarm', 'elbow'), ('l_wrist', 'wrist')):
            info[key + '_body'] = [round(float(v), 1) for v in Sb[_J(n)]]
        d = Sb[_J('l_uparm')] - Sb[_J('l_lowarm')]; f = Sb[_J('l_wrist')] - Sb[_J('l_lowarm')]
        info['elbow_inner_deg'] = round(float(torch.rad2deg(torch.acos((d @ f) / (d.norm() * f.norm())))), 0)
        fa = f / f.norm(); bu = torch.tensor(vn_dir_body(R[0]), dtype=torch.float32)
        info['forearm_bow_deg'] = round(float(torch.rad2deg(torch.acos((fa @ bu).clamp(-1, 1)))), 0)
    return info


def vn_dir_body(d_v):
    """바이올린 좌표의 방향을 몸 좌표로"""
    return (np.asarray(d_v) @ bh.R_BV).tolist()


def judge(r):
    bad = []
    if r['resid'] > OK['resid']: bad.append('손-활 어긋남')
    if r['limit_over_deg'] > OK['limit']: bad.append('관절 한계')
    if not OK['dev'][0] <= r['wrist_deg'][0] <= OK['dev'][1]: bad.append('손목 옆꺾임')
    if not OK['flex'][0] <= r['wrist_deg'][1] <= OK['flex'][1]: bad.append('손목 굽힘')
    if r.get('hand_violin', 99) < OK['hand_violin']: bad.append('손이 악기에 닿음')
    if r.get('arm_torso', 99) < OK['arm_torso']: bad.append('팔이 몸통에 묻힘')
    return bad


def run(verbose=True):
    G = grip.Grip()
    h = json.load(open('results/bowhold.json'))
    z_hold = torch.cat([torch.tensor([h['x'][:9]]), torch.zeros(1, 1)], 1)
    out, start, zs, first = {}, {}, {}, {}
    i0 = UCS.index(UC0)
    for s in ('A', 'D', 'G', 'E'):
        z0 = z_hold if s == 'A' else start[{'D': 'A', 'G': 'D', 'E': 'A'}[s]]
        zc, info = solve_one(G, z0, s, UCS[i0], iters=300)
        start[s] = zc; res = {i0: info}; zz = {i0: zc}
        prev = zc
        for i in range(i0 + 1, len(UCS)):
            prev, res[i] = solve_one(G, prev, s, UCS[i], prev=prev); zz[i] = prev
        prev = zc
        for i in range(i0 - 1, -1, -1):
            prev, res[i] = solve_one(G, prev, s, UCS[i], prev=prev); zz[i] = prev
        zs[s] = torch.cat([zz[i] for i in range(len(UCS))])
        first[s] = [res[i] for i in range(len(UCS))]
        K = sum(1 for u in UCS if u <= UC_JOINT)
        Zs = smooth_string(G, s, zs[s][:K], UCS[:K])
        out[s] = [describe(G, Zs[k:k + 1], s, UCS[k]) for k in range(K)] + [dict(r, far=True) for r in first[s][K:]]
    return out


# ----- 살 단계 검사: 악기·몸통과의 거리 -----
def _sample_tris(P, F, step=1.6, rng=None):
    rng = rng or np.random.default_rng(0)
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = np.maximum(1, np.ceil(area / (step * step)).astype(int))
    idx = np.repeat(np.arange(len(F)), n)
    r1, r2 = rng.random(len(idx)), rng.random(len(idx)); flip = r1 + r2 > 1
    r1[flip], r2[flip] = 1 - r1[flip], 1 - r2[flip]
    return a[idx] + r1[:, None] * (b - a)[idx] + r2[:, None] * (c - a)[idx]


def violin_cloud():
    meshes, tubes = vn.scene_parts()
    pts = []
    for m in meshes:
        P = np.array(m['positions']).reshape(-1, 3); F = np.array(m['indices']).reshape(-1, 3)
        pts.append(_sample_tris(P, F))
    for t in tubes:
        a, b = np.array(t['a']), np.array(t['b']); n = max(2, int(np.linalg.norm(b - a) / 1.0))
        pts.append(a + np.linspace(0, 1, n)[:, None] * (b - a))
    return np.concatenate(pts)


def torso_surface():
    """몸통·목·머리의 살(쉬는 자세, 몸 좌표 cm): 삼각형 중심과 바깥 법선. 팔과 다리는 뺀다."""
    z = np.load('assets/lod1.npz'); rig = np.load('assets/rig.npz')
    names = [str(n) for n in rig['joint_names']]
    dom = z['skin_indices'][np.arange(len(z['skin_indices'])), z['skin_weights'].argmax(1)]
    keep = np.array([names[j].startswith('c_') or names[j] in ('root', 'body_world') for j in dom]) & (z['base_shape'][:, 1] > 95.0)
    V = z['base_shape']; F = z['faces']; Fk = F[keep[F].all(1)]
    cen = V[Fk].mean(1); nor = np.cross(V[Fk[:, 1]] - V[Fk[:, 0]], V[Fk[:, 2]] - V[Fk[:, 0]]); nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-12
    return cen, nor


def check(out, verbose=True):
    """살 단계 검사. 거리는 mm. arm_torso·bow_torso 는 부호 있는 거리(음수 = 몸통 안으로 묻힘)."""
    vt = cKDTree(violin_cloud()); cen, nor = torso_surface(); tt = cKDTree(cen)
    hand_j = [j for j, n in enumerate(AR.jn) if n.startswith('r_') and any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb'))]
    low_j = [j for j, n in enumerate(AR.jn) if n.startswith('r_') and 'lowarm' in n]
    is_hand = np.isin(AR.dom, hand_j); is_low = np.isin(AR.dom, low_j)
    us = np.linspace(-66, bow.L_HAIR + 10, 120)
    bow_pts = np.stack([us, np.zeros_like(us), np.array([float(bow.stick_w(u)) for u in us])], 1)

    def torso_sd(Pb_cm):
        d, i = tt.query(Pb_cm)
        return d * np.sign(((Pb_cm - cen[i]) * nor[i]).sum(1)) * 10
    for s, rows in out.items():
        X = torch.tensor([r['x'] for r in rows])
        with torch.no_grad(): V, S = AR.run(X)
        for k, r in enumerate(rows):
            Vb = V[k].numpy(); Vv = vn.to_violin(Vb, bh.R_BV, bh.O_BV)
            dv, _ = vt.query(Vv)
            r['hand_violin'] = round(float(dv[is_hand].min()), 1); r['forearm_violin'] = round(float(dv[is_low].min()), 1)
            r['arm_torso'] = round(float(torso_sd(Vb[is_hand | is_low]).min()), 1)
            c, cl = bow.violin_clearance(s, r['uc']); r['bow_violin'] = round(float(c), 1)
            R, O = bow.frame(s, r['uc'])
            bw = bow.from_bow(bow_pts, R, O)                                        # 활대 중심선(바이올린 좌표)
            r['bow_torso'] = round(float(torso_sd(bh.O_BV + (bw @ bh.R_BV) / 10).min()), 0)
            Vw = torch.tensor(bow.to_bow(Vv, R, O), dtype=torch.float32)
            r['skin_bow_min'] = round(float(bow.sdf(Vw[torch.tensor(np.where(is_hand)[0])]).min()), 2)
            tips = {f: float(bow.sdf(Vw[AR.marks[f'{f}_tip']][None], hair=False)) for f in ('middle', 'ring', 'pinky')}
            tips['thumb'] = float(bow.sdf(Vw[AR.marks['thumb_tip']][None], hair=False))
            r['tip_gap'] = {f: round(v, 2) for f, v in tips.items()}
            r['bad'] = judge(r)
    return out


def usable(rows, around=UC0):
    """기준 자리(300mm)에서 양쪽으로, 문제가 없는 자리가 이어지는 구간"""
    ok = {r['uc']: not r['bad'] for r in rows}; ucs = sorted(ok)
    i = ucs.index(around); lo = hi = i
    while lo > 0 and ok[ucs[lo - 1]]: lo -= 1
    while hi < len(ucs) - 1 and ok[ucs[hi + 1]]: hi += 1
    return ucs[lo], ucs[hi]


def report(out):
    for s in vn.STRINGS:
        rows = out[s]
        print(f'== {s}현  (활 기울기 {np.degrees(np.arctan(vn.bow_slope(s))):+.1f}°, 옆줄과의 틈 {vn.bow_clearance(s)})')
        for r in rows:
            print(f"   {r['uc']:4.0f}mm φ{r['phi']:+6.1f}° 어긋남 {r['resid']:5.2f} 팔꿈치 {r['elbow_inner_deg']:4.0f}° 아래팔-활 {r['forearm_bow_deg']:4.0f}° 손목 옆 {r['wrist_deg'][0]:+6.1f} 굽힘 {r['wrist_deg'][1]:+6.1f} "
                  f"아래팔 돌림 {r['twist_deg']:+6.1f} 빗장뼈 {r['clav_deg'][0]:+5.1f}/{r['clav_deg'][1]:+5.1f} 한계 {r['limit_over_deg']:+5.2f} | 손-악기 {r.get('hand_violin', 0):5.1f} 아래팔-악기 {r.get('forearm_violin', 0):5.1f} "
                  f"팔-몸통 {r.get('arm_torso', 0):+6.1f} 활-몸통 {r.get('bow_torso', 0):4.0f} 활-악기 {r.get('bow_violin', 0):5.1f} 살-활 {r.get('skin_bow_min', 0):+5.2f} 손끝 틈 {max(r['tip_gap'].values()):.2f} | 팔꿈치 높이 {r['elbow_body'][1]:5.1f} 손목 높이 {r['wrist_body'][1]:5.1f} {'  ✗ ' + ', '.join(r['bad']) if r['bad'] else ''}", flush=True)
        lo_, hi_ = usable(rows)
        print(f"   → 곧게 그을 수 있는 구간: 활털 {lo_:.0f}~{hi_:.0f}mm")


if __name__ == '__main__':
    t0 = time.time(); out = run(); t1 = time.time()
    out = check(out)
    report(out)
    json.dump(dict(ucs=UCS, strokes=out, ok=OK, usable={s: usable(out[s]) for s in out}), open('results/strokes.json', 'w'))
    print(f'계산 {t1 - t0:.0f}초 + 검사 {time.time() - t1:.0f}초')
