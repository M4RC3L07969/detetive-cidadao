// Caixas-surpresa espalhadas pelo Centro (50, sempre nos mesmos lugares): dentro tem roupas absurdas, veículos,
// móveis ou moedas. O contador "x de 50" fica no Álbum e no aviso de cada caixa aberta.
import * as THREE from 'three';
import { ITENS } from '../progresso';
import { scene } from '../motor';
import { pintarParticula } from '../rastro';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { semente, type Ctx } from './ctx';

export const TOTAL_PRESENTES = 50;
interface Caixa { i: number; g: THREE.Group; x: number; y: number; z: number }

export class Presentes {
  private caixas: Caixa[] = [];
  private confete: { s: THREE.Sprite; v: THREE.Vector3; vida: number }[] = [];

  constructor(private c: Ctx) {
    const achados = new Set(this.achados);
    const r = semente(2026), m = c.mapa, raio = m.dados.raio * 0.92;
    const pisos = (m.dados.pisos ?? []).filter((p) => p.h > 0.6 && p.anel.length >= 3);
    for (let i = 0; i < TOTAL_PRESENTES; i++) {
      let x: number, z: number, y: number;
      // 1 em cada 5 fica em lugar alto (escadarias, plataformas): precisa pular pra pegar
      const piso = i % 5 === 4 && pisos.length ? pisos[Math.floor(r() * pisos.length)]! : null;
      if (piso) {
        x = piso.anel.reduce((s, p) => s + p[0], 0) / piso.anel.length; z = piso.anel.reduce((s, p) => s + p[1], 0) / piso.anel.length;
        y = m.alturaChao(x, z);
        if (y < 0.3) { const l = m.livreNaCalcada(x, z); x = l.x; z = l.z; y = m.alturaChao(x, z); }
      } else {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * raio, l = m.livreNaCalcada(Math.cos(a) * d, Math.sin(a) * d);
        x = l.x; z = l.z; y = m.alturaChao(x, z);
      }
      if (achados.has(i)) continue;
      const g = caixa(i); g.position.set(x, y, z); scene.add(g);
      this.caixas.push({ i, g, x, y, z });
    }
  }

  get achados(): number[] { return this.c.progresso.extra<number[]>('presentes', []); }
  /** caixas ainda fechadas (pro minimapa, quando tiver a habilidade… ou pros testes) */
  get abertas(): number { return this.achados.length; }
  get posicoes(): { x: number; z: number }[] { return this.caixas.map((k) => ({ x: k.x, z: k.z })); }

  atualizar(dt: number, t: number): void {
    const h = this.c.heroi.position;
    for (const k of [...this.caixas]) {
      // longe (ou dentro de prédio): nem desenha
      const d = Math.hypot(k.x - h.x, k.z - h.z);
      k.g.visible = d < 70 && !this.c.dentro();
      if (!k.g.visible) continue;
      k.g.rotation.y = t * 1.2 + k.i;
      k.g.position.y = k.y + 0.15 + Math.abs(Math.sin(t * 2.5 + k.i)) * 0.2;
      if (this.c.ativo() && !this.c.dentro() && Math.hypot(k.x - h.x, k.z - h.z) < 1.1 && Math.abs(k.y - h.y) < 1.3) this.abrir(k);
    }
    for (const p of [...this.confete]) {
      p.vida -= dt; p.v.y -= 9 * dt; p.s.position.addScaledVector(p.v, dt);
      if (p.vida <= 0) { p.s.removeFromParent(); this.confete.splice(this.confete.indexOf(p), 1); }
    }
  }

  private abrir(k: Caixa): void {
    const { c } = this;
    this.caixas.splice(this.caixas.indexOf(k), 1); k.g.removeFromParent();
    const achados = [...this.achados, k.i];
    c.progresso.guardarExtra('presentes', achados);
    c.som.plim(); c.marvin.comemorar(1.2); c.marvin.expressao('estrelas', 2.5); c.diaria('presente');
    for (let i = 0; i < 26; i++) {
      const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false }); pintarParticula(m, 'confete');
      const s = new THREE.Sprite(m); s.scale.setScalar(0.18); s.position.set(k.x, k.y + 0.6, k.z); scene.add(s);
      const a = Math.random() * Math.PI * 2;
      this.confete.push({ s, v: new THREE.Vector3(Math.cos(a) * 2.5, 4 + Math.random() * 3, Math.sin(a) * 2.5), vida: 1.4 });
    }
    // item que ainda não tem (roupas absurdas primeiro), senão moedas
    const faltam = ITENS.filter((it) => it.presente && !c.progresso.possui(it.id));
    const conta = `🎁 ${achados.length}/${TOTAL_PRESENTES}`;
    if (faltam.length && (Math.random() < 0.55 || achados.length % 4 === 0)) {
      const it = faltam[Math.floor(Math.random() * faltam.length)]!;
      c.progresso.ganharItem(it.id);
      c.avisar(`${conta} · Ganhou ${it.emoji} ${it.nome}! (veja no 📱 Inventário)`, '#8a4fd8');
    } else {
      const moedas = 5 + Math.floor(Math.random() * 11);
      c.progresso.ganhar(moedas);
      c.notinha(`${conta} · Caixa-surpresa: +R$ ${moedas}`, '#b8860b');
    }
    if (achados.length === TOTAL_PRESENTES) c.avisar('🏆 Você achou TODAS as caixas-surpresa do Centro!', '#b8860b');
  }
}

/** caixinha de presente com laço (cores mudam por caixa) */
// geometria e materiais montados uma vez só e compartilhados por todas as caixas (2 desenhos por caixa, não 7)
const CORES = [[0xff5c8a, 0xffd23f], [0x3d8bfd, 0xffffff], [0x1f9d55, 0xff6b35], [0x8a4fd8, 0x7fe3ff], [0xff6b35, 0x13233a]] as const;
const MATS = CORES.map(([a, b]) => [new THREE.MeshStandardMaterial({ color: a, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: b, roughness: 0.3, emissive: b, emissiveIntensity: 0.2 })] as const);
const GEO = (() => {
  const corpo = mergeGeometries([new THREE.BoxGeometry(0.5, 0.42, 0.5).translate(0, 0.21, 0), new THREE.BoxGeometry(0.56, 0.1, 0.56).translate(0, 0.46, 0)]);
  const lacos = [-1, 1].map((s) => new THREE.TorusGeometry(0.09, 0.03, 6, 12).rotateY(Math.PI / 2).rotateX(s * 0.6).translate(s * 0.08, 0.58, 0));
  const fita = mergeGeometries([new THREE.BoxGeometry(0.58, 0.53, 0.08).translate(0, 0.26, 0), new THREE.BoxGeometry(0.08, 0.53, 0.58).translate(0, 0.26, 0), ...lacos]);
  return { corpo, fita };
})();
function caixa(i: number): THREE.Group {
  const [m, f] = MATS[i % 5]!, g = new THREE.Group();
  const a = new THREE.Mesh(GEO.corpo, m), b = new THREE.Mesh(GEO.fita, f);
  a.castShadow = b.castShadow = true; g.add(a, b);
  return g;
}
