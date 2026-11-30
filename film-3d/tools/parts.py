# Export each top-level component of the assembly as its own named mesh in one GLB.
import sys, numpy as np, trimesh
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.OCP.collections import Sequence_TDF_Label as Seq
from OCP.TDataStd import TDataStd_Name
from OCP.TDF import TDF_Label
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
src, dst = sys.argv[1], sys.argv[2]
doc = TDocStd_Document(TCollection_ExtendedString("d"))
r = STEPCAFControl_Reader(); r.SetNameMode(True); r.ReadFile(src); r.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
def name(lab):
    a = TDataStd_Name()
    return a.Get().ToExtString() if lab.FindAttribute(TDataStd_Name.GetID_s(), a) else '?'
free = Seq(); st.GetFreeShapes(free); root = free.Value(1)
comps = Seq(); st.GetComponents_s(root, comps, False)
scene = trimesh.Scene()
for i in range(1, comps.Length()+1):
    c = comps.Value(i); ref = TDF_Label(); st.GetReferredShape_s(c, ref)
    nm = name(ref); shp = st.GetShape_s(c)
    BRepMesh_IncrementalMesh(shp, 0.12, False, 0.5, True)
    V=[]; F=[]; off=0
    ex = TopExp_Explorer(shp, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current()); loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, loc)
        if tri is not None:
            tr = loc.Transformation()
            pts = []
            for k in range(1, tri.NbNodes()+1):
                p = tri.Node(k).Transformed(tr); pts.append((p.X(), p.Y(), p.Z()))
            rev = f.Orientation() == TopAbs_REVERSED
            for k in range(1, tri.NbTriangles()+1):
                a,b,cc = tri.Triangle(k).Get()
                F.append((a-1+off, cc-1+off, b-1+off) if rev else (a-1+off, b-1+off, cc-1+off))
            V += pts; off += len(pts)
        ex.Next()
    if not V: continue
    m = trimesh.Trimesh(np.array(V), np.array(F), process=True)  # STEP is in mm
    key = f"{i:02d}|{nm}"
    scene.add_geometry(m, node_name=key, geom_name=key)
    print(key, len(m.faces), np.round(m.bounds,1).tolist())
scene.export(dst)
