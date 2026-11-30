// Pista de skate da Praça XV (fotos de referência): piso de granito em placas cinza, rampas vermelhas
// grafitadas, caixotes de concreto, corrimão, pirâmide, o skate gigante de rodas amarelas, árvores com
// raízes aéreas penduradas e postes altos. Dá pra subir andando nas rampas; nos caixotes, só pulando.
import * as THREE from 'three';
import { camadaDoChao, ctex, scene } from './motor';
import type { Mapa } from './mapa';

/** número pseudoaleatório estável (mesma pista sempre) */
function rnd(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---------------------------------------------------------------- texturas
function texGranito(): THREE.CanvasTexture {
  const r = rnd(7);
  return ctex(512, 512, (g, W, H) => {
    g.fillStyle = '#5d6166'; g.fillRect(0, 0, W, H);
    // placas retangulares em fiadas desencontradas, tons de cinza misturados (claro, médio, escuro, uma ou outra rosada)
    const alt = 64;
    for (let y = 0; y < H; y += alt) {
      let x = -Math.floor(r() * 90);
      while (x < W) {
        const w = 70 + Math.floor(r() * 80);
        const t = r();
        const base = t < 0.15 ? [92, 96, 101] : t < 0.6 ? [124, 127, 131] : t < 0.97 ? [143, 145, 148] : [138, 128, 126];
        const v = (r() - 0.5) * 10;
        g.fillStyle = `rgb(${base[0]! + v},${base[1]! + v},${base[2]! + v})`;
        g.fillRect(x + 2, y + 2, w - 4, alt - 4);
        // granulado da pedra
        for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + r() * 0.06})`; g.fillRect(x + r() * w, y + r() * alt, 2, 2); }
        x += w;
      }
    }
  }, [5.5, 4]);
}

const PALAVRAS = ['SKATE', 'XV', 'RIO', 'MARVIN', 'CF88', 'PRAÇA', 'RJ', 'VIBE', 'CRUZ', 'MAR'];
const CORES_GRAF = ['#ffffff', '#111111', '#e63946', '#f4d35e', '#2a9d8f', '#3a86ff', '#ff8fab', '#8338ec'];

/** superfície com grafite: base (vermelha ou concreto) + tags e bolhas coloridas com contorno */
function texGrafite(base: string, seed: number, densidade = 5): THREE.CanvasTexture {
  const r = rnd(seed);
  return ctex(512, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.07})`; g.fillRect(r() * W, r() * H, 3, 3); }   // desgaste
    for (let k = 0; k < densidade; k++) {
      const txt = PALAVRAS[Math.floor(r() * PALAVRAS.length)]!, tam = 34 + r() * 46;
      g.save(); g.translate(r() * W, H * 0.25 + r() * H * 0.6); g.rotate((r() - 0.5) * 0.5);
      g.font = `900 ${tam}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center';
      g.lineJoin = 'round'; g.lineWidth = tam * 0.18; g.strokeStyle = '#111'; g.strokeText(txt, 0, 0);
      g.fillStyle = CORES_GRAF[Math.floor(r() * CORES_GRAF.length)]!; g.fillText(txt, 0, 0);
      g.restore();
    }
    // rabiscos (tags de caneta)
    g.strokeStyle = 'rgba(20,20,20,.8)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      g.beginPath(); let x = r() * W, y = r() * H; g.moveTo(x, y);
      for (let s = 0; s < 8; s++) { x += (r() - 0.3) * 30; y += (r() - 0.5) * 24; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

// ---------------------------------------------------------------- peças
const VERMELHO = '#8f2b25', CONCRETO = '#a9a59c';
const metal = new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.35, metalness: 0.8 });
const amarelo = new THREE.MeshStandardMaterial({ color: 0xe0b400, roughness: 0.35, metalness: 0.5 });
const pretoBorr = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });

function matGraf(base: string, seed: number, densidade?: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: texGrafite(base, seed, densidade), roughness: 0.8 });
}

/** rampa em cunha (kicker): sobe de 0 até h ao longo de +z */
function cunha(w: number, comp: number, h: number, seed: number): THREE.Mesh {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(comp, 0); s.lineTo(comp, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2); geo.translate(w / 2, 0, 0);   // perfil no plano zy, largura em x
  const m = new THREE.Mesh(geo, [matGraf(CONCRETO, seed + 1, 3), matGraf(VERMELHO, seed, 1)]);   // laterais grafitadas, topo vermelho
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** caixote/ledge de concreto grafitado com cantoneira de metal */
function caixote(w: number, d: number, h: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const lados = matGraf(CONCRETO, seed, 4), topo = new THREE.MeshStandardMaterial({ color: 0x8f8b84, roughness: 0.75 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [lados, lados, topo, topo, lados, lados]);
  b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  for (const s of [1, -1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.04), metal); c.position.set(0, h, s * d / 2); g.add(c); }
  return g;
}

/** pirâmide (funbox): topo plano e 4 rampas */
function piramide(a: number, b: number, h: number, rampa: number, seed: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, h, 4, 1);   // tronco de pirâmide de base quadrada
  geo.rotateY(Math.PI / 4);
  const pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const topo = pos.getY(i) > 0, sx = Math.sign(pos.getX(i)), sz = Math.sign(pos.getZ(i));
    pos.setXYZ(i, sx * (a / 2 + (topo ? 0 : rampa)), pos.getY(i) + h / 2, sz * (b / 2 + (topo ? 0 : rampa)));
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, matGraf(VERMELHO, seed, 2)); m.castShadow = m.receiveShadow = true;
  return m;
}

/** corrimão baixo (flat rail) */
function corrimao(comp: number): THREE.Group {
  const g = new THREE.Group();
  const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, comp, 10), metal); barra.rotation.x = Math.PI / 2; barra.position.y = 0.38; g.add(barra);
  for (const z of [-comp / 2 + 0.3, comp / 2 - 0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.05), metal); p.position.set(0, 0.19, z); g.add(p); }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** escultura: skate gigante (shape com bicos levantados), trucks e rodas amarelas, apoiado numa rampinha */
function skateGigante(): THREE.Group {
  const g = new THREE.Group(), L = 5.2, W = 1.4, T = 0.09;
  // perfil lateral do shape: reto no meio, bicos subindo
  const s = new THREE.Shape(), n = 24, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = (u - 0.5) * L, borda = Math.max(0, Math.abs(u - 0.5) - 0.32) / 0.18;
    pts.push([x, borda * borda * 0.55]);
  }
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  for (const p of [...pts].reverse()) s.lineTo(p[0], p[1] - T);
  const geo = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -W / 2);
  const madeira = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.6 });
  const lixa = new THREE.MeshStandardMaterial({ map: texGrafite('#7a2a24', 99, 3), roughness: 0.9 });
  // laterais de madeira, topo grafitado
  const deck = new THREE.Mesh(geo, [madeira, lixa]); deck.rotation.y = Math.PI / 2; deck.position.y = 0.95; g.add(deck);
  for (const z of [-1.6, 1.6]) {
    const eixo = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.22), metal); eixo.position.set(0, 0.62, z); g.add(eixo);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.4), metal); base.position.set(0, 0.8, z); g.add(base);
    for (const x of [-0.82, 0.82]) {
      const roda = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 20), amarelo); roda.rotation.z = Math.PI / 2; roda.position.set(x, 0.36, z); g.add(roda);
      const pneu = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 8, 20), pretoBorr); pneu.rotation.y = Math.PI / 2; pneu.position.copy(roda.position); g.add(pneu);
    }
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** árvore grande da praça: tronco que se divide, copa larga e raízes aéreas penduradas; canteiro de terra */
function arvore(seed: number): THREE.Group {
  const r = rnd(seed), g = new THREE.Group();
  const casca = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.95 });
  const folha = new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.9, flatShading: true });
  const folha2 = new THREE.MeshStandardMaterial({ color: 0x3f7232, roughness: 0.9, flatShading: true });
  const canteiro = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 3.2), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 1 }));
  canteiro.position.y = 0.04; canteiro.receiveShadow = true; g.add(canteiro);
  const altTronco = 6 + r() * 2;
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.55, altTronco, 10), casca); tronco.position.y = altTronco / 2; g.add(tronco);
  const raizBase = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.7, 10), casca); raizBase.position.y = 0.35; g.add(raizBase);
  const pontas: THREE.Vector3[] = [];
  for (let k = 0; k < 3; k++) {   // galhos que abrem em V
    const a = k * 2.1 + r(), inc = 0.3 + r() * 0.2, comp = 4.5 + r() * 2.5;
    const galho = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, comp, 8), casca);
    const dir = new THREE.Vector3(Math.sin(a) * Math.sin(inc), Math.cos(inc), Math.cos(a) * Math.sin(inc));
    galho.position.set(0, altTronco, 0).addScaledVector(dir, comp / 2);
    galho.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(galho);
    pontas.push(new THREE.Vector3(0, altTronco, 0).addScaledVector(dir, comp));
  }
  for (const p of pontas) for (let k = 0; k < 3; k++) {   // copa: blocos de folhagem
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + r() * 1.1, 1), r() < 0.5 ? folha : folha2);
    c.position.set(p.x + (r() - 0.5) * 3.5, p.y + 0.6 + r() * 1.4, p.z + (r() - 0.5) * 3.5); c.scale.y = 0.6; g.add(c);
  }
  // raízes aéreas: fios finos pendurados da copa
  const fios: number[] = [];
  for (let k = 0; k < 160; k++) {
    const p = pontas[k % pontas.length]!, x = p.x + (r() - 0.5) * 5, z = p.z + (r() - 0.5) * 5, y0 = p.y - 0.5, y1 = Math.max(2.2, y0 - 1.5 - r() * 3.5);
    fios.push(x, y0, z, x + (r() - 0.5) * 0.2, y1, z + (r() - 0.5) * 0.2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(fios, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x6b6e3e })));
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== canteiro) o.castShadow = true; });
  return g;
}

function posteAlto(): THREE.Group {
  const g = new THREE.Group(), cinza = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.4, metalness: 0.6 });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 9, 10), cinza); p.position.y = 4.5; p.castShadow = true; g.add(p);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.4, 10), cinza); base.position.y = 0.2; g.add(base);
  return g;
}

/** piso de granito em toda a Praça XV (área calculada até o meio-fio), com UV no mundo pra textura contínua */
function criarGranitoDaPraca(mapa: Mapa): void {
  const g = mapa.dados.pracaGranito; if (!g) return;
  // junta linhas seguidas com as mesmas faixas em retângulos
  const rets: [number, number, number, number][] = [];   // i0, i1, k0, k1
  const abertos = new Map<string, [number, number, number, number]>();
  let kAnt = -2;
  for (const [k, faixas] of g.linhas) {
    const agora = new Set(faixas.map(([a, b]) => `${a},${b}`));
    for (const [ch, r] of abertos) if (k !== kAnt + 1 || !agora.has(ch)) { rets.push(r); abertos.delete(ch); }
    for (const [a, b] of faixas) { const ch = `${a},${b}`; const r = abertos.get(ch); if (r) r[3] = k + 1; else abertos.set(ch, [a, b, k, k + 1]); }
    kAnt = k;
  }
  rets.push(...abertos.values());
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], ESC = 7;   // 1 repetição da textura a cada 7 m
  for (const [i0, i1, k0, k1] of rets) {
    const xa = g.x0 + i0 * g.cel, xb = g.x0 + i1 * g.cel, za = g.z0 + k0 * g.cel, zb = g.z0 + k1 * g.cel, n = pos.length / 3;
    for (const [x, z] of [[xa, za], [xb, za], [xb, zb], [xa, zb]] as const) { pos.push(x, 0.045, z); uv.push(x / ESC, -z / ESC); }
    idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const tex = texGranito(); tex.repeat.set(1, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
  camadaDoChao(m.material as THREE.Material, 2.5);   // acima de calçada e grama, abaixo do asfalto
  m.receiveShadow = true; m.name = 'granito_praca'; scene.add(m);
  // quem pisa no granito fica em cima dele (senão pés e rodas afundam 4,5 cm)
  const linhas = new Map(g.linhas);
  mapa.extras.push((x, z) => {
    const faixas = linhas.get(Math.floor((z - g.z0) / g.cel)); if (!faixas) return 0;
    const i = Math.floor((x - g.x0) / g.cel);
    return faixas.some(([a, b]) => i >= a && i < b) ? 0.045 : 0;
  });
}

// ---------------------------------------------------------------- montagem
interface Peca { u: number; v: number; rot: number; altura: (lu: number, lv: number) => number }

/**
 * Monta a pista com centro (cx, cz) e eixo rotacionado `ang`. Registra a altura das rampas e caixotes
 * no mapa (dá pra subir) e devolve o centro, pra marcar no minimapa/placa se quiser.
 */
export function criarPistaSkate(mapa: Mapa, cx: number, cz: number, ang: number): void {
  const raiz = new THREE.Group(); raiz.position.set(cx, 0, cz); raiz.rotation.y = ang; scene.add(raiz);
  const cos = Math.cos(ang), sin = Math.sin(ang);

  criarGranitoDaPraca(mapa);

  const pecas: Peca[] = [];
  const por = (o: THREE.Object3D, u: number, v: number, rot: number, altura?: Peca['altura']) => {
    o.position.set(u, 0, v); o.rotation.y = rot; raiz.add(o);
    if (altura) pecas.push({ u, v, rot, altura });
  };

  // rampas em cunha (sobem ao longo do +z local de cada uma)
  const kick = (u: number, v: number, rot: number, w: number, c: number, h: number, seed: number) =>
    por(cunha(w, c, h, seed), u, v, rot, (lu, lv) => (Math.abs(lu) <= w / 2 && lv >= 0 && lv <= c ? (h * lv) / c : 0));
  kick(-8, -6, 0, 3.2, 3.4, 1.0, 11);
  kick(-8, 2.5, Math.PI, 3.2, 3.4, 1.0, 12);
  kick(9, -8, -Math.PI / 2, 2.6, 2.6, 0.7, 13);
  kick(13, 6, Math.PI * 0.75, 2.4, 2.4, 0.6, 14);

  // caixotes (ledges)
  const box = (u: number, v: number, rot: number, w: number, d: number, h: number, seed: number) =>
    por(caixote(w, d, h, seed), u, v, rot, (lu, lv) => (Math.abs(lu) <= w / 2 && Math.abs(lv) <= d / 2 ? h : 0));
  box(0, -2, 0.1, 5.5, 1.1, 0.5, 21);
  box(4, 8, -0.2, 4, 1, 0.45, 22);
  box(-15, -9, Math.PI / 2, 3.5, 1, 0.5, 23);

  // pirâmide (funbox)
  const A = 3, B = 2.4, H = 0.6, R = 1.6;
  por(piramide(A, B, H, R, 31), 8, 0, 0.3, (lu, lv) => {
    const du = Math.max(0, Math.abs(lu) - A / 2), dv = Math.max(0, Math.abs(lv) - B / 2), d = Math.max(du, dv);
    return d >= R ? 0 : H * (1 - d / R);
  });

  // corrimãos
  por(corrimao(4.5), -3, 7, 0.15, (lu, lv) => (Math.abs(lu) < 0.08 && Math.abs(lv) < 2.25 ? 0.4 : 0));
  por(corrimao(3.5), 15, -3, Math.PI / 2);

  // skate gigante sobre uma rampinha baixa
  por(cunha(3, 2, 0.35, 41), -17, 5, Math.PI / 2);
  por(skateGigante(), -14.5, 5, Math.PI / 2);

  // árvores com raízes penduradas e postes altos em volta
  const mundo = (u: number, v: number) => ({ x: cx + u * cos + v * sin, z: cz - u * sin + v * cos });
  const obst = (u: number, v: number, r: number) => mapa.obstaculos.push({ ...mundo(u, v), r });
  [[-20, -12], [-4, -13], [12, -13], [20, 10], [2, 13], [-19, 12]].forEach(([u, v], i) => { por(arvore(100 + i), u!, v!, i); obst(u!, v!, 0.75); });
  [[-10, -14], [6, -14], [-12, 13], [16, 13], [21, -2]].forEach(([u, v]) => { por(posteAlto(), u!, v!, 0); obst(u!, v!, 0.2); });
  for (const dv of [-1.8, 0, 1.8]) obst(-14.5 + dv, 5, 0.85);   // skate gigante (deitado ao longo de u)

  // altura do chão (rampas e caixotes): mundo → local da pista → local da peça
  mapa.extras.push((x, z) => {
    const dx = x - cx, dz = z - cz;
    const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
    if (Math.abs(u) > 24 || Math.abs(v) > 18) return 0;
    let h = 0;
    for (const p of pecas) {
      const du = u - p.u, dv = v - p.v, c = Math.cos(p.rot), s = Math.sin(p.rot);
      h = Math.max(h, p.altura(du * c - dv * s, du * s + dv * c));
    }
    return h;
  });
}
