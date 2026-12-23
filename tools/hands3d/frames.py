"""손 틀(네 손가락을 모두 내려놓은 자세)을 단계별로 푼다.

1) 손바닥 자리를 정하고 팔로 맞춘다(뼈대).  2) 손바닥을 고정하고 손가락만 푼다.  3) 엄지만 푼다.
4) 팔·손 전체를 뼈대 단계에서 함께 다듬는다.  5) 메시(살)로 다듬고 손끝을 정밀하게 맞춘다.

  python3 frames.py [현...]      # results/frames.json 에 저장
"""
import json, os, sys, time
import numpy as np, torch
import violin as vn
from hand import FREE, FINGERS
import solve as sv
import skel as sk
from skel import _J, _unit

ix = sv.ix; A = sv.A
FING = [ix[f'l_{f}{sfx}'] for f in FINGERS for sfx in ('1_ry', '1_rz', '2_rz', '3_rz', '1_rx')]
THUMB = [ix[n] for n in ('l_thumb0_ry', 'l_thumb0_rz', 'l_thumb1_rx', 'l_thumb1_ry', 'l_thumb1_rz', 'l_thumb2_rz', 'l_thumb3_rz')]
NOTHUMB = dict(thumb=0, thumb_pos=0, thumb_dir=0)
PALMS = {      # 손바닥 자리 후보: (검지 뿌리 위치 mm, 손가락 뿌리 줄 방향, 손바닥이 보는 쪽) — A현 기준
    'par': ([26.0, 25.0, -22.0], [0.93, 0.30, 0.20], [0.28, -0.90, 0.33]),
    'mid': ([23.0, 25.0, -20.0], [0.88, 0.40, 0.25], [0.36, -0.86, 0.33]),
}


def palm_targets(s, name):
    Mi, k, n = PALMS[name]
    dy = float(vn.string_y(s, 36.0) - vn.string_y('A', 36.0))      # 줄에 따라 손이 목을 돌아 들어가는 양
    k = _unit(k); n = _unit(_unit(n) - (_unit(n) @ k) * k)
    Mi = torch.tensor([Mi[0], Mi[1] + 0.15 * dy, Mi[2] - 0.6 * dy])
    Mp = Mi + sk.MCP_SPAN * k + torch.tensor([0.0, 0.35 * dy, 0.1 * dy])
    return Mi, Mp, n


def masked_lbfgs(x0, s, free, w=None, lifts=(0.0,), iters=120, **kw):
    x = x0.clone().requires_grad_(True); mask = torch.zeros(len(FREE)); mask[free] = 1
    for lift in lifts:
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=iters, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l = sk.sk_loss(x, s, w=w, lift=lift, **kw).sum(); l.backward(); x.grad *= mask; return l
        opt.step(closure)
    with torch.no_grad():
        L, parts = sk.sk_loss(x, s, w=w, parts=True, **kw)
    return x.detach(), float(L), {k: round(float(v[0]), 2) for k, v in parts.items() if torch.is_tensor(v) and float(v[0]) > 0.01}


def thumb_search(x0, s, B=40, steps=260, seed=0):
    """엄지 7관절만: 여러 출발점에서 동시에 풀어 가장 좋은 것."""
    g = torch.Generator().manual_seed(seed)
    x = x0.repeat(B, 1).clone()
    x[:, THUMB] = A.lo[THUMB] + torch.rand(B, 7, generator=g) * (A.hi[THUMB] - A.lo[THUMB])
    x[0, THUMB] = 0.0
    x.requires_grad_(True); mask = torch.zeros(len(FREE)); mask[THUMB] = 1
    opt = torch.optim.Adam([x], lr=0.05)
    only = {k: 0 for k in sk.SK_W}; only.update(thumb=2.0, thumb_pos=0.25, thumb_dir=3.0, neck=1.5, wall=2.0, limit=30.0)

    def thumb_loss(x):
        tot, parts = sk.sk_loss(x, s, w=only, parts=True)
        return tot
    for it in range(steps):
        opt.zero_grad(); L = thumb_loss(x); L.sum().backward(); x.grad *= mask; opt.step()
        if it == int(steps * 0.7):
            for gr in opt.param_groups: gr['lr'] = 0.012
    with torch.no_grad():
        L = thumb_loss(x)
    b = int(torch.argmin(L))
    return x.detach()[b:b + 1].clone(), float(L[b])


def solve_frame(s, palms=('par', 'mid'), verbose=True, init=None):
    t0 = time.time(); cands = []
    for name in palms:
        Mi, Mp, n = palm_targets(s, name)
        x, l0 = sk.mcp_ik(Mi, Mp, n)
        for f in FINGERS:
            for sfx, v in zip(('1_rz', '2_rz', '3_rz'), sk.CURL0[f]):
                x[0, ix[f'l_{f}{sfx}']] = v
        x, L1, p1 = masked_lbfgs(x, s, FING, w=dict(NOTHUMB, ibase=0, ibase_x=0), lifts=(8.0, 3.0, 0.0))
        x, Lt = thumb_search(x, s)
        x, L3, p3 = masked_lbfgs(x, s, list(range(len(FREE))), iters=200)
        if verbose:
            print(f'  {s} [{name}] 팔 맞춤 {l0:.2f} → 손가락 {L1:.1f} → 엄지 {Lt:.1f} → 함께 {L3:.1f}', p3)
            m = sv.metrics(x, s); print('      뼈대 단계 결과(살로 잰 값):', {q: m[q] for q in ('tip_err', 'string_clear', 'neck_pen', 'steep_deg', 'thumb_gap', 'ibase_gap', 'wrist_deg', 'twist_margin_deg')})
        cands.append((L3, name, x))
    if init is not None:
        x, L3, p3 = masked_lbfgs(init, s, list(range(len(FREE))), lifts=(6.0, 2.0, 0.0), iters=150)
        if verbose: print(f'  {s} [이웃 현에서] 함께 {L3:.1f}', p3)
        cands.append((L3, '이웃 현에서', x))
    cands.sort(key=lambda c: c[0])
    L3, name, x = cands[0]
    xm, lm, r = sv.minimize(x, s, iters=(0, 160), polish=80)
    if verbose:
        print(f'{s}현 손 틀: [{name}] 뼈대 {L3:.1f} → 메시 {lm:.1f}, {time.time() - t0:.0f}초')
        print('   ', {k: round(float((v ** 2).sum()), 2) for k, v in r.items() if float((v ** 2).sum()) > 0.01})
    return xm, lm, x


if __name__ == '__main__':
    order = sys.argv[1:] or ['A', 'D', 'G', 'E']
    path = f'{sv.OUT}/frames.json'
    frames = json.load(open(path)) if os.path.exists(path) else {}
    for s in order:
        nb = {'D': 'A', 'G': 'D', 'E': 'A'}.get(s)
        init = torch.tensor([frames[nb]['x']]) if nb in frames else None
        x, l, xs = solve_frame(s, init=init)
        m = sv.metrics(x, s)
        frames[s] = dict(x=x[0].tolist(), loss=l, metrics=m, x_skel=xs[0].tolist())
        print('   ', m)
        json.dump(frames, open(path, 'w'))
