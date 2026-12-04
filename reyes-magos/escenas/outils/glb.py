import json, struct, numpy as np
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    d=open(p,'rb').read(); jl=struct.unpack('<I',d[12:16])[0]
    return json.loads(d[20:20+jl]), bytearray(d[20+jl+8:])
def acc(j,b,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    assert not bv.get('byteStride')
    off=bv.get('byteOffset',0)+a.get('byteOffset',0); n=NC[a['type']]
    return np.frombuffer(bytes(b[off:off+a['count']*n*np.dtype(CT[a['componentType']]).itemsize]),dtype='<'+CT[a['componentType']]).reshape(a['count'],n), off
def save(p,j,b):
    while len(b)%4: b+=b'\0'
    j['buffers'][0]['byteLength']=len(b)
    js=json.dumps(j,separators=(',',':')).encode()
    while len(js)%4: js+=b' '
    out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b)
    open(p,'wb').write(out)
