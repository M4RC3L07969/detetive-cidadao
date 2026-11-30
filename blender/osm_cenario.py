"""Centro do Rio fiel à realidade, gerado a partir do OpenStreetMap (blender/osm/centro.json).

Roda sem GPU:
  blender -b --python blender/osm_cenario.py -- public/modelos/cenario.glb public/modelos/mapa.json [previa.png]

Escala 1:1 (metros). Origem em -22.90306, -43.17442 (Praça XV). No jogo: x = leste, z = sul.
No Blender: X = leste, Y = norte, Z = cima (o exportador glTF converte).
Dados © colaboradores do OpenStreetMap (ODbL).
"""
import bpy, bmesh, json, math, os, random, re, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

random.seed(15)
AQUI = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_GLB = argv[0] if argv else '/tmp/cenario.glb'
OUT_MAPA = argv[1] if len(argv) > 1 else '/tmp/mapa.json'
PREVIA = argv[2] if len(argv) > 2 else None

LAT0, LON0 = -22.90306, -43.17442
KX = math.cos(math.radians(LAT0)) * 111320.0
KY = 110540.0
RAIO = 560.0           # recorte do mapa (m): inclui a parada Colombo do VLT e a Confeitaria Colombo (~500 m)
# anexo do Castelo (coord. Blender, X leste, Y norte): Defensoria Pública, MPRJ e Ministério Público do Trabalho
ANEXO, ANEXO_R = (470.0, -530.0), 190.0
EXTENSAO = max(RAIO, math.hypot(*ANEXO) + ANEXO_R)   # até onde o mapa vai, contando o anexo

def fora_do_mapa(p):
    """quanto o ponto está fora do mapa (negativo = dentro): círculo principal + anexo do Castelo"""
    return min(math.hypot(p[0], p[1]) - RAIO, math.hypot(p[0] - ANEXO[0], p[1] - ANEXO[1]) - ANEXO_R)

def proj(p):
    """lat/lon -> (leste, norte) em metros."""
    return ((p['lon'] - LON0) * KX, (p['lat'] - LAT0) * KY)

bpy.ops.wm.read_factory_settings(use_empty=True)
DADOS = json.load(open(os.path.join(AQUI, 'osm', 'centro.json')))['elements']

# ================================================================ texturas (numpy)
def img(name, arr):
    h, w, _ = arr.shape
    im = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    return im

def amplia(g, n):
    """amplia uma grade s x s pra n x n com interpolação bilinear, repetindo nas bordas (textura tileável)."""
    s = g.shape[0]; c = np.arange(n) * s / n; i0 = np.floor(c).astype(int); f = c - i0; i1 = (i0 + 1) % s
    f = f * f * (3 - 2 * f)                       # suaviza a transição (smoothstep)
    lin = g[i0] * (1 - f)[:, None] + g[i1] * f[:, None]
    return lin[:, i0] * (1 - f)[None, :] + lin[:, i1] * f[None, :]

def ruido(n, oit=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o in range(oit):
        s = 2 ** (o + 2)
        out += amplia(r.random((s, s)), n) / 2 ** o
    out -= out.min(); return out / out.max()

def voronoi(n, cells, seed=1):
    r = np.random.default_rng(seed)
    pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells), indexing='ij'), -1) + r.random((cells, cells, 2))) / cells
    yy, xx = np.mgrid[0:n, 0:n] / n
    f1 = np.full((n, n), 9.0); f2 = np.full((n, n), 9.0); cid = np.zeros((n, n), int)
    for i in range(cells):
        for j in range(cells):
            px, py = pts[i, j]
            dx = np.abs(xx - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(yy - py); dy = np.minimum(dy, 1 - dy)
            d = np.sqrt(dx * dx + dy * dy); m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); cid = np.where(m, i * cells + j, cid); f1 = np.where(m, d, f1)
    return f1, f2, cid

def cinza(g): return np.repeat(np.clip(g, 0, 1)[..., None], 3, 2)

def t_pedra(n=512):
    """pedra miúda da calçada: grão fino (~5 cm) e uniforme, juntas finas, pouca variação de tom."""
    f1, f2, cid = voronoi(n, 60, 3)
    e = np.clip((f2 - f1) * n / 60 * 2.4, 0, 1) ** .5
    return cinza((.88 + np.random.default_rng(4).random(60 * 60)[cid] * .09) * (.68 + .32 * e))

def t_asfalto(n=256): return cinza(.55 + ruido(n, 4, 11) * .2 + np.random.default_rng(12).random((n, n)) * .16)
def t_reboco(n=256): return cinza(.9 + ruido(n, 5, 21) * .1)
def t_granito(n=256):
    r = np.random.default_rng(31).random((n, n))
    return cinza(.78 + ruido(n, 4, 32) * .12 + np.where(r > .93, -.35, 0))

def t_telha(n=512):
    yy, xx = np.mgrid[0:n, 0:n] / n
    u = (xx * 8) % 1; v = (yy * 6) % 1; tid = (np.floor(xx * 8) + np.floor(yy * 6) * 8).astype(int)
    return cinza((.62 + .38 * np.sin(u * np.pi) ** .7) * np.clip(v * 6, .35, 1) * (.85 + np.random.default_rng(41).random(48)[tid] * .3))

def t_grama(n=256): return cinza(.7 + ruido(n, 5, 72) * .2 + np.random.default_rng(71).random((n, n)) * .15)
def t_folha(n=256):
    f1, f2, cid = voronoi(n, 20, 61)
    return cinza(.55 + np.random.default_rng(62).random(400)[cid] * .45)

def t_fachada_colonial(n=256):
    """um vão (3 m) x um andar (3,2 m): reboco, janela alta com moldura de cantaria, caixilho e sacada."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy
    g = .92 + ruido(n, 4, 81) * .08
    cx = np.abs(xx - .5)
    jan = (cx < .17) & (yy > .14) & (yy < .78)
    mold = (cx < .21) & (yy > .1) & (yy < .84) & ~jan
    g = np.where(mold, .74, g)
    vid = .16 + (np.abs(xx - .5) < .012) * .25 + (np.abs(yy - .56) < .012) * .25
    g = np.where(jan, vid, g)
    g = np.where((cx < .25) & (yy > .07) & (yy < .1), .55, g)       # sacada
    g = np.where((yy < .03) | (yy > .97), .8, g)                       # friso entre andares
    return cinza(g)

def t_fachada_moderna(n=256):
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy
    vid = .5 + ruido(n, 3, 91) * .1 + (xx * .08)   # vidro claro (antes .22: os prédios modernos ficavam pretos no jogo)
    g = np.where((yy < .22) | (np.abs(xx - .5) > .44) | (np.abs(xx - .02) < .02), .92, vid)
    return cinza(g)

def t_fachada_pedra(n=256):
    """prédio de pedra clara anos 40 (como a PGE): blocos de pedra e janela retangular com moldura."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy
    g = .9 + ruido(n, 4, 95) * .06
    g = np.where((((yy * 4) % 1) < .03) | ((((xx * 2 + np.floor(yy * 4) * .5) % 1) < .015)), .8, g)   # juntas
    cx = np.abs(xx - .5); jan = (cx < .26) & (yy > .2) & (yy < .8)
    g = np.where((cx < .29) & (yy > .17) & (yy < .83) & ~jan, .97, g)
    g = np.where(jan, .2 + (np.abs(xx - .5) < .01) * .5 + (np.abs(yy - .6) < .01) * .5, g)
    return cinza(g)

CREME_PGE, BEGE_PGE, VIDRO_PGE = np.array([.95, .93, .88]), np.array([.90, .82, .72]), np.array([.46, .60, .58])
def t_fachada_pge(n=256):
    """PGE-RJ (fotos_wallace/pge, 2026): 1 vão x 2 andares. Pilastras brancas largas e contínuas, painéis de reboco bege
    entre elas, uma janela de caixilho branco por andar com vidro espelhado esverdeado, verga e peitoril brancos salientes."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = np.ones((n, n, 3)) * BEGE_PGE * (.96 + ruido(n, 4, 131) * .04)[..., None]
    for k in (0, 1):                                   # um andar por metade da imagem
        v = (yy - k * .5) * 2                          # 0..1 dentro do andar
        vao = (cx < .30) & (v > .26) & (v < .80)
        mold = (cx < .33) & (v > .22) & (v < .86) & ~vao
        caix = (cx > .275) | (np.abs(xx - .5) < .012) | (np.abs(v - .53) < .02) | (v < .29) | (v > .77)
        reflexo = VIDRO_PGE * (.75 + .35 * v)[..., None] * (.92 + ruido(n, 3, 133 + k) * .12)[..., None]
        g = np.where(mold[..., None], CREME_PGE, g)
        g = np.where(vao[..., None], np.where(caix[..., None], [.96, .96, .94], reflexo), g)
        g = np.where(((cx < .36) & (v > .86) & (v < .93))[..., None], CREME_PGE * .93, g)   # sombra sob a verga
        g = np.where(((cx < .36) & (v > .16) & (v < .22))[..., None], CREME_PGE * 1.02, g)  # peitoril saliente
    g = np.where((cx > .40)[..., None], CREME_PGE * (.98 + ruido(n, 3, 135) * .02)[..., None], g)   # pilastra branca larga
    g = np.where((cx > .395)[..., None] & (cx < .405)[..., None], CREME_PGE * .88, g)                # aresta da pilastra
    return np.clip(g, 0, 1)[::-1]   # a imagem do Blender começa pela linha de baixo

def t_pge_terreo(n=256):
    """térreo da PGE: parede de granito cinza em blocos, janela alta com grade de ferro preto vertical, luz quente por dentro."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    GR = np.array([.58, .58, .54])
    g = np.ones((n, n, 3)) * GR * (.9 + ruido(n, 4, 141) * .12)[..., None]
    g = np.where((((yy * 3) % 1) < .02)[..., None], g * .8, g)                          # juntas horizontais dos blocos
    vao = (cx < .32) & (yy > .22) & (yy < .88)
    mold = (cx < .36) & (yy > .18) & (yy < .92) & ~vao
    luz = np.array([.78, .62, .32]) * (.45 + .55 * yy)[..., None]
    barra = (((xx * 26) % 1) < .22) | (np.abs(yy - .55) < .012) | (np.abs(yy - .83) < .012)
    g = np.where(mold[..., None], GR * 1.08, g)
    g = np.where(vao[..., None], np.where(barra[..., None], [.05, .05, .05], luz), g)
    g = np.where(((cx < .3) & (yy > .04) & (yy < .13))[..., None], np.where((((xx * 26) % 1) < .35)[..., None], [.05, .05, .05], [.25, .24, .2]), g)   # respiro gradeado
    return np.clip(g, 0, 1)[::-1]

def t_lajes(n=256):
    """lajes retangulares de granito em fiadas desencontradas, tons claros e escuros alternados (calçada/praça)."""
    yy, xx = np.mgrid[0:n, 0:n] / n
    lin = np.floor(yy * 4); u = (xx * 2 + lin * .37) % 1; v = (yy * 4) % 1
    pid = (np.floor(xx * 2 + lin * .37) + lin * 5).astype(int) % 61
    junta = (u < .025) | (v < .04)
    tom = np.random.default_rng(55).random(61)[pid]
    base = np.where(tom > .62, .64, .78 + tom * .14)
    return cinza(np.where(junta, .4, base * (.94 + ruido(n, 4, 56) * .08)))

def t_loja(n=256):
    """térreo comercial (1 vão x 1 andar): porta de aço de enrolar fechada com lamelas, bandeira/letreiro em cima, soleira."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = np.ones((n, n, 3)) * np.array([.86, .82, .74]) * (.94 + ruido(n, 4, 151) * .06)[..., None]
    porta = (cx < .4) & (yy > .05) & (yy < .74)
    lam = .62 + (((yy * 36) % 1) < .12) * -.18 + ruido(n, 3, 152) * .05
    g = np.where(porta[..., None], lam[..., None] * np.array([.72, .74, .76]) * 1.3, g)
    g = np.where(((cx < .43) & (yy > .74) & (yy < .78))[..., None], [.3, .3, .3], g)        # caixa do enrolar
    g = np.where(((cx < .46) & (yy > .8) & (yy < .96))[..., None], [.18, .2, .23], g)       # letreiro escuro
    g = np.where(((cx < .38) & (yy > .84) & (yy < .92))[..., None], [.9, .88, .8], g)       # letras (faixa clara)
    g = np.where((yy < .05)[..., None], [.5, .5, .5], g)                                    # soleira
    return np.clip(g, 0, 1)[::-1]

def _convento_base(n, seed):
    return np.ones((n, n, 3)) * (.95 + ruido(n, 4, seed) * .05)[..., None]
VERDE_CONV, PEDRA_CONV = np.array([.13, .31, .31]), np.array([.64, .58, .46])   # portas verde-azulado, granito amarelado (fotos_wallace)

def t_convento_janela(n=256, arco=False):
    """andares de cima do Convento (foto referencias/convento-do-carmo): porta-janela verde de duas folhas, moldura de
    cantaria, sacada de ferro preto sobre consolos; no último andar a verga é curva (arco abatido)."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = _convento_base(n, 99 if arco else 97)
    topo = .74 + (np.sqrt(np.clip(1 - (cx / .14) ** 2, 0, 1)) * .05 if arco else 0)
    vao = (cx < .12) & (yy > .14) & (yy < topo)
    mold = (cx < .155) & (yy > .12) & (yy < topo + .04) & ~vao
    g = np.where(mold[..., None], PEDRA_CONV * 1.15, g)
    if arco:   # cornija curva por cima
        g = np.where(((cx < .19) & (yy > topo + .04) & (yy < topo + .075))[..., None], PEDRA_CONV, g)
    folha = (np.abs(xx - .5) < .01) | ((cx > .03) & (cx < .1) & ((((yy - .14) * 5) % 1) < .06))
    g = np.where(vao[..., None], np.where(folha[..., None], VERDE_CONV * .65, VERDE_CONV), g)
    ferro = (cx < .17) & (yy > .14) & (yy < .34) & ((((xx * 50) % 1) < .25) | (yy > .315) | (yy < .16))
    g = np.where(ferro[..., None], [.08, .08, .08], g)
    g = np.where(((cx < .18) & (yy > .1) & (yy < .14))[..., None], PEDRA_CONV * .9, g)   # laje da sacada
    return np.clip(g, 0, 1)[::-1]   # a imagem do Blender começa pela linha de baixo

def t_convento_porta(n=256):
    """térreo do Convento: porta alta verde de duas folhas com moldura de granito."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = _convento_base(n, 98)
    vao = (cx < .16) & (yy < .86)
    mold = (cx < .21) & (yy < .91) & ~vao
    tab = (np.abs(xx - .5) < .01) | ((cx > .03) & (cx < .13) & ((((yy * 4) % 1) < .05)))
    g = np.where(mold[..., None], PEDRA_CONV, g)
    g = np.where(vao[..., None], np.where(tab[..., None], VERDE_CONV * .7, VERDE_CONV), g)
    g = np.where(((yy < .3) & ~vao & ~mold)[..., None], g * (.82 + .18 * np.clip(yy / .3, 0, 1) + ruido(n, 3, 99) * .1)[..., None], g)   # umidade na base do reboco
    return np.clip(g, 0, 1)

BRANCO_PACO, PEDRA_PACO, VERDE_PACO = np.array([.96, .96, .94]), np.array([.72, .66, .55]), np.array([.12, .38, .36])

def t_paco_terreo(n=256):
    """térreo do Paço Imperial: parede branca, janela com grade escura e moldura larga de cantaria."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = np.ones((n, n, 3)) * BRANCO_PACO * (.95 + ruido(n, 4, 111) * .05)[..., None]
    vao = (cx < .19) & (yy > .16) & (yy < .7)
    mold = (cx < .25) & (yy > .12) & (yy < .75) & ~vao
    grade = ((((xx - .31) * 30) % 1) < .25) | ((((yy - .14) * 12) % 1) < .12)
    g = np.where(mold[..., None], PEDRA_PACO, g)
    g = np.where(vao[..., None], np.where(grade[..., None], [.08, .12, .12], [.2, .24, .26]), g)
    g = np.where((yy < .05)[..., None], PEDRA_PACO * .9, g)                  # embasamento de pedra
    return np.clip(g, 0, 1)[::-1]   # a imagem do Blender começa pela linha de baixo

def t_paco_alto(n=256):
    """andar nobre do Paço: porta-janela alta, moldura de pedra com cornija em cima e sacada de ferro verde."""
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy; cx = np.abs(xx - .5)
    g = np.ones((n, n, 3)) * BRANCO_PACO * (.95 + ruido(n, 4, 112) * .05)[..., None]
    vao = (cx < .18) & (yy > .1) & (yy < .7)
    mold = (cx < .23) & (yy > .07) & (yy < .74) & ~vao
    cornija = (cx < .28) & (yy > .74) & (yy < .81)
    caix = (np.abs(xx - .5) < .01) | (np.abs(yy - .55) < .01) | (cx > .165)
    g = np.where((mold | cornija)[..., None], PEDRA_PACO, g)
    g = np.where(vao[..., None], np.where(caix[..., None], [.85, .85, .8], [.22, .28, .3]), g)
    sacada = (cx < .25) & (yy > .05) & (yy < .26) & ((((xx * 40) % 1) < .3) | (yy > .23) | (yy < .08))
    g = np.where(sacada[..., None], VERDE_PACO, g)
    g = np.where((yy > .95)[..., None], PEDRA_PACO, g)                       # friso
    return np.clip(g, 0, 1)[::-1]   # a imagem do Blender começa pela linha de baixo

def t_parale(n=256):
    """paralelepípedo: fileiras de pedras retangulares desencontradas."""
    yy, xx = np.mgrid[0:n, 0:n] / n
    lin = np.floor(yy * 10); u = (xx * 6 + lin * .5) % 1; v = (yy * 10) % 1
    pid = (np.floor(xx * 6 + lin * .5) + lin * 7).astype(int) % 97
    junta = (u < .06) | (v < .1)
    g = np.where(junta, .45, .78 + np.random.default_rng(97).random(97)[pid] * .18 + ruido(n, 3, 98) * .06)
    return cinza(g)

def t_bloquete(n=256):
    """bloquete intertravado em espinha de peixe (90°), como nas fotos da Rua do Carmo: blocos 1:2 cinza-escuros, juntas finas.
    Uma textura = 2 m (16 unidades de 12,5 cm); o padrão repete a cada 4 unidades."""
    U = n // 16
    yy, xx = np.mgrid[0:n, 0:n]
    p, q = xx // U, yy // U; fx, fy = (xx % U) / U, (yy % U) / U
    m = (p - q) % 4
    # id do bloco: horizontal ocupa 2 colunas (m=0 e m=1), vertical ocupa 2 linhas (m=3 em baixo e m=2 em cima)
    bid = np.where(m == 0, p * 64 + q, np.where(m == 1, (p - 1) * 64 + q, np.where(m == 3, p * 64 + q + 4096, p * 64 + (q - 1) + 4096)))
    r = np.random.default_rng(81).random(8192)[bid % 8192]
    # juntas: borda externa de cada célula só quando o vizinho é de outro bloco
    pid = lambda P, Q: np.where((P - Q) % 4 == 0, P * 64 + Q, np.where((P - Q) % 4 == 1, (P - 1) * 64 + Q, np.where((P - Q) % 4 == 3, P * 64 + Q + 4096, P * 64 + (Q - 1) + 4096)))
    junta = np.zeros((n, n), bool); e = 1.6 / U
    junta |= (fx < e) & (pid(p - 1, q) != pid(p, q)); junta |= (fx > 1 - e) & (pid(p + 1, q) != pid(p, q))
    junta |= (fy < e) & (pid(p, q - 1) != pid(p, q)); junta |= (fy > 1 - e) & (pid(p, q + 1) != pid(p, q))
    g = np.where(junta, .3, .5 + (r - .5) * .1 + ruido(n, 4, 78) * .03)
    return cinza(g)

print('texturas...')
TEX = {k: img(k, f()) for k, f in dict(pedra=t_pedra, asfalto=t_asfalto, reboco=t_reboco, granito=t_granito, telha=t_telha,
       grama=t_grama, bloquete=t_bloquete, folha=t_folha, colonial=t_fachada_colonial, moderna=t_fachada_moderna, pedra_fachada=t_fachada_pedra, parale=t_parale, convento=t_convento_janela, convento_topo=lambda: t_convento_janela(arco=True), convento_terreo=t_convento_porta, fachada_pge=t_fachada_pge, pge_terreo=t_pge_terreo, lajes=t_lajes, loja=t_loja, paco_terreo=t_paco_terreo, paco_alto=t_paco_alto).items()}

# ================================================================ materiais
def lin(h):
    def c(v): v /= 255; return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return [c((h >> 16) & 255), c((h >> 8) & 255), c(h & 255), 1]

MATS, BM = {}, {}
def M(nome, cor, tex=None, rough=.85, metal=0.0, emit=None):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(cor); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = TEX[tex]
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        mx.inputs['A'].default_value = lin(cor)
        nt.links.new(t.outputs['Color'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    if emit is not None:
        b.inputs['Emission Color'].default_value = lin(emit); b.inputs['Emission Strength'].default_value = 1
    MATS[nome] = m; BM[nome] = bmesh.new()
    return nome

M('chao', 0xe6dccb, 'pedra'); M('calcada', 0xd6d3cc, 'lajes'); M('asfalto', 0x5a6170, 'asfalto', .95)
M('faixa', 0xf4f4f0, rough=.7); M('faixa_am', 0xf2d64b, rough=.7); M('grama', 0x5f9e45, 'grama', 1)
M('granito', 0xb3aea2, 'granito'); M('telha', 0xb4532c, 'telha'); M('telha_escura', 0x9a4a2a, 'telha')
M('laje', 0x8f8a84, 'granito'); M('tronco', 0x6b4a2b, 'reboco'); M('folha', 0x3f8f3f, 'folha', .9); M('folha2', 0x4f9a3a, 'folha', .9)
M('vidro_pge', 0x8fb8d0, rough=.08, metal=.25); M('ouro_pge', 0xc9a227, rough=.35, metal=.7); M('azul_pge', 0x1d5fa8, rough=.5)
M('trilho', 0x555b63, rough=.4, metal=.7); M('pge', 0xffffff, 'fachada_pge', .7); M('creme_pge', 0xf2eee4, 'reboco', .8); M('pge_terreo', 0xffffff, 'pge_terreo', .7); M('convento_topo', 0xffffff, 'convento_topo', .8); M('nicho', 0x2a2a2c, rough=.9); M('convento', 0xffffff, 'convento', .8); M('convento_terreo', 0xffffff, 'convento_terreo', .8); M('pedra_igreja', 0xbfb39d, 'granito', .8); M('paco_terreo', 0xffffff, 'paco_terreo', .8); M('paco_alto', 0xffffff, 'paco_alto', .8); M('ocre_paco', 0xa89a72, 'reboco', .85); M('paralelepipedo', 0x8f8a80, 'parale', .95); M('bloquete', 0xb9b6b2, 'bloquete', .95); M('vidro_escuro', 0x9db0c4, 'moderna', .25, .05)
CORES_COL = [0xf6f0e2, 0xf4a261, 0xe9c46a, 0xe76f51, 0xf6f1e9, 0x8ecae6, 0xffb4a2, 0xc9e4ca, 0xf7d6a0, 0xfbf8f1]
CORES_MOD = [0xe0dbd0, 0xbcc7d2, 0xeadfc8, 0xa8bbcf]   # mais claros (antes c9c4ba, 9aa3ad, d8cbb0, 7d8ea0)
for i, c in enumerate(CORES_COL): M(f'col{i}', c, 'colonial')
for i, c in enumerate(CORES_MOD): M(f'mod{i}', c, 'moderna', .4, .1)
LOJAS = [0xffffff, 0xd9e2d6, 0xe6d9c4, 0xc9ccd2]
for i, c in enumerate(LOJAS): M(f'loja{i}', c, 'loja', .75)
for i, c in enumerate(CORES_COL): M(f'colp{i}', c, 'reboco')   # paredes sem janela (empenas)

# ================================================================ geometria básica
def put(mat, bm_tmp):
    me = bpy.data.meshes.new('_t'); bm_tmp.to_mesh(me); bm_tmp.free(); BM[mat].from_mesh(me); bpy.data.meshes.remove(me)

UV_FIXO = {}   # face criada com uv explícito: guardado por material
def quad(mat, pts, uvs):
    """face com uv explícito. pts: lista de (x,y,z) blender."""
    bm = BM[mat]; uv = bm.loops.layers.uv.verify()
    vs = [bm.verts.new(p) for p in pts]
    try: f = bm.faces.new(vs)
    except ValueError: return
    for l, t in zip(f.loops, uvs): l[uv].uv = t

def cap(mat, aneis, z, escala_uv=4.0, flip=False):
    """polígono (com furos) triangulado na altura z, uv planar."""
    rings = [[Vector((x, y, 0)) for x, y in r] for r in aneis if len(r) >= 3]
    if not rings: return
    tris = tessellate_polygon(rings)
    flat = [p for r in rings for p in r]
    for a, b, c in tris:
        P = [flat[a], flat[b], flat[c]]
        # garante normal pra cima
        n = (P[1] - P[0]).cross(P[2] - P[0]).z
        if (n < 0) != flip: P = [P[0], P[2], P[1]]
        quad(mat, [(p.x, p.y, z) for p in P], [(p.x / escala_uv, p.y / escala_uv) for p in P])

def area(r):
    return .5 * sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))

def ccw(r): return r if area(r) > 0 else r[::-1]
def limpa(r):
    r = [p for i, p in enumerate(r) if i == 0 or math.dist(p, r[i - 1]) > .05]
    if len(r) > 1 and math.dist(r[0], r[-1]) < .05: r = r[:-1]
    return r

def desloca(anel, d):
    """contorno deslocado d metros pra fora (d < 0: pra dentro), pela bissetriz de cada canto."""
    r = ccw(anel); n = len(r); out = []
    for i in range(n):
        a, b, c = r[i - 1], r[i], r[(i + 1) % n]
        e1 = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized(); e2 = Vector((c[0] - b[0], c[1] - b[1], 0)).normalized()
        n1 = Vector((e1.y, -e1.x, 0)); n2 = Vector((e2.y, -e2.x, 0)); bis = n1 + n2
        k = d / max(.3, bis.length / 2) if bis.length > 1e-6 else d
        bis = bis.normalized() if bis.length > 1e-6 else n1
        out.append((b[0] + bis.x * k, b[1] + bis.y * k))
    return out

def paredes(mat, anel, z0, z1, vao=3.0, andar=3.2, fora=True):
    """paredes de um anel (anti-horário = normal pra fora). uv: 1 unidade = 1 vão x 1 andar."""
    r = ccw(anel) if fora else ccw(anel)[::-1]
    nand = max(1, round((z1 - z0) / andar))
    for i in range(len(r)):
        a, b = r[i], r[(i + 1) % len(r)]
        L = math.dist(a, b)
        if L < .05: continue
        nv = max(1, round(L / vao))
        quad(mat, [(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)],
             [(0, 0), (nv, 0), (nv, nand), (0, nand)])

def faixa_mitra(mat, pts, larg, z, uvesc=4.0):
    """polilinha com largura e juntas em ângulo (mitra): quads que dividem as arestas, sem sobreposição nem vão (curvas suaves).
    larg: largura única ou lista com a largura em cada ponto."""
    lw = list(larg) if isinstance(larg, (list, tuple)) else [larg] * len(pts)
    P, W = [], []
    for i, p in enumerate(pts):
        if i == 0 or math.dist(p, pts[i - 1]) > .01: P.append(Vector((*p, 0))); W.append(lw[i])
    if len(P) < 2: return
    nseg = []
    for i in range(len(P) - 1):
        d = P[i + 1] - P[i]; nseg.append(Vector((-d.y, d.x, 0)).normalized())
    E, D = [], []
    for i, p in enumerate(P):
        n = nseg[0] if i == 0 else nseg[-1] if i == len(P) - 1 else (nseg[i - 1] + nseg[i]).normalized()
        ref = nseg[min(i, len(nseg) - 1)]
        k = min(1.0 / max(.5, n.dot(ref)), 2.0)
        E.append(p - n * (W[i] / 2) * k); D.append(p + n * (W[i] / 2) * k)
    for i in range(len(P) - 1):
        Q = [E[i], E[i + 1], D[i + 1], D[i]]
        quad(mat, [(q.x, q.y, z) for q in Q], [(q.x / uvesc, q.y / uvesc) for q in Q])

def faixa(mat, pts, larg, z, uvesc=4.0):
    """polilinha com largura (quads por segmento + juntas)."""
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0))
        d = b - a
        if d.length < .01: continue
        n = Vector((-d.y, d.x, 0)).normalized() * larg / 2
        P = [a - n, b - n, b + n, a + n]
        quad(mat, [(p.x, p.y, z) for p in P], [(p.x / uvesc, p.y / uvesc) for p in P])
    for p in pts[1:-1]:   # junta redonda
        anel = [(p[0] + math.cos(t) * larg / 2, p[1] + math.sin(t) * larg / 2) for t in np.linspace(0, 2 * math.pi, 13)[:-1]]
        cap(mat, [anel], z - .006, uvesc)

def telhado_quatro_aguas(mat, anel, z, alt):
    """telhado aproximado: inset do contorno subindo (vira quatro águas em retângulos)."""
    bm = bmesh.new(); r = ccw(anel)
    vs = [bm.verts.new((x, y, z)) for x, y in r]
    try: f = bm.faces.new(vs)
    except ValueError: bm.free(); return False
    lado = min(math.dist(r[i], r[(i + 1) % len(r)]) for i in range(len(r)))
    larg = math.sqrt(abs(area(r)))
    esp = max(.6, min(larg * .45, 7))
    try:
        res = bmesh.ops.inset_region(bm, faces=[f], thickness=esp, depth=min(alt, esp * .55), use_even_offset=True)
    except Exception:
        bm.free(); return False
    # descarta se o inset virou do avesso (polígono côncavo/estreito demais)
    topo = [ff for ff in bm.faces if all(abs(v.co.z - (z + min(alt, esp * .55))) < 1e-3 for v in ff.verts)]
    for ff in topo:
        if ff.normal.z < .5: bm.free(); return False
    uv = bm.loops.layers.uv.verify(); up = Vector((0, 0, 1))
    for ff in bm.faces:
        n = ff.normal; t = up.cross(n)
        if t.length < 1e-3: t = Vector((1, 0, 0))
        t.normalize(); bb = n.cross(t)
        for l in ff.loops: l[uv].uv = (l.vert.co.dot(t) / 2.2, l.vert.co.dot(bb) / 2.2)
    put(mat, bm)
    return True

def caixa(mat, cx, cy, z, sx, sy, sz, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((cx, cy, z + sz / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops:
            p = l.vert.co; n = f.normal
            l[uv].uv = ((p.x if abs(n.x) < .5 else p.y) / 2, (p.z if abs(n.z) < .5 else p.y) / 2)
    put(mat, bm)

def esfera(mat, cx, cy, cz, r, sz=1.0, sub=1, jit=.15):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts: v.co *= 1 + random.uniform(-jit, jit); v.co.z *= sz
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x / 1.5, (l.vert.co.y + l.vert.co.z) / 1.5)
    put(mat, bm)

def cilindro(mat, cx, cy, z, r1, r2, h, seg=8):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, vec=(cx, cy, z + h / 2), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (math.atan2(l.vert.co.y - cy, l.vert.co.x - cx), l.vert.co.z)
    put(mat, bm)

# ================================================================ leitura do OSM
def aneis_de(e):
    """(externos, internos) de um way ou multipolygon, já projetados e juntando trechos."""
    if e['type'] == 'way':
        return [limpa([proj(p) for p in e['geometry']])], []
    ext, inn = [], []
    for papel, dest in (('outer', ext), ('inner', inn)):
        partes = [[proj(p) for p in m['geometry']] for m in e.get('members', []) if m.get('role') == papel and m.get('geometry')]
        while partes:
            cur = partes.pop(0)
            mudou = True
            while mudou and math.dist(cur[0], cur[-1]) > .5:
                mudou = False
                for i, q in enumerate(partes):
                    if math.dist(cur[-1], q[0]) < .5: cur += q[1:]; partes.pop(i); mudou = True; break
                    if math.dist(cur[-1], q[-1]) < .5: cur += q[::-1][1:]; partes.pop(i); mudou = True; break
            cur = limpa(cur)
            if len(cur) >= 3: dest.append(cur)
    return ext, inn

def num(v):
    """número de uma tag do OSM ('12', '12 m', '10;9' → primeiro valor); vazio ou estranho → 0"""
    m = re.search(r'-?\d+(?:[.,]\d+)?', str(v or ''))
    return float(m.group().replace(',', '.')) if m else 0.0

def centro(r): return (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
def dentro_raio(r, R=RAIO): return fora_do_mapa(centro(r)) < R - RAIO

def ponto_em(p, r):
    x, y = p; ok = False
    for i in range(len(r)):
        (x1, y1), (x2, y2) = r[i], r[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ok = not ok
    return ok

# ---------------------------------------------------------------- terra x mar (linha da costa)
print('costa...')
trechos = [[proj(p) for p in e['geometry']] for e in DADOS if e.get('tags', {}).get('natural') == 'coastline']
cadeias = []
while trechos:
    cur = trechos.pop(0); mudou = True
    while mudou:
        mudou = False
        for i, q in enumerate(trechos):
            if math.dist(cur[-1], q[0]) < 1: cur += q[1:]; trechos.pop(i); mudou = True; break
            if math.dist(q[-1], cur[0]) < 1: cur = q + cur[1:]; trechos.pop(i); mudou = True; break
    cadeias.append(cur)
costa = max(cadeias, key=len)
B = EXTENSAO + 200   # quadrado que fecha a costa (bem além do recorte e do anexo)
CANTOS = [(-B, -B), (B, -B), (B, B), (-B, B)]
def fecha(cadeia, sentido):
    """fecha a costa com cantos do quadrado, andando num sentido; devolve o anel."""
    import itertools
    a, z = cadeia[0], cadeia[-1]
    ang = lambda p: math.atan2(p[1], p[0])
    cs = sorted(CANTOS, key=ang)
    if sentido < 0: cs = cs[::-1]
    a0, z0 = ang(z), ang(a)
    def entre(c):
        t = ang(c)
        if sentido > 0: return (t - a0) % (2 * math.pi) < (z0 - a0) % (2 * math.pi)
        return (a0 - t) % (2 * math.pi) < (a0 - z0) % (2 * math.pi)
    ext = lambda p: (p[0] / max(abs(p[0]), abs(p[1]), 1e-6) * B, p[1] / max(abs(p[0]), abs(p[1]), 1e-6) * B)
    meio = sorted([c for c in cs if entre(c)], key=lambda c: ((ang(c) - a0) * sentido) % (2 * math.pi))
    return cadeia + [ext(z)] + meio + [ext(a)]
CONVENTO_REF = proj({'lat': -22.9031, 'lon': -43.1762})
terra = next(r for r in (fecha(costa, 1), fecha(costa, -1)) if ponto_em(CONVENTO_REF, r))
terra = limpa(terra)
# fosso do Chafariz do Mestre Valentim: o chafariz fica rebaixado (nível antigo do cais), cercado por mureta
FOSSO, FOSSO_FUNDO, CHAF_ANG, CHAF_C = None, -1.7, 0.0, None
_ch = next((e for e in DADOS if e['type'] == 'way' and e['id'] == 432943704), None)
if _ch:
    _r = limpa([proj(p) for p in _ch['geometry']])
    CHAF_C = centro(_r)
    _a, _b = max(((_r[i], _r[(i + 1) % len(_r)]) for i in range(len(_r))), key=lambda e: math.dist(*e))
    CHAF_ANG = math.atan2(_b[1] - _a[1], _b[0] - _a[0])
    _c, _s = math.cos(CHAF_ANG), math.sin(CHAF_ANG)
    FOSSO = [(CHAF_C[0] + _c * u - _s * v, CHAF_C[1] + _s * u + _c * v) for u, v in ((-10, -7.5), (10, -7.5), (10, 7.5), (-10, 7.5))]
cap('chao', [terra] + ([FOSSO] if FOSSO else []), 0.0, 3.0)
if FOSSO:
    cap('grama', [desloca(FOSSO, -1.2)], FOSSO_FUNDO + .02, 2)          # canteiro no fundo
    cap('chao', [FOSSO, desloca(FOSSO, -1.2)[::-1]], FOSSO_FUNDO, 3)    # calçada em volta do canteiro, lá embaixo
    paredes('granito', FOSSO, FOSSO_FUNDO, 0, 2, 1.7, fora=False)       # muro de pedra (visto de dentro do fosso)
    paredes('granito', desloca(FOSSO, .35), 0, .55, 2, .55)             # mureta, por fora
    paredes('granito', FOSSO, 0, .55, 2, .55, fora=False)               # mureta, por dentro
    cap('granito', [desloca(FOSSO, .35), FOSSO[::-1]], .55, 2)          # topo da mureta
# muro do cais ao longo da costa
for i in range(len(costa) - 1):
    a, b = costa[i], costa[i + 1]
    if max(math.hypot(*a), math.hypot(*b)) > B: continue
    L = math.dist(a, b)
    quad('granito', [(a[0], a[1], -2.5), (b[0], b[1], -2.5), (b[0], b[1], .25), (a[0], a[1], .25)], [(0, 0), (L / 2, 0), (L / 2, 1.4), (0, 1.4)])
    quad('granito', [(a[0], a[1], .25), (b[0], b[1], .25), (b[0], b[1], -2.5), (a[0], a[1], -2.5)], [(0, 0), (L / 2, 0), (L / 2, 1.4), (0, 1.4)])

# ---------------------------------------------------------------- áreas verdes e praças
print('áreas...')
for e in DADOS:
    t = e.get('tags', {})
    if e['type'] != 'way' or len(e.get('geometry', [])) < 4: continue
    r = limpa([proj(p) for p in e['geometry']])
    if not dentro_raio(r, RAIO + 80): continue
    if t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'flowerbed') or t.get('leisure') == 'pitch':
        cap('grama', [r], .035, 2)
    elif t.get('place') == 'square' or (t.get('highway') in ('pedestrian', 'footway') and t.get('area') == 'yes'):
        cap('calcada', [r], .02, 2.6)

# footprints que o OSM desenha maiores que o prédio real (conferido no satélite): corta no semiplano da borda real.
# id -> (ponto A, ponto B) em coord. do JOGO (x leste, z sul); fica o lado onde está o restante do prédio.
RECORTES = {460622007: ((-117.2, 121.1), (-75.5, 96.3))}   # Centro Candido Mendes: a esplanada de pedra entre ele e o Convento é aberta (~11 m)

# plantas que o OSM desenha diferentes do telhado real (conferido no satélite): id -> contorno completo, coord. do JOGO (x leste, z sul)
CONTORNOS = {
    # asa leste do Convento (Rua Primeiro de Março): o OSM passava ~6 m do telhado real no canto sudeste, "indo pra cima da pista"
    460622010: [(-80.9, 64.6), (-85.8, 58.2), (-73.6, 51.1), (-73.1, 50.8), (-42.4, 97.8), (-48.6, 104.4)],
}

def recorta(anel, a, b, fica):
    lado = lambda p: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    sgn = 1 if lado(fica) > 0 else -1
    out = []
    for i, p in enumerate(anel):
        q = anel[(i + 1) % len(anel)]; lp, lq = lado(p) * sgn, lado(q) * sgn
        if lp >= 0: out.append(p)
        if (lp >= 0) != (lq >= 0):
            t = lp / (lp - lq); out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


# ---------------------------------------------------------------- folga entre prédios e ruas
# O OSM não tem largura real das ruas (usamos uma padrão por tipo) e a planta dos prédios nem sempre bate com a imagem. Pra rua não
# entrar no prédio, a meia-largura em cada ponto = mín(padrão, distância até o prédio mais próximo - calçada), nunca abaixo do mínimo.
CALCADA_MIN, MEIA_LARG_MIN = 1.2, 1.6
def _aneis_predios():
    out = []
    for e in DADOS:
        t = e.get('tags', {})
        if 'building' not in t or t.get('building') in ('roof', 'construction') or t.get('location') == 'underground': continue
        ext, _ = aneis_de(e)
        ext = [r for r in ext if len(r) >= 3 and dentro_raio(r)]
        if not ext: continue
        if e['id'] in CONTORNOS: ext = [[(x, -z) for x, z in CONTORNOS[e['id']]]] + ext[1:]
        if e['id'] in RECORTES:
            _a, _b = RECORTES[e['id']]; _a, _b = (_a[0], -_a[1]), (_b[0], -_b[1])
            _longe = max(ext[0], key=lambda p: abs((_b[0] - _a[0]) * (p[1] - _a[1]) - (_b[1] - _a[1]) * (p[0] - _a[0])))
            ext = [r for r in (limpa(recorta(r, _a, _b, _longe)) for r in ext) if len(r) >= 3]
        out += [r for r in ext if abs(area(r)) > 15]
    return out
_ANEIS_PRED = _aneis_predios()
_GRADE_SEG, _GRADE_ANEL = {}, {}
for _i, _r in enumerate(_ANEIS_PRED):
    for _k in range(len(_r)):
        _a, _b = _r[_k], _r[(_k + 1) % len(_r)]
        for _cx in range(int((min(_a[0], _b[0]) - 12) // 20), int((max(_a[0], _b[0]) + 12) // 20) + 1):
            for _cy in range(int((min(_a[1], _b[1]) - 12) // 20), int((max(_a[1], _b[1]) + 12) // 20) + 1): _GRADE_SEG.setdefault((_cx, _cy), []).append((_a, _b))
    _xs, _ys = [q[0] for q in _r], [q[1] for q in _r]
    for _cx in range(int(min(_xs) // 20), int(max(_xs) // 20) + 1):
        for _cy in range(int(min(_ys) // 20), int(max(_ys) // 20) + 1): _GRADE_ANEL.setdefault((_cx, _cy), []).append(_i)
def _d_seg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) if L2 else 0
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
def folga_ate_predio(p):
    """distância do ponto à parede mais próxima (0 se estiver dentro de um prédio)."""
    c = (int(p[0] // 20), int(p[1] // 20))
    if any(ponto_em(p, _ANEIS_PRED[i]) for i in _GRADE_ANEL.get(c, ())): return 0.0
    return min((_d_seg(p, a, b) for a, b in _GRADE_SEG.get(c, ())), default=99.0)
def meias_larguras(pts, hw0, pino=None):
    """meia-largura por ponto: só reduz (nunca passa do padrão) e muda devagar ao longo da rua (borda sem serrilhado)."""
    h = [min(hw0, max(MEIA_LARG_MIN, folga_ate_predio(p) - CALCADA_MIN)) for p in pts]
    INCL = .2   # m de largura por m de rua
    for _ in range(2):
        for i in range(1, len(h)): h[i] = min(h[i], h[i - 1] + INCL * math.dist(pts[i], pts[i - 1]))
        for i in range(len(h) - 2, -1, -1): h[i] = min(h[i], h[i + 1] + INCL * math.dist(pts[i], pts[i + 1]))
    if pino: h = [hw0 if pino(p) else v for p, v in zip(pts, h)]   # trecho aprovado: largura padrão
    return h
def densifica(pts, passo=2.5):
    out = [pts[0]]
    for i in range(1, len(pts)):
        a, b = pts[i - 1], pts[i]; n = max(1, int(math.dist(a, b) / passo + .999))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out

# ---------------------------------------------------------------- ruas
print('ruas...')
LARG = {'trunk': 14, 'primary': 13, 'secondary': 11, 'tertiary': 9, 'residential': 7, 'unclassified': 7, 'service': 5, 'living_street': 6}
RUAS_DE_PEDRA = {'Rua do Carmo': .06, 'Rua 7 de Setembro': .068, 'Rua Sete de Setembro': .076}   # altura de cada rua: ruas de pedra que se cruzam não podem ficar coplanares (vira preto/pisca)   # em volta da PGE é tudo pedra, sem asfalto
def _raio_parede(p, n, maxd=14.0):
    """distância de p até a primeira parede de prédio andando na direção n (None se não achar)."""
    melhor = maxd + 1
    for a, b in _GRADE_SEG.get((int(p[0] // 20), int(p[1] // 20)), ()):
        ex, ey = b[0] - a[0], b[1] - a[1]; den = n[0] * ey - n[1] * ex
        if abs(den) < 1e-9: continue
        t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den; u = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / den
        if .01 < t < melhor and -.001 <= u <= 1.001: melhor = t
    return melhor if melhor <= maxd else None

def _pts_base(e):
    """pontos da via (coord. Blender) ou None se não entra no cenário; inclui a curva da agulha."""
    t = e.get('tags', {}); hw = t.get('highway')
    if e['type'] != 'way' or not hw or t.get('area') == 'yes': return None
    if t.get('tunnel') in ('yes', 'building_passage') or t.get('layer', '0').startswith('-') or t.get('bridge') == 'yes': return None
    pts = [proj(p) for p in e['geometry']]
    if not any(fora_do_mapa(p) < 60 for p in pts): return None
    if t.get('name') == 'Rua 7 de Setembro' and hw in LARG and len(pts) > 4 and math.dist(pts[0], (-144.74, -92.71)) < 1.5:
        # conversão à esquerda da Rua do Carmo pra Rua 7 de Setembro: no OSM é uma quina de ~83°; na rua real a pista se abre em ~45°
        # (agulha) e faz uma curva suave. Bézier cúbica: sai da pista de chegada da Carmo, 12 m antes do cruzamento, e entra na 7 de Setembro.
        P0, P3 = (-137.74, -103.09), pts[3]
        h = (-144.74 - P0[0], -92.71 - P0[1]); hl = math.hypot(*h); h = (h[0] / hl, h[1] / hl)             # sentido de marcha na Carmo
        w = (pts[3][0] - pts[2][0], pts[3][1] - pts[2][1]); wl = math.hypot(*w); w = (w[0] / wl, w[1] / wl)   # sentido da 7 de Setembro
        P1 = (P0[0] + h[0] * 7.0, P0[1] + h[1] * 7.0); P2 = (P3[0] - w[0] * 7.0, P3[1] - w[1] * 7.0)
        curva = []
        for k in range(13):
            u = k / 12; a, b, c, d = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u * u, u ** 3
            curva.append((a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1]))
        pts = curva + pts[4:]
    return pts

RUAS_FIXAS = {'Rua do Carmo', 'Rua 7 de Setembro', 'Rua Sete de Setembro'}   # geometria própria (agulha e curva): não recentralizar
def _simplifica(P, manter, tol=.2):
    """Douglas-Peucker que não tira os pontos marcados (pontas e cruzamentos): tira os pontos extras que a centralização criou."""
    def dp(a, b):
        if b <= a + 1: return []
        dmax, k = 0.0, -1
        for j in range(a + 1, b):
            d = _d_seg(P[j], P[a], P[b])
            if d > dmax: dmax, k = d, j
        fixos = [j for j in range(a + 1, b) if manter[j]]
        if fixos: k = fixos[0]
        elif dmax <= tol: return []
        return dp(a, k) + [k] + dp(k, b)
    keep = [0] + dp(0, len(P) - 1) + [len(P) - 1]
    return [P[j] for j in keep]

def _recentraliza_vias():
    """O eixo das ruas no OSM está deslocado alguns metros em relação aos prédios (conferido no satélite). Cada ponto vai pro meio do vão
    entre as paredes dos dois lados; cruzamentos (nós compartilhados) andam juntos, pela média, e os nós das ruas fixas não saem do lugar."""
    chave = lambda p: (round(p[0], 1), round(p[1], 1))
    vias = {}
    for e in DADOS:
        if e.get('tags', {}).get('highway') not in LARG: continue
        pts = _pts_base(e)
        if pts is None: continue
        fx = e.get('tags', {}).get('name') in RUAS_FIXAS
        vias[e['id']] = (pts if fx else densifica(pts, 3.0), fx)   # pontos a cada 3 m: trecho reto de 80 m com 2 nós também é medido
    pino = {chave(p) for pts, fixa in vias.values() if fixa for p in pts}
    medida = {}
    for i, (pts, fixa) in vias.items():
        vs = []
        for k, p in enumerate(pts):
            a, b = pts[max(0, k - 1)], pts[min(len(pts) - 1, k + 1)]; tx, ty = b[0] - a[0], b[1] - a[1]; L = math.hypot(tx, ty) or 1
            n = (-ty / L, tx / L); dl, dr = _raio_parede(p, n), _raio_parede(p, (-n[0], -n[1]))
            if fixa or dl is None or dr is None or dl + dr > 24: vs.append(None); continue
            sft = max(-3.5, min(3.5, (dl - dr) / 2)); vs.append((n[0] * sft, n[1] * sft))
        medida[i] = vs
    soma = {}
    for i, (pts, fixa) in vias.items():
        for p, v in zip(pts, medida[i]):
            if v is not None: acc = soma.setdefault(chave(p), [0.0, 0.0, 0]); acc[0] += v[0]; acc[1] += v[1]; acc[2] += 1
    uso = {}
    for pts, _ in vias.values():
        for p in pts: uso[chave(p)] = uso.get(chave(p), 0) + 1
    novo = {}
    for i, (pts, fixa) in vias.items():
        if fixa: continue
        V = []
        for p, v in zip(pts, medida[i]):
            k = chave(p)
            if k in pino: V.append((0.0, 0.0))
            elif k in soma: V.append((soma[k][0] / soma[k][2], soma[k][1] / soma[k][2]))
            else: V.append(v or (0.0, 0.0))
        fixo = [chave(p) in pino or uso[chave(p)] > 1 for p in pts]
        for _ in range(3):
            V = [V[k] if fixo[k] or k in (0, len(V) - 1) else ((V[k - 1][0] + 2 * V[k][0] + V[k + 1][0]) / 4, (V[k - 1][1] + 2 * V[k][1] + V[k + 1][1]) / 4) for k in range(len(V))]
        q = [(p[0] + v[0], p[1] + v[1]) for p, v in zip(pts, V)]
        novo[i] = _simplifica(q, [k in (0, len(q) - 1) or uso[chave(p)] > 1 for k, p in enumerate(pts)])
    return novo
_PTS_CENTRO = _recentraliza_vias()
print('vias recentralizadas:', len(_PTS_CENTRO))

RUAS = []
for e in DADOS:
    t = e.get('tags', {}); hw = t.get('highway')
    pts = _pts_base(e)
    if pts is None: continue
    if hw in LARG: pts = _PTS_CENTRO.get(e['id'], pts)
    if hw in LARG:
        w = num(t.get('width')) or LARG[hw]
        _pedra = t.get('name') in RUAS_DE_PEDRA
        _pino = (lambda p: math.dist(p, (-144.74, -92.71)) < 28) if t.get('name') in RUAS_FIXAS else None   # esquina da PGE (aprovada): largura padrão
        _hw = meias_larguras(pts, w / 2, _pino)                            # por ponto do OSM (vai pro mapa.json: curb e jogo)
        _P = densifica(pts); _H = meias_larguras(_P, w / 2, _pino)         # pontos extras: a largura muda aos poucos
        # bloquete de pedra (fotos e satélite) um degrau acima do asfalto; cada rua de pedra a uma altura (sem faces coplanares no cruzamento)
        if _pedra: faixa_mitra('bloquete', _P, [2 * h for h in _H], RUAS_DE_PEDRA[t['name']], 2.0)
        else: faixa_mitra('asfalto', _P, [2 * h for h in _H], .05 + (.012 if hw in ('primary', 'trunk') else 0))
        RUAS.append({'nome': t.get('name', ''), 'tipo': hw, 'larg': w, 'lw': [round(2 * h, 2) for h in _hw], 'mao_unica': t.get('oneway') == 'yes', 'pts': [[round(x, 2), round(-y, 2)] for x, y in pts]})
        if hw in ('primary', 'secondary', 'trunk') and t.get('oneway') != 'yes':
            # faixa amarela tracejada
            for i in range(len(pts) - 1):
                a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0)); d = b - a; L = d.length
                if L < .1: continue
                u = d / L; k = 0.0
                while k + 2.5 < L:
                    p, q = a + u * k, a + u * (k + 2.5); n = Vector((-u.y, u.x, 0)) * .1
                    P = [p - n, q - n, q + n, p + n]
                    quad('faixa_am', [(v.x, v.y, .085) for v in P], [(0, 0), (1, 0), (1, 1), (0, 1)])
                    k += 6
    elif hw in ('pedestrian', 'footway', 'steps', 'path', 'cycleway'):
        faixa('calcada', pts, 3.0 if hw != 'pedestrian' else 6.0, .02, 2.6)
        if t.get('name'): RUAS.append({'nome': t['name'], 'tipo': hw, 'larg': 3.0 if hw != 'pedestrian' else 6.0, 'mao_unica': False, 'pts': [[round(x, 2), round(-y, 2)] for x, y in pts]})
VLT = []
for e in DADOS:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('railway') == 'tram' and t.get('tunnel') != 'yes':
        pts = [proj(p) for p in e['geometry']]
        if not any(fora_do_mapa(p) < 60 for p in pts): continue
        VLT.append([[round(x, 2), round(-y, 2)] for x, y in pts])

# ---------------------------------------------------------------- prédios
print('prédios...')
PGE_QUINA, PGE_RAIO = (-151.6, -99.6), 7.0   # quina da PGE (coord. Blender) e raio da esquina curva
PGE_ESQUINA = None   # (centro, raio, normal pra fora, índices do arco no anel) — preenchido ao montar a PGE

def arredonda_quina(anel, alvo, R, n=10):
    """troca o vértice mais perto de `alvo` por um arco de raio R tangente às duas arestas (anel anti-horário)."""
    global PGE_ESQUINA
    r = ccw(list(anel)); i = min(range(len(r)), key=lambda k: math.dist(r[k], alvo))
    a, q, b = Vector((*r[i - 1], 0)), Vector((*r[i], 0)), Vector((*r[(i + 1) % len(r)], 0))
    u1, u2 = (a - q).normalized(), (b - q).normalized()
    meio = math.acos(max(-1, min(1, u1.dot(u2)))) / 2           # metade do ângulo interno
    t = R / math.tan(meio)                                       # distância da quina até os pontos de tangência
    p1, p2 = q + u1 * t, q + u2 * t
    c = q + (u1 + u2).normalized() * (R / math.sin(meio))       # centro do arco (pra dentro do prédio)
    a1, a2 = math.atan2(p1.y - c.y, p1.x - c.x), math.atan2(p2.y - c.y, p2.x - c.x)
    da = math.atan2(math.sin(a2 - a1), math.cos(a2 - a1))
    arco = [(c.x + R * math.cos(a1 + da * k / n), c.y + R * math.sin(a1 + da * k / n)) for k in range(n + 1)]
    fora = -(u1 + u2).normalized()
    PGE_ESQUINA = ((c.x, c.y), R, (fora.x, fora.y), arco)
    return r[:i] + arco + r[i + 1:]

ESPECIAIS = {   # id OSM -> ajustes (altura, estilo)
    460622007: dict(h=82, estilo='vidro'),          # Centro Candido Mendes (OSM sem altura)
    4514671: dict(h=13, estilo='paco'),              # Paço Imperial (fotos em referencias/paco-imperial)
    198746798: dict(h=20, estilo='igreja', cor=0),   # Igreja do Carmo
    6234845: dict(h=19, estilo='igreja', cor=0),     # Ordem Terceira do Carmo
    460622010: dict(h=14, estilo='convento'), 460622011: dict(h=14, estilo='convento'), 460622012: dict(h=14, estilo='convento'),
    432943704: dict(h=0, estilo='pular'),            # Chafariz: modelado à parte
    432943641: dict(h=13, estilo='colonial', cor=2),  # Arco do Teles (sobrado sobre o arco)
    193659993: dict(h=9, estilo='moderno', cor=1),   # Estação Praça XV
    372124213: dict(h=46, estilo='pge'),             # PGE-RJ, em frente ao Convento (OSM diz 12 m; a foto mostra ~14 andares)
}
PREDIOS, MARCOS = [], {}
_CHAF = next((centro(aneis_de(e)[0][0]) for e in DADOS if e['id'] == 432943704 and aneis_de(e)[0]), (60.0, 0.0))

def paco(r, h, fora):
    """Paço Imperial: 2 andares altos, pilastras ocre nos cantos e entre os corpos, cornija, e o torreão central
    na fachada que dá pra Praça XV (a mais voltada pro chafariz)."""
    T = 6.2   # altura do térreo
    paredes('paco_terreo', r, 0, T, vao=3.6, andar=T, fora=fora)
    paredes('paco_alto', r, T, h, vao=3.6, andar=h - T, fora=fora)
    if not fora: return
    paredes('ocre_paco', desloca(r, .12), h - .7, h, 4, .7)          # cornija
    paredes('ocre_paco', desloca(r, .06), T - .25, T + .05, 4, .3)    # friso entre os andares
    paredes('granito', desloca(r, .08), 0, .6, 2, .6)                # embasamento
    rr = ccw(r); lados = []   # lados = trechos seguidos com a mesma direção (o OSM quebra a fachada em pedaços)
    for i in range(len(rr)):
        a, b = rr[i], rr[(i + 1) % len(rr)]; L = math.dist(a, b)
        if L < 1: continue
        caixa('ocre_paco', a[0], a[1], 0, 1.1, 1.1, h, math.atan2(b[1] - a[1], b[0] - a[0]))   # pilastra no canto
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)   # normal pra fora (anel anti-horário)
        if lados and lados[-1][2][0] * n[0] + lados[-1][2][1] * n[1] > .97: lados[-1][1] = b
        else: lados.append([a, b, n])
    melhor = None
    for a, b, (nx, ny) in lados:
        L = math.dist(a, b)
        if L < 20: continue
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dc = math.hypot(_CHAF[0] - m[0], _CHAF[1] - m[1]) or 1
        olha = (nx * (_CHAF[0] - m[0]) + ny * (_CHAF[1] - m[1])) / dc
        if melhor is None or olha > melhor[0]: melhor = (olha, a, b, L, math.atan2(b[1] - a[1], b[0] - a[0]), nx, ny)
    if not melhor: return
    _, a, b, L, ang, nx, ny = melhor
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    W, D, HT = 13.0, 9.0, h + 5.5                                   # torreão: 3 vãos, sobe um andar acima do telhado
    for k in (-W / 2, W / 2):                                          # pilastras do torreão
        caixa('ocre_paco', m[0] + ux * k + nx * .35, m[1] + uy * k + ny * .35, 0, 1.3, 1.0, HT, ang)
    c = (m[0] - nx * (D / 2 - .3), m[1] - ny * (D / 2 - .3))
    tor = [(c[0] + ux * sx * W / 2 + nx * sy * D / 2, c[1] + uy * sx * W / 2 + ny * sy * D / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    paredes('paco_terreo', tor, 0, T, vao=4.3, andar=T)
    paredes('paco_alto', tor, T, HT, vao=4.3, andar=(HT - T) / 2)
    paredes('ocre_paco', desloca(tor, .15), HT - .7, HT, 4, .7)
    paredes('ocre_paco', desloca(tor, .08), T - .25, T + .05, 4, .3)
    # portada central: moldura de cantaria com colunas e vão escuro
    px, py = m[0] + nx * .25, m[1] + ny * .25
    caixa('granito', px, py, 0, 4.2, .5, 5.6, ang)
    caixa('nicho', px + nx * .05, py + ny * .05, 0, 2.6, .5, 4.6, ang)
    for k in (-1.75, 1.75):
        caixa('granito', px + ux * k + nx * .2, py + uy * k + ny * .2, 0, .55, .55, 5.0, ang)
    caixa('granito', px + nx * .3, py + ny * .3, 5.3, 4.8, .5, .6, ang)   # frontão
    cap('telha', [tor], HT + .3, 3)
    telhado_quatro_aguas('telha', tor, HT + .3, 2.6)
for e in DADOS:
    t = e.get('tags', {})
    if 'building' not in t or t.get('building') in ('roof', 'construction') or t.get('location') == 'underground': continue
    ext, inn = aneis_de(e)
    ext = [r for r in ext if len(r) >= 3 and dentro_raio(r)]
    if not ext: continue
    if e['id'] in CONTORNOS:
        ext = [[(x, -z) for x, z in CONTORNOS[e['id']]]] + ext[1:]
    if e['id'] in RECORTES:
        _a, _b = RECORTES[e['id']]; _a, _b = (_a[0], -_a[1]), (_b[0], -_b[1])
        _longe = max(ext[0], key=lambda p: abs((_b[0] - _a[0]) * (p[1] - _a[1]) - (_b[1] - _a[1]) * (p[0] - _a[0])))   # vértice mais afastado da linha = lado que fica
        ext = [limpa(recorta(r, _a, _b, _longe)) for r in ext]; ext = [r for r in ext if len(r) >= 3]
        if not ext: continue
    esp = ESPECIAIS.get(e['id'], {})
    if esp.get('estilo') == 'pular':
        MARCOS[t.get('name', str(e['id']))] = centro(ext[0]); continue
    h = esp.get('h') or num(t.get('height')) or num(t.get('building:levels')) * 3.2
    if not h:
        a = abs(area(ext[0])); h = 9.5 if a < 200 else 12 if a < 800 else 16
    h = min(h, 120)
    estilo = esp.get('estilo') or ('moderno' if h > 22 else 'colonial')
    if estilo == 'pge':   # esquina curva da Rua do Carmo com a Sete de Setembro (fotos em referencias/pge)
        ext = [arredonda_quina(ext[0], PGE_QUINA, PGE_RAIO)] + ext[1:]
    rnd = random.Random(e['id'])
    nome = t.get('name')
    if nome: MARCOS[nome] = centro(ext[0])
    for r in ext + inn:
        fora = r in ext
        if estilo == 'pge':
            GAL = 5.5
            paredes('pge', r, GAL, h - 3.0, vao=3.0, andar=6.4, fora=fora)
            paredes('creme_pge', r, h - 3.0, h, 4, 3.0, fora=fora)        # ático liso (onde vai o letreiro)
            if fora:
                for z0, dz, d in ((h - 3.4, .45, .35), (h - .5, .5, .25)):   # coroamento escalonado (o telhado fecha com o parapeito)
                    paredes('creme_pge', desloca(r, d), z0, z0 + dz, 4, dz)
            if fora:
                dentro_r = desloca(r, -2.2)
                if PGE_ESQUINA:   # no arco da esquina a parede do térreo quase não recua (a entrada fica encostada no prédio)
                    rasa = desloca(r, -.25); no_arco = {(round(p[0], 3), round(p[1], 3)) for p in PGE_ESQUINA[3]}
                    dentro_r = [rasa[i] if (round(p[0], 3), round(p[1], 3)) in no_arco else dentro_r[i] for i, p in enumerate(ccw(r))]
                paredes('pge_terreo', dentro_r, 0, GAL, vao=4.2, andar=GAL)              # térreo recuado: granito com janelas gradeadas (fotos_wallace)
                cap('granito', [ccw(r), ccw(dentro_r)[::-1]], GAL, 2, flip=True)      # forro da galeria
                paredes('granito', desloca(r, .12), GAL, GAL + .7, 2, .7)             # cornija sobre a galeria
                rr = ccw(r)
                for i in range(len(rr)):                                             # pilares de granito
                    a, b = rr[i], rr[(i + 1) % len(rr)]; L = math.dist(a, b)
                    if L < 2.5: continue                                             # no arco da esquina fica a entrada
                    for k in np.arange(0, L, 4.2):
                        q = (a[0] + (b[0] - a[0]) * k / L, a[1] + (b[1] - a[1]) * k / L)
                        caixa('granito', q[0], q[1], 0, .9, .9, GAL, math.atan2(b[1] - a[1], b[0] - a[0]))
            if fora and PGE_ESQUINA:
                (cx, cy), R, (nx, ny), arco = PGE_ESQUINA
                for j in range(len(arco) - 1):                                   # janelões do arco: vidro azulado, montantes brancos
                    a, b = arco[j], arco[j + 1]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                    d = math.dist(a, b); ang = math.atan2(b[1] - a[1], b[0] - a[0])
                    o = ((m[0] - cx) / R * .1, (m[1] - cy) / R * .1)
                    caixa('vidro_pge', m[0] + o[0], m[1] + o[1], GAL + .7, d * .86, .06, h - 3.4 - GAL - .7, ang)
                    caixa('creme_pge', a[0] + o[0], a[1] + o[1], GAL + .7, .22, .22, h - 3.4 - GAL - .7, ang)
                for z in np.arange(GAL + 3.9, h - 3.4, 3.2):                     # faixas entre os andares, acompanhando a curva
                    for j in range(len(arco) - 1):
                        a, b = arco[j], arco[j + 1]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                        caixa('creme_pge', m[0] + (m[0] - cx) / R * .14, m[1] + (m[1] - cy) / R * .14, z - .45, math.dist(a, b) + .08, .3, 1.0, math.atan2(b[1] - a[1], b[0] - a[0]))   # peitoril creme grosso: uma janela por andar
                # torre da esquina: sobe acima do telhado, com coroamento e o brasão do Estado virado pra esquina
                cilindro('creme_pge', cx, cy, h - 3.0, R + .15, R + .15, 5.6, 24)
                cilindro('creme_pge', cx, cy, h + 2.6, R + .45, R + .45, .45, 24)
                cilindro('creme_pge', cx, cy, h + 3.05, R - .4, R - .6, .6, 24)
                bx, by, ang = cx + nx * (R + .25), cy + ny * (R + .25), math.atan2(ny, nx) + math.pi / 2
                # brasão grande na torre (como na foto): escudo azul com moldura dourada e coroa, abaixo do coroamento
                caixa('creme_pge', bx - nx * .05, by - ny * .05, h - 2.4, 3.8, .2, 4.4, ang)       # medalhão creme saliente
                caixa('ouro_pge', bx + nx * .1, by + ny * .1, h - 2.0, 3.0, .12, 3.4, ang)          # moldura dourada
                caixa('azul_pge', bx + nx * .17, by + ny * .17, h - 1.75, 2.4, .1, 2.6, ang)        # escudo
                caixa('ouro_pge', bx + nx * .23, by + ny * .23, h - .9, .5, .06, .9, ang)           # figura central
                esfera('ouro_pge', bx + nx * .2, by + ny * .2, h + 1.6, .55, .7, 1, 0)               # coroa
            continue
        if estilo == 'paco':
            paco(r, h, fora); continue
        if estilo == 'vidro': mat = 'vidro_escuro'
        elif estilo == 'moderno': mat = f"mod{esp.get('cor', rnd.randrange(len(CORES_MOD)))}"
        elif estilo == 'igreja': mat = 'pedra_igreja'      # igrejas do Carmo: cantaria, sem grade de janelas
        elif estilo == 'convento': mat = 'convento'
        else: mat = f"col{esp.get('cor', rnd.randrange(len(CORES_COL)))}"
        if estilo == 'convento':
            paredes('convento_terreo', r, 0, 4.2, vao=3.6, andar=4.2, fora=fora)
            meio = 4.2 + (h - 4.2) / 2
            paredes('convento', r, 4.2, meio, vao=3.6, andar=meio - 4.2, fora=fora)
            paredes('convento_topo', r, meio, h, vao=3.6, andar=h - meio, fora=fora)
            if fora:
                for z0, dz, d in ((4.0, .3, .1), (meio - .15, .3, .1), (h - .45, .45, .2)):   # faixas de cantaria e beiral
                    paredes('granito', desloca(r, d), z0, z0 + dz, 3, dz)
                rr = ccw(r)
                for i in range(len(rr)):                                                       # cunhais de pedra nos cantos
                    a, b, c = rr[i - 1], rr[i], rr[(i + 1) % len(rr)]
                    v1 = math.atan2(b[1] - a[1], b[0] - a[0]); v2 = math.atan2(c[1] - b[1], c[0] - b[0])
                    if abs(math.atan2(math.sin(v2 - v1), math.cos(v2 - v1))) > .5:
                        caixa('granito', b[0], b[1], 0, .95, .95, h - .3, (v1 + v2) / 2)
        elif estilo in ('colonial', 'moderno') and not esp and h >= 8:   # térreo comercial: porta de aço, letreiro; marquise nos altos
            T = 3.8
            paredes(f'loja{rnd.randrange(len(LOJAS))}', r, 0, T, vao=3.6, andar=T, fora=fora)
            paredes(mat, r, T, h, vao=3.0, andar=3.2 if estilo == 'colonial' else 3.4, fora=fora)
            if fora and estilo == 'moderno' and h > 20:
                paredes('laje', desloca(r, 1.3), T, T + .3, 4, .3)
        else:
            paredes(mat, r, 0, h, vao=3.0 if estilo != 'vidro' else 1.6, andar=3.2 if estilo in ('colonial', 'igreja') else 3.4, fora=fora)
        if estilo in ('colonial', 'igreja', 'convento'):
            paredes('granito', desloca(r, .05 if fora else -.05), 0, .9, vao=2, andar=.9, fora=fora)   # embasamento, fora do plano da parede
    # cobertura
    if estilo == 'paco':
        cap('telha', ext + inn, h + .5, 3)
        for r in ext: telhado_quatro_aguas('telha', r, h + .5, 3.2)
    elif estilo in ('colonial', 'igreja', 'convento') and not inn and len(ext) == 1 and telhado_quatro_aguas('telha' if rnd.random() < .7 else 'telha_escura', ext[0], h, 3.0):
        pass
    else:
        cap('laje' if estilo != 'colonial' else 'telha', ext + inn, h, 3)
        if estilo == 'pge':   # parapeito uniforme em todo o contorno: face de fora, de dentro e topo (visto de cima não fica "aberto")
            for r in ext:
                paredes('laje', r, h, h + 1.0, 4, 1); paredes('laje', desloca(r, -.3), h, h + 1.0, 4, 1, fora=False)
                cap('laje', [ccw(r), ccw(desloca(r, -.3))[::-1]], h + 1.0, 3)
        elif estilo != 'colonial':   # platibanda
            for r in ext: paredes('laje', r, h, h + 1.0, 4, 1)
    PREDIOS.append({'id': e['id'], 'nome': nome or '', 'h': round(h, 1), 'aneis': [[[round(x, 2), round(-y, 2)] for x, y in r] for r in ext]})

# ---------------------------------------------------------------- árvores
print('árvores...')
ARV = []
# árvore não pode ficar na rua, no trilho do VLT nem colada em prédio (o OSM tem algumas em cima do asfalto)
_VIAS_ARV = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street'}
_SEGS_ARV = []
for r in RUAS:
    if r['tipo'] in _VIAS_ARV:
        P = [(x, -z) for x, z in r['pts']]
        _SEGS_ARV += [(P[i], P[i + 1], r['larg'] / 2 + 1.0) for i in range(len(P) - 1)]
for v in VLT:
    P = [(x, -z) for x, z in v]
    _SEGS_ARV += [(P[i], P[i + 1], 2.6) for i in range(len(P) - 1)]
def _dseg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) if L2 else 0
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
def lugar_de_arvore(p):
    return not any(_dseg(p, a, b) < folga for a, b, folga in _SEGS_ARV)
_PREDIOS_ARV = []
for e in DADOS:
    if 'building' in e.get('tags', {}):
        for r in aneis_de(e)[0]:
            if len(r) >= 3 and dentro_raio(r, RAIO + 40): _PREDIOS_ARV.append(r)
removidas = 0
for e in DADOS:
    if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree':
        x, y = proj(e)
        if fora_do_mapa((x, y)) > 30: continue
        if not lugar_de_arvore((x, y)) or any(ponto_em((x, y), r) for r in _PREDIOS_ARV): removidas += 1; continue
        s = random.uniform(.85, 1.3)
        cilindro('tronco', x, y, 0, .22 * s, .16 * s, 3 * s)
        for dx, dy, dz, r in ((0, 0, 3.6, 1.9), (.9, .4, 3.2, 1.3), (-.8, -.5, 3.3, 1.35), (.2, -.3, 4.5, 1.2)):
            esfera(random.choice(['folha', 'folha2']), x + dx * s, y + dy * s, dz * s, r * s, .85, 1, .2)
        ARV.append([round(x, 2), round(-y, 2)])

print('árvores fora do lugar (rua/trilho/prédio) puladas:', removidas)

# ---------------------------------------------------------------- Chafariz do Mestre Valentim (modelado)
if 'Chafariz da Pirâmide' in MARCOS:
    cx, cy = CHAF_C or MARCOS['Chafariz da Pirâmide']; z0 = FOSSO_FUNDO if FOSSO else 0.0; A = CHAF_ANG
    # torre de granito com nicho em arco, cornija e coroamento piramidal (Mestre Valentim, 1789)
    caixa('granito', cx, cy, z0, 6.4, 6.4, .7, A)
    caixa('granito', cx, cy, z0 + .7, 4.6, 4.6, 4.2, A)
    for d in range(4):
        r = A + d * math.pi / 2
        caixa('nicho', cx + math.cos(r) * 2.31, cy + math.sin(r) * 2.31, z0 + 1.2, 1.3, .1, 2.4, r + math.pi / 2)   # nichos
        caixa('granito', cx + math.cos(r) * 2.36, cy + math.sin(r) * 2.36, z0 + 3.55, 1.9, .2, .35, r + math.pi / 2)
    caixa('granito', cx, cy, z0 + 4.9, 5.3, 5.3, .45, A)
    caixa('granito', cx, cy, z0 + 5.35, 4.0, 4.0, 2.0, A)
    caixa('granito', cx, cy, z0 + 7.35, 4.5, 4.5, .35, A)
    cilindro('granito', cx, cy, z0 + 7.7, 2.9, 0, 4.4, seg=4)
    esfera('granito', cx, cy, z0 + 12.4, .45, 1, 2, 0)
    MARCOS['Chafariz da Pirâmide'] = (cx, cy)
    # colisão: o fosso inteiro (com a mureta)
    anel_col = desloca(FOSSO, .35) if FOSSO else [(cx - 3, cy - 3), (cx + 3, cy - 3), (cx + 3, cy + 3), (cx - 3, cy + 3)]
    PREDIOS.append({'id': 432943704, 'nome': 'Chafariz da Pirâmide', 'h': .6, 'aneis': [[[round(x, 2), round(-y, 2)] for x, y in anel_col]]})

# ---------------------------------------------------------------- detalhes (VLT, ruas, mobiliário, igrejas)
exec(open(os.path.join(AQUI, 'detalhes.py'), encoding='utf-8').read())

# ================================================================ marcos pro jogo
def porta_da_esquina(afast=3.0):
    """entrada da PGE: no meio do arco da esquina (como nas fotos), olhando pra fora."""
    if not PGE_ESQUINA: return None
    (cx, cy), R, (nx, ny), _ = PGE_ESQUINA
    p = (cx + nx * R, cy + ny * R); q = (p[0] + nx * afast, p[1] + ny * afast)
    return {'x': round(q[0], 2), 'z': round(-q[1], 2), 'fx': round(p[0] + nx * .15, 2), 'fz': round(-(p[1] + ny * .15), 2), 'ry': round(math.atan2(nx, -ny), 3)}

def mais_perto_da_rua(nome_predio, nome_rua=None, alvo=None, afast=3.0):
    """ponto na fachada do prédio voltada pra uma rua (ou pra um ponto alvo), afastado pra fora."""
    pr = next((p for p in PREDIOS if p['nome'] == nome_predio), None)
    if not pr: return None
    anel = [(x, -z) for x, z in pr['aneis'][0]]
    if alvo is None:
        rua = [(x, -z) for r in RUAS if r['nome'] == nome_rua for x, z in r['pts']]
        if not rua: return None
    melhor = None
    for i in range(len(anel)):
        a, b = Vector((*anel[i], 0)), Vector((*anel[(i + 1) % len(anel)], 0))
        for k in np.linspace(.15, .85, 8):
            p = a.lerp(b, float(k))
            d = math.dist(p.xy, alvo) if alvo else min(math.dist(p.xy, q) for q in rua)
            if melhor is None or d < melhor[0]:
                n = Vector((b.y - a.y, -(b.x - a.x), 0)).normalized()
                if area(anel) < 0: n = -n
                melhor = (d, p, n)
    _, p, n = melhor
    q = p + n * afast
    ry = math.atan2(n.x, -n.y)      # rotação Y no jogo pra placa olhar pra fora
    return {'x': round(q.x, 2), 'z': round(-q.y, 2), 'fx': round(p.x + n.x * .15, 2), 'fz': round(-(p.y + n.y * .15), 2), 'ry': round(ry, 3)}

chaf = MARCOS.get('Chafariz da Pirâmide', (0, 0))
pontos = {
    'convento': mais_perto_da_rua('Antigo Convento de Nossa Senhora do Carmo', 'Rua Primeiro de Março', afast=2.5),
    'igreja': mais_perto_da_rua('Igreja de Nossa Senhora do Monte do Carmo', 'Rua Primeiro de Março'),
    'pge': porta_da_esquina() or mais_perto_da_rua('Procuradoria Geral do Estado do Rio de Janeiro', 'Rua do Carmo'),
    'pge_carmo': mais_perto_da_rua('Procuradoria Geral do Estado do Rio de Janeiro', 'Rua do Carmo'),   # porta do meio da fachada
    'paco': mais_perto_da_rua('Paço Imperial', alvo=chaf, afast=4),
    'arco': mais_perto_da_rua('Arco do Teles', alvo=chaf, afast=3),
    'barcas': mais_perto_da_rua('Estação Praça XV', alvo=chaf, afast=5),
    'tiradentes': mais_perto_da_rua('Palácio Tiradentes', 'Rua Primeiro de Março'),
    'chafariz': {'x': round(chaf[0], 2), 'z': round(-chaf[1], 2)},
}
if PGE_LATERAL: pontos['pge_lateral'] = PGE_LATERAL
def porta_do_orgao(trecho_nome, rua, reserva):
    """porta de um órgão no anexo do Castelo: pelo nome do prédio no OSM; sem prédio com nome, no ponto do endereço"""
    pr = next((p for p in PREDIOS if trecho_nome.lower() in (p['nome'] or '').lower()), None)
    pt = mais_perto_da_rua(pr['nome'], rua) if pr else None
    return pt or {'x': reserva[0], 'z': reserva[1]}
# endereços conferidos no Nominatim (OSM): Av. Marechal Câmara 314 e 350/370, Av. Churchill 94 — coord. do jogo (x leste, z sul)
pontos['defensoria'] = porta_do_orgao('Defensoria', 'Avenida Marechal Câmara', (496, 555))
pontos['mprj'] = porta_do_orgao('Ministério Público do Estado', 'Avenida Marechal Câmara', (524, 503))
pontos['mpt'] = porta_do_orgao('Ministério Público do Trabalho', 'Avenida Churchill', (413, 545))
pontos['mpf'] = porta_do_orgao('Ministério Público Federal', 'Rua México', (300, 330))
mapa = {'origem': [LAT0, LON0], 'raio': RAIO, 'anexos': [[ANEXO[0], -ANEXO[1], ANEXO_R]], 'terra': [[round(x, 2), round(-y, 2)] for x, y in terra],
        'predios': PREDIOS, 'pisos': PISOS, 'ruas': RUAS, 'vlt': VLT, 'arvores': ARV, 'pontos': pontos,
        'creditos': 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)'}
def _modulo(nome):
    """carrega um script auxiliar (sinalizacao.py, praca_granito.py) num espaço de nomes próprio"""
    ns = {'__name__': nome}
    exec(open(os.path.join(AQUI, nome + '.py'), encoding='utf-8').read(), ns)
    return ns
mapa.update(_modulo('sinalizacao')['sinalizacao'](RUAS, VLT, DET, proj, fora_do_mapa))
mapa['pracaGranito'] = _modulo('praca_granito')['granito'](mapa)[0]   # granito da Praça XV até o meio-fio
json.dump(mapa, open(OUT_MAPA, 'w'), ensure_ascii=False, separators=(',', ':'))
print('pontos', json.dumps(pontos, ensure_ascii=False))

# ================================================================ montagem e exportação
print('montando...')
col = bpy.context.scene.collection
for nome, bm in BM.items():
    if not bm.verts: continue
    me = bpy.data.meshes.new(nome); bm.normal_update(); bm.to_mesh(me); bm.free()
    me.materials.append(MATS[nome])
    for p in me.polygons: p.use_smooth = nome.startswith('folha')
    ob = bpy.data.objects.new(nome, me); col.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88,
                          export_apply=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False)
tri = 0
for o in col.objects:
    o.data.calc_loop_triangles(); tri += len(o.data.loop_triangles)
print('prédios', len(PREDIOS), 'ruas', len(RUAS), 'árvores', len(ARV), 'triângulos', tri)

if PREVIA:
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    w = bpy.data.worlds.new('w'); sc.world = w
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .75, .95, 1)
    mar = bpy.data.meshes.new('mar'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=EXTENSAO * 2.2); bm.to_mesh(mar)
    om = bpy.data.objects.new('mar', mar); om.location.z = -.6; col.objects.link(om)
    mm = bpy.data.materials.new('mar'); mm.use_nodes = True; mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = lin(0x2a7fb5); mar.materials.append(mm)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 4; sol.rotation_euler = (math.radians(45), 0, math.radians(30)); col.objects.link(sol)
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); col.objects.link(cam); sc.camera = cam
    vistas = [((-260, -220, 300), (-20, 30, 0), 30), ((pontos['convento']['x'] + 25, -pontos['convento']['z'] - 30, 9), (pontos['convento']['x'] - 10, -pontos['convento']['z'] + 15, 8), 24),
              ((chaf[0] - 50, chaf[1] - 40, 14), (chaf[0] + 20, chaf[1] + 30, 4), 24)]
    for i, (pos, alvo, lente) in enumerate(vistas):
        cd.lens = lente; cam.location = pos
        cam.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = PREVIA.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
print('ok')
