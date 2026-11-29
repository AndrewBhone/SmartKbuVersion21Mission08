import struct, json, sys, numpy as np
def load(p):
    d=open(p,'rb').read()
    magic,ver,ln=struct.unpack('<III',d[:12])
    off=12; js=None; bn=None
    while off<ln:
        cl,ct=struct.unpack('<II',d[off:off+8]); c=d[off+8:off+8+cl]; off+=8+cl
        if ct==0x4E4F534A: js=json.loads(c)
        elif ct==0x004E4942: bn=c
    return js,bn
def acc(js,bn,i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
    ct={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}[a['componentType']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    st=bv.get('byteStride')
    if st and st!=n*np.dtype(ct).itemsize:
        raw=np.frombuffer(bn,dtype=np.uint8,offset=o,count=a['count']*st//1)
        return np.stack([np.frombuffer(bn[o+k*st:o+k*st+n*np.dtype(ct).itemsize],dtype=ct) for k in range(a['count'])])
    return np.frombuffer(bn,dtype=ct,count=a['count']*n,offset=o).reshape(a['count'],n)
if __name__=='__main__':
    js,bn=load(sys.argv[1])
    print(json.dumps({k:v for k,v in js.items() if k not in('accessors','bufferViews')},indent=1)[:6000])
    print('accessors',len(js['accessors']))
