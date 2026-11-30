// ALERJ (Palácio Tiradentes) montada no jogo por cima da caixa do cenário: corpo de pedra clara com
// janelões e pilastras, pórtico de 6 colunas coríntias com frontão, escadaria, cúpula com lanterna,
// balaustrada no telhado e a estátua do Tiradentes na frente.
import * as THREE from 'three';
import { ctex, scene } from './motor';
import type { Mapa, P2 } from './mapa';

const PEDRA = 0xd9d3c4, PEDRA_ESC = 0xb9b2a2;
const pedra = new THREE.MeshStandardMaterial({ color: PEDRA, roughness: 0.85 });
const pedraEsc = new THREE.MeshStandardMaterial({ color: PEDRA_ESC, roughness: 0.9 });
const bronze = new THREE.MeshStandardMaterial({ color: 0x4f5a3e, roughness: 0.45, metalness: 0.6 });
const cupulaM = new THREE.MeshStandardMaterial({ color: 0x7f8c86, roughness: 0.5, metalness: 0.4 });

/** fachada: um vão de 6 m com pilastras, janelões em arco no térreo e janelas com frontãozinho em cima */
function texFachada(): THREE.CanvasTexture {
  const t = ctex(256, 512, (g, W, H) => {
    g.fillStyle = '#d9d3c4'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 10) { g.fillStyle = 'rgba(0,0,0,.035)'; g.fillRect(0, y, W, 1); }   // fiadas de pedra
    g.fillStyle = '#c4bdac'; g.fillRect(0, H * 0.62, W, H * 0.38);   // embasamento mais escuro
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, H * 0.6, W, 6); g.fillRect(0, 8, W, 10);   // cornijas
    g.fillStyle = '#e6e0d2'; g.fillRect(0, 0, 18, H); g.fillRect(W - 18, 0, 18, H);   // pilastras
    // janela de cima (alta, com frontão)
    const jx = W * 0.28, jw = W * 0.44;
    g.fillStyle = '#2a3440'; g.fillRect(jx, H * 0.16, jw, H * 0.3);
    g.strokeStyle = '#efe9db'; g.lineWidth = 6; g.strokeRect(jx, H * 0.16, jw, H * 0.3);
    g.fillStyle = '#efe9db'; g.beginPath(); g.moveTo(jx - 8, H * 0.15); g.lineTo(W / 2, H * 0.1); g.lineTo(jx + jw + 8, H * 0.15); g.fill();
    g.fillStyle = '#efe9db'; g.fillRect(jx - 6, H * 0.46, jw + 12, 8);   // peitoril
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, H * 0.16); g.lineTo(W / 2, H * 0.46); g.stroke();
    // janelão em arco no térreo
    g.fillStyle = '#2a3440'; g.beginPath(); g.moveTo(jx, H * 0.95); g.lineTo(jx, H * 0.74); g.arc(W / 2, H * 0.74, jw / 2, Math.PI, 0); g.lineTo(jx + jw, H * 0.95); g.fill();
    g.strokeStyle = '#e6e0d2'; g.lineWidth = 6; g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 16.3);
  return t;
}

/** coluna coríntia: base, fuste com caneluras (cilindro de muitas faces), capitel com folhagem estilizada */
function coluna(h: number, r: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, 0.5, r * 2.6), pedraEsc); base.position.y = 0.25; g.add(base);
  const toro = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.25, 0.3, 20), pedra); toro.position.y = 0.65; g.add(toro);
  const fuste = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h - 2, 24), pedra); fuste.position.y = 0.8 + (h - 2) / 2; g.add(fuste);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 0.95, 0.9, 16), pedra); cap.position.y = h - 0.75; g.add(cap);
  for (let k = 0; k < 8; k++) {   // folhas de acanto (lâminas inclinadas em volta do capitel)
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.35), pedraEsc), a = (k / 8) * Math.PI * 2;
    f.position.set(Math.sin(a) * r * 1.1, h - 0.9, Math.cos(a) * r * 1.1); f.rotation.y = a; f.rotation.x = 0.35; g.add(f);
  }
  const abaco = new THREE.Mesh(new THREE.BoxGeometry(r * 3, 0.3, r * 3), pedra); abaco.position.y = h - 0.15; g.add(abaco);
  return g;
}

function balaustrada(comp: number): THREE.Group {
  const g = new THREE.Group();
  const corrimao = new THREE.Mesh(new THREE.BoxGeometry(comp, 0.15, 0.4), pedra); corrimao.position.y = 1; g.add(corrimao);
  const base = new THREE.Mesh(new THREE.BoxGeometry(comp, 0.15, 0.45), pedra); base.position.y = 0.08; g.add(base);
  const geo = new THREE.CylinderGeometry(0.09, 0.12, 0.8, 8);
  const n = Math.floor(comp / 0.35), inst = new THREE.InstancedMesh(geo, pedra, n), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m.makeTranslation(-comp / 2 + (i + 0.5) * (comp / n), 0.55, 0); inst.setMatrixAt(i, m); }
  g.add(inst);
  return g;
}

/** estátua de pé num pedestal (Tiradentes, de bronze, braço erguido) */
function estatua(): THREE.Group {
  const g = new THREE.Group();
  const ped1 = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3), pedraEsc); ped1.position.y = 0.6; g.add(ped1);
  const ped2 = new THREE.Mesh(new THREE.BoxGeometry(2, 2.6, 2), pedra); ped2.position.y = 2.5; g.add(ped2);
  const placa = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.05), bronze); placa.position.set(0, 2.4, 1.02); g.add(placa);
  const topo = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.3, 2.3), pedraEsc); topo.position.y = 3.95; g.add(topo);
  const fig = new THREE.Group(); fig.position.y = 4.1; g.add(fig);
  const manto = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.9, 12), bronze); manto.position.y = 0.95; fig.add(manto);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), bronze); cab.position.y = 2.15; fig.add(cab);
  const barba = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 10), bronze); barba.position.set(0, 1.85, 0.12); barba.rotation.x = Math.PI; fig.add(barba);
  const braco = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.1, 8), bronze); braco.position.set(0.42, 2.1, 0.1); braco.rotation.z = -0.45; fig.add(braco);
  const outro = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.9, 8), bronze); outro.position.set(-0.4, 1.4, 0.05); outro.rotation.z = 0.2; fig.add(outro);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** monta a ALERJ. `frente` = ponto da fachada principal (mapa.pontos.tiradentes) e o rumo para fora (ry) */
export function criarAlerj(mapa: Mapa): void {
  const predio = mapa.dados.predios.find((p) => p.nome === 'Palácio Tiradentes'); if (!predio) return;
  const anel: P2[] = predio.aneis[0]!, H = 16.3;
  const cx = anel.reduce((s, p) => s + p[0], 0) / anel.length, cz = anel.reduce((s, p) => s + p[1], 0) / anel.length;
  // corpo: o contorno do prédio, 30 cm pra fora (cobre a caixa do cenário sem piscar)
  const forma = new THREE.Shape(anel.map(([x, z]) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) || 1;
    return new THREE.Vector2(x + (dx / d) * 0.3, -(z + (dz / d) * 0.3));
  }));
  const geo = new THREE.ExtrudeGeometry(forma, { depth: H, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  const corpo = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ color: 0x8e8a80, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: texFachada(), roughness: 0.85 })]);
  corpo.castShadow = corpo.receiveShadow = true; scene.add(corpo);

  // balaustrada em volta do telhado
  for (let i = 0; i < anel.length; i++) {
    const [ax, az] = anel[i]!, [bx, bz] = anel[(i + 1) % anel.length]!, L = Math.hypot(bx - ax, bz - az);
    if (L < 3) continue;
    const b = balaustrada(L); b.position.set((ax + bx) / 2, H, (az + bz) / 2); b.rotation.y = Math.atan2(bz - az, bx - ax) * -1; scene.add(b);
  }

  // fachada principal: a aresta mais comprida voltada pro ponto da frente
  const pf = mapa.pontos.tiradentes, ry = pf.ry ?? 0, nx = Math.sin(ry), nz = Math.cos(ry);   // normal pra fora
  const ux = nz, uz = -nx;   // ao longo da fachada
  // meio da fachada: projeta no eixo da fachada os cantos que ficam no plano dela (o ponto do mapa cai na quina)
  const f0x = pf.fx ?? pf.x, f0z = pf.fz ?? pf.z;
  const ao = anel.filter(([x, z]) => Math.abs((x - f0x) * nx + (z - f0z) * nz) < 3).map(([x, z]) => (x - f0x) * ux + (z - f0z) * uz);
  const meio = ao.length ? (Math.min(...ao) + Math.max(...ao)) / 2 : 0;
  const fx = f0x + ux * meio, fz = f0z + uz * meio;
  const raiz = new THREE.Group(); raiz.position.set(fx, 0, fz); raiz.rotation.y = ry; scene.add(raiz);   // local: +z = pra fora, x = ao longo
  // pórtico: 6 colunas, entablamento e frontão
  const HC = 13, R = 0.6, VAO = 2.8;
  const HP = 2.4;   // altura do pórtico (topo da escadaria)
  for (let i = 0; i < 6; i++) { const c = coluna(HC, R); c.position.set((i - 2.5) * VAO, HP, 3.2); raiz.add(c); }
  const larg = 5 * VAO + 3;
  const ent = new THREE.Mesh(new THREE.BoxGeometry(larg, 1.6, 4.4), pedra); ent.position.set(0, HP + HC + 0.8, 1.6); raiz.add(ent);
  const fris = new THREE.Mesh(new THREE.BoxGeometry(larg + 0.4, 0.35, 4.8), pedraEsc); fris.position.set(0, HP + HC + 1.75, 1.6); raiz.add(fris);
  const tri = new THREE.Shape([new THREE.Vector2(-larg / 2 - 0.2, 0), new THREE.Vector2(larg / 2 + 0.2, 0), new THREE.Vector2(0, 3.6)]);
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 4.6, bevelEnabled: false }), pedra); fr.position.set(0, HP + HC + 1.9, -0.7); raiz.add(fr);
  const tim = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-larg / 2 + 1.2, 0.3), new THREE.Vector2(larg / 2 - 1.2, 0.3), new THREE.Vector2(0, 2.9)]), { depth: 0.1, bevelEnabled: false }), pedraEsc);
  tim.position.set(0, HP + HC + 1.9, 3.95); raiz.add(tim);   // tímpano mais escuro (relevo)
  const letreiro = ctex(512, 64, (g, W, Hh) => { g.fillStyle = '#d9d3c4'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#4a4438'; g.font = 'bold 34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PALÁCIO TIRADENTES', W / 2, Hh / 2 + 2); });
  const placaL = new THREE.Mesh(new THREE.PlaneGeometry(larg - 2, 1.2), new THREE.MeshStandardMaterial({ map: letreiro, roughness: 0.9 })); placaL.position.set(0, HP + HC + 0.8, 3.81); raiz.add(placaL);
  // escadaria (sobe andando) e plataforma do pórtico
  // escadaria monumental: 12 degraus de 20 cm até o pórtico, com muretas laterais e luminárias
  const DEG = 12, PASSO = HP / 12, PROF = 0.45, INI = 4.9;
  for (let k = 0; k < DEG; k++) {
    const h = PASSO * (DEG - k), d = new THREE.Mesh(new THREE.BoxGeometry(larg + 2, h, PROF), k % 2 ? pedraEsc : pedra);
    d.position.set(0, h / 2, INI + k * PROF + PROF / 2); d.receiveShadow = d.castShadow = true; raiz.add(d);
  }
  const fimEsc = INI + DEG * PROF;
  for (const lado of [-1, 1]) {   // muretas inclinadas dos dois lados, com pedestal e luminária na ponta
    const comp = Math.hypot(DEG * PROF, HP), mur = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, comp), pedra);
    mur.position.set(lado * ((larg + 2) / 2 + 0.4), HP / 2 + 0.45, INI + (DEG * PROF) / 2); mur.rotation.x = Math.atan2(HP, DEG * PROF); raiz.add(mur);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), pedraEsc); ped.position.set(lado * ((larg + 2) / 2 + 0.4), 0.7, fimEsc - 0.2); raiz.add(ped);
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), bronze); haste.position.set(lado * ((larg + 2) / 2 + 0.4), 2.5, fimEsc - 0.2); raiz.add(haste);
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0x6b5a2a, roughness: 0.3 })); globo.position.set(lado * ((larg + 2) / 2 + 0.4), 3.7, fimEsc - 0.2); raiz.add(globo);
  }
  const plat = new THREE.Mesh(new THREE.BoxGeometry(larg + 2, HP, 4.9), pedra); plat.position.set(0, HP / 2, 2.35); plat.receiveShadow = true; raiz.add(plat);
  // porta principal (grande, de madeira escura) na parede
  const porta = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6, 0.2), new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.7 })); porta.position.set(0, HP + 3, 0.4); raiz.add(porta);

  // cúpula sobre o centro do prédio: tambor com janelas, cúpula, lanterna e estátua no topo
  const cup = new THREE.Group(); cup.position.set(cx, H, cz); scene.add(cup);
  const tambor = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.3, 4.5, 32), pedra); tambor.position.y = 2.25; cup.add(tambor);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, j = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x2a3440 }));
    j.position.set(Math.sin(a) * 6.05, 2.3, Math.cos(a) * 6.05); j.rotation.y = a; cup.add(j);
  }
  const domo = new THREE.Mesh(new THREE.SphereGeometry(6.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), cupulaM); domo.position.y = 4.5; domo.scale.y = 1.25; cup.add(domo);
  for (let k = 0; k < 16; k++) {   // nervuras da cúpula
    const a = (k / 16) * Math.PI * 2, nerv = new THREE.Mesh(new THREE.TorusGeometry(6.25, 0.08, 4, 16, Math.PI / 2), pedra);
    nerv.position.y = 4.5; nerv.scale.y = 1.25; nerv.rotation.set(0, a, Math.PI / 2); cup.add(nerv);
  }
  const lant = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 2.2, 12), pedra); lant.position.y = 4.5 + 7.75 + 1.1; cup.add(lant);
  const ltopo = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.2, 12), cupulaM); ltopo.position.y = 4.5 + 7.75 + 2.8; cup.add(ltopo);
  const anjo = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8), bronze); anjo.position.y = 4.5 + 7.75 + 4.2; cup.add(anjo);
  cup.traverse((o) => { o.castShadow = true; });
  raiz.traverse((o) => { o.castShadow = true; });

  // estátua do Tiradentes na frente da escadaria
  const est = estatua(); const sx = fx + nx * (fimEsc + 3.5), sz = fz + nz * (fimEsc + 3.5);
  est.position.set(sx, 0, sz); est.rotation.y = ry; scene.add(est);
  mapa.obstaculos.push({ x: sx, z: sz, r: 1.6 });
  for (let i = 0; i < 6; i++) { const o = (i - 2.5) * VAO; mapa.obstaculos.push({ x: fx + ux * o + nx * 3.2, z: fz + uz * o + nz * 3.2, r: R + 0.1 }); }

  // altura: escadaria e plataforma do pórtico (dá pra subir andando)
  mapa.extras.push((x, z) => {
    const dx = x - fx, dz = z - fz, ao = dx * ux + dz * uz, fora = dx * nx + dz * nz;
    if (Math.abs(ao) > (larg + 2) / 2 || fora < -0.2 || fora > fimEsc) return 0;
    if (fora < INI) return HP;
    return PASSO * (DEG - Math.floor((fora - INI) / PROF));
  });
}
