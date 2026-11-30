// Estações de rua (pegada Wobbly Life): Bike Laranja (estações de aluguel) e cabides de patins.
// Só o cenário (base, postes, placas): os veículos em si são "estacionados" e emprestados (ver estacionados.ts).
import * as THREE from 'three';
import { scene, sign } from '../motor';
import type { Ctx } from './ctx';
import type { Estacionados } from './estacionados';

export class Estacoes {
  private grupos: THREE.Object3D[] = [];

  constructor(private c: Ctx, private est: Estacionados) {
    const p = c.mapa.pontos;
    const bikes: [number, number][] = [[p.barcas.x - 14, p.barcas.z + 10], [p.paco.x + 6, p.paco.z - 8], [p.tiradentes.x + 10, p.tiradentes.z - 8], [p.igreja.x + 8, p.igreja.z + 8], [p.arco.x + 10, p.arco.z + 6]];
    for (const [x, z] of bikes) this.criar('bikelaranja', x, z);
    for (const [x, z] of [[p.chafariz.x - 12, p.chafariz.z + 14], [p.arco.x - 12, p.arco.z - 4]] as const) this.criar('patins', x, z);
    this.mostrar(false); est.mostrar(est.liberado);   // os veículos das estações nasceram visíveis: esconde até a rua abrir
  }

  private criar(tipo: 'bikelaranja' | 'patins', px: number, pz: number): void {
    const m = this.c.mapa, meia = tipo === 'bikelaranja' ? 2.7 : 1.3;
    // a base inteira (e a placa atrás) tem que caber na calçada: nada na pista nem dentro de prédio
    const cabe = (x: number, z: number) => [[0, 0], [-meia, 0], [meia, 0], [-meia, -0.8], [meia, -0.8], [0, 0.7]].every(([dx, dz]) => !m.bloqueado(x + dx!, z + dz!, 0.3) && !m.naPista(x + dx!, z + dz!));
    let l = m.livreNaCalcada(px, pz);
    busca: for (let r = 0; r < 40; r += 1) for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (cabe(x, z)) { l = { x, z }; break busca; }
    }
    const y = m.alturaChao(l.x, l.z);
    for (let dx = -meia; dx <= meia + 0.01; dx += 1.2) m.obstaculos.push({ x: l.x + dx, z: l.z, r: 0.7 });
    const g = new THREE.Group(); g.position.set(l.x, y, l.z); scene.add(g); this.grupos.push(g);
    const laranja = tipo === 'bikelaranja', cor = laranja ? 0xff6a00 : 0xff5fa2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(laranja ? 5.2 : 2.4, 0.08, 1.4), new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.8 })); base.position.y = 0.04; base.receiveShadow = true; g.add(base);
    const placa = (txt: string, w: number, h: number, bg: string, fg: string, alto: number) => {
      for (const [dz, ry] of [[-0.7, 0], [-0.72, Math.PI]] as const) this.grupos.push(sign(txt, w, h, bg, fg, l.x, y + alto, l.z + dz, ry));
    };
    if (laranja) {
      for (let i = 0; i < 4; i++) {
        const x = -1.9 + i * 1.25;
        this.est.registrar('bikelaranja', l.x + x, l.z, Math.PI / 2);
        const poste = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), new THREE.MeshStandardMaterial({ color: cor })); poste.position.set(x, 0.3, -0.6); g.add(poste);
      }
      placa('🧡 BIKE LARANJA', 3.2, 0.7, '#ff6a00', '#ffffff', 1.9);
    } else {
      for (let i = 0; i < 2; i++) this.est.registrar('patins', l.x - 0.5 + i * 1.0, l.z, 0, 1.5);
      placa('🛼 PATINS', 2.2, 0.6, '#ff5fa2', '#ffffff', 1.6);
    }
    g.traverse((o) => { o.castShadow = true; });
  }

  /** as estações só aparecem quando a rua é liberada (capítulo 2) */
  mostrar(b: boolean): void { for (const o of this.grupos) o.visible = b; }
}
