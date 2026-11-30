"""Baixa fotos do Mapillary que olham para cada marco da Praça XV.
Uso: python3 capturar_mapillary.py [lugar ...]   (token em ~/.mapillary_token; nunca imprimido)
Saída: referencias/praca_xv/<lugar>/<id>.jpg + indice.json"""
import json, math, os, re, subprocess, sys, time, urllib.parse, urllib.request

LAT0, LON0 = -22.90306, -43.17442
M_LAT = 111320.0
M_LON = M_LAT * math.cos(math.radians(LAT0))
# (x leste, z sul) em metros, os mesmos pontos de public/modelos/mapa.json
LUGARES = {
    'convento': (-47, 81), 'igreja_carmo': (-90, 16), 'pge': (-151, 99), 'pge_carmo': (-144, 107), 'pge_lateral': (-161, 102),
    'paco_imperial': (47, 17), 'arco_do_teles': (-2, -44), 'chafariz': (57, -39), 'barcas': (177, -77),
    'alerj_tiradentes': (16, 104), 'agulha_carmo': (-141, 97),
}
RAIO, DMIN, DMAX, TOL, MAX_FOTOS = 100, 12, 90, 45, 8
MAX_POR_SEQ, MAX_POR_ANO = 2, 3
FOCO = {'pge', 'pge_carmo', 'pge_lateral', 'convento', 'igreja_carmo', 'agulha_carmo'}   # prioridade do projeto: mais fotos, limites folgados
FOCO_FOTOS, FOCO_SEQ, FOCO_ANO = 16, 3, 8
AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, 'referencias', 'praca_xv')
TOKEN = open(os.path.expanduser('~/.mapillary_token')).read().strip()

def get(url):
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Authorization': 'OAuth ' + TOKEN}), timeout=40) as r:
                return r.read()
        except Exception:
            time.sleep(2 * (t + 1))
    raise RuntimeError('falha ao baixar ' + url.split('?')[0])

def de_tunel(jpg):
    """fotos de túnel (dashcam, luz de sódio) têm dominante amarelo-esverdeada: azul muito abaixo do vermelho"""
    out = subprocess.run(['convert', 'jpg:-', '-resize', '1x1!', 'txt:-'], input=jpg, capture_output=True).stdout.decode()
    r, g, b = map(float, re.search(r'\(([\d.]+),([\d.]+),([\d.]+)', out).groups())
    return b < 0.6 * r and g > 0.9 * r

def buscar(x, z):
    lat, lon = LAT0 - z / M_LAT, LON0 + x / M_LON
    dl, dn = RAIO / M_LAT, RAIO / M_LON
    q = dict(bbox=f'{lon-dn},{lat-dl},{lon+dn},{lat+dl}', limit=2000,
             fields='id,sequence,thumb_2048_url,compass_angle,captured_at,computed_geometry,is_pano')
    return json.loads(get('https://graph.mapillary.com/images?' + urllib.parse.urlencode(q))).get('data', [])

def escolher(fotos, x, z, max_seq=MAX_POR_SEQ, max_ano=MAX_POR_ANO, max_fotos=MAX_FOTOS):
    boas = []
    for f in fotos:
        if f.get('is_pano') or 'computed_geometry' not in f or 'thumb_2048_url' not in f:
            continue
        lon, lat = f['computed_geometry']['coordinates']
        fx, fz = (lon - LON0) * M_LON, -(lat - LAT0) * M_LAT
        dx, dz = x - fx, z - fz
        d = math.hypot(dx, dz)
        rumo = math.degrees(math.atan2(dx, -dz)) % 360  # 0 = norte (-z), 90 = leste
        erro = abs((f['compass_angle'] - rumo + 180) % 360 - 180)
        if DMIN <= d <= DMAX and erro <= TOL:
            boas.append((erro + d / 4 - f['captured_at'] / 3e11, f, d, erro))
    boas.sort(key=lambda b: b[0])
    # diversidade: poucas fotos por sequência/ano e ângulos/distâncias espalhados (a recência só desempata)
    esc, seq, ano = [], {}, {}
    for b in boas:
        f = b[1]; a = time.gmtime(f['captured_at'] / 1000).tm_year
        if seq.get(f.get('sequence'), 0) >= max_seq or ano.get(a, 0) >= max_ano:
            continue
        if any(abs(b[2] - e[2]) < 6 and abs(b[3] - e[3]) < 5 and abs(f['compass_angle'] - e[1]['compass_angle']) < 8 for e in esc):
            continue
        esc.append(b); seq[f.get('sequence')] = seq.get(f.get('sequence'), 0) + 1; ano[a] = ano.get(a, 0) + 1
    return esc[:max_fotos * 2]

for nome in (sys.argv[1:] or LUGARES):
    x, z = LUGARES[nome]
    pasta = os.path.join(SAIDA, nome); os.makedirs(pasta, exist_ok=True)
    foco = nome in FOCO
    maxf = FOCO_FOTOS if foco else MAX_FOTOS
    sel = escolher(buscar(x, z), x, z, FOCO_SEQ if foco else MAX_POR_SEQ, FOCO_ANO if foco else MAX_POR_ANO, maxf)
    indice = []
    for _, f, d, erro in sel:
        if len(indice) >= maxf:
            break
        jpg = get(f['thumb_2048_url'])
        if de_tunel(jpg):
            continue
        open(os.path.join(pasta, f['id'] + '.jpg'), 'wb').write(jpg)
        indice.append(dict(id=f['id'], dist_m=round(d), erro_rumo=round(erro), data=time.strftime('%Y-%m', time.gmtime(f['captured_at'] / 1000))))
    json.dump(indice, open(os.path.join(pasta, 'indice.json'), 'w'), indent=1)
    print(f'{nome}: {len(indice)} fotos')
