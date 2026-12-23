"""MHR 왼팔 모델과, 접촉에 쓰는 표면 기준점(손끝·엄지·검지 뿌리)을 다룬다. 길이 단위는 cm(MHR 그대로)."""
import json, os
import numpy as np, torch
from mhr import MHR

torch.set_num_threads(2)
FINGERS = ('index', 'middle', 'ring', 'pinky')
ARM_PARAMS = ['l_clavicle_ry', 'l_clavicle_rz', 'l_uparm_twist', 'l_uparm_ry', 'l_uparm_rz', 'l_elbow_bend', 'l_lowarm_twist', 'l_wrist_ry', 'l_wrist_rz']
THUMB_PARAMS = ['l_thumb0_ry', 'l_thumb0_rz', 'l_thumb1_rx', 'l_thumb1_ry', 'l_thumb1_rz', 'l_thumb2_rz', 'l_thumb3_rz']
FINGER_PARAMS = [f'l_{f}{s}' for f in FINGERS for s in ('1_ry', '1_rz', '2_rz', '3_rz', '1_rx')]
FREE = ARM_PARAMS + THUMB_PARAMS + FINGER_PARAMS


class Arm:
    def __init__(self, folder=None, side='l'):
        """side: 'l' 왼팔(기본) / 'r' 오른팔. 관절·변수 이름은 FREE 의 'l_' 을 side 로 바꾼 것(self.names)."""
        folder = folder or ('mhr_arm' if side == 'l' else f'mhr_arm_{side}')
        self.side = side
        self.names = [side + n[1:] for n in FREE]
        self.m = MHR.from_files(folder=folder, device='cpu', lod=1)
        rig = np.load(f'{folder}/rig.npz')
        self.jn = [str(x) for x in rig['joint_names']]
        self.pn = [str(x) for x in rig['parameter_names']][:204]
        self.lim = {int(i): (float(a), float(b)) for a, b, i in zip(rig['limit_min'], rig['limit_max'], rig['limit_parameter_index'])}
        z = np.load(f'{folder}/lod1.npz')
        self.F = z['faces'].astype(np.int64)
        self.SI, self.SW = z['skin_indices'], z['skin_weights']
        self.dom = self.SI[np.arange(len(self.SI)), self.SW.argmax(1)]          # 정점마다 가장 크게 따라가는 관절
        self.idt, self.expr = torch.zeros(1, 45), torch.zeros(1, 72)
        self.free = [self.pn.index(n) for n in self.names]
        self.lo = torch.tensor([self.lim.get(i, (-9, 9))[0] for i in self.free])
        self.hi = torch.tensor([self.lim.get(i, (-9, 9))[1] for i in self.free])
        self.marks = self._landmarks(folder)

    def J(self, name):
        """관절 번호. 'l_' 로 적은 이름은 이 팔의 쪽으로 바꿔 찾는다."""
        if name[:2] == 'l_' and self.side != 'l':
            name = self.side + name[1:]
        return self.jn.index(name)

    def P(self, name):
        """자유 변수 번호(이름은 'l_...' 로 적어도 된다)"""
        return FREE.index('l' + name[1:])

    def full(self, x):
        """자유 변수 (B, len(FREE)) → 모델 변수 (B, 204)"""
        q = torch.zeros(x.shape[0], 204, dtype=x.dtype)
        return q.index_copy(1, torch.tensor(self.free), x)

    def run(self, x, correctives=True):
        V, S = self.m(self.idt, self.full(x), self.expr.expand(x.shape[0], -1), apply_correctives=correctives)
        return V, S

    def skeleton(self, x):
        """뼈대만(메시 없이) 빠르게 계산"""
        c = self.m.character_torch
        q = torch.cat([self.full(x), torch.zeros(x.shape[0], 117)], 1)
        return c.joint_parameters_to_skeleton_state(c.model_parameters_to_joint_parameters(q))

    def normals(self, V):
        F = self.F
        n = np.zeros_like(V)
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        for k in range(3):
            np.add.at(n, F[:, k], fn)
        return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

    def _landmarks(self, folder):
        path = f'{folder}/landmarks.json'
        if os.path.exists(path):
            return json.load(open(path))
        x0 = torch.zeros(1, len(FREE))
        with torch.no_grad():
            V0, S0 = self.run(x0)
        V0, S0 = V0[0].numpy(), S0[0, :, :3].numpy()
        N0 = self.normals(V0)
        P = lambda n: S0[self.J(n)]
        unit = lambda v: v / np.linalg.norm(v)

        def flex_dir(param, tip):                               # 그 관절을 굽혔을 때 끝점이 움직이는 방향 = 손바닥 쪽
            x = x0.clone(); x[0, FREE.index(param)] = 0.5
            with torch.no_grad():
                S = self.skeleton(x)[0, :, :3].numpy()
            return unit(S[self.J(tip)] - S0[self.J(tip)])

        marks = {}

        def end_segment(f):
            """끝마디와 그 끝(끝관절 null 에 붙은 손끝 살)의 정점, 축 따라 위치(0=끝마디 관절, 1=뼈끝), 옆으로 벗어난 거리, 법선 방향각(0=손끝 정면, 90=지문면)"""
            j3, tip = P(f'l_{f}3'), P(f'l_{f}_null')
            a = unit(tip - j3)
            p = flex_dir(f'l_{f}3_rz', f'l_{f}_null'); p = unit(p - (p @ a) * a); lat = np.cross(a, p)
            seg = np.where(np.isin(self.dom, [self.J(f'l_{f}3'), self.J(f'l_{f}_null')]))[0]
            d = V0[seg] - j3
            return seg, d @ a / np.linalg.norm(tip - j3), np.abs(d @ lat), np.degrees(np.arctan2(N0[seg] @ p, N0[seg] @ a)), p

        for f in FINGERS:
            seg, along, lat, ang, p = end_segment(f)
            mid = lat < 0.2                                     # 가운데 줄(옆으로 2mm 안)
            for name, phi in (('tip', 45.0), ('pad', 85.0)):    # tip: 줄을 누르는 자리(손끝에서 살짝 지문 쪽), pad: 지문면 가운데
                c = np.where(mid & (along > (0.7 if name == 'tip' else 0.3)))[0]
                marks[f'{f}_{name}'] = int(seg[c[np.argmin(np.abs(ang[c] - phi))]])
            c = np.where(mid & (along > 0.4))[0]
            marks[f'{f}_nail'] = int(seg[c[np.argmin(np.abs(ang[c] + 90.0))]])
        # 엄지: 끝마디 지문면 가운데와 끝
        seg, along, lat, ang, p = end_segment('thumb')
        c = np.where((lat < 0.25) & (along > 0.3) & (along < 0.7))[0]
        marks['thumb_pad'] = int(seg[c[np.argmin(np.abs(ang[c] - 85.0))]])
        marks['thumb_tip'] = int(seg[np.argmax(along)])
        j3 = P('l_thumb3')
        # 엄지 첫마디(끝마디 바로 아래) 지문면: 목에 닿는 두 번째 후보
        j2 = P('l_thumb2'); a2 = unit(j3 - j2)
        seg2 = np.where(self.dom == self.J('l_thumb2'))[0]
        al2 = (V0[seg2] - j2) @ a2 / np.linalg.norm(j3 - j2)
        mid2 = seg2[(al2 > 0.3) & (al2 < 0.8)]
        p2 = unit(p - (p @ a2) * a2)
        marks['thumb_base_pad'] = int(mid2[np.argmax(N0[mid2] @ p2)])
        # 검지 뿌리의 엄지 쪽 옆면(목의 E현 쪽 모서리에 기대는 자리)
        j1, j2i = P('l_index1'), P('l_index2')
        a1 = unit(j2i - j1)
        pal = flex_dir('l_index1_rz', 'l_index2'); pal = unit(pal - (pal @ a1) * a1)
        rad = P('l_index1') - P('l_middle1'); rad = unit(rad - (rad @ a1) * a1)   # 중지 → 검지 방향 = 엄지 쪽
        seg1 = np.where(self.dom == self.J('l_index1'))[0]
        al1 = (V0[seg1] - j1) @ a1 / np.linalg.norm(j2i - j1)
        for name, lo, hi, ang in (('index_base', 0.05, 0.4, 35), ('index_base2', 0.4, 0.8, 35)):
            c = seg1[(al1 > lo) & (al1 < hi)]
            d = np.cos(np.radians(ang)) * rad + np.sin(np.radians(ang)) * pal
            marks[name] = int(c[np.argmax(N0[c] @ d)])
        marks['palm_dir'] = [float(v) for v in pal]
        json.dump(marks, open(path, 'w'), indent=1)
        return marks


if __name__ == '__main__':
    A = Arm()
    print({k: v for k, v in A.marks.items() if isinstance(v, int)})
    print('자유 변수', len(FREE))
