# Faixas de pedestre e semáforos nas posições reais do OSM, em coordenadas do jogo (x leste, z = -norte).
# Python puro (não precisa do Blender): o jogo desenha as faixas e acende os semáforos a partir disto.
#   uso avulso: python3 blender/sinalizacao.py public/modelos/mapa.json   (atualiza o arquivo)
#   no osm_cenario.py: mapa.update(sinalizacao(RUAS, VLT, DET, proj))
import json, math, os, sys

VIAS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified'}


def _no_seg(p, a, b):
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2)) if L2 else 0
    q = (ax + t * dx, ay + t * dy)
    return math.dist(p, q), q


def sinalizacao(ruas, vlt, det, proj, raio=330):
    # raio: número (círculo) ou função fora(p) do osm_cenario (mapa com anexo); fora(p) > 0 = fora do mapa
    fora = raio if callable(raio) else (lambda p: math.hypot(*p) - raio)
    segs = []
    for r in ruas:
        if r['tipo'] not in VIAS: continue
        pts = [(x, -z) for x, z in r['pts']]
        segs += [(pts[i], pts[i + 1], r['larg']) for i in range(len(pts) - 1) if math.dist(pts[i], pts[i + 1]) > .1]
    trilhos = [[(x, -z) for x, z in v] for v in vlt]

    def rua_perto(p, maxd):
        melhor = None
        for a, b, larg in segs:
            d, q = _no_seg(p, a, b)
            if d < maxd and (melhor is None or d < melhor[0]): melhor = (d, q, a, b, larg)
        return melhor

    def no_trilho(p, folga=2.8):
        return any(_no_seg(p, P[i], P[i + 1])[0] < folga for P in trilhos for i in range(len(P) - 1))

    # fase do semáforo pela orientação da rua: ruas "leste-oeste" num tempo, "norte-sul" no outro
    fase = lambda ang: 0 if abs(math.cos(ang)) >= abs(math.sin(ang)) else 1

    sinais_osm = [proj(e) for e in det if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'traffic_signals']
    faixas, semaforos = [], []
    for e in det:
        if e['type'] != 'node' or e.get('tags', {}).get('highway') != 'crossing': continue
        r = rua_perto(proj(e), 8)
        if not r: continue
        _, q, a, b, larg = r
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        controlada = any(math.dist(q, s) < 25 for s in sinais_osm) or e['tags'].get('crossing') == 'traffic_signals'
        # rumo no jogo: atan2(dx, dz) com z = -norte
        faixas.append({'x': round(q[0], 2), 'z': round(-q[1], 2), 'rumo': round(math.atan2(math.cos(ang), -math.sin(ang)), 4),
                       'larg': larg, 'fase': fase(ang) if controlada else -1})
    for p in sinais_osm:
        r = rua_perto(p, 15)
        if not r: continue
        _, q, a, b, larg = r; ang = math.atan2(b[1] - a[1], b[0] - a[0])
        p = (q[0] - math.sin(ang) * (larg / 2 + .6), q[1] + math.cos(ang) * (larg / 2 + .6))
        if no_trilho(p): continue
        # mesma geometria do poste do detalhes.py (luzes viradas pra +norte)
        semaforos.append({'x': round(p[0], 2), 'z': round(-(p[1] + .19), 2), 'fase': fase(ang)})
    # paradas do VLT (o OSM marca a parada em cima do trilho)
    paradas = [[round(x, 2), round(-y, 2)] for x, y in (proj(e) for e in det if e['type'] == 'node' and e.get('tags', {}).get('railway') == 'tram_stop')]
    # plataformas do VLT: eixo mais comprido (pontas = entradas, onde ficam as catracas)
    plataformas = []
    for e in det:
        t = e.get('tags', {})
        if e['type'] != 'way' or not (t.get('railway') == 'platform' or t.get('public_transport') == 'platform') or not e.get('geometry'): continue
        P = [proj(p) for p in e['geometry']]
        if min(fora(p) for p in P) > 0: continue
        n = len(P); fechado = n >= 4 and math.dist(P[0], P[-1]) < .5
        segs = [(P[i], P[(i + 1) % n]) for i in range(n if fechado else n - 1)]
        a, b = max(segs, key=lambda s: math.dist(*s)) if fechado else (P[0], P[-1])
        if fechado:   # eixo passa pelo meio do polígono: desloca o lado mais comprido até o centro
            cx, cy = sum(p[0] for p in P) / n, sum(p[1] for p in P) / n
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            a, b = (a[0] + cx - mx, a[1] + cy - my), (b[0] + cx - mx, b[1] + cy - my)
        plataformas.append({'a': [round(a[0], 2), round(-a[1], 2)], 'b': [round(b[0], 2), round(-b[1], 2)]})
    return {'faixas': faixas, 'semaforos': semaforos, 'paradasVlt': paradas, 'plataformasVlt': plataformas}


if __name__ == '__main__':
    aqui = os.path.dirname(os.path.abspath(__file__))
    LAT0, LON0 = -22.90306, -43.17442
    KX, KY = math.cos(math.radians(LAT0)) * 111320.0, 110540.0
    proj = lambda p: ((p['lon'] - LON0) * KX, (p['lat'] - LAT0) * KY)
    caminho = sys.argv[1]
    mapa = json.load(open(caminho))
    det = json.load(open(os.path.join(aqui, 'osm', 'detalhes.json')))['elements']
    mapa.update(sinalizacao(mapa['ruas'], mapa['vlt'], det, proj, mapa['raio']))
    json.dump(mapa, open(caminho, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(mapa['faixas']), 'faixas,', len(mapa['semaforos']), 'semáforos,', sum(f['fase'] >= 0 for f in mapa['faixas']), 'faixas com sinal')
