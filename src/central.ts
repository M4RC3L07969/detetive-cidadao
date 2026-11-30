// Interior da Central do Cidadão: saguão com recepção, catracas, elevadores e duas portas
// (principal = Rua do Carmo, lateral = Rua Sete de Setembro). Fica longe da cidade, como o claustro.
import * as THREE from 'three';
import { box, ctex, mat, plane, scene, sign, solido } from './motor';
import { pessoa } from './personagens';

/** centro do saguão (bem longe do mapa e do claustro) */
export const PX = 3000;
const W = 26, D = 18;   // largura (x) e profundidade (z)

/** onde o Marvin aparece/sai lado de dentro: porta principal (sul, z+) e lateral (oeste, x-) */
export const PORTAS_CENTRAL = {
  principal: { dentro: new THREE.Vector3(PX, 0, D / 2 - 2.2), rumo: Math.PI, saida: new THREE.Vector3(PX, 0, D / 2 - 0.8) },
  lateral: { dentro: new THREE.Vector3(PX - W / 2 + 2.2, 0, 2), rumo: Math.PI / 2, saida: new THREE.Vector3(PX - W / 2 + 0.8, 0, 2) },
};

export const SALA_CENTRAL = { x: PX, z: 0, w: W, d: D };

export function criarCentral(): void {
  // piso de granito em xadrez escuro/claro
  const piso = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#d9d4ca'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5b5f66'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
  }, [W / 2, D / 2]);
  plane(W, D, new THREE.MeshStandardMaterial({ map: piso, roughness: 0.35 }), PX, 0, 0.01);
  // teto
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xf1efe9)); teto.rotation.x = Math.PI / 2; teto.position.set(PX, 6, 0); scene.add(teto);
  for (let x = -W / 2 + 3; x < W / 2; x += 4) for (let z = -D / 2 + 3; z < D / 2; z += 4) {
    const luz = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ color: 0xfffbe8 }));
    luz.rotation.x = Math.PI / 2; luz.position.set(PX + x, 5.98, z); scene.add(luz);
  }

  // paredes de pedra clara, só visíveis por dentro (a câmera atravessa por trás)
  const pedra = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.6 });
  for (const [x, z, ry, L] of [[PX, -D / 2, 0, W], [PX, D / 2, Math.PI, W], [PX - W / 2, 0, Math.PI / 2, D], [PX + W / 2, 0, -Math.PI / 2, D]] as const) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 6), pedra); p.position.set(x, 3, z); p.rotation.y = ry; p.receiveShadow = true; scene.add(p);
    const rodape = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.25), mat(0x3b3f46)); rodape.position.set(x, 0.12, z); rodape.rotation.y = ry; rodape.translateZ(0.02); scene.add(rodape);
  }
  solido(PX, -D / 2 - 0.5, W + 2, 1); solido(PX, D / 2 + 0.5, W + 2, 1); solido(PX - W / 2 - 0.5, 0, 1, D + 2); solido(PX + W / 2 + 0.5, 0, 1, D + 2);

  // portas de vidro (principal ao sul, lateral a oeste)
  const vidro = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 });
  const portaVidro = (x: number, z: number, ry: number, rotulo: string) => {
    const moldura = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.3), mat(0x23272e)); moldura.position.set(x, 1.65, z); moldura.rotation.y = ry; moldura.translateZ(0.02); scene.add(moldura);
    const v = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), vidro); v.position.set(x, 1.55, z); v.rotation.y = ry; v.translateZ(0.04); scene.add(v);
    sign(rotulo, 3.2, 0.5, '#13233a', '#ffffff', x, 3.75, z, ry).translateZ(0.05);
  };
  portaVidro(PX, D / 2, Math.PI, 'SAÍDA · RUA DO CARMO');
  portaVidro(PX - W / 2, 2, Math.PI / 2, 'SAÍDA · RUA 7 DE SETEMBRO');

  // letreiro e bandeiras no fundo
  sign('CENTRAL DO CIDADÃO', 12, 1.0, '#13233a', '#f2b705', PX, 4.4, -D / 2 + 0.05, 0);
  const bandeira = (x: number, desenho: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8), mat(0xc9a227)); mastro.position.set(x, 1.6, -D / 2 + 1); scene.add(mastro);
    const pano = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.95), new THREE.MeshStandardMaterial({ map: ctex(140, 95, desenho), side: THREE.DoubleSide }));
    pano.position.set(x + 0.72, 2.6, -D / 2 + 1); scene.add(pano);
  };
  bandeira(PX - 7.5, (g, w, h) => {   // Brasil (simplificada)
    g.fillStyle = '#009b3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fedf00'; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w - 10, h / 2); g.lineTo(w / 2, h - 8); g.lineTo(10, h / 2); g.closePath(); g.fill();
    g.fillStyle = '#002776'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.24, 0, 7); g.fill();
  });
  bandeira(PX - 5.5, (g, w, h) => {   // Estado do Rio (simplificada: azul e branco com brasão)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f4f99'; for (let i = 0; i < 4; i++) g.fillRect(0, i * h / 4, w / 2, h / 8);
    g.fillStyle = '#c9a227'; g.beginPath(); g.arc(w * 0.72, h / 2, h * 0.22, 0, 7); g.fill();
  });

  // recepção: balcão de granito escuro com tampo de madeira
  box(7, 1.1, 1.3, 0x2e3238, PX, 0.55, -2.5, true);
  box(7.3, 0.08, 1.5, 0x8a5a3a, PX, 1.14, -2.5);
  sign('RECEPÇÃO', 2.4, 0.45, '#ffffff', '#13233a', PX, 1.7, -1.8, 0);
  const recepcionista = pessoa(0x1f2430, 0xc68642, 0x111111, 0x1f2430, { gravata: 0x1d3557, sapato: 0x111111 });
  recepcionista.grupo.position.set(PX, 0, -3.8); scene.add(recepcionista.grupo);

  sign('RECEPÇÃO · CASC · SOLUÇÃO DE CONTROVÉRSIAS', 4.6, 0.45, '#13233a', '#f2b705', PX, 2.25, -1.8, 0);
  // catracas entre a recepção e os elevadores
  for (const dx of [-3, -1, 1, 3]) {
    box(0.35, 1.0, 1.2, 0xb8bcc2, PX + dx, 0.5, -5.2, true);
    box(0.05, 0.05, 0.8, 0xd62828, PX + dx + 0.5, 0.85, -5.2);
  }

  // elevadores de aço escovado no fundo
  for (const dx of [-4, 0, 4]) {
    box(2.2, 3.0, 0.15, 0x9aa1ab, PX + dx, 1.5, -D / 2 + 0.1);
    box(0.04, 2.8, 0.18, 0x5b6068, PX + dx, 1.45, -D / 2 + 0.12);
    box(0.25, 0.25, 0.05, 0xfff3c4, PX + dx + 1.4, 1.4, -D / 2 + 0.1);
  }

  // sofás de espera e plantas
  for (const [x, z] of [[PX + 7, 4], [PX + 7, -1]] as const) {
    box(1.0, 0.45, 3.0, 0x2a3f5f, x, 0.25, z, true); box(0.3, 0.8, 3.0, 0x2a3f5f, x + 0.5, 0.65, z);
  }
  for (const [x, z] of [[PX - W / 2 + 1, -D / 2 + 1], [PX + W / 2 - 1, -D / 2 + 1], [PX + W / 2 - 1, D / 2 - 1], [PX - 9, D / 2 - 1]] as const) {
    box(0.7, 0.6, 0.7, 0x6b6f76, x, 0.3, z, true);
    const folhas = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(0x3f8f3f)); folhas.position.set(x, 1.3, z); folhas.scale.y = 1.4; scene.add(folhas);
  }

  const luz = new THREE.PointLight(0xfff4dd, 0.7 * Math.PI, 40, 0); luz.position.set(PX, 5, 0); scene.add(luz);
}
