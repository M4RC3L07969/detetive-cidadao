// Faixas de pedestre (zebra) e semáforos com ciclo: carros e ônibus param antes da faixa no vermelho
// e também quando tem alguém atravessando numa faixa sem sinal.
import * as THREE from 'three';
import { camadaDoChao, scene } from './motor';

export interface FaixaJson { x: number; z: number; rumo: number; larg: number; /** -1 = sem semáforo */ fase: number }
export interface SemaforoJson { x: number; z: number; fase: number }

/** ciclo (s): fase 0 verde → amarelo → todos vermelhos → fase 1 verde → amarelo → todos vermelhos */
const VERDE = 13, AMARELO = 3, TODOS_VERMELHOS = 2, CICLO = 2 * (VERDE + AMARELO + TODOS_VERMELHOS);
type Cor = 'verde' | 'amarelo' | 'vermelho';

export function corDaFase(fase: number, t: number): Cor {
  const k = ((t % CICLO) + CICLO) % CICLO - (fase === 1 ? CICLO / 2 : 0);
  const m = ((k % CICLO) + CICLO) % CICLO;
  return m < VERDE ? 'verde' : m < VERDE + AMARELO ? 'amarelo' : 'vermelho';
}

const LUZ = {
  vermelho: [new THREE.MeshBasicMaterial({ color: 0xff2a1f }), new THREE.MeshBasicMaterial({ color: 0x3a1414 })],
  amarelo: [new THREE.MeshBasicMaterial({ color: 0xffc21a }), new THREE.MeshBasicMaterial({ color: 0x3a3014 })],
  verde: [new THREE.MeshBasicMaterial({ color: 0x2bff6a }), new THREE.MeshBasicMaterial({ color: 0x143a20 })],
} as const;
const COMP_LISTRA = 3;

export class Sinalizacao {
  private t = 0;
  private escondeuModelo = false;
  private lampadas: { fase: number; cor: Cor; m: THREE.Mesh }[] = [];

  constructor(readonly faixas: FaixaJson[], semaforos: SemaforoJson[]) {
    // zebras: listras compridas no sentido da rua, lado a lado de uma calçada à outra
    const listras: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    for (const f of faixas) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.rumo);
      const lx = Math.cos(f.rumo), lz = -Math.sin(f.rumo);   // lateral (atravessa a rua)
      const n = Math.max(3, Math.floor((f.larg - 0.6) / 1.0));
      for (let k = 0; k < n; k++) {
        const o = (k - (n - 1) / 2) * 1.0;
        listras.push(new THREE.Matrix4().compose(p.set(f.x + lx * o, 0.075, f.z + lz * o), q, s));
      }
    }
    const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.02, COMP_LISTRA), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.7 }), listras.length);
    listras.forEach((m, i) => zebra.setMatrixAt(i, m));
    camadaDoChao(zebra.material as THREE.Material, 6);   // por cima do asfalto e do leito do VLT
    zebra.receiveShadow = true; zebra.name = 'zebras';
    scene.add(zebra);

    // lâmpadas do semáforo (o poste e a caixa preta já vêm no cenário), dos dois lados da caixa
    const geo = new THREE.SphereGeometry(0.11, 12, 8);
    for (const sm of semaforos) for (const lado of [1, -1]) {
      for (const [cor, y] of [['vermelho', 3.78], ['amarelo', 3.5], ['verde', 3.22]] as const) {
        const m = new THREE.Mesh(geo, LUZ[cor][1]);
        m.position.set(sm.x, y, sm.z + (lado > 0 ? 0 : 0.38));
        scene.add(m); this.lampadas.push({ fase: sm.fase, cor, m });
      }
    }
  }

  /** cor que os carros veem nessa faixa (null = faixa sem semáforo) */
  cor(f: FaixaJson): Cor | null { return f.fase < 0 ? null : corDaFase(f.fase, this.t); }

  atualizar(dt: number): void {
    this.t += dt;
    if (!this.escondeuModelo) {   // listras e luzes fixas do cenário.glb: substituídas pelas daqui
      const nomes = ['faixa', 'sinal_verde', 'sinal_vermelho'].map((n) => scene.getObjectByName(n));
      if (nomes.every(Boolean)) { nomes.forEach((o) => { o!.visible = false; }); this.escondeuModelo = true; }
    }
    for (const l of this.lampadas) l.m.material = LUZ[l.cor][corDaFase(l.fase, this.t) === l.cor ? 0 : 1];
  }

  /**
   * quanto o veículo ainda pode andar antes de ter que parar (Infinity = livre).
   * Para com a frente ~1,5 m antes da listra: no vermelho, no amarelo (se ainda dá pra frear)
   * e em faixa sem sinal quando tem alguém em cima dela.
   */
  espacoAteParar(pos: THREE.Vector3, rumo: number, compVeiculo: number, velocidade: number, pedestres: { x: number; z: number }[]): number {
    let livre = Infinity;
    const fx = Math.sin(rumo), fz = Math.cos(rumo);
    for (const f of this.faixas) {
      const dx = f.x - pos.x, dz = f.z - pos.z;
      if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
      // mesma rua (qualquer sentido)
      const da = Math.abs(Math.sin(rumo - f.rumo));
      if (da > 0.5) continue;
      const frente = dx * fx + dz * fz, lado = Math.abs(dx * fz - dz * fx);
      if (lado > f.larg / 2 + 1.5) continue;
      const ate = frente - compVeiculo / 2 - COMP_LISTRA / 2 - 1.5;   // da frente do carro até a linha de parada
      if (ate < -1 || ate > 25) continue;   // já passou da linha ou está longe
      const cor = this.cor(f);
      let parar = false;
      if (cor === 'vermelho') parar = ate > -0.5;
      else if (cor === 'amarelo') parar = ate > (velocidade * velocidade) / 12;   // dá pra frear com conforto
      if (!parar) {
        // alguém na faixa (ou chegando nela): espera
        const lx = Math.cos(f.rumo), lz = -Math.sin(f.rumo), ffx = Math.sin(f.rumo), ffz = Math.cos(f.rumo);
        parar = pedestres.some((p) => {
          const ox = p.x - f.x, oz = p.z - f.z;
          return Math.abs(ox * ffx + oz * ffz) < COMP_LISTRA / 2 + 0.6 && Math.abs(ox * lx + oz * lz) < f.larg / 2 + 1.2;
        }) && ate > -0.5;
      }
      if (parar) livre = Math.min(livre, Math.max(0, ate));
    }
    return livre;
  }
}
