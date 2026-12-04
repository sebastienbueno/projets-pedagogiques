# Transforme la lance de Melchor en bâton royal : coupe la lame, pose un pommeau doré.
import sys; sys.path.insert(0,sys.argv[3])
import numpy as np, glb
j,b=glb.load(sys.argv[1]); pr=j['meshes'][0]['primitives'][0]
pos,_=glb.acc(j,b,pr['attributes']['POSITION']); uv,_=glb.acc(j,b,pr['attributes']['TEXCOORD_0'])
idx,ioff=glb.acc(j,b,pr['indices']); tri=idx.reshape(-1,3)
AX=(0.13192971,0.56644502); AZ=(0.10338153,0.49349331); YC=0.27
r=np.hypot(pos[:,0]-(AX[0]*pos[:,1]+AX[1]), pos[:,2]-(AZ[0]*pos[:,1]+AZ[1]))
lame=(pos[:,1]>YC)&(r<0.07)
garde=~lame[tri].any(1)
print('triangles retirés',(~garde).sum())
new=tri[garde].astype('<u4').ravel()
b[ioff:ioff+new.nbytes]=new.tobytes(); j['accessors'][pr['indices']]['count']=int(len(new))
# pommeau : sphère dorée (UV = un point de la couronne)
cm=(abs(pos[:,0])<0.15)&(abs(pos[:,2])<0.25); k=np.where(cm)[0][np.argmax(pos[cm,1])]; print('uv or',uv[k],pos[k])
c=np.array([AX[0]*(YC+0.03)+AX[1],YC+0.03,AZ[0]*(YC+0.03)+AZ[1]]); R=0.058
N,M=24,16; vs=[];ns=[];fs=[]
for a in range(M+1):
    th=np.pi*a/M
    for s in range(N+1):
        ph=2*np.pi*s/N; n=np.array([np.sin(th)*np.cos(ph),np.cos(th),np.sin(th)*np.sin(ph)]); ns.append(n); vs.append(c+R*n)
for a in range(M):
    for s in range(N):
        p=a*(N+1)+s; fs+=[[p,p+1,p+N+1],[p+1,p+N+2,p+N+1]]
vs=np.array(vs,'<f4'); ns=np.array(ns,'<f4'); uvs=np.tile(uv[k],(len(vs),1)).astype('<f4'); fs=np.array(fs,'<u2')
def add(arr,typ,ct,target,minmax=False):
    while len(b)%4: b.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':arr.nbytes,'target':target}); b.extend(arr.tobytes())
    a={'bufferView':len(j['bufferViews'])-1,'componentType':ct,'count':len(arr) if typ!='SCALAR' else arr.size,'type':typ}
    if minmax: a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
    j['accessors'].append(a); return len(j['accessors'])-1
j['meshes'][0]['primitives'].append({'attributes':{'POSITION':add(vs,'VEC3',5126,34962,True),'NORMAL':add(ns,'VEC3',5126,34962),'TEXCOORD_0':add(uvs,'VEC2',5126,34962)},'indices':add(fs.ravel(),'SCALAR',5123,34963),'material':pr.get('material',0)})
glb.save(sys.argv[2],j,b)
