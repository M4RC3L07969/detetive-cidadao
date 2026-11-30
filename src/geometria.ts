// Ajudantes de geometria puros (só three.js, sem DOM): dá pra usar fora do navegador (gerar e conferir modelos).
import * as THREE from 'three';

/** caixa com cantos arredondados (cacheada por tamanho) */
const cacheRBox = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.15): THREE.BufferGeometry {
  const key = `${w},${h},${d},${r}`;
  const hit = cacheRBox.get(key);
  if (hit) return hit;
  const b = Math.max(0.01, Math.min(r, w * 0.25, d * 0.25, h * 0.25)), W = w - 2 * b, D = d - 2 * b;
  const rc = Math.max(0.005, Math.min(b, W * 0.45, D * 0.45));
  const s = new THREE.Shape(), x = -W / 2, y = -D / 2;
  s.moveTo(x + rc, y); s.lineTo(x + W - rc, y); s.quadraticCurveTo(x + W, y, x + W, y + rc); s.lineTo(x + W, y + D - rc);
  s.quadraticCurveTo(x + W, y + D, x + W - rc, y + D); s.lineTo(x + rc, y + D); s.quadraticCurveTo(x, y + D, x, y + D - rc);
  s.lineTo(x, y + rc); s.quadraticCurveTo(x, y, x + rc, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 });
  g.rotateX(-Math.PI / 2); g.translate(0, -(h - 2 * b) / 2, 0);
  cacheRBox.set(key, g);
  return g;
}

