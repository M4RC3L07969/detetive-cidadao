// Interior do Convento do Carmo: claustro com azulejos, jardim, chafariz, galeria, recepção e protocolo.
import * as THREE from 'three';
import { IX } from './dados';
import { box, ctex, mat, mesh, plane, scene, sign, solido } from './motor';

const CAL = 0xf6f0e2, OURO = 0xc9a46a, PEDRA = 0xd8cdb6;

/** porta de saída, do lado de dentro */
export const PORTA_DENTRO = new THREE.Vector3(IX, 0, 14.4);

export function criarClaustro(): void {
  const azulejo = ctex(128, 128, (g, W, H) => {
    g.fillStyle = '#f5f7fb'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#1f4f99'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
    g.beginPath(); g.arc(W / 2, H / 2, 28, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(W / 2, 10); g.lineTo(W / 2, H - 10); g.moveTo(10, H / 2); g.lineTo(W - 10, H / 2); g.stroke();
    g.fillStyle = '#1f4f99'; g.beginPath(); g.arc(W / 2, H / 2, 9, 0, 7); g.fill();
  }, [16, 1]);
  const azM = new THREE.MeshLambertMaterial({ map: azulejo });
  const marmore = ctex(128, 128, (g, W, H) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3a3a42'; g.fillRect(0, 0, W / 2, H / 2); g.fillRect(W / 2, H / 2, W / 2, H / 2);
  }, [16, 16]);
  plane(34, 34, new THREE.MeshLambertMaterial({ map: marmore }), IX, 0, 0.01);

  // paredes só visíveis por dentro: a câmera atravessa por trás sem esconder o jogador
  for (const [x, z, ry] of [[IX, -16, 0], [IX, 16, Math.PI], [IX - 16, 0, Math.PI / 2], [IX + 16, 0, -Math.PI / 2]] as const) {
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(32, 8), mat(CAL));
    parede.position.set(x, 4, z); parede.rotation.y = ry; parede.receiveShadow = true; scene.add(parede);
    const barrado = new THREE.Mesh(new THREE.PlaneGeometry(32, 2.4), azM);
    barrado.position.set(x, 1.25, z); barrado.rotation.y = ry; barrado.translateZ(0.03); scene.add(barrado);
    const friso = new THREE.Mesh(new THREE.PlaneGeometry(32, 0.35), mat(OURO));
    friso.position.set(x, 2.6, z); friso.rotation.y = ry; friso.translateZ(0.04); scene.add(friso);
  }
  solido(IX, -16.5, 34, 1); solido(IX, 16.5, 34, 1); solido(IX - 16.5, 0, 1, 34); solido(IX + 16.5, 0, 1, 34);

  // jardim central e chafariz
  plane(15, 15, 0x6aa84f, IX, 0, 0.04); plane(15, 1.6, 0xd9c9a6, IX, 0, 0.07); plane(1.6, 15, 0xd9c9a6, IX, 0, 0.1);
  mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.7, 24), PEDRA, IX, 0.35, 0);
  mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.1, 24), new THREE.MeshPhongMaterial({ color: 0x5fb3e0, shininess: 80 }), IX, 0.7, 0, false);
  mesh(new THREE.CylinderGeometry(0.3, 0.4, 2, 10), PEDRA, IX, 1.4, 0);
  mesh(new THREE.CylinderGeometry(0.9, 0.3, 0.4, 16), PEDRA, IX, 2.5, 0);
  raio(IX, 0, 2.8);
  for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]] as const) {
    mesh(new THREE.SphereGeometry(1.1, 10, 8), 0x2e7d32, IX + dx, 1, dz);
    raio(IX + dx, dz, 1.3);
  }

  // galeria: colunas e arcos
  const colG = new THREE.CylinderGeometry(0.3, 0.35, 3.4, 12), arcoG = new THREE.TorusGeometry(2, 0.28, 6, 16, Math.PI);
  for (const s of [-8, 8]) for (let i = -8; i <= 8; i += 4) {
    for (const [x, z] of [[IX + i, s], [IX + s, i]] as const) {
      mesh(colG, CAL, x, 1.7, z); box(0.9, 0.3, 0.9, OURO, x, 3.45, z); raio(x, z, 0.6);
    }
    if (i < 8) { mesh(arcoG, CAL, IX + i + 2, 3.4, s); mesh(arcoG, CAL, IX + s, 3.4, i + 2).rotation.y = Math.PI / 2; }
  }
  for (const [x, z, w, d] of [[IX, -8, 16.8, 0.7], [IX, 8, 16.8, 0.7], [IX - 8, 0, 0.7, 16.8], [IX + 8, 0, 0.7, 16.8]] as const) {
    box(w, 0.6, d, CAL, x, 5.6, z); box(w + 0.3, 0.3, d + 0.3, 0xa94a28, x, 6, z);
  }

  // recepção da Coordenadora e protocolo
  box(5, 1.1, 1.2, 0x6b3e1f, IX, 0.55, -13, true); box(5.2, 0.1, 1.4, 0x8a5a3a, IX, 1.15, -13);
  sign('CENTRAL DO CIDADÃO', 9, 1.1, '#13233a', '#f2b705', IX, 4.2, -15.8, 0);
  box(1.2, 1.1, 4, 0x6b3e1f, IX - 12.5, 0.55, 0, true);
  sign('PROTOCOLO', 3, 0.7, '#ffffff', '#13233a', IX - 15.8, 3.6, 0, Math.PI / 2);

  // porta de saída
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4), mat(PEDRA)); portal.position.set(IX, 2.2, 15.9); portal.rotation.y = Math.PI; scene.add(portal);
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), mat(0x5a3418)); folha.position.set(IX, 1.6, 15.85); folha.rotation.y = Math.PI; scene.add(folha);
  sign('SAÍDA · PRAÇA XV', 3, 0.6, '#ffffff', '#13233a', IX, 4.8, 15.6, Math.PI);

  // luz suave do claustro
  const luz = new THREE.PointLight(0xffe2b0, 0.5 * Math.PI, 30, 0);
  luz.position.set(IX, 6, 0); scene.add(luz);
}

/** colisão já com o raio pronto (como no jogo original, sem folga extra) */
function raio(x: number, z: number, r: number): void {
  solido(x, z, (r - 0.4) * 2, (r - 0.4) * 2);
}
