// Corpo molenga do Marvin: braços e tronco balançam com a inércia, e ele tropeça, cai de cara e levanta tonto.
// O tombo vira nota (estilo replay em câmera lenta) que dá moedas e entra no Álbum.
import * as THREE from 'three';
import { scene } from '../motor';
import type { Ctx } from './ctx';

export type MotivoTombo = 'parede' | 'pedestre' | 'manobra' | 'skate' | 'queda' | 'carro' | 'objeto';
const FRASES: Record<MotivoTombo, string> = {
  parede: 'Deu de cara no poste!', pedestre: 'Trombou num pedestre!', manobra: 'A manobra não colou!',
  skate: 'Voou do skate!', queda: 'Caiu de mau jeito!', carro: 'Levou um tranco!', objeto: 'Tropeçou num objeto!',
};

export interface Recordes { tombos: number; melhorNota: number; ultimo?: string }

export class Molenga {
  /** 0 = em pé; >0 = segundos de tombo restantes */
  private tombo = 0;
  private duracao = 0;
  private vel = new THREE.Vector3();
  private rumoQueda = 0;
  /** voo do tombo: altura acima do chão e velocidade vertical (atropelamento joga o Marvin pro alto) */
  private alt = 0; private vy = 0;
  /** câmera lenta do "replay" (1 = normal) */
  lento = 1;
  private recarga = 0;
  /** velocidade anterior (pra inércia dos braços) */
  private velAnt = new THREE.Vector3();
  private posAnt = new THREE.Vector3();
  private balanco = { x: 0, z: 0, vx: 0, vz: 0 };
  private estrelas: THREE.Group;
  private t = 0;
  private qTmp = new THREE.Quaternion();
  private eTmp = new THREE.Euler();
  private memoria = new Map<THREE.Object3D, { base: THREE.Quaternion; aplicado: THREE.Quaternion }>();

  constructor(private c: Ctx) {
    this.estrelas = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xffd23f });
    for (let i = 0; i < 4; i++) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), m);
      e.userData.a = (i / 4) * Math.PI * 2; this.estrelas.add(e);
    }
    this.estrelas.visible = false; scene.add(this.estrelas);
    c.marvin.depoisDeAnimar = (dt) => this.ossos(dt);
  }

  get caido(): boolean { return this.tombo > 0; }
  /** tombo caprichado (nota alta ou recorde): o jogo tira a foto do replay pro Álbum */
  aoTomboBom: ((nota: number, frase: string) => void) | null = null;
  get recordes(): Recordes { return this.c.progresso.extra<Recordes>('tombos', { tombos: 0, melhorNota: 0 }); }

  /** derruba o Marvin. `forca` ~ velocidade em m/s */
  tombar(motivo: MotivoTombo, forca: number, dir?: { x: number; z: number }, subir = 0): void {
    if (this.tombo > 0 || this.recarga > 0 || !this.c.ativo()) return;
    const { marvin, heroi } = this.c;
    marvin.aterrissar();
    if (marvin.skate) marvin.skate = false;
    const f = Math.max(3, Math.min(16, forca));
    this.rumoQueda = heroi.rotation.y;
    const dx = dir?.x ?? Math.sin(heroi.rotation.y), dz = dir?.z ?? Math.cos(heroi.rotation.y), L = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / L) * f * 0.45, 0, (dz / L) * f * 0.45);
    this.alt = 0; this.vy = subir;
    this.duracao = this.tombo = 1.6 + f * 0.06 + subir * 0.12;
    marvin.expressao('tonto', this.duracao + 1.2);
    this.lento = 0.35;
    this.c.som.pof(Math.min(1.2, 0.5 + f / 12));
    // nota do tombo: velocidade, motivo e estilo (girou no ar?)
    const nota = Math.min(10, Math.round((f / 1.6 + (motivo === 'manobra' || motivo === 'skate' ? 1.5 : 0) + Math.random()) * 10) / 10);
    const moedas = nota >= 9 ? 5 : nota >= 7 ? 3 : nota >= 4 ? 2 : 1;
    const r = this.recordes, recorde = nota > r.melhorNota;
    this.c.progresso.guardarExtra('tombos', { tombos: r.tombos + 1, melhorNota: Math.max(r.melhorNota, nota), ultimo: recorde ? FRASES[motivo] : r.ultimo });
    this.c.progresso.ganhar(moedas);
    this.c.diaria('tombo');
    if (nota >= 8 || recorde) this.aoTomboBom?.(nota, FRASES[motivo]);
    this.c.notinha(`💥 ${FRASES[motivo]} Nota ${nota.toFixed(1)}${recorde ? ' · recorde!' : ''} · +R$ ${moedas}`, recorde ? '#b8860b' : 'var(--ink)');
  }

  /** chamado todo quadro, depois do Marvin andar (com o dt "real", sem câmera lenta) */
  atualizar(dt: number): void {
    this.t += dt;
    this.recarga = Math.max(0, this.recarga - dt);
    const { heroi, mapa } = this.c;
    // inércia do corpo: aceleração do herói empurra o balanço (mola amortecida)
    const v = new THREE.Vector3().subVectors(heroi.position, this.posAnt).divideScalar(Math.max(dt, 1e-3));
    if (v.length() > 30) v.set(0, 0, 0);   // teleporte (porta, barca)
    const acc = v.clone().sub(this.velAnt);
    this.velAnt.copy(v); this.posAnt.copy(heroi.position);
    const s = Math.sin(-heroi.rotation.y), co = Math.cos(-heroi.rotation.y);
    const ax = acc.x * co - acc.z * s, az = acc.x * s + acc.z * co;   // no referencial do Marvin
    const b = this.balanco, k = 60, amort = 7;
    b.vx += (-k * b.x - amort * b.vx - ax * 0.9) * dt; b.vz += (-k * b.z - amort * b.vz - az * 0.9) * dt;
    b.x = THREE.MathUtils.clamp(b.x + b.vx * dt, -0.6, 0.6); b.z = THREE.MathUtils.clamp(b.z + b.vz * dt, -0.6, 0.6);

    if (this.tombo <= 0) { this.lento += (1 - this.lento) * Math.min(1, dt * 3); this.estrelas.visible = false; return; }
    this.tombo -= dt;
    const passou = this.duracao - this.tombo, deitado = this.tombo > 0.55;
    // desliza no chão perdendo velocidade
    const nx = heroi.position.x + this.vel.x * dt, nz = heroi.position.z + this.vel.z * dt;
    if (this.c.dentro() || !mapa.bloqueado(nx, nz)) { heroi.position.x = nx; heroi.position.z = nz; } else this.vel.multiplyScalar(-0.3);
    const noAr = this.alt > 0 || this.vy > 0;
    this.vel.multiplyScalar(Math.max(0, 1 - dt * (noAr ? 0.6 : 3.5)));   // no ar quase não perde velocidade
    if (noAr) {
      this.alt += this.vy * dt; this.vy -= 18 * dt;
      if (this.alt <= 0) { this.alt = 0; this.vy = this.vy < -4 ? -this.vy * 0.35 : 0; if (this.vy) this.c.som.pof(0.5); }   // quica
    }
    // cai de cara (gira no eixo X), quica um pouco e levanta no fim
    const ang = deitado ? Math.min(1, passou / 0.25) : Math.max(0, this.tombo / 0.55);
    heroi.rotation.order = 'YXZ';
    heroi.rotation.y = this.rumoQueda;
    // no ar: dá cambalhota (gira inteiro); no chão: deitado de cara
    heroi.rotation.x = noAr ? passou * 11 : ang * Math.PI / 2 * 0.95;
    heroi.rotation.z = Math.sin(passou * 9) * 0.12 * ang;
    heroi.position.y += this.alt + ang * 0.25 + Math.max(0, Math.sin(passou * 14) * 0.15 * (1 - passou / 0.6));
    if (noAr) this.tombo = Math.max(this.tombo, 0.9);   // só começa a levantar depois de assentar
    if (passou > 0.6) this.lento += (1 - this.lento) * Math.min(1, dt * 4);
    // estrelinhas de tontura em volta da cabeça
    this.estrelas.visible = !deitado || passou > 0.5;
    const cabeca = new THREE.Vector3(0, 1.75, 0).applyEuler(heroi.rotation).add(heroi.position);
    this.estrelas.position.copy(cabeca);
    for (const e of this.estrelas.children) { const a = (e.userData.a as number) + this.t * 5; e.position.set(Math.cos(a) * 0.38, Math.sin(this.t * 7 + a) * 0.06 + 0.1, Math.sin(a) * 0.38); e.rotation.y = this.t * 6; }
    if (this.tombo <= 0) { heroi.rotation.x = 0; heroi.rotation.z = 0; this.recarga = 1.2; this.estrelas.visible = false; }
  }

  /** braços soltos e tronco/cabeça que balançam (por cima da animação) */
  private ossos(_dt: number): void {
    const l = this.c.marvin, b = this.balanco, caido = this.tombo > 0;
    const t = this.t;
    const girar = (nome: string, x: number, y: number, z: number) => {
      const o = l.osso(nome); if (!o) return;
      // osso sem trilha na animação atual: o mixer não reescreve, então desfaz o que foi somado no quadro anterior
      const m = this.memoria.get(o);
      if (m && o.quaternion.equals(m.aplicado)) o.quaternion.copy(m.base);
      const mem = m ?? { base: new THREE.Quaternion(), aplicado: new THREE.Quaternion() };
      mem.base.copy(o.quaternion);
      o.quaternion.multiply(this.qTmp.setFromEuler(this.eTmp.set(x, y, z)));
      mem.aplicado.copy(o.quaternion); this.memoria.set(o, mem);
    };
    // braços: soltos, atrasam com a inércia; caído, abertos pros lados se debatendo
    // segurando algo: os braços seguem o clipe Segurar (só um balancinho bem menor)
    const k = l.segurando ? 0.2 : 1;
    for (const [lado, s] of [['D', 1], ['E', -1]] as const) {
      const debate = caido ? Math.sin(t * 13 + s) * 0.5 : 0;
      girar(`braco.${lado}`, (b.z * 1.6 + debate) * k, 0, (s * (b.x * 1.2 - (caido ? 1.0 : 0)) + Math.sin(t * 2.3 + s) * 0.04) * k);
      girar(`antebraco.${lado}`, (b.z * 0.8 + (caido ? Math.sin(t * 11 + s * 2) * 0.4 : 0)) * k, 0, 0);
    }
    girar('tronco', b.z * 0.35, 0, -b.x * 0.3);
    girar('cabeca', b.z * 0.6 + Math.sin(t * 1.7) * 0.03, 0, -b.x * 0.5 + (caido ? Math.sin(t * 8) * 0.25 : 0));
  }
}
