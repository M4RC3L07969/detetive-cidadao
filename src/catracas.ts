// Catracas (roletas) na entrada das plataformas do VLT: fileira de torniquetes de inox com validador.
// Dá pra passar pelo vão entre elas; o corpo de cada uma é sólido.
import * as THREE from 'three';
import { scene } from './motor';
import type { Mapa } from './mapa';

const inox = new THREE.MeshStandardMaterial({ color: 0xb8bec4, roughness: 0.25, metalness: 0.9 });
const preto = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.5 });
const vidro = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 });
const verde = new THREE.MeshBasicMaterial({ color: 0x2bff6a });

function catraca(): THREE.Group {
  const g = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 1.1), inox); corpo.position.y = 0.5; g.add(corpo);
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 1.15), preto); tampo.position.y = 1.02; g.add(tampo);
  const leitor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), preto); leitor.position.set(0, 1.06, 0.3); leitor.rotation.x = -0.3; g.add(leitor);
  const luz = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), verde); luz.position.set(0, 1.09, 0.42); g.add(luz);
  // tripé giratório (3 braços) do lado do vão
  const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), inox); cubo.rotation.z = Math.PI / 2; cubo.position.set(0.2, 0.85, 0); g.add(cubo);
  for (let k = 0; k < 3; k++) {
    const braco = new THREE.Group(); braco.position.set(0.22, 0.85, 0); braco.rotation.x = (k * Math.PI * 2) / 3;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), inox); b.position.set(0.12, 0.25, 0); b.rotation.z = -0.5; braco.add(b);
    g.add(braco);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** fileira de `n` catracas centrada em (x, z), alinhada perpendicular a `rumo` (direção de quem entra) */
export function criarCatracas(mapa: Mapa, x: number, z: number, rumo: number, n = 6): void {
  const lx = Math.cos(rumo), lz = -Math.sin(rumo), passo = 1.35;
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * passo, cx = x + lx * o, cz = z + lz * o;
    const c = catraca(); c.position.set(cx, mapa.alturaChao(cx, cz), cz); c.rotation.y = rumo; scene.add(c);
    // corpo sólido (dois círculos ao longo do corpo); o vão de ~1 m entre elas fica livre
    for (const k of [-0.35, 0.35]) mapa.obstaculos.push({ x: cx + Math.sin(rumo) * k, z: cz + Math.cos(rumo) * k, r: 0.18 });
  }
  for (const s of [-1, 1]) {   // painéis de vidro nas pontas da fileira
    const o = s * ((n - 1) / 2 * passo + 0.9), cx = x + lx * o, cz = z + lz * o;
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.04), vidro); p.position.set(cx, 0.6, cz); p.rotation.y = rumo + Math.PI / 2; scene.add(p);
    mapa.obstaculos.push({ x: cx, z: cz, r: 0.5 });
  }
}
