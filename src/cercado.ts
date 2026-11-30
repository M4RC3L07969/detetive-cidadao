// Limite do mapa: um cercado de obra (barras listradas laranja e branco) em toda a volta da área do jogo,
// com placas voltadas pra dentro. Fica 6 m antes da borda (o Marvin é barrado em 5 m), só em terra firme.
import * as THREE from 'three';
import { scene } from './motor';
import type { Mapa } from './mapa';
import { listras, placas } from './obras';

const RECUO = 6, PASSO = 4, PLACA_A_CADA = 3;

export function criarCercado(mapa: Mapa): THREE.Group {
  const grupo = new THREE.Group(); grupo.name = 'cercado';
  // trechos: um por passo ao longo do contorno (círculo principal + anexos), virados pra dentro
  const trechos: { x: number; z: number; y: number; rumo: number; len: number }[] = [];
  const circulos: [number, number, number][] = [[0, 0, mapa.dados.raio], ...(mapa.dados.anexos ?? [])];
  for (const [cx, cz, R] of circulos) {
    const r = R - RECUO, n = Math.max(8, Math.ceil((2 * Math.PI * r) / PASSO)), len = 2 * r * Math.sin(Math.PI / n) + 0.05;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (mapa.fora(x, z) < -RECUO - 0.3) continue;   // dentro de outro círculo: não é borda
      if (mapa.naAgua(x, z)) continue;                // no mar já não dá pra andar
      trechos.push({ x, z, y: mapa.alturaChao(x, z), rumo: Math.atan2(cx - x, cz - z), len });
    }
  }
  const N = trechos.length;
  if (!N) return grupo;
  const barra = new THREE.MeshStandardMaterial({ map: listras, roughness: 0.6 });
  const branco = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });
  const verso = new THREE.MeshStandardMaterial({ color: 0x8a8f96 });
  const barras = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 0.06), barra, N * 2);
  const postes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.1, 0.4), branco, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const sinais = [0, 1].map((tipo) => ({ tipo, lista: [] as typeof trechos }));
  trechos.forEach((t, i) => {
    q.setFromAxisAngle(up, t.rumo);
    for (const [k, yy] of [0.55, 0.95].entries()) { p.set(t.x, t.y + yy, t.z); s.set(t.len, 1, 1); barras.setMatrixAt(i * 2 + k, m.compose(p, q, s)); }
    p.set(t.x, t.y + 0.55, t.z); s.set(1, 1, 1); postes.setMatrixAt(i, m.compose(p, q, s));
    if (i % PLACA_A_CADA === 0) sinais[(i / PLACA_A_CADA) % 2]!.lista.push(t);
  });
  grupo.add(barras, postes);
  // placas: frente (+z local) pra dentro do mapa, verso cinza pra fora
  const geo = new THREE.PlaneGeometry(1.5, 1.17);
  for (const { tipo, lista } of sinais) {
    if (!lista.length) continue;
    const frente = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: placas[tipo] }), lista.length);
    const costas = new THREE.InstancedMesh(geo, verso, lista.length);
    lista.forEach((t, i) => {
      q.setFromAxisAngle(up, t.rumo); s.set(1, 1, 1);
      p.set(t.x, t.y + 1.75, t.z).add(new THREE.Vector3(Math.sin(t.rumo), 0, Math.cos(t.rumo)).multiplyScalar(0.04));
      frente.setMatrixAt(i, m.compose(p, q, s));
      q.setFromAxisAngle(up, t.rumo + Math.PI);
      p.set(t.x, t.y + 1.75, t.z).add(new THREE.Vector3(Math.sin(t.rumo), 0, Math.cos(t.rumo)).multiplyScalar(-0.04));
      costas.setMatrixAt(i, m.compose(p, q, s));
    });
    grupo.add(frente, costas);
  }
  // hastes das placas (uma por placa)
  const hasteGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), total = sinais.reduce((a, x) => a + x.lista.length, 0);
  const hastes = new THREE.InstancedMesh(hasteGeo, branco, total); let h = 0;
  for (const { lista } of sinais) for (const t of lista) { hastes.setMatrixAt(h++, m.compose(p.set(t.x, t.y + 1.2, t.z), q.identity(), s.set(1, 1, 1))); }
  grupo.add(hastes);
  grupo.traverse((o) => { (o as THREE.Mesh).frustumCulled = false; });
  scene.add(grupo);
  return grupo;
}
