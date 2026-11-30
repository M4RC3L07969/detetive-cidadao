// Renderizador, cena, câmera, luzes, colisão e ajudantes de geometria.
import * as THREE from 'three';

export const canvas = document.getElementById('c') as HTMLCanvasElement;
// sem logarithmicDepthBuffer: com ele o polygonOffset é ignorado e as camadas do chão (asfalto, calçada,
// granito, faixas) brigam e piscam. Com near 0,3 e far 900 a profundidade normal já sobra pra este mapa.
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// no build final não lê o log de cada shader compilado (essa leitura trava o quadro: "agarradas" quando surge material novo)
renderer.debug.checkShaderErrors = !import.meta.env.PROD;

export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(55, 1, 0.3, 900);

/** caminho de um modelo em public/modelos, respeitando a base do build */
export const modelo = (nome: string): string => `${import.meta.env.BASE_URL}modelos/${nome}`;

// céu em degradê
scene.background = ctex(2, 256, (g) => {
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#4aa8e0'); d.addColorStop(0.6, '#a8dcf5'); d.addColorStop(1, '#e8f6fb');
  g.fillStyle = d; g.fillRect(0, 0, 2, 256);
});
scene.fog = new THREE.Fog(0xd8eef7, 90, 420);

// three.js r155+ usa luz física: multiplicar por π mantém o visual do jogo original
export const hemi = new THREE.HemisphereLight(0xdff1ff, 0xcbb994, 0.95 * Math.PI);
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff0d6, 1.05 * Math.PI);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
// empurra a sombra pela normal da superfície: sem isso paredes e chão fazem sombra em si mesmos ("shadow acne")
// e aparecem listras diagonais que tremem quando a câmera anda
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- colisão
export interface Solido { x: number; z: number; w: number; d: number }
export const solidos: Solido[] = [];
/** registra um retângulo (largura x profundidade) com folga pro corpo do jogador */
export function solido(x: number, z: number, w: number, d: number): void {
  solidos.push({ x, z, w: w / 2 + 0.4, d: d / 2 + 0.4 });
}
export const bloqueado = (x: number, z: number): boolean => solidos.some((s) => Math.abs(x - s.x) < s.w && Math.abs(z - s.z) < s.d);

// ---------------------------------------------------------------- materiais e geometria
export type Cor = number | THREE.Material;
const cacheMat = new Map<number, THREE.MeshStandardMaterial>();
export function mat(c: Cor): THREE.Material {
  if (typeof c !== 'number') return c;
  let m = cacheMat.get(c);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0 }); cacheMat.set(c, m); }
  return m;
}

export { rbox } from './geometria';
import { rbox } from './geometria';

export function mesh(geo: THREE.BufferGeometry, c: Cor, x: number, y: number, z: number, sombra = true): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat(c));
  o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true;
  scene.add(o);
  return o;
}

export function box(w: number, h: number, d: number, c: Cor, x: number, y: number, z: number, colide = false): THREE.Mesh {
  const o = mesh(Math.min(w, h, d) < 0.25 ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, 0.14), c, x, y, z);
  if (colide) solido(x, z, w, d);
  return o;
}

export function plane(w: number, d: number, c: Cor, x: number, z: number, y = 0.01): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c));
  o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true;
  scene.add(o);
  return o;
}

/** textura desenhada num canvas */
export function ctex(w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, rep?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = 4;
  return t;
}

/** placa com texto */
export function sign(text: string, w: number, h: number, bg: string, fg: string, x: number, y: number, z: number, rotY: number): THREE.Mesh {
  const t = ctex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = H * 0.42;
    g.font = `800 ${fs}px sans-serif`;
    while (g.measureText(text).width > W * 0.86) g.font = `800 ${(fs *= 0.92)}px sans-serif`;
    g.fillText(text, W / 2, H / 2);
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  o.position.set(x, y, z); o.rotation.y = rotY;
  scene.add(o);
  return o;
}

/** sombras e acabamento pra modelos glTF vindos do Blender */
export function prepararGLTF(raiz: THREE.Object3D, projetaSombra = true): void {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = projetaSombra; o.receiveShadow = true;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.metalness = Math.min(m.metalness, 0.3); // sem mapa de ambiente, metal fica preto
        if (m.map) m.map.anisotropy = aniso;
      }
      // camadas do chão quase no mesmo plano: quem fica por cima ganha na profundidade (sem tracejado de longe)
      const camada = CAMADAS_CHAO[o.name];
      if (camada !== undefined) camadaDoChao(m, camada);
    }
  });
}

/** põe um material numa camada do chão: quem tem número maior ganha na profundidade quando estão no mesmo plano */
export function camadaDoChao(m: THREE.Material, camada: number): void {
  m.polygonOffset = true; m.polygonOffsetFactor = -camada; m.polygonOffsetUnits = -4 * camada;
}

/** ordem das camadas do chão no cenario.glb (maior = por cima); granito da praça = 2,5, zebras do jogo = 6 */
const CAMADAS_CHAO: Record<string, number> = { chao: 0, calcada: 1, grama: 2, asfalto: 3, paralelepipedo: 3, vlt_leito: 4, faixa_am: 5, faixa: 5 };

export function redimensionar(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = innerWidth < innerHeight ? 65 : 55;
  cam.updateProjectionMatrix();
}
