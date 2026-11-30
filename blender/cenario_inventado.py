"""Cenário do Centro do Rio (Praça XV) para o jogo Detetive Cidadão.

Roda sem GPU:  blender -b --python cenario.py -- saida.glb [preview.png]
Coordenadas escritas no sistema do jogo (three.js, Y pra cima); a conversão
pro Blender (Z pra cima) é feita em T(). O exportador glTF desfaz a conversão.
Tudo é juntado numa malha por material (poucas chamadas de desenho no navegador).
"""
import bpy, bmesh, math, random, sys
import numpy as np
from mathutils import Matrix, Vector

random.seed(7); rng = np.random.default_rng(7)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/cenario.glb'
PREVIEW = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
PI = math.pi

def T(x, y, z): return Vector((x, -z, y))

def srgb2lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hexcol(h): return [srgb2lin((h >> 16) & 255), srgb2lin((h >> 8) & 255), srgb2lin(h & 255), 1.0]

# ---------------------------------------------------------------- texturas
def img(name, arr):
    """arr: HxWx3 float 0..1 (valores sRGB de tela)."""
    h, w, _ = arr.shape
    im = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    return im

def noise(n, octaves=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o in range(octaves):
        s = 2 ** (o + 2); g = r.random((s, s))
        g = np.kron(g, np.ones((n // s, n // s)))
        # suaviza com rolagem (tileável)
        for _ in range(2): g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(np.roll(g, 1, 0), 1, 1)) / 4
        out += g / 2 ** o
    out -= out.min(); return out / out.max()

def voronoi(n, cells, seed=1):
    """F1, F2 e id da célula, tileável."""
    r = np.random.default_rng(seed)
    pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells), indexing='ij'), -1) + r.random((cells, cells, 2))) / cells
    yy, xx = np.mgrid[0:n, 0:n] / n
    f1 = np.full((n, n), 9.0); f2 = np.full((n, n), 9.0); cid = np.zeros((n, n), int)
    for i in range(cells):
        for j in range(cells):
            px, py = pts[i, j]
            dx = np.abs(xx - px); dx = np.minimum(dx, 1 - dx)
            dy = np.abs(yy - py); dy = np.minimum(dy, 1 - dy)
            d = np.sqrt(dx * dx + dy * dy)
            m1 = d < f1
            f2 = np.where(m1, f1, np.minimum(f2, d)); cid = np.where(m1, i * cells + j, cid); f1 = np.where(m1, d, f1)
    return f1, f2, cid

def tex_pedra(n=512):
    f1, f2, cid = voronoi(n, 34, 3)
    edge = np.clip((f2 - f1) * n / 34 * 1.6, 0, 1) ** .6
    jit = np.random.default_rng(4).random(34 * 34)[cid] * .14
    g = (.80 + jit) * (.45 + .55 * edge) + noise(n, 3, 5)[..., None][..., 0] * .06
    return np.repeat(g[..., None], 3, 2)

def tex_onda(n=512):
    f1, f2, cid = voronoi(n, 34, 8)
    edge = np.clip((f2 - f1) * n / 34 * 1.6, 0, 1) ** .6
    yy, xx = np.mgrid[0:n, 0:n] / n
    wave = np.abs(yy - (.5 + np.sin(xx * 2 * PI) * .28)) < .085
    base = np.where(wave, .16, .95) + np.random.default_rng(9).random(34 * 34)[cid] * .05
    g = base * (.5 + .5 * edge)
    return np.repeat(g[..., None], 3, 2)

def tex_asfalto(n=256):
    g = .55 + noise(n, 4, 11) * .2 + np.random.default_rng(12).random((n, n)) * .18
    return np.repeat(g[..., None], 3, 2)

def tex_reboco(n=256):
    g = .9 + noise(n, 5, 21) * .1
    return np.repeat(g[..., None], 3, 2)

def tex_granito(n=256):
    r = np.random.default_rng(31).random((n, n))
    g = .78 + noise(n, 4, 32) * .12 + np.where(r > .93, -.35, 0) + np.where(r < .05, .15, 0)
    return np.repeat(g[..., None], 3, 2)

def tex_telha(n=512):
    yy, xx = np.mgrid[0:n, 0:n] / n
    cols, rows = 8, 6
    u = (xx * cols) % 1; v = (yy * rows) % 1
    tid = (np.floor(xx * cols) + np.floor(yy * rows) * cols).astype(int)
    canal = .62 + .38 * np.sin(u * PI) ** .7
    sombra = np.clip(v * 6, .35, 1)
    jit = .85 + np.random.default_rng(41).random(cols * rows)[tid] * .3
    g = canal * sombra * jit * (.9 + noise(n, 3, 42) * .1)
    return np.repeat(g[..., None], 3, 2)

def tex_madeira(n=256):
    yy, xx = np.mgrid[0:n, 0:n] / n
    gr = np.sin((xx * 22 + noise(n, 3, 51) * 3) * 2 * PI) * .5 + .5
    g = .7 + gr * .22 + noise(n, 4, 52) * .08
    return np.repeat(g[..., None], 3, 2)

def tex_folha(n=256):
    f1, f2, cid = voronoi(n, 20, 61)
    g = .55 + np.random.default_rng(62).random(400)[cid] * .45 * (1 - np.clip(f1 * 30, 0, 1) * .4)
    return np.repeat(g[..., None], 3, 2)

def tex_grama(n=256):
    r = np.random.default_rng(71).random((n, n))
    g = .7 + noise(n, 5, 72) * .2 + r * .15
    return np.repeat(g[..., None], 3, 2)

print('gerando texturas...')
TEX = {k: img(k, f()) for k, f in dict(pedra=tex_pedra, onda=tex_onda, asfalto=tex_asfalto, reboco=tex_reboco,
       granito=tex_granito, telha=tex_telha, madeira=tex_madeira, folha=tex_folha, grama=tex_grama).items()}

# ---------------------------------------------------------------- materiais
MATS = {}   # nome -> (material, metros por repetição)
def M(name, color, tex=None, tile=2.0, rough=.85, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexcol(color)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = TEX[tex]
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs['A'].default_value = hexcol(color)
        nt.links.new(t.outputs['Color'], mix.inputs['B']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    if emit is not None:
        b.inputs['Emission Color'].default_value = hexcol(emit); b.inputs['Emission Strength'].default_value = 1.0
    MATS[name] = (m, tile); BM[name] = bmesh.new()
    return name

BM = {}
CW, TRIM, STONE, GRAN = 0xf6f0e2, 0xc9a46a, 0xd8cdb6, 0x9b978c
M('pedra', 0xe9dfcc, 'pedra', 2.6); M('onda', 0xffffff, 'onda', 5.5)
M('asfalto', 0x5a6170, 'asfalto', 4, rough=.95); M('faixa', 0xf4f4f0, rough=.7); M('faixa_am', 0xf2d64b, rough=.7)
M('granito', 0xb3aea2, 'granito', 1.6); M('meiofio', 0xc9c3b6, 'granito', 1.6)
M('reboco', CW, 'reboco', 3); M('paco', 0xfbf8f1, 'reboco', 3); M('ouro', TRIM, 'reboco', 2, rough=.6)
M('ocre', 0xc4743c, 'reboco', 3)
M('telha', 0xb4532c, 'telha', 2.2); M('telha_escura', 0x8a5a3a, 'telha', 2.2)
M('janela', 0x2f5a3a, 'madeira', 1.2, rough=.6); M('vidro', 0x1b2735, rough=.08, metal=.4)
M('madeira', 0x6b3e1f, 'madeira', 1.4, rough=.7); M('ferro', 0x1f2a36, rough=.45, metal=.6)
M('cupula', 0x3b6e8f, 'telha', 1.2, rough=.5); M('dourado', 0xf2b705, rough=.3, metal=.8)
M('relogio', 0xffffff, rough=.4); M('ponteiro', 0x111111)
M('barcas_azul', 0x1c6aa3, rough=.4, metal=.3); M('barcas_branco', 0xeeeeee, 'reboco', 3, rough=.5)
M('delegacia', 0x9db4c0, 'reboco', 3); M('marinho', 0x223355, rough=.5)
M('tronco', 0x6b4a2b, 'madeira', 1.0); M('palmeira_tronco', 0x9a8a72, 'granito', 1.0)
M('folha', 0x3f8f3f, 'folha', 1.6, rough=.9); M('folha_palm', 0x4a9a3e, 'folha', 1.0, rough=.8)
M('grama', 0x5f9e45, 'grama', 2, rough=1); M('flor', 0xe94f7a, 'folha', 1); M('flor2', 0xffc93c, 'folha', 1)
M('luz', 0xfff3c4, rough=.2, emit=0xffe9a0); M('agua', 0x5fb3e0, rough=.05, metal=.2)
M('morro', 0x56785a, 'folha', 9, rough=1); M('morro_rocha', 0x8c8a86, 'granito', 6)
M('trilho', 0x555b63, rough=.4, metal=.7); M('dormente', 0x7a6a58, 'madeira', 1)
CASA = [0xf4a261, 0xe9c46a, 0xe76f51, 0xf6f1e9, 0x8ecae6, 0xffb4a2, 0xc9e4ca, 0xf7d6a0]
for i, c in enumerate(CASA): M(f'casa{i}', c, 'reboco', 3)

# ---------------------------------------------------------------- primitivas
_scratch = bpy.data.meshes.new('_s')
def put(mat, tb, M_):
    bmesh.ops.transform(tb, matrix=M_, verts=tb.verts)
    tb.to_mesh(_scratch); tb.free(); BM[mat].from_mesh(_scratch)

def xf(x, y, z, ry=0.0, sx=1, sy=1, sz=1, rx=0.0, rz=0.0):
    """matriz no sistema do jogo: escala (sx largura, sy altura, sz profundidade), rotações e posição."""
    S = Matrix.Diagonal((sx, sz, sy, 1))
    R = Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(-rz, 4, 'Y')
    return Matrix.Translation(T(x, y, z)) @ R @ S

def box(mat, w, h, d, x, y, z, ry=0.0, bevel=0.0, rx=0.0, rz=0.0):
    tb = bmesh.new(); bmesh.ops.create_cube(tb, size=1.0)
    if bevel > 0:
        bmesh.ops.scale(tb, vec=(w, d, h), verts=tb.verts)
        bmesh.ops.bevel(tb, geom=list(tb.edges), offset=bevel, segments=2, affect='EDGES', profile=.5)
        put(mat, tb, xf(x, y, z, ry, rx=rx, rz=rz)); return
    put(mat, tb, xf(x, y, z, ry, w, h, d, rx=rx, rz=rz))

def cyl(mat, r1, r2, h, x, y, z, seg=16, ry=0.0, rx=0.0, rz=0.0, cap=True):
    tb = bmesh.new()
    bmesh.ops.create_cone(tb, cap_ends=cap, segments=seg, radius1=r1, radius2=r2, depth=h)
    put(mat, tb, xf(x, y, z, ry, rx=rx, rz=rz))

def sphere(mat, r, x, y, z, sx=1, sy=1, sz=1, sub=2, ico=True, jitter=0.0, half=False):
    tb = bmesh.new()
    if ico: bmesh.ops.create_icosphere(tb, subdivisions=sub, radius=r)
    else: bmesh.ops.create_uvsphere(tb, u_segments=24, v_segments=14, radius=r)
    if jitter:
        for v in tb.verts: v.co *= 1 + random.uniform(-jitter, jitter)
    if half:
        bmesh.ops.delete(tb, geom=[v for v in tb.verts if v.co.z < -1e-4], context='VERTS')
    put(mat, tb, xf(x, y, z, 0, sx, sy, sz))

def poly(mat, pts, depth, x, y, z, ry=0.0):
    """perfil 2D (u para o lado, v para cima) extrudado em profundidade, centrado. pts: lista (u,v)."""
    tb = bmesh.new()
    vs = [tb.verts.new((u, -depth / 2, v)) for u, v in pts]
    f = tb.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(tb, geom=[f])
    bmesh.ops.translate(tb, vec=(0, depth, 0), verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
    bmesh.ops.triangulate(tb, faces=[f for f in tb.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    put(mat, tb, xf(x, y, z, ry))

def arch_pts(w, h, seg=12):
    """contorno de vão em arco pleno: retângulo + semicírculo no topo."""
    r = w / 2; pts = [(-r, 0), (r, 0)]
    for i in range(seg + 1):
        a = i / seg * PI; pts.append((r * math.cos(a), h - r + r * math.sin(a)))
    return pts

def roof(mat, w, d, h, x, y, z):
    """telhado de quatro águas, base w x d (já com beiral) em altura y."""
    tb = bmesh.new(); hw, hd = w / 2, d / 2
    b = [tb.verts.new(T(x + sx * hw, y, z + sz * hd)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    if w >= d:
        r = [tb.verts.new(T(x - (hw - hd), y + h, z)), tb.verts.new(T(x + (hw - hd), y + h, z))]
        faces = [(b[0], b[1], r[1], r[0]), (b[2], b[3], r[0], r[1]), (b[1], b[2], r[1]), (b[3], b[0], r[0])]
    else:
        r = [tb.verts.new(T(x, y + h, z - (hd - hw))), tb.verts.new(T(x, y + h, z + (hd - hw)))]
        faces = [(b[1], b[2], r[1], r[0]), (b[3], b[0], r[0], r[1]), (b[0], b[1], r[0]), (b[2], b[3], r[1])]
    for f in faces:
        try: tb.faces.new(f)
        except ValueError: pass
    tb.faces.new(list(reversed(b)))
    bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
    put(mat, tb, Matrix.Identity(4))
    # cumeeira e espigões
    L = math.hypot(hw - min(hw, hd), 0)
    if w >= d: cyl(mat, .09, .09, max(L * 2, .01) + .1, x, y + h + .03, z, seg=8, rz=PI / 2)
    else: cyl(mat, .09, .09, (hd - hw) * 2 + .1, x, y + h + .03, z, seg=8, rx=PI / 2)

def fwd(px, pz, ry, lx, lz):
    """ponto local (lx ao longo da fachada, lz pra fora) -> mundo."""
    c, s = math.cos(ry), math.sin(ry)
    return px + lx * c + lz * s, pz - lx * s + lz * c

# ---------------------------------------------------------------- elementos coloniais
def janela(px, pz, ry, lx, y, w=1.0, h=1.5, verde='janela', moldura='granito', sacada=False, venez=True):
    """janela colonial: moldura de cantaria, vidro escuro, venezianas abertas, verga com fecho."""
    def P(ax, ay, az, sx, sy, sz, mat, rx=0.0):
        X, Z = fwd(px, pz, ry, lx + ax, az); box(mat, sx, sy, sz, X, y + ay, Z, ry, rx=rx)
    P(0, 0, .02, w, h, .04, 'vidro')
    P(0, 0, .03, .05, h, .03, 'janela')                                # caixilho
    P(0, h * .18, .03, w, .05, .03, 'janela')
    for s in (-1, 1):
        P(s * (w / 2 + .07), 0, .07, .14, h + .1, .14, moldura)          # ombreiras
        if venez: P(s * (w / 2 + .14 + w * .27), 0, .1, w * .5, h, .05, verde)     # venezianas abertas
    P(0, h / 2 + .1, .08, w + .44, .2, .16, moldura)                    # verga
    P(0, h / 2 + .24, .1, .2, .18, .12, moldura)                        # fecho
    P(0, -h / 2 - .06, .1, w + .44, .1, .22, moldura)                   # peitoril
    if sacada:
        P(0, -h / 2 - .14, .38, w + .7, .1, .76, moldura)
        X, Z = fwd(px, pz, ry, lx, .74); box('ferro', w + .66, .05, .05, X, y - h / 2 + .78, Z, ry)
        n = int((w + .6) / .14)
        for i in range(n + 1):
            X, Z = fwd(px, pz, ry, lx - (w + .6) / 2 + i * (w + .6) / n, .74); box('ferro', .03, .78, .03, X, y - h / 2 + .38, Z, ry)
        for s in (-1, 1):
            for k in range(4):
                X, Z = fwd(px, pz, ry, lx + s * (w / 2 + .33), .1 + k * .2); box('ferro', .03, .78, .03, X, y - h / 2 + .38, Z, ry)

def porta(px, pz, ry, lx, w=1.2, h=2.3, moldura='granito', mat='madeira'):
    X, Z = fwd(px, pz, ry, lx, .02); poly(mat, arch_pts(w, h), .06, X, 0, Z, ry)
    pts = arch_pts(w + .36, h + .18)
    X, Z = fwd(px, pz, ry, lx, .01)
    # moldura em arco: contorno externo menos interno (feito como anel de blocos)
    for i in range(13):
        a = i / 12 * PI; r = w / 2 + .09
        X, Z = fwd(px, pz, ry, lx + r * math.cos(a), .07)
        box(moldura, .2, .2, .14, X, h - w / 2 + r * math.sin(a), Z, ry, rz=a)
    for s in (-1, 1):
        X, Z = fwd(px, pz, ry, lx + s * (w / 2 + .09), .07); box(moldura, .2, h - w / 2, .14, X, (h - w / 2) / 2, Z, ry)
    X, Z = fwd(px, pz, ry, lx, .1); box(moldura, w + .5, .12, .3, X, .06, Z, ry)

def fachadas(x, z, w, d):
    """as quatro faces de um bloco: (px, pz, ry, largura)."""
    return [(x, z + d / 2, 0.0, w), (x, z - d / 2, PI, w), (x + w / 2, z, PI / 2, d), (x - w / 2, z, -PI / 2, d)]

def predio(mat, x, z, w, d, h, roofmat='telha', cornija='granito', base='granito', pilastras=True):
    box(mat, w, h, d, x, h / 2, z)
    box(base, w + .14, .9, d + .14, x, .45, z, bevel=.03)
    box(cornija, w + .4, .22, d + .4, x, h - .11, z, bevel=.05)
    box(cornija, w + .26, .16, d + .26, x, h - .3, z)
    if pilastras:
        for sx in (-1, 1):
            for sz in (-1, 1): box(cornija, .5, h, .5, x + sx * (w / 2 - .17), h / 2, z + sz * (d / 2 - .17))
    roof(roofmat, w + .9, d + .9, min(w, d) * .28 + .6, x, h, z)

# ---------------------------------------------------------------- chão e ruas
print('modelando chão...')
box('pedra', 140, .2, 140, 0, -.1, 0)
box('onda', 30, .02, 22, 4, .02, 6)
box('asfalto', 7, .04, 140, -18, .03, 0); box('asfalto', 57, .04, 7, 13.25, .045, -10); box('asfalto', 6, .04, 58, 26, .06, 19)
for z in range(-66, 66, 6):
    if abs(z + 10) > 5: box('faixa_am', .2, .01, 2.5, -18, .06, z)
for z in range(-2, 46, 6): box('faixa_am', .2, .01, 2.5, 26, .09, z)
for x in range(-9, 40, 6):
    if abs(x - 26) > 5: box('faixa_am', 2.5, .01, .2, x, .075, -10)
def zebra(x, z, along):
    for k in range(-3, 4):
        if along == 'x': box('faixa', .6, .01, 5, x + k, .1, z)
        else: box('faixa', 5, .01, .6, x, .1, z + k)
zebra(-18, 6, 'z'); zebra(-18, -24, 'z'); zebra(4, -10, 'x'); zebra(26, -2, 'z')
def meiofio(x, z, w, d): box('meiofio', w, .18, d, x, .09, z)
for (a, b, c, e) in [(-21.65, -39, .3, 51), (-21.65, 13, .3, 34), (-21.65, 45, .3, 22), (-14.35, -39, .3, 51), (-14.35, 13, .3, 34), (-14.35, 45, .3, 22),
                     (4.25, -13.65, 37.5, .3), (35.5, -13.65, 12.5, .3), (4.25, -6.35, 37.5, .3), (35.5, -6.35, 12.5, .3),
                     (22.85, 12, .3, 30), (29.15, 12, .3, 30), (22.85, 40, .3, 14), (29.15, 40, .3, 14)]: meiofio(a, b, c, e)
# trilho do VLT
box('granito', 140, .03, 3.2, 0, .02, 30)
for x in np.arange(-69.5, 70, .9): box('dormente', .25, .04, 2.4, float(x), .05, 30)
for o in (-.7, .7): box('trilho', 140, .1, .12, 0, .1, 30 + o)
# cais de granito na beira da baía
box('granito', 1.4, 1.0, 140, 43, .3, 0, bevel=.08)
for zz in range(-66, 67, 4):
    cyl('ferro', .12, .14, .9, 42.6, .45, zz, seg=10)
    box('ferro', .05, .05, 4, 42.6, .8, zz + 2)

# ---------------------------------------------------------------- Convento do Carmo (PGE)
print('modelando Convento...')
box('reboco', 14, 10, 24, -30, 5, -4)
for y, hh in ((10, .5), (.5, 1), (3.6, .35), (6.8, .35)): box('granito', 14.4, hh, 24.4, -30, y, -4, bevel=.04)
for x, z in ((-22.9, 8), (-22.9, -16), (-37.1, 8), (-37.1, -16)): box('granito', .6, 10, .6, x, 5, z)
roof('telha', 15, 25, 3.2, -30, 10.2, -4)
box('reboco', 15, 10, 9, -44.5, 5, 3.5)
for y, hh in ((10, .5), (.5, 1), (3.6, .35), (6.8, .35)): box('granito', 15, hh, 9.4, -44.5, y, 3.5, bevel=.04)
for x, z in ((-51.7, -1), (-51.7, 8)): box('granito', .6, 10, .6, x, 5, z)
roof('telha', 15.6, 9.8, 2.6, -44.8, 10.2, 3.5)
# janelas (referência Street View): fachada da rua com portas-janela de madeira verde, sacada só em algumas;
# laterais lisas com janelas estreitas e grelhas de ventilação, sem venezianas
def grelha(px, pz, ry, lx, y):
    for k in range(6):
        X, Z = fwd(px, pz, ry, lx, .03); box('meiofio', .6, .05, .05, X, y - .3 + k * .12, Z, ry, rx=.6)
for f in range(3):
    y = 2.0 + f * 3.2
    for i, dz in enumerate((-11, -8.5, -6, 6, 8.5, 11)):
        if f == 0 and abs(dz) == 8.5: porta(-23, -4, PI / 2, -dz, 1.1, 2.6, mat='janela'); continue
        janela(-23, -4, PI / 2, -dz, y + (.2 if f else 0), 1.0, 2.0 if f else 1.6, venez=False, sacada=f > 0 and i % 2 == 0)
    for lx in np.arange(-5, 5.5, 2.5): janela(-30, -4 - 12, PI, float(lx), y, .6, 1.3, venez=False)
    for lx in np.arange(-5, 5.5, 2.5): janela(-30, -4 + 12, 0, float(lx), y, .6, 1.3, venez=False)
    for lx in np.arange(-10.5, 11, 2.6):
        if f == 0 and int(lx) % 2: grelha(-37, -4, -PI / 2, float(lx), 1.6)
        else: janela(-37, -4, -PI / 2, float(lx), y, .6, 1.3, venez=False)
    for lx in np.arange(-5.5, 6, 2.6): janela(-44.5, 3.5 + 4.5, 0, float(lx), y, .6, 1.3, venez=False)
    for lx in np.arange(-5.5, 6, 2.6): janela(-44.5, 3.5 - 4.5, PI, float(lx), y, .6, 1.3, venez=False)
# fachada barroca da igreja
box('reboco', .6, 11, 7, -22.7, 5.5, -4)
for dz in (-3.2, 3.2, -1.1, 1.1): box('ouro', .3, 11, .5, -22.3, 5.5, -4 + dz)
for y in (8.1, 11): box('ouro', .8, .5, 7.4, -22.6, y, -4, bevel=.06)
# frontão em volutas
fr = [(-3.7, 0), (3.7, 0), (3.2, .5), (2.2, .9), (1.5, 1.7), (.8, 2.3), (0, 2.6), (-.8, 2.3), (-1.5, 1.7), (-2.2, .9), (-3.2, .5)]
poly('reboco', fr, .8, -22.9, 11.2, -4, PI / 2)
poly('ouro', [(u * 1.06, v * 1.06 - .05) for u, v in fr][:2] + [(3.4, .58), (0, 2.82), (-3.4, .58)], .3, -22.45, 11.2, -4, PI / 2)
cyl('ouro', .55, .55, .3, -22.2, 12.2, -4, seg=24, rz=PI / 2)
box('dourado', .1, 1.2, .1, -22.9, 14.1, -4); box('dourado', .1, .1, .7, -22.9, 14.3, -4)
# portada em arco e janelas do coro
poly('granito', arch_pts(3.2, 4.4), .3, -22.25, 0, -4, PI / 2)
poly('madeira', arch_pts(2.2, 3.4), .32, -22.2, 0, -4, PI / 2)
for dz in (-2.2, 2.2):
    poly('ouro', arch_pts(1.1, 1.9), .2, -22.3, 5.5, -4 + dz, PI / 2); poly('vidro', arch_pts(.75, 1.55), .22, -22.28, 5.65, -4 + dz, PI / 2)
poly('ouro', [(math.cos(a) * .75, math.sin(a) * .75 + .75) for a in np.linspace(0, 2 * PI, 20)[:-1]], .2, -22.3, 8.9, -4, PI / 2)
poly('vidro', [(math.cos(a) * .52, math.sin(a) * .52 + .75) for a in np.linspace(0, 2 * PI, 20)[:-1]], .22, -22.28, 8.9, -4, PI / 2)
# torre sineira
TX, TZ = -25.2, -18.6
box('reboco', 4, 15, 4, TX, 7.5, TZ)
for y, hh in ((5, .5), (10, .5), (15, .6), (.5, 1)): box('granito', 4.4, hh, 4.4, TX, y, TZ, bevel=.05)
for sx in (-1, 1):
    for sz in (-1, 1): box('granito', .45, 15, .45, TX + sx * 1.85, 7.5, TZ + sz * 1.85)
for px, pz, ry, w in fachadas(TX, TZ, 4, 4):
    X, Z = fwd(px, pz, ry, 0, .01); cyl('relogio', .8, .8, .06, X, 7.6, Z, seg=32, rx=PI / 2, ry=ry)
    for a, L in ((0, .55), (2.1, .4)):
        X, Z = fwd(px, pz, ry, math.sin(a) * L / 2, .06); box('ponteiro', .07, L, .02, X, 7.6 + math.cos(a) * L / 2, Z, ry, rz=-a)
    X, Z = fwd(px, pz, ry, 0, .02); poly('ferro', arch_pts(1.4, 2.8), .1, X, 11.1, Z, ry)
    X, Z = fwd(px, pz, ry, 0, .12); cyl('dourado', .32, .5, .7, X, 12.6, Z, seg=12)
sphere('cupula', 1.9, TX, 15.3, TZ, 1, 1.3, 1, ico=False, half=True)
sphere('cupula', .5, TX, 18.1, TZ, ico=False); cyl('cupula', .35, 0, 1.4, TX, 19, TZ, seg=10)
box('dourado', .15, 1.6, .15, TX, 20.4, TZ); box('dourado', .15, .15, 1, TX, 20.7, TZ)

# ---------------------------------------------------------------- Paço Imperial
print('modelando Paço, Arco, Chafariz...')
predio('paco', 6, -22, 18, 8, 6, cornija='granito')
box('ocre', 18.4, .5, 8.4, 6, 6, -22)
for lx in (-7.5, -4.5, -1.5, 1.5, 4.5, 7.5):
    if abs(lx) > 2: porta(6, -18, 0, lx, 1.2, 2.4)
    janela(6, -18, 0, lx, 4.4, .9, 1.4, sacada=True)
    porta(6, -26, PI, lx, 1.2, 2.4); janela(6, -26, PI, lx, 4.4, .9, 1.4)
for lx in (-2, 0, 2):
    janela(15, -22, PI / 2, lx, 4.4, .8, 1.3); janela(-3, -22, -PI / 2, lx, 4.4, .8, 1.3)
poly('granito', arch_pts(3.0, 3.9), .3, 6, 0, -17.95)
poly('janela', arch_pts(2.0, 3.0), .32, 6, 0, -17.93)

# ---------------------------------------------------------------- Arco do Teles
TEL = 0xe7c9a0; M('teles', TEL, 'reboco', 3)
# contorno: pilar esq, arco, pilar dir, topo
cont = [(-5.5, 0), (-2.5, 0), (-2.5, 4.0)] + [(2.5 * math.cos(PI - a), 4.0 + 2.5 * math.sin(a)) for a in np.linspace(0, PI, 16)][1:-1] + [(2.5, 4.0), (2.5, 0), (5.5, 0), (5.5, 8.4), (-5.5, 8.4)]
poly('teles', cont, 8, -8, 0, -30)
for zz in (-34.05, -25.95):
    poly('granito', [(-2.85, 0), (-2.5, 0), (-2.5, 4)] + [(2.5 * math.cos(PI - a), 4 + 2.5 * math.sin(a)) for a in np.linspace(0, PI, 16)][1:-1] +
         [(2.5, 4), (2.5, 0), (2.85, 0), (2.85, 4)] + [(2.85 * math.cos(a), 4 + 2.85 * math.sin(a)) for a in np.linspace(0, PI, 16)][1:-1] + [(-2.85, 4)], .3, -8, 0, zz)
for y, hh in ((8.4, .3), (.45, .9)): box('granito', 11.3, hh, 8.3, -8, y, -30)
roof('telha', 11.4, 8.4, 1.8, -8, 8.5, -30)
for ry, zz in ((0, -26), (PI, -34)):
    for lx in (-4, -1.4, 1.4, 4): janela(-8, zz, ry, lx, 7.3, .7, 1.0)
    for lx in (-4, 4): janela(-8, zz, ry, lx, 4.6, .7, 1.2, sacada=True)
    porta(-8, zz, ry, -4 if ry == 0 else 4, 1.0, 2.2)

# ---------------------------------------------------------------- Chafariz do Mestre Valentim
CX, CZ = 12, 4
box('granito', 4.6, .5, 4.6, CX, .25, CZ, bevel=.08)
for px, pz, ry, w in fachadas(CX, CZ, 3.4, 3.4):
    X, Z = fwd(px, pz, ry, 0, .45); box('granito', 2.4, .7, .9, X, .85, Z, ry, bevel=.06)
    X, Z = fwd(px, pz, ry, 0, .45); box('agua', 2.1, .05, .65, X, 1.18, Z, ry)
    X, Z = fwd(px, pz, ry, 0, .05); poly('ferro', arch_pts(.8, 1.4), .1, X, 1.6, Z, ry)
    X, Z = fwd(px, pz, ry, 0, .12); cyl('dourado', .05, .05, .3, X, 1.5, Z, seg=8, rx=PI / 2.6, ry=ry)
box('granito', 3.4, 2.6, 3.4, CX, 1.8, CZ, bevel=.06)
box('granito', 3.8, .3, 3.8, CX, 3.2, CZ, bevel=.05)
box('granito', 2.6, 1.2, 2.6, CX, 3.95, CZ, bevel=.05)
cyl('granito', 1.9, 0, 3.0, CX, 6.05, CZ, seg=4, ry=PI / 4)
sphere('granito', .35, CX, 7.75, CZ)
box('dourado', .08, .9, .08, CX, 8.4, CZ); box('dourado', .08, .08, .5, CX, 8.55, CZ)

# ---------------------------------------------------------------- Estação das Barcas
print('modelando Barcas, Delegacia, casario...')
box('barcas_branco', 10, 4.6, 12, 38, 2.3, 8)
for zz in np.arange(2.5, 14, 1.5):
    box('barcas_azul', .14, 4.6, .14, 32.95, 2.3, float(zz))
box('vidro', .05, 3.6, 11, 32.98, 2.1, 8)
box('barcas_azul', 13, .5, 15, 37.5, 5.0, 8, bevel=.1)
box('barcas_azul', 14, .15, 16, 37.2, 5.3, 8)
for zz in (1.2, 14.8):
    for xx in (31.5, 43): cyl('barcas_azul', .16, .16, 4.8, xx, 2.4, zz, seg=12)
box('granito', 11, .3, 13, 38, .15, 8)
for zz in (4, 8, 12): box('ferro', .2, 1.1, 1.6, 32.4, .55, zz)       # roletas

# ---------------------------------------------------------------- Delegacia
predio('delegacia', 22, -30, 10, 8, 5, roofmat='telha', cornija='marinho', pilastras=True)
for lx in (-3.5, -1.5, 1.5, 3.5): janela(22, -26, 0, lx, 3.3, .8, 1.2, verde='marinho', moldura='granito')
porta(22, -26, 0, 0, 1.4, 2.5, mat='marinho')
cyl('ferro', .05, .05, 4, 26, 5.6, -26.5, seg=6); box('marinho', 1.2, .8, .02, 26.6, 7.2, -26.5)

# ---------------------------------------------------------------- casario
def casario(x, z, w, d, h, mat, roofmat='telha'):
    predio(mat, x, z, w, d, h, roofmat=roofmat)
    floors = max(1, int((h - 1) // 2.6))
    for px, pz, ry, L in fachadas(x, z, w, d):
        n = max(1, int(L // 2.6))
        xs = [(-L / 2 + (i + .5) * L / n) for i in range(n)]
        for f in range(floors):
            for i, lx in enumerate(xs):
                if f == 0 and i == n // 2: porta(px, pz, ry, lx, 1.1, 2.2); continue
                janela(px, pz, ry, lx, 1.6 + f * 2.7, .8, 1.3 if f == 0 else 1.5, sacada=f > 0 and h > 6)

casario(-40, -26, 8, 8, 4, 'casa3', 'telha_escura')
CS = [(-30, 20, 8, 8), (-30, 39, 8, 8), (-8, 42, 9, 8), (8, 42, 8, 8), (-30, -40, 8, 8), (-10, 22, 7, 6), (14, 22, 8, 6), (-46, 24, 8, 8), (22, -44, 9, 8), (-12, -44, 8, 8)]
for i, (x, z, w, d) in enumerate(CS): casario(x, z, w, d, 5 + (i * 3) % 7, f'casa{i % 8}')
# toldo da loja
box('casa1', .1, .1, 4, -25.2, 3.4, 20); box('casa2', 1.4, .06, 4, -25.5, 3.3, 20, rz=-.35)

# ---------------------------------------------------------------- vegetação e mobiliário
print('modelando árvores, palmeiras, postes...')
def palmeira(x, z, h=6.5):
    segs = 10
    for i in range(segs):
        y = i * h / segs; r = .24 - .06 * i / segs
        cyl('palmeira_tronco', r, r * .93, h / segs * .92, x, y + h / segs / 2, z, seg=10)
        cyl('palmeira_tronco', r + .04, r + .04, .05, x, y + h / segs, z, seg=10)
    cyl('folha_palm', .28, .2, .8, x, h + .3, z, seg=10)
    for k in range(9):
        ang = k / 9 * 2 * PI + random.uniform(-.2, .2); L = random.uniform(2.6, 3.2)
        tb = bmesh.new(); prev = None; n = 8
        for s in range(n + 1):
            t = s / n; wdt = .55 * math.sin(t * PI) + .05
            px = t * L; py = .9 * math.sin(t * 1.6) - t * t * 1.6
            a = tb.verts.new((px, -wdt, py - .12 * wdt)); b = tb.verts.new((px, 0, py + .06)); c = tb.verts.new((px, wdt, py - .12 * wdt))
            if prev:
                tb.faces.new((prev[0], a, b, prev[1])); tb.faces.new((prev[1], b, c, prev[2]))
            prev = (a, b, c)
        M_ = Matrix.Translation(T(x, h + .5, z)) @ Matrix.Rotation(ang, 4, 'Z')
        put('folha_palm', tb, M_)

def arvore(x, z, s=1.0):
    cyl('tronco', .2 * s, .32 * s, 2.4 * s, x, 1.2 * s, z, seg=10)
    for dx, y, dz, r in ((0, 2.7, 0, 1.4), (.7, 2.4, .35, 1.0), (-.6, 2.5, -.35, 1.05), (.1, 3.4, -.2, .95), (-.3, 2.3, .6, .9)):
        sphere('folha', r * s, x + dx * s, y * s, z + dz * s, 1, .85, 1, sub=2, jitter=.18)

def poste(x, z):
    cyl('ferro', .2, .22, .5, x, .25, z, seg=12); cyl('ferro', .07, .1, 3.4, x, 1.9, z, seg=10)
    for s in (-1, 1):
        box('ferro', .9, .05, .05, x + s * .4, 3.6, z, rz=s * .15)
        X = x + s * .82
        cyl('ferro', .02, .17, .2, X, 3.55, z, seg=6, ry=PI / 4)
        box('luz', .26, .38, .26, X, 3.3, z); cyl('ferro', .2, .02, .22, X, 3.6, z, seg=4, ry=PI / 4)
    sphere('dourado', .08, x, 4.0, z)

def banco(x, z, ry=0.0):
    for k in range(4):
        X, Z = fwd(x, z, ry, 0, -.25 + k * .14); box('madeira', 2.4, .05, .11, X, .55, Z, ry)
    for k in range(3):
        X, Z = fwd(x, z, ry, 0, -.36); box('madeira', 2.4, .11, .04, X, .75 + k * .16, Z, ry, rx=-.12)
    for s in (-1, 1):
        X, Z = fwd(x, z, ry, s * 1.0, 0); box('ferro', .07, .55, .7, X, .28, Z, ry)
        X, Z = fwd(x, z, ry, s * 1.0, -.37); box('ferro', .07, .55, .05, X, .8, Z, ry)

def canteiro(x, z, w, d):
    box('granito', w + .3, .4, d + .3, x, .2, z, bevel=.04)
    box('grama', w, .05, d, x, .42, z)
    for _ in range(int(w * d * 1.2)):
        fx, fz = x + random.uniform(-w / 2 + .2, w / 2 - .2), z + random.uniform(-d / 2 + .2, d / 2 - .2)
        sphere(random.choice(['folha', 'folha', 'flor', 'flor2']), random.uniform(.18, .3), fx, .55, fz, 1, .7, 1, sub=1, jitter=.2)

for x, z in [(-6, 0), (16, -2), (-6, 16), (18, 14), (30, -16), (30, 20), (-10, -18), (-26, 8)]: palmeira(x, z, random.uniform(6, 7.5))
for i, (x, z) in enumerate([(-26, 14), (-26, 26), (-34, -22), (20, -17), (32, -20), (-8, 34), (12, 34), (34, 40), (-38, -33), (-24, -52), (0, -50)]): arvore(x, z, .9 + (i % 3) * .15)
for x, z in [(-11, -3), (19, -3), (-11, 16), (19, 16), (4, -4), (-11, 6), (19, 6), (4, 19)]: poste(x, z)
for x, z in [(0, -1), (8, -1)]: banco(x, z, PI)
for x, z in [(0, 15), (8, 15)]: banco(x, z)
for x, z in [(-8, 21), (16, 21), (-8.5, -4), (21, 1)]: canteiro(x, z, 3, 1.4)
# lixeiras e frades de pedra
for x, z in [(-2, -1.5), (10, -1.5), (-2, 15.5), (10, 15.5)]: cyl('ferro', .22, .25, .8, x, .4, z, seg=12)
for z in np.arange(-6.6, 7, 1.6): cyl('granito', .14, .18, .7, -14.0, .35, float(z) - 30, seg=8)
# banca de jornal
box('casa4', 2.6, 2.3, 1.8, -8, 1.15, 9, bevel=.04); box('barcas_azul', 3.2, .15, 2.4, -8, 2.45, 9, bevel=.04)
box('vidro', 2.2, 1.0, .05, -8, 1.5, 9.93)


# ---------------------------------------------------------------- referência do satélite: Cândido Mendes e Rua do Carmo
print('modelando Cândido Mendes...')
M('torre_vidro', 0x2a3340, rough=.15, metal=.5); M('torre_concreto', 0x5f6670, 'granito', 3)
BX, BZ, BW, BD, BH = -45, -10, 13, 13, 42
box('torre_concreto', BW, BH, BD, BX, BH / 2, BZ)
for px, pz, ry, L in fachadas(BX, BZ, BW, BD):
    X, Z = fwd(px, pz, ry, 0, .03); box('torre_vidro', L - 1, BH - 3, .06, X, BH / 2 + 1, Z, ry)
    for k in np.arange(-L / 2 + 1, L / 2 - .5, 1.5):
        X, Z = fwd(px, pz, ry, float(k), .1); box('torre_concreto', .18, BH - 3, .16, X, BH / 2 + 1, Z, ry)
    for yy in np.arange(3, BH, 3.2):
        X, Z = fwd(px, pz, ry, 0, .1); box('torre_concreto', L - 1, .25, .2, X, float(yy), Z, ry)
box('torre_concreto', BW + .6, 1.2, BD + .6, BX, BH + .6, BZ)
box('torre_concreto', 5, 3, 5, BX + 2, BH + 2.5, BZ - 2)
box('asfalto', 6, .04, 100, -56, .03, -10)
for x in (-53, -59): meiofio(x, -10, .3, 100)
for z in (-58, -50, 30, 38, 46, 54): arvore(-12.6, z, 1.25)
for z in (-58, -50, -42, 28, 36, 44): arvore(-23.4, z, 1.15)

# ---------------------------------------------------------------- morros de Niterói ao fundo
print('modelando morros...')
for i, (z, h, r) in enumerate([(-55, 16, 18), (-25, 11, 14), (5, 20, 16), (35, 13, 15), (60, 18, 17), (-80, 12, 15), (85, 14, 16)]):
    sphere('morro', r, 108 + (i % 2) * 8, -2, z, 1, h / r, 1.1, sub=3, jitter=.12)
sphere('morro_rocha', 9, 98, -2, -40, .8, 2.6, .8, sub=3, jitter=.06)   # pedra tipo pão de açúcar ao longe

# ---------------------------------------------------------------- UV planar por face e montagem
print('montando malhas...')
col = bpy.context.scene.collection
for name, bm in BM.items():
    if not bm.verts: continue
    m, tile = MATS[name]
    me = bpy.data.meshes.new(name)
    uv = bm.loops.layers.uv.new('UV')
    up = Vector((0, 0, 1))
    for f in bm.faces:
        n = f.normal
        t = up.cross(n)
        if t.length < 1e-3: t = Vector((1, 0, 0))
        t.normalize(); b = n.cross(t)
        for l in f.loops:
            p = l.vert.co; l[uv].uv = (p.dot(t) / tile, p.dot(b) / tile)
    bm.to_mesh(me); bm.free()
    me.materials.append(m)
    for p in me.polygons: p.use_smooth = name in ('folha', 'morro', 'morro_rocha', 'cupula', 'flor', 'flor2', 'agua')
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)

print('exportando', OUT)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88,
                          export_apply=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False)
for o in bpy.data.objects:
    if o.type == 'MESH': o.data.calc_loop_triangles()
print('triangulos', sum(len(o.data.loop_triangles) for o in bpy.data.objects if o.type == 'MESH'))

# ---------------------------------------------------------------- prévia (Cycles CPU)
if PREVIEW:
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .75, .95, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
    sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sun.data.energy = 4; sun.data.angle = .05
    sun.rotation_euler = (math.radians(50), 0, math.radians(35)); col.objects.link(sun)
    camd = bpy.data.cameras.new('c'); camd.lens = 24; cam = bpy.data.objects.new('c', camd); col.objects.link(cam); sc.camera = cam
    for i, (pos, tgt) in enumerate([((22, 14, 16), (-8, 1, -14)), ((-17, 3, 12), (-24, 5, -4)), ((26, 9, 2), (6, 3, -22))]):
        cam.location = T(*pos); d = T(*tgt) - T(*pos); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = PREVIEW.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
print('ok')
