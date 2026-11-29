import numpy as np
from glbinfo import load, acc
def qmat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def nmat(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    S=np.diag(list(n.get('scale',[1,1,1]))+[1]); R=np.eye(4); R[:3,:3]=qmat(n.get('rotation',[0,0,0,1])); T=np.eye(4); T[:3,3]=n.get('translation',[0,0,0])
    return T@R@S
def tris(path, pick=None):
    """returns list of (nodename, matname, Nx3x3 triangles in world space, winding-corrected)"""
    js,bn=load(path); out=[]
    for r in js['scenes'][0]['nodes']:
        n=js['nodes'][r]; M=nmat(n)
        if 'mesh' not in n: continue
        if pick and not pick(n['name']): continue
        det=np.linalg.det(M[:3,:3])
        for pr in js['meshes'][n['mesh']]['primitives']:
            pos=acc(js,bn,pr['attributes']['POSITION']).astype(float)
            idx=acc(js,bn,pr['indices']).reshape(-1).astype(int) if 'indices' in pr else np.arange(len(pos))
            w=(M@np.c_[pos,np.ones(len(pos))].T).T[:,:3]
            T=w[idx].reshape(-1,3,3)
            if det<0: T=T[:,[0,2,1],:]
            mt=js['materials'][pr['material']]['name'] if 'material' in pr else 'None'
            out.append((n['name'],mt,T))
    return out
def fmt(T,dx,dz):
    T=T.copy(); T[:,:,0]+=dx; T[:,:,2]+=dz
    return ",".join(("%.3f"%v).rstrip('0').rstrip('.') if v!=0 else "0" for v in np.round(T.reshape(-1),3))
