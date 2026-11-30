// Mapa real do Centro (gerado do OpenStreetMap por blender/osm_cenario.py): colisão, ruas e pontos de referência.
// Coordenadas do jogo em metros: x = leste, z = sul. Dados © colaboradores do OpenStreetMap (ODbL).
import { modelo } from './motor';
import type { TelaCarregamento } from './carregamento';

export type P2 = [number, number];

export interface Rua { nome: string; tipo: string; larg: number; mao_unica: boolean; pts: P2[] }
export interface Ponto { x: number; z: number; fx?: number; fz?: number; ry?: number }
export interface MapaJson {
  raio: number;
  /** círculos extras do mapa [x, z, raio] (ex.: anexo do Castelo com a Defensoria e os Ministérios Públicos) */
  anexos?: [number, number, number][];
  terra: P2[];
  predios: { id: number; nome: string; h: number; aneis: P2[][] }[];
  /** superfícies elevadas onde dá pra subir (degraus, plataformas) */
  pisos?: { h: number; anel: P2[] }[];
  ruas: Rua[];
  vlt: P2[][];
  arvores: P2[];
  pontos: Record<'convento' | 'igreja' | 'pge' | 'paco' | 'arco' | 'barcas' | 'tiradentes' | 'chafariz', Ponto> & { pge_lateral?: Ponto; pge_carmo?: Ponto; defensoria?: Ponto; mprj?: Ponto; mpt?: Ponto; mpf?: Ponto };
  creditos: string;
  /** faixas de pedestre e semáforos (blender/sinalizacao.py) */
  faixas?: import('./sinalizacao').FaixaJson[];
  semaforos?: import('./sinalizacao').SemaforoJson[];
  /** paradas do VLT [x, z] */
  paradasVlt?: P2[];
  /** plataformas do VLT: eixo de ponta a ponta */
  plataformasVlt?: { a: P2; b: P2 }[];
  /** piso de granito da Praça XV (blender/praca_granito.py): faixas por linha, células de `cel` m */
  pracaGranito?: { cel: number; x0: number; z0: number; linhas: [number, [number, number][]][] };
}

export const VIAS_DE_CARRO = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);

function dentroPoligono(x: number, z: number, anel: P2[]): boolean {
  let ok = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, zi] = anel[i]!, [xj, zj] = anel[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ok = !ok;
  }
  return ok;
}

/** distância de um ponto a um segmento */
function distSeg(x: number, z: number, [ax, az]: P2, [bx, bz]: P2): number {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
  return Math.hypot(x - (ax + t * dx), z - (az + t * dz));
}

export class Mapa {
  private grade = new Map<string, P2[][]>();
  /** trechos de pista (asfalto de via de carro e leito do VLT) por célula: [a, b, meia-largura] */
  private gradePista = new Map<string, [P2, P2, number][]>();
  /** mesma grade, com a altura de cada prédio (pra câmera não atravessar) */
  private gradeAlt = new Map<string, { anel: P2[]; h: number }[]>();
  private readonly cel = 20;

  constructor(readonly dados: MapaJson) {
    // grade espacial: cada célula lista os contornos que passam por ela (colisão rápida)
    for (const p of dados.predios) for (const anel of p.aneis) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of anel) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let i = Math.floor(x0 / this.cel); i <= Math.floor(x1 / this.cel); i++)
        for (let k = Math.floor(z0 / this.cel); k <= Math.floor(z1 / this.cel); k++) {
          const key = `${i},${k}`; const l = this.grade.get(key) ?? []; l.push(anel); this.grade.set(key, l);
          const la = this.gradeAlt.get(key) ?? []; la.push({ anel, h: p.h + 2.5 }); this.gradeAlt.set(key, la);   // +telhado
        }
    }
  }

  private indexarPista(): void {
    const add = (a: P2, b: P2, meia: number) => {
      const x0 = Math.min(a[0], b[0]) - meia, x1 = Math.max(a[0], b[0]) + meia, z0 = Math.min(a[1], b[1]) - meia, z1 = Math.max(a[1], b[1]) + meia;
      for (let i = Math.floor(x0 / this.cel); i <= Math.floor(x1 / this.cel); i++)
        for (let k = Math.floor(z0 / this.cel); k <= Math.floor(z1 / this.cel); k++) {
          const key = `${i},${k}`; const l = this.gradePista.get(key) ?? []; l.push([a, b, meia]); this.gradePista.set(key, l);
        }
    };
    for (const r of this.dados.ruas) if (VIAS_DE_CARRO.has(r.tipo)) for (let i = 1; i < r.pts.length; i++) add(r.pts[i - 1]!, r.pts[i]!, r.larg / 2 + 0.4);
    for (const v of this.dados.vlt) for (let i = 1; i < v.length; i++) add(v[i - 1]!, v[i]!, 2.0);
  }

  /** true se (x,z) está no asfalto de uma via de carro ou no trilho do VLT */
  naPista(x: number, z: number): boolean {
    if (!this.gradePista.size) this.indexarPista();
    const l = this.gradePista.get(`${Math.floor(x / this.cel)},${Math.floor(z / this.cel)}`);
    return !!l && l.some(([a, b, meia]) => distSeg(x, z, a, b) < meia);
  }

  /** direção (rumo) da rua mais perto de (x,z), até `max` m; null se não tem rua perto */
  rumoDaRua(x: number, z: number, max = 15): number | null {
    if (!this.gradePista.size) this.indexarPista();
    let melhor: number | null = null, dm = max;
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      for (const [a, b] of this.gradePista.get(`${Math.floor(x / this.cel) + i},${Math.floor(z / this.cel) + k}`) ?? []) {
        const d = distSeg(x, z, a, b);
        if (d < dm) { dm = d; melhor = Math.atan2(b[0] - a[0], b[1] - a[1]); }
      }
    }
    return melhor;
  }

  /** como livrePerto, mas também fora da pista (calçada ou praça) */
  livreNaCalcada(x: number, z: number): Ponto {
    for (let r = 0; r < 40; r += 1.5) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!this.bloqueado(px, pz, 1.2) && !this.naPista(px, pz)) return { x: px, z: pz };
    }
    return this.livrePerto(x, z);
  }

  get pontos() { return this.dados.pontos; }

  /** altura do chão em (x,z): 0 na rua/praça, ou a do degrau/plataforma mais alto que cobre o ponto */
  /** obstáculos redondos criados no jogo (troncos, postes, escultura) */
  readonly obstaculos: { x: number; z: number; r: number }[] = [];
  /** torres montadas no jogo, mais altas que o prédio do OSM (ex.: torre da Antiga Sé): conta na altura (câmera, voo) */
  readonly torres: { x: number; z: number; r: number; h: number }[] = [];

  /** alturas extras criadas no jogo (rampas e caixotes da pista de skate) */
  readonly extras: ((x: number, z: number) => number)[] = [];

  alturaChao(x: number, z: number): number {
    let h = 0;
    for (const f of this.extras) h = Math.max(h, f(x, z));
    for (const p of this.dados.pisos ?? []) if (p.h > h && dentroPoligono(x, z, p.anel)) h = p.h;
    return h;
  }

  /** altura do prédio mais alto em (x,z), 0 se for rua/praça */
  alturaEm(x: number, z: number): number {
    const l = this.gradeAlt.get(`${Math.floor(x / this.cel)},${Math.floor(z / this.cel)}`);
    let h = 0;
    if (l) for (const p of l) if (p.h > h && dentroPoligono(x, z, p.anel)) h = p.h;
    for (const t of this.torres) if (t.h > h && Math.abs(x - t.x) < t.r && Math.abs(z - t.z) < t.r) h = t.h;
    return h;
  }

  /**
   * fração (0..1) do caminho de (ax,ay,az) até (bx,by,bz) livre de prédios.
   * 1 = caminho todo livre. Usado pra câmera parar antes da parede.
   */
  visada(ax: number, ay: number, az: number, bx: number, by: number, bz: number, folga = 0.6): number {
    const L = Math.hypot(bx - ax, bz - az), passos = Math.max(1, Math.ceil(L / 0.4));
    for (let i = 1; i <= passos; i++) {
      const t = i / passos, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t;
      if (y < this.alturaEm(x, z)) return Math.max(0, t - folga / Math.max(L, 0.01));
    }
    return 1;
  }

  /** true se uma esfera de raio r em (x,y,z) encosta em algum prédio (pra câmera não enfiar a lente na parede) */
  encostaPredio(x: number, y: number, z: number, r = 0.9): boolean {
    if (y < this.alturaEm(x, z) + 0.3) return true;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) if (y < this.alturaEm(x + Math.cos(a) * r, z + Math.sin(a) * r) + 0.3) return true;
    return false;
  }

  /** quanto (x,z) está fora da área do jogo, em metros (negativo = dentro): círculo principal + anexos */
  fora(x: number, z: number): number {
    let d = Math.hypot(x, z) - this.dados.raio;
    for (const [ax, az, ar] of this.dados.anexos ?? []) d = Math.min(d, Math.hypot(x - ax, z - az) - ar);
    return d;
  }
  /** distância da origem até o ponto mais longe do mapa (pra minimapa e enquadramentos) */
  get extensao(): number { return Math.max(this.dados.raio, ...(this.dados.anexos ?? []).map(([x, z, r]) => Math.hypot(x, z) + r)); }

  /** true se (x,z) é água da baía (fora da terra, até 350 m além da borda do mapa) */
  naAgua(x: number, z: number): boolean { return !dentroPoligono(x, z, this.dados.terra) && Math.hypot(x, z) < this.dados.raio + 350; }

  /** true se (x,z) cai dentro de prédio, no mar ou fora da área do jogo; r = raio do corpo */
  bloqueado(x: number, z: number, r = 0.45): boolean {
    if (this.fora(x, z) > -5) return true;
    if (!dentroPoligono(x, z, this.dados.terra)) return true;
    for (const o of this.obstaculos) if (Math.abs(x - o.x) < o.r + r && Math.abs(z - o.z) < o.r + r && Math.hypot(x - o.x, z - o.z) < o.r + r) return true;
    const l = this.grade.get(`${Math.floor(x / this.cel)},${Math.floor(z / this.cel)}`);
    if (!l) return false;
    for (const anel of l) {
      if (dentroPoligono(x, z, anel)) return true;
      for (let i = 0; i < anel.length; i++) if (distSeg(x, z, anel[i]!, anel[(i + 1) % anel.length]!) < r) return true;
    }
    return false;
  }

  /** ponto na calçada de uma rua: no meio do trecho mais longo com esse nome (t = 0..1 ao longo dele) */
  naRua(nome: string, t = 0.5, lado = 1): Ponto | null {
    const trechos = this.dados.ruas.filter((r) => r.nome === nome);
    if (!trechos.length) return null;
    const comp = (r: Rua) => r.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r.pts[i - 1]![0], p[1] - r.pts[i - 1]![1]) : 0), 0);
    const r = trechos.reduce((a, b) => (comp(b) > comp(a) ? b : a));
    let alvo = comp(r) * t;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!, L = Math.hypot(bx - ax, bz - az);
      if (alvo <= L || i === r.pts.length - 1) {
        const k = L ? Math.min(1, alvo / L) : 0, nx = -(bz - az) / (L || 1), nz = (bx - ax) / (L || 1), off = (r.larg / 2 + 1.2) * lado;
        return { x: ax + (bx - ax) * k + nx * off, z: az + (bz - az) * k + nz * off, ry: Math.atan2(bx - ax, bz - az) };
      }
      alvo -= L;
    }
    return null;
  }

  /** células (de `passo` m) alcançáveis andando a partir de um ponto: calculado uma vez e guardado */
  private alcance: { passo: number; celulas: Set<string> } | null = null;
  alcancaveis(x0: number, z0: number, passo = 2): Set<string> {
    if (this.alcance) return this.alcance.celulas;
    const k = (x: number, z: number) => `${Math.round(x / passo)},${Math.round(z / passo)}`;
    const vis = new Set([k(x0, z0)]), fila: [number, number][] = [[x0, z0]];
    for (let i = 0; i < fila.length; i++) {
      const [x, z] = fila[i]!;
      for (const [dx, dz] of [[passo, 0], [-passo, 0], [0, passo], [0, -passo]] as const) {
        const nx = x + dx, nz = z + dz, kk = k(nx, nz);
        if (vis.has(kk) || this.bloqueado(nx, nz, 0.45)) continue;
        vis.add(kk); fila.push([nx, nz]);
      }
    }
    this.alcance = { passo, celulas: vis };
    return vis;
  }
  /** ponto alcançável andando mais perto de (x,z) (portas de prédio às vezes caem num pátio fechado) */
  alcancavelPerto(x: number, z: number, x0: number, z0: number): Ponto {
    const cel = this.alcancaveis(x0, z0), passo = this.alcance!.passo;
    for (let r = 0; r <= 20; r += passo) for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (cel.has(`${Math.round(px / passo)},${Math.round(pz / passo)}`)) return { x: Math.round(px / passo) * passo, z: Math.round(pz / passo) * passo };
    }
    return { x, z };
  }

  /** procura um ponto livre perto de (x,z), em espiral */
  livrePerto(x: number, z: number): Ponto {
    for (let r = 0; r < 30; r += 1.5) for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!this.bloqueado(px, pz, 1.2)) return { x: px, z: pz };
    }
    return { x, z };
  }
}

export function carregarMapa(tela: TelaCarregamento): Promise<Mapa> {
  return new Promise((ok, falha) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', modelo('mapa.json')); xhr.responseType = 'json';
    xhr.onprogress = (e) => tela.progresso('mapa', e);
    xhr.onload = () => {
      if (xhr.status >= 400 || !xhr.response) { falha(new Error(`mapa.json: HTTP ${xhr.status}`)); return; }
      tela.pronto('mapa'); ok(new Mapa(xhr.response as MapaJson));
    };
    xhr.onerror = () => falha(new Error('mapa.json: falha de rede'));
    xhr.send();
  });
}
