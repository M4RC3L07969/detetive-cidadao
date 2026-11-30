// Pequenos eventos aleatórios na rua: pombo rouba o chapéu, bloco de carnaval passa, processo sai voando com o vento.
import * as THREE from 'three';
import { scene } from '../motor';
import { pessoa, type Boneco } from '../personagens';
import { pintarParticula } from '../rastro';
import type { Ctx } from './ctx';
import type { Objetos, Objeto } from './objetos';

type Tipo = 'pombo' | 'bloco' | 'processo' | 'pipoca' | 'ovni';

export class Eventos {
  private espera = 50;
  private atual: Tipo | null = null;
  private tempo = 0;
  // pombo
  private pombo: THREE.Group | null = null;
  private pomboFase: 'vindo' | 'fugindo' | 'pousado' = 'vindo';
  private pomboAlvo = new THREE.Vector3();
  private chapeuRoubado: string | null = null;
  // bloco
  private bloco: { b: Boneco; off: THREE.Vector2 }[] = [];
  private blocoPos = new THREE.Vector3(); private blocoDir = new THREE.Vector3(); private batida = 0; private dancou = false;
  private confete: { s: THREE.Sprite; v: THREE.Vector3; vida: number }[] = [];
  // processo voando
  private papel: Objeto | null = null;
  // chuva de pipoca: pipocas caindo em volta do Marvin; encostou, pegou (+1 moeda)
  private pipocas: { m: THREE.Mesh; vy: number; chao: number }[] = [];
  private pegou = 0;
  // OVNI: disco voador com raio de luz; levanta objetos e derruba pedestres; 3 s no raio = abduzido de brincadeira
  private ovni: THREE.Group | null = null;
  private noRaio = 0;
  private levantados = new Set<Objeto>();

  constructor(private c: Ctx, private obj: Objetos, private tirarChapeu: () => string | null, private devolverChapeu: (id: string) => void) {}

  /** dançou (gesto) perto do bloco: ganha moedas */
  aoGesto(id: string): void {
    if (this.atual === 'bloco' && id === 'dancar' && !this.dancou && this.blocoPos.distanceTo(this.c.heroi.position) < 10) {
      this.dancou = true; this.c.progresso.ganhar(8); this.c.som.plim(); this.c.avisar('🎉 Caiu no samba com o bloco! +R$ 8', '#b8860b');
    }
  }
  get alvo(): { x: number; z: number } | null {
    if (this.atual === 'pombo' && this.pombo && this.pomboFase !== 'vindo') return { x: this.pombo.position.x, z: this.pombo.position.z };
    if (this.atual === 'processo' && this.papel) return { x: this.papel.g.position.x, z: this.papel.g.position.z };
    if (this.atual === 'bloco') return { x: this.blocoPos.x, z: this.blocoPos.z };
    return null;
  }

  atualizar(dt: number, t: number): void {
    for (const p of [...this.confete]) { p.vida -= dt; p.v.y -= 6 * dt; p.s.position.addScaledVector(p.v, dt); if (p.vida <= 0) { p.s.removeFromParent(); this.confete.splice(this.confete.indexOf(p), 1); } }
    if (!this.c.ativo()) return;
    if (!this.atual) {
      if (this.c.dentro()) return;
      this.espera -= dt;
      if (this.espera <= 0) this.comecar();
      return;
    }
    this.tempo -= dt;
    if (this.atual === 'pombo') this.passoPombo(dt, t);
    else if (this.atual === 'bloco') this.passoBloco(dt, t);
    else if (this.atual === 'processo') this.passoProcesso(dt);
    else if (this.atual === 'pipoca') this.passoPipoca(dt);
    else if (this.atual === 'ovni') this.passoOvni(dt, t);
    if (this.tempo <= 0) this.acabar();
  }

  private comecar(): void {
    const h = this.c.heroi.position, sorteio: Tipo[] = ['bloco', 'processo', 'pipoca', 'ovni'];
    if (this.c.progresso.equipado('chapeu')) sorteio.push('pombo', 'pombo');
    const tipo = sorteio[Math.floor(Math.random() * sorteio.length)]!;
    this.atual = tipo; this.espera = 100 + Math.random() * 80;
    if (tipo === 'pombo') {
      this.pombo = pomboModelo(); this.pombo.position.set(h.x + 15, h.y + 8, h.z + 10); scene.add(this.pombo);
      this.pomboFase = 'vindo'; this.tempo = 60;
      this.c.notinha('🐦 Um pombo está de olho no seu chapéu…', 'var(--ink)');
    } else if (tipo === 'pipoca') {
      this.tempo = 25; this.pegou = 0;
      this.c.avisar('🍿 Chuva de pipoca na Praça! Pegue o máximo que der', '#b8860b');
    } else if (tipo === 'ovni') {
      this.tempo = 35; this.noRaio = 0;
      this.ovni = ovniModelo(); this.ovni.position.set(h.x + 40, 26, h.z + 40); scene.add(this.ovni);
      this.c.avisar('🛸 Tem um OVNI sobre o Centro! Fique no raio de luz…', '#2fb8a6');
    } else if (tipo === 'bloco') {
      this.tempo = 40; this.dancou = false;
      const a = Math.random() * Math.PI * 2;
      this.blocoDir.set(Math.cos(a), 0, Math.sin(a));
      this.blocoPos.set(h.x - this.blocoDir.x * 14, 0, h.z - this.blocoDir.z * 14);
      const cores = [0xff5c8a, 0xffd23f, 0x1f9d55, 0x3d8bfd, 0xff6b35, 0x8a4fd8, 0xffffff, 0xe0313d];
      for (let i = 0; i < 9; i++) {
        const b = pessoa(cores[i % cores.length]!, [0x8d5524, 0xf1c27d, 0x5c3a21][i % 3], 0x2b1b10, 0x2b3a55, { chapeu: cores[(i + 3) % cores.length], bermuda: true });
        scene.add(b.grupo); this.bloco.push({ b, off: new THREE.Vector2((i % 3 - 1) * 1.4, Math.floor(i / 3) * 1.4) });
      }
      this.c.avisar('🥁 Um bloco de carnaval está passando! Dance (gesto 2) perto dele', '#8a4fd8');
    } else {
      const a = Math.random() * Math.PI * 2, d = 6;
      this.papel = this.obj.criar('papel', h.x + Math.cos(a) * d, h.z + Math.sin(a) * d, { temporario: true, fixo: true, aoTocar: (o) => {
        this.obj.remover(o); this.papel = null; this.c.progresso.ganhar(6); this.c.som.plim(); this.c.avisar('📄 Pegou o processo que voou! A Central do Cidadão agradece · +R$ 6', 'var(--ok)'); this.acabar();
      } });
      this.papel.g.position.y = 1.5; this.tempo = 35;
      this.c.notinha('🌬️ Um processo saiu voando com o vento! Corra atrás', 'var(--bad)');
    }
  }

  private acabar(): void {
    if (this.atual === 'pombo') {
      this.pombo?.removeFromParent(); this.pombo = null;
      if (this.chapeuRoubado) { this.devolverChapeu(this.chapeuRoubado); this.chapeuRoubado = null; this.c.notinha('🐦 O pombo largou seu chapéu (voltou pro Inventário)', 'var(--ink)'); }
    }
    for (const x of this.bloco) x.b.grupo.removeFromParent();
    this.bloco = [];
    if (this.papel) { this.obj.remover(this.papel); this.papel = null; }
    for (const p of this.pipocas) p.m.removeFromParent();
    this.pipocas = [];
    if (this.atual === 'pipoca' && this.pegou) this.c.notinha(`🍿 Você pegou ${this.pegou} pipoca(s)`, 'var(--ok)');
    for (const o of this.levantados) o.vel.set(0, -1, 0);   // larga o que estava flutuando
    this.levantados.clear();
    if (this.ovni) { this.ovni.removeFromParent(); this.ovni = null; this.c.notinha('🛸 O OVNI foi embora…', 'var(--ink)'); }
    this.atual = null;
  }

  private passoPipoca(dt: number): void {
    const h = this.c.heroi.position;
    // cai uma pipoca a cada ~0,08 s num raio de 12 m
    if (this.tempo > 2 && Math.random() < dt * 12) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 12, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (!this.c.mapa.bloqueado(x, z, 0.1)) {
        const m = new THREE.Mesh(PIPOCA_GEO, PIPOCA_MAT); m.position.set(x, 14, z); m.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(m);
        this.pipocas.push({ m, vy: -2, chao: this.c.mapa.alturaChao(x, z) + 0.12 });
      }
    }
    for (const p of [...this.pipocas]) {
      if (p.m.position.y > p.chao) { p.vy -= 6 * dt; p.m.position.y = Math.max(p.chao, p.m.position.y + p.vy * dt); p.m.rotation.x += dt * 4; }
      if (Math.hypot(p.m.position.x - h.x, p.m.position.z - h.z) < 0.8 && p.m.position.y < h.y + 2) {
        p.m.removeFromParent(); this.pipocas.splice(this.pipocas.indexOf(p), 1);
        this.pegou++; this.c.progresso.ganhar(1); this.c.som.plim();
      }
    }
  }

  private passoOvni(dt: number, t: number): void {
    const o = this.ovni!, h = this.c.heroi.position;
    // segue o Marvin devagar, balançando
    o.position.x += (h.x + Math.sin(t * 0.4) * 10 - o.position.x) * Math.min(1, dt * 0.35);
    o.position.z += (h.z + Math.cos(t * 0.3) * 10 - o.position.z) * Math.min(1, dt * 0.35);
    o.position.y = 26 + Math.sin(t * 1.3) * 0.8; o.rotation.y += dt * 1.5;
    const raio = (x: number, z: number) => Math.hypot(x - o.position.x, z - o.position.z) < 3.2;
    // objetos no raio flutuam pra cima girando; saiu do raio, caem
    for (const ob of this.obj.lista) {
      if (ob.fixo || this.obj.segurado === ob) continue;
      if (raio(ob.g.position.x, ob.g.position.z)) {
        if (!this.levantados.has(ob)) this.levantados.add(ob);
        ob.vel.set((o.position.x - ob.g.position.x) * 0.3, 2.2, (o.position.z - ob.g.position.z) * 0.3); ob.giro.set(1, 2, 1);
        if (ob.g.position.y > 18) ob.vel.y = 0;
      } else if (this.levantados.delete(ob)) ob.vel.y = Math.min(ob.vel.y, 0);
    }
    // pedestre que o raio pega cai duro
    this.c.pedestres.derrubar(o.position.x, o.position.z, 0.3, 1, 3);
    // Marvin no raio: 3 s e é "abduzido" de brincadeira
    if (raio(h.x, h.z) && !this.c.dentro()) {
      this.noRaio += dt;
      if (this.noRaio > 3) { this.noRaio = -99; this.c.progresso.ganhar(15); this.c.som.plim(); this.c.avisar('👽 Os ETs te escanearam e acharam você um ótimo cidadão! +R$ 15', '#2fb8a6'); this.tempo = Math.min(this.tempo, 4); }
    } else if (this.noRaio > 0) this.noRaio = Math.max(0, this.noRaio - dt);
  }

  private passoPombo(dt: number, t: number): void {
    const p = this.pombo!, h = this.c.heroi.position;
    const asas = p.children.filter((o) => o.name === 'asa');
    const bater = this.pomboFase !== 'pousado';
    asas.forEach((a, i) => { a.rotation.z = bater ? Math.sin(t * 22) * 0.9 * (i ? -1 : 1) : 0; });
    if (this.pomboFase === 'vindo') {
      const alvo = new THREE.Vector3(h.x, h.y + 1.9, h.z), d = p.position.distanceTo(alvo);
      p.position.lerp(alvo, Math.min(1, (dt * 9) / Math.max(d, 1))); p.lookAt(alvo.x, p.position.y, alvo.z);
      if (d < 0.6) {
        this.chapeuRoubado = this.tirarChapeu(); this.c.marvin.expressao('bravo', 3);
        this.c.som.tagarelar(3, 1.8); this.c.avisar('🐦 O pombo roubou seu chapéu! Corra atrás dele', 'var(--bad)');
        const a = Math.random() * Math.PI * 2, l = this.c.mapa.livreNaCalcada(h.x + Math.cos(a) * 28, h.z + Math.sin(a) * 28);
        this.pomboAlvo.set(l.x, this.c.mapa.alturaChao(l.x, l.z), l.z); this.pomboFase = 'fugindo'; this.tempo = 45;
      }
    } else if (this.pomboFase === 'fugindo') {
      const alto = this.pomboAlvo.clone(); alto.y += Math.max(0, p.position.distanceTo(this.pomboAlvo) - 3) * 0.3;
      const d = p.position.distanceTo(alto);
      p.position.lerp(alto, Math.min(1, (dt * 5) / Math.max(d, 1))); p.lookAt(alto.x, p.position.y, alto.z);
      if (d < 0.3) this.pomboFase = 'pousado';
    } else {
      p.rotation.y += Math.sin(t * 3) * 0.02;
      p.position.y = this.pomboAlvo.y + Math.abs(Math.sin(t * 6)) * 0.05;
      if (Math.hypot(p.position.x - h.x, p.position.z - h.z) < 1.5) {
        if (this.chapeuRoubado) this.devolverChapeu(this.chapeuRoubado);
        this.chapeuRoubado = null; this.c.progresso.ganhar(5); this.c.som.plim();
        this.c.avisar('🐦 Recuperou o chapéu do pombo! +R$ 5', 'var(--ok)'); this.acabar();
      }
    }
    // o chapéu vai no bico (pendurado embaixo)
    const ch = p.getObjectByName('chapeu'); if (ch) ch.visible = !!this.chapeuRoubado;
  }

  private passoBloco(dt: number, t: number): void {
    this.blocoPos.addScaledVector(this.blocoDir, dt * 1.4);
    const rumo = Math.atan2(this.blocoDir.x, this.blocoDir.z), s = Math.sin(rumo), co = Math.cos(rumo);
    for (const [i, x] of this.bloco.entries()) {
      const px = this.blocoPos.x + x.off.x * co - x.off.y * s, pz = this.blocoPos.z - x.off.x * s - x.off.y * co;
      x.b.grupo.position.set(px, this.c.mapa.alturaChao(px, pz) + Math.abs(Math.sin(t * 8 + i)) * 0.18, pz);
      x.b.grupo.rotation.y = rumo + Math.sin(t * 4 + i) * 0.4;
      x.b.bracos[0]!.rotation.z = 2.4 + Math.sin(t * 9 + i) * 0.4; x.b.bracos[1]!.rotation.z = -2.4 - Math.sin(t * 9 + i) * 0.4;
    }
    this.batida -= dt;
    const d = this.blocoPos.distanceTo(new THREE.Vector3(this.c.heroi.position.x, 0, this.c.heroi.position.z));
    if (this.batida <= 0) {
      this.batida = 0.5; this.c.som.batucada(Math.max(0, 1 - d / 40));
      for (let k = 0; k < 6; k++) {
        const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false }); pintarParticula(m, 'confete');
        const sp = new THREE.Sprite(m); sp.scale.setScalar(0.16); sp.position.set(this.blocoPos.x, 2.6, this.blocoPos.z); scene.add(sp);
        const a = Math.random() * Math.PI * 2; this.confete.push({ s: sp, v: new THREE.Vector3(Math.cos(a) * 2, 2.5, Math.sin(a) * 2), vida: 1.6 });
      }
    }
  }

  private passoProcesso(dt: number): void {
    const p = this.papel; if (!p) return;
    // vento: o papel plana e foge um pouco do Marvin
    const h = this.c.heroi.position, g = p.g.position, d = Math.hypot(g.x - h.x, g.z - h.z);
    p.vel.y = Math.max(p.vel.y, 0.6 + Math.sin(performance.now() / 400) * 0.8);
    if (g.y > 1.5) p.vel.y = -0.5;
    const fx = (g.x - h.x) / (d || 1), fz = (g.z - h.z) / (d || 1), fuga = d < 6 ? 2.6 : 1;
    p.vel.x += (fx * fuga - p.vel.x) * dt; p.vel.z += (fz * fuga - p.vel.z) * dt;
    p.giro.set(2, 3, 1.5);
    // perto do chão: dá pra pegar (aoTocar exige altura parecida)
    if (d < 1.4 && g.y < h.y + 2) p.aoTocar?.(p);
  }
}

function pomboModelo(): THREE.Group {
  const g = new THREE.Group(), cinza = new THREE.MeshStandardMaterial({ color: 0x8d96a3, roughness: 0.7 });
  const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), cinza); corpo.scale.set(1, 0.85, 1.4); g.add(corpo);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6f7a88 })); cab.position.set(0, 0.12, 0.18); g.add(cab);
  const bico = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), new THREE.MeshStandardMaterial({ color: 0xe9b44c })); bico.rotation.x = Math.PI / 2; bico.position.set(0, 0.11, 0.28); g.add(bico);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.18), cinza); a.geometry.translate(s * 0.15, 0, 0); a.position.set(s * 0.1, 0.04, 0); a.name = 'asa'; g.add(a); }
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xff6b35 })); ch.position.set(0, -0.18, 0.2); ch.name = 'chapeu'; ch.visible = false; g.add(ch);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

const PIPOCA_GEO = new THREE.IcosahedronGeometry(0.11, 0);
const PIPOCA_MAT = new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.9, emissive: 0x332a10 });

/** disco voador: prato metálico, cúpula de vidro, luzinhas em volta e o raio de luz até o chão */
function ovniModelo(): THREE.Group {
  const g = new THREE.Group();
  const prato = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 10), new THREE.MeshStandardMaterial({ color: 0xaeb6bf, metalness: 0.8, roughness: 0.25 }));
  prato.scale.y = 0.28; g.add(prato);
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.6, emissive: 0x1a5566 }));
  cupula.position.y = 0.5; g.add(cupula);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x7dff8a : 0xffe066 }));
    l.position.set(Math.cos(a) * 2.9, -0.1, Math.sin(a) * 2.9); g.add(l);
  }
  const raio = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.2, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x9effc8, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  raio.position.y = -13; g.add(raio);
  return g;
}
