# Baixa do OpenStreetMap (Overpass) os dois arquivos que o osm_cenario.py usa, num raio em volta do Convento.
#   centro.json   prédios, ruas, trilhos, uso do solo, praças, costa e árvores
#   detalhes.json mobiliário e sinalização: bancos, faixas, semáforos, pontos, plataformas, grades
# Uso: python3 blender/baixar_osm.py [raio_em_metros]   (padrão 520; guarda cópia dos antigos em osm/anterior/)
import json, os, shutil, sys, time, urllib.parse, urllib.request

LAT0, LON0 = -22.90306, -43.17442
# centro do anexo do Castelo (≈ 470 m a leste e 530 m ao sul do Convento) e raio com folga
ANEXO_LAT, ANEXO_LON, ANEXO_R = -22.90786, -43.16984, 260
AQUI = os.path.dirname(os.path.abspath(__file__))
OSM = os.path.join(AQUI, 'osm')
SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']

def consulta(corpo: str) -> dict:
    q = f'[out:json][timeout:240];({corpo});out geom;'
    dados = urllib.parse.urlencode({'data': q}).encode()
    erro = None
    for url in SERVIDORES:
        for tentativa in range(3):
            try:
                req = urllib.request.Request(url, data=dados, headers={'User-Agent': 'detetive-cidadao-cenario/1.0'})
                with urllib.request.urlopen(req, timeout=300) as r:
                    return json.load(r)
            except Exception as e:   # servidor ocupado: espera e tenta de novo / tenta o outro
                erro = e; time.sleep(10 * (tentativa + 1))
    raise SystemExit(f'Overpass não respondeu: {erro}')

def main():
    R = int(sys.argv[1]) if len(sys.argv) > 1 else 520
    a = f'(around:{R},{LAT0},{LON0})'
    # anexo do Castelo (Defensoria, MPRJ, MPT): mesmas consultas num segundo círculo
    b = f'(around:{ANEXO_R},{ANEXO_LAT},{ANEXO_LON})'
    centro = ''.join(f'{t}{area}[{k}];' for area in (a, b) for t, k in [
        ('way', 'building'), ('relation', 'building'), ('way', 'highway'), ('way', 'railway'), ('way', 'landuse'),
        ('way', 'leisure'), ('way', 'amenity'), ('relation', 'amenity'), ('way', 'tourism'), ('relation', 'tourism'),
        ('way', 'historic'), ('relation', 'historic'), ('way', 'man_made'), ('way', 'place'), ('way', 'public_transport'),
        ('way', 'natural'), ('way', '"area:highway"')]) + f'node{a}[natural=tree];node{b}[natural=tree];'
    detalhes = ''.join(f'node{area}[{k}];' for area in (a, b) for k in ('amenity', 'highway', 'public_transport', 'tourism', 'historic', 'barrier', 'railway')) + \
        ''.join(f'way{area}[footway~"^(crossing|sidewalk)$"];way{area}[barrier];way{area}[railway=platform];way{area}[public_transport=platform];' for area in (a, b))
    os.makedirs(os.path.join(OSM, 'anterior'), exist_ok=True)
    for nome, corpo in (('centro', centro), ('detalhes', detalhes)):
        destino = os.path.join(OSM, f'{nome}.json')
        if os.path.exists(destino): shutil.copy(destino, os.path.join(OSM, 'anterior', f'{nome}.json'))
        j = consulta(corpo)
        json.dump(j, open(destino, 'w'), ensure_ascii=False)
        print(nome, len(j['elements']), 'elementos')

if __name__ == '__main__':
    main()
