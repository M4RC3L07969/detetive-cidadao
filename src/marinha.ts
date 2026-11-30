// Marinha na Praça XV: os navios-museu atracados no Espaço Cultural da Marinha (posição, tamanho e rumo
// medidos no OpenStreetMap) e placas no Espaço Cultural e no Museu Naval. No OSM os navios não são "prédios",
// então o cenário do Blender não os tem. Coordenadas do jogo: x leste, z sul; o mar fica em y = -1.9.
import * as THREE from 'three';
import { mat, scene, sign } from './motor';
import type { Mapa } from './mapa';

const AGUA = -1.9;
const add = <T extends THREE.Object3D>(g: THREE.Group, o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };

/** casco afilado nas pontas (proa em +z) */
function casco(comp: number, larg: number, alt: number, cor: number): THREE.Mesh {
  const s = new THREE.Shape(), m = larg / 2;
  s.moveTo(0, comp / 2); s.quadraticCurveTo(m, comp * 0.3, m, comp * 0.1); s.lineTo(m, -comp * 0.42);
  s.quadraticCurveTo(m * 0.9, -comp / 2, 0, -comp / 2); s.quadraticCurveTo(-m * 0.9, -comp / 2, -m, -comp * 0.42);
  s.lineTo(-m, comp * 0.1); s.quadraticCurveTo(-m, comp * 0.3, 0, comp / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: alt, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, mat(cor));
}

/** Submarino-Museu Riachuelo: casco preto em charuto, vela (torre) com o número e lemes */
function submarino(comp: number): THREE.Group {
  const g = new THREE.Group(), preto = mat(0x1c1f24);
  const corpo = add(g, new THREE.Mesh(new THREE.CapsuleGeometry(3.4, comp - 6.8, 8, 20), preto), 0, 0.6, 0);
  corpo.rotation.x = Math.PI / 2; corpo.scale.set(1, 1, 0.85);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 8), preto), 0, 4.6, comp * 0.12);   // vela
  add(g, new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 1.6), preto), 0, 5.2, comp * 0.14);     // lemes da vela
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 6), mat(0x888888)), 0, 7.8, comp * 0.1);   // periscópio
  for (const s of [-1, 1]) {
    const num = sign('S22', 1.6, 0.8, '#1c1f24', '#ffffff', s * 1.13, 4.8, comp * 0.12, s * Math.PI / 2);
    num.removeFromParent(); g.add(num);
  }
  add(g, new THREE.Mesh(new THREE.BoxGeometry(comp * 0.7, 0.15, 2.4), mat(0x3a3f47)), 0, 3.95, 0).rotation.y = Math.PI / 2;   // convés
  return g;
}

/** Navio-Museu Bauru (contratorpedeiro de escolta): casco cinza, superestrutura, canhões, mastro e chaminé */
function contratorpedeiro(comp: number): THREE.Group {
  const g = new THREE.Group(), cinza = mat(0x8a9097), escuro = mat(0x5d636b);
  add(g, casco(comp, 11, 6.5, 0x8a9097), 0, -1.5, 0);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(11, 0.4, comp * 0.92), mat(0x6e6a63)), 0, 5, -comp * 0.03);   // convés
  add(g, new THREE.Mesh(new THREE.BoxGeometry(7, 4, comp * 0.28), cinza), 0, 7, comp * 0.04);               // superestrutura
  add(g, new THREE.Mesh(new THREE.BoxGeometry(5, 3, 7), cinza), 0, 10.5, comp * 0.12);                      // ponte de comando
  for (let i = 0; i < 6; i++) add(g, new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.6, 0.9), mat(0x1c2633)), 0, 11, comp * 0.12 + 3.2 - i * 1.2).rotation.y = 0;
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 5, 12), escuro), 0, 10, -comp * 0.08);         // chaminé
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 14, 6), escuro), 0, 18, comp * 0.06);         // mastro
  add(g, new THREE.Mesh(new THREE.BoxGeometry(6, 0.2, 0.2), escuro), 0, 21, comp * 0.06);                    // verga
  for (const z of [comp * 0.32, -comp * 0.33]) {   // canhões de proa e popa
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.6, 12), cinza), 0, 6, z);
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.5, 8), escuro), 0, 6.4, z + (z > 0 ? 2.4 : -2.4)).rotation.x = Math.PI / 2;
  }
  // bandeira do Brasil na popa
  const b = sign('BRASIL', 2, 1.3, '#009b3a', '#ffdf00', 0, 9, -comp * 0.47, Math.PI); b.removeFromParent(); g.add(b);
  for (const s of [-1, 1]) { const n = sign('BAURU', 6, 1.3, '#8a9097', '#ffffff', s * 5.55, 3, comp * 0.3, s * Math.PI / 2); n.removeFromParent(); g.add(n); }
  return g;
}

/** Nau dos Descobrimentos: casco de madeira com castelos, três mastros e velas com a cruz da Ordem de Cristo */
function nau(comp: number): THREE.Group {
  const g = new THREE.Group(), madeira = mat(0x6b4423), escura = mat(0x4a2e18);
  add(g, casco(comp, 8, 5.5, 0x6b4423), 0, -1.5, 0);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(8, 3, comp * 0.25), madeira), 0, 5, -comp * 0.36);   // castelo de popa
  add(g, new THREE.Mesh(new THREE.BoxGeometry(6.5, 2, comp * 0.18), madeira), 0, 4.5, comp * 0.36);  // castelo de proa
  add(g, new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.3, comp * 0.85), escura), 0, 3.9, 0);           // convés
  const vela = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d')!;
    x.fillStyle = '#f3ead2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#c0392b';
    x.fillRect(54, 20, 20, 88); x.fillRect(20, 54, 88, 20);   // cruz da Ordem de Cristo (simplificada)
    return c;
  })()); vela.colorSpace = THREE.SRGBColorSpace;
  const velaM = new THREE.MeshStandardMaterial({ map: vela, side: THREE.DoubleSide, roughness: 0.9 });
  for (const [z, h, l] of [[comp * 0.22, 20, 7], [-comp * 0.02, 24, 8.5], [-comp * 0.3, 16, 5.5]] as const) {
    add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, h, 8), escura), 0, 4 + h / 2, z);
    const v = add(g, new THREE.Mesh(new THREE.PlaneGeometry(l, l * 0.9), velaM), 0, 4 + h * 0.62, z + 0.4);
    v.rotation.x = -0.1;
  }
  return g;
}

/** posição (x, z), rumo e comprimento de cada navio medidos no OSM (way 95341197, 95341407, 324822045) */
const NAVIOS: [(c: number) => THREE.Group, number, number, number, number][] = [
  [submarino, -23.8, -302.8, 0.55, 70],
  [contratorpedeiro, 28.9, -318.3, -2.51, 93],
  [nau, -58.3, -321.5, 2.16, 30],
];

export function criarMarinha(mapa: Mapa): THREE.Group[] {
  const out: THREE.Group[] = [];
  for (const [fazer, x, z, rumo, comp] of NAVIOS) {
    const g = fazer(comp);
    // em terra (o OSM às vezes põe o navio em cima do cais): apoiado num berço de madeira, e o Marvin não atravessa
    const emTerra = !mapa.bloqueado(x, z, 0);
    g.position.set(x, emTerra ? mapa.alturaChao(x, z) + 2.4 : AGUA, z); g.rotation.y = rumo;
    if (emTerra) {
      for (const k of [-0.3, 0, 0.3]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 1.2), mat(0x5a3418));
        b.position.set(x + Math.sin(rumo) * comp * k, mapa.alturaChao(x, z) + 1.2, z + Math.cos(rumo) * comp * k); b.rotation.y = rumo; b.castShadow = true; scene.add(b);
      }
      for (let k = -0.4; k <= 0.4; k += 0.2) mapa.obstaculos.push({ x: x + Math.sin(rumo) * comp * k, z: z + Math.cos(rumo) * comp * k, r: 3.5 });
    }
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g); out.push(g);
  }
  // placas: Espaço Cultural da Marinha (prédio na Av. Alfred Agache) e Museu Naval (Rua Dom Manuel)
  for (const [txt, x, z] of [['ESPAÇO CULTURAL DA MARINHA', -0.4, -222], ['MUSEU NAVAL', 145, 76]] as const) {
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), mat(0x1c2a44)); poste.position.set(x, 1.7, z); poste.castShadow = true; scene.add(poste);
    for (const k of [0, Math.PI]) sign(txt, 3.6, 0.7, '#0b2a5b', '#ffffff', x, 3.3, z, k);
  }
  return out;
}
