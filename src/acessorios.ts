// Acessórios do Marvin (chapéus e reações de LED da loja): geometria feita no código, presa no osso da cabeça.
// Usado pelo Marvin do jogo e pela prévia 3D do celular. Valor do item = "tipo:#cor".
import * as THREE from 'three';
import { medirCabeca } from './roupaPele';

/** raio do capacete do Marvin (modelo de 1,75 m) */
const R = 0.42;
/** altura dos olhos no visor, relativa ao centro da cabeça */
const OLHOS_Y = -0.12;

const material = (cor: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, ...extra });
const ler = (v: string) => { const [tipo = '', cor = '#ffffff'] = v.split(':'); return { tipo, cor }; };

function chapeu(v: string): THREE.Object3D {
  const { tipo, cor } = ler(v), g = new THREE.Group(), m = material(cor);
  const add = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, mm: THREE.Material = m) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); g.add(o); return o; };
  const topo = R * 0.98;
  switch (tipo) {
    case 'bone': {
      add(new THREE.SphereGeometry(R * 1.05, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.3));
      const aba = add(new THREE.CylinderGeometry(R * 0.72, R * 0.72, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), 0, R * 0.52, R * 0.82); aba.rotation.x = 0.2; aba.scale.z = 1.25;
      add(new THREE.SphereGeometry(0.03, 8, 6), 0, R * 1.05);
      break;
    }
    case 'cartola': {
      add(new THREE.CylinderGeometry(R * 0.95, R * 0.95, 0.03, 28), 0, topo - 0.02);
      add(new THREE.CylinderGeometry(R * 0.55, R * 0.6, 0.5, 28), 0, topo + 0.24);
      add(new THREE.CylinderGeometry(R * 0.61, R * 0.61, 0.08, 28), 0, topo + 0.04, 0, material('#c0392b'));
      break;
    }
    case 'palha': {   // chapéu de praia carioca
      add(new THREE.CylinderGeometry(R * 1.55, R * 1.6, 0.025, 32), 0, topo - 0.05).rotation.x = -0.08;
      add(new THREE.SphereGeometry(R * 0.72, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, topo - 0.05);
      add(new THREE.CylinderGeometry(R * 0.73, R * 0.73, 0.06, 24), 0, topo - 0.02, 0, material('#ff6b35'));
      break;
    }
    case 'coroa': {
      const ouro = material(cor, { metalness: 0.6, roughness: 0.25, emissive: cor, emissiveIntensity: 0.15 });
      add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.1, 24, 1, true), 0, topo + 0.02, 0, ouro);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * R * 0.62, z = Math.cos(a) * R * 0.62;
        add(new THREE.ConeGeometry(0.05, 0.13, 6), x, topo + 0.13, z, ouro);
        add(new THREE.SphereGeometry(0.025, 8, 6), x, topo + 0.21, z, material(i % 2 ? '#e0313d' : '#1d8fe0', { metalness: 0.2, roughness: 0.1 }));
      }
      break;
    }
    case 'antena': {   // antena de robô com bolinha que brilha
      add(new THREE.CylinderGeometry(0.015, 0.02, 0.32, 8), 0, topo + 0.14, 0, material('#9aa4b1', { metalness: 0.7, roughness: 0.3 }));
      add(new THREE.SphereGeometry(0.06, 14, 10), 0, topo + 0.32, 0, material(cor, { emissive: cor, emissiveIntensity: 1.4 }));
      add(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 14), 0, topo - 0.02, 0, material('#9aa4b1', { metalness: 0.7, roughness: 0.3 }));
      break;
    }
    case 'boina': {   // boina: disco macio, caído pro lado, com o cabinho no meio
      const b = add(new THREE.SphereGeometry(R * 0.95, 28, 14), 0, topo + 0.02, -0.02); b.scale.set(1.08, 0.32, 1.02); b.rotation.z = 0.22;
      add(new THREE.TorusGeometry(R * 0.78, 0.035, 8, 32), 0, topo - 0.04, 0, material(cor, { roughness: 0.9 })).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.02, 0.03, 0.07, 8), 0.06, topo + 0.14, 0);
      break;
    }
    case 'detetive': {   // chapéu de detetive (estilo Sherlock), com abas na frente e atrás
      add(new THREE.SphereGeometry(R * 1.05, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.32));
      for (const s of [1, -1]) add(new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.025, 20, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), 0, R * 0.58, s * R * 0.72).rotation.x = s * 0.18;
      add(new THREE.TorusGeometry(R * 0.4, 0.012, 6, 20), 0, R * 0.95, 0, material('#3b2a1a')).rotation.x = Math.PI / 2;
      break;
    }
    case 'pombo': {   // pombo da Praça XV sentado na cabeça
      const corpo = add(new THREE.SphereGeometry(0.16, 16, 12), 0, topo + 0.1, -0.02); corpo.scale.set(1, 0.85, 1.35);
      add(new THREE.SphereGeometry(0.09, 14, 10), 0, topo + 0.22, 0.17, material('#6f7a88'));
      add(new THREE.ConeGeometry(0.025, 0.07, 6), 0, topo + 0.21, 0.27, material('#e9b44c')).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.018, 6, 6), s * 0.05, topo + 0.25, 0.23, material('#ff7b00'));
      add(new THREE.SphereGeometry(0.05, 10, 6), 0, topo + 0.17, 0.12, material('#4b8f7a', { metalness: 0.4 })).scale.set(1.4, 1, 1);
      const rabo = add(new THREE.BoxGeometry(0.16, 0.03, 0.18), 0, topo + 0.12, -0.24, material('#5b6470')); rabo.rotation.x = 0.3;
      break;
    }
    case 'peruca': {   // peruca de juiz: cachos brancos dos lados
      add(new THREE.SphereGeometry(R * 1.02, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), 0, 0, 0);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.07, 0.035, 6, 12), s * R * 0.92, R * 0.3 - i * 0.13, -0.05).rotation.y = Math.PI / 2;
      break;
    }
    case 'capelo': {   // capelo de formatura com pendão dourado
      add(new THREE.CylinderGeometry(R * 0.7, R * 0.75, 0.14, 20), 0, topo - 0.02);
      add(new THREE.BoxGeometry(R * 2.1, 0.03, R * 2.1), 0, topo + 0.06).rotation.y = Math.PI / 4;
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 6), R * 0.7, topo - 0.06, 0, material('#f2b705'));
      add(new THREE.SphereGeometry(0.03, 8, 6), R * 0.7, topo - 0.2, 0, material('#f2b705'));
      break;
    }
    case 'cone': {   // cone de obra laranja com listras
      add(new THREE.ConeGeometry(R * 0.65, 0.7, 20), 0, topo + 0.3);
      for (const y of [0.18, 0.36]) add(new THREE.CylinderGeometry(R * 0.65 * (1 - y / 0.7) - 0.005, R * 0.65 * (1 - (y - 0.08) / 0.7), 0.08, 20), 0, topo - 0.05 + y, 0, material('#ffffff'));
      add(new THREE.BoxGeometry(R * 1.5, 0.04, R * 1.5), 0, topo - 0.04, 0);
      break;
    }
    case 'abacaxi': {
      const f = add(new THREE.SphereGeometry(0.2, 14, 12), 0, topo + 0.15); f.scale.set(1, 1.3, 1);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, fo = add(new THREE.ConeGeometry(0.035, 0.28, 4), Math.sin(a) * 0.05, topo + 0.48, Math.cos(a) * 0.05, material('#3f8f3a')); fo.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); }
      break;
    }
    case 'chef': {
      add(new THREE.CylinderGeometry(R * 0.7, R * 0.7, 0.18, 20), 0, topo + 0.04);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(new THREE.SphereGeometry(0.15, 12, 10), Math.sin(a) * 0.12, topo + 0.24, Math.cos(a) * 0.12); }
      break;
    }
    case 'balde': {
      add(new THREE.CylinderGeometry(R * 0.85, R * 0.7, 0.42, 20, 1, true), 0, topo + 0.1, 0, material(cor, { side: THREE.DoubleSide }));
      add(new THREE.TorusGeometry(R * 0.85, 0.012, 6, 24, Math.PI), 0, topo + 0.31, 0, material('#9aa4b1', { metalness: 0.7 })).rotation.y = Math.PI / 2;
      break;
    }
    case 'sorvete': {
      const c = add(new THREE.ConeGeometry(0.14, 0.32, 14), 0, topo + 0.12, 0, material('#d9a35f')); c.rotation.x = Math.PI;
      add(new THREE.SphereGeometry(0.17, 14, 12), 0, topo + 0.34);
      add(new THREE.SphereGeometry(0.035, 8, 6), 0.02, topo + 0.52, 0, material('#d62828'));
      break;
    }
    case 'dino': {   // capuz de dinossauro: cabeça com focinho, olhos, dentinhos e cristas
      const cap = add(new THREE.SphereGeometry(R * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)); cap.position.y = 0.02;
      const foc = add(new THREE.SphereGeometry(R * 0.6, 16, 10), 0, topo - 0.02, R * 0.85); foc.scale.set(1.1, 0.55, 1.2);
      for (const s of [-1, 1]) {
        add(new THREE.SphereGeometry(0.06, 10, 8), s * R * 0.42, topo + 0.06, R * 0.62, material('#ffffff'));
        add(new THREE.SphereGeometry(0.03, 8, 6), s * R * 0.42, topo + 0.07, R * 0.68, material('#111111'));
      }
      for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.025, 0.06, 4), (i - 2) * 0.06, topo - 0.12, R * 1.38, material('#ffffff')).rotation.x = Math.PI;
      for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.06, 0.16, 4), 0, topo + 0.06 - i * 0.07, -R * 0.35 - i * 0.12, material('#ffd23f')).rotation.x = -0.6 - i * 0.25;
      break;
    }
    case 'aureola': {   // auréola dourada flutuando (fantasia de Cristo Redentor)
      add(new THREE.TorusGeometry(R * 0.75, 0.025, 8, 32), 0, topo + 0.28, 0, material(cor, { emissive: cor, emissiveIntensity: 0.6, metalness: 0.5 })).rotation.x = Math.PI / 2;
      break;
    }
    case 'flores': {   // tiara de flores
      add(new THREE.TorusGeometry(R * 0.92, 0.02, 6, 32), 0, topo - 0.12, 0, material('#3f8f3a')).rotation.x = Math.PI / 2 - 0.25;
      const cores = ['#ff5c8a', '#ffd23f', '#ffffff', '#b07cff'];
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.55 + (i / 8) * Math.PI * 1.1, x = Math.sin(a) * R * 0.92, z = Math.cos(a) * R * 0.92;
        add(new THREE.SphereGeometry(0.055, 10, 8), x, topo - 0.1 + Math.cos(a) * 0.1, z, material(cores[i % 4]!)).scale.set(1, 0.6, 1);
      }
      break;
    }
  }
  return g;
}

// ---------------------------------------------------------------- reações: rosto de LED no visor
const LW = 40, LH = 18, PONTO = 10;
type Desenho = (g: CanvasRenderingContext2D, piscando: boolean, t: number) => void;
/** desenhos em "pixels" de LED (grade 40×18): olho esquerdo em x≈11, direito em x≈29 */
const olhoAberto = (g: CanvasRenderingContext2D, x: number) => { g.beginPath(); g.ellipse(x, 7, 3.2, 4, 0, 0, 7); g.fill(); };
const linha = (g: CanvasRenderingContext2D, x: number, y = 7) => g.fillRect(x - 4, y, 8, 1.6);
const arco = (g: CanvasRenderingContext2D, x: number, y: number, r: number, cima: boolean) => { g.beginPath(); g.arc(x, y, r, cima ? Math.PI : 0, cima ? 0 : Math.PI); g.stroke(); };
const coracao = (g: CanvasRenderingContext2D, x: number, y: number, k: number) => { g.beginPath(); g.moveTo(x, y + 4 * k); g.bezierCurveTo(x - 6 * k, y, x - 3 * k, y - 4 * k, x, y - 1.5 * k); g.bezierCurveTo(x + 3 * k, y - 4 * k, x + 6 * k, y, x, y + 4 * k); g.fill(); };
const estrela = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
const boca = (g: CanvasRenderingContext2D) => arco(g, 20, 13, 3, false);
const ROSTOS: Record<string, Desenho> = {
  normal: (g, p) => { for (const x of [11, 29]) p ? linha(g, x) : olhoAberto(g, x); boca(g); },
  feliz: (g) => { arco(g, 11, 9, 3.5, true); arco(g, 29, 9, 3.5, true); g.lineWidth = 1.6; arco(g, 20, 12, 4, false); },
  piscada: (g, p) => { p ? linha(g, 11) : olhoAberto(g, 11); arco(g, 29, 9, 3.5, true); boca(g); },
  coracao: (g, _p, t) => { const k = 1 + Math.sin(t * 6) * 0.12; coracao(g, 11, 7, k); coracao(g, 29, 7, k); boca(g); },
  estrelas: (g, _p, t) => { const r = 4.6 + Math.sin(t * 5) * 0.6; estrela(g, 11, 7, r); estrela(g, 29, 7, r); boca(g); },
  surpreso: (g, p) => { for (const x of [11, 29]) { if (p) linha(g, x); else { g.beginPath(); g.arc(x, 7, 4, 0, 7); g.stroke(); } } g.beginPath(); g.arc(20, 14, 2, 0, 7); g.stroke(); },
  bravo: (g, p) => { for (const [x, s] of [[11, 1], [29, -1]] as const) { g.save(); g.translate(x, 5); g.rotate(0.45 * s); g.fillRect(-5, -1, 10, 1.8); g.restore(); p ? linha(g, x, 9) : g.fillRect(x - 2.5, 8, 5, 3.5); } g.fillRect(16, 14, 8, 1.6); },
  sono: (g, _p, t) => { linha(g, 11, 8); linha(g, 29, 8); g.font = 'bold 6px monospace'; const f = (t * 0.8) % 1; g.globalAlpha = 1 - f; g.fillText('z', 33, 6 - f * 4); g.globalAlpha = 1; g.fillRect(18, 13, 4, 1.6); },
  choro: (g, _p, t) => { for (const x of [11, 29]) { g.fillRect(x - 4, 5, 8, 1.6); g.fillRect(x - 0.8, 6, 1.6, 4); const y = 10 + ((t * 8 + x) % 8); g.fillRect(x - 3, y, 1.5, 2); } arco(g, 20, 16, 3, true); },
  risada: (g) => { for (const x of [11, 29]) { g.save(); g.translate(x, 7); g.rotate(0.7); g.fillRect(-4, -0.8, 8, 1.6); g.rotate(-1.4); g.fillRect(-4, -0.8, 8, 1.6); g.restore(); } g.beginPath(); g.arc(20, 11, 4, 0, Math.PI); g.fill(); },
  duvida: (g, p) => { p ? linha(g, 11) : olhoAberto(g, 11); linha(g, 29, 7); g.fillRect(25, 2, 8, 1.6); g.font = 'bold 8px monospace'; g.fillText('?', 34, 8); g.fillRect(17, 14, 7, 1.6); },
};

/** visores vivos (redesenhados juntos, ~12 vezes por segundo) */
const visores = new Set<{ tipo: string; cor: string; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mini: CanvasRenderingContext2D; malha: THREE.Object3D }>();
setInterval(() => {
  const t = performance.now() / 1000, piscando = t % 3.4 < 0.14;
  for (const v of visores) {
    if (!v.malha.parent) { visores.delete(v); continue; }
    const m = v.mini; m.clearRect(0, 0, LW, LH);
    const cor = v.cor === 'arcoiris' ? `hsl(${(t * 90) % 360} 95% 65%)` : v.cor;
    m.fillStyle = m.strokeStyle = '#fff'; m.lineWidth = 1.6; m.lineCap = 'round';
    (ROSTOS[v.tipo] ?? ROSTOS.normal!)(m, piscando, t);
    // cada pixel aceso vira um pontinho de LED redondo, com brilho
    const px = m.getImageData(0, 0, LW, LH).data, g = v.ctx;
    g.fillStyle = '#04070d'; g.fillRect(0, 0, LW * PONTO, LH * PONTO);
    g.shadowColor = cor; g.shadowBlur = 8; g.fillStyle = cor;
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
      const a = px[(y * LW + x) * 4 + 3]!; if (a < 90) continue;
      g.globalAlpha = Math.min(1, a / 200); g.beginPath(); g.arc(x * PONTO + PONTO / 2, y * PONTO + PONTO / 2, PONTO * 0.38, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.shadowBlur = 0; v.tex.needsUpdate = true;
  }
}, 80);

/** tela curva de LED na frente do visor, cobrindo os olhos originais */
function rosto(v: string): THREE.Object3D {
  const { tipo, cor } = ler(v);
  const c = document.createElement('canvas'); c.width = LW * PONTO; c.height = LH * PONTO;
  const mini = document.createElement('canvas'); mini.width = LW; mini.height = LH;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const arcoTela = 1.7, altura = 0.42;
  const geo = new THREE.CylinderGeometry(R * 0.98, R * 0.98, altura, 24, 1, true, -arcoTela / 2, arcoTela);
  // borda arredondada: some nas pontas com alphaMap
  const mascara = document.createElement('canvas'); mascara.width = 64; mascara.height = 32;
  const mg = mascara.getContext('2d')!; mg.fillStyle = '#000'; mg.fillRect(0, 0, 64, 32); mg.fillStyle = '#fff'; mg.beginPath(); mg.roundRect(1, 1, 62, 30, 14); mg.fill();
  const malha = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, alphaMap: new THREE.CanvasTexture(mascara), transparent: true, toneMapped: false }));
  malha.position.set(0, OLHOS_Y - 0.02, 0.03);
  malha.renderOrder = 3;
  visores.add({ tipo, cor, ctx: c.getContext('2d')!, tex, mini: mini.getContext('2d', { willReadFrequently: true })!, malha });
  return malha;
}


// ---------------------------------------------------------------- roupas: peças no corpo (presas no osso do tronco)
/** medidas do corpo do Marvin (1,90 m): centro do peito, raio do tronco e altura do pescoço */
const PEITO_Y = 1.13, TRONCO_R = 0.21, PESCOCO_Y = 1.35;
/** o tronco do Marvin é mais largo que fundo: a peça inteira é achatada na profundidade */
const ACHATAR_Z = 0.72;

function roupa(v: string): THREE.Object3D {
  const { tipo, cor } = ler(v), g = new THREE.Group(), m = material(cor, { side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, mm: THREE.Material = m) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); g.add(o); return o; };
  switch (tipo) {
    case 'capa': {   // capa de herói: tecido curvo nas costas, preso nos ombros
      const c = add(new THREE.CylinderGeometry(TRONCO_R * 1.05, TRONCO_R * 1.9, 0.95, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), 0, PESCOCO_Y - 0.5, -0.02);
      c.rotation.x = -0.12;
      add(new THREE.TorusGeometry(TRONCO_R * 0.95, 0.03, 6, 24, Math.PI), 0, PESCOCO_Y - 0.02, 0, material('#f2b705', { metalness: 0.5 })).rotation.x = -Math.PI / 2;
      break;
    }
    case 'gravata': {   // gravata borboleta no pescoço
      for (const s of [-1, 1]) { const a = add(new THREE.ConeGeometry(0.075, 0.14, 4), s * 0.075, PESCOCO_Y - 0.06, TRONCO_R + 0.03); a.rotation.z = s * Math.PI / 2; a.scale.z = 0.4; }
      add(new THREE.SphereGeometry(0.035, 10, 8), 0, PESCOCO_Y - 0.06, TRONCO_R + 0.05);
      break;
    }
    case 'cachecol': {   // cachecol listrado com as pontas caindo na frente
      const lista = (y: number) => new THREE.MeshStandardMaterial({ map: ctexListra(cor), roughness: 0.95, side: THREE.DoubleSide, color: y ? 0xffffff : 0xffffff });
      add(new THREE.TorusGeometry(TRONCO_R * 0.82, 0.07, 10, 28), 0, PESCOCO_Y - 0.02, 0, lista(0)).rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(0.13, 0.42, 0.05), 0.1, PESCOCO_Y - 0.26, TRONCO_R + 0.02, lista(1)).rotation.z = 0.12;
      break;
    }
    case 'toga': {   // toga preta de juiz com gola branca
      add(new THREE.CylinderGeometry(TRONCO_R * 1.02, TRONCO_R * 1.35, 0.62, 24, 1, true), 0, PEITO_Y - 0.1, 0);
      add(new THREE.CylinderGeometry(TRONCO_R * 0.85, TRONCO_R * 1.02, 0.08, 24), 0, PESCOCO_Y - 0.04, 0, material('#ffffff'));
      add(new THREE.BoxGeometry(0.06, 0.5, 0.01), 0, PEITO_Y - 0.08, TRONCO_R * 1.12, material('#c9a24a'));
      break;
    }
    case 'colete': {   // colete salva-vidas laranja (pra andar de barca!)
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.22, 0.42, 0.12), s * 0.13, PEITO_Y, TRONCO_R - 0.01);
      add(new THREE.BoxGeometry(0.5, 0.44, 0.1), 0, PEITO_Y, -TRONCO_R + 0.02);
      for (const y of [-0.12, 0.08]) add(new THREE.BoxGeometry(0.62, 0.035, 0.66), 0, PEITO_Y + y, 0, material('#eeeeee'));
      break;
    }
    case 'mochila': {   // mochila escolar nas costas
      add(new THREE.BoxGeometry(0.42, 0.48, 0.2), 0, PEITO_Y, -TRONCO_R - 0.08);
      add(new THREE.BoxGeometry(0.3, 0.18, 0.06), 0, PEITO_Y - 0.12, -TRONCO_R - 0.2, material('#ffffff'));
      for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.22, 0.02, 6, 16, Math.PI), s * 0.14, PEITO_Y + 0.02, -0.02).rotation.y = Math.PI / 2;
      break;
    }
    case 'colar': {   // colar havaiano de flores
      const cores = ['#ff5c8a', '#ffd23f', '#ffffff', '#ff8c42', '#b07cff'];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add(new THREE.SphereGeometry(0.05, 8, 6), Math.sin(a) * TRONCO_R * 0.95, PESCOCO_Y - 0.1 - Math.max(0, Math.cos(a)) * 0.08, Math.cos(a) * TRONCO_R * 0.95, material(cores[i % 5]!)); }
      break;
    }
    case 'faixa': {   // faixa de campeão atravessada no peito
      const f = add(new THREE.TorusGeometry(TRONCO_R * 1.08, 0.05, 6, 32), 0, PEITO_Y, 0, material(cor, { metalness: 0.3 })); f.rotation.set(Math.PI / 2, 0.75, 0); f.scale.set(1, 1.25, 1);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), -0.1, PEITO_Y + 0.08, TRONCO_R + 0.06, material('#f2b705', { metalness: 0.7, roughness: 0.2 })).rotation.x = Math.PI / 2;
      break;
    }
    case 'boia': {   // boia de patinho na cintura
      add(new THREE.TorusGeometry(TRONCO_R * 1.25, 0.11, 12, 28), 0, PEITO_Y - 0.32, 0).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(0.12, 14, 10), 0, PEITO_Y - 0.2, TRONCO_R + 0.2);
      add(new THREE.ConeGeometry(0.04, 0.1, 8), 0, PEITO_Y - 0.21, TRONCO_R + 0.34, material('#ff7b00')).rotation.x = Math.PI / 2;
      break;
    }
    case 'tutu': {   // saia de bailarina
      for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(TRONCO_R * 1.05, TRONCO_R * (1.9 - i * 0.2), 0.12, 24, 1, true), 0, PEITO_Y - 0.36 + i * 0.04, 0);
      break;
    }
    case 'caixa': {   // fantasia de caixa de papelão com etiqueta de processo
      add(new THREE.BoxGeometry(0.78, 0.6, 0.72), 0, PEITO_Y - 0.08, 0);
      add(new THREE.PlaneGeometry(0.3, 0.16), 0, PEITO_Y, 0.365, material('#ffffff'));
      break;
    }
    case 'banana': {   // fantasia de banana: corpo inteiro amarelo, curvo, com pontinha marrom em cima
      const b = add(new THREE.CapsuleGeometry(TRONCO_R * 1.25, 0.9, 8, 20), 0, PEITO_Y - 0.12, 0); b.rotation.x = -0.12;
      add(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 10), 0, PEITO_Y + 0.72, -0.08, material('#5a3a1a'));
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 1.1, 0.02), s * TRONCO_R * 1.05, PEITO_Y - 0.1, TRONCO_R * 0.7, material('#c9a227'));   // gomos
      break;
    }
    case 'dino': {   // macacão de dinossauro: barriga clara, cristas nas costas e rabo comprido
      add(new THREE.CylinderGeometry(TRONCO_R * 1.12, TRONCO_R * 1.2, 0.75, 20), 0, PEITO_Y - 0.1, 0);
      const barriga = add(new THREE.SphereGeometry(TRONCO_R * 0.85, 16, 10), 0, PEITO_Y - 0.12, TRONCO_R * 0.45, material('#f2e6a8')); barriga.scale.set(0.9, 1.1, 0.5);
      for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.07, 0.18, 4), 0, PEITO_Y + 0.22 - i * 0.18, -TRONCO_R * 1.12, material('#ffd23f')).rotation.x = -Math.PI / 2;
      // rabo: 4 gomos cada vez menores descendo até o chão
      for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.16 - i * 0.03, 12, 8), 0, PEITO_Y - 0.45 - i * 0.12, -TRONCO_R - 0.12 - i * 0.2);
      break;
    }
    case 'cristo': {   // túnica branca de Cristo Redentor até os pés, com faixa na cintura
      add(new THREE.CylinderGeometry(TRONCO_R * 1.1, TRONCO_R * 1.9, 1.05, 24, 1, true), 0, PEITO_Y - 0.35, 0);
      add(new THREE.CylinderGeometry(TRONCO_R * 1.08, TRONCO_R * 1.1, 0.35, 24), 0, PEITO_Y + 0.05, 0);
      add(new THREE.TorusGeometry(TRONCO_R * 1.12, 0.03, 6, 24), 0, PEITO_Y - 0.15, 0, material('#d9cfb8')).rotation.x = Math.PI / 2;
      break;
    }
    case 'asas': {   // asinhas de anjo nas costas
      for (const s of [-1, 1]) {
        const forma = new THREE.Shape(); forma.moveTo(0, 0); forma.bezierCurveTo(0.15, 0.25, 0.45, 0.3, 0.55, 0.1); forma.bezierCurveTo(0.4, 0.05, 0.3, -0.15, 0, -0.2);
        const a = add(new THREE.ExtrudeGeometry(forma, { depth: 0.03, bevelEnabled: false }), s * 0.08, PEITO_Y + 0.05, -TRONCO_R - 0.04, material(cor, { emissive: cor, emissiveIntensity: 0.15 }));
        a.scale.x = s; a.rotation.y = s * 0.35;
      }
      break;
    }
  }
  g.scale.z = ACHATAR_Z;
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
const listras = new Map<string, THREE.CanvasTexture>();
function ctexListra(cor: string): THREE.CanvasTexture {
  let t = listras.get(cor);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : cor; g.fillRect(i * 8, 0, 8, 8); }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); listras.set(cor, t);
  }
  return t;
}

/** roupa presa no tronco (osso "tronco"); sem osso, solta no `pai` */
export function vestirRoupa(v: string | undefined, modelo: THREE.Object3D | null, pai: THREE.Object3D): THREE.Object3D | null {
  if (!v) return null;
  const r = roupa(v);
  pai.updateMatrixWorld(true);
  pai.add(r); r.updateMatrixWorld(true);
  const tronco = modelo ? modelo.getObjectByName('tronco') : null;
  if (tronco) tronco.attach(r);
  return r;
}

/** monta chapéu + rosto de LED num grupo centrado no meio da cabeça */
export function montarAcessorios(v: { chapeu?: string; rosto?: string }): THREE.Group | null {
  if (!v.chapeu && !v.rosto) return null;
  const g = new THREE.Group();
  if (v.chapeu) { const c = chapeu(v.chapeu); c.traverse((o) => { o.castShadow = true; }); g.add(c); }
  if (v.rosto) g.add(rosto(v.rosto));
  return g;
}

/** prende o grupo na cabeça do modelo (osso "cabeca"); sem osso, no topo do `pai` */
export function prenderNaCabeca(acc: THREE.Group, modelo: THREE.Object3D | null, pai: THREE.Object3D, alturaPadrao: number): void {
  const cab = modelo ? modelo.getObjectByName('cabeca') ?? modelo.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('cabeca')) : null;
  if (cab && modelo) {
    pai.updateMatrixWorld(true);
    const base = new THREE.Vector3(); pai.getWorldPosition(base);
    // tamanho e altura da cabeça de verdade (o Marvin tem cabeção de mascote): o chapéu é feito pra raio R e é escalado
    const med = medirCabeca(modelo), esc = med ? med.raio / R : 1;
    const topoMundo = med ? med.topo : new THREE.Box3().setFromObject(modelo).max.y;
    acc.scale.setScalar(esc);
    if (med) acc.position.copy(pai.worldToLocal(new THREE.Vector3(med.centro.x, topoMundo - R * 0.98 * esc, med.centro.z)));   // centro da copa, no espaço do personagem
    else acc.position.set(0, topoMundo - base.y - R * 0.98, 0.02);
    pai.add(acc); acc.updateMatrixWorld(true);
    cab.attach(acc);
  } else {
    acc.position.set(0, alturaPadrao - R * 0.95, 0); pai.add(acc);
  }
}
