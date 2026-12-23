"""MHR LOD1에서 한쪽 팔(위팔~손)만 남긴 가벼운 모델을 만든다.

  python3 crop.py        # 왼팔 → mhr_arm/
  python3 crop.py r      # 오른팔 → mhr_arm_r/
"""
import numpy as np, os, shutil, sys
SIDE = sys.argv[1] if len(sys.argv) > 1 else 'l'
src, dst = 'assets', 'mhr_arm' if SIDE == 'l' else f'mhr_arm_{SIDE}'
os.makedirs(dst, exist_ok=True); shutil.copy(f'{src}/rig.npz', f'{dst}/rig.npz'); shutil.copy(f'{src}/LICENSE.txt', f'{dst}/LICENSE.txt')
rig = np.load(f'{src}/rig.npz'); z = np.load(f'{src}/lod1.npz')
names = [str(n) for n in rig['joint_names']]
arm = [i for i, n in enumerate(names) if n.startswith(SIDE + '_') and any(k in n for k in ('uparm', 'lowarm', 'wrist', 'pinky', 'ring', 'middle', 'index', 'thumb'))]
V, F, SI, SW = z['base_shape'], z['faces'], z['skin_indices'], z['skin_weights']
w = (SW * np.isin(SI, arm)).sum(1)
idx = np.where(w > 0.5)[0]
new = -np.ones(len(V), int); new[idx] = np.arange(len(idx))
keep = (new[F] >= 0).all(1)
np.savez(f'{dst}/lod1.npz', base_shape=V[idx], faces=new[F[keep]].astype(np.int32), lod=z['lod'], schema_version=z['schema_version'],
         shape_vectors=z['shape_vectors'][:, idx], skin_indices=SI[idx], skin_weights=SW[idx], texcoords=z['texcoords'],
         texcoord_faces=z['texcoord_faces'][keep], corrective_blendshapes=z['corrective_blendshapes'][:, idx])
np.save(f'{dst}/vertex_index.npy', idx)
print('정점', len(idx), '삼각형', int(keep.sum()), '팔 관절', [names[i] for i in arm][:8], '...')
