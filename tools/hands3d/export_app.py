"""앱(Violin_Edu)이 읽을 3D 자료를 만든다: 두 팔, 32자리 왼손 자세, 활 자리별 오른팔 자세, 악기와 활.

자세마다 정점을 통째로 담지 않고 '팔 메시 하나 + 관절 위치·방향'만 담는다(스키닝). MHR 이 자세에 따라 살을 더 고쳐 주는 몫은
  ① 바탕 모양을 우리 자세들에 맞춰 최소제곱으로 다시 맞추고
  ② 남는 차이를 보정 모양 몇 개(왼팔 3, 오른팔 4)로 줄여
담는다. 이렇게 만든 모양이 원래 계산과 얼마나 다른지 여기서 재서 머리말(checks)에 적는다.

파일은 gzip 으로 묶는다. 푼 뒤의 형식(little endian):  'VH3D' | u32 판 | u32 머리말 길이 | 머리말 JSON(utf-8, 4의 배수로 채움) | 자료
머리말의 arrays[이름] = {type, offset, length, size, scale?, bias?}. 실제 값 = 저장값 × scale + bias[축]
읽는 쪽은 src/lib/hands3d/asset.ts.

  python3 export_app.py [출력 파일]        # 기본: 앱이 쓰는 자리(src/components/hands3d/hands3d.bin)
"""
import gzip, json, os, struct, sys
import numpy as np, torch
from scipy.spatial.transform import Rotation
import violin as vn, violin_model as vm, bow
import solve as sv, bowhold as bh, grip

OUT = sys.argv[1] if len(sys.argv) > 1 else '../../src/components/hands3d/hands3d.bin'
# 몸을 세웠을 때의 위쪽, 그리고 연주자 앞에서 본 '양손' 시점의 방향(바이올린 좌표)
BODY_UP = [0.0, -0.5, 0.86603]
FRONT = dict(eye=[-679.3, 1151.3, 563.7], target=[423.8, 206.0, -5.1])
VERSION = 1
LABELS = ['0', 'L1', '1', 'L2', '2', '3', 'H3', '4']
FINGERS = ('index', 'middle', 'ring', 'pinky')
notes = json.load(open('results/notes.json')); chrom = json.load(open('results/chromatic.json')); strokes = json.load(open('results/strokes.json'))
Q_BV = Rotation.from_matrix(sv.R_BV)
assert np.allclose(sv.R_BV, bh.R_BV) and np.allclose(sv.O_BV, bh.O_BV)


# ----- 팔 하나를 '메시 + 관절'로 줄인다 -----
def reduce_arm(A, X, cut, fade, n_corr, hand_weight=3.0):
    """cut: 팔꿈치 위 몇 mm 에서 자를지, fade: (흐려지기 시작, 다 사라짐) mm"""
    side = A.side + '_'
    with torch.no_grad():
        V, S = A.run(X, True); Vr, Sr = A.run(torch.zeros(1, X.shape[1]), False)
    V, S = V.numpy(), S.numpy(); Vr, Sr = Vr[0].numpy() * 10, Sr[0, :, :3].numpy() * 10
    P = np.stack([vn.to_violin(v, sv.R_BV, sv.O_BV) for v in V]); J = np.stack([vn.to_violin(s[:, :3], sv.R_BV, sv.O_BV) for s in S])
    Q = np.stack([(Q_BV * Rotation.from_quat(s[:, 3:7])).as_quat() for s in S])                       # xyzw, 관절 좌표 → 바이올린 좌표
    # 자르기와 흐려짐: 기본 자세에서 팔꿈치 → 어깨 축을 따라 잰 거리
    el, sh = Sr[A.J('l_lowarm')], Sr[A.J('l_uparm')]; ax = (sh - el) / np.linalg.norm(sh - el); along = (Vr - el) @ ax
    F = A.F[(along < cut)[A.F].all(1)]; used = np.unique(F); remap = -np.ones(len(Vr), int); remap[used] = np.arange(len(used)); F = remap[F]
    P = P[:, used]; smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); alpha = smooth((fade[1] - along[used]) / (fade[1] - fade[0]))
    # 잘린 테두리는 삐뚤빼뚤하다(겨드랑이 쪽이 더 짧다) → 테두리에서 40mm 안에서는 0 으로 마저 흐려지게 한다
    edges, count = np.unique(np.sort(F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1), axis=0, return_counts=True); rim = Vr[used][np.unique(edges[count == 1])]
    alpha *= smooth(np.linalg.norm(Vr[used][:, None] - rim[None], axis=2).min(1) / 40)
    # 피부 가중치: 정점마다 큰 것 4개, 8비트로 반올림(합 255)
    SI, SW = A.SI[used], A.SW[used]; o = np.argsort(-SW, 1)[:, :4]; si = np.take_along_axis(SI, o, 1); sw = np.take_along_axis(SW, o, 1); sw = sw / sw.sum(1, keepdims=True)
    q = np.floor(sw * 255 + 1e-6); r = sw * 255 - q
    for i in range(len(q)):
        for k in np.argsort(-r[i])[:int(round(255 - q[i].sum()))]: q[i, k] += 1
    si = np.where(q > 0, si, si[:, :1]); joints = np.unique(si); jmap = {int(j): k for k, j in enumerate(joints)}
    skin = np.vectorize(jmap.get)(si); w = q / 255.0
    names = [A.jn[j] for j in joints]; J, Q = J[:, joints], Q[:, joints]
    B, Nj = Q.shape[:2]; k0 = B // 2
    for j in range(Nj):                                                                                # 이웃 자세와 부호를 맞춘다
        for b in range(B):
            if (Q[b, j] * Q[k0, j]).sum() < 0: Q[b, j] *= -1
    R = Rotation.from_quat(Q.reshape(-1, 4)).as_matrix().reshape(B, Nj, 3, 3)
    # 기준 자세 k0 에서의 정점 x 를 푼다: Σ_j w_j (R_bj R_0j^T (x − J_0j) + J_bj) ≈ P_b
    RT = np.einsum('bjac,jdc->bjad', R, R[k0]); TT = J - np.einsum('bjac,jc->bja', RT, J[k0])
    M = np.einsum('vi,bviac->bvac', w, RT[:, skin]); T = np.einsum('vi,bvia->bva', w, TT[:, skin])
    x = np.linalg.solve(np.einsum('bvac,bvad->vcd', M, M), np.einsum('bvac,bva->vc', M, P - T)[..., None])[..., 0]
    Y = np.linalg.solve(M, (P - T)[..., None])[..., 0] - x
    hand = np.isin(A.dom[used], [j for j, n in enumerate(A.jn) if n.startswith(side) and any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb'))])
    W = (np.where(hand, hand_weight, 1.0) * (0.25 + 0.75 * alpha))[None, :, None]                      # 흐려지는 위팔은 덜 중요하다
    U, Sg, Vt = np.linalg.svd((Y * W).reshape(B, -1), full_matrices=False)
    corr = (Vt[:n_corr].reshape(n_corr, -1, 3) / W); coef = U[:, :n_corr] * Sg[:n_corr]
    m = np.abs(corr).reshape(n_corr, -1).max(1); corr = corr / m[:, None, None]; coef = coef * m       # 보정 모양의 최대 이동을 1mm 로 맞춘다
    marks = {k: int(remap[v]) for k, v in A.marks.items() if isinstance(v, int) and remap[v] >= 0}
    return dict(F=F, x=x, alpha=alpha, skin=skin, w8=q.astype(np.uint8), names=names, J=J, Q=Q, corr=corr, coef=coef, ref=k0, P=P, hand=hand, marks=marks, used=used)


def skinned(a, J, Q, coef):
    """줄인 자료로 다시 만든 정점 (B, V, 3)"""
    B, Nj = Q.shape[:2]; R = Rotation.from_quat(Q.reshape(-1, 4)).as_matrix().reshape(B, Nj, 3, 3); R0 = Rotation.from_quat(a['Q'][a['ref']]).as_matrix(); J0 = a['J'][a['ref']]
    RT = np.einsum('bjac,jdc->bjad', R, R0); TT = J - np.einsum('bjac,jc->bja', RT, J0); w = a['w8'] / 255.0
    M = np.einsum('vi,bviac->bvac', w, RT[:, a['skin']]); T = np.einsum('vi,bvia->bva', w, TT[:, a['skin']])
    X = a['x'][None] + np.einsum('bk,kvc->bvc', coef, a['corr'])
    return np.einsum('bvac,bvc->bva', M, X) + T


# ----- 이진 파일에 담기 -----
class Pack:
    def __init__(self): self.blob, self.arrays = bytearray(), {}

    def add(self, name, a, scale=None, bias=None):
        a = np.ascontiguousarray(a); t = {np.dtype('int16'): 'i16', np.dtype('uint16'): 'u16', np.dtype('uint8'): 'u8', np.dtype('float32'): 'f32'}[a.dtype]
        self.blob += b'\0' * (-len(self.blob) % 4)
        self.arrays[name] = dict(type=t, offset=len(self.blob), length=int(a.size), size=int(a.shape[-1]) if a.ndim > 1 else 1, **({'scale': scale} if scale else {}), **({'bias': [round(float(v), 4) for v in bias]} if bias is not None else {}))
        self.blob += a.tobytes()

    def add_xyz(self, name, P):
        """좌표(mm)를 16비트로: 범위에 맞춰 배율을 정한다"""
        P = np.asarray(P, float); lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); bias = np.round((lo + hi) / 2, 2)
        scale = float(np.ceil(np.abs(P.reshape(-1, 3) - bias).max() / 32000 * 1e6) / 1e6)
        self.add(name, np.round((P - bias) / scale).astype(np.int16), scale, bias)

    def write(self, path, header):
        header = dict(header, arrays=self.arrays); h = json.dumps(header, ensure_ascii=False, separators=(',', ':')).encode('utf-8'); h += b' ' * (-len(h) % 4)
        raw = b'VH3D' + struct.pack('<II', VERSION, len(h)) + h + bytes(self.blob)
        open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); return len(h), len(raw)


def pack_arm(pk, tag, a):
    pk.add_xyz(f'{tag}.position', a['x']); pk.add(f'{tag}.index', a['F'].astype(np.uint16)); pk.add(f'{tag}.skin', a['skin'].astype(np.uint8)); pk.add(f'{tag}.weight', a['w8'])
    pk.add(f'{tag}.alpha', np.round(a['alpha'] * 255).astype(np.uint8))
    for k in range(len(a['corr'])): pk.add(f'{tag}.corr{k}', np.round(a['corr'][k] * 32000).astype(np.int16), 1 / 32000, None)
    pk.add_xyz(f'{tag}.jointPos', a['J']); pk.add(f'{tag}.jointQuat', np.round(a['Q'] * 32767).astype(np.int16), 1 / 32767, None); pk.add(f'{tag}.coef', a['coef'].astype(np.float32))


pk = Pack()
# ----- 왼팔: 32자리 -----
left_keys = [f'{s}:{lab}' for s in vn.STRINGS for lab in LABELS]
rec = lambda k: (chrom if any(c in k for c in 'LH') else notes)[k.replace(':', '-') if any(c in k for c in 'LH') else f"{k[0]}-{vn.FINGER_OF[k[2:]]}"]
XL = torch.tensor([rec(k)['x'] for k in left_keys]); L = reduce_arm(sv.A, XL, 150.0, (45.0, 140.0), 3)
# ----- 오른팔: 줄마다 25mm 간격의 활 자리 -----
right_rows = [(s, r) for s in vn.STRINGS for r in strokes['strokes'][s] if strokes['usable'][s][0] <= r['uc'] <= strokes['usable'][s][1]]
XR = torch.tensor([r['x'] for _, r in right_rows]); R = reduce_arm(bh.AR, XR, 215.0, (105.0, 205.0), 4)
pack_arm(pk, 'left', L); pack_arm(pk, 'right', R)

# ----- 검사 1: 줄인 모양과 원래 계산의 차이 -----
checks = {}
for tag, a in (('left', L), ('right', R)):
    E = np.linalg.norm(skinned(a, a['J'], a['Q'], a['coef']) - a['P'], axis=-1); seen = a['alpha'] > 0.5
    tips = [v for k, v in a['marks'].items() if k.endswith('_tip')]
    checks[tag] = dict(tip=round(float(E[:, tips].max()), 3), hand=round(float(E[:, a['hand']].max()), 2), arm=round(float(E[:, seen].max()), 2), mean=round(float(E[:, seen].mean()), 3))
    print(tag, '정점', len(a['x']), '삼각형', len(a['F']), '관절', len(a['names']), '자세', len(a['Q']), '원래 계산과의 차이(mm):', checks[tag])

# ----- 검사 2: 누른 손끝과 줄 자리(앱의 자리와 같은 식) -----
V = skinned(L, L['J'], L['Q'], L['coef']); tip_err, tips_out = 0.0, {}
for b, k in enumerate(left_keys):
    s, lab = k[0], k[2:]; n = rec(k); semis = {int(a): v for a, v in n.get('semis', sv.BASIC).items()}
    for f, no in sv.FINGER_NO.items():
        if no in n['down']:
            tgt = vn.press_point(s, semis[no]); tgt[2] += -vn.STR_R[s] + sv.TIP_LIFT; e = float(np.linalg.norm(V[b, L['marks'][f + '_tip']] - tgt)); tip_err = max(tip_err, e)
checks['press'] = round(tip_err, 3); print('누른 손끝과 줄 자리의 차이 최대', checks['press'], 'mm')

# ----- 검사 3: 활 잡은 손끝과 활 사이의 틈(담은 자리 + 그 사이) -----
AR = bh.AR; tipR = [R['marks'][k] for k in ('thumb_tip', 'middle_tip', 'ring_tip', 'pinky_tip')]


def bow_gap(V, s, uc):
    Rb, O = bow.frame(s, uc); return float(np.abs(bow.sdf(torch.tensor(bow.to_bow(V[tipR], Rb, O), dtype=torch.float32), hair=False).numpy()).max())


VR = skinned(R, R['J'], R['Q'], R['coef']); g0 = max(bow_gap(VR[i], s, r['uc']) for i, (s, r) in enumerate(right_rows))


def mix(a, b, t):
    qa, qb = R['Q'][a], R['Q'][b].copy(); qb[(qa * qb).sum(1) < 0] *= -1; q = (1 - t) * qa + t * qb; q /= np.linalg.norm(q, axis=1, keepdims=True)
    return (1 - t) * R['J'][a] + t * R['J'][b], q, (1 - t) * R['coef'][a] + t * R['coef'][b]


g1 = 0.0                                                                                              # 한 칸 건너뛴 자리(50mm 간격)의 가운데를 이은 값과 비교: 실제 25mm 간격에서는 이보다 작다
for i in range(1, len(right_rows) - 1):
    if right_rows[i - 1][0] == right_rows[i][0] == right_rows[i + 1][0]:
        j, q, c = mix(i - 1, i + 1, 0.5); g1 = max(g1, bow_gap(skinned(R, j[None], q[None], c[None])[0], right_rows[i][0], right_rows[i][1]['uc']))
g2 = 0.0                                                                                              # 줄을 바꾸는 동안(이웃한 두 줄 자세의 사이)
idx = {(s, r['uc']): i for i, (s, r) in enumerate(right_rows)}
from scipy.spatial.transform import Slerp
for a, b in zip(vn.STRINGS[:-1], vn.STRINGS[1:]):
    for uc in (150.0, 200.0, 300.0, 400.0, 500.0):
        for t in (0.25, 0.5, 0.75):
            j, q, c = mix(idx[(a, uc)], idx[(b, uc)], t); Vm = skinned(R, j[None], q[None], c[None])[0]
            (Ra, Oa), (Rb, Ob) = bow.frame(a, uc), bow.frame(b, uc); Rm = Slerp([0, 1], Rotation.from_matrix(np.stack([Ra.T, Rb.T])))(t).as_matrix().T; Om = (1 - t) * Oa + t * Ob
            g2 = max(g2, float(np.abs(bow.sdf(torch.tensor(bow.to_bow(Vm[tipR], Rm, Om), dtype=torch.float32), hair=False).numpy()).max()))
checks['bowGrip'] = dict(at_keys=round(g0, 2), between=round(g1, 2), crossing=round(g2, 2)); print('활 잡은 손끝과 활 사이의 틈(mm): 담은 자리', round(g0, 2), '/ 50mm 간격을 이었을 때', round(g1, 2), '/ 줄 바꾸는 중', round(g2, 2))

# ----- 악기 -----
srgb = lambda c: np.array([(c >> 16) & 255, (c >> 8) & 255, c & 255], float)


def merge(items):
    P, F, C, k = [], [], [], 0
    for p, f, c in items: P.append(p); F.append(np.asarray(f) + k); C.append(c); k += len(p)
    return np.vstack(P), np.vstack(F), np.vstack(C)


satin, metal = [], []
for name, P, F, color, rough, met, C in vm.parts():
    col = C * 255 if C is not None else np.tile(srgb(color), (len(P), 1)); (metal if met > 0.4 else satin).append((P, F, np.clip(col, 0, 255)))
for tag, items in (('violin', satin), ('violinMetal', metal)):
    P, F, C = merge(items); assert len(P) < 65536
    pk.add_xyz(f'{tag}.position', P); pk.add(f'{tag}.index', F.astype(np.uint16)); pk.add(f'{tag}.color', np.round(C).astype(np.uint8)); print(tag, '정점', len(P), '삼각형', len(F))

# ----- 활(활 좌표) -----
satin, metal = [], []
for name, P, F, color, rough in bow.parts():
    P, F = vm.crease(*vm.outward(P, F), 40); (metal if name in ('winding', 'button', 'ferrule') else satin).append((P, F, np.tile(srgb(color), (len(P), 1))))
th = np.linspace(0, 2 * np.pi, 20, endpoint=False)
for sg in (1, -1):                                                                                    # 프로그 양옆의 자개 눈
    c = np.array([-25.0, sg * (bow.FROG['half'] + 0.12), 7.6]); rim = np.stack([c[0] + 3.6 * np.cos(th), np.full(20, c[1]), c[2] + 3.6 * np.sin(th)], 1)
    f = np.array([[20, i, (i + 1) % 20] for i in range(20)]); satin.append((np.vstack([rim, c]), f if sg < 0 else f[:, ::-1], np.tile(srgb(0xE9EEF0), (21, 1))))
for tag, items in (('bow', satin), ('bowMetal', metal)):
    P, F, C = merge(items); pk.add_xyz(f'{tag}.position', P); pk.add(f'{tag}.index', F.astype(np.uint16)); pk.add(f'{tag}.color', np.round(C).astype(np.uint8)); print(tag, '정점', len(P), '삼각형', len(F))

# ----- 머리말 -----
ends = vm.string_ends(); rd = lambda v, n=3: np.round(np.asarray(v, float), n).tolist(); strings = {}
row = 0
for s in vn.STRINGS:
    Rb, O0 = bow.frame(s, 0.0); ucs = [r['uc'] for t, r in right_rows if t == s]
    strings[s] = dict(r=vn.STR_R[s], nut=rd(vn.string_open(s, 0.0)), bridge=rd(vn.string_open(s, vn.L)), tail=ends[s]['tail'], peg=ends[s]['peg'],
                      press={lab: rd(vn.press_point(s, vn.SEMI[lab])) for lab in LABELS if lab != '0'}, bow=dict(quat=rd(Rotation.from_matrix(Rb.T).as_quat(), 6), origin=rd(O0), first=row, ucs=ucs))
    row += len(ucs)
down = {k: rec(k)['down'] for k in left_keys}
header = dict(
    about='바이올린 양손 3D 자료. 길이 mm, 바이올린 좌표(원점 = 너트 쪽 지판 윗면 가운데, +x 브리지, +y E현, +z 지판 위). tools/hands3d/export_app.py 가 만든다',
    license='팔 메시와 자세는 Momentum Human Rig(MHR, Copyright Meta Platforms, Inc. and affiliates, Apache-2.0)에서 만들었고 모양을 잘라 고쳤다',
    left=dict(joints=L['names'], ref=L['ref'], corr=3, poses=left_keys, down=down, tips={f: L['marks'][f + '_tip'] for f in FINGERS}),
    right=dict(joints=R['names'], ref=R['ref'], corr=4, poses=len(right_rows), grip=[R['marks'][k] for k in ('thumb_tip', 'middle_tip', 'ring_tip', 'pinky_tip')]),
    strings=strings, hair=bow.L_HAIR, bowX=vn.BOW_X, board=dict(radius=vn.R_FB, length=vn.FB_LEN, w0=vn.W0, w1=vn.W1, scale=vn.L), up=BODY_UP, front=FRONT, checks=checks)
head, raw = pk.write(OUT, header)
print(f'{OUT}: {os.path.getsize(OUT) / 1024:.0f} KB (풀면 {raw / 1024:.0f} KB, 머리말 {head / 1024:.1f} KB)')
for k, v in pk.arrays.items():
    if v['length'] * {'i16': 2, 'u16': 2, 'u8': 1, 'f32': 4}[v['type']] > 20000: print('  ', k, v['length'] * {'i16': 2, 'u16': 2, 'u8': 1, 'f32': 4}[v['type']] // 1024, 'KB')
