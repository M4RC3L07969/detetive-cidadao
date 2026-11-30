// Torre sineira da Igreja do Carmo da Antiga Sé (Rua Primeiro de Março, colada ao Convento do Carmo).
// O cenário do OSM só tem a caixa da igreja (20 m); a torre é o que mais marca a vista de quem está na porta do
// Convento (foto de referência: Wikimedia Commons, "Convento e igrejas do Carmo.jpg"). Montada no jogo como a ALERJ:
// base de cantaria escura, fuste de pedra clara com pilastras, andar do relógio, sineira em arco, coroamento
// barroco com urnas, cupulazinha e a estátua de Nossa Senhora no topo (~55 m).
import * as THREE from 'three';
import { ctex, scene } from './motor';
import type { Mapa } from './mapa';

const PEDRA = '#d8c7ad', PEDRA_ESC = '#a8957a';
const pedra = new THREE.MeshStandardMaterial({ color: 0xd8c7ad, roughness: 0.85 });
const bronze = new THREE.MeshStandardMaterial({ color: 0x5d6b55, roughness: 0.45, metalness: 0.55 });
const branco = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 });
const preto = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.6 });

/** face de um andar da torre: pilastras nos cantos, fiadas de pedra e uma abertura (janela alta, sineira ou nada) */
function texAndar(abertura: 'janela' | 'sineira' | 'cego', base = PEDRA): THREE.CanvasTexture {
  return ctex(256, 384, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 12) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, W, 1); }   // fiadas
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 26, H); g.fillRect(W - 26, 0, 26, H);   // pilastras
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(26, 0, 4, H); g.fillRect(W - 30, 0, 4, H);
    if (abertura === 'cego') return;
    const jx = W * 0.3, jw = W * 0.4, topo = H * (abertura === 'sineira' ? 0.2 : 0.18), pe = H * 0.86;
    g.fillStyle = abertura === 'sineira' ? '#15171a' : '#3b4650';
    g.beginPath(); g.moveTo(jx, pe); g.lineTo(jx, topo + jw / 2); g.arc(W / 2, topo + jw / 2, jw / 2, Math.PI, 0); g.lineTo(jx + jw, pe); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 7; g.stroke();
    if (abertura === 'janela') {   // vitral: caixilhos
      g.strokeStyle = 'rgba(200,210,220,.35)'; g.lineWidth = 2;
      for (let y = topo + jw / 2; y < pe; y += 18) { g.beginPath(); g.moveTo(jx, y); g.lineTo(jx + jw, y); g.stroke(); }
    } else {   // sino aparecendo no vão
      g.fillStyle = '#7a6a3c'; g.beginPath(); g.moveTo(W / 2 - 22, pe - 40); g.quadraticCurveTo(W / 2, pe - 110, W / 2 + 22, pe - 40); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(jx - 10, pe, jw + 20, 8);   // peitoril
  });
}

/** caixa de um andar com a textura nas 4 faces e tampa lisa */
function andar(l: number, h: number, tex: THREE.Texture, y: number): THREE.Mesh {
  const lado = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, l), [lado, lado, pedra, pedra, lado, lado]);
  m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true; return m;
}
/** cornija: laje um pouco mais larga separando os andares */
function cornija(l: number, y: number, alt = 0.6): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l + 0.9, alt, l + 0.9), pedra); m.position.y = y + alt / 2; m.castShadow = true; return m;
}
/** relógio: mostrador branco com moldura e ponteiros */
function relogio(r: number): THREE.Group {
  const g = new THREE.Group();
  const mold = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.25, 28), pedra); mold.rotation.x = Math.PI / 2; g.add(mold);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 28), branco); face.rotation.x = Math.PI / 2; g.add(face);
  const pont = (comp: number, ang: number) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, comp, 0.05), preto); p.position.set(Math.sin(ang) * comp / 2, Math.cos(ang) * comp / 2, 0.18); p.rotation.z = -ang; g.add(p); };
  pont(r * 0.55, 0.9); pont(r * 0.8, 3.6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.05), preto); t.position.set(Math.sin(a) * r * 0.85, Math.cos(a) * r * 0.85, 0.17); t.rotation.z = -a; g.add(t); }
  return g;
}
/** urna/pináculo dos cantos */
function urna(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), pedra); b.position.y = 0.3; g.add(b);
  const v = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), pedra); v.scale.y = 1.3; v.position.y = 1.05; g.add(v);
  const p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 8), pedra); p.position.y = 1.85; g.add(p);
  return g;
}

export function criarTorreSe(mapa: Mapa): void {
  const igreja = mapa.dados.predios.find((p) => p.id === 198746798)?.aneis[0];
  if (!igreja) return;
  // canto da fachada colado ao Convento: o vértice da igreja mais perto do contorno do Convento
  const convento = mapa.dados.predios.find((p) => p.id === 460622010)?.aneis[0];
  const ref = convento ? convento.reduce((a, [x, z]) => [a[0] + x / convento.length, a[1] + z / convento.length], [0, 0]) : [-60, 80];
  let k = 0, dm = Infinity;
  igreja.forEach(([x, z], i) => { const d = Math.hypot(x - ref[0]!, z - ref[1]!); if (d < dm) { dm = d; k = i; } });
  const [cx, cz] = igreja[k]!, ant = igreja[(k - 1 + igreja.length) % igreja.length]!, prox = igreja[(k + 1) % igreja.length]!;
  // eixos das duas paredes que se encontram no canto: a torre fica pra dentro dos dois
  const u = [ant[0] - cx, ant[1] - cz], v = [prox[0] - cx, prox[1] - cz], Lu = Math.hypot(u[0]!, u[1]!), Lv = Math.hypot(v[0]!, v[1]!);
  const L = 9;   // torre de 9 m de lado
  const meio = { x: cx + (u[0]! / Lu + v[0]! / Lv) * (L / 2 + 0.3), z: cz + (u[1]! / Lu + v[1]! / Lv) * (L / 2 + 0.3) };
  const t = new THREE.Group();
  t.position.set(meio.x, 0, meio.z);
  t.rotation.y = Math.atan2(u[0]!, u[1]!);   // alinhada com a fachada da Primeiro de Março

  let y = 0;
  // base de cantaria (mais escura, rusticada) até o telhado da igreja
  t.add(andar(L + 0.6, 8, texAndar('cego', PEDRA_ESC), y)); y += 8; t.add(cornija(L + 0.6, y, 0.5)); y += 0.5;
  t.add(andar(L, 11.5, texAndar('janela'), y)); y += 11.5; t.add(cornija(L, y)); y += 0.6;
  // andar do relógio (relógio nas 4 faces)
  t.add(andar(L - 0.6, 8, texAndar('janela'), y));
  for (let i = 0; i < 4; i++) {
    const r = relogio(1.15), a = (i * Math.PI) / 2, d = (L - 0.6) / 2 + 0.15;
    r.position.set(Math.sin(a) * d, y + 6.2, Math.cos(a) * d); r.rotation.y = a; t.add(r);
  }
  y += 8; t.add(cornija(L - 0.6, y, 0.8)); y += 0.8;
  // sineira
  t.add(andar(L - 1.4, 9, texAndar('sineira'), y)); y += 9; t.add(cornija(L - 1.4, y, 0.9)); y += 0.9;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const p = urna(); p.position.set(sx * (L - 1.4) / 2, y, sz * (L - 1.4) / 2); t.add(p); }
  // coroamento barroco: corpo menor com volutas (aproximadas por cilindros) e cupulazinha
  t.add(andar(L - 3.6, 5, texAndar('janela'), y));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, vol = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.35, 8, 14, Math.PI), pedra);
    vol.position.set(Math.sin(a) * ((L - 3.6) / 2 + 0.5), y + 0.9, Math.cos(a) * ((L - 3.6) / 2 + 0.5)); vol.rotation.y = a + Math.PI / 2; t.add(vol);
  }
  y += 5; t.add(cornija(L - 3.6, y, 0.6)); y += 0.6;
  const tambor = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 2.2, 16), pedra); tambor.position.y = y + 1.1; t.add(tambor); y += 2.2;
  const balaust = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 6, 24), bronze); balaust.rotation.x = Math.PI / 2; balaust.position.y = y + 0.5; t.add(balaust);
  const cup = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), pedra); cup.position.y = y; t.add(cup); y += 1.5;
  // estátua no topo
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.8, 10), bronze); pedestal.position.y = y + 0.4; t.add(pedestal); y += 0.8;
  const manto = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 12), bronze); manto.position.y = y + 1.05; t.add(manto);
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bronze); cabeca.position.y = y + 2.3; t.add(cabeca);

  t.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  scene.add(t);
  // helicóptero/avião batem na torre (o mapa só conhece a igreja de 20 m)
  mapa.torres.push({ x: meio.x, z: meio.z, r: L / 2 + 0.6, h: y + 2.5 });
}
