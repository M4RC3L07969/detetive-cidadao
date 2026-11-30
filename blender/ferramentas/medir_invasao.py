# mede quantos prédios (mapa.json) entram na faixa das ruas: python3 ferramentas/medir_invasao.py  (lê /tmp/novo/mapa.json; editar o caminho se preciso)
import json, math, sys, collections
m=json.load(open('/tmp/novo/mapa.json'))
VIAS={'trunk','primary','secondary','tertiary','residential','unclassified'}
G={}
segs=[]
for r in m['ruas']:
    if r['tipo'] not in VIAS: continue
    P=r['pts']; lw=r.get('lw') or [r['larg']]*len(P)
    for i in range(len(P)-1):
        hw=(lw[i]+lw[i+1])/4; s=(P[i],P[i+1],hw,r['nome'] or r['tipo'],i,r)
        segs.append(s)
        for cx in range(int((min(P[i][0],P[i+1][0])-hw-2)//20),int((max(P[i][0],P[i+1][0])+hw+2)//20)+1):
            for cy in range(int((min(P[i][1],P[i+1][1])-hw-2)//20),int((max(P[i][1],P[i+1][1])+hw+2)//20)+1): G.setdefault((cx,cy),[]).append(s)
def d(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]; L=dx*dx+dz*dz or 1
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L)); return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
res=[]
for p in m['predios']:
    if p['h']<3: continue
    ring=p['aneis'][0]; pen=0; qual=None; perto=99
    for i in range(len(ring)):
        a,b=ring[i],ring[(i+1)%len(ring)]; n=max(1,int(math.dist(a,b)))
        for k in range(n):
            q=(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n)
            for s in G.get((int(q[0]//20),int(q[1]//20)),()):
                dd=d(q,s[0],s[1]); v=s[2]-dd
                if v>pen: pen,qual=v,s[3]
                perto=min(perto,dd)
    if pen>0.3: res.append((round(pen,1),p['id'],p['nome'] or '-',round(p['h']),qual))
res.sort(reverse=True)
print(len(res),'prédios ainda invadem a pista (>0,3 m)')
for r in res[:20]: print(r)
