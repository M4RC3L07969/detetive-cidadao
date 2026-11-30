// Veículos de pilotar (pegada Wobbly Life): helicóptero na Praça XV, aviãozinho teco-teco, barquinho no cais e táxi amarelo.
// Chega perto e aperta E. Física de brinquedo: bate em prédio ou pousa rápido demais → o Marvin é ejetado com tombo.
import * as THREE from 'three';
import { scene, sign } from '../motor';
import { NX } from '../niteroi';
import { carro } from '../transito';
import { dist2, type Ctx, type Interacao } from './ctx';

type Tipo = 'heli' | 'aviao' | 'barco' | 'carro';
interface Veic {
  tipo: Tipo; nome: string; emoji: string; g: THREE.Group;
  base: { x: number; y: number; z: number; rumo: number };
  vel: THREE.Vector3; rumo: number; incl: number; arfagem: number; giroHelice: number;
  /** caído/quebrado: volta pra base em alguns segundos */
  volta: number;
}

const M = (cor: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.45, ...extra });
const VIDRO = new THREE.MeshStandardMaterial({ color: 0x9ad7ff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45 });

function add(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o;
}

function modeloHeli(): THREE.Group {
  const g = new THREE.Group(), corpo = M(0xd62828), escuro = M(0x2b2f36);
  // cabine: metade de baixo pintada, metade de cima de vidro (dá pra ver o Marvin pilotando)
  const cab = add(g, new THREE.SphereGeometry(1.25, 20, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), corpo, 0, 1.5, 0.3); cab.scale.set(1, 0.9, 1.3);
  const bolha = add(g, new THREE.SphereGeometry(1.25, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), VIDRO, 0, 1.5, 0.3); bolha.scale.set(1, 1.0, 1.3);
  add(g, new THREE.CylinderGeometry(0.22, 0.35, 3.6, 10), corpo, 0, 1.75, -2.4).rotation.x = Math.PI / 2;
  add(g, new THREE.BoxGeometry(0.08, 1.0, 0.6), corpo, 0, 2.15, -4.1);
  const rotorCauda = new THREE.Group(); rotorCauda.position.set(0.15, 2.2, -4.1); rotorCauda.name = 'rotorCauda'; g.add(rotorCauda);
  add(rotorCauda, new THREE.BoxGeometry(0.04, 1.1, 0.12), escuro);
  for (const s of [-1, 1]) {   // esquis
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), escuro, s * 0.9, 0.12, 0.2).rotation.x = Math.PI / 2;
    for (const z of [-0.5, 1.0]) add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), escuro, s * 0.75, 0.45, z).rotation.z = s * 0.4;
  }
  add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10), escuro, 0, 2.75, 0.3);
  const rotor = new THREE.Group(); rotor.position.set(0, 3.0, 0.3); rotor.name = 'rotor'; g.add(rotor);
  for (const a of [0, Math.PI / 2]) { const pa = add(rotor, new THREE.BoxGeometry(7.5, 0.05, 0.28), escuro); pa.rotation.y = a; }
  return g;
}

function modeloAviao(): THREE.Group {
  const g = new THREE.Group(), amarelo = M(0xf2c200), azul = M(0x1d4f91), escuro = M(0x2b2f36);
  const fus = add(g, new THREE.CylinderGeometry(0.55, 0.3, 5.2, 14), amarelo, 0, 1.3, -0.3); fus.rotation.x = Math.PI / 2;
  add(g, new THREE.SphereGeometry(0.56, 14, 10), amarelo, 0, 1.3, 2.3);
  add(g, new THREE.BoxGeometry(8.4, 0.12, 1.3), amarelo, 0, 1.75, 0.6);         // asa
  add(g, new THREE.BoxGeometry(8.5, 0.05, 0.25), azul, 0, 1.82, 0.6);           // faixa na asa
  add(g, new THREE.BoxGeometry(2.8, 0.08, 0.7), amarelo, 0, 1.45, -2.7);        // estabilizador
  add(g, new THREE.BoxGeometry(0.08, 0.9, 0.8), azul, 0, 1.9, -2.7);            // leme
  const cab = add(g, new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), VIDRO, 0, 1.75, 0.6); cab.scale.set(1, 0.9, 1.6);
  for (const s of [-1, 1]) {   // trem de pouso
    add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), escuro, s * 0.6, 0.65, 1.2).rotation.z = s * 0.35;
    add(g, new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), escuro, s * 0.8, 0.28, 1.2).rotation.z = Math.PI / 2;
  }
  add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), escuro, 0, 0.12, -2.7).rotation.z = Math.PI / 2;
  const helice = new THREE.Group(); helice.position.set(0, 1.3, 2.88); helice.name = 'rotor'; g.add(helice);
  add(helice, new THREE.BoxGeometry(2.0, 0.16, 0.05), escuro);
  add(helice, new THREE.SphereGeometry(0.16, 10, 8), M(0xd62828));
  return g;
}

function modeloBarco(): THREE.Group {
  const g = new THREE.Group(), madeira = M(0xb5651d, { roughness: 0.8 }), branco = M(0xffffff);
  const forma = new THREE.Shape(); forma.moveTo(-0.9, -1.8); forma.lineTo(0.9, -1.8); forma.lineTo(0.9, 1.0); forma.quadraticCurveTo(0.6, 2.0, 0, 2.4); forma.quadraticCurveTo(-0.6, 2.0, -0.9, 1.0); forma.closePath();
  const casco = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.7, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08 }), madeira);
  casco.rotation.x = Math.PI / 2; casco.position.y = 0.42;   // casco baixo; as laterais sobem em volta casco.castShadow = true; g.add(casco);
  // borda branca só em volta (dá pra ver o fundo do barco e o Marvin sentado dentro)
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.14, 0.45, 3.0), madeira, sx * 0.93, 0.62, -0.3);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.18, 0.08, 3.0), branco, sx * 0.93, 0.87, -0.3);
  add(g, new THREE.BoxGeometry(1.95, 0.5, 0.14), madeira, 0, 0.62, -1.8);
  for (const sx of [-1, 1]) { const b = add(g, new THREE.BoxGeometry(0.14, 0.45, 1.6), madeira, sx * 0.48, 0.62, 1.75); b.rotation.y = -sx * 0.55; }
  add(g, new THREE.BoxGeometry(1.7, 0.05, 3.4), M(0x7a4a26, { roughness: 0.9 }), 0, 0.44, 0);   // assoalho
  add(g, new THREE.BoxGeometry(1.6, 0.1, 0.4), M(0x1aa6b7), 0, 0.62, -0.6);         // banco
  add(g, new THREE.BoxGeometry(0.45, 0.6, 0.45), M(0x2b2f36), 0, 0.9, -1.95);   // motor de popa
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), M(0x2b2f36), 0, 0.35, -2.05);
  const helice = new THREE.Group(); helice.position.set(0, 0.0, -2.1); helice.name = 'rotor'; g.add(helice);
  add(helice, new THREE.BoxGeometry(0.4, 0.06, 0.04), M(0x9aa4b1, { metalness: 0.7 }));
  return g;
}

export class Pilotar {
  private veics: Veic[] = [];
  private atual: Veic | null = null;
  private hud: HTMLDivElement;
  private espuma: { s: THREE.Mesh; vida: number }[] = [];

  constructor(private c: Ctx, private aoBater: (forca: number) => void) {
    const m = c.mapa, p = m.pontos;
    this.hud = document.createElement('div'); this.hud.hidden = true;
    Object.assign(this.hud.style, { position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', zIndex: '15', background: 'rgba(19,35,58,.9)', color: '#fff', padding: '6px 14px', borderRadius: '14px', font: '700 13px Inter, sans-serif', textAlign: 'center', pointerEvents: 'none', maxWidth: 'calc(100vw - 32px)' });
    document.body.append(this.hud);
    // helicóptero e avião na parte aberta da Praça XV; barquinho na água em frente às Barcas
    const livre = (dx: number, dz: number) => { const l = m.livrePerto(p.chafariz.x + dx, p.chafariz.z + dz); return { x: l.x, z: l.z }; };
    const h = livre(-22, 18), a = livre(30, -25);
    // táxi amarelo estacionado na praça (lugar com 3 m de folga em volta pra manobrar)
    let tx = livre(8, 22);
    for (let r = 0; r < 40; r += 2) { const q = livre(8 + r, 22 - r); if ([[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([dx, dz]) => !m.bloqueado(q.x + dx!, q.z + dz!, 0.8))) { tx = q; break; } }
    this.criar('carro', 'Táxi', '🚕', carro(0xffd23f, 4.4, 'taxi'), tx.x, tx.z, 0);
    this.criar('heli', 'Helicóptero', '🚁', modeloHeli(), h.x, h.z, 0);
    this.criar('aviao', 'Aviãozinho', '✈️', modeloAviao(), a.x, a.z, Math.atan2(p.barcas.x - a.x, p.barcas.z - a.z));
    // heliponto: círculo com H no chão
    const hp = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.9 }));
    hp.rotation.x = -Math.PI / 2; hp.position.set(h.x, m.alturaChao(h.x, h.z) + 0.03, h.z); hp.receiveShadow = true; scene.add(hp);
    for (const [w, d, x] of [[0.35, 2.4, -0.7], [0.35, 2.4, 0.7], [1.4, 0.35, 0]] as const) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xffd23f })); t.rotation.x = -Math.PI / 2; t.position.set(h.x + x, hp.position.y + 0.01, h.z); scene.add(t);
    }
    // água mais perto das Barcas (procura em volta)
    let melhor: { x: number; z: number } | null = null, dm = Infinity;
    for (let a2 = 0; a2 < Math.PI * 2; a2 += Math.PI / 24) for (let d = 6; d < 90; d += 3) {
      const x = p.barcas.x + Math.cos(a2) * d, z = p.barcas.z + Math.sin(a2) * d;
      if (m.naAgua(x, z) && m.naAgua(x + 4, z) && m.naAgua(x - 4, z) && m.naAgua(x, z + 4) && m.naAgua(x, z - 4)) { if (d < dm) { dm = d; melhor = { x, z }; } break; }
    }
    if (melhor) {
      this.criar('barco', 'Barquinho', '🚤', modeloBarco(), melhor.x, melhor.z, Math.atan2(melhor.x - p.barcas.x, melhor.z - p.barcas.z), -1.75);
      // rota de Niterói: boia com placa baía adentro, na direção pra longe do cais
      const dx = melhor.x - p.barcas.x, dz = melhor.z - p.barcas.z, L = Math.hypot(dx, dz) || 1;
      let x = melhor.x, z = melhor.z;
      for (let d = 10; d <= 160; d += 5) { const nx = melhor.x + (dx / L) * d, nz = melhor.z + (dz / L) * d; if (!m.naAgua(nx, nz)) break; x = nx; z = nz; }
      this.portoRio = { x, z };
      const boia = new THREE.Group();
      add(boia, new THREE.CylinderGeometry(1.6, 2.0, 1.2, 20), M(0xff6b35), 0, -1.5, 0);
      add(boia, new THREE.CylinderGeometry(0.12, 0.12, 4.5, 8), M(0xffffff), 0, 0.8, 0);
      add(boia, new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: 0.8 }), 0, 3.2, 0);
      // facho de luz bem alto: marca a rota de Niterói pra quem vem voando (helicóptero e avião)
      const facho = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 150, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
      facho.position.y = 75; boia.add(facho);
      boia.position.set(x, 0, z); scene.add(boia); this.boia = boia;
      for (const k of [0, Math.PI]) sign('⛴️ NITERÓI →', 4.2, 0.9, '#13233a', '#ffd23f', x, 2.2, z, Math.atan2(dx, dz) + Math.PI / 2 + k);
    }
    // píer em Niterói (lado norte, beira do mar) com um barquinho pra voltar
    const pier = new THREE.Group();
    add(pier, new THREE.BoxGeometry(3, 0.3, 9), M(0x8a6a45, { roughness: 0.9 }), 0, 0.15, -4);
    for (const [px, pz] of [[-1.3, -8], [1.3, -8], [-1.3, -1], [1.3, -1]] as const) add(pier, new THREE.CylinderGeometry(0.15, 0.15, 2.5, 8), M(0x5a3a1a), px, -0.9, pz);
    const volta = modeloBarco(); volta.position.set(2.8, -0.5, -6.5); volta.rotation.y = Math.PI; pier.add(volta);
    pier.position.set(this.pierNiteroi.x, 0, this.pierNiteroi.z + 2); scene.add(pier);
    sign('🚤 BARQUINHO PRO RIO', 3.6, 0.7, '#ff6b35', '#ffffff', this.pierNiteroi.x, 2.6, this.pierNiteroi.z + 1, 0);
  }

  /** boia da rota pra Niterói (no mar da Praça XV) e o píer de volta em Niterói */
  portoRio: { x: number; z: number } | null = null;
  /** espera (s) até poder dar outra meia-volta no fim do mapa */
  private fimDoMapa = 0;
  private boia: THREE.Group | null = null;
  readonly pierNiteroi = { x: NX + 40, z: -29 };
  /** o jogo troca de lugar (Niterói ↔ mar da Praça XV) */
  aoIrNiteroi: (() => void) | null = null;
  aoVoltarRio: (() => void) | null = null;
  /** de volta do píer de Niterói: o Marvin aparece pilotando o barquinho perto da boia */
  chegarDoMar(): void {
    const b = this.veics.find((v) => v.tipo === 'barco'), r = this.portoRio; if (!b || !r) return;
    b.volta = 0; b.g.rotation.set(0, 0, 0);
    const dx = b.base.x - r.x, dz = b.base.z - r.z, L = Math.hypot(dx, dz) || 1;
    b.g.position.set(r.x + (dx / L) * 14, b.base.y, r.z + (dz / L) * 14); b.rumo = Math.atan2(dx, dz); b.g.rotation.y = b.rumo;
    this.entrar(b);
    // já põe o Marvin no barco (a câmera é posicionada logo em seguida)
    this.c.heroi.position.set(b.g.position.x, b.g.position.y + 0.45, b.g.position.z); this.c.heroi.rotation.set(0, b.rumo, 0); this.c.ctl.yaw = b.rumo + Math.PI;
  }

  private criar(tipo: Tipo, nome: string, emoji: string, g: THREE.Group, x: number, z: number, rumo: number, y?: number): void {
    const yy = y ?? this.c.mapa.alturaChao(x, z);
    g.position.set(x, yy, z); g.rotation.y = rumo; scene.add(g);
    this.veics.push({ tipo, nome, emoji, g, base: { x, y: yy, z, rumo }, vel: new THREE.Vector3(), rumo, incl: 0, arfagem: 0, giroHelice: 0, volta: 0 });
  }

  get pilotando(): boolean { return !!this.atual; }
  /** onde cada veículo fica estacionado (legenda do mapa completo) */
  get lugares(): { nome: string; emoji: string; x: number; z: number }[] { return this.veics.map((v) => ({ nome: v.nome, emoji: v.emoji, x: v.base.x, z: v.base.z })); }
  /** distância da câmera enquanto pilota */
  get distanciaCamera(): number | null { return !this.atual ? null : this.atual.tipo === 'aviao' ? 16 : this.atual.tipo === 'heli' ? 13 : this.atual.tipo === 'carro' ? 10 : 9; }

  interacao(): Interacao | null {
    const h = this.c.heroi.position;
    if (this.atual) {
      const v = this.atual, chao = this.chaoEm(v.g.position.x, v.g.position.z);
      if (v.tipo === 'barco') {
        const terra = this.terraPerto(v.g.position.x, v.g.position.z);
        return terra ? { rotulo: '🚤 Descer no cais', fazer: () => this.sair(terra), dist: 0 } : { rotulo: '🚤 Chegue perto da terra pra descer', fazer: () => {}, dist: 0 };
      }
      if (v.tipo === 'carro') return v.vel.length() < 3 ? { rotulo: '🚕 Descer do táxi', fazer: () => this.sair(), dist: 0 } : { rotulo: '🚕 Freie (S) pra descer', fazer: () => {}, dist: 0 };
      const noChao = v.g.position.y - chao < 0.3 && v.vel.length() < 3;
      const telhado = this.c.mapa.alturaEm(v.g.position.x, v.g.position.z) > 0.5;
      if (noChao && !telhado) return { rotulo: `${v.emoji} Descer`, fazer: () => this.sair(), dist: 0 };
      return { rotulo: telhado && noChao ? `${v.emoji} Pouse na rua pra descer` : `${v.emoji} Pouse pra descer`, fazer: () => {}, dist: 0 };
    }
    if (this.c.sala() === 'niteroi' && dist2(this.pierNiteroi, h) < 4) return { rotulo: '🚤 Voltar de barquinho pro Rio', fazer: () => this.aoVoltarRio?.(), dist: 0 };
    if (this.c.dentro() || this.c.marvin.skate) return null;
    for (const v of this.veics) {
      if (v.volta > 0) continue;
      const d = dist2(v.g.position, h);
      if (d < (v.tipo === 'barco' ? 7 : 4.5)) return { rotulo: `${v.emoji} ${v.tipo === 'carro' ? 'Dirigir' : 'Pilotar'} ${v.nome}`, fazer: () => this.entrar(v), dist: d };
    }
    return null;
  }

  private entrar(v: Veic): void {
    this.atual = v; v.vel.set(0, 0, 0); v.rumo = v.g.rotation.y;
    this.hud.hidden = false; this.c.som.boing(0.15);
    this.c.notinha(v.tipo === 'heli' ? '🚁 Espaço sobe, C desce, W/S frente/trás, A/D gira' : v.tipo === 'aviao' ? '✈️ W acelera, A/D vira, Espaço sobe o nariz, C desce. Decola acima de 60 km/h' : v.tipo === 'carro' ? '🚕 W acelera, S freia/ré, A/D vira, Shift turbo. Cuidado com os pedestres!' : '🚤 W acelera, S ré, A/D vira', 'var(--ink)');
  }

  private sair(onde?: { x: number; z: number }): void {
    const v = this.atual; if (!v) return;
    const h = this.c.heroi;
    const p = onde ?? this.c.mapa.livrePerto(v.g.position.x + Math.cos(v.rumo) * 2.5, v.g.position.z - Math.sin(v.rumo) * 2.5);
    h.position.set(p.x, 0, p.z); h.rotation.set(0, v.rumo, 0); h.scale.setScalar(1);
    this.atual = null; this.hud.hidden = true; v.vel.set(0, 0, 0);
  }

  /** chão pra pousar: rua/degrau ou telhado do prédio */
  private chaoEm(x: number, z: number): number {
    const m = this.c.mapa;
    if (m.naAgua(x, z) && m.alturaEm(x, z) <= 0) return -1.75;
    return Math.max(m.alturaChao(x, z), m.alturaEm(x, z));
  }
  private terraPerto(x: number, z: number): { x: number; z: number } | null {
    for (let d = 2; d <= 8; d += 2) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!this.c.mapa.bloqueado(px, pz)) return { x: px, z: pz };
    }
    return null;
  }

  /** avião/helicóptero caiu: o jogo escurece a tela, roda `fazer` (Marvin e veículo de volta à base) e mostra a mensagem */
  aoCair: ((fazer: () => void, msg: string) => void) | null = null;

  /** bateu: avião/helicóptero → morre na hora e volta pro ponto de partida; barco → Marvin ejetado com tombo */
  private bater(forca: number): void {
    const v = this.atual; if (!v) return;
    if ((v.tipo === 'heli' || v.tipo === 'aviao') && this.aoCair) {
      this.atual = null; this.hud.hidden = true;
      this.c.som.pof(1.5); this.c.marvin.expressao('choro', 3);
      const h = this.c.heroi;
      this.aoCair(() => {
        v.volta = 0; v.vel.set(0, 0, 0); v.incl = 0; v.arfagem = 0; v.rumo = v.base.rumo;
        v.g.position.set(v.base.x, v.base.y, v.base.z); v.g.rotation.set(0, v.base.rumo, 0);
        // Marvin em pé ao lado do veículo, de frente pra ele, pronto pra tentar de novo
        const p = this.c.mapa.livreNaCalcada(v.base.x - Math.sin(v.base.rumo + Math.PI / 2) * 4, v.base.z - Math.cos(v.base.rumo + Math.PI / 2) * 4);
        h.position.set(p.x, 0, p.z); h.scale.setScalar(1);
        const olha = Math.atan2(v.base.x - p.x, v.base.z - p.z); h.rotation.set(0, olha, 0); this.c.ctl.yaw = olha + Math.PI;
      }, `💥 ${v.nome} caiu! De volta à Praça XV pra tentar de novo`);
      return;
    }
    const h = this.c.heroi, p = this.c.mapa.livreNaCalcada(v.g.position.x, v.g.position.z);
    this.atual = null; this.hud.hidden = true;
    h.position.set(p.x, 0, p.z); h.rotation.set(0, v.rumo, 0); h.scale.setScalar(1);
    v.volta = 4; v.vel.set(0, -3, 0);
    this.c.som.pof(1.3); this.c.avisar(`💥 ${v.nome} bateu! O Marvin saiu voando`, 'var(--bad)');
    this.aoBater(Math.min(16, forca));
  }

  atualizar(dt: number, t: number): void {
    const { ctl, heroi } = this.c;
    for (const v of this.veics) {
      const rotor = v.g.getObjectByName('rotor'), cauda = v.g.getObjectByName('rotorCauda');
      const ligado = v === this.atual;
      v.giroHelice += dt * (ligado ? (v.tipo === 'barco' ? 30 : 40) : 0) * (v.tipo === 'aviao' ? Math.min(1, 0.3 + v.vel.length() / 20) : 1);
      if (rotor) { if (v.tipo === 'heli') rotor.rotation.y = v.giroHelice; else rotor.rotation.z = v.giroHelice; }
      if (cauda) cauda.rotation.x = v.giroHelice * 2;
      if (v.tipo === 'barco' && !ligado) { v.g.position.y = v.base.y + Math.sin(t * 1.6) * 0.06; v.g.rotation.z = Math.sin(t * 1.2) * 0.04; }
      if (v.volta > 0) {   // destroço cai e depois reaparece na base
        v.volta -= dt; v.g.rotation.z += dt * 2;
        v.g.position.y = Math.max(this.chaoEm(v.g.position.x, v.g.position.z), v.g.position.y + v.vel.y * dt); v.vel.y -= 9 * dt;
        if (v.volta <= 0) { v.g.position.set(v.base.x, v.base.y, v.base.z); v.g.rotation.set(0, v.base.rumo, 0); v.rumo = v.base.rumo; v.vel.set(0, 0, 0); }
      }
    }
    if (this.boia) { this.boia.position.y = Math.sin(t * 1.4) * 0.15; this.boia.rotation.z = Math.sin(t * 1.1) * 0.05; }
    const v = this.atual; if (!v || !this.c.ativo()) return;
    const dir = ctl.direcao(), frente = -dir.z, lado = dir.x, sobe = ctl.subindo ? 1 : ctl.abaixado ? -1 : 0, turbo = ctl.correndo ? 1.5 : 1;
    const g = v.g, p = g.position, chao = this.chaoEm(p.x, p.z);
    if (v.tipo === 'heli') {
      v.rumo -= lado * dt * 1.6;
      const fx = Math.sin(v.rumo), fz = Math.cos(v.rumo), alvo = 18 * frente * turbo;
      const vf = v.vel.x * fx + v.vel.z * fz;
      const nv = vf + (alvo - vf) * Math.min(1, dt * 1.2);
      v.vel.x = fx * nv; v.vel.z = fz * nv;
      v.vel.y += ((sobe * 7) - v.vel.y) * Math.min(1, dt * 2);
      v.incl += ((-frente * 0.25) - v.incl) * Math.min(1, dt * 3);   // inclina o nariz pra frente andando
      v.arfagem += ((lado * 0.25) - v.arfagem) * Math.min(1, dt * 3);
      g.rotation.set(-v.incl, v.rumo, v.arfagem, 'YXZ');
    } else if (v.tipo === 'aviao') {
      const vel = v.vel.length(), voando = p.y - chao > 0.4;
      const acel = frente > 0 ? 9 : frente < 0 ? -12 : -1.5;
      let veloc = Math.max(0, Math.min(38 * turbo, vel + acel * dt));
      v.arfagem += ((voando ? lado * 0.7 : 0) - v.arfagem) * Math.min(1, dt * 2.5);   // asa inclina na curva
      v.rumo -= lado * dt * (voando ? 1.1 : 0.9);
      const decola = veloc > 17;
      let alvoPitch = sobe * 0.45;
      if (!voando && !decola) alvoPitch = 0;
      if (voando && veloc < 14) { alvoPitch = -0.5; this.c.notinha('⚠️ Muito devagar: o avião está caindo!', 'var(--bad)'); }   // estol
      v.incl += (alvoPitch - v.incl) * Math.min(1, dt * 2);
      const cp = Math.cos(v.incl);
      v.vel.set(Math.sin(v.rumo) * cp * veloc, Math.sin(v.incl) * veloc - (voando && veloc < 14 ? 6 : 0), Math.cos(v.rumo) * cp * veloc);
      if (!voando && v.vel.y < 0) v.vel.y = 0;
      g.rotation.set(-v.incl, v.rumo, v.arfagem, 'YXZ');
    } else if (v.tipo === 'carro') {
      // carro: acelera/freia, vira proporcional à velocidade (parado não gira), derrapa um pouco
      const fx = Math.sin(v.rumo), fz = Math.cos(v.rumo), vf = v.vel.x * fx + v.vel.z * fz;
      const alvo = (frente > 0 ? 22 : frente < 0 ? (vf > 1 ? 0 : -6) : vf * 0.97) * (frente > 0 ? turbo : 1);
      const nv = vf + (alvo - vf) * Math.min(1, dt * (frente < 0 && vf > 1 ? 2.5 : 1.1));
      // o giro cai com a velocidade (aceleração lateral limitada): corre a 22 m/s sem ficar impossível de manobrar nem sair voando
      const giro = Math.min(1.9, 13 / Math.max(Math.abs(nv), 1));
      v.rumo -= lado * dt * giro * Math.max(-1, Math.min(1, nv / 6));
      v.vel.set(fx * nv, 0, fz * nv);
      v.arfagem += ((-lado * Math.min(1, Math.abs(nv) / 15) * 0.08) - v.arfagem) * Math.min(1, dt * 5);   // carroceria inclina na curva
      g.rotation.set(0, v.rumo, v.arfagem, 'YXZ');
      p.y = this.c.mapa.alturaChao(p.x, p.z);
    } else {
      // barco: só na água
      v.rumo -= lado * dt * 1.4 * Math.min(1, v.vel.length() / 3 + 0.3);
      const fx = Math.sin(v.rumo), fz = Math.cos(v.rumo), alvo = (frente > 0 ? 14 : frente < 0 ? -4 : 0) * turbo;
      const vf = v.vel.x * fx + v.vel.z * fz, nv = vf + (alvo - vf) * Math.min(1, dt * 0.8);
      v.vel.set(fx * nv, 0, fz * nv);
      g.rotation.set(-Math.min(0.15, Math.abs(nv) / 80) + Math.sin(t * 3) * 0.02, v.rumo, -lado * 0.08 + Math.sin(t * 2) * 0.03, 'YXZ');
      p.y = v.base.y + Math.sin(t * 2.2) * 0.07;
      if (Math.abs(nv) > 4 && Math.random() < dt * 20) this.espumar(p.x - fx * 2.2, p.z - fz * 2.2);
    }
    // move e testa batida
    const nx = p.x + v.vel.x * dt, nz = p.z + v.vel.z * dt, ny = p.y + v.vel.y * dt;
    const vel = v.vel.length();
    if (v.tipo === 'carro') {
      // parede/obstáculo: rápido demais o Marvin é ejetado (tombo); devagar, bate e volta
      if (this.c.mapa.bloqueado(nx, nz, 1.1) && !this.c.mapa.naAgua(nx, nz) || this.c.mapa.naAgua(nx, nz)) { if (vel > 16) { this.bater(vel); return; } v.vel.multiplyScalar(-0.35); this.c.som.boing(0.1); }
      else { p.x = nx; p.z = nz; }
      // atropelou pedestre: ele cai duro (pegada Wobbly Life)
      if (vel > 4 && this.c.pedestres.derrubar(p.x + Math.sin(v.rumo) * 2, p.z + Math.cos(v.rumo) * 2, v.vel.x, v.vel.z, 1.6)) { this.c.som.pof(0.7); this.c.notinha('😵 "Ô motorista!"', 'var(--ink)'); }
    } else if (v.tipo === 'barco') {
      if (this.c.mapa.naAgua(nx, nz)) { p.x = nx; p.z = nz; } else { if (vel > 9) { this.bater(vel); return; } v.vel.multiplyScalar(-0.3); }
      // chegou na boia da rota: travessia pra Niterói
      if (this.portoRio && dist2(p, this.portoRio) < 9) {
        this.sair(); v.g.position.set(v.base.x, v.base.y, v.base.z); v.g.rotation.set(0, v.base.rumo, 0); v.rumo = v.base.rumo; v.vel.set(0, 0, 0);
        this.aoIrNiteroi?.(); return;
      }
    } else {
      const predio = this.c.mapa.alturaEm(nx, nz), chaoN = this.chaoEm(nx, nz);
      if (predio > 0 && ny < predio - 0.2 && p.y < predio - 0.2) { this.bater(vel + 4); return; }   // bateu na parede
      // pontas: asa (4,2 m) e nariz do avião, pás do rotor do helicóptero; a ponta pode entrar na parede antes do centro
      const meia = v.tipo === 'aviao' ? 4.1 : 2.8, frente = v.tipo === 'aviao' ? 2.6 : 1.8, s = Math.sin(v.rumo), co = Math.cos(v.rumo);
      for (const [lx, lz] of [[meia, 0], [-meia, 0], [0, frente]] as const) {
        const px = nx + co * lx + s * lz, pz = nz - s * lx + co * lz, hp = this.c.mapa.alturaEm(px, pz);
        // só conta se a ponta está mais baixa que o prédio E o veículo está no ar acima do chão (andando na pista a asa não bate em prédio baixo de degrau)
        if (hp > 1 && ny + 1.6 < hp && ny > chaoN + 0.3) { this.bater(vel + 4); return; }
      }
      if (ny <= chaoN) {
        // avião não tem onde frear em telhado: tocou no telhado = queda (helicóptero pode)
        const noTelhado = v.tipo === 'aviao' && this.c.mapa.alturaEm(nx, nz) > 0.5;
        if (noTelhado || v.vel.y < -6 || (v.tipo === 'heli' && vel > 14) || (v.tipo === 'aviao' && Math.abs(v.arfagem) > 0.5)) { this.bater(vel); return; }
        p.set(nx, chaoN, nz); if (v.tipo === 'heli') { v.vel.multiplyScalar(0.8); v.vel.y = Math.max(0, v.vel.y); }
      } else p.set(nx, Math.min(ny, 160), nz);
      // voando pelo facho da boia (helicóptero ou avião): travessia pra Niterói, como o barquinho
      if (this.portoRio && dist2(p, this.portoRio) < 12) {
        this.sair(); v.g.position.set(v.base.x, v.base.y, v.base.z); v.g.rotation.set(0, v.base.rumo, 0); v.rumo = v.base.rumo; v.vel.set(0, 0, 0); v.incl = 0; v.arfagem = 0;
        this.aoIrNiteroi?.(); return;
      }
      this.fimDoMapa -= dt;
      if (this.c.mapa.fora(p.x, p.z) > 250) {
        // saiu do mapa em direção a Niterói (do outro lado da baía): faz a travessia, como pela boia
        const r = this.portoRio, vl = Math.hypot(v.vel.x, v.vel.z) || 1;
        if (r && (v.vel.x * r.x + v.vel.z * r.z) / (vl * (Math.hypot(r.x, r.z) || 1)) > 0.5) {
          this.sair(); v.g.position.set(v.base.x, v.base.y, v.base.z); v.g.rotation.set(0, v.base.rumo, 0); v.rumo = v.base.rumo; v.vel.set(0, 0, 0); v.incl = 0; v.arfagem = 0;
          this.aoIrNiteroi?.(); return;
        }
        // meia-volta UMA vez (antes girava todo quadro fora da borda e o veículo ficava preso balançando de um lado pro outro)
        if (this.fimDoMapa <= 0) { v.rumo += Math.PI; v.vel.multiplyScalar(-0.5); this.fimDoMapa = 4; this.c.notinha('🧭 Fim do mapa: dando meia-volta. Niterói fica do outro lado da baía: voe pela boia ou na direção dela', 'var(--ink)'); }
      }
    }
    // Marvin sentado no veículo, câmera vai ficando atrás
    const assento = v.tipo === 'heli' ? new THREE.Vector3(0, 0.9, 0.5) : v.tipo === 'aviao' ? new THREE.Vector3(0, 0.95, 0.55) : v.tipo === 'carro' ? new THREE.Vector3(0.35, 0.35, 0.2) : new THREE.Vector3(0, 0.45, -0.6);
    assento.applyEuler(g.rotation).add(p);
    heroi.position.copy(assento); heroi.rotation.copy(g.rotation);
    heroi.scale.setScalar(v.tipo === 'barco' ? 1 : v.tipo === 'carro' ? 0.7 : 0.62);
    let dy = v.rumo + Math.PI - ctl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); ctl.yaw += dy * Math.min(1, dt * 1.5);
    const alt = Math.max(0, p.y - Math.max(0, this.c.mapa.alturaChao(p.x, p.z)));
    this.hud.textContent = `${v.emoji} ${Math.round(vel * 3.6)} km/h${v.tipo === 'barco' || v.tipo === 'carro' ? '' : ` · ⬆ ${Math.round(alt)} m`} · E pra descer${v.tipo === 'aviao' && alt < 0.5 && vel < 17 ? ' · acelere (W) pra decolar' : ''}`;
  }

  private espumar(x: number, z: number): void {
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    s.rotation.x = -Math.PI / 2; s.position.set(x, -1.85, z); scene.add(s);
    this.espuma.push({ s, vida: 1.2 });
    for (const e of [...this.espuma]) { e.vida -= 0.05; (e.s.material as THREE.MeshBasicMaterial).opacity = Math.max(0, e.vida / 1.7); e.s.scale.setScalar(1 + (1.2 - e.vida) * 2); if (e.vida <= 0) { e.s.removeFromParent(); this.espuma.splice(this.espuma.indexOf(e), 1); } }
  }
}
