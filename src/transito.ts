// Carros, ônibus e VLT seguindo o traçado real das ruas e do trilho; detecta atropelamento.
import * as THREE from 'three';
import { rbox, scene } from './motor';
import { VIAS_DE_CARRO, type Mapa, type P2 } from './mapa';
import { Sinalizacao } from './sinalizacao';
import { modeloVlt } from './vltModelo';

/** caminho percorrível: polilinha com comprimento acumulado */
export class Caminho {
  readonly acum: number[] = [0];
  constructor(readonly pts: P2[], readonly maoUnica = false, readonly larg = 0) {
    for (let i = 1; i < pts.length; i++) this.acum.push(this.acum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  }
  get comp(): number { return this.acum[this.acum.length - 1]!; }
  /** posição e direção a s metros do início */
  em(s: number, desvio: number, out: THREE.Vector3): number {
    let i = 1;
    while (i < this.acum.length - 1 && this.acum[i]! < s) i++;
    const [ax, az] = this.pts[i - 1]!, [bx, bz] = this.pts[i]!, L = this.acum[i]! - this.acum[i - 1]! || 1;
    const k = Math.max(0, Math.min(1, (s - this.acum[i - 1]!) / L)), dx = (bx - ax) / L, dz = (bz - az) / L;
    out.set(ax + (bx - ax) * k - dz * desvio, 0, az + (bz - az) * k + dx * desvio);
    return Math.atan2(dx, dz);
  }
}

interface Veiculo {
  g: THREE.Group; c: Caminho; s: number; vel: number; dir: 1 | -1; desvio: number; comp: number;
  /** é o VLT (tem preferência, nunca para) */
  vlt?: boolean;
  /** VLT esperando outro VLT abrir distância no mesmo trilho */
  esperaVlt?: boolean;
  /** velocidade atual: freia até 0 quando o VLT está cruzando à frente */
  atual?: number;
  /** VLT: segundos parado na estação, e qual parada foi a última (não para duas vezes na mesma) */
  espera?: number;
  ultimaParada?: number;
}

const rodaG = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
const pneuM = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
const aroM = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.8 });
const vidroM = new THREE.MeshStandardMaterial({ color: 0x1f2b38, roughness: 0.08, metalness: 0.5 });
const farolM = new THREE.MeshBasicMaterial({ color: 0xfff6c0 });
const lanternaM = new THREE.MeshBasicMaterial({ color: 0xc8141c });
const pretoM = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.6 });
const cromoM = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.9 });
const placaM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
const letreiroM = new THREE.MeshBasicMaterial({ color: 0xff9a1f });
const CORES = [0xc0c0c0, 0xffffff, 0x222222, 0x8a8d91, 0xb3211c, 0x1d4f91, 0x2a2f36, 0xe8e2d0, 0x5b6b3a, 0x7a1f2b];
/** ônibus municipais do Rio: cores dos consórcios */
const ONIBUS = [
  { corpo: 0xf2f2f2, faixa: 0x1b6fc2, saia: 0x1b6fc2 },   // azul
  { corpo: 0xf2f2f2, faixa: 0xd32f2f, saia: 0xd32f2f },   // vermelho
  { corpo: 0xf5c518, faixa: 0x1d4f91, saia: 0x1d4f91 },   // amarelo
  { corpo: 0xf2f2f2, faixa: 0x2e9e4f, saia: 0x2e9e4f },   // verde
];

function roda(g: THREE.Group, x: number, z: number, r = 1): void {
  const p = new THREE.Mesh(rodaG, pneuM); p.rotation.z = Math.PI / 2; p.scale.setScalar(r); p.position.set(x, 0.36 * r, z); g.add(p);
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * r, 0.2 * r, 0.27 * r, 10), aroM); a.rotation.z = Math.PI / 2; a.position.copy(p.position); a.position.x += Math.sign(x) * 0.01; g.add(a);
}

function peca(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o;
}

/** carro de passeio: carroceria baixa + cabine com vidros, para-choques, faróis, lanternas e placa; táxi amarelo com faixa azul */
export function carro(cor: number, comp: number, tipo: 'sedan' | 'hatch' | 'suv' | 'taxi'): THREE.Group {
  const g = new THREE.Group();
  const corpo = new THREE.MeshStandardMaterial({ color: tipo === 'taxi' ? 0xf7c600 : cor, roughness: 0.3, metalness: 0.35 });
  const alto = tipo === 'suv' ? 0.25 : 0;
  peca(g, rbox(1.82, 0.62 + alto, comp, 0.22), corpo, 0, 0.6 + alto / 2, 0);   // carroceria
  const cab = tipo === 'hatch' ? comp * 0.55 : comp * 0.48, zc = tipo === 'hatch' ? -comp * 0.12 : -comp * 0.04;
  peca(g, rbox(1.66, 0.62, cab, 0.28), corpo, 0, 1.15 + alto, zc);                // cabine
  peca(g, rbox(1.69, 0.5, cab - 0.25, 0.2), vidroM, 0, 1.17 + alto, zc);          // janelas laterais
  peca(g, rbox(1.5, 0.48, cab + 0.04, 0.2), vidroM, 0, 1.16 + alto, zc);          // para-brisa e vidro traseiro
  for (const s of [1, -1]) {
    peca(g, rbox(1.86, 0.22, 0.2, 0.08), pretoM, 0, 0.42, s * (comp / 2 - 0.02)); // para-choque
    for (const x of [-0.62, 0.62]) peca(g, new THREE.BoxGeometry(0.36, 0.14, 0.05), s > 0 ? farolM : lanternaM, x, 0.74 + alto, s * (comp / 2 + 0.01));
    peca(g, new THREE.BoxGeometry(0.1, 0.1, 0.18), corpo, s * 0.95, 1.0 + alto, zc + cab / 2 - 0.15);   // retrovisor
  }
  peca(g, new THREE.BoxGeometry(0.5, 0.15, 0.02), placaM, 0, 0.55, -comp / 2 - 0.12);
  peca(g, new THREE.BoxGeometry(1.0, 0.06, 0.04), cromoM, 0, 0.62, comp / 2 + 0.04);   // grade
  if (tipo === 'taxi') {
    const azul = new THREE.MeshStandardMaterial({ color: 0x1d4f91, roughness: 0.4 });
    peca(g, new THREE.BoxGeometry(1.84, 0.1, comp * 0.92), azul, 0, 0.72, 0);                 // faixa azul lateral
    peca(g, rbox(0.6, 0.18, 0.28, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 1.55, zc);   // luminoso TÁXI
  }
  for (const x of [-0.84, 0.84]) for (const z of [comp / 2 - 0.75, -comp / 2 + 0.75]) roda(g, x, z, tipo === 'suv' ? 1.1 : 1);
  g.traverse((o) => { o.castShadow = true; });
  scene.add(g);
  return g;
}

/** ônibus urbano do Rio: corpo alto, janelões, faixa colorida, para-brisa grande, letreiro laranja e portas */
function criarOnibus(i: number, comp: number): THREE.Group {
  const g = new THREE.Group(), c = ONIBUS[i % ONIBUS.length]!;
  const corpo = new THREE.MeshStandardMaterial({ color: c.corpo, roughness: 0.35, metalness: 0.1 });
  const faixa = new THREE.MeshStandardMaterial({ color: c.faixa, roughness: 0.4 });
  peca(g, rbox(2.5, 2.6, comp, 0.25), corpo, 0, 1.75, 0);
  peca(g, new THREE.BoxGeometry(2.52, 0.55, comp - 0.3), new THREE.MeshStandardMaterial({ color: c.saia, roughness: 0.5 }), 0, 0.72, 0);   // saia
  peca(g, new THREE.BoxGeometry(2.53, 0.16, comp - 0.4), faixa, 0, 1.28, 0);
  peca(g, new THREE.BoxGeometry(2.54, 0.95, comp - 2.6), vidroM, 0, 2.15, -0.6);   // janelões laterais
  for (let z = -comp / 2 + 1.6; z < comp / 2 - 2.2; z += 1.45) peca(g, new THREE.BoxGeometry(2.56, 0.97, 0.08), corpo, 0, 2.15, z);   // colunas
  peca(g, new THREE.BoxGeometry(2.3, 1.55, 0.06), vidroM, 0, 2.0, comp / 2 + 0.01);     // para-brisa
  peca(g, new THREE.BoxGeometry(1.9, 0.28, 0.06), letreiroM, 0, 2.95, comp / 2 + 0.02); // letreiro
  peca(g, new THREE.BoxGeometry(2.0, 0.7, 0.05), vidroM, 0, 2.3, -comp / 2 - 0.01);     // vidro traseiro
  for (const x of [-0.85, 0.85]) {
    peca(g, new THREE.BoxGeometry(0.4, 0.2, 0.05), farolM, x, 0.85, comp / 2 + 0.02);
    peca(g, new THREE.BoxGeometry(0.25, 0.45, 0.05), lanternaM, x * 1.2, 1.1, -comp / 2 - 0.02);
  }
  for (const z of [comp / 2 - 1.5, 0.2]) peca(g, new THREE.BoxGeometry(0.06, 2.2, 1.1), vidroM, 1.26, 1.4, z);   // portas (lado direito)
  peca(g, rbox(2.55, 0.25, comp, 0.1), pretoM, 0, 0.4, 0);   // para-choques/base
  for (const x of [-1.05, 1.05]) for (const z of [comp / 2 - 2.0, -comp / 2 + 2.4]) roda(g, x, z, 1.35);
  g.traverse((o) => { o.castShadow = true; });
  scene.add(g);
  return g;
}

/** VLT Carioca (modelo em vltModelo.ts), já na cena */
export function vlt(): { g: THREE.Group; comp: number } {
  const m = modeloVlt();
  scene.add(m.g);
  return m;
}

/** true se o carro, andando em qualquer faixa do caminho (a cada 1 m, com a largura dele), encosta num prédio */
function atravessaPredio(mapa: Mapa, c: Caminho, faixa: number): boolean {
  const p = new THREE.Vector3(), MEIA_LARG = 1.0;
  const desvios = faixa ? [-faixa - MEIA_LARG, -faixa + MEIA_LARG, 0, faixa - MEIA_LARG, faixa + MEIA_LARG] : [-MEIA_LARG, 0, MEIA_LARG];
  for (let s = 0; s <= c.comp; s += 1) for (const d of desvios) {
    c.em(s, d, p);
    if (mapa.alturaEm(p.x, p.z) > 0) return true;
  }
  return false;
}

export class Transito {
  private veiculos: Veiculo[] = [];
  private tmp = new THREE.Vector3();

  /** trechos onde carro pode andar e trechos de trilho: os veículos passam de um pro outro nas pontas */
  private redeCarros: Caminho[] = [];
  private redeVlt: Caminho[] = [];

  readonly sinal: Sinalizacao;
  /** último atropelamento: pra onde o veículo ia e a que velocidade (o Marvin sai voando nessa direção) */
  batida = { x: 0, z: 1, vel: 8 };
  /** quem pode estar atravessando (jogador, pedestres): carros param na faixa sem sinal */
  pedestres: () => { x: number; z: number }[] = () => [];

  private paradas: P2[] = [];
  constructor(private mapa: Mapa) {
    this.paradas = mapa.dados.paradasVlt ?? [];
    this.sinal = new Sinalizacao(mapa.dados.faixas ?? [], mapa.dados.semaforos ?? []);
    let n = 0;
    for (const r of mapa.dados.ruas) {
      if (!VIAS_DE_CARRO.has(r.tipo) || r.pts.length < 2) continue;
      const c = new Caminho(r.pts, r.mao_unica, r.larg);
      if (c.comp < 3) continue;
      // rua que entra em prédio (garagem, passagem coberta) não recebe carro: senão ele sai de dentro da parede
      if (atravessaPredio(mapa, c, r.mao_unica ? 0 : r.larg / 4)) continue;
      this.redeCarros.push(c);
      if (c.comp < 30) continue;   // trecho curto: só serve de ligação
      const qtd = Math.max(1, Math.round(c.comp / (r.tipo === 'primary' || r.tipo === 'trunk' ? 45 : 90)));
      for (let k = 0; k < qtd; k++) {
        const dir: 1 | -1 = r.mao_unica || k % 2 === 0 ? 1 : -1;
        const onibus = (r.tipo === 'primary' || r.tipo === 'trunk') && n % 5 === 0;
        const comp = onibus ? 12 : 4.4;
        const tipos = ['sedan', 'hatch', 'suv', 'taxi', 'sedan', 'hatch', 'taxi'] as const;
        const tipo = tipos[n % tipos.length]!;
        this.veiculos.push({
          g: onibus ? criarOnibus(n++, comp) : carro(CORES[n++ % CORES.length]!, tipo === 'hatch' ? 3.8 : comp, tipo), c, s: (c.comp * (k + Math.random() * 0.5)) / qtd,
          vel: (onibus ? 7 : 9) + Math.random() * 4, dir, desvio: r.mao_unica ? 0 : (r.larg / 4) * dir, comp,
        });
      }
    }
    // VLT: composição longa e branca no trilho real
    for (const pts of mapa.dados.vlt) if (pts.length >= 2) this.redeVlt.push(new Caminho(pts));
    for (const c of this.redeVlt) {
      if (c.comp < 80) continue;
      const v = vlt();
      // posição inicial longe dos VLTs já colocados (trilhos do OSM se sobrepõem nas junções)
      let melhor = Math.random() * c.comp, folga = -1;
      for (let k = 0; k < 12; k++) {
        const s = Math.random() * c.comp, f = this.folgaVlt(null, c, s);
        if (f > folga) { folga = f; melhor = s; }
        if (f > 60) break;
      }
      const novo: Veiculo = { g: v.g, c, s: melhor, vel: 6, dir: 1, desvio: 0, comp: v.comp, vlt: true };
      c.em(melhor, 0, v.g.position);
      this.veiculos.push(novo);
    }
  }

  /** primeiro ponto do trecho que fica dentro do mapa visível (trilhos que vêm de fora começam na borda) */
  private entrada(c: Caminho): number | null {
    const p = new THREE.Vector3();
    for (let s = 0; s < c.comp; s += 2) { c.em(s, 0, p); if (this.mapa.fora(p.x, p.z) < -25) return s; }
    return null;
  }

  /** VLT saiu do mapa visível (ou chegou no fim da linha): volta entrando por outro trilho, de dentro da borda */
  private voltarVlt(v: Veiculo): void {
    const opcoes = this.redeVlt.filter((c) => c !== v.c && c.comp >= 30).map((c) => ({ c, s: this.entrada(c) })).filter((o) => o.s !== null);
    // prefere trilho que começa fora do mapa (é o "sentido de volta"); senão qualquer um
    const voltas = opcoes.filter((o) => (o.s ?? 0) > 0);
    const lista = voltas.length ? voltas : opcoes;
    // entrada livre: nunca nasce em cima de outro VLT (dois voltando juntos viravam um só, andando sobrepostos)
    const livres = lista.filter((o) => this.folgaVlt(v, o.c, o.s!) > v.comp + 25);
    const o = livres.length ? livres[Math.floor(Math.random() * livres.length)] : lista.reduce<(typeof lista)[number] | undefined>((x, y) => (!x || this.folgaVlt(v, y.c, y.s!) > this.folgaVlt(v, x.c, x.s!) ? y : x), undefined);
    if (o) { v.c = o.c; v.s = o.s!; v.dir = 1; v.atual = v.vel * 0.5; v.ultimaParada = undefined; }
  }

  /** nunca dois VLTs no mesmo lugar: no mesmo trilho, o de trás espera o da frente abrir distância */
  private separarVlts(): void {
    const vs = this.veiculos.filter((v) => v.vlt);
    for (const v of vs) v.esperaVlt = false;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i]!, b = vs[j]!;
      // pela posição no mapa (trechos do OSM podem se sobrepor): mesmo sentido, um em cima do outro
      const ra = a.g.rotation.y, da = Math.abs(Math.atan2(Math.sin(ra - b.g.rotation.y), Math.cos(ra - b.g.rotation.y)));
      if (da > 0.6) continue;
      const dx = b.g.position.x - a.g.position.x, dz = b.g.position.z - a.g.position.z;
      const frente = dx * Math.sin(ra) + dz * Math.cos(ra), lado = dx * Math.cos(ra) - dz * Math.sin(ra);
      if (Math.abs(lado) > 2 || Math.abs(frente) >= (a.comp + b.comp) / 2 + 8) continue;
      // quem está atrás espera; exatamente juntos: o segundo da lista espera
      const tras = frente > 0.5 ? a : frente < -0.5 ? b : b;
      // grudados na borda do mapa (os dois voltaram pela mesma entrada): o de trás recua no trilho, ainda fora da vista
      const naBorda = this.mapa.fora(tras.g.position.x, tras.g.position.z) > -70;
      if (naBorda && Math.abs(frente) < (a.comp + b.comp) / 2 && tras.s > 1) { tras.s = Math.max(0, tras.s - ((a.comp + b.comp) / 2 + 12)); continue; }
      tras.atual = 0; tras.esperaVlt = true;
    }
  }

  /** distância do ponto (trilho c, posição s) até o VLT mais perto, sem contar `eu` */
  private folgaVlt(eu: Veiculo | null, c: Caminho, s: number): number {
    const p = this.tmpFolga; c.em(s, 0, p);
    let min = Infinity;
    for (const o of this.veiculos) if (o.vlt && o !== eu) min = Math.min(min, Math.hypot(o.g.position.x - p.x, o.g.position.z - p.z));
    return min;
  }

  /** VLT: distância (no trilho, à frente) até a próxima parada ainda não atendida; Infinity se não tem */
  private ateParada(v: Veiculo): { d: number; i: number } {
    let melhor = { d: Infinity, i: -1 };
    const p = new THREE.Vector3();
    for (let k = 0; k <= 30; k += 1.5) {
      const s = v.s + k; if (s > v.c.comp) break;
      v.c.em(s, 0, p);
      this.paradas.forEach(([x, z], i) => { if (i !== v.ultimaParada && Math.hypot(p.x - x, p.z - z) < 2.5 && k < melhor.d) melhor = { d: k, i }; });
      if (melhor.i >= 0) break;
    }
    return melhor;
  }

  /** chegou no fim do trecho: continua num trecho ligado naquela ponta (de preferência sem virar demais); sem saída, faz o retorno */
  private seguir(v: Veiculo): void {
    const rede = v.vlt ? this.redeVlt : this.redeCarros;
    const fim = v.dir > 0 ? v.c.pts[v.c.pts.length - 1]! : v.c.pts[0]!;
    const antes = v.dir > 0 ? v.c.pts[v.c.pts.length - 2]! : v.c.pts[1]!;
    const rumo = Math.atan2(fim[0] - antes[0], fim[1] - antes[1]);
    const opcoes: { c: Caminho; s: number; dir: 1 | -1; curva: number }[] = [];
    for (const c of rede) {
      if (c === v.c) continue;
      const a = c.pts[0]!, b = c.pts[c.pts.length - 1]!;
      if (Math.hypot(a[0] - fim[0], a[1] - fim[1]) < 4) {
        const p = c.pts[1]!; opcoes.push({ c, s: 0, dir: 1, curva: Math.abs(Math.atan2(Math.sin(Math.atan2(p[0] - a[0], p[1] - a[1]) - rumo), Math.cos(Math.atan2(p[0] - a[0], p[1] - a[1]) - rumo))) });
      }
      if (!c.maoUnica && Math.hypot(b[0] - fim[0], b[1] - fim[1]) < 4) {
        const p = c.pts[c.pts.length - 2]!; opcoes.push({ c, s: c.comp, dir: -1, curva: Math.abs(Math.atan2(Math.sin(Math.atan2(p[0] - b[0], p[1] - b[1]) - rumo), Math.cos(Math.atan2(p[0] - b[0], p[1] - b[1]) - rumo))) });
      }
    }
    if (v.vlt) {
      // VLT anda sempre no sentido do trilho (cada sentido tem o seu trilho no OSM): nunca de ré, nunca retorno
      const frente = opcoes.filter((o) => o.dir === 1 && o.curva < 1.6);
      if (frente.length) { const o = frente[Math.floor(Math.random() * frente.length)]!; v.c = o.c; v.s = 0; v.dir = 1; }   // sorteia: senão nunca entra no ramal da estação
      else {
        this.voltarVlt(v);   // fim da linha: volta por outro trilho
      }
      v.desvio = 0;
      return;
    }
    const boas = opcoes.filter((o) => o.curva < 2.2);   // sem dar meia-volta
    const lista = boas.length ? boas : opcoes;
    if (lista.length) {
      const o = v.vlt ? lista.reduce((x, y) => (y.curva < x.curva ? y : x)) : lista[Math.floor(Math.random() * lista.length)]!;
      v.c = o.c; v.s = o.s; v.dir = o.dir;
    } else {
      v.dir = v.dir > 0 ? -1 : 1; v.s = Math.max(0, Math.min(v.c.comp, v.s));   // sem saída: retorno
    }
    v.desvio = v.vlt || v.c.maoUnica ? 0 : (v.c.larg / 4) * v.dir;
  }

  /** grupos 3D dos veículos (pra testes) */
  grupos(): THREE.Group[] { return this.veiculos.map((v) => v.g); }

  /** pra testes: posição dos VLTs e dos carros que estão parados esperando */
  estado(): { vlt: boolean; x: number; z: number; parado: boolean; rumo: number; comp: number }[] {
    return this.veiculos.map((v) => ({ vlt: !!v.vlt, x: v.g.position.x, z: v.g.position.z, parado: !v.vlt && (v.atual ?? v.vel) < 0.5, rumo: v.g.rotation.y, comp: v.comp }));
  }

  /** move tudo; devolve true se algum veículo encostou no jogador */
  private frente = new THREE.Vector3();
  private tmpFolga = new THREE.Vector3();

  /** pontos ao longo do corpo de cada VLT (a cada ~4 m), pra saber onde ele está ocupando o cruzamento */
  /**
   * corpo dos VLTs que o VLT `para` precisa respeitar. Sem `para`: todos (é o que os carros respeitam).
   * Prioridade sem trava: no mesmo sentido, quem vem atrás espera quem está na frente; em junção/cruzamento,
   * o VLT de número menor passa primeiro.
   */
  /** VLT dirigido pelo jogador (emprego de motorneiro): os do trânsito e os carros esperam por ele */
  vltExtra: { g: THREE.Group; comp: number } | null = null;
  private corposVlt(para?: Veiculo): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    if (this.vltExtra) {
      const { g, comp } = this.vltExtra, sx = Math.sin(g.rotation.y), sz = Math.cos(g.rotation.y);
      for (let k = -comp / 2 - 3; k <= comp / 2 + 3; k += 4) out.push(new THREE.Vector3(g.position.x + sx * k, 0, g.position.z + sz * k));
    }
    const meu = para ? this.veiculos.indexOf(para) : -1;
    this.veiculos.forEach((v, idx) => {
      if (!v.vlt || !v.g.visible || v === para) return;
      if (para) {
        const da = Math.abs(Math.atan2(Math.sin(v.g.rotation.y - para.g.rotation.y), Math.cos(v.g.rotation.y - para.g.rotation.y)));
        if (da > 1.0 && idx > meu) return;   // não é o da frente no mesmo sentido e tem menos prioridade: não espero por ele
      }
      const a = v.g.rotation.y, sx = Math.sin(a), sz = Math.cos(a);
      for (let k = -v.comp / 2 - 3; k <= v.comp / 2 + 3; k += 4) out.push(new THREE.Vector3(v.g.position.x + sx * k, 0, v.g.position.z + sz * k));
    });
    return out;
  }

  /** o VLT está passando onde o carro vai chegar nos próximos metros? */
  private vltNaFrente(v: Veiculo, corpos: THREE.Vector3[], distancias = [3, 6, 9, 12], raio = 3.4): boolean {
    for (const k0 of distancias) {
      const k = v.vlt ? k0 + v.comp / 2 : k0;   // o VLT olha a partir da frente dele
      const s = v.s + k * v.dir;
      if (s < 0 || s > v.c.comp) break;
      v.c.em(s, v.desvio, this.frente);
      for (const p of corpos) if (Math.hypot(p.x - this.frente.x, p.z - this.frente.z) < raio) return true;
    }
    return false;
  }

  /**
   * tem carro logo à frente? Mesmo sentido: sempre espera (fila, mantém ~2 m). Cruzando: só espera o de número menor
   * (prioridade sem travamento, igual ao VLT).
   */
  private carroNaFrente(v: Veiculo): boolean {
    const meu = this.veiculos.indexOf(v);
    for (const k0 of [1.5, 3, 4.5]) {
      const s = v.s + (v.comp / 2 + k0) * v.dir;
      if (s < 0 || s > v.c.comp) break;
      v.c.em(s, v.desvio, this.frente);
      for (let i = 0; i < this.veiculos.length; i++) {
        const o = this.veiculos[i]!;
        if (o === v || o.vlt) continue;
        const dx = o.g.position.x - this.frente.x, dz = o.g.position.z - this.frente.z;
        if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
        // ponto à frente dentro do retângulo do outro carro?
        const a = o.g.rotation.y, frente = -dx * Math.sin(a) - dz * Math.cos(a), lado = -dx * Math.cos(a) + dz * Math.sin(a);
        if (Math.abs(frente) > o.comp / 2 + 0.6 || Math.abs(lado) > 1.3) continue;
        const da = Math.abs(Math.atan2(Math.sin(a - v.g.rotation.y), Math.cos(a - v.g.rotation.y)));
        if (da < 1.0 || i < meu) return true;
      }
    }
    return false;
  }

  atualizar(dt: number, jogador: THREE.Vector3, checarColisao: boolean): boolean {
    const corpos = this.corposVlt();
    this.sinal.atualizar(dt);
    const quem = [{ x: jogador.x, z: jogador.z }, ...this.pedestres()];
    let bateu = false;
    this.separarVlts();
    for (const v of this.veiculos) {
      // carro espera o VLT passar (freia e arranca suave); o VLT tem preferência
      // carro espera o VLT; VLT espera outro VLT parado à frente (mesmo trilho), olhando mais longe
      const alvoVel = v.vlt ? (v.esperaVlt || this.vltNaFrente(v, this.corposVlt(v), [6, 12, 16], 1.4) ? 0 : v.vel)
        : (this.vltNaFrente(v, corpos) || this.carroNaFrente(v) ? 0 : v.vel);
      v.atual = (v.atual ?? v.vel) + (alvoVel - (v.atual ?? v.vel)) * Math.min(1, dt * (alvoVel ? 1.2 : 4));
      if (v.vlt) {
        // estação: freia até parar na plataforma, espera 12 s com as portas "abertas" e segue
        if ((v.espera ?? 0) > 0) { v.espera! -= dt; v.atual = 0; }
        else {
          const pa = this.ateParada(v);
          if (pa.i >= 0) {
            v.atual = Math.min(v.atual, Math.sqrt(2 * 1.1 * Math.max(0, pa.d)) + 0.05);
            if (pa.d < 0.8) { v.espera = 12; v.ultimaParada = pa.i; v.atual = 0; }
          }
        }
      }
      if (!v.vlt) {
        // faixa: freia pra parar com a frente antes da linha (vermelho, amarelo ou alguém atravessando)
        const espaco = this.sinal.espacoAteParar(v.g.position, v.g.rotation.y, v.comp, v.atual, quem);
        if (espaco < Infinity) v.atual = Math.min(v.atual, Math.sqrt(2 * 3.5 * espaco), espaco / Math.max(dt, 1e-3));
      }
      v.s += v.atual * dt * v.dir;
      // fim da rua: some e reaparece do outro lado
      if (v.s > v.c.comp || v.s < 0) this.seguir(v);
      // VLT indo embora do mapa: não some por minutos lá fora, volta por outro trilho
      if (v.vlt && this.mapa.fora(v.g.position.x, v.g.position.z) > -15 && v.s > (this.entrada(v.c) ?? 0) + 5) this.voltarVlt(v);
      const ang = v.c.em(v.s, v.desvio, this.tmp);
      v.g.position.copy(this.tmp);
      v.g.rotation.y = v.dir > 0 ? ang : ang + Math.PI;
      v.g.visible = true;
      if (!checarColisao || !v.g.visible) continue;
      // colisão: jogador no retângulo do veículo (no referencial dele)
      const dx = jogador.x - v.g.position.x, dz = jogador.z - v.g.position.z, a = v.g.rotation.y;
      const frente = dx * Math.sin(a) + dz * Math.cos(a), lado = dx * Math.cos(a) - dz * Math.sin(a);
      if (Math.abs(frente) < v.comp / 2 + 0.3 && Math.abs(lado) < 1.3) { bateu = true; this.batida = { x: Math.sin(a), z: Math.cos(a), vel: Math.max(6, v.atual ?? v.vel) }; }
    }
    return bateu;
  }
}
