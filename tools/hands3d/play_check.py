"""연주 검사: 곡의 활 배분, 자세 사이를 이은 움직임의 정확도, 줄을 바꾸는 동안의 어긋남, 양손과 활 사이 거리.

화면은 자리마다 계산해 둔 자세 사이를 이어서 움직인다. 그 '이은 움직임'이 정확한 계산과 얼마나 다른지
앱보다 거친 간격(활털 50mm)으로 잰다. 앱은 25mm 간격이라 이보다 정확하다.

  python3 play_check.py
"""
import json, sys, numpy as np, torch
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation, Slerp
import violin as vn, bow
import solve as sv, bowhold as bh

AR = bh.AR
# ----- 곡과 활 배분(확인 화면의 값과 같아야 한다) -----
SEQS = {
    'la': dict(tempo=84, notes=[('A', 0, 1), ('A', 1, 1), ('A', 2, 1), ('A', 3, 1), ('E', 0, 2)]),
    're': dict(tempo=84, notes=[('D', 0, 1), ('D', 1, 1), ('D', 2, 1), ('D', 3, 1), ('A', 0, 2)]),
    'star': dict(tempo=90, notes=[('A', 0, 1), ('A', 0, 1), ('E', 0, 1), ('E', 0, 1), ('E', 1, 1), ('E', 1, 1), ('E', 0, 2),
                                   ('A', 3, 1), ('A', 3, 1), ('A', 2, 1), ('A', 2, 1), ('A', 1, 1), ('A', 1, 1), ('A', 0, 2)]),
}
PLAY = dict(unit=180.0, base=140.0, lead=90.0, cross=110.0)       # 4분음표 한 번의 활 길이(mm), 시작 자리(mm), 왼손이 앞서는 시간(ms), 줄을 바꾸는 시간(ms)
d = json.load(open('results/strokes.json')); notes = json.load(open('results/notes.json'))
USABLE = d['usable']
ease = lambda u: 2 * u * u if u < 0.5 else 1 - (-2 * u + 2) ** 2 / 2


def timeline(key, slow=False):
    seq = SEQS[key]; beat = 60000.0 / seq['tempo'] * (2 if slow else 1)
    t, u, direction, out = 0.0, PLAY['base'], 1, []
    for s, f, beats in seq['notes']:
        lo, hi = USABLE[s]
        u1 = min(hi, max(lo, u + direction * PLAY['unit'] * beats))
        out.append(dict(s=s, f=f, t0=t, t1=t + beats * beat, u0=u, u1=u1, dir=direction, beats=beats))
        t += beats * beat; u = u1; direction = -direction
    return out, beat


def keys_of(s):
    lo, hi = USABLE[s]; ks = list(np.arange(lo, hi + 1, 50.0))
    if ks[-1] != hi: ks.append(hi)
    return ks


rows = {s: {r['uc']: r for r in d['strokes'][s]} for s in vn.STRINGS}
_cache = {}


def right_mesh(s, uc):
    """그 자리에서 정확히 계산한 오른팔(바이올린 좌표 mm). 25mm 간격 자리만 있다."""
    if (s, uc) not in _cache:
        with torch.no_grad(): V, S = AR.run(torch.tensor([rows[s][uc]['x']]))
        _cache[(s, uc)] = vn.to_violin(V[0].numpy(), bh.R_BV, bh.O_BV)
    return _cache[(s, uc)]


def right_lerp(s, uc):
    """확인 화면처럼 50mm 간격 자세 사이를 곧게 이은 오른팔"""
    ks = keys_of(s); i = max(0, min(len(ks) - 2, int(np.searchsorted(ks, uc, side='right')) - 1))
    a, b = ks[i], ks[i + 1]; t = min(1.0, max(0.0, (uc - a) / (b - a)))
    return (1 - t) * right_mesh(s, a) + t * right_mesh(s, b)


def bow_pose(s, uc):
    R, O = bow.frame(s, uc); return R, O


hand_j = [j for j, n in enumerate(AR.jn) if n.startswith('r_') and any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb'))]
is_hand = np.isin(AR.dom, hand_j)
TIPS = [AR.marks['thumb_tip'], AR.marks['middle_tip'], AR.marks['ring_tip'], AR.marks['pinky_tip']]


def gaps(V, R, O):
    Vb = torch.tensor(bow.to_bow(V, R, O), dtype=torch.float32)
    tip = bow.sdf(Vb[TIPS], hair=False).numpy()
    return float(np.abs(tip).max()), float(bow.sdf(Vb[torch.tensor(np.where(is_hand)[0])]).min())


out = {}
# ----- 1. 50mm 간격 자세 사이를 이은 움직임의 정확도(25mm 사이 자리에서 정확한 계산과 비교) -----
worst = dict(hand=0.0, arm=0.0, tip=0.0, pen=0.0)
for s in vn.STRINGS:
    ks = keys_of(s); lo, hi = USABLE[s]
    for uc in [u for u in rows[s] if lo < u < hi and u not in ks]:
        E, L = right_mesh(s, uc), right_lerp(s, uc)
        dv = np.linalg.norm(E - L, axis=1)
        g, p = gaps(L, *bow_pose(s, uc))
        worst = dict(hand=max(worst['hand'], float(dv[is_hand].max())), arm=max(worst['arm'], float(dv.max())), tip=max(worst['tip'], g), pen=min(worst['pen'], p))
out['between_keys'] = {k: round(v, 2) for k, v in worst.items()}
print('1. 자세 사이(25mm 어긋난 자리):', out['between_keys'], ' ← 손 정점 최대 차이 / 팔 전체 최대 차이 / 손끝과 활 사이 틈 최대 / 살이 활을 파고든 깊이')

# ----- 2. 줄을 바꾸는 동안(두 줄 자세의 가운데) 손과 활의 어긋남, 그때 활이 닿는 줄 -----
cross = []
for a, b in (('G', 'D'), ('D', 'A'), ('A', 'E')):
    for uc in (150.0, 250.0, 350.0, 450.0, 500.0):
        if not (max(USABLE[a][0], USABLE[b][0]) <= uc <= min(USABLE[a][1], USABLE[b][1])): continue
        Va, Vb_ = right_lerp(a, uc), right_lerp(b, uc)
        (Ra, Oa), (Rb, Ob) = bow_pose(a, uc), bow_pose(b, uc)
        for w in (0.25, 0.5, 0.75):
            V = (1 - w) * Va + w * Vb_
            R = Slerp([0, 1], Rotation.from_matrix(np.stack([Ra.T, Rb.T])))(w).as_matrix().T; O = (1 - w) * Oa + w * Ob
            g, p = gaps(V, R, O)
            # 활털(활 좌표 w=0 인 선)과 두 줄 꼭대기 사이의 높이 차
            hs = {}
            for s in (a, b):
                q = bow.to_bow(vn.string_top(s)[None], R, O)[0]; hs[s] = round(float(-q[2]), 2)      # + 면 활털이 줄보다 위
            cross.append(dict(pair=a + b, uc=uc, w=w, tip=round(g, 2), pen=round(p, 2), hair_above=hs))
out['crossing'] = dict(tip=max(c['tip'] for c in cross), pen=min(c['pen'] for c in cross),
                       mid_hair=[c['hair_above'] for c in cross if c['w'] == 0.5 and c['uc'] == 350.0])
print('2. 줄 바꾸는 중: 손끝과 활 사이 틈 최대', out['crossing']['tip'], 'mm, 살이 활을 파고든 깊이', out['crossing']['pen'], 'mm, 가운데 순간 활털이 두 줄보다 높은 정도', out['crossing']['mid_hair'])

# ----- 3. 곡마다: 활 자리, 속도, 양손·활 사이 거리 -----
left = {}


def left_mesh(key):
    if key not in left:
        with torch.no_grad(): Vv, Sv = sv.geom(torch.tensor([notes[key]['x']]))
        left[key] = Vv[0].numpy()
    return left[key]


us = np.linspace(-60, bow.L_HAIR + 10, 140)
bow_line = np.stack([us, np.zeros_like(us), np.array([float(bow.stick_w(u)) for u in us])], 1)
out['songs'] = {}
for key in SEQS:
    N, beat = timeline(key)
    lead, cx = PLAY['lead'], PLAY['cross']; dmove = min(140.0, beat * 0.3)
    dmin_arms, dmin_bow = 1e9, 1e9
    for t in np.arange(-200.0, N[-1]['t1'] + 1, 25.0):
        i = 0
        while i < len(N) - 1 and t >= N[i]['t1']: i += 1
        n = N[i]; x = min(1.0, max(0.0, (t - n['t0']) / (n['t1'] - n['t0'])))
        uc = n['u0'] + (n['u1'] - n['u0']) * (0.5 - 0.5 * np.cos(np.pi * x))
        V = right_lerp(n['s'], uc); R, O = bow_pose(n['s'], uc)
        if i + 1 < len(N) and N[i + 1]['s'] != n['s'] and t > N[i + 1]['t0'] - cx:
            w = ease(min(1.0, (t - (N[i + 1]['t0'] - cx)) / cx)); s2 = N[i + 1]['s']
            V = (1 - w) * V + w * right_lerp(s2, uc); R2, O2 = bow_pose(s2, uc)
            R = Slerp([0, 1], Rotation.from_matrix(np.stack([R.T, R2.T])))(w).as_matrix().T; O = (1 - w) * O + w * O2
        k = 0
        while k < len(N) - 1 and t >= N[k + 1]['t0'] - lead: k += 1
        a = ease(min(1.0, max(0.0, (t - (N[k]['t0'] - lead)) / dmove))) if k else 1.0
        Lm = left_mesh(f"{N[k]['s']}-{N[k]['f']}")
        if k and a < 1: Lm = (1 - a) * left_mesh(f"{N[k - 1]['s']}-{N[k - 1]['f']}") + a * Lm
        tree = cKDTree(Lm)
        dmin_arms = min(dmin_arms, float(tree.query(V)[0].min())); dmin_bow = min(dmin_bow, float(tree.query(bow.from_bow(bow_line, R, O))[0].min()))
    sp = [abs(n['u1'] - n['u0']) / ((n['t1'] - n['t0']) / 1000) for n in N]
    out['songs'][key] = dict(notes=[dict(s=n['s'], f=n['f'], dir='내림' if n['dir'] > 0 else '올림', u0=n['u0'], u1=n['u1']) for n in N], seconds=round(N[-1]['t1'] / 1000, 2),
                             bow_range=[min(min(n['u0'], n['u1']) for n in N), max(max(n['u0'], n['u1']) for n in N)], speed_mm_s=[round(min(sp)), round(max(sp))],
                             left_right_min=round(dmin_arms), left_bow_min=round(dmin_bow))
    print(f"3. {key}: {out['songs'][key]['seconds']}초, 활 자리 {out['songs'][key]['bow_range']}mm, 활 속도(평균) {out['songs'][key]['speed_mm_s']}mm/s, 왼팔-오른팔 최소 {out['songs'][key]['left_right_min']}mm, 왼팔-활 최소 {out['songs'][key]['left_bow_min']}mm")
    print('   ', ' '.join(f"{n['s']}{n['f']}{'↓' if n['dir'] > 0 else '↑'}{n['u0']:.0f}→{n['u1']:.0f}" for n in N))
