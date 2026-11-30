// Objetos soltos com física simples (cones, caixas, pilhas de processo, bolas, melancias…):
// o Marvin chuta andando, agarra com F (✋ no celular) e arremessa com F de novo.
import * as THREE from 'three';
import { rbox, scene } from '../motor';
import { semente, type Ctx } from './ctx';

export type TipoObjeto = 'cone' | 'caixa' | 'processos' | 'bola' | 'melancia' | 'lixo' | 'papel' | 'galao';

export interface Objeto {
  g: THREE.Object3D; tipo: TipoObjeto; raio: number; massa: number;
  vel: THREE.Vector3; giro: THREE.Vector3;
  /** objeto de emprego (some quando o emprego acaba) */
  temporario?: boolean;
  /** chamado quando o Marvin encosta (coletar lixo, papel que voou…) */
  aoTocar?: (o: Objeto) => void;
  /** não dá pra agarrar (só tocar) */
  fixo?: boolean;
}

const M = (cor: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, ...extra });

export function modeloObjeto(tipo: TipoObjeto): { g: THREE.Group; raio: number; massa: number } {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  switch (tipo) {
    case 'cone':
      add(new THREE.ConeGeometry(0.2, 0.55, 16), M(0xff7b00), 0, 0.3);
      add(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 16), M(0xffffff), 0, 0.36);
      add(new THREE.BoxGeometry(0.42, 0.04, 0.42), M(0xff7b00), 0, 0.02);
      return { g, raio: 0.25, massa: 0.6 };
    case 'caixa':
      add(rbox(0.6, 0.5, 0.6, 0.03), M(0xc8a06a, { roughness: 0.9 }), 0, 0.25);
      add(new THREE.BoxGeometry(0.62, 0.02, 0.1), M(0xd9c79e), 0, 0.51);
      return { g, raio: 0.36, massa: 1.2 };
    case 'processos':
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.34, 0.08, 0.46), M([0xf2e3b3, 0xd8e7f5, 0xf5d0c5, 0xe3f2c9][i]!), (i % 2) * 0.02, 0.04 + i * 0.085).rotation.y = i * 0.12;
      add(new THREE.BoxGeometry(0.36, 0.02, 0.06), M(0xd62828), 0, 0.37);
      return { g, raio: 0.28, massa: 0.8 };
    case 'bola':
      add(new THREE.SphereGeometry(0.2, 18, 12), M(0xffffff, { roughness: 0.4 }), 0, 0.2);
      add(new THREE.TorusGeometry(0.2, 0.025, 6, 20), M(0x1f9d55), 0, 0.2).rotation.y = Math.PI / 2;
      add(new THREE.TorusGeometry(0.2, 0.025, 6, 20), M(0xf2c200), 0, 0.2);
      return { g, raio: 0.2, massa: 0.3 };
    case 'melancia': {
      const m = add(new THREE.SphereGeometry(0.25, 18, 12), M(0x2f7d32, { roughness: 0.5 }), 0, 0.22); m.scale.set(1, 0.85, 1.3);
      return { g, raio: 0.3, massa: 1.4 };
    }
    case 'lixo':
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10), M(0xd62828, { metalness: 0.6 }), 0, 0.05).rotation.z = Math.PI / 2;
      add(new THREE.SphereGeometry(0.08, 6, 5), M(0xf5f5f5, { roughness: 1 }), 0.12, 0.06, 0.05);
      return { g, raio: 0.2, massa: 0.2 };
    case 'papel':
      add(new THREE.BoxGeometry(0.3, 0.01, 0.4), M(0xfaf6ea), 0, 0.02);
      return { g, raio: 0.25, massa: 0.05 };
    case 'galao':
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14), M(0xc0c6cc, { metalness: 0.7, roughness: 0.25 }), 0, 0.25);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), M(0x2b2f36), 0, 0.54);
      return { g, raio: 0.2, massa: 1 };
  }
}

export class Objetos {
  readonly lista: Objeto[] = [];
  segurado: Objeto | null = null;
  /** jogo avisa quando o Marvin bateu num objeto pesado correndo */
  aoTropecar: ((forca: number) => void) | null = null;
  /** outros jogadores da sala (multiplayer) que um objeto arremessado pode acertar */
  amigos: () => { id: number; nick: string; x: number; z: number }[] = () => [];
  /** acertou um amigo: o jogo avisa o servidor (lá ele cai) */
  aoAcertarAmigo: ((id: number, dx: number, dz: number, forca: number) => void) | null = null;
  /** agarrar amigo do multiplayer: o jogo liga no Multiplayer */
  amigoNoColo: () => number | null = () => null;
  aoAgarrarAmigo: ((id: number) => void) | null = null;
  aoArremessarAmigo: ((vx: number, vz: number) => void) | null = null;
  /** botão direito do mouse segurado: mostra a mira (no celular, sem botão direito, a mira fica sempre visível) */
  private mirando = false;
  private readonly toque = matchMedia('(pointer: coarse)').matches;
  /** tem algo nas mãos (objeto, pedestre ou amigo) */
  get temNaMao(): boolean { return !!this.segurado || !!this.pessoa || this.amigoNoColo() !== null; }
  /** pedestre agarrado (no colo, deitado nos braços) e o que está saindo da mão no arremesso */
  pessoa: THREE.Object3D | null = null;
  private lancandoPessoa: { g: THREE.Object3D; t: number } | null = null;
  /** mira: trajetória pontilhada + alvo no chão onde o arremesso vai cair */
  private miraPontos: THREE.Points;
  private miraAlvo: THREE.Mesh;
  /** quem acabou de ser acertado por este objeto (não acerta duas vezes no mesmo voo) */
  private acertou = new WeakMap<Objeto, Set<string>>();

  constructor(private c: Ctx) {
    // PC: com o mouse preso na tela (controlando a câmera), o clique esquerdo agarra e arremessa, como o F
    const geoMira = new THREE.BufferGeometry(); geoMira.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
    this.miraPontos = new THREE.Points(geoMira, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthTest: false }));
    this.miraPontos.renderOrder = 10; this.miraPontos.frustumCulled = false; this.miraPontos.visible = false; scene.add(this.miraPontos);
    this.miraAlvo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide }));
    this.miraAlvo.rotation.x = -Math.PI / 2; this.miraAlvo.renderOrder = 10; this.miraAlvo.visible = false; scene.add(this.miraAlvo);
    // PC: clique esquerdo arremessa o que está na mão (com ou sem o mouse preso) e, com o mouse preso, agarra;
    // botão direito segurado = mira (trajetória e alvo). Fica na fase de captura, antes do controle da câmera.
    addEventListener('mousedown', (e) => {
      if (!this.c.ativo() || (e.target as HTMLElement | null)?.closest?.('button, input, textarea, [role="dialog"], #mapaGrande, #modal')) return;
      if (e.button === 2) { this.mirando = true; return; }
      if (e.button !== 0) return;
      if (this.temNaMao) { e.preventDefault(); e.stopImmediatePropagation(); this.agarrarOuJogar(); }
      else if (document.pointerLockElement) this.agarrarOuJogar();
    }, true);
    addEventListener('mouseup', (e) => { if (e.button === 2) this.mirando = false; }, true);
    addEventListener('contextmenu', (e) => { if (this.c.ativo() && (e.target as HTMLElement | null)?.tagName === 'CANVAS') e.preventDefault(); });
    addEventListener('blur', () => { this.mirando = false; });
    // objetos espalhados pelo Centro (mesmos lugares sempre): perto dos pontos famosos
    const r = semente(777), pts = Object.values(c.mapa.pontos).filter(Boolean) as { x: number; z: number }[];
    const tipos: TipoObjeto[] = ['cone', 'cone', 'caixa', 'caixa', 'processos', 'bola', 'melancia', 'cone'];
    for (let i = 0; i < 46; i++) {
      const p = pts[i % pts.length]!, a = r() * Math.PI * 2, d = 4 + r() * 14;
      const l = c.mapa.livreNaCalcada(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
      this.criar(tipos[i % tipos.length]!, l.x, l.z);
    }
  }

  criar(tipo: TipoObjeto, x: number, z: number, extra: Partial<Objeto> = {}): Objeto {
    const m = modeloObjeto(tipo);
    m.g.position.set(x, this.chao(x, z), z); m.g.rotation.y = Math.random() * Math.PI * 2;
    scene.add(m.g);
    const o: Objeto = { g: m.g, tipo, raio: m.raio, massa: m.massa, vel: new THREE.Vector3(), giro: new THREE.Vector3(), ...extra };
    this.lista.push(o); return o;
  }
  remover(o: Objeto): void {
    const i = this.lista.indexOf(o); if (i >= 0) this.lista.splice(i, 1);
    if (this.segurado === o) this.segurado = null;
    o.g.removeFromParent();
  }

  private chao(x: number, z: number): number { return x > 1500 ? 0 : this.c.mapa.alturaChao(x, z); }
  private bloq(x: number, z: number): boolean { return x > 1500 ? false : this.c.mapa.bloqueado(x, z, 0.2); }

  /** o objeto mais perto que dá pra agarrar */
  pertoDoMarvin(max = 1.7): Objeto | null {
    const h = this.c.heroi.position; let melhor: Objeto | null = null, dm = max;
    for (const o of this.lista) { if (o.fixo) continue; const d = Math.hypot(o.g.position.x - h.x, o.g.position.z - h.z); if (d < dm) { dm = d; melhor = o; } }
    return melhor;
  }

  /** pra onde o arremesso vai: a direção em que a câmera olha (é o que dá pra mirar) */
  private get rumoMira(): number { return this.c.ctl.yaw + Math.PI; }
  /** velocidade inicial do arremesso (mesma conta pro objeto, pra pessoa e pra trajetória da mira) */
  private velArremesso(massa: number, out = new THREE.Vector3()): THREE.Vector3 {
    const f = (7 + (this.c.ctl.correndo ? 4 : 0)) * (this.c.progresso.tem('braco') ? 1.5 : 1) / Math.max(0.5, massa), r = this.rumoMira;
    return out.set(Math.sin(r) * f, 4.5, Math.cos(r) * f);
  }

  /** G: agarra o mais perto, ou arremessa o que está segurando */
  agarrarOuJogar(): void {
    if (!this.c.ativo()) return;
    const { marvin } = this.c;
    if (this.lancando || this.lancandoPessoa) return;
    if (this.amigoNoColo() !== null) {   // joga o amigo longe: no lado dele, o corpo molenga sai voando
      this.c.heroi.rotation.y = this.rumoMira; marvin.arremessar(); marvin.segurando = false;
      const v = this.velArremesso(1.2); this.aoArremessarAmigo?.(v.x, v.z); this.c.som.vupt();
      return;
    }
    if (this.pessoa) {
      this.c.heroi.rotation.y = this.rumoMira;
      const atraso = marvin.arremessar(); marvin.segurando = false;
      this.lancandoPessoa = { g: this.pessoa, t: atraso };
      if (atraso <= 0) this.soltarPessoa();
      return;
    }
    if (this.segurado) {
      // o braço faz o arremesso (clipe Arremessar) e o objeto sai da mão no meio do movimento
      this.c.heroi.rotation.y = this.rumoMira;   // vira pra onde está mirando
      const o = this.segurado, atraso = marvin.arremessar();
      this.lancando = { o, t: atraso };
      marvin.segurando = false;
      if (atraso <= 0) this.soltar();
      return;
    }
    if (marvin.skate) return;
    const o = this.pertoDoMarvin();
    if (o) { this.segurado = o; marvin.segurando = true; o.vel.set(0, 0, 0); o.giro.set(0, 0, 0); this.c.som.boing(0.12); this.c.diaria('agarrar'); }
    else if (!this.c.dentro() && this.aoAgarrarAmigo && (() => { const h = this.c.heroi.position, a = this.amigos().find((x) => Math.hypot(x.x - h.x, x.z - h.z) < 1.6); if (a) { this.aoAgarrarAmigo!(a.id); marvin.segurando = true; this.c.som.boing(0.15); this.c.notinha(`🙃 Agarrou ${a.nick}! Clique/F pra jogar longe`, 'var(--ok)'); } return !!a; })()) { /* agarrou amigo */ }
    else if (!this.c.dentro() && (this.pessoa = this.c.pedestres.maisPerto(this.c.heroi.position.x, this.c.heroi.position.z))) {
      // agarrou um pedestre (pegada Wobbly Life): ele reclama e fica esperneando no colo
      this.c.pedestres.pegar(this.pessoa); marvin.segurando = true;
      this.c.som.tagarelar(5, 1.4); this.c.notinha('🙃 "Ei! Me põe no chão!"', 'var(--ink)'); this.c.diaria('agarrar');
    }
    else this.c.notinha('✋ Nada pra agarrar aqui perto', 'var(--ink)');
  }

  /** objeto saindo da mão no arremesso (espera o braço chegar no ponto de soltar) */
  private lancando: { o: Objeto; t: number } | null = null;
  private soltar(): void {
    const l = this.lancando; if (!l) return;
    this.lancando = null;
    const o = l.o;
    if (this.segurado === o) this.segurado = null;
    {
      this.velArremesso(o.massa, o.vel);
      o.giro.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 12);
      this.c.som.vupt(); this.c.diaria('arremesso');
    }
  }

  private soltarPessoa(): void {
    const l = this.lancandoPessoa; if (!l) return;
    this.lancandoPessoa = null; this.pessoa = null;
    this.c.pedestres.lancar(l.g, this.velArremesso(1.3));
    this.c.som.vupt(); this.c.som.tagarelar(3, 1.8); this.c.diaria('arremesso'); this.c.diaria('derrubar');
  }

  /** desenha a trajetória do arremesso e o alvo onde cai; o alvo fica vermelho se vai acertar alguém */
  private mirar(): void {
    const segura = (this.segurado && !this.lancando) || (this.pessoa && !this.lancandoPessoa) || this.amigoNoColo() !== null;
    this.miraPontos.visible = this.miraAlvo.visible = !!segura && this.c.ativo() && (this.mirando || this.toque);
    if (!this.miraPontos.visible) return;
    const massa = this.segurado?.massa ?? 1.3, v = this.velArremesso(massa), h = this.c.heroi.position;
    const p = new THREE.Vector3(h.x + Math.sin(this.rumoMira) * 0.5, h.y + 1.3, h.z + Math.cos(this.rumoMira) * 0.5);
    const arr = this.miraPontos.geometry.getAttribute('position') as THREE.BufferAttribute;
    const gente = [...this.c.pedestres.posicoes(), ...this.amigos()];
    let n = 0, acerta = false;
    for (let i = 0; i < 40; i++) {
      arr.setXYZ(i, p.x, p.y, p.z); n = i + 1;
      // 0,05 s por ponto: anda, cai com a gravidade; para no chão ou na parede
      p.x += v.x * 0.05; p.z += v.z * 0.05; p.y += v.y * 0.05; v.y -= 18 * 0.05;
      const ch = this.chao(p.x, p.z);
      if (!acerta && p.y < ch + 1.8 && gente.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 0.7 && Math.hypot(a.x - h.x, a.z - h.z) > 1)) acerta = true;
      if (p.y <= ch || this.bloq(p.x, p.z)) { p.y = Math.max(p.y, ch); break; }
    }
    for (let i = n; i < 40; i++) arr.setXYZ(i, p.x, p.y, p.z);
    arr.needsUpdate = true;
    this.miraAlvo.position.set(p.x, p.y + 0.05, p.z);
    const cor = acerta ? 0xff4d4d : 0xffffff;
    (this.miraAlvo.material as THREE.MeshBasicMaterial).color.setHex(cor); (this.miraPontos.material as THREE.PointsMaterial).color.setHex(cor);
    this.miraAlvo.scale.setScalar(acerta ? 1.3 + Math.sin(performance.now() / 90) * 0.1 : 1);
  }

  /** ponto entre as duas mãos do Marvin (onde fica o que ele segura) */
  private entreAsMaos(o: Objeto): THREE.Vector3 {
    const { heroi, marvin } = this.c, d = marvin.osso('mao.D'), e = marvin.osso('mao.E');
    const fx = Math.sin(heroi.rotation.y), fz = Math.cos(heroi.rotation.y);
    if (d && e) {
      const p = d.getWorldPosition(new THREE.Vector3()).add(e.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
      return p.set(p.x + fx * 0.12, p.y - o.raio * 0.9, p.z + fz * 0.12);
    }
    const h = heroi.position;
    return new THREE.Vector3(h.x + fx * 0.65, h.y + 0.75, h.z + fz * 0.65);
  }

  atualizar(dt: number, velMarvin: number): void {
    if (this.lancando) { this.lancando.t -= dt; if (this.lancando.t <= 0) this.soltar(); }
    if (this.lancandoPessoa) { this.lancandoPessoa.t -= dt; if (this.lancandoPessoa.t <= 0) this.soltarPessoa(); }
    this.c.marvin.segurando = (!!this.segurado && !this.lancando) || (!!this.pessoa && !this.lancandoPessoa) || this.amigoNoColo() !== null;
    // pedestre no colo: deitado de lado nos braços, esperneando; entrou em prédio ou caiu de skate, solta
    if (this.pessoa) {
      const g = this.pessoa, { heroi } = this.c;
      if (this.c.dentro()) { this.c.pedestres.lancar(g, new THREE.Vector3(0, 0, 0)); this.pessoa = null; this.lancandoPessoa = null; }
      else {
        // atravessado nos braços, de barriga pra cima: deita (X) e vira o comprimento pro lado do Marvin (Y);
        // o boneco tem a origem nos pés, então recua meio corpo pra ficar centralizado nas mãos; esperneia de leve
        const m = this.entreAsMaos({ raio: 0.2 } as Objeto), r = heroi.rotation.y, t = performance.now() / 1000;
        const lx = Math.cos(r), lz = -Math.sin(r), meio = 0.8;
        // X = -90°: de barriga pra cima, com a cabeça pro lado esquerdo do Marvin (-lx, -lz)
        g.position.set(m.x + lx * meio, m.y + 0.05, m.z + lz * meio);
        g.rotation.set(-Math.PI / 2 + Math.sin(t * 9) * 0.06, r + Math.PI / 2, Math.sin(t * 7) * 0.08, 'YXZ');
      }
    }
    this.mirar();
    const { heroi } = this.c;
    const h = heroi.position;
    for (const o of [...this.lista]) {
      const p = o.g.position;
      if (o === this.segurado) {
        // entre as mãos (o clipe Segurar põe os braços na frente do peito); no arremesso acompanha a mão até soltar
        p.lerp(this.entreAsMaos(o), Math.min(1, dt * (this.lancando ? 40 : 18)));
        o.g.rotation.y = heroi.rotation.y;
        continue;
      }
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      // longe e parado: não desenha nem calcula
      o.g.visible = d < 80 || o.vel.lengthSq() > 0.01;
      if (!o.g.visible) continue;
      // Marvin encosta: coleta (lixo, papel) ou chuta
      if (d < o.raio + 0.4 && Math.abs(p.y - h.y) < 1.2) {
        if (o.aoTocar) { o.aoTocar(o); continue; }
        if (velMarvin > 1.5) {
          const nx = (p.x - h.x) / (d || 1), nz = (p.z - h.z) / (d || 1), k = (velMarvin * 0.9) / Math.max(0.4, o.massa);
          o.vel.set(nx * k, Math.min(5, velMarvin * 0.35), nz * k);
          o.giro.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 10);
          if (velMarvin > 7 && o.massa >= 1) this.aoTropecar?.(velMarvin);
          else this.c.som.boing(0.08);
        }
      }
      const parado = o.vel.lengthSq() < 0.01 && p.y <= this.chao(p.x, p.z) + 0.01;
      if (parado) continue;
      o.vel.y -= 18 * dt;
      const nx = p.x + o.vel.x * dt, nz = p.z + o.vel.z * dt;
      if (this.bloq(nx, p.z)) o.vel.x *= -0.45; else p.x = nx;
      if (this.bloq(p.x, nz)) o.vel.z *= -0.45; else p.z = nz;
      p.y += o.vel.y * dt;
      const ch = this.chao(p.x, p.z);
      if (p.y <= ch) {
        p.y = ch;
        if (o.vel.y < -3) this.c.som.boing(Math.min(0.15, -o.vel.y * 0.015));
        o.vel.y = o.tipo === 'bola' ? -o.vel.y * 0.6 : -o.vel.y * 0.25;
        if (Math.abs(o.vel.y) < 0.8) o.vel.y = 0;
        o.vel.x *= 0.82; o.vel.z *= 0.82; o.giro.multiplyScalar(0.7);
        // assenta de pé quando para
        if (o.vel.lengthSq() < 0.05) { o.vel.set(0, 0, 0); o.g.rotation.x = 0; o.g.rotation.z = 0; }
      }
      o.g.rotation.x += o.giro.x * dt; o.g.rotation.y += o.giro.y * dt; o.g.rotation.z += o.giro.z * dt;
      // objeto arremessado acerta alguém: cai duro no chão (pegada Wobbly Life) e o objeto quica
      const vel = Math.hypot(o.vel.x, o.vel.z);
      if (vel > 4 && p.y < ch + 1.8) {
        const ja = this.acertou.get(o) ?? new Set<string>(); this.acertou.set(o, ja);
        if (!ja.has('pedestre') && this.c.pedestres.derrubar(p.x, p.z, o.vel.x, o.vel.z)) {
          ja.add('pedestre'); o.vel.x *= -0.3; o.vel.z *= -0.3;
          this.c.som.pof(0.7); this.c.som.tagarelar(4, 1.3); this.c.notinha('💥 Derrubou! "Ei, olha o que você joga!"', 'var(--ink)');
          this.c.diaria('derrubar');
        }
        for (const a of this.amigos()) {
          const k = `amigo${a.id}`;
          if (ja.has(k) || Math.hypot(a.x - p.x, a.z - p.z) > 0.8) continue;
          ja.add(k);
          this.aoAcertarAmigo?.(a.id, o.vel.x, o.vel.z, vel * Math.max(0.6, o.massa));   // direção do voo = pra onde ele é empurrado
          o.vel.x *= -0.3; o.vel.z *= -0.3;
          this.c.som.pof(0.9); this.c.notinha(`🎯 Acertou ${a.nick}!`, 'var(--ok)');
        }
      } else if (vel < 1) this.acertou.delete(o);
    }
  }
}
