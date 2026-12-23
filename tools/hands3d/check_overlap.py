"""손가락끼리 살이 겹치는지 잰다: 손가락 A의 정점이 손가락 B의 겉면 안쪽에 얼마나 들어가 있는가(mm)."""
import json, sys, numpy as np, torch, trimesh
import solve as sv
from hand import FINGERS
A = sv.A
# 손가락 뿌리(첫마디)는 옆 손가락과 살이 이어져 있어 겹침으로 잘못 잡힌다 → 가운데마디·끝마디·손끝만 잰다
PARTS = {f: np.isin(A.dom, [A.J(n) for n in sv._FJ(f)[1:]]) for f in FINGERS + ('thumb',)}
FACES = {f: A.F[PARTS[f][A.F].all(1)] for f in PARTS}
PAIRS = [('index', 'middle'), ('middle', 'ring'), ('ring', 'pinky'), ('thumb', 'index'), ('index', 'ring'), ('middle', 'pinky')]


def winding(P, V, F):
    """일반화 감김수: 열린 메시에서도 점이 안쪽이면 1에 가깝고 바깥이면 0에 가깝다."""
    a = V[F[:, 0]][None] - P[:, None]; b = V[F[:, 1]][None] - P[:, None]; c = V[F[:, 2]][None] - P[:, None]
    la, lb, lc = np.linalg.norm(a, axis=2), np.linalg.norm(b, axis=2), np.linalg.norm(c, axis=2)
    num = np.einsum('ijk,ijk->ij', a, np.cross(b, c))
    den = la * lb * lc + (a * b).sum(2) * lc + (b * c).sum(2) * la + (c * a).sum(2) * lb
    return np.arctan2(num, den).sum(1) / (2 * np.pi)


def overlap(Vv):
    out = {}
    for a, b in PAIRS:
        worst = 0.0
        for p, q in ((a, b), (b, a)):
            pts = Vv[PARTS[p]]
            w = np.abs(winding(pts, Vv, FACES[q]))
            ins = w > 0.6
            if ins.any():
                mesh = trimesh.Trimesh(Vv, FACES[q], process=False)
                cp, dist, tri = trimesh.proximity.closest_point(mesh, pts[ins])
                worst = max(worst, float(dist.max()))
        out[f'{a}-{b}'] = round(worst, 2)
    return out


if __name__ == '__main__':
    notes = json.load(open('results/notes.json'))
    worst = {}
    for k, n in notes.items():
        with torch.no_grad():
            Vv, Sv = sv.geom(torch.tensor([n['x']]))
        o = overlap(Vv[0].numpy())
        n['metrics']['finger_overlap'] = o
        print(k, {q: v for q, v in o.items() if v > 0.05})
        for q, v in o.items(): worst[q] = max(worst.get(q, 0), v)
    print('가장 큰 겹침(mm):', worst)
    if '--save' in sys.argv: json.dump(notes, open('results/notes.json', 'w'))
