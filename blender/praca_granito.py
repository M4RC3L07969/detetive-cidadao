# Área de granito da Praça XV: preenche (flood fill) o espaço livre a partir do centro da praça até bater
# em rua, prédio, trilho do VLT ou mar. Salva no mapa.json como faixas por linha (cel de 1 m).
#   uso: python3 blender/praca_granito.py public/modelos/mapa.json
import json, math, sys
from collections import deque

VIAS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street'}

def dentro(x, z, a):
    c = False; j = len(a) - 1
    for i in range(len(a)):
        xi, zi = a[i]; xj, zj = a[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c

def dseg(px, pz, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; L = dx * dx + dz * dz or 1
    t = max(0, min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L))
    return math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz)

def granito(m, cel=1.0, caixa=(-40, 215, -140, 70)):
    x0, x1, z0, z1 = caixa
    perto = lambda ax, az, bx, bz, folga: not (max(ax, bx) < x0 - folga or min(ax, bx) > x1 + folga or max(az, bz) < z0 - folga or min(az, bz) > z1 + folga)
    # barreira: ruas de carro e ruas de pedestre com nome (Assembleia, Dom Manuel...), menos as que fazem parte da praça
    barreira = lambda r: r['tipo'] in VIAS or (r['nome'] and not any(k in r['nome'] for k in ('Agache', 'Orla', 'Praça')))
    segs = [(r['pts'][i], r['pts'][i + 1], r['larg'] / 2 + 0.4) for r in m['ruas'] if barreira(r) for i in range(len(r['pts']) - 1)
            if perto(*r['pts'][i], *r['pts'][i + 1], 20)]
    segs += [(v[i], v[i + 1], 2.2) for v in m['vlt'] for i in range(len(v) - 1) if perto(*v[i], *v[i + 1], 20)]
    predios = [p['aneis'][0] for p in m['predios'] if any(x0 - 30 < x < x1 + 30 and z0 - 30 < z < z1 + 30 for x, z in p['aneis'][0])]
    def livre(x, z):
        if not dentro(x, z, m['terra']): return False
        if any(dentro(x, z, a) for a in predios): return False
        return not any(dseg(x, z, a, b) < w for a, b, w in segs)
    nx, nz = int((x1 - x0) / cel), int((z1 - z0) / cel)
    p = m['pontos']; c, b = p['chafariz'], p['barcas']
    ini = (int((b['x'] + (c['x'] - b['x']) * .47 - x0) / cel), int((b['z'] + (c['z'] - b['z']) * .47 + 6 - z0) / cel))
    visto = set([ini]); fila = deque([ini]); ok = set()
    while fila:
        i, k = fila.popleft()
        if not livre(x0 + (i + .5) * cel, z0 + (k + .5) * cel): continue
        ok.add((i, k))
        for di, dk in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (i + di, k + dk)
            if 0 <= n[0] < nx and 0 <= n[1] < nz and n not in visto: visto.add(n); fila.append(n)
    # abertura morfológica (erode + dilata): some com faixas de até ~4 m (calçadas entre ruas) que vazam entre ruas
    viz = [(di, dk) for di in range(-2, 3) for dk in range(-2, 3)]
    erod = {c for c in ok if all((c[0] + di, c[1] + dk) in ok for di, dk in viz)}
    ok = {(c[0] + di, c[1] + dk) for c in erod for di, dk in viz} & ok
    linhas = []
    for k in range(nz):
        runs, i = [], 0
        while i < nx:
            if (i, k) in ok:
                j = i
                while (j + 1, k) in ok: j += 1
                runs.append([i, j + 1]); i = j + 1
            else: i += 1
        if runs: linhas.append([k, runs])
    return {'cel': cel, 'x0': x0, 'z0': z0, 'linhas': linhas}, len(ok)

if __name__ == '__main__':
    caminho = sys.argv[1]; m = json.load(open(caminho))
    g, n = granito(m)
    m['pracaGranito'] = g
    json.dump(m, open(caminho, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(n, 'm² de granito')
