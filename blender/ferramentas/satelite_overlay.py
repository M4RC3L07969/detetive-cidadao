# uso: python3 sat.py x z saida.jpg [raio_m=60] [ids_destaque,...]   (coord. do JOGO; lê /tmp/novo/mapa.json; baixa tiles z19 Esri com cache)
import math, json, subprocess, sys, os
LAT0, LON0 = -22.90306, -43.17442
ML=111320.0; MO=ML*math.cos(math.radians(LAT0)); Z=19; N=2**Z*256
x0,z0,out=float(sys.argv[1]),float(sys.argv[2]),sys.argv[3]; R=float(sys.argv[4]) if len(sys.argv)>4 else 60
dest={int(i) for i in sys.argv[5].split(',')} if len(sys.argv)>5 else set()
def g2ll(x,z): return LAT0-z/ML, LON0+x/MO
def pix(x,z):
    lat,lon=g2ll(x,z); return (lon+180)/360*N, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*N
cx,cy=pix(x0,z0); rpx=R/0.275
tx0,tx1=int((cx-rpx)//256),int((cx+rpx)//256); ty0,ty1=int((cy-rpx)//256),int((cy+rpx)//256)
files=[]
for ty in range(ty0,ty1+1):
    for tx in range(tx0,tx1+1):
        f=f'/tmp/tiles/{Z}_{tx}_{ty}.jpg'
        if not os.path.exists(f) or os.path.getsize(f)<500:
            subprocess.run(['curl','-s','-m','25','-o',f,f'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{Z}/{ty}/{tx}'],env={**os.environ,'OPENSSL_CONF':'/tmp/openssl-min.cnf'})
        files.append(f)
subprocess.run(['montage',*files,'-tile',f'{tx1-tx0+1}x','-geometry','256x256+0+0','/tmp/_mos.jpg'],check=True)
OX,OY=tx0*256,ty0*256
m=json.load(open('/tmp/novo/mapa.json'))
cmd=['convert','/tmp/_mos.jpg','-fill','none','-strokewidth','1']
P=lambda x,z:(pix(x,z)[0]-OX,pix(x,z)[1]-OY)
for p in m['predios']:
    pts=[P(x,z) for x,z in p['aneis'][0]]
    if not any(abs(x-(cx-OX))<rpx*1.2 and abs(y-(cy-OY))<rpx*1.2 for x,y in pts): continue
    cmd+=['-stroke','red' if p['id'] in dest else 'cyan','-draw','polygon '+' '.join(f'{x:.0f},{y:.0f}' for x,y in pts)]
for r in m['ruas']:
    if r['tipo'] not in ('trunk','primary','secondary','tertiary','residential','unclassified','service','living_street'): continue
    pts=r['pts']; lw=r.get('lw') or [r['larg']]*len(pts)
    cmd+=['-stroke','#ff66ff','-draw','polyline '+' '.join(f'{P(x,z)[0]:.0f},{P(x,z)[1]:.0f}' for x,z in pts)]
    for side in (-1,1):
        q=[]
        for i,(x,z) in enumerate(pts):
            a=pts[max(0,i-1)]; b=pts[min(len(pts)-1,i+1)]; dx,dz=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dz) or 1
            q.append(P(x+side*(-dz)/L*lw[i]/2, z+side*dx/L*lw[i]/2))
        cmd+=['-stroke','#33ff66','-draw','polyline '+' '.join(f'{x:.0f},{y:.0f}' for x,y in q)]
sx,sy=cx-OX,cy-OY
cmd+=['-crop',f'{int(rpx*2)}x{int(rpx*2)}+{int(sx-rpx)}+{int(sy-rpx)}','+repage','-filter','Lanczos','-resize',f'{int(1000/(rpx*2)*100)}%',out]
subprocess.run(cmd,check=True); print('ok',out)
