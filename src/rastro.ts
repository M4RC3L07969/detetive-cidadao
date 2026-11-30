// Rastro da lojinha: partículas que ficam pra trás quando o Marvin anda ou anda de skate.
import * as THREE from 'three';
import { ctex, scene } from './motor';

export type TipoRastro = 'poeira' | 'arcoiris' | 'folhas' | 'estrelas' | 'bolhas' | 'confete' | 'notas';

const bolinha = ctex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const estrela = ctex(32, 32, (g) => { g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✦', 16, 17); });
const bolha = ctex(32, 32, (g) => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(11, 11, 3, 0, 7); g.fill(); });
const papel = ctex(32, 32, (g) => { g.fillStyle = '#fff'; g.fillRect(9, 5, 14, 22); });
const nota = ctex(32, 32, (g) => { g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 16, 17); });
const folha = ctex(32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 6, 13, 0.6, 0, 7); g.fill(); });


/** textura e cor de uma partícula do rastro (também usada na prévia do celular) */
export function pintarParticula(m: THREE.SpriteMaterial, tipo: TipoRastro, matiz = Math.random()): void {
  m.map = { estrelas: estrela, folhas: folha, bolhas: bolha, confete: papel, notas: nota, poeira: bolinha, arcoiris: bolinha }[tipo];
  if (tipo === 'poeira') m.color.setHSL(0.09, 0.15, 0.75);
  else if (tipo === 'arcoiris') m.color.setHSL(matiz, 0.9, 0.6);
  else if (tipo === 'folhas') m.color.setHSL(0.25 + Math.random() * 0.1, 0.7, 0.4);
  else if (tipo === 'bolhas') m.color.setHSL(0.55, 0.6, 0.85);
  else if (tipo === 'confete') m.color.setHSL(Math.random(), 0.9, 0.6);
  else if (tipo === 'notas') m.color.setHSL(Math.random() < 0.5 ? 0.13 : 0.33, 0.9, 0.5);
  else m.color.setHSL(0.13, 1, 0.65);
  m.needsUpdate = true;
}

interface Particula { s: THREE.Sprite; vida: number; vy: number; giro: number }

export class Rastro {
  tipo: TipoRastro | null = null;
  private pool: Particula[] = [];
  private espera = 0;
  private matiz = 0;
  private ultimo = new THREE.Vector3();

  constructor() {
    for (let i = 0; i < 90; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bolinha, transparent: true, depthWrite: false }));
      s.visible = false; scene.add(s); this.pool.push({ s, vida: 0, vy: 0, giro: 0 });
    }
  }

  atualizar(dt: number, pos: THREE.Vector3, visivel: boolean): void {
    const v = this.ultimo.distanceTo(pos) / Math.max(dt, 1e-3); this.ultimo.copy(pos);
    this.espera -= dt;
    if (this.tipo && visivel && v > 1.2 && v < 40 && this.espera <= 0) {
      this.espera = this.tipo === 'poeira' ? 0.05 : 0.035;
      const p = this.pool.find((x) => x.vida <= 0);
      if (p) {
        const m = p.s.material;
        p.vida = 1; p.vy = 0.3 + Math.random() * 0.4; p.giro = (Math.random() - 0.5) * 4;
        p.s.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.15 + Math.random() * 0.3, pos.z + (Math.random() - 0.5) * 0.4);
        pintarParticula(m, this.tipo, (this.matiz = (this.matiz + 0.045) % 1));
        p.s.scale.setScalar(this.tipo === 'poeira' ? 0.5 : 0.35); p.s.visible = true;
      }
    }
    for (const p of this.pool) {
      if (p.vida <= 0) continue;
      p.vida -= dt * 1.25;
      if (p.vida <= 0) { p.s.visible = false; continue; }
      p.s.position.y += p.vy * dt;
      p.s.material.opacity = p.vida;
      p.s.material.rotation += p.giro * dt;
      if (this.tipo === 'poeira') p.s.scale.setScalar(0.5 + (1 - p.vida) * 0.6);
    }
  }
}
