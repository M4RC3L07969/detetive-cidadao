# Detalhes de rua e marcos do Centro, nas posições reais do OpenStreetMap (blender/osm/detalhes.json).
# Executado por osm_cenario.py depois dos prédios: usa os ajudantes de lá (quad, caixa, cilindro, esfera,
# faixa, cap, RUAS, PREDIOS, proj...). Coordenadas Blender: X leste, Y norte, Z cima.

_det_path = os.path.join(AQUI, 'osm', 'detalhes.json')
DET = json.load(open(_det_path))['elements'] if os.path.exists(_det_path) else []
print('detalhes:', len(DET), 'elementos do OSM')

M('vlt_leito', 0x5e5b56, 'granito'); M('aco', 0xd0d4da, rough=.25, metal=.9); M('ferro_verde', 0x1f3b2f, rough=.5, metal=.4)
M('orelhao', 0xff7a1a, rough=.4); M('luz', 0xfff3c4, rough=.2, emit=0xffe9a0); M('banca', 0x2a6f4f, rough=.6)
M('madeira', 0x7a4a2a, 'reboco'); M('sinal_vermelho', 0xff3b30, emit=0xff3b30); M('sinal_verde', 0x2ecc71, emit=0x1f9d55)
M('bronze', 0x6b5a3a, rough=.4, metal=.6); M('vidro_claro', 0x9fc4d8, rough=.1, metal=.2); M('laranja', 0xff6a00, rough=.5); M('dourado', 0xc9a227, rough=.35, metal=.7); M('brasao_azul', 0x1d5fa8, rough=.5)
M('meiofio', 0xc9c3b6, 'granito'); M('marquise', 0xd9d4ca, 'granito'); M('preto', 0x15181c, rough=.5); M('porta', 0x4a2a14, 'reboco')

VIAS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified'}

# ---------------------------------------------------------------- ajudantes
SEGS = []   # (a, b, larg, tipo, nome) em coordenadas Blender
for r in RUAS:
    pts = [(x, -z) for x, z in r['pts']]
    for i in range(len(pts) - 1):
        if math.dist(pts[i], pts[i + 1]) > .1: SEGS.append((pts[i], pts[i + 1], (r['lw'][i] + r['lw'][i + 1]) / 2 if r.get('lw') else r['larg'], r['tipo'], r['nome']))   # largura real do trecho (adaptada aos prédios)

PISOS = []   # superfícies onde dá pra subir: [{'h': altura, 'anel': [[x, z], ...]}] em coordenadas do jogo
def piso_caixa(cx, cy, sx, sy, rz, h):
    """registra o topo de uma caixa (centro, tamanho, rotação) como piso de altura h."""
    c, s_ = math.cos(rz), math.sin(rz)
    cantos = [(cx + c * u - s_ * v, cy + s_ * u + c * v) for u, v in ((-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2))]
    PISOS.append({'h': round(h, 3), 'anel': [[round(x, 2), round(-y, 2)] for x, y in cantos]})

def fora_do_trilho(p, folga=2.8):
    """False se o ponto cai no leito do VLT (3,4 m de largura) ou colado nele."""
    for v in VLT:
        P = [(x, -z) for x, z in v]
        for i in range(len(P) - 1):
            if no_seg(p, P[i], P[i + 1])[0] < folga: return False
    return True

def no_seg(p, a, b):
    """(distância, ponto mais perto, t) de p ao segmento ab."""
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2)) if L2 else 0
    q = (ax + t * dx, ay + t * dy)
    return math.dist(p, q), q, t

def rua_perto(p, so_carro=True, maxd=30):
    melhor = None
    for s in SEGS:
        if so_carro and s[3] not in VIAS: continue
        d, q, _ = no_seg(p, s[0], s[1])
        if d < maxd and (melhor is None or d < melhor[0]): melhor = (d, q, s)
    return melhor

def angulo(a, b): return math.atan2(b[1] - a[1], b[0] - a[0])

ANEIS_PREDIOS = [[(x, -z) for x, z in pr['aneis'][0]] for pr in PREDIOS]
def em_predio(p, folga=0.0):
    for r in ANEIS_PREDIOS:
        if ponto_em(p, r): return True
        if folga and any(no_seg(p, r[i], r[(i + 1) % len(r)])[0] < folga for i in range(len(r))): return True
    return False

def na_rua(p, folga=0.3):
    return any(s[3] in VIAS and no_seg(p, s[0], s[1])[0] < s[2] / 2 + folga for s in SEGS)

def tri(mat, a, b, c):
    quad(mat, [a, b, c], [(0, 0), (1, 0), (.5, 1)]); quad(mat, [a, c, b], [(0, 0), (1, 0), (.5, 1)])

# ---------------------------------------------------------------- VLT: leito escuro, trilhos de aço, plataformas
print('VLT...')
for pts in VLT:
    P = [(x, -z) for x, z in pts]
    faixa('vlt_leito', P, 3.4, .075, 2)
    for o in (-.72, .72):
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]; L = math.dist(a, b)
            if L < .05: continue
            ang = angulo(a, b); nx, ny = -math.sin(ang) * o, math.cos(ang) * o
            caixa('aco', (a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + ny, .075, L + .05, .1, .07, ang)

for e in DET:
    t = e.get('tags', {})
    if e['type'] == 'way' and (t.get('railway') == 'platform' or t.get('public_transport') == 'platform') and e.get('geometry'):
        P = limpa([proj(p) for p in e['geometry']])
        if len(P) < 2 or min(fora_do_mapa(p) for p in P) > 40: continue
        fechado = len(P) >= 4 and math.dist(P[0], [proj(p) for p in e['geometry']][-1]) < .5
        if fechado:
            paredes('meiofio', P, 0, .3, 2, .3); cap('granito', [P], .3, 2)
            eixo = max(((P[i], P[(i + 1) % len(P)]) for i in range(len(P))), key=lambda s: math.dist(*s))
        else:
            for i in range(len(P) - 1):
                a, b = P[i], P[i + 1]
                caixa('granito', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, math.dist(a, b) + .2, 3, .3, angulo(a, b))
            eixo = (P[0], P[-1])
        # cobertura da parada: postes e telhado de vidro ao longo do eixo
        a, b = eixo; L = math.dist(a, b); ang = angulo(a, b)
        c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); comp = min(L * .7, 24)
        for k in np.linspace(-comp / 2, comp / 2, max(2, int(comp / 6) + 1)):
            px, py = c[0] + math.cos(ang) * k, c[1] + math.sin(ang) * k
            if not fora_do_trilho((px, py), 2.0): continue        # poste da cobertura não fica no leito do VLT
            cilindro('ferro_verde', px, py, .3, .08, .08, 2.8)
        caixa('vidro_claro', c[0], c[1], 3.1, comp + .6, 2.6, .08, ang)
        caixa('ferro_verde', c[0], c[1], 3.05, comp + .8, .15, .1, ang)

for e in DET:   # totem das paradas do VLT
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('railway') == 'tram_stop':
        x, y = proj(e)
        # o OSM marca a parada em cima do trilho: o totem vai pra beira do leito, do lado sem prédio
        for d in (2.6, -2.6, 3.4, -3.4):
            r_ = None
            for v in VLT:
                P = [(a, -b) for a, b in v]
                for i in range(len(P) - 1):
                    dd, q, _ = no_seg((x, y), P[i], P[i + 1])
                    if r_ is None or dd < r_[0]: r_ = (dd, q, angulo(P[i], P[i + 1]))
            if not r_: break
            _, q, an = r_; cand = (q[0] - math.sin(an) * d, q[1] + math.cos(an) * d)
            if fora_do_trilho(cand, 2.2) and not em_predio(cand, .5): x, y = cand; break
        else:
            continue
        cilindro('ferro_verde', x, y, 0, .07, .07, 3.2); caixa('laranja', x, y, 2.6, .5, .5, .8)

# ---------------------------------------------------------------- meio-fio de granito nas vias de carro
print('meio-fio...')
_mf = [0]
for (a, b, larg, tipo, nome) in SEGS:
    if tipo not in VIAS: continue
    ang = angulo(a, b); L = math.dist(a, b)
    for lado in (-1, 1):
        nx, ny = -math.sin(ang) * (larg / 2 + .12) * lado, math.cos(ang) * (larg / 2 + .12) * lado
        # corta o meio-fio onde ele atravessaria outra rua (cruzamentos); trechos seguidos viram uma peça só
        n = max(1, int(L / 3)); corrida = None
        def fecha_corrida(i0, i1):
            t0, t1 = i0 / n, i1 / n
            m = (a[0] + (b[0] - a[0]) * (t0 + t1) / 2 + nx, a[1] + (b[1] - a[1]) * (t0 + t1) / 2 + ny)
            _mf[0] += 1
            caixa('meiofio', m[0], m[1], 0, L * (t1 - t0) + .02, .25, .16 + .002 * (_mf[0] % 4), ang)   # topos a alturas levemente diferentes: peças vizinhas (curvas) não ficam coplanares
        for k in range(n + 1):
            livre = False
            if k < n:
                m = (a[0] + (b[0] - a[0]) * (k + .5) / n + nx, a[1] + (b[1] - a[1]) * (k + .5) / n + ny)
                livre = not any(s[3] in VIAS and no_seg(m, s[0], s[1])[0] < s[2] / 2 - .05 for s in SEGS)
            if livre and corrida is None: corrida = k
            if not livre and corrida is not None: fecha_corrida(corrida, k); corrida = None

# ---------------------------------------------------------------- faixas de pedestre (nas posições reais)
print('faixas de pedestre...')
for e in DET:
    t = e.get('tags', {})
    if e['type'] != 'node' or t.get('highway') != 'crossing': continue
    p = proj(e)
    r = rua_perto(p, maxd=8)
    if not r: continue
    _, q, (a, b, larg, *_ ) = r
    ang = angulo(a, b)
    # zebra: listras compridas no sentido da rua, lado a lado de uma calçada à outra
    n = max(3, int((larg - .6) / 1.0))
    for k in range(n):
        o = (k - (n - 1) / 2) * 1.0
        cx, cy = q[0] - math.sin(ang) * o, q[1] + math.cos(ang) * o
        caixa('faixa', cx, cy, .06, 3.0, .5, .04, ang)

# ---------------------------------------------------------------- semáforos
for e in DET:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('highway') == 'traffic_signals':
        p = proj(e); r = rua_perto(p, maxd=15)
        if r:
            _, q, (a, b, larg, *_ ) = r; ang = angulo(a, b)
            p = (q[0] - math.sin(ang) * (larg / 2 + .6), q[1] + math.cos(ang) * (larg / 2 + .6))
        if fora_do_trilho(p) is False: continue
        cilindro('preto', p[0], p[1], 0, .08, .08, 3.4)
        caixa('preto', p[0], p[1], 3.0, .35, .35, 1.0)
        esfera('sinal_vermelho', p[0], p[1] + .19, 3.75, .11, 1, 1, 0)
        esfera('sinal_verde', p[0], p[1] + .19, 3.25, .11, 1, 1, 0)

# ---------------------------------------------------------------- postes coloniais (o OSM quase não tem: a cada ~24 m nas ruas principais)
print('postes...')
def poste(x, y):
    cilindro('ferro_verde', x, y, 0, .18, .2, .5, 10); cilindro('ferro_verde', x, y, .5, .07, .1, 3.6, 8)
    caixa('ferro_verde', x, y, 3.9, .7, .06, .06)
    for s in (-1, 1):
        caixa('luz', x + s * .38, y, 3.45, .26, .26, .4); cilindro('ferro_verde', x + s * .38, y, 3.85, .22, .02, .22, 4)
POSTES = []
for r in RUAS:
    if r['tipo'] not in ('primary', 'trunk', 'secondary', 'tertiary', 'pedestrian'): continue
    pts = [(x, -z) for x, z in r['pts']]; dist = 0.0; lado = 1
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; L = math.dist(a, b); ang = angulo(a, b); s = (24 - dist % 24) % 24
        while s < L:
            off = r['larg'] / 2 + (1.0 if r['tipo'] != 'pedestrian' else -1.2)
            p = (a[0] + math.cos(ang) * s - math.sin(ang) * off * lado, a[1] + math.sin(ang) * s + math.cos(ang) * off * lado)
            if fora_do_mapa(p) < 0 and not em_predio(p, .8) and not na_rua(p) and lugar_de_arvore(p) and all(math.dist(p, q) > 12 for q in POSTES):
                poste(*p); POSTES.append(p)
            lado = -lado; s += 24
        dist += L

# ---------------------------------------------------------------- mobiliário urbano do OSM
print('mobiliário...')
def virado_pra_rua(p):
    r = rua_perto(p, so_carro=False, maxd=25)
    return angulo(r[2][0], r[2][1]) if r else random.uniform(0, math.pi)

def banco(x, y, ang):
    c, s = math.cos(ang), math.sin(ang)
    for k in range(4):
        o = -.25 + k * .14; caixa('madeira', x - s * o, y + c * o, .5, 1.9, .11, .05, ang)
    caixa('madeira', x + s * .36, y - c * .36, .7, 1.9, .05, .45, ang)
    for d in (-.8, .8): caixa('ferro_verde', x + c * d, y + s * d, 0, .07, .7, .52, ang)

for e in DET:
    t = e.get('tags', {})
    if e['type'] != 'node': continue
    x, y = proj(e)
    if fora_do_mapa((x, y)) > 20 or em_predio((x, y)): continue
    if not fora_do_trilho((x, y)): continue          # nada em pé em cima do VLT
    a = t.get('amenity'); ang = virado_pra_rua((x, y))
    if a == 'bench': banco(x, y, ang)
    elif a == 'waste_basket': cilindro('laranja', x, y, 0, .22, .25, .8, 10)
    elif a == 'telephone':      # orelhão
        cilindro('preto', x, y, 0, .05, .05, 2.3, 6)
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.55)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -.15], context='VERTS')
        bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, 1.9)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((1, 1, 1.25, 1)), verts=bm.verts)
        uv = bm.loops.layers.uv.verify()
        for f in bm.faces:
            for l in f.loops: l[uv].uv = (l.vert.co.x, l.vert.co.z)
        put('orelhao', bm)
        caixa('preto', x, y, 1.45, .25, .18, .45, ang)
    elif a == 'bicycle_rental':
        caixa('laranja', x, y, 0, 6, .3, .9, ang)
        for k in range(-2, 3):
            bx, by = x + math.cos(ang) * k * 1.1, y + math.sin(ang) * k * 1.1
            caixa('laranja', bx - math.sin(ang) * .9, by + math.cos(ang) * .9, .35, .08, 1.6, .5, ang)
            for w in (-.6, .6): cilindro('preto', bx - math.sin(ang) * (.9 + w), by + math.cos(ang) * (.9 + w), 0, .33, .33, .05, 12)
    elif a == 'clock':
        cilindro('ferro_verde', x, y, 0, .1, .1, 3.6); caixa('ferro_verde', x, y, 3.6, .9, .9, .9)
        for d in range(4):
            r = d * math.pi / 2; cilindro('vidro_claro', x + math.cos(r) * .46, y + math.sin(r) * .46, 3.75, .3, .3, .02, 16)
    elif t.get('barrier') == 'bollard': cilindro('granito', x, y, 0, .15, .2, .8, 8)
    elif t.get('shop') == 'kiosk':     # banca de jornal
        caixa('banca', x, y, 0, 3.2, 2, 2.4, ang); caixa('banca', x, y, 2.4, 3.8, 2.6, .15, ang)
        caixa('vidro_claro', x - math.sin(ang) * 1.02, y + math.cos(ang) * 1.02, .8, 2.6, .04, 1.2, ang)
    elif t.get('public_transport') == 'platform' and t.get('highway') == 'bus_stop' or (t.get('public_transport') == 'platform' and 'railway' not in t):
        # abrigo de ônibus
        for k in (-1.4, 1.4): cilindro('ferro_verde', x + math.cos(ang) * k, y + math.sin(ang) * k, 0, .06, .06, 2.6)
        caixa('vidro_claro', x, y, 2.6, 3.6, 1.6, .08, ang)
        caixa('vidro_claro', x + math.sin(ang) * .7, y - math.cos(ang) * .7, .3, 3.2, .04, 2.2, ang)
        banco(x, y, ang)
    elif t.get('historic') in ('memorial', 'monument') or t.get('tourism') == 'artwork':
        caixa('granito', x, y, 0, 1.6, 1.6, 1.8); caixa('granito', x, y, 1.8, 1.9, 1.9, .2)
        cilindro('bronze', x, y, 2.0, .32, .28, 1.3, 10); esfera('bronze', x, y, 3.55, .26, 1, 2, 0)

# grades (barrier=fence)
for e in DET:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('barrier') in ('fence', 'wall') and e.get('geometry'):
        P = [proj(p) for p in e['geometry']]
        if min(fora_do_mapa(p) for p in P) > 0: continue
        mat = 'ferro_verde' if t['barrier'] == 'fence' else 'granito'
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]; L = math.dist(a, b); ang = angulo(a, b)
            if not fora_do_trilho(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 2.0): continue   # grade não corta o trilho
            if mat == 'granito': caixa(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, L, .4, 1.8, ang); continue
            if t.get('fence_type') == 'glass':   # proteção de vidro (ex.: plataforma do VLT)
                hh = num(t.get('height')) or 1.2
                caixa('vidro_claro', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, L, .04, hh, ang)
                caixa('ferro_verde', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hh, L, .06, .05, ang); continue
            caixa(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.1, L, .05, .05, ang)
            caixa(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .1, L, .05, .05, ang)
            for k in np.arange(0, L, .6):
                caixa(mat, a[0] + math.cos(ang) * k, a[1] + math.sin(ang) * k, 0, .03, .03, 1.2)

# ---------------------------------------------------------------- igrejas do Carmo: torre, frontão e portada
print('igrejas...')
def borda_pra_rua(anel, nome_rua):
    """aresta do contorno mais voltada pra rua: (a, b, normal pra fora)."""
    rua = [(x, -z) for r in RUAS if r['nome'] == nome_rua for x, z in r['pts']]
    r = ccw(anel); melhor = None
    for i in range(len(r)):
        a, b = r[i], r[(i + 1) % len(r)]
        if math.dist(a, b) < 4: continue
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        d = min(math.dist(m, q) for q in rua) if rua else 0
        if melhor is None or d < melhor[0]: melhor = (d, a, b)
    _, a, b = melhor; ang = angulo(a, b)
    return a, b, (math.sin(ang), -math.cos(ang))      # anel anti-horário: normal pra fora = direita

def _relogio(x, y, z, r, raio):
    cx, cy = x + math.cos(r) * .06, y + math.sin(r) * .06
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=24, radius=raio)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((cx, cy, z)) @ Matrix.Rotation(r, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        if f.normal.dot(Vector((math.cos(r), math.sin(r), 0))) < 0: f.normal_flip()
        for l in f.loops: l[uv].uv = (0, 0)
    put('marquise', bm)
    caixa('preto', cx + math.cos(r) * .03, cy + math.sin(r) * .03, z - raio * .1, .05, .05, raio * .8, r)

def _vaos(x, y, z, lado, alt, ang, sinos):
    """vãos em arco nas quatro faces (com sino pendurado, se pedir)."""
    for d in range(4):
        r = ang + d * math.pi / 2; fx, fy = x + math.cos(r) * lado / 2, y + math.sin(r) * lado / 2
        caixa('preto', fx, fy, z, lado * .42, .12, alt, r + math.pi / 2)
        cilindro('preto', fx, fy, z + alt - .01, lado * .21, lado * .21, .12, 12)
        if sinos:
            bx, by = x + math.cos(r) * (lado / 2 - .5), y + math.sin(r) * (lado / 2 - .5); zs = z + alt * .35
            cilindro('bronze', bx, by, zs, lado * .15, lado * .07, lado * .2, 14)
            esfera('bronze', bx, by, zs + lado * .2, lado * .05, 1, 1, 0)

def torre(x, y, z0, lado, alt, ang, cupula=True, mat='pedra_igreja'):
    """torre escalonada de pedra: corpo, andar dos sinos, andar do relógio, lanterna, agulha e estátua."""
    c_, s_ = math.cos(ang), math.sin(ang)
    caixa(mat, x, y, z0, lado, lado, alt, ang)                                  # corpo (até o telhado da igreja)
    for su in (-1, 1):
        for sv in (-1, 1):
            caixa('granito', x + (c_ * su - s_ * sv) * lado / 2, y + (s_ * su + c_ * sv) * lado / 2, z0, .5, .5, alt, ang)
    z = z0 + alt
    if not cupula:   # torrinha baixa (Ordem Terceira): cornija e pináculo
        caixa('granito', x, y, z, lado + .4, lado + .4, .4, ang)
        cilindro(mat, x, y, z + .4, lado * .35, .05, lado * 1.1, 8); esfera('granito', x, y, z + .4 + lado * 1.1, .2, 1, 1, 0)
        return
    caixa('granito', x, y, z, lado + .5, lado + .5, .45, ang); z += .45
    l1 = lado * .88; caixa(mat, x, y, z, l1, l1, 6.0, ang); _vaos(x, y, z + 1.2, l1, 3.6, ang, True); z += 6.0      # sinos
    caixa('granito', x, y, z, l1 + .4, l1 + .4, .4, ang); z += .4
    l2 = lado * .72; caixa(mat, x, y, z, l2, l2, 4.2, ang)                                                             # relógio
    for d in range(4): _relogio(x + math.cos(ang + d * math.pi / 2) * l2 / 2, y + math.sin(ang + d * math.pi / 2) * l2 / 2, z + 2.1, ang + d * math.pi / 2, l2 * .3)
    z += 4.2
    caixa('granito', x, y, z, l2 + .35, l2 + .35, .35, ang); z += .35
    cilindro(mat, x, y, z, l2 * .42, l2 * .38, 3.2, 8); _vaos(x, y, z + .5, l2 * .8, 2.0, ang + math.pi / 8, False); z += 3.2   # lanterna
    cilindro('granito', x, y, z, l2 * .48, l2 * .48, .3, 8); z += .3
    cilindro(mat, x, y, z, l2 * .4, .12, 3.4, 8); z += 3.4                                                             # agulha
    esfera('bronze', x, y, z + .2, .22, 1, 1, 0); cilindro('bronze', x, y, z + .35, .14, .1, 1.1, 8)                 # estátua no topo

def frontao(a, b, n, z, alt):
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ang = angulo(a, b); w = min(math.dist(a, b) * .55, 12)
    c, s = math.cos(ang), math.sin(ang); o = (n[0] * .25, n[1] * .25)
    tri('pedra_igreja', (m[0] - c * w / 2 + o[0], m[1] - s * w / 2 + o[1], z), (m[0] + c * w / 2 + o[0], m[1] + s * w / 2 + o[1], z), (m[0] + o[0], m[1] + o[1], z + alt))
    caixa('granito', m[0] + o[0], m[1] + o[1], z - .3, w + .6, .5, .3, ang)

def portada(m, ang, n, w=2.6, h=4.2):
    """portada de pedra com porta de madeira, encostada na fachada."""
    o = (m[0] + n[0] * .2, m[1] + n[1] * .2); c, s = math.cos(ang), math.sin(ang)
    for k in (-1, 1): caixa('granito', o[0] + c * k * (w / 2 + .25), o[1] + s * k * (w / 2 + .25), 0, .5, .45, h, ang)
    caixa('granito', o[0], o[1], h, w + 1.0, .45, .6, ang)
    caixa('porta', o[0] - n[0] * .1, o[1] - n[1] * .1, 0, w, .15, h - .1, ang)

IGREJAS = {198746798: 1, 6234845: 2}   # id OSM -> número de torres
for pr in PREDIOS:
    nt = IGREJAS.get(pr['id'])
    if not nt: continue
    anel = [(x, -z) for x, z in pr['aneis'][0]]
    a, b, n = borda_pra_rua(anel, 'Rua Primeiro de Março')
    ang = angulo(a, b); L = math.dist(a, b); h = pr['h']; lado = min(6, L * .22)
    c, s = math.cos(ang), math.sin(ang)
    conv_c = next((centro([(x, -z) for x, z in q['aneis'][0]]) for q in PREDIOS if q['nome'] == 'Antigo Convento de Nossa Senhora do Carmo'), None)
    if nt == 1:   # Igreja do Carmo: uma torre alta, na ponta colada no Convento
        pontas = [(a, 1)] if conv_c is None or math.dist(a, conv_c) <= math.dist(b, conv_c) else [(b, -1)]
    else:         # Ordem Terceira: duas torrinhas
        pontas = [(a, 1), (b, -1)]
    for (p, sent) in pontas:
        x = p[0] + c * sent * (lado / 2 + .3) - n[0] * (lado / 2 + .3)
        y = p[1] + s * sent * (lado / 2 + .3) - n[1] * (lado / 2 + .3)
        torre(x, y, 0, lado, h if nt == 1 else h + 1.5, ang, cupula=(nt == 1))
    frontao(a, b, n, h, 5)
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    portada(m, ang, n, 3.0, 5.0)
    # fachada barroca: pilastras nas pontas, cornija e três janelas altas acima da portada
    for q in (a, b):
        caixa('granito', q[0] + n[0] * .2 - c * (.6 if q is b else -.6), q[1] + n[1] * .2 - s * (.6 if q is b else -.6), 0, 1.2, .5, h, ang)
    caixa('granito', m[0] + n[0] * .25, m[1] + n[1] * .25, h * .62, L, .5, .45, ang)
    for k in (-1, 0, 1):
        wx, wy = m[0] + c * k * L * .22 + n[0] * .15, m[1] + s * k * L * .22 + n[1] * .15
        caixa('granito', wx, wy, h * .68, 1.8, .3, 4.2, ang)
        caixa('preto', wx + n[0] * .1, wy + n[1] * .1, h * .68 + .3, 1.2, .3, 3.6, ang)

# portada do Convento, no mesmo ponto onde fica a porta do jogo
conv = next((pr for pr in PREDIOS if pr['nome'] == 'Antigo Convento de Nossa Senhora do Carmo'), None)
if conv:
    anel = [(x, -z) for x, z in conv['aneis'][0]]
    rua = [(x, -z) for r in RUAS if r['nome'] == 'Rua Primeiro de Março' for x, z in r['pts']]
    melhor = None
    for i in range(len(anel)):
        A, B = Vector((*anel[i], 0)), Vector((*anel[(i + 1) % len(anel)], 0))
        for k in np.linspace(.15, .85, 8):
            p = A.lerp(B, float(k)); d = min(math.dist(p.xy, q) for q in rua)
            if melhor is None or d < melhor[0]:
                nn = Vector((B.y - A.y, -(B.x - A.x), 0)).normalized()
                if area(anel) < 0: nn = -nn
                melhor = (d, p, nn, angulo(anel[i], anel[(i + 1) % len(anel)]))
    _, p, nn, ang = melhor
    portada((p.x, p.y), ang, (nn.x, nn.y), 2.6, 3.6)   # verga termina em 4,2 m: a placa do jogo fica logo acima

# marquise na entrada da PGE
pge = next((pr for pr in PREDIOS if pr['id'] == 372124213), None)
if pge:
    anel = [(x, -z) for x, z in pge['aneis'][0]]
    a, b, n = borda_pra_rua(anel, 'Rua do Carmo'); ang = angulo(a, b)
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    if PGE_ESQUINA:   # entrada na esquina curva: marquise acompanhando o arco + portada com placa
        (cx, cy), R, (nx, ny), arco = PGE_ESQUINA
        for j in range(len(arco) - 1):
            a2, b2 = arco[j], arco[j + 1]; mm = ((a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2); k = (R + 1.4) / R
            caixa('marquise', cx + (mm[0] - cx) * k, cy + (mm[1] - cy) * k, 4.6, math.dist(a2, b2) * k + .1, 2.9, .35, math.atan2(b2[1] - a2[1], b2[0] - a2[0]))
        pe = (cx + nx * R, cy + ny * R); ap = math.atan2(ny, nx) + math.pi / 2
        tx, ty = math.cos(ap), math.sin(ap)   # ao longo da fachada (tangente do arco)
        # escadinha de 3 degraus de granito na frente da porta, até o patamar de 45 cm
        PAT = .45
        caixa('granito', pe[0] + nx * .9, pe[1] + ny * .9, 0, 4.2, 1.6, PAT, ap); piso_caixa(pe[0] + nx * .9, pe[1] + ny * .9, 4.2, 1.6, ap, PAT)
        for k, hh in enumerate((.3, .15)):
            d = 1.7 + .35 * k + .175
            caixa('granito', pe[0] + nx * d, pe[1] + ny * d, 0, 4.2, .35, hh, ap); piso_caixa(pe[0] + nx * d, pe[1] + ny * d, 4.2, .35, ap, hh)
        # rampa de acessibilidade ao lado: acompanha o arco da esquina (colada na fachada) e segue reta pela parede ao fim dele
        RL, RW = 5.4, 1.3
        Rm, th0 = R + .7, math.atan2(ny, nx)
        ths = [math.atan2(p[1] - cy, p[0] - cx) for p in (arco[0], arco[-1])]
        meio = (ths[1] - ths[0] + math.pi) % math.tau - math.pi               # abertura do arco (com sinal)
        H = abs(meio) / 2
        thp = math.atan2(2.1, R + .9)                                         # onde acaba o patamar (largura 4,2 m)
        Sa = max(0.0, (H - thp) * Rm)                                         # comprimento da rampa que ainda cabe no arco
        def rp(s, v, z):                                                      # s: ao longo da rampa (0 = patamar), v: pra fora da fachada
            if s <= Sa:
                t = th0 + thp + s / Rm
                return (cx + (Rm + v) * math.cos(t), cy + (Rm + v) * math.sin(t), z)
            te = th0 + thp + Sa / Rm; ex, ey = cx + (Rm + v) * math.cos(te), cy + (Rm + v) * math.sin(te)
            return (ex - math.sin(te) * (s - Sa), ey + math.cos(te) * (s - Sa), z)
        def ang_em(s): return th0 + thp + min(s, Sa) / Rm + math.pi / 2     # direção da rampa naquele ponto
        alt = lambda s: PAT * (1 - s / RL)                                   # alto no patamar, zero na rua
        NS = 12
        for k in range(NS):                                                  # faixas do piso e laterais
            s0, s1 = RL * k / NS, RL * (k + 1) / NS
            quad('granito', [rp(s0, -RW / 2, alt(s0)), rp(s1, -RW / 2, alt(s1)), rp(s1, RW / 2, alt(s1)), rp(s0, RW / 2, alt(s0))][::-1], [(0, 0), (1, 0), (1, .5), (0, .5)])
            for v, inv in ((-RW / 2, 1), (RW / 2, -1)):
                quad('granito', [rp(s0, v, 0), rp(s1, v, 0), rp(s1, v, alt(s1)), rp(s0, v, alt(s0))][::inv], [(0, 0), (1, 0), (1, .2), (0, .2)])
            sm = (s0 + s1) / 2; mx, my, _ = rp(sm, 0, 0)
            piso_caixa(mx, my, RL / NS * 1.15, RW, ang_em(sm), alt(sm))      # piso no jogo: degraus de 4 cm (sobe andando)
        for v in (-RW / 2 - .05, RW / 2 + .05):   # corrimão: postes e barra acompanhando a inclinação em trechos
            for k in range(6):
                s = RL * k / 5; x, y, z = rp(s, v, alt(s))
                cilindro('aco', x, y, z, .03, .03, .9, 8)
                if k < 5:
                    s2 = RL * (k + 1) / 5; sm = (s + s2) / 2; mx, my, _ = rp(sm, v, 0)
                    caixa('aco', mx, my, (alt(s) + alt(s2)) / 2 + .88, RL / 5, .05, .05, ang_em(sm))
        portada(pe, ap, (nx * .3, ny * .3), 2.4, 3.6)
        caixa('bronze', pe[0] + nx * .35, pe[1] + ny * .35, 3.75, 3.2, .06, .7, ap)   # placa com o nome sobre a porta
    # a porta do meio da fachada da Rua do Carmo continua (as duas entradas existem)
    caixa('marquise', m[0] + n[0] * 1.6, m[1] + n[1] * 1.6, 4.6, 6, 3.2, .35, ang)
    portada((m[0] - n[0] * 2.2, m[1] - n[1] * 2.2), ang, n, 2.4, 3.6)   # encostada na parede recuada do térreo (galeria de 2,2 m)
    # letreiro em letras de bronze no ático, como na foto
    L = math.dist(a, b); H = pge['h']
    cu = bpy.data.curves.new('letreiro', 'FONT'); cu.body = 'PROCURADORIA GERAL DO ESTADO DO RIO DE JANEIRO'
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = 1.0; cu.extrude = .06
    ob = bpy.data.objects.new('letreiro', cu); bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    larg = ob.dimensions.x or 1; k = min(1.25, L * .8 / larg)
    ob.scale = (k, k, k); ob.rotation_euler = (math.pi / 2, 0, ang)
    ob.location = (m[0] + n[0] * .12, m[1] + n[1] * .12, H - 1.5)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    me.transform(ob.matrix_world); bm_l = bmesh.new(); bm_l.from_mesh(me); put('bronze', bm_l)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)

# ---------------------------------------------------------------- Praça XV: jardins arborizados e palmeiras imperiais
print('praça XV...')
def palmeira(x, y, alt=11):
    for i in range(6):
        z = i * alt / 6; r = .32 - .1 * i / 6
        cilindro('granito', x, y, z, r, r * .95, alt / 6 * .97, 10)
    for k in range(10):
        a = k / 10 * math.tau + random.uniform(-.2, .2); L = random.uniform(3, 3.8)
        for j in range(4):                       # folha arqueada em 4 segmentos
            t0, t1 = j / 4, (j + 1) / 4
            p0 = (x + math.cos(a) * L * t0, y + math.sin(a) * L * t0, alt + .6 + 1.2 * math.sin(t0 * 1.7) - 2.4 * t0 * t0)
            p1 = (x + math.cos(a) * L * t1, y + math.sin(a) * L * t1, alt + .6 + 1.2 * math.sin(t1 * 1.7) - 2.4 * t1 * t1)
            w0, w1 = .55 * math.sin(max(t0, .08) * math.pi) + .05, .55 * math.sin(t1 * math.pi) + .05
            nx, ny = -math.sin(a), math.cos(a)
            P = [(p0[0] - nx * w0, p0[1] - ny * w0, p0[2]), (p1[0] - nx * w1, p1[1] - ny * w1, p1[2]),
                 (p1[0] + nx * w1, p1[1] + ny * w1, p1[2]), (p0[0] + nx * w0, p0[1] + ny * w0, p0[2])]
            quad('folha2', P, [(0, 0), (1, 0), (1, 1), (0, 1)]); quad('folha2', P[::-1], [(0, 1), (1, 1), (1, 0), (0, 0)])
    esfera('folha', x, y, alt + .4, .5, 1, 1, .1)

def arvore_grande(x, y, s):
    cilindro('tronco', x, y, 0, .28 * s, .2 * s, 3.4 * s)
    for dx, dy, dz, r in ((0, 0, 4.2, 2.4), (1.2, .5, 3.7, 1.7), (-1.1, -.6, 3.8, 1.8), (.3, -.4, 5.3, 1.6), (-.4, 1.0, 4.4, 1.5)):
        esfera(random.choice(['folha', 'folha2']), x + dx * s, y + dy * s, dz * s, r * s, .85, 1, .2)

JARDINS = []
for e in DADOS:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('place') == 'square' and len(e.get('geometry', [])) >= 4:
        r = limpa([proj(p) for p in e['geometry']])
        if dentro_raio(r): JARDINS.append(r)
plantadas = [tuple(a) for a in ARV]
for r in JARDINS:
    xs = [p[0] for p in r]; ys = [p[1] for p in r]
    for gx in np.arange(min(xs) + 4, max(xs) - 3, 9.0):
        for gy in np.arange(min(ys) + 4, max(ys) - 3, 9.0):
            p = (gx + random.uniform(-2, 2), gy + random.uniform(-2, 2))
            if not ponto_em(p, r) or em_predio(p, 2) or na_rua(p, 1.5) or not lugar_de_arvore(p): continue
            if any(no_seg(p, r[i], r[(i + 1) % len(r)])[0] < 3 for i in range(len(r))): continue
            if any(math.dist(p, (q[0], -q[1])) < 6 for q in plantadas): continue
            if random.random() < .3: palmeira(*p, random.uniform(10, 13))
            else: arvore_grande(*p, random.uniform(.9, 1.2))
            plantadas.append((p[0], -p[1])); ARV.append([round(p[0], 2), round(-p[1], 2)])

# jardim da Praça XV (entre o Arco do Teles e o Paço): o OSM não tem esse polígono, então segue a geografia
def _centro_de(nome):
    pr = next((q for q in PREDIOS if q['nome'] == nome), None)
    return centro([(x, -z) for x, z in pr['aneis'][0]]) if pr else None
_arco, _paco, _chaf = _centro_de('Arco do Teles'), _centro_de('Paço Imperial'), MARCOS.get('Chafariz da Pirâmide')
VLT_B = [[(x, -z) for x, z in v] for v in VLT]
def perto_vlt(p, d):
    return any(no_seg(p, v[i], v[i + 1])[0] < d for v in VLT_B for i in range(len(v) - 1))
# estátua equestre do General Osório (antes do Chafariz, no meio da Praça XV)
def _osso(mat, a, b, r1, r2):
    """cilindro de a até b (pontos 3D)."""
    A, Bv = Vector(a), Vector(b); d = Bv - A; L = d.length
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r1, radius2=r2, depth=L)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((A + Bv) / 2) @ rot, verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x, l.vert.co.z)
    put(mat, bm)

def estatua_equestre(x, y, ang):
    c, s_ = math.cos(ang), math.sin(ang)
    P = lambda u, v, z: (x + c * u - s_ * v, y + s_ * u + c * v, z)     # u = pra frente do cavalo, v = lado
    for k, (w, d) in enumerate(((14, 10), (12.6, 8.8), (11.2, 7.6))):  # plataforma com 3 degraus
        caixa('granito', x, y, k * .28, w, d, .28, ang)
        piso_caixa(x, y, w, d, ang, (k + 1) * .28)
    for su in (-1, 1):
        for sv in (-1, 1):
            px, py, _ = P(su * 6.4, sv * 4.4, 0); caixa('granito', px, py, .84, .7, .7, 1.1, ang); esfera('bronze', px, py, 2.05, .25, 1, 1, 0)
            cc = [P(su * 6.4 + a2, sv * 4.4 + b2, 0) for a2, b2 in ((-.35, -.35), (.35, -.35), (.35, .35), (-.35, .35))]
            PREDIOS.append({'id': -2, 'nome': 'frade', 'h': 2.2, 'aneis': [[[round(a3, 2), round(-b3, 2)] for a3, b3, _ in cc]]})
    caixa('granito', x, y, .84, 4.2, 3.2, .6, ang)                     # base do pedestal
    caixa('granito', x, y, 1.44, 3.4, 2.4, 3.2, ang)                   # pedestal
    caixa('granito', x, y, 4.64, 3.9, 2.9, .45, ang)                   # cornija
    px, py, _ = P(1.71, 0, 0); caixa('bronze', px, py, 2.0, .06, 1.8, 1.4, ang)   # relevo de bronze na frente
    Z = 5.1                                                             # topo do pedestal
    # cavalo: corpo alongado, pescoço, cabeça, patas e cauda
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(P(0, 0, Z + 1.75)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((1.35, .55, .62, 1)), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x, l.vert.co.z)
    put('bronze', bm)
    _osso('bronze', P(1.0, 0, Z + 2.0), P(1.55, 0, Z + 2.95), .38, .26)            # pescoço
    _osso('bronze', P(1.5, 0, Z + 3.0), P(2.15, 0, Z + 2.55), .26, .16)            # cabeça
    _osso('bronze', P(1.25, 0, Z + 2.9), P(.85, 0, Z + 2.2), .08, .05)             # crina
    for su, sv, levantada in ((.85, .28, True), (.85, -.28, False), (-.85, .28, False), (-.85, -.28, False)):
        topo = P(su, sv, Z + 1.45)
        if levantada:   # pata dianteira erguida, dobrada
            joelho = P(su + .55, sv, Z + 1.05); _osso('bronze', topo, joelho, .13, .1); _osso('bronze', joelho, P(su + .45, sv, Z + .55), .1, .08)
        else:
            _osso('bronze', topo, P(su + (.05 if su > 0 else -.05), sv, Z), .13, .08)
    _osso('bronze', P(-1.3, 0, Z + 1.9), P(-1.75, 0, Z + .9), .12, .05)            # cauda
    # cavaleiro: tronco, cabeça com bicorne e braço estendido
    _osso('bronze', P(-.05, 0, Z + 2.3), P(.05, 0, Z + 3.35), .26, .22)
    for sv in (-1, 1): _osso('bronze', P(.1, sv * .2, Z + 2.35), P(.35, sv * .55, Z + 1.7), .11, .09)  # pernas montadas
    esfera('bronze', *P(.07, 0, Z + 3.6), .2, 1, 2, 0)
    _osso('bronze', P(.07, -.28, Z + 3.82), P(.07, .28, Z + 3.82), .07, .07)       # bicorne
    _osso('bronze', P(0, .25, Z + 3.2), P(.75, .45, Z + 3.45), .07, .06)           # braço erguido
    PREDIOS.append({'id': -1, 'nome': 'Estátua do General Osório', 'h': 9, 'aneis': [[[round(a, 2), round(-b, 2)] for a, b, _ in (P(-2.2, -1.7, 0), P(2.2, -1.7, 0), P(2.2, 1.7, 0), P(-2.2, 1.7, 0))]]})
    return (x, y)

ESTATUA = None
if _arco and _paco and _chaf:
    _m = ((_arco[0] + _paco[0]) / 2, (_arco[1] + _paco[1]) / 2)
    _e = (_m[0] + (_chaf[0] - _m[0]) * .5, _m[1] + (_chaf[1] - _m[1]) * .5)
    if not na_rua(_e, 3) and not perto_vlt(_e, 8) and not em_predio(_e, 6):
        ESTATUA = estatua_equestre(_e[0], _e[1], math.atan2(_chaf[1] - _e[1], _chaf[0] - _e[0]))
        print('estátua do General Osório em', [round(v) for v in ESTATUA])
    else:
        print('estátua: lugar ocupado, pulada')

if _arco and _paco:
    xs = (min(_arco[0], _paco[0]) - 30, max(_arco[0], _paco[0]) + 30); ys = (min(_arco[1], _paco[1]) - 30, max(_arco[1], _paco[1]) + 30)
    n0 = len(ARV)
    for gx in np.arange(xs[0], xs[1], 8.0):
        for gy in np.arange(ys[0], ys[1], 8.0):
            p = (gx + random.uniform(-1.5, 1.5), gy + random.uniform(-1.5, 1.5))
            if no_seg(p, _arco, _paco)[0] > 26: continue
            if em_predio(p, 3) or na_rua(p, 2) or perto_vlt(p, 4.5) or not lugar_de_arvore(p): continue
            if _chaf and math.dist(p, _chaf) < 16: continue
            if ESTATUA and math.dist(p, ESTATUA) < 11: continue
            if any(math.dist(p, (q[0], -q[1])) < 6.5 for q in plantadas): continue
            cap('grama', [[(p[0] + math.cos(a) * 2.6, p[1] + math.sin(a) * 2.6) for a in np.linspace(0, math.tau, 13)[:-1]]], .03, 2)
            if random.random() < .25: palmeira(*p, random.uniform(10, 13))
            else: arvore_grande(*p, random.uniform(.9, 1.2))
            plantadas.append((p[0], -p[1])); ARV.append([round(p[0], 2), round(-p[1], 2)])
    print('jardim da Praça XV:', len(ARV) - n0, 'árvores')
print('jardins:', len(JARDINS), 'árvores totais:', len(ARV))

PGE_LATERAL = None
# porta lateral da PGE: na esquina com a Rua Sete de Setembro (marquise curva, degraus e porta de vidro)
if pge:
    anel = ccw([(x, -z) for x, z in pge['aneis'][0]])
    a7, b7, n7 = borda_pra_rua(anel, 'Rua 7 de Setembro')
    ac, bc, nc = borda_pra_rua(anel, 'Rua do Carmo')
    mc = ((ac[0] + bc[0]) / 2, (ac[1] + bc[1]) / 2)
    canto, outro = (a7, b7) if math.dist(a7, mc) < math.dist(b7, mc) else (b7, a7)
    L = math.dist(canto, outro); u = ((outro[0] - canto[0]) / L, (outro[1] - canto[1]) / L); ang = angulo(a7, b7)
    d = (canto[0] + u[0] * 2.1, canto[1] + u[1] * 2.1)                     # porta no vão entre o pilar da esquina e o próximo (pilares a cada 4,2 m)
    fundo = (d[0] - n7[0] * 2.2, d[1] - n7[1] * 2.2)                         # parede recuada da galeria
    # ponto da porta lateral pro jogo: na calçada, 3 m pra fora da linha dos pilares (coordenadas do jogo)
    PGE_LATERAL = {'x': round(d[0] + n7[0] * 3, 2), 'z': round(-(d[1] + n7[1] * 3), 2), 'fx': round(d[0], 2), 'fz': round(-d[1], 2), 'ry': round(math.atan2(n7[0], -n7[1]), 3)}
    # brasão do estado no alto da esquina
    cx_, cy_ = canto[0] + n7[0] * .2 + u[0] * 1.2, canto[1] + n7[1] * .2 + u[1] * 1.2
    caixa('dourado', cx_, cy_, pge['h'] - 3.2, 1.7, .12, 2.1, ang)
    caixa('brasao_azul', cx_ + n7[0] * .07, cy_ + n7[1] * .07, pge['h'] - 2.9, 1.1, .1, 1.5, ang)
    caixa('grama', cx_ + n7[0] * .1, cy_ + n7[1] * .1, pge['h'] - 2.9, 1.1, .1, .45, ang)
    caixa('granito', fundo[0] + n7[0] * .08, fundo[1] + n7[1] * .08, 0, 3.6, .12, 4.4, ang)    # painel de granito
    caixa('preto', fundo[0] + n7[0] * .16, fundo[1] + n7[1] * .16, 0, 2.3, .08, 3.0, ang)      # moldura
    caixa('vidro_claro', fundo[0] + n7[0] * .2, fundo[1] + n7[1] * .2, 0, 2.0, .06, 2.8, ang)  # porta de vidro
    for k in range(3):                                                        # degraus de granito
        o = .5 + k * .45
        caixa('granito', d[0] - n7[0] * (2.2 - o - .2), d[1] - n7[1] * (2.2 - o - .2), 0, 4.2 - k * .3, .45, .45 - k * .15, ang)
        piso_caixa(d[0] - n7[0] * (2.2 - o - .2), d[1] - n7[1] * (2.2 - o - .2), 4.2 - k * .3, .45, ang, .45 - k * .15)
    # marquise curva: disco fino meio pra fora, na altura da galeria
    # marquise em meia-lua saindo da fachada, no alto da galeria (como na foto)
    def meia_lua(mat, c0, n, raio, z, esp):
        base = math.atan2(n[1], n[0]); bm = bmesh.new()
        arco = [(c0[0] + math.cos(base + a) * raio, c0[1] + math.sin(base + a) * raio) for a in np.linspace(-math.pi / 2, math.pi / 2, 17)]
        baixo = [bm.verts.new((x, y, z)) for x, y in arco]; cima = [bm.verts.new((x, y, z + esp)) for x, y in arco]
        bm.faces.new(cima); bm.faces.new(baixo[::-1])
        for i in range(len(arco) - 1): bm.faces.new((baixo[i], baixo[i + 1], cima[i + 1], cima[i]))
        bm.faces.new((baixo[-1], baixo[0], cima[0], cima[-1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        uv = bm.loops.layers.uv.verify()
        for f in bm.faces:
            for l in f.loops: l[uv].uv = (l.vert.co.x / 2, l.vert.co.y / 2)
        put(mat, bm)
    meia_lua('marquise', d, n7, 3.2, 5.55, .4)
    meia_lua('granito', d, n7, 3.28, 5.5, .08)

# ---------------------------------------------------------------- agulha da Rua do Carmo + árvores
# canteiro alongado no eixo da pista de chegada da Rua do Carmo (mão única, vem do sudeste), logo antes do cruzamento com a
# Rua 7 de Setembro: separa quem segue reto de quem vira à esquerda (relato do Wallace); duas árvores (satélite + fotos Mapillary
# em referencias/praca_xv/agulha_carmo: a árvore grande fica na boca do cruzamento, antes do VLT)
_J = (-144.74, 92.71)   # cruzamento Carmo x 7 de Setembro (coord. do jogo)
_A = None
for _r in RUAS:
    if _r['nome'] == 'Rua do Carmo' and _r['mao_unica']:
        for _i, _p in enumerate(_r['pts']):
            if _i > 0 and math.dist(_p, _J) < 1: _A = _r['pts'][_i - 1]
if _A:
    _L = math.dist(_A, _J); _u = ((_A[0] - _J[0]) / _L, (_A[1] - _J[1]) / _L)       # sentido do cruzamento pra trás (jogo: x, z)
    _pt = lambda t: (_J[0] + _u[0] * t, -(_J[1] + _u[1] * t))                         # ponto a t metros do cruzamento (blender: x, y = -z)
    _ag_ang = math.atan2(-_u[1], _u[0]); _c, _s = math.cos(_ag_ang), math.sin(_ag_ang)
    # agulha em cunha: ponta mais estreita (mas não afiada) pro lado de onde vêm os carros, base larga virada pro cruzamento; separa o reto da conversão (~45°)
    _loc_tv = ((9.9, -.4), (9.9, .4), (9.3, .85), (3.2, 1.2), (2.6, .95), (2.6, -.95), (3.2, -1.2), (9.3, -.85))   # ponta arredondada (não afiada)
    _poly = []
    for _t, _v in _loc_tv:
        _px, _py = _pt(_t); _poly.append((_px - _s * _v, _py + _c * _v))
    cap('calcada', [_poly], .17, 2.6)
    paredes('meiofio', _poly, .05, .17, 2, .12)
    for _t, _sc in ((3.4, 1.25), (6.6, 1.0)):                                         # duas árvores (mesmo padrão das do OSM) registradas pro jogo
        _tx, _ty = _pt(_t)
        cilindro('tronco', _tx, _ty, .17, .24 * _sc, .17 * _sc, 3 * _sc)
        for _dx, _dy, _dz, _r2 in ((0, 0, 3.6, 1.9), (.9, .4, 3.2, 1.3), (-.8, -.5, 3.3, 1.35), (.2, -.3, 4.5, 1.2)):
            esfera(random.choice(['folha', 'folha2']), _tx + _dx * _sc, _ty + _dy * _sc, .17 + _dz * _sc, _r2 * _sc, .85, 1, .2)
        ARV.append([round(_tx, 2), round(-_ty, 2)])

# ---------------------------------------------------------------- esplanada de pedra ao lado do Convento + escultura vermelha (satélite)
M('escultura', 0xc8281f, rough=.4, metal=.15)
_PRACA_CONV = [(-126.4, 100.0), (-100.7, 79.4), (-87.0, 99.1), (-116.8, 120.2)]   # coord. do jogo, lidas no satélite
cap('calcada', [[(x, -z) for x, z in _PRACA_CONV]], .03, 2.6)
_ex, _ey = -118.6, -100.0                                                          # escultura vermelha junto à parede do Convento
caixa('granito', _ex, _ey, 0, 2.4, 2.0, .25, .5)                                   # base baixa
for _k, (_a, _h, _lean) in enumerate(((0.4, 3.6, .9), (1.45, 3.0, .8), (2.5, 2.3, .7))):   # três chapas vermelhas inclinadas (como no satélite/fotos)
    _c, _s = math.cos(_a), math.sin(_a); _w = 1.3
    _bx, _by = _ex + _c * (_k - 1) * .5, _ey + _s * (_k - 1) * .5
    _nx, _ny = -_s * _lean, _c * _lean
    P = [(_bx - _c * _w / 2, _by - _s * _w / 2, .25), (_bx + _c * _w / 2, _by + _s * _w / 2, .25),
         (_bx + _c * _w / 3 + _nx, _by + _s * _w / 3 + _ny, .25 + _h), (_bx - _c * _w / 3 + _nx, _by - _s * _w / 3 + _ny, .25 + _h)]
    quad('escultura', P, [(0, 0), (1, 0), (1, 1), (0, 1)]); quad('escultura', P[::-1], [(0, 1), (1, 1), (1, 0), (0, 0)])
