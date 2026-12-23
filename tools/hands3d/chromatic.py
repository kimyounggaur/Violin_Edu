"""반음 자리 12개(4현 × L1·L2·H3) 자세. 손바닥·엄지·팔은 그 현의 손 틀에 그대로 두고, 그 손가락만 반음 자리로 옮긴다.

  L1: 1번 손가락을 너트 쪽으로 반음(18.4mm 자리), L2: 2번을 1번 옆으로(52.2mm), H3: 3번을 브리지 쪽으로(96.1mm)
  규칙은 20음과 같다: 낮은 번호 손가락은 기본 자리에 함께 내려놓고, 든 손가락은 제 자리 위 10mm 에 굽은 채 둔다.

  python3 chromatic.py [현...]       # results/chromatic.json
"""
import json, os, sys, time, torch
import solve as sv
from notes import W_NOTE

CHROM = {'L1': (1, 1), 'L2': (2, 3), 'H3': (3, 6)}          # 이름 → (손가락, 반음 수)


def solve_chromatic(frame, s, label):
    f_no, semi = CHROM[label]
    semis = dict(sv.BASIC); semis[f_no] = semi
    down = tuple(range(1, f_no + 1))
    with torch.no_grad(): anchor = sv.anchors(*sv.geom(frame))
    x0 = frame.clone()
    for f, no in sv.FINGER_NO.items():
        if no not in down: x0[0, sv.ix[f'l_{f}1_rz']] -= 0.16
    # 옮기는 손가락은 손 틀의 모양에 덜 붙들려 있어야 한다 → 먼저 느슨하게, 그다음 평소 무게로
    loose = dict(W_NOTE, ref_f=0.6)
    x, l, r = sv.minimize(x0, s, iters=(0, 90), w=loose, down=down, ref=frame, anchor=anchor, semis=semis)
    x, l, r = sv.minimize(x, s, iters=(0, 60), polish=60, w=dict(W_NOTE, ref_f=0.6), down=down, ref=frame, anchor=anchor, semis=semis)
    return x, down, semis


if __name__ == '__main__':
    frames = json.load(open('results/frames.json')); path = 'results/chromatic.json'
    out = json.load(open(path)) if os.path.exists(path) else {}
    for s in (sys.argv[1:] or ['A', 'D', 'G', 'E']):
        frame = torch.tensor([frames[s]['x']])
        with torch.no_grad(): Vf, Sf = sv.geom(frame)
        for label in CHROM:
            t0 = time.time()
            x, down, semis = solve_chromatic(frame, s, label)
            m = sv.metrics(x, s, down=down, semis=semis)
            with torch.no_grad(): Vx, Sx = sv.geom(x)
            m['wrist_shift'] = round(float((Sx[0, sv._J('l_wrist')] - Sf[0, sv._J('l_wrist')]).norm()), 2)
            m['thumb_shift'] = round(float((Vx[0, sv.A.marks['thumb_pad']] - Vf[0, sv.A.marks['thumb_pad']]).norm()), 2)
            out[f'{s}-{label}'] = dict(string=s, finger=label, down=list(down), semis=semis, x=x[0].tolist(), metrics=m)
            print(f'{s}-{label}', {k: m[k] for k in ('tip_err', 'hover', 'string_clear', 'neck_pen', 'limit_over', 'steep_deg', 'wrist_shift', 'thumb_shift')}, f'{time.time() - t0:.0f}초', flush=True)
            json.dump(out, open(path, 'w'))
