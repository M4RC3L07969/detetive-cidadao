// VLT Carioca (Alstom Citadis): 3 módulos com sanfona, carroceria branca, faixa de vidro escuro contínua, portas duplas
// com moldura turquesa, cabines arredondadas com para-brisa inclinado e letreiro de destino, teto com equipamentos
// (sem pantógrafo: o VLT do Rio não tem catenária) e saia escondendo as rodas. Frente = +z (sentido de marcha).
// Só three.js (sem DOM obrigatório): dá pra gerar e conferir o modelo fora do navegador.
import * as THREE from 'three';
import { rbox } from './geometria';

const MOD = 7.4, GAP = 0.5, N = 3, W = 2.65;
export const COMP_VLT = N * MOD + (N - 1) * GAP;

let M: Record<string, THREE.Material> | null = null;
function materiais(): Record<string, THREE.Material> {
  if (M) return M;
  const std = (color: number, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  M = {
    branco: std(0xf5f6f8, 0.32, 0.05),
    vidro: std(0x1a2420, 0.08, 0.45),
    preto: std(0x16181b, 0.35, 0.2),
    prata: std(0x9aa1a9, 0.3, 0.5),
    turquesa: std(0x16181b, 0.35, 0.2),   // molduras e frisos pretos, como no VLT Carioca
    saia: std(0x2b2f36, 0.75),
    teto: std(0xc8cdd3, 0.55, 0.1),
    sanfona: std(0x34383f, 0.85),
    friso: std(0x5d646d, 0.7),
    farol: new THREE.MeshBasicMaterial({ color: 0xfff6d0 }),
    lanterna: new THREE.MeshBasicMaterial({ color: 0xff3326 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffa31a }),
    portaLuz: new THREE.MeshBasicMaterial({ color: 0x35e06a }),
  };
  // letreiro e logo com texto (só no navegador; fora dele ficam na cor lisa)
  if (typeof document !== 'undefined') {
    const tex = (w: number, h: number, desenhar: (g: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhar(cv.getContext('2d')!);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    };
    M.led = new THREE.MeshBasicMaterial({ map: tex(256, 40, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 256, 40); g.fillStyle = '#ffa31a'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1  PRAÇA XV', 128, 21); }) });
    M.logo = new THREE.MeshBasicMaterial({ transparent: true, map: tex(256, 64, (g) => { g.fillStyle = '#0fa3b1'; g.font = 'bold 44px sans-serif'; g.textBaseline = 'middle'; g.fillText('VLT', 6, 34); g.fillStyle = '#5d646d'; g.font = '600 26px sans-serif'; g.fillText('Carioca', 104, 36); }) });
  }
  return M;
}

/**
 * Peça da frente pelo perfil lateral (u = pra frente a partir do fim do módulo, v = altura), "extrudada" na largura com as
 * quinas arredondadas (bevel). O perfil é o de DENTRO: a peça fica `b` maior pra todo lado.
 */
function perfil(pontos: [number, number][], curvas: Record<number, [number, number]>, larg: number, b: number, mat: THREE.Material): THREE.Mesh {
  const sh = new THREE.Shape(); sh.moveTo(pontos[0]![0], pontos[0]![1]);
  for (let i = 1; i < pontos.length; i++) { const c = curvas[i]; if (c) sh.quadraticCurveTo(c[0], c[1], pontos[i]![0], pontos[i]![1]); else sh.lineTo(pontos[i]![0], pontos[i]![1]); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: larg - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 10 });
  geo.rotateY(-Math.PI / 2); geo.translate((larg - 2 * b) / 2, 0, 0);
  const o = new THREE.Mesh(geo, mat); o.castShadow = true; o.receiveShadow = true; return o;
}

/**
 * Frente do VLT Carioca (Citadis), como na foto de referência: queixo branco, viseira preta grande envolvendo as quinas
 * (com letreiro laranja no alto e faróis embaixo), faixa prata em curva descendo do teto até a quina de baixo e para-choque.
 */
function nariz(f: number, comp: number, m: Record<string, THREE.Material>): THREE.Group {
  const g = new THREE.Group(), B = 0.3;
  // perfil (de dentro) da carroceria da frente: fundo reto, queixo curvo, frente quase em pé recuando em cima, teto arredondado
  g.add(perfil([[-0.35, 0.6], [0.5, 0.6], [0.76, 1.0], [0.72, 2.2], [0.25, 2.98], [-0.35, 2.98]],
    { 2: [0.74, 0.62], 4: [0.62, 2.95] }, W - 0.04, B, m.branco!));
  // viseira preta: mesmo perfil na frente, de 1 m até perto do teto, limitada atrás por uma diagonal (de cima-atrás pra baixo-frente)
  // (segue exatamente a curva do nariz: mesmo trecho da Bézier, cortado em v = 2,86)
  g.add(perfil([[0.76, 1.0], [0.72, 2.2], [0.487, 2.86], [-0.05, 2.86], [0.42, 1.0]],
    { 2: [0.657, 2.6725] }, W - 0.04, B + 0.02, m.preto!));
  // faixa prata em curva logo atrás da viseira
  g.add(perfil([[-0.4, 2.86], [-0.05, 2.86], [0.42, 1.0], [0.62, 0.98], [0.55, 0.78], [0.14, 0.84]],
    {}, W - 0.04, B + 0.015, m.prata!));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o;
  };
  add(new THREE.BoxGeometry(1.4, 0.2, 0.04), m.led!, 0, 2.78, 0.93, -0.42);                     // letreiro laranja no alto do vidro
  for (const x of [-0.78, 0.78]) add(rbox(0.38, 0.12, 0.06, 0.04), m.farol!, x, 1.12, 1.07);      // faróis
  for (const x of [-1.12, 1.12]) add(new THREE.BoxGeometry(0.12, 0.1, 0.05), m.lanterna!, x, 1.12, 0.98);
  add(rbox(2.3, 0.26, 0.32, 0.08), m.saia!, 0, 0.42, 0.9);                                        // para-choque
  g.position.z = f * (comp / 2 - 0.05); g.rotation.y = f > 0 ? 0 : Math.PI;
  return g;
}

/** modelo do VLT (não põe na cena) */
export function modeloVlt(): { g: THREE.Group; comp: number } {
  const m = materiais(), g = new THREE.Group(), comp = COMP_VLT;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
  };
  for (let i = 0; i < N; i++) {
    const zc = -comp / 2 + MOD / 2 + i * (MOD + GAP), cab = i === 0 ? -1 : i === N - 1 ? 1 : 0;
    add(rbox(W, 1.05, MOD, 0.14), m.branco!, 0, 0.88, zc);                    // corpo de baixo (0,35–1,4 m)
    add(new THREE.BoxGeometry(W - 0.12, 0.26, MOD - 0.3), m.saia!, 0, 0.16, zc);  // saia: esconde as rodas
    add(rbox(W + 0.02, 1.34, MOD - 0.25, 0.08), m.vidro!, 0, 2.07, zc);        // faixa de vidro contínua
    add(rbox(W, 0.58, MOD, 0.26), m.branco!, 0, 3.0, zc);                      // teto arredondado
    add(rbox(W - 0.35, 0.22, MOD - 0.2, 0.11), m.teto!, 0, 3.32, zc);          // carenagem contínua do teto
    for (const k of [-MOD / 4, MOD / 4]) add(rbox(1.2, 0.26, 1.6, 0.1), m.teto!, 0, 3.52, zc + k);   // ar-condicionado
    // tampas dos truques (rodas) na saia, cinza mais claro
    for (const lado of [-1, 1]) for (const k of [-MOD / 2 + 1.3, MOD / 2 - 1.3]) add(new THREE.BoxGeometry(0.04, 0.24, 1.9), m.friso!, lado * (W / 2 - 0.04), 0.17, zc + k);
    // colunas brancas entre as janelas
    for (let k = -MOD / 2 + 0.9; k <= MOD / 2 - 0.9; k += 1.3) add(new THREE.BoxGeometry(W + 0.05, 1.34, 0.1), m.preto!, 0, 2.07, zc + k);
    // portas duplas dos dois lados: vidro do chão ao teto, moldura turquesa e friso no meio
    const portas = cab ? [zc - cab * 1.4] : [zc - MOD / 4, zc + MOD / 4];
    for (const zp of portas) for (const lado of [-1, 1]) {
      const x = lado * (W / 2 + 0.03);
      add(new THREE.BoxGeometry(0.05, 2.3, 1.36), m.vidro!, x, 1.53, zp);
      for (const dz of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.07, 2.36, 0.07), m.turquesa!, x, 1.53, zp + dz);
      add(new THREE.BoxGeometry(0.07, 0.07, 1.46), m.turquesa!, x, 2.71, zp);
      add(new THREE.BoxGeometry(0.06, 2.3, 0.03), m.friso!, x, 1.53, zp);
      add(new THREE.BoxGeometry(0.05, 0.08, 0.22), m.portaLuz!, x, 2.82, zp);      // luz da porta
    }
    // logo "VLT Carioca" na lateral das cabines
    if (cab && m.logo) for (const lado of [-1, 1]) {
      const p = add(new THREE.PlaneGeometry(1.9, 0.48), m.logo, lado * (W / 2 + 0.02), 0.95, zc + cab * 0.8);
      p.rotation.y = lado * Math.PI / 2; p.castShadow = false;
    }
    // sanfona entre os módulos, com frisos
    if (i < N - 1) {
      const zs = zc + MOD / 2 + GAP / 2;
      add(rbox(2.35, 2.75, GAP + 0.3, 0.1), m.sanfona!, 0, 1.75, zs);
      for (const y of [0.9, 1.6, 2.3]) add(new THREE.BoxGeometry(2.4, 0.06, GAP + 0.32), m.friso!, 0, y, zs);
    }
  }
  // cabines nas duas pontas: nariz arredondado (vidro, friso, faróis e letreiro desenhados nele) e retrovisores-câmera
  for (const f of [1, -1]) {
    g.add(nariz(f, comp, m));
    for (const lado of [-1, 1]) {
      add(new THREE.BoxGeometry(0.32, 0.05, 0.05), m.saia!, lado * (W / 2 + 0.12), 2.55, f * (comp / 2 - 0.05));
      add(rbox(0.12, 0.26, 0.16, 0.04), m.saia!, lado * (W / 2 + 0.28), 2.45, f * (comp / 2 - 0.05));
    }
  }
  return { g, comp };
}
