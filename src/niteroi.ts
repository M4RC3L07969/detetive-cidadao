// Niterói, a segunda fase: do outro lado da Baía de Guanabara, chegando de barca na estação Arariboia.
// Orla com calçadão, praia, mar, o MAC (o "disco voador" do Niemeyer), quiosques, palmeiras e prédios.
// Fica longe da cidade (x = 9000), como os interiores; o lado norte (z−) é o mar.
import * as THREE from 'three';

/** malha já posicionada */
const em3 = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
import { box, ctex, mat, mesh, plane, scene, sign, solido } from './motor';
import type { Interior } from './interiores';

export const NX = 9000;
const W = 150, D = 100;

/** pontos importantes de Niterói (casos, estação, MAC) */
export const PONTOS_NITEROI = {
  estacao: new THREE.Vector3(NX - 50, 0, -22),
  praia: new THREE.Vector3(NX + 10, 0, -26),
  mac: new THREE.Vector3(NX + 52, 0, -18),
  orla: new THREE.Vector3(NX - 15, 0, -8),
  ponto: new THREE.Vector3(NX + 25, 0, 14),
};

function palmeira(x: number, z: number): void {
  const tronco = mesh(new THREE.CylinderGeometry(0.18, 0.28, 7, 8), 0x8a6a45, x, 3.5, z);
  tronco.rotation.z = (Math.random() - 0.5) * 0.2;
  const folhaM = new THREE.MeshStandardMaterial({ color: 0x2f8f3a, side: THREE.DoubleSide, roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.4), folhaM);
    f.position.set(x, 7, z); f.rotation.set(-1.05, (i / 7) * Math.PI * 2, 0, 'YXZ'); f.translateY(1.4); f.castShadow = true; scene.add(f);
  }
  solido(x, z, 0.5, 0.5);
}

function predio(x: number, z: number, w: number, d: number, h: number, cor: string): void {
  const jan = ctex(64, 128, (g, cw, ch) => {
    g.fillStyle = cor; g.fillRect(0, 0, cw, ch);
    for (let y = 8; y < ch; y += 16) for (let xx = 6; xx < cw; xx += 16) { g.fillStyle = Math.random() < 0.3 ? '#ffe9a8' : '#6d8fb0'; g.fillRect(xx, y, 9, 10); }
  }, [Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 8))]);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: jan, roughness: 0.7 }));
  m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  solido(x, z, w, d);
}

export function criarNiteroi(): Interior {
  // calçadão de pedras portuguesas em ondas (como na orla de Icaraí)
  const ondas = ctex(128, 64, (g, w, h) => {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b2b2b'; g.lineWidth = 7;
    for (const y0 of [16, 48]) { g.beginPath(); for (let x = 0; x <= w; x += 2) g.lineTo(x, y0 + Math.sin((x / w) * Math.PI * 2) * 9); g.stroke(); }
  }, [40, 6]);
  plane(W, 22, new THREE.MeshStandardMaterial({ map: ondas, roughness: 0.8 }), NX, -6, 0.01);
  // rua e calçada do lado da cidade
  plane(W, 10, mat(0x3a3d42), NX, 10, 0.012);
  for (let x = -W / 2 + 4; x < W / 2; x += 8) plane(3, 0.2, mat(0xf2c200), NX + x, 10, 0.02);
  plane(W, 30, mat(0xc9c4b6), NX, 30, 0.01);
  // areia e mar ao norte
  plane(W, 14, mat(0xe8d39a), NX, -24, 0.005);
  const marM = new THREE.MeshPhongMaterial({ color: 0x2a7fb5, shininess: 90, specular: 0x99ccee });
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, 400), marM); mar.rotation.x = -Math.PI / 2; mar.position.set(NX, -0.4, -231); scene.add(mar);
  // Rio ao longe: silhueta do Pão de Açúcar do outro lado da baía
  for (const [dx, h, r] of [[-120, 60, 30], [-90, 38, 22], [-150, 30, 26]] as const) {
    const morro = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3f6b4a)); morro.scale.y = h / r; morro.position.set(NX + dx, -0.4, -330); scene.add(morro);
  }
  // limites: mar (não dá pra entrar), prédios ao sul, morros nas pontas
  solido(NX, -32, W + 4, 2); solido(NX, D / 2 - 4, W + 4, 2); solido(NX - W / 2 - 1, 0, 2, D); solido(NX + W / 2 + 1, 0, 2, D);

  // estação Arariboia (oeste), com a barca atracada
  box(20, 7, 10, 0xe9ecef, NX - 50, 3.5, -22, true);
  box(21, 0.6, 11, 0x1c6aa3, NX - 50, 7.2, -22);
  sign('ESTAÇÃO ARARIBOIA · BARCAS', 12, 1.1, '#1c6aa3', '#ffffff', NX - 50, 5.4, -16.9, 0);
  const porta = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.4), mat(0x23272e)); porta.position.set(NX - 50, 1.7, -16.94); scene.add(porta);
  const barca = new THREE.Group();
  barca.add(em3(new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, 30), mat(0xffffff)), 0, 0.6, 0));
  barca.add(em3(new THREE.Mesh(new THREE.BoxGeometry(7.4, 2.4, 20), mat(0x1c6aa3)), 0, 3, 0));
  barca.position.set(NX - 50, -0.4, -48); barca.rotation.y = Math.PI / 2; scene.add(barca);

  // MAC: pedestal, "disco" e a rampa vermelha em curva
  const mac = PONTOS_NITEROI.mac;
  plane(30, 30, mat(0x9fb6c4), mac.x, mac.z, 0.015);
  mesh(new THREE.CylinderGeometry(1.8, 2.6, 4, 24), 0xf5f5f5, mac.x, 2, mac.z - 4); solido(mac.x, mac.z - 4, 5, 5);
  const disco = mesh(new THREE.CylinderGeometry(9, 4.5, 4.5, 40), 0xf8f8f8, mac.x, 6.2, mac.z - 4);
  disco.castShadow = true;
  const faixa = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 7.6, 1.2, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a2632, roughness: 0.2, metalness: 0.4 }));
  faixa.position.set(mac.x, 7, mac.z - 4); scene.add(faixa);
  const rampa = new THREE.Mesh(new THREE.TorusGeometry(7, 0.5, 6, 30, Math.PI * 0.9), mat(0xd63a2f));
  rampa.rotation.x = Math.PI / 2; rampa.position.set(mac.x - 2, 2.5, mac.z + 2); rampa.rotation.z = 0.3; scene.add(rampa);
  sign('MAC · MUSEU DE ARTE CONTEMPORÂNEA', 10, 0.9, '#d63a2f', '#ffffff', mac.x, 1.2, mac.z + 9, 0);

  // quiosques de praia
  for (const x of [-20, 5, 30]) {
    box(4, 2.6, 3, 0xffffff, NX + x, 1.3, -17, true);
    mesh(new THREE.ConeGeometry(3.2, 1.4, 4), 0xff6b35, NX + x, 3.3, -17).rotation.y = Math.PI / 4;
    for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(1.1, 0.05, 0.5, 12), [0xffd23f, 0x48cae4][(s + 1) / 2]!, NX + x + s * 4, 2.3, -21); mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), 0xdddddd, NX + x + s * 4, 1.1, -21); }
  }
  sign('QUIOSQUE ÁGUA DE COCO', 3.6, 0.5, '#2f8f3a', '#ffffff', NX + 5, 2.7, -15.4, 0);
  // palmeiras no calçadão
  for (let x = -60; x <= 65; x += 11) palmeira(NX + x + (Math.random() - 0.5) * 2, -14 + (Math.random() - 0.5));
  // prédios de frente pro mar
  const cores = ['#e9c46a', '#f4a261', '#e5e5e5', '#a8dadc', '#ffd6a5', '#cdb4db'];
  for (let i = 0; i < 9; i++) predio(NX - 64 + i * 16, 38, 12, 10, 14 + (i % 4) * 7, cores[i % cores.length]!);
  // ponto de ônibus
  box(5, 0.1, 1.6, 0x1c6aa3, PONTOS_NITEROI.ponto.x, 2.6, PONTOS_NITEROI.ponto.z + 2);
  box(5, 0.45, 0.5, 0x6b7280, PONTOS_NITEROI.ponto.x, 0.45, PONTOS_NITEROI.ponto.z + 2.4, true);
  sign('PONTO DE ÔNIBUS', 2.6, 0.45, '#ffffff', '#1c6aa3', PONTOS_NITEROI.ponto.x, 3, PONTOS_NITEROI.ponto.z + 1.2, 0);
  sign('BEM-VINDO A NITERÓI', 8, 1, '#13233a', '#ffd23f', NX - 30, 3.2, -15, 0);

  return { sala: { x: NX, z: 0, w: W, d: D }, teto: 70, dentro: new THREE.Vector3(NX - 50, 0, -13), rumo: 0, saida: new THREE.Vector3(NX - 50, 0, -15.6) };
}
