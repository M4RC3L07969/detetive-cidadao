// Veículos bobos da loja e da rua (patinete, bicicleta, patins, carrinho de pipoca, rolimã, mini-VLT, sofá motorizado).
// Usam a física do skate, cada um com velocidade, aderência (direção solta) e um jeito de balançar.
import * as THREE from 'three';
import { rbox } from '../motor';
import type { Manobra } from '../personagens';

export type Pose = 'bike' | 'patinete' | 'patins' | 'sentado' | 'empurrar';
/** pose: como o Marvin se posiciona; agacho: quanto dobra os joelhos (0..1); manobras: [Espaço 2×, Shift + Espaço 2×] (null = não faz manobra) */
export interface Veiculo { velocidade: number; aderencia: number; balanco: number; altura: number; nome: string; pose: Pose; agacho: number; manobras: [Manobra, Manobra] | null }
export const VEICULOS: Record<string, Veiculo> = {
  patinete: { nome: 'Patinete', velocidade: 1.0, aderencia: 1.6, balanco: 0.08, altura: 0.12, pose: 'patinete', agacho: 0.18, manobras: ['tailwhip', 'barspin'] },
  bike: { nome: 'Bicicleta', velocidade: 1.3, aderencia: 1.2, balanco: 0.18, altura: 0.55, pose: 'bike', agacho: 0.5, manobras: ['tailwhip', 'superman'] },
  pipoca: { nome: 'Carrinho de Pipoca', velocidade: 0.7, aderencia: 0.9, balanco: 0.05, altura: 0, pose: 'empurrar', agacho: 0, manobras: null },
  rolima: { nome: 'Carrinho de Rolimã', velocidade: 1.45, aderencia: 0.55, balanco: 0.12, altura: 0.1, pose: 'sentado', agacho: 0.9, manobras: null },
  minivlt: { nome: 'Mini-VLT', velocidade: 1.1, aderencia: 1.0, balanco: 0.04, altura: 0.25, pose: 'sentado', agacho: 0.7, manobras: null },
  bikelaranja: { nome: 'Bike Laranja', velocidade: 1.25, aderencia: 1.2, balanco: 0.16, altura: 0.55, pose: 'bike', agacho: 0.5, manobras: ['tailwhip', 'superman'] },
  patins: { nome: 'Patins', velocidade: 1.15, aderencia: 1.5, balanco: 0.1, altura: 0.14, pose: 'patins', agacho: 0.3, manobras: ['giro360', 'mortal'] },
  sofa: { nome: 'Sofá Motorizado', velocidade: 0.95, aderencia: 0.7, balanco: 0.1, altura: 0.35, pose: 'sentado', agacho: 0.8, manobras: ['giro360', 'mortal'] },
};
/** ordem fixa dos ids: o multiplayer manda o número do veículo (2 + posição aqui; 1 = skate, 0 = a pé) */
export const ORDEM_VEICULOS = Object.keys(VEICULOS);

const M = (cor: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.5, ...extra });

export function modeloVeiculo(tipo: string): THREE.Group {
  const g = new THREE.Group(), p = VEICULOS[tipo];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const roda = (x: number, z: number, r: number, cor = 0x1d1d1f) => add(new THREE.CylinderGeometry(r, r, 0.07, 18), M(cor), x, r, z).rotation.z = Math.PI / 2;
  const metal = M(0xa0a4a8, { metalness: 0.8, roughness: 0.3 });
  switch (tipo) {
    case 'patinete':
      add(rbox(0.22, 0.05, 0.9, 0.02), M(0x1aa6b7), 0, 0.12, 0);
      add(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), metal, 0, 0.62, 0.42).rotation.x = -0.15;
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), metal, 0, 1.12, 0.5).rotation.z = Math.PI / 2;
      roda(0, 0.45, 0.07); roda(0, -0.42, 0.07);
      break;
    case 'bike': case 'bikelaranja': {
      const laranja = tipo === 'bikelaranja', q = M(laranja ? 0xff6a00 : 0xd62828);
      roda(0, 0.55, 0.33); roda(0, -0.5, 0.33);
      add(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), q, 0, 0.55, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), q, 0, 0.62, 0.48).rotation.x = -0.3;
      add(new THREE.BoxGeometry(0.2, 0.06, 0.3), M(0x1d1d1f), 0, 0.55 + 0.02, -0.15);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), metal, 0, 0.95, 0.55).rotation.z = Math.PI / 2;
      add(new THREE.BoxGeometry(0.34, 0.2, 0.26), laranja ? M(0xff6a00) : M(0x8a6a45), 0, 0.85, 0.72);   // cestinha
      if (laranja) {   // paralamas e selim azul-marinho
        for (const z of [0.55, -0.5]) add(new THREE.BoxGeometry(0.1, 0.03, 0.5), q, 0, 0.7, z);
        add(new THREE.BoxGeometry(0.2, 0.06, 0.3), M(0x13233a), 0, 0.57, -0.15);
      }
      break;
    }
    case 'patins': {   // dois patins quad: bota branca com cano rosa, 4 rodinhas, freio na ponta (cada um num grupo, pra deslizar na passada)
      for (const sx of [-1, 1]) {
        const x = sx * 0.13, pt = new THREE.Group(); pt.name = sx > 0 ? 'patinD' : 'patinE'; g.add(pt);
        const pa = (geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; pt.add(o); return o; };
        pa(rbox(0.16, 0.14, 0.34, 0.04), M(0xffffff), x, 0.22, 0);
        pa(rbox(0.15, 0.12, 0.14, 0.04), M(0xff5fa2), x, 0.33, -0.08);
        pa(new THREE.BoxGeometry(0.1, 0.03, 0.34), metal, x, 0.12, 0);
        for (const z of [-0.12, 0.12]) for (const dx of [-0.055, 0.055]) pa(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), M(0xffd23f), x + dx, 0.05, z).rotation.z = Math.PI / 2;
        pa(new THREE.SphereGeometry(0.03, 8, 6), M(0xff5fa2), x, 0.12, 0.2);
      }
      break;
    }
    case 'skate': {   // skate largado na rua (o de andar é a prancha do Marvin)
      add(rbox(0.22, 0.03, 0.8, 0.02), M(0x1d1d1f, { roughness: 0.9 }), 0, 0.09, 0);
      for (const z of [-0.28, 0.28]) { add(new THREE.BoxGeometry(0.2, 0.025, 0.05), metal, 0, 0.06, z); for (const x of [-0.11, 0.11]) roda(x, z, 0.04, 0xf2c200); }
      break;
    }
    case 'pipoca': {
      add(rbox(0.9, 0.7, 0.7, 0.05), M(0xd62828), 0, 0.65, 0.75);
      add(new THREE.BoxGeometry(0.8, 0.55, 0.6), M(0xfff4c8, { transparent: true, opacity: 0.55 }), 0, 1.28, 0.75);
      for (let i = 0; i < 14; i++) add(new THREE.SphereGeometry(0.05, 6, 5), M(0xfffbe8), (Math.random() - 0.5) * 0.6, 1.1 + Math.random() * 0.2, 0.75 + (Math.random() - 0.5) * 0.4);
      add(new THREE.ConeGeometry(0.65, 0.3, 4), M(0xffffff), 0, 1.72, 0.75).rotation.y = Math.PI / 4;
      roda(-0.48, 0.75, 0.22, 0xf2c200); roda(0.48, 0.75, 0.22, 0xf2c200);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8), metal, 0, 0.95, 0.3).rotation.z = Math.PI / 2;
      break;
    }
    case 'rolima':
      add(new THREE.BoxGeometry(0.6, 0.06, 1.2), M(0xc8a06a, { roughness: 0.9 }), 0, 0.12, 0);
      for (const [x, z] of [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]] as const) roda(x, z, 0.06, 0x9aa4b1);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), M(0x2b1b10), 0, 0.2, 0.55).rotation.z = Math.PI / 2;
      break;
    case 'minivlt': {
      add(rbox(1.1, 1.0, 2.0, 0.25), M(0xf4f5f7, { roughness: 0.3 }), 0, 0.75, 0);
      add(new THREE.BoxGeometry(1.12, 0.12, 1.9), M(0x1aa6b7), 0, 0.6, 0);
      add(rbox(1.12, 0.45, 1.6, 0.08), M(0x1f2b38, { metalness: 0.5, roughness: 0.1 }), 0, 1.0, 0.1);
      add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c0 }), 0.35, 0.55, 1.0);
      add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c0 }), -0.35, 0.55, 1.0);
      break;
    }
    case 'sofa': {
      const tec = M(0x8a4fd8, { roughness: 0.9 });
      add(rbox(1.3, 0.35, 0.8, 0.1), tec, 0, 0.35, 0);
      add(rbox(1.3, 0.6, 0.2, 0.08), tec, 0, 0.7, -0.35);
      for (const s of [-1, 1]) add(rbox(0.2, 0.45, 0.8, 0.08), tec, s * 0.6, 0.55, 0);
      for (const [x, z] of [[-0.5, 0.3], [0.5, 0.3], [-0.5, -0.3], [0.5, -0.3]] as const) roda(x, z, 0.1);
      add(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 10), metal, 0.5, 0.45, -0.5).rotation.x = Math.PI / 2;   // escapamento
      break;
    }
  }
  g.userData.altura = p?.altura ?? 0.2;
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
