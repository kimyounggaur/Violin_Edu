"""손 틀 마무리: 관절 한계를 넘은 값을 한계 안으로 넣고 손끝을 다시 맞춘다."""
import json, torch
import solve as sv
frames = json.load(open('results/frames.json'))
for s, fr in frames.items():
    x = torch.tensor([fr['x']])
    x = torch.minimum(torch.maximum(x, sv.A.lo + 0.003), sv.A.hi - 0.003)
    x, l, r = sv.minimize(x, s, iters=(0, 100), polish=60, w=dict(limit=150.0))
    m = sv.metrics(x, s); fr.update(x=x[0].tolist(), loss=l, metrics=m)
    print(s, {k: m[k] for k in ('tip_err', 'string_clear', 'neck_pen', 'limit_over', 'wrist_deg', 'twist_margin_deg', 'thumb_gap', 'ibase_gap', 'steep_deg', 'elbow_body_cm')}, flush=True)
json.dump(frames, open('results/frames.json', 'w'))
