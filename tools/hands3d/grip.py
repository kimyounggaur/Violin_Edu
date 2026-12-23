"""활 잡은 손이 활 위에서 '숨쉬는' 모양들을 계산한다.

손 모양을 하나로 굳히면, 활을 밑에서 끝까지 그을 때 아래팔과 활 사이의 각이 변하는 것을 손목 옆꺾임이 혼자 떠안는다
(bowstroke.py 첫 계산: 밑활에서 소지 쪽 31°, 활털 500mm 에서 엄지 쪽 31°). 실제 연주에서는 손가락이 굽고 펴지면서
그 일부를 나눠 가진다. 밑활에서는 소지가 더 굽고, 끝 쪽에서는 검지가 활대를 더 깊이 감고 소지가 펴진다.
그 움직임을 '손바닥이 엄지 자리를 축으로 활 위에서 돌아간 각 φ' 하나로 묶고, φ 값 몇 개에서 손가락만 다시 푼다.

  φ > 0 : 끝 쪽 자세(검지 뿌리가 활대에 가까워지고 소지 뿌리가 멀어진다)
  φ < 0 : 밑활 자세

  python3 grip.py            # results/grip.json
"""
import json, sys, time
import numpy as np, torch
import bow
import bowhold as bh
from hand import FREE

AR, ix, _J = bh.AR, bh.ix, bh._J
PHIS = [-12.0, -6.0, 0.0, 6.0, 12.0, 18.0]
PIVOT = torch.tensor([4.0, 0.0])                       # 활 좌표 (u, v): 엄지가 받치는 자리의 활대 중심
ANCH = ['l_wrist', 'l_index1', 'l_middle1', 'l_ring1', 'l_pinky1']
HANDP = bh.THUMB + bh.FING                              # 손가락·엄지 변수 27개(FREE 의 9번부터)


def rot(P, phi_deg):
    """활 좌표의 점들을 ŵ 축(활털 면에 수직)으로, 엄지 자리를 중심으로 φ 만큼 돌린다."""
    a = torch.deg2rad(torch.as_tensor(float(phi_deg)))
    c, s = torch.cos(a), torch.sin(a)
    d = P[..., :2] - PIVOT
    return torch.stack([d[..., 0] * c + d[..., 1] * s + PIVOT[0], -d[..., 0] * s + d[..., 1] * c + PIVOT[1], P[..., 2]], -1)


def anchors(x):
    P, Q, S = bh.sk_state(x)
    return torch.stack([P[:, _J(n)] for n in ANCH], 1)


def place_palm(x0, T, iters=200):
    """팔만 움직여 손바닥(손목과 손가락 뿌리 4개)을 목표 자리에 놓는다."""
    x = x0.clone().requires_grad_(True); mask = torch.zeros(len(FREE)); mask[bh.ARM9] = 1
    opt = torch.optim.LBFGS([x], lr=1.0, max_iter=iters, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-12, tolerance_grad=1e-10)

    def closure():
        opt.zero_grad()
        l = ((anchors(x) - T) ** 2).sum() + 900 * ((torch.relu(x - AR.hi) + torch.relu(AR.lo - x)) ** 2).sum() + 0.05 * ((x - x0)[:, bh.ARM9] ** 2).sum()
        l.backward(); x.grad *= mask; return l
    opt.step(closure)
    with torch.no_grad(): r = float((anchors(x) - T).norm(dim=-1).max())
    return x.detach(), r


def refit_fingers(x0, iters=(140, 80)):
    """손바닥은 그대로 두고 손가락과 엄지만 살 단계 조건으로 다시 푼다."""
    x = x0.clone().requires_grad_(True); mask = torch.zeros(len(FREE)); mask[HANDP] = 1
    base = dict(wrist=0.0, wrist0=0.0, clav=0.0)
    for k, n in enumerate(iters):
        ww = dict(base)
        if k == len(iters) - 1: ww.update(thumb=12.0, mid_tip=8.0, ring_tip=8.0, pinky_tip=10.0, pen_v=8.0)
        opt = torch.optim.LBFGS([x], lr=1.0, max_iter=n, history_size=30, line_search_fn='strong_wolfe', tolerance_change=1e-10, tolerance_grad=1e-8)

        def closure():
            opt.zero_grad(); l = bh.mesh_loss(x, w=ww).sum(); l.backward(); x.grad *= mask; return l
        opt.step(closure)
    return x.detach()


def solve(verbose=True):
    h = json.load(open('results/bowhold.json')); x0 = torch.tensor([h['x']])
    with torch.no_grad(): A0 = anchors(x0)
    out = {0.0: x0}
    for sign in (1, -1):
        prev = x0
        for phi in [p for p in PHIS if p * sign > 0][::sign]:
            t0 = time.time()
            x, r = place_palm(prev, rot(A0, phi))
            x = refit_fingers(x)
            out[phi] = x; prev = x
            if verbose:
                m = bh.metrics(x)
                print(f"φ {phi:+5.1f}°: 손바닥 맞춤 {r:.2f}mm  틈(엄지/중지/약지/소지) {m['thumb_gap']}/{m['middle_gap']}/{m['ring_gap']}/{m['pinky_gap']}  엄지 어긋남 {m['thumb_off']}  "
                      f"가장 가까운 살(검지/중지/약지/소지/엄지) {m['index_min']}/{m['middle_min']}/{m['ring_min']}/{m['pinky_min']}/{m['thumb_min']}  굽힘 {m['curl_deg']}  엄지 {m['thumb_bend_deg']}  {time.time() - t0:.0f}초", flush=True)
    return x0, out


def table(out):
    phis = sorted(out)
    X = torch.cat([out[p] for p in phis])
    with torch.no_grad(): A = anchors(X)
    return dict(phis=phis, x=X.tolist(), anchors=A.tolist(), anchor_names=ANCH, pivot=PIVOT.tolist())


class Grip:
    """φ(도)에 따른 손가락 값과 손바닥 자리(활 좌표). 조각마다 직선으로 잇는다."""

    def __init__(self, path='results/grip.json'):
        g = json.load(open(path))
        self.phis = torch.tensor(g['phis']); self.X = torch.tensor(g['x']); self.A = torch.tensor(g['anchors'])
        self.lo, self.hi = float(self.phis[0]), float(self.phis[-1])

    def _w(self, phi):
        phi = phi.clamp(self.lo, self.hi)
        k = torch.clamp(torch.searchsorted(self.phis, phi.detach(), right=True) - 1, 0, len(self.phis) - 2)
        t = (phi - self.phis[k]) / (self.phis[k + 1] - self.phis[k])
        return k, t

    def fingers(self, phi):
        """phi: (B,) → (B, 27) 손가락·엄지 값"""
        k, t = self._w(phi)
        F = self.X[:, 9:]
        return F[k] + t[:, None] * (F[k + 1] - F[k])

    def anchors(self, phi):
        k, t = self._w(phi)
        return self.A[k] + t[:, None, None] * (self.A[k + 1] - self.A[k])

    def full(self, arm, phi):
        return torch.cat([arm, self.fingers(phi)], 1)


if __name__ == '__main__':
    x0, out = solve()
    g = table(out); json.dump(g, open('results/grip.json', 'w'))
    # 사이 값에서 접촉이 유지되는지(직선으로 이은 손가락 값 + 그 사이 각으로 돌린 손바닥)
    G = Grip()
    with torch.no_grad(): A0 = anchors(x0)
    print('사이 값 검사(손끝과 활 사이 틈, mm):')
    for phi in (-9.0, -3.0, 3.0, 9.0, 15.0):
        ph = torch.tensor([phi]); k, t = G._w(ph)
        arm = G.X[k, :9] + t[:, None] * (G.X[k + 1, :9] - G.X[k, :9])
        x, r = place_palm(G.full(arm, ph), G.anchors(ph))
        m = bh.metrics(x)
        print(f"  φ {phi:+5.1f}°: 손바닥 {r:.2f}  틈 {m['thumb_gap']}/{m['middle_gap']}/{m['ring_gap']}/{m['pinky_gap']}  가까운 살 {m['index_min']}/{m['middle_min']}/{m['ring_min']}/{m['pinky_min']}/{m['thumb_min']}")
