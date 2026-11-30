# Give each part per-face colours that match the SolidWorks renders, then write a lean GLB.
import sys, numpy as np, trimesh
s = trimesh.load(sys.argv[1])
def rgb(h): return [int(h[i:i+2], 16) for i in (1, 3, 5)] + [255]
RULES = {  # name fragment: (board top y, base colour, colour for features above the board)
  'OMN-02': (26.85, '#1b2a3a', '#c9a24a'),   # navy antenna board, gold pads
  'OMN-03': (19.25, '#1f5a3a', '#16181c'),   # green signal board, black chips
  'OMN-04': (11.65, '#33373f', '#121317'),   # slate compute board, black chips
  'OMN-05': (99, '#2b3240', '#2b3240'),      # battery pack
  'OMN-06': (99, '#eceef1', '#eceef1'),      # base shell
  'OMN-01': (99, '#dfe6ee', '#dfe6ee'),      # lid (rendered translucent in the page)
  'OMN-07': (99, '#b8923f', '#b8923f'),      # brass standoffs
  'Raspberry': (22.95, '#1d6b3f', '#0e0f12'),
  'LD2410B': (21.75, '#1d4e8f', '#d7dde4'),
}
out = trimesh.Scene()
for name, g in s.geometry.items():
    rule = next(v for k, v in RULES.items() if k in name)
    top, a, b = rule
    yc = g.triangles_center[:, 1]
    fc = np.where((yc > top)[:, None], rgb(b), rgb(a)).astype(np.uint8)
    g = g.copy(); g.visual = trimesh.visual.ColorVisuals(g, face_colors=fc)
    out.add_geometry(g, node_name=name, geom_name=name)
out.export(sys.argv[2])
print('ok')
