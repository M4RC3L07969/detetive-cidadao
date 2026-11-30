// Bordas do mapa: onde uma rua sai da área do jogo, um bloqueio de obra (cavalete listrado, cones e placa
// no estilo das obras da cidade: "Estamos em obras" / "Homens trabalhando"). Explica por que não dá pra passar.
import * as THREE from 'three';
import { ctex, scene } from './motor';
import type { Mapa } from './mapa';

const FRASES = [['ESTAMOS EM OBRAS', 'Desculpe o transtorno'], ['HOMENS TRABALHANDO', 'Atenção: desvio']];

function placa(linhas: string[]): THREE.CanvasTexture {
  return ctex(256, 200, (g, w) => {
    g.fillStyle = '#f7c600'; g.fillRect(0, 0, w, 200);
    g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, 190);
    g.fillStyle = '#111'; g.textAlign = 'center';
    g.font = 'bold 30px sans-serif'; g.fillText('⚠', w / 2, 44);
    g.font = 'bold 21px sans-serif'; g.fillText(linhas[0]!, w / 2, 88, w - 24);
    g.font = '20px sans-serif'; g.fillText(linhas[1]!, w / 2, 120);
    g.fillStyle = '#0d4f8b'; g.fillRect(14, 146, w - 28, 40);
    g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText('PREFEITURA DO RIO · OBRAS', w / 2, 172, w - 36);
  });
}
export const listras = ctex(128, 32, (g, _w, h) => {
  for (let i = -2; i < 10; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff5a00'; g.beginPath(); g.moveTo(i * 16, h); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 32, 0); g.lineTo(i * 16 + 16, h); g.fill(); }
}, [2, 1]);
export const placas = FRASES.map(placa);

function bloqueio(x: number, z: number, y: number, rumo: number, larg: number, tipo: number): THREE.Group {
  const g = new THREE.Group(); g.name = 'obra';
  const branco = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });
  const barra = new THREE.MeshStandardMaterial({ map: listras, roughness: 0.6 });
  const L = Math.min(larg, 9);
  for (const yy of [0.55, 0.95]) { const b = new THREE.Mesh(new THREE.BoxGeometry(L, 0.22, 0.06), barra); b.position.y = yy; g.add(b); }
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.5), branco); p.position.set(s * (L / 2 - 0.1), 0.55, 0); g.add(p); }
  const cone = new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.5 });
  for (const k of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 12), cone); c.position.set(k * L * 0.3, 0.3, 0.8); g.add(c); }
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), branco); haste.position.set(0, 1.4, -0.05); g.add(haste);
  // placa grande, de frente pra quem vem de dentro do mapa (o cavalete olha pra +z do grupo)
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.56), new THREE.MeshBasicMaterial({ map: placas[tipo] }));
  pl.position.set(0, 2.15, 0.03); g.add(pl);
  const verso = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.56), new THREE.MeshStandardMaterial({ color: 0x8a8f96 }));
  verso.position.set(0, 2.15, -0.01); verso.rotation.y = Math.PI; g.add(verso);
  g.traverse((o) => { o.castShadow = true; });
  g.position.set(x, y, z); g.rotation.y = rumo; scene.add(g);
  return g;
}

/** um bloqueio em cada rua que cruza a borda do mapa (no máximo um a cada 25 m); devolve onde ficaram */
export function criarObras(mapa: Mapa): THREE.Group[] {
  const feitos: THREE.Group[] = [];
  for (const r of mapa.dados.ruas) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!;
    const fa = mapa.fora(ax, az) + 8, fb = mapa.fora(bx, bz) + 8;   // linha 8 m antes da borda
    if ((fa < 0) === (fb < 0)) continue;
    const k = -fa / (fb - fa), x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    if (feitos.some((f) => Math.hypot(f.position.x - x, f.position.z - z) < 25)) continue;
    // a placa fica de frente pra quem vem de dentro do mapa
    const rumo = Math.atan2(bx - ax, bz - az) + (fb > fa ? 0 : Math.PI);
    feitos.push(bloqueio(x, z, mapa.alturaChao(x, z), rumo, r.larg + 2, feitos.length % 2));
  }
  return feitos;
}
