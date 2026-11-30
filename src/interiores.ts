// Prédios para entrar além do Convento e da Central do Cidadão: Paço Imperial, Estação das Barcas, Escola Estadual e Posto de Saúde.
// Cada um é uma sala retangular longe da cidade (x ≥ 4000), com porta de saída ao sul (z+), como o saguão da Central.
import * as THREE from 'three';
import { box, ctex, mat, mesh, plane, scene, sign, solido } from './motor';
import { pessoa } from './personagens';

export interface Retangulo { x: number; z: number; w: number; d: number }
export interface Interior {
  sala: Retangulo;
  /** altura máxima da câmera lá dentro */
  teto: number;
  /** onde o Marvin aparece ao entrar, pra onde olha, e o ponto da porta de saída */
  dentro: THREE.Vector3; rumo: number; saida: THREE.Vector3;
}

/** posições X de cada prédio (longe do mapa, do claustro em 2000 e da Central em 3000) */
export const POS = { paco: 4000, estacao: 5000, escola: 6000, posto: 7000, defensoria: 8000, casa: 10000 } as const;   // 9000 é Niterói (niteroi.ts)

/** casca da sala: piso, teto, paredes visíveis por dentro, colisão e porta de saída ao sul */
export function casca(x: number, W: number, D: number, H: number, piso: THREE.Material, parede: number, saida: string, comTeto = true): Interior {
  plane(W, D, piso, x, 0, 0.01);
  if (comTeto) { const t = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xf4f1ea)); t.rotation.x = Math.PI / 2; t.position.set(x, H, 0); scene.add(t); }
  const pm = new THREE.MeshStandardMaterial({ color: parede, roughness: 0.75 });
  for (const [px, pz, ry, L] of [[x, -D / 2, 0, W], [x, D / 2, Math.PI, W], [x - W / 2, 0, Math.PI / 2, D], [x + W / 2, 0, -Math.PI / 2, D]] as const) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(L, H), pm); p.position.set(px, H / 2, pz); p.rotation.y = ry; p.receiveShadow = true; scene.add(p);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.22), mat(0x3b3f46)); r.position.set(px, 0.11, pz); r.rotation.y = ry; r.translateZ(0.02); scene.add(r);
  }
  solido(x, -D / 2 - 0.5, W + 2, 1); solido(x, D / 2 + 0.5, W + 2, 1); solido(x - W / 2 - 0.5, 0, 1, D + 2); solido(x + W / 2 + 0.5, 0, 1, D + 2);
  const porta = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), mat(0x5a3418)); porta.position.set(x, 1.6, D / 2 - 0.03); porta.rotation.y = Math.PI; scene.add(porta);
  sign(`SAÍDA · ${saida}`, 3.6, 0.55, '#13233a', '#ffffff', x, 3.7, D / 2 - 0.05, Math.PI);
  const luz = new THREE.PointLight(0xfff4dd, 0.8 * Math.PI, Math.max(W, D) * 1.6, 0); luz.position.set(x, H - 0.6, 0); scene.add(luz);
  return { sala: { x, z: 0, w: W, d: D }, teto: H - 0.6, dentro: new THREE.Vector3(x, 0, D / 2 - 2.4), rumo: Math.PI, saida: new THREE.Vector3(x, 0, D / 2 - 0.9) };
}

const xadrez = (a: string, b: string, rep: [number, number]) => new THREE.MeshStandardMaterial({ roughness: 0.4, map: ctex(64, 64, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); }, rep) });
export const tabuas = (cor: string, rep: [number, number]) => new THREE.MeshStandardMaterial({ roughness: 0.6, map: ctex(64, 64, (g, w, h) => { g.fillStyle = cor; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, rep) });
/** quadro pendurado com moldura dourada e uma pintura feita de manchas */
function quadro(x: number, y: number, z: number, ry: number, w: number, h: number, semente: number): void {
  box(w + 0.2, h + 0.2, 0.08, 0xc9a24a, x, y, z).rotation.y = ry;
  const tex = ctex(128, Math.round(128 * h / w), (g, W, H) => {
    let s = Math.abs(semente) + 1; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = `hsl(${r() * 360} 40% 75%)`; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { g.fillStyle = `hsla(${r() * 360} 60% ${30 + r() * 40}% / .8)`; g.beginPath(); g.ellipse(r() * W, r() * H, 6 + r() * 30, 6 + r() * 22, r() * 3, 0, 7); g.fill(); }
  });
  const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex })); t.position.set(x, y, z); t.rotation.y = ry; t.translateZ(0.05); scene.add(t);
}
/** figurante parado */
function figurante(camisa: number, x: number, z: number, ry: number, roupa: Parameters<typeof pessoa>[4] = {}): void {
  const p = pessoa(camisa, [0x8d5524, 0xf1c27d, 0x5c3a21][Math.floor(Math.abs(x + z)) % 3], 0x2b1b10, 0x2b3a55, roupa);
  p.grupo.position.set(x, 0, z); p.grupo.rotation.y = ry; scene.add(p.grupo);
}

/** Paço Imperial: salão de exposição com quadros, pedestais e cordão de visitação */
export function criarPaco(): Interior {
  const X = POS.paco, W = 28, D = 20;
  const s = casca(X, W, D, 7, xadrez('#e9e2d0', '#b8ab8c', [14, 10]), 0xf3ead6, 'PRAÇA XV');
  sign('PAÇO IMPERIAL · EXPOSIÇÃO', 9, 0.9, '#2b6c3f', '#ffffff', X, 5.6, -D / 2 + 0.05, 0);
  for (let i = -2; i <= 2; i++) quadro(X + i * 5, 3, -D / 2 + 0.05, 0, 3, 2, 7 + i * 13);
  for (const s2 of [-1, 1]) for (let i = -1; i <= 1; i++) quadro(X + s2 * (W / 2 - 0.05), 3, i * 5.5, -s2 * Math.PI / 2, 2.6, 1.8, 40 + i * 7 + s2 * 3);
  for (const [dx, dz] of [[-6, -1], [0, -2], [6, -1]] as const) {
    box(1, 1.1, 1, 0xf5f2ea, X + dx, 0.55, dz, true);
    mesh(new THREE.IcosahedronGeometry(0.35, 0), [0xc9a24a, 0x7a3b12, 0x2b6c3f][(dx + 6) / 6]!, X + dx, 1.45, dz);
  }
  for (let x = -10; x <= 10; x += 2.5) mesh(new THREE.CylinderGeometry(0.05, 0.08, 1, 8), 0xc9a24a, X + x, 0.5, -D / 2 + 2.2);
  box(21, 0.06, 0.06, 0x8b1e2d, X, 0.9, -D / 2 + 2.2);
  figurante(0xffffff, X + 9, 3, -0.6, { camera: true, mochila: 0x2a9d8f, bermuda: true });
  figurante(0x2b6c3f, X - 11, -3, Math.PI / 2, { gravata: 0xc9a227 });
  return s;
}

/** Estação das Barcas: catracas, bilheteria, bancos, painel de horários e o portão de embarque pra Niterói */
export function criarEstacao(): Interior & { embarque: THREE.Vector3 } {
  const X = POS.estacao, W = 30, D = 22;
  const s = casca(X, W, D, 7, xadrez('#d6d9dc', '#9aa2aa', [15, 11]), 0xe3e8ec, 'PRAÇA XV');
  sign('ESTAÇÃO PRAÇA XV · BARCAS', 10, 0.9, '#1c6aa3', '#ffffff', X, 5.6, -D / 2 + 0.05, 0);
  // bilheteria
  box(6, 1.2, 1.2, 0x1c6aa3, X - 9, 0.6, 4, true); box(6.2, 0.1, 1.4, 0xffffff, X - 9, 1.25, 4);
  sign('BILHETERIA', 3, 0.5, '#ffffff', '#1c6aa3', X - 9, 2.6, 3.35, 0);
  // linha de catracas
  for (let i = -3; i <= 3; i++) {
    box(0.3, 1.0, 1.0, 0x8a939b, X + i * 1.6 + 6, 0.5, -2, true);
    mesh(new THREE.BoxGeometry(0.04, 0.04, 0.6), 0xc0c6cc, X + i * 1.6 + 6.5, 0.95, -2);
  }
  // bancos de espera
  for (const z of [5, 7.5]) box(8, 0.45, 0.8, 0x6b7280, X + 6, 0.45, z, true);
  // painel de horários
  const painel = ctex(512, 256, (g, w, h) => {
    g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = 'bold 34px monospace';
    g.fillText('PARTIDAS', 20, 44); g.font = 'bold 28px monospace'; g.fillStyle = '#7fe3ff';
    ['NITERÓI   EMBARQUE', 'ARARIBOIA 15 MIN', 'PAQUETÁ   40 MIN'].forEach((l, i) => g.fillText(l, 20, 100 + i * 50));
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: painel })); p.position.set(X + 6, 3.6, -D / 2 + 0.06); scene.add(p);
  // portão de embarque (fundo)
  box(4, 3.4, 0.3, 0x1c6aa3, X + 6, 1.7, -D / 2 + 0.2);
  const vao = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.8), new THREE.MeshBasicMaterial({ color: 0x9fd8f2 })); vao.position.set(X + 6, 1.4, -D / 2 + 0.4); scene.add(vao);
  sign('⛴ EMBARQUE NITERÓI', 3.6, 0.5, '#ffd23f', '#13233a', X + 6, 5, -D / 2 + 0.4, 0);
  // fila de gente esperando a barca
  for (let i = 0; i < 5; i++) figurante([0xff6b6b, 0x48cae4, 0xffd166, 0xffffff, 0x3a86ff][i]!, X - 2 - i * 0.9, -4.2, Math.PI / 2, { mochila: i % 2 ? 0x264653 : undefined });
  return { ...s, embarque: new THREE.Vector3(X + 6, 0, -D / 2 + 1.6) };
}

/** Escola Estadual: sala de aula com carteiras, quadro-negro, mesa da professora e mural */
export function criarEscola(): Interior {
  const X = POS.escola, W = 20, D = 16;
  const s = casca(X, W, D, 4.5, tabuas('#c8a06a', [10, 8]), 0xfff3d6, 'RUA DA ASSEMBLEIA');
  const lousa = ctex(512, 200, (g, w, h) => {
    g.fillStyle = '#1f4d3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f5f0'; g.font = 'bold 30px cursive';
    g.fillText('Art. 205: A educação é', 22, 60); g.fillText('direito de todos e dever', 22, 105); g.fillText('do Estado e da família.', 22, 150);
  });
  box(8.4, 3.2, 0.12, 0x7a5230, X, 2.2, -D / 2 + 0.08);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshStandardMaterial({ map: lousa })); l.position.set(X, 2.2, -D / 2 + 0.16); scene.add(l);
  sign('ESCOLA ESTADUAL', 5, 0.6, '#1f4d3a', '#ffffff', X, 4.0, -D / 2 + 0.06, 0);
  box(2.4, 0.9, 1.1, 0x7a5230, X + 5, 0.45, -D / 2 + 2.6, true);
  for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) {
    const cx = X + c * 2.8, cz = -1 + r * 2.6;
    box(1.1, 0.08, 0.7, 0xd9b27c, cx, 0.78, cz, true); box(0.08, 0.75, 0.08, 0x555555, cx, 0.38, cz);
    box(0.5, 0.06, 0.5, 0x3a86ff, cx, 0.45, cz + 0.6);
  }
  // mural de desenhos
  for (let i = 0; i < 4; i++) quadro(X - W / 2 + 0.05, 2.2, -4.5 + i * 3, Math.PI / 2, 1.6, 1.1, 90 + i * 11);
  for (let i = 0; i < 4; i++) figurante([0xffffff, 0xffffff, 0x3a86ff, 0xffffff][i]!, X - 5.6 + i * 2.8, 2 + (i % 2) * 2.6, Math.PI, { mochila: 0xe76f51 });
  return s;
}

/** Posto de Saúde (UBS): recepção, cadeiras de espera, consultório com maca e cartaz de vacinação */
export function criarPosto(): Interior {
  const X = POS.posto, W = 22, D = 16;
  const s = casca(X, W, D, 4.5, xadrez('#eef4f6', '#cfe0e6', [11, 8]), 0xeaf6f2, 'RUA DO OUVIDOR');
  sign('UNIDADE BÁSICA DE SAÚDE · SUS', 8, 0.7, '#1f9d55', '#ffffff', X, 3.8, -D / 2 + 0.06, 0);
  box(5, 1.1, 1.1, 0x1f9d55, X - 5, 0.55, -3, true); box(5.2, 0.08, 1.3, 0xffffff, X - 5, 1.12, -3);
  sign('RECEPÇÃO', 2.4, 0.45, '#ffffff', '#1f9d55', X - 5, 2.4, -3.6, 0);
  for (let i = 0; i < 6; i++) { box(0.6, 0.45, 0.6, 0x3a86ff, X - 6 + i * 0.9, 0.45, 3, true); box(0.6, 0.5, 0.08, 0x3a86ff, X - 6 + i * 0.9, 0.95, 3.3); }
  // consultório (canto direito, divisória)
  box(0.15, 2.6, 6, 0xffffff, X + 4, 1.3, -5, true);
  box(2.2, 0.7, 0.9, 0xf1f1f1, X + 7.5, 0.35, -5, true); box(2.2, 0.15, 0.9, 0x9fd8f2, X + 7.5, 0.78, -5);
  const vacina = ctex(256, 320, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f9d55'; g.fillRect(0, 0, w, 70);
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.fillText('VACINE-SE', 30, 48);
    g.fillStyle = '#13233a'; g.font = '22px sans-serif'; ['Saúde é direito', 'de todos e dever', 'do Estado.', '', 'Art. 196 · CF'].forEach((t, i) => g.fillText(t, 24, 120 + i * 34));
  });
  const c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshStandardMaterial({ map: vacina })); c.position.set(X + W / 2 - 0.06, 2.1, 2); c.rotation.y = -Math.PI / 2; scene.add(c);
  figurante(0xffffff, X - 5, -4.4, 0, {});   // recepcionista
  figurante(0xffffff, X + 6.5, -6.5, 0, { oculos: true });   // médica
  figurante(0xf4d6dc, X - 3.3, 3.1, Math.PI, {}); figurante(0xbcd4e6, X - 1.5, 3.1, Math.PI, { chapeu: 0xe9d8a6 });
  return s;
}

/** Defensoria Pública: recepção, a defensora no balcão (onde se entregam os casos), mesas de atendimento e cartazes */
export function criarDefensoria(): Interior & { balcao: THREE.Vector3 } {
  const X = POS.defensoria, W = 24, D = 18;
  const s = casca(X, W, D, 5, xadrez('#e8eef3', '#c9d6e0', [12, 9]), 0xf2f6f9, 'AV. MARECHAL CÂMARA');
  sign('DEFENSORIA PÚBLICA DO ESTADO DO RIO DE JANEIRO', 11, 0.85, '#0a6b4f', '#ffffff', X, 4.2, -D / 2 + 0.06, 0);
  // balcão de atendimento com a defensora atrás
  box(7, 1.1, 1.2, 0x0a6b4f, X, 0.55, -4.5, true); box(7.2, 0.1, 1.4, 0xffffff, X, 1.15, -4.5);
  sign('ENTREGA DE CASOS', 3, 0.5, '#ffffff', '#0a6b4f', X, 2.5, -5.15, 0);
  figurante(0x0a6b4f, X, -6, 0, { gravata: 0xf2b705, oculos: true });
  // mesas de atendimento e cadeiras de espera
  for (const dx of [-8, 8]) { box(2.2, 0.8, 1.2, 0x8a6a45, X + dx, 0.4, 0, true); box(0.6, 0.45, 0.6, 0x3a86ff, X + dx, 0.45, 1.3, true); figurante(0xffffff, X + dx, -1, 0, {}); }
  for (let i = 0; i < 5; i++) box(0.6, 0.45, 0.6, 0x1f9d55, X - 3 + i * 1.5, 0.45, 4.5, true);
  // cartazes: direitos e onde procurar ajuda
  const cartaz = (x: number, linhas: string[], cor: string) => {
    const t = ctex(256, 320, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = cor; g.fillRect(0, 0, w, 64);
      g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(linhas[0]!, 18, 44);
      g.fillStyle = '#13233a'; g.font = '21px sans-serif'; linhas.slice(1).forEach((l, i) => g.fillText(l, 18, 110 + i * 34));
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshStandardMaterial({ map: t })); m.position.set(x, 2.2, -D / 2 + 0.07); scene.add(m);
  };
  cartaz(X - 9, ['SEUS DIREITOS', 'Assistência jurídica', 'gratuita para quem', 'precisa.', 'Art. 134 · CF'], '#0a6b4f');
  cartaz(X + 9, ['DISQUE 100', 'Direitos humanos:', 'denúncia anônima,', '24 horas por dia.', ''], '#d64545');
  return { ...s, balcao: new THREE.Vector3(X, 0, -3.3) };
}
