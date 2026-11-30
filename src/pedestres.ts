// Pedestres andando pelas calçadas e ruas de pedestre do mapa real (só enfeite: não têm caso).
import * as THREE from 'three';
import { scene } from './motor';
import { VIAS_DE_CARRO, type Mapa, type P2 } from './mapa';
import { pessoa, type Boneco, type Roupa } from './personagens';
import type { FaixaJson, Sinalizacao } from './sinalizacao';

/** o que o pedestre está fazendo: andando na calçada, esperando o sinal, atravessando, entrando num prédio ou lá dentro */
type Estado = 'andar' | 'esperar' | 'atravessar' | 'entrar' | 'dentro' | 'sair';
interface Pedestre {
  b: Boneco; pts: P2[]; i: number; t: number; dir: 1 | -1; vel: number; fase: number;
  estado: Estado; espera: number; pensar: number; sombra?: boolean;
  /** deslocamento lateral na calçada (m): cada um anda na sua faixa, não em fila */
  lado: number;
  /** travessia: faixa e as duas pontas (de → para); porta: ponto na calçada e ponto encostado no prédio */
  faixa?: FaixaJson; de?: P2; para?: P2; ultimaFaixa?: FaixaJson;
}
/** gente parada: roda de conversa ou turista tirando foto */
interface Parado { b: Boneco; tipo: 'conversa' | 'foto'; fase: number; base?: P2; alvo?: P2 }

type Estilo = 'terno' | 'social' | 'turista' | 'casual';
const qual = <T,>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)]!;

/** roupa de cada estilo: o Centro tem muito executivo de terno, gente de roupa social e turista */
function vestir(estilo: Estilo): { camisa: number; calca: number; roupa: Roupa } {
  switch (estilo) {
    case 'terno': {
      const terno = qual([0x1f2430, 0x2b2f3a, 0x121418, 0x2c3e50, 0x3b3f46]);
      return { camisa: terno, calca: terno, roupa: { gravata: qual([0x8b1e2d, 0x1d3557, 0x2a6f4f, 0x6d597a, 0xc9a227]), sapato: 0x111111, pasta: Math.random() < 0.5 ? qual([0x3b2414, 0x111111]) : undefined } };
    }
    case 'social':
      return { camisa: qual([0xffffff, 0xcfe3f5, 0xf4d6dc, 0xe8e6df, 0xbcd4e6]), calca: qual([0x4a4f57, 0x6e6658, 0x23272e, 0x8a7f6a]), roupa: { sapato: qual([0x3b2414, 0x111111]) } };
    case 'turista':
      return {
        camisa: qual([0xff6b6b, 0x48cae4, 0xffd166, 0x06d6a0, 0xf78c6b, 0xffffff, 0xa0c4ff]), calca: qual([0xd4b483, 0x5c7a99, 0xc2b8a3, 0x3d5a80]),
        roupa: {
          bermuda: Math.random() < 0.75, mochila: Math.random() < 0.6 ? qual([0x264653, 0xe76f51, 0x2a9d8f, 0x333333]) : undefined,
          camera: Math.random() < 0.5, oculos: Math.random() < 0.6,
          ...(Math.random() < 0.5 ? { chapeu: qual([0xe9d8a6, 0xf1faee, 0xc9b28b]) } : { bone: qual([0xe63946, 0x1d3557, 0xffffff, 0x2a9d8f]) }),
        },
      };
    default:
      return { camisa: qual(CAMISAS), calca: qual(CALCAS), roupa: {} };
  }
}
function sortearEstilo(): Estilo { const r = Math.random(); return r < 0.35 ? 'terno' : r < 0.6 ? 'social' : r < 0.85 ? 'turista' : 'casual'; }

const CAMISAS = [0xe63946, 0x457b9d, 0x2a9d8f, 0xf4a261, 0x6d597a, 0xffffff, 0x264653, 0xe9c46a, 0x8ab17d, 0x1d3557, 0xb5838d, 0x333333];
const PELES = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x5c3a21, 0xffdbac];
const CABELOS = [0x2b1b10, 0x111111, 0x6b4423, 0xb08d57, 0x8a8a8a];
const CALCAS = [0x2b3a55, 0x1f1f1f, 0x5a4632, 0x3d5a80, 0x7a7a7a];

/** calçadas: os dois lados das vias de carro, afastados do meio-fio; e as vias de pedestre pelo meio */
function caminhos(mapa: Mapa): P2[][] {
  const out: P2[][] = [];
  for (const r of mapa.dados.ruas) {
    if (r.pts.length < 2) continue;
    if (!VIAS_DE_CARRO.has(r.tipo)) { if (r.tipo === 'pedestrian' || r.tipo === 'footway') out.push(r.pts); continue; }
    for (const lado of [-1, 1]) {
      const off = (r.larg / 2 + 1.6) * lado;
      out.push(r.pts.map((p, i) => {
        const a = r.pts[Math.max(0, i - 1)]!, b = r.pts[Math.min(r.pts.length - 1, i + 1)]!;
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        return [p[0] - (dz / L) * off, p[1] + (dx / L) * off] as P2;
      }));
    }
  }
  // só trechos com pelo menos 20 m livres
  return out.filter((c) => c.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - c[i - 1]![0], p[1] - c[i - 1]![1]) : 0), 0) > 20);
}

export class Pedestres {
  private lista: Pedestre[] = [];
  private parados: Parado[] = [];
  private cs: P2[][] = [];
  /** semáforos e faixas (pedestre atravessa quando fecha pros carros) */
  sinal: Sinalizacao | null = null;

  constructor(private mapa: Mapa, quantidade = 100, pontos: { x: number; z: number }[] = []) {
    this.gruposParados(pontos);
    const cs = caminhos(mapa);
    // rotas de passeio pela praça aberta (no OSM a Praça XV é área, sem calçada em linha): entre os pontos famosos
    for (let i = 0; i < pontos.length; i++) for (let j = i + 1; j < pontos.length; j++) {
      const a = pontos[i]!, b = pontos[j]!, L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 20 || L > 260) continue;
      const n = Math.ceil(L / 3), rota: P2[] = [];
      let livre = true;
      for (let k = 0; k <= n; k++) {
        const x = a.x + (b.x - a.x) * (k / n), z = a.z + (b.z - a.z) * (k / n);
        if (mapa.naPista(x, z)) { livre = false; break; }
        if (!mapa.bloqueado(x, z, 0.4)) rota.push([x, z]); else if (rota.length > 1) { cs.push(rota.slice()); rota.length = 0; } else rota.length = 0;
      }
      if (livre && rota.length > 6) cs.push(rota);
    }
    // passeios pela praça inteira: retas entre pontos sorteados do piso de granito (cortadas onde tem obstáculo ou trilho)
    const praca: P2[][] = [];
    const g = mapa.dados.pracaGranito;
    if (g) {
      const cel: P2[] = [];
      for (const [k, faixas] of g.linhas) for (const [a, b] of faixas) for (let i = a; i < b; i++) cel.push([g.x0 + (i + 0.5) * g.cel, g.z0 + (k + 0.5) * g.cel]);
      for (let n = 0, tent = 0; cel.length && n < 60 && tent < 600; tent++) {
        const a = qual(cel), b = qual(cel), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 25 || L > 180) continue;
        const passos = Math.ceil(L / 3); let rota: P2[] = [];
        const fecha = () => { if (rota.length > 6) { praca.push(rota); n++; } rota = []; };
        for (let k = 0; k <= passos; k++) {
          const x = a[0] + (b[0] - a[0]) * (k / passos) + (Math.random() - 0.5) * 1.2, z = a[1] + (b[1] - a[1]) * (k / passos) + (Math.random() - 0.5) * 1.2;
          if (mapa.bloqueado(x, z, 0.4) || mapa.naPista(x, z)) fecha(); else rota.push([x, z]);
        }
        fecha();
      }
      cs.push(...praca);
    }
    this.cs = cs;
    if (!cs.length) return;
    const r = (n: number) => Math.floor(Math.random() * n);
    // sorteia pontos de calçada até ter `quantidade` pedestres (desiste só depois de muitas tentativas)
    for (let k = 0, tentativas = 0; k < quantidade && tentativas < quantidade * 40; tentativas++) {
      const pts = (praca.length && k < quantidade * 0.4 ? praca[r(praca.length)]! : cs[r(cs.length)]!), i = r(pts.length - 1), u = Math.random();
      const x = pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * u, z = pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * u;
      if (mapa.bloqueado(x, z, 0.3) || mapa.naPista(x, z)) continue;
      k++;
      const v = vestir(sortearEstilo());
      const b = pessoa(v.camisa, PELES[r(PELES.length)]!, CABELOS[r(CABELOS.length)]!, v.calca, v.roupa);
      b.grupo.scale.multiplyScalar(0.92 + Math.random() * 0.14);   // alturas variadas
      b.grupo.position.set(x, 0, z);
      scene.add(b.grupo);
      this.lista.push({ b, pts, i, t: u, dir: Math.random() < 0.5 ? 1 : -1, vel: 1.1 + Math.random() * 0.5, fase: Math.random() * 10, estado: 'andar', espera: 0, pensar: Math.random() * 2, lado: (Math.random() * 2 - 1) * 1.1 });
    }
  }

  /** em cada ponto famoso: 2 rodas de conversa e 2 turistas fotografando */
  private gruposParados(pontos: { x: number; z: number }[]): void {
    const r = (n: number) => Math.floor(Math.random() * n);
    const novo = (estilo: Estilo, x: number, z: number, olhaX: number, olhaZ: number, tipo: Parado['tipo']) => {
      const v = vestir(estilo);
      if (tipo === 'foto') v.roupa.camera = true;
      const b = pessoa(v.camisa, PELES[r(PELES.length)]!, CABELOS[r(CABELOS.length)]!, v.calca, v.roupa);
      b.grupo.scale.multiplyScalar(0.92 + Math.random() * 0.14);
      b.grupo.position.set(x, 0, z);
      b.grupo.rotation.y = Math.atan2(olhaX - x, olhaZ - z);
      scene.add(b.grupo);
      this.parados.push({ b, tipo, fase: Math.random() * 10, base: [x, z] });
    };
    for (const p of pontos) {
      for (let g = 0; g < 2; g++) {   // rodas de conversa
        const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 6;
        const c = this.mapa.livreNaCalcada(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
        const n = 2 + r(2);
        for (let k = 0; k < n; k++) {
          const b = (k / n) * Math.PI * 2 + Math.random() * 0.4;
          const x = c.x + Math.cos(b) * 0.75, z = c.z + Math.sin(b) * 0.75;
          if (this.mapa.bloqueado(x, z, 0.3) || this.mapa.naPista(x, z)) continue;
          novo(sortearEstilo(), x, z, c.x, c.z, 'conversa');
        }
      }
      for (let k = 0; k < 2; k++) {   // turistas fotografando o monumento
        const a = Math.random() * Math.PI * 2, d = 9 + Math.random() * 5;
        const c = this.mapa.livreNaCalcada(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
        if (!this.mapa.bloqueado(c.x, c.z, 0.3) && !this.mapa.naPista(c.x, c.z)) novo('turista', c.x, c.z, p.x, p.z, 'foto');
      }
    }
  }

  /** quem levou objetada: cai duro pra frente (pegada Wobbly Life), fica uns segundos no chão e levanta */
  private quedas = new Map<THREE.Object3D, { t: number; dx: number; dz: number }>();
  /** derruba o pedestre mais perto de (x,z) (até `raio` m), empurrado na direção (dx,dz); true se derrubou alguém */
  derrubar(x: number, z: number, dx: number, dz: number, raio = 0.75): boolean {
    let alvo: THREE.Object3D | null = null, dm = raio;
    for (const g of [...this.lista.map((p) => p.b.grupo), ...this.parados.map((p) => p.b.grupo)]) {
      if (!g.visible || this.ocupado(g)) continue;
      const d = Math.hypot(g.position.x - x, g.position.z - z); if (d < dm) { dm = d; alvo = g; }
    }
    if (!alvo) return false;
    const L = Math.hypot(dx, dz) || 1;
    alvo.rotation.y = Math.atan2(dx, dz);   // de costas pra quem jogou: cai pra frente, na direção da pancada
    this.quedas.set(alvo, { t: 0, dx: dx / L, dz: dz / L });
    return true;
  }
  get caidos(): number { return this.quedas.size; }

  /** pedestre no colo do Marvin (agarrado) e pedestre voando (arremessado): o jogo controla a posição */
  private carregados = new Set<THREE.Object3D>();
  private voos = new Map<THREE.Object3D, THREE.Vector3>();
  /** pedestre em pé mais perto de (x,z), até `raio` m (pra agarrar) */
  maisPerto(x: number, z: number, raio = 1.6): THREE.Object3D | null {
    let alvo: THREE.Object3D | null = null, dm = raio;
    for (const g of [...this.lista.map((p) => p.b.grupo), ...this.parados.map((p) => p.b.grupo)]) {
      if (!g.visible || this.ocupado(g)) continue;
      const d = Math.hypot(g.position.x - x, g.position.z - z); if (d < dm) { dm = d; alvo = g; }
    }
    return alvo;
  }
  private ocupado(g: THREE.Object3D): boolean { return this.quedas.has(g) || this.carregados.has(g) || this.voos.has(g); }
  /** agarrou: o pedestre para de andar e fica deitado nos braços (quem chama posiciona todo quadro) */
  pegar(g: THREE.Object3D): void { this.carregados.add(g); this.quedas.delete(g); }
  /** arremessou: voa com gravidade, quica na parede e, ao cair, fica estatelado e levanta */
  lancar(g: THREE.Object3D, vel: THREE.Vector3): void { this.carregados.delete(g); this.voos.set(g, vel.clone()); }
  private animarVoos(dt: number): void {
    for (const [g, v] of this.voos) {
      v.y -= 18 * dt;
      const nx = g.position.x + v.x * dt, nz = g.position.z + v.z * dt;
      if (this.mapa.bloqueado(nx, nz, 0.25)) { v.x *= -0.4; v.z *= -0.4; } else { g.position.x = nx; g.position.z = nz; }
      g.position.y += v.y * dt;
      g.rotation.x += dt * 9;   // gira no ar, molenga
      if (g.position.y <= 0 && v.y < 0) {
        g.position.y = 0; this.voos.delete(g);
        g.rotation.y = Math.atan2(v.x, v.z);
        this.quedas.set(g, { t: 0.35, dx: v.x / (Math.hypot(v.x, v.z) || 1), dz: v.z / (Math.hypot(v.x, v.z) || 1) });   // já chega deitado
      }
    }
  }
  private animarQuedas(dt: number): void {
    for (const [g, q] of this.quedas) {
      q.t += dt;
      // 0,35 s caindo (escorrega um pouco), 2 s estatelado tremendo, 0,5 s levantando
      const deitado = Math.PI / 2 - 0.08;
      g.rotation.x = q.t < 0.35 ? deitado * (q.t / 0.35) ** 2 : q.t < 2.35 ? deitado + Math.sin(q.t * 30) * 0.02 * Math.max(0, 1 - (q.t - 0.35)) : q.t < 2.85 ? deitado * (1 - (q.t - 2.35) / 0.5) : 0;
      if (q.t < 0.5) {
        const nx = g.position.x + q.dx * 2.5 * dt, nz = g.position.z + q.dz * 2.5 * dt;
        if (!this.mapa.bloqueado(nx, nz, 0.25)) { g.position.x = nx; g.position.z = nz; }
      }
      if (q.t >= 2.85) { g.rotation.x = 0; this.quedas.delete(g); }
    }
  }

  /** pra testes: posição dos NPCs visíveis (andando e parados) */
  posicoes(): { x: number; z: number; parado: boolean }[] {
    return [...this.lista.map((p) => ({ g: p.b.grupo, parado: false })), ...this.parados.map((p) => ({ g: p.b.grupo, parado: true }))]
      .filter((o) => o.g.visible).map((o) => ({ x: o.g.position.x, z: o.g.position.z, parado: o.parado }));
  }

  /** pontos de calçada a cada ~4 m (calculados uma vez) e os que estão perto do jogador (refeitos quando ele anda 15 m) */
  private amostras: { pts: P2[]; i: number; u: number; x: number; z: number }[] | null = null;
  private anel: { pts: P2[]; i: number; u: number; x: number; z: number }[] = [];
  private anelEm: [number, number] = [1e9, 1e9];
  /** põe o pedestre numa calçada a 25–70 m do jogador; false se não achou lugar */
  private reciclar(p: Pedestre, jogador: THREE.Vector3): boolean {
    if (!this.amostras) {
      this.amostras = [];
      for (const pts of this.cs) for (let i = 0; i < pts.length - 1; i++) {
        const L = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
        for (let u = 0; u < 1; u += 4 / Math.max(L, 4)) {
          const x = pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * u, z = pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * u;
          if (!this.mapa.bloqueado(x, z, 0.3) && !this.mapa.naPista(x, z)) this.amostras.push({ pts, i, u, x, z });
        }
      }
    }
    if (Math.hypot(jogador.x - this.anelEm[0], jogador.z - this.anelEm[1]) > 15) {
      this.anelEm = [jogador.x, jogador.z];
      const comD = this.amostras.map((a) => ({ a, d: Math.hypot(a.x - jogador.x, a.z - jogador.z) })).filter((o) => o.d > 22);
      this.anel = comD.filter((o) => o.d < 70).map((o) => o.a);
      // praça ou cais sem calçada perto: usa os 80 pontos de calçada mais próximos que existirem
      if (this.anel.length < 20) this.anel = comD.sort((x, y) => x.d - y.d).slice(0, 80).map((o) => o.a);
    }
    if (!this.anel.length) return false;
    const a = this.anel[Math.floor(Math.random() * this.anel.length)]!;
    p.pts = a.pts; p.i = a.i; p.t = a.u; p.dir = Math.random() < 0.5 ? 1 : -1; p.estado = 'andar'; p.pensar = Math.random() * 2;
    p.b.grupo.position.set(a.x, 0, a.z);
    return true;
  }

  /** pontas de uma faixa (calçada de um lado e do outro) */
  private pontas(f: FaixaJson): [P2, P2] {
    const lx = Math.cos(f.rumo), lz = -Math.sin(f.rumo), m = f.larg / 2 + 1.2;
    return [[f.x - lx * m, f.z - lz * m], [f.x + lx * m, f.z + lz * m]];
  }
  /** põe o pedestre no caminho de calçada mais perto de um ponto (depois de atravessar ou sair do prédio) */
  private grudarNoCaminho(p: Pedestre, x: number, z: number): void {
    let melhor = Infinity;
    for (const pts of this.cs) for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(ax + dx * k - x, az + dz * k - z);
      if (d < melhor) { melhor = d; p.pts = pts; p.i = i; p.t = k; }
    }
    p.dir = Math.random() < 0.5 ? 1 : -1;
  }
  /** anda em linha reta até um ponto; true quando chegou */
  private irPara(p: Pedestre, alvo: P2, dt: number): boolean {
    const g = p.b.grupo, dx = alvo[0] - g.position.x, dz = alvo[1] - g.position.z, d = Math.hypot(dx, dz);
    if (d < 0.08) return true;
    const passo = Math.min(d, p.vel * dt);
    g.position.x += (dx / d) * passo; g.position.z += (dz / d) * passo; g.rotation.y = Math.atan2(dx, dz);
    return false;
  }

  atualizar(dt: number, t: number, jogador: THREE.Vector3, dentro: boolean): void {
    this.animarQuedas(dt); this.animarVoos(dt);
    for (const p of this.parados) {
      const g = p.b.grupo, longe = dentro || Math.hypot(g.position.x - jogador.x, g.position.z - jogador.z) > 75;
      g.visible = !longe;
      if (longe || this.ocupado(g)) { if (this.ocupado(g)) g.visible = true; continue; }
      if (p.tipo === 'foto') {
        // turista: tira foto por uns segundos, depois passeia em volta e escolhe outro ângulo
        const ciclo = (t + p.fase) % 14, fotografando = ciclo < 5;
        let anda = false;
        if (!fotografando && p.base) {
          if (!p.alvo || ciclo < 5.1) { const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 2.5; p.alvo = [p.base[0] + Math.cos(a) * r, p.base[1] + Math.sin(a) * r]; }
          const dx = p.alvo[0] - g.position.x, dz = p.alvo[1] - g.position.z, d = Math.hypot(dx, dz);
          if (d > 0.1 && !this.mapa.bloqueado(g.position.x + (dx / d) * 0.3, g.position.z + (dz / d) * 0.3, 0.25)) {
            const passo = Math.min(d, 0.8 * dt); g.position.x += (dx / d) * passo; g.position.z += (dz / d) * passo; g.rotation.y = Math.atan2(dx, dz); anda = true;
          }
        }
        const sw = anda ? Math.sin((t + p.fase) * 6) * 0.5 : 0;
        p.b.pernas[0]!.rotation.x = sw; p.b.pernas[1]!.rotation.x = -sw;
        const braco = fotografando ? -1.5 : -sw * 0.8;
        p.b.bracos[0]!.rotation.x = fotografando ? -1.5 : sw * 0.8; p.b.bracos[1]!.rotation.x = braco;
        p.b.bracos[0]!.rotation.z = fotografando ? -0.35 : 0; p.b.bracos[1]!.rotation.z = fotografando ? 0.35 : 0;
      } else {                   // conversa: gesticula de vez em quando
        const gesto = Math.max(0, Math.sin((t + p.fase) * 1.3)) * 0.6;
        p.b.bracos[1]!.rotation.x = -gesto; p.b.bracos[0]!.rotation.x = Math.sin((t + p.fase) * 0.7) * 0.08;
        g.rotation.z = Math.sin((t + p.fase) * 0.9) * 0.015;
      }
    }
    let reciclados = 0;
    for (const p of this.lista) {
      const g = p.b.grupo;
      const dist = Math.hypot(g.position.x - jogador.x, g.position.z - jogador.z);
      // longe do Marvin: reaparece numa calçada perto dele (fora da vista), pra rua em volta nunca ficar vazia
      if (!dentro && dist > 80 && reciclados < 3 && !this.ocupado(g) && (p.estado === 'andar' || p.estado === 'dentro')) { if (this.reciclar(p, jogador)) { reciclados++; continue; } }
      const longe = dentro || dist > 75;
      if (longe) { g.visible = false; continue; }
      // sombra só de quem está perto (sombra é o que mais pesa no celular)
      const sombra = dist < 30;
      if (p.sombra !== sombra) { p.sombra = sombra; g.traverse((o) => { o.castShadow = sombra; }); }
      g.visible = p.estado !== 'dentro';
      if (this.ocupado(g)) { g.visible = true; continue; }   // estatelado, no colo ou voando: não anda
      let andou = false;
      // para quando o Marvin está colado
      const colado = Math.hypot(g.position.x - jogador.x, g.position.z - jogador.z) < 1.2;
      switch (p.estado) {
        case 'esperar': {
          // espera o sinal fechar pros carros (faixa sem semáforo: só uma olhada pros lados)
          p.espera -= dt;
          const cor = this.sinal?.cor(p.faixa!) ?? null;
          if ((cor === null && p.espera <= 0) || (cor === 'vermelho' && p.espera <= 0)) p.estado = 'atravessar';
          // olha pros lados enquanto espera
          g.rotation.y += Math.sin((t + p.fase) * 1.5) * dt * 0.6;
          break;
        }
        case 'atravessar':
          if (!colado) { andou = true; if (this.irPara(p, p.para!, dt * 1.15)) { p.ultimaFaixa = p.faixa; this.grudarNoCaminho(p, p.para![0], p.para![1]); p.estado = 'andar'; p.pensar = 3; } }
          break;
        case 'entrar':
          andou = true;
          if (this.irPara(p, p.para!, dt)) { p.estado = 'dentro'; p.espera = 6 + Math.random() * 18; }
          break;
        case 'dentro':
          p.espera -= dt;
          if (p.espera <= 0) { p.estado = 'sair'; g.visible = true; }
          break;
        case 'sair':
          andou = true;
          if (this.irPara(p, p.de!, dt)) { this.grudarNoCaminho(p, p.de![0], p.de![1]); p.estado = 'andar'; p.pensar = 4; }
          break;
        default: {
          if (!colado) {
            const a = p.pts[p.i]!, b = p.pts[p.i + 1]!;
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            p.t += (p.vel * dt * p.dir) / L;
            if (p.t > 1) { if (p.i < p.pts.length - 2) { p.i++; p.t = 0; } else { p.t = 1; p.dir = -1; } }
            if (p.t < 0) { if (p.i > 0) { p.i--; p.t = 1; } else { p.t = 0; p.dir = 1; } }
          }
          const a2 = p.pts[p.i]!, b2 = p.pts[p.i + 1]!;
          const cx = a2[0] + (b2[0] - a2[0]) * p.t, cz = a2[1] + (b2[1] - a2[1]) * p.t;
          // sai da linha do meio: faixa própria + leve zigue-zague; quem vai num sentido puxa pra direita
          const sx = b2[0] - a2[0], sz = b2[1] - a2[1], sL = Math.hypot(sx, sz) || 1;
          let off = p.lado + p.dir * 0.35 + Math.sin(t * 0.4 + p.fase) * 0.25;
          let nx = cx - (sz / sL) * off, nz = cz + (sx / sL) * off;
          if (this.mapa.bloqueado(nx, nz, 0.25) || this.mapa.naPista(nx, nz)) { off *= 0.3; nx = cx - (sz / sL) * off; nz = cz + (sx / sL) * off; }
          // não entra em prédio nem anda pelo meio da pista: dá meia-volta
          if (this.mapa.bloqueado(nx, nz, 0.25) || this.mapa.naPista(nx, nz)) { p.dir = p.dir > 0 ? -1 : 1; continue; }
          g.position.set(nx, 0, nz);
          g.rotation.y = Math.atan2((b2[0] - a2[0]) * p.dir, (b2[1] - a2[1]) * p.dir);
          andou = !colado;
          // de vez em quando decide: atravessar na faixa mais perto, ou entrar num prédio do lado
          p.pensar -= dt;
          if (p.pensar <= 0) {
            p.pensar = 1 + Math.random();
            const faixa = this.sinal?.faixas.find((f) => f !== p.ultimaFaixa && Math.hypot(f.x - nx, f.z - nz) < f.larg / 2 + 4);
            if (faixa && Math.random() < 0.6) {
              const [e1, e2] = this.pontas(faixa), perto = Math.hypot(e1[0] - nx, e1[1] - nz) < Math.hypot(e2[0] - nx, e2[1] - nz);
              const de = perto ? e1 : e2, para = perto ? e2 : e1;
              if (!this.mapa.bloqueado(para[0], para[1], 0.3)) { p.faixa = faixa; p.de = de; p.para = para; p.estado = 'esperar'; p.espera = 0.8 + Math.random(); g.position.set(de[0], 0, de[1]); g.rotation.y = Math.atan2(para[0] - de[0], para[1] - de[1]); }
            } else if (Math.random() < 0.08) {
              // porta: um dos lados da calçada encosta num prédio
              const dx = b2[0] - a2[0], dz = b2[1] - a2[1], L = Math.hypot(dx, dz) || 1;
              for (const lado of [1, -1]) {
                const px = nx - (dz / L) * 2.4 * lado, pz = nz + (dx / L) * 2.4 * lado;
                if (this.mapa.bloqueado(px, pz, 0.1) && !this.mapa.naPista(px, pz)) {
                  p.de = [nx, nz]; p.para = [nx - (dz / L) * 1.3 * lado, nz + (dx / L) * 1.3 * lado]; p.estado = 'entrar'; break;
                }
              }
            }
          }
        }
      }
      const sw = andou ? Math.sin((t + p.fase) * 7 * p.vel) * 0.55 : 0;
      p.b.pernas[0]!.rotation.x = sw; p.b.pernas[1]!.rotation.x = -sw; p.b.bracos[0]!.rotation.x = -sw * 0.8; p.b.bracos[1]!.rotation.x = sw * 0.8;
    }
  }

  /** quantos estão em cada estado (pra testes) */
  estados(): Record<string, number> {
    const r: Record<string, number> = {};
    for (const p of this.lista) r[p.estado] = (r[p.estado] ?? 0) + 1;
    return r;
  }
}
