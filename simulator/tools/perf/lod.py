# PERF-003 LOD builder (run: python tools/perf/lod.py public/models/avatar001-hero/hero-anatomy.glb public/models/avatar001-hero/body-lod 0.5,0.25): quadric half-edge collapse that keeps a subset of the original vertices,
# so a lighter body is only a second triangle list over the same vertices (same skin, colours, bones).
import json,struct,sys,heapq,numpy as np
def glb(path):
    b=open(path,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);bin_=b[20+l+8:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];off=v.get('byteOffset',0)+a.get('byteOffset',0)
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[a['componentType']]
        stride=v.get('byteStride');
        if stride and stride!=n*np.dtype(dt).itemsize:
            raw=np.frombuffer(bin_,np.uint8,a['count']*stride,off).reshape(a['count'],stride)[:,:n*np.dtype(dt).itemsize].copy()
            return raw.view(dt).reshape(a['count'],n)
        return np.frombuffer(bin_,dt,a['count']*n,off).reshape(a['count'],n) if n>1 else np.frombuffer(bin_,dt,a['count'],off)
    return j,acc
def decimate(P,F,keep_ratio,weight,locked):
    nv=len(P);F=[list(f) for f in F];alive=[True]*len(F)
    vf=[set() for _ in range(nv)]
    for fi,f in enumerate(F):
        for v in f: vf[v].add(fi)
    Q=np.zeros((nv,4,4))
    for f in F:
        a,b,c=P[f[0]],P[f[1]],P[f[2]];n=np.cross(b-a,c-a);ar=np.linalg.norm(n)
        if ar<1e-14: continue
        n/=ar;p=np.append(n,-n.dot(a));K=np.outer(p,p)*ar
        for v in f: Q[v]+=K
    def nbrs(u):
        s=set()
        for fi in vf[u]: s.update(F[fi])
        s.discard(u);return s
    ver=[0]*nv;heap=[]
    def cost(u,v):
        x=np.append(P[v],1.0);return float(x@(Q[u]+Q[v])@x)*weight[u]
    def push(u):
        if locked[u]: return
        for v in nbrs(u): heapq.heappush(heap,(cost(u,v),ver[u],u,v))
    for u in range(nv):
        if vf[u]: push(u)
    target=int(len(F)*keep_ratio);count=len(F)
    while count>target and heap:
        c,vu,u,v=heapq.heappop(heap)
        if vu!=ver[u] or not vf[u] or not vf[v]: continue
        shared=[fi for fi in vf[u] if v in F[fi]]
        if len(shared)!=2: continue
        if len(nbrs(u)&nbrs(v))!=2: continue
        ok=True
        for fi in vf[u]:
            if fi in shared: continue
            f=F[fi];a,b,cc=[P[x] for x in f];n0=np.cross(b-a,cc-a)
            g=[v if x==u else x for x in f];a2,b2,c2=[P[x] for x in g];n1=np.cross(b2-a2,c2-a2)
            if n0.dot(n1)<=1e-3*np.linalg.norm(n0)*np.linalg.norm(n1)+1e-20: ok=False;break
        if not ok: continue
        for fi in shared:
            alive[fi]=False
            for x in F[fi]: vf[x].discard(fi)
            count-=1
        for fi in list(vf[u]):
            F[fi]=[v if x==u else x for x in F[fi]];vf[v].add(fi)
        vf[u]=set();Q[v]+=Q[u];ver[v]+=1
        for w in nbrs(v): ver[w]+=1;push(w)
        push(v)
    return np.array([F[i] for i in range(len(F)) if alive[i]],np.uint32)
if __name__=='__main__':
    src,out=sys.argv[1],sys.argv[2];ratios=[float(r) for r in sys.argv[3].split(',')]
    j,acc=glb(src);pr=j['meshes'][0]['primitives'][0];P=acc(pr['attributes']['POSITION']).astype(np.float64);I=acc(pr['indices']).reshape(-1,3)
    N=13630;F=I[(I<N).all(1)];P=P[:N]
    # boundary vertices (edges with one face) stay, so the shorts seam fill and hems still meet
    from collections import Counter
    e=Counter()
    for f in F:
        for a,b in ((f[0],f[1]),(f[1],f[2]),(f[2],f[0])): e[(min(a,b),max(a,b))]+=1
    locked=np.zeros(N,bool)
    for (a,b),k in e.items():
        if k!=2: locked[a]=locked[b]=True
    y=P[:,1];ax=np.abs(P[:,0]);z=P[:,2]
    weight=np.ones(N)
    weight[(y>1.50)]*=40.0          # head and face keep their detail
    weight[(y>1.58)&(z>0.02)]*=4.0   # the face itself even more
    C=acc(j['meshes'][0]['primitives'][0]['attributes']['COLOR_0'])
    res={'source':src,'triangles':len(F),'levels':[]};blob=b''
    for r in ratios:
        L=decimate(P,F,r,weight,locked);res['levels'].append({'ratio':r,'triangles':len(L),'offset':len(blob),'count':len(L)*3});blob+=L.astype('<u4').tobytes()
        print(r,len(F),'->',len(L),'triangles',flush=True)
    open(out+'.bin','wb').write(blob);json.dump(res,open(out+'.json','w'),indent=1)
