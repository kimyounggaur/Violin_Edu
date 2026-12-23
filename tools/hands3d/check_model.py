"""새 악기 겉모습과 두 팔 사이의 거리(+ 바깥, − 파고듦). 지판·목·너트는 계산에 쓴 모양 그대로라 몸통 쪽 부품만 잰다."""
import json, numpy as np, torch, trimesh
import violin as vn, violin_model as vm, solve as sv, bowhold as bh

keep = {'top', 'back', 'ribs', 'bridge', 'tailpiece', 'chinrest', 'chinclamp', 'pegbox', 'scroll', 'pegs', 'endbutton'}
PARTS = {n: trimesh.Trimesh(P, F, process=False) for n, P, F, *_ in vm.parts() if n in keep}
body = trimesh.util.concatenate([PARTS[n] for n in ('top', 'ribs', 'back')])

from check_overlap import winding
GROUP = dict(몸통=body, 브리지=PARTS['bridge'], 줄걸이판=PARTS['tailpiece'], 턱받침=PARTS['chinrest'], 줄감개집=PARTS['pegbox'], 줄감개=PARTS['pegs'], 스크롤=PARTS['scroll'])


def dist(V):
    """부품마다 (가장 가까운 거리 mm, 안쪽에 들어간 정점 수)"""
    out = {}
    for n, m in GROUP.items():
        lo, hi = m.bounds; near = ((V > lo - 25) & (V < hi + 25)).all(1)
        if not near.any(): continue
        P = V[near]; cp, d, tri = trimesh.proximity.closest_point(m, P)
        cand = d < 25; ins = 0
        if cand.any(): ins = int((np.abs(winding(P[cand], np.asarray(m.vertices), np.asarray(m.faces))) > 0.6).sum())
        out[n] = (round(float(d.min()), 1), ins)
    return out


notes = json.load(open('results/notes.json')); chrom = json.load(open('results/chromatic.json')); worst = {}
for k, n in {**notes, **chrom}.items():
    with torch.no_grad(): V, S = sv.geom(torch.tensor([n['x']]))
    for p, (v, i) in dist(V[0].numpy()).items():
        w = worst.setdefault(p, [1e9, '', 0]); w[2] = max(w[2], i)
        if v < w[0]: w[:2] = [v, k]
print('왼팔 최소 거리', worst)
d = json.load(open('results/strokes.json')); worst = {}
for s in vn.STRINGS:
    lo, hi = d['usable'][s]
    for r in d['strokes'][s]:
        if not lo <= r['uc'] <= hi: continue
        with torch.no_grad(): V, S = bh.AR.run(torch.tensor([r['x']]))
        for p, (v, i) in dist(vn.to_violin(V[0].numpy(), bh.R_BV, bh.O_BV)).items():
            w = worst.setdefault(p, [1e9, '', 0]); w[2] = max(w[2], i)
            if v < w[0]: w[:2] = [v, f"{s}@{r['uc']:.0f}"]
print('오른팔 최소 거리', worst)
