"""손 틀에서 20음(4현 × 0~4번) 자세를 만든다.

규칙(기본값): n번 손가락으로 누를 때 그보다 낮은 번호 손가락도 제자리에 내려놓는다. 든 손가락은 제 자리 위 10mm 에 굽은 채 떠 있다.
팔·손목·엄지는 그 현의 손 틀에 붙여 두어 같은 현 안에서는 손가락만 움직인다.

  python3 notes.py            # results/notes.json
"""
import json, sys, time, torch
import solve as sv

W_NOTE = dict(ref=4.0, ref_f=3.0, ref_up=1.2, anchor=2.5, ibase=0.0, ibase_x=0.0)      # 팔·손목·엄지는 손 틀에 단단히 붙인다(같은 현에서는 손가락만 움직임)


def solve_note(frame, s, finger, block=True):
    down = tuple(range(1, finger + 1)) if block else ((finger,) if finger else ())
    if down == (1, 2, 3, 4):
        return frame.clone(), down
    with torch.no_grad():
        anchor = sv.anchors(*sv.geom(frame))
    x0 = frame.clone()
    for f, no in sv.FINGER_NO.items():                       # 드는 손가락은 뿌리 관절을 조금 편 데서 출발한다(줄 위에서 출발하면 팔이 대신 움직인다)
        if no not in down:
            x0[0, sv.ix[f'l_{f}1_rz']] -= 0.16
    x, l, r = sv.minimize(x0, s, iters=(0, 110), polish=50, w=W_NOTE, down=down, ref=frame, anchor=anchor)
    return x, down


if __name__ == '__main__':
    frames = json.load(open(f'{sv.OUT}/frames.json'))
    notes = {}; t0 = time.time()
    for s in ('G', 'D', 'A', 'E'):
        frame = torch.tensor([frames[s]['x']])
        for finger in range(5):
            x, down = solve_note(frame, s, finger)
            m = sv.metrics(x, s, down=down)
            d = (x - frame)[0]
            m['arm_shift_deg'] = round(float(d[:9].abs().max()) * 57.3, 2)          # 손 틀에서 팔·손목이 달라진 최대 각
            with torch.no_grad():
                Vx, Sx = sv.geom(x); Vf, Sf = sv.geom(frame)
            m['wrist_shift'] = round(float((Sx[0, sv._J('l_wrist')] - Sf[0, sv._J('l_wrist')]).norm()), 2)                         # 손 틀에서 손목이 움직인 거리(mm)
            m['thumb_shift'] = round(float((Vx[0, sv.A.marks['thumb_pad']] - Vf[0, sv.A.marks['thumb_pad']]).norm()), 2)        # 엄지 지문면이 움직인 거리(mm)
            notes[f'{s}-{finger}'] = dict(string=s, finger=finger, down=list(down), x=x[0].tolist(), metrics=m)
            print(f'{s}-{finger}', {k: m[k] for k in ('tip_err', 'hover', 'string_clear', 'neck_pen', 'limit_over', 'steep_deg', 'wrist_shift', 'thumb_shift')}, flush=True)
    json.dump(notes, open(f'{sv.OUT}/notes.json', 'w'))
    print(f'{time.time() - t0:.0f}초')
