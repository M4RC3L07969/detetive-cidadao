// Mapinha de objetivos: prédios, ruas, VLT e mar do mapa real; Marvin, casos, páginas e o alvo da missão.
// Gira com a câmera (pra cima = pra onde a câmera olha). M ou clique aumenta/diminui.
import { IX } from './dados';
import { VIAS_DE_CARRO, type Mapa } from './mapa';

export interface Marcador { x: number; z: number; feito?: boolean }
export interface QuadroMinimapa {
  x: number; z: number;
  /** rumo do Marvin (rad) e ângulo da câmera */
  rumo: number; yaw: number;
  dentro: boolean;
  /** interior retangular (ex.: saguão da Central); sem isso, dentro = claustro do Convento */
  sala?: { x: number; z: number; w: number; d: number };
  casos: Marcador[];
  paginas: Marcador[];
  alvo: Marcador | null;
  /** rota do GPS (pontos no mundo), desenhada como linha */
  rota?: Marcador[];
  t: number;
}


export class Minimapa {
  /** metros da origem até a borda da imagem fixa (acompanha o raio do mapa) */
  private get borda(): number { return this.mapa.extensao + 20; }
  /** px por metro na imagem fixa: 2, menos quando o mapa é grande (a imagem não passa de ~2400 px) */
  private get ESC(): number { return Math.min(2, 2400 / (this.borda * 2)); }
  /** imagem fixa do Centro (norte pra cima) e escala: o mapa completo (M) usa a mesma */
  readonly base: HTMLCanvasElement;
  get escala(): number { return this.ESC; }
  get bordaM(): number { return this.borda; }
  private tela: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private grande = false;
  private dpr = Math.min(devicePixelRatio || 1, 2);

  constructor(private mapa: Mapa) {
    this.base = this.desenharBase();
    this.tela = document.createElement('canvas');
    this.tela.id = 'minimapa';
    this.tela.setAttribute('role', 'img');
    this.tela.setAttribute('aria-label', 'Mapa de objetivos');
    this.tela.title = 'Toque para abrir o mapa completo (M)';
    document.body.appendChild(this.tela);
    this.g = this.tela.getContext('2d')!;
    this.tela.addEventListener('click', () => this.aoClicar());
    this.redimensionar();
  }

  /** toque no minimapa (o jogo liga ao mapa completo) */
  aoClicar: () => void = () => this.alternar();

  mostrar(sim: boolean): void { this.tela.hidden = !sim; }

  private alternar(): void { this.grande = !this.grande; this.redimensionar(); }

  private get lado(): number {
    const pequeno = innerWidth < 600 ? 120 : 170;
    return this.grande ? Math.min(340, innerWidth - 32, innerHeight - 160) : pequeno;
  }

  private redimensionar(): void {
    const l = this.lado;
    this.tela.style.width = this.tela.style.height = `${l}px`;
    this.tela.width = this.tela.height = Math.round(l * this.dpr);
    this.tela.classList.toggle('grande', this.grande);
  }

  /** imagem fixa do Centro, norte pra cima */
  private desenharBase(): HTMLCanvasElement {
    const d = this.mapa.dados, N = this.borda * 2 * this.ESC;
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d')!;
    const P = (x: number, z: number): [number, number] => [(x + this.borda) * this.ESC, (z + this.borda) * this.ESC];
    const caminho = (pts: [number, number][], fechar: boolean) => {
      g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); if (fechar) g.closePath();
    };
    g.fillStyle = '#5aa6d6'; g.fillRect(0, 0, N, N);                         // mar
    g.fillStyle = '#ece4d3'; caminho(d.terra, true); g.fill();               // terra
    g.lineCap = g.lineJoin = 'round';
    for (const r of d.ruas) {                                                // ruas
      const carro = VIAS_DE_CARRO.has(r.tipo);
      g.strokeStyle = carro ? '#9aa1ab' : '#ddd2bb'; g.lineWidth = Math.max(2, r.larg * this.ESC * (carro ? 1 : 0.7));
      caminho(r.pts, false); g.stroke();
    }
    g.strokeStyle = '#e07b39'; g.lineWidth = 3; g.setLineDash([6, 4]);       // VLT
    for (const v of d.vlt) { caminho(v, false); g.stroke(); }
    g.setLineDash([]);
    const marcos = /Carmo|Procuradoria|Paço|Arco do Teles|Estação Praça XV|Tiradentes/;
    for (const p of d.predios) for (const anel of p.aneis) {                 // prédios
      g.fillStyle = marcos.test(p.nome) ? '#c8553d' : p.h > 22 ? '#6b7380' : '#c9a27a';
      g.strokeStyle = 'rgba(19,35,58,.55)'; g.lineWidth = 1.5;
      caminho(anel, true); g.fill(); g.stroke();
    }
    g.fillStyle = '#3f8f3f';                                                 // árvores
    for (const [x, z] of d.arvores) { const [a, b] = P(x, z); g.beginPath(); g.arc(a, b, 3, 0, 7); g.fill(); }
    return c;
  }

  desenhar(q: QuadroMinimapa): void {
    if (this.tela.hidden) return;
    const g = this.g, L = this.tela.width, R = L / 2, k = this.dpr;
    const zoom = (this.grande ? 0.9 : 1.5) * k;             // px de tela por metro
    const cos = Math.cos(q.yaw), sin = Math.sin(q.yaw);
    /** mundo -> tela (gira com a câmera) */
    const tela = (x: number, z: number): [number, number] => {
      const dx = (x - q.x) * zoom, dz = (z - q.z) * zoom;
      return [R + dx * cos - dz * sin, R + dx * sin + dz * cos];
    };

    g.save();
    g.clearRect(0, 0, L, L);
    g.beginPath(); g.arc(R, R, R - 2 * k, 0, Math.PI * 2); g.clip();
    if (q.dentro && q.sala) {
      // saguão retangular (Central)
      const sl = q.sala;
      g.fillStyle = '#d9d4ca'; g.fillRect(0, 0, L, L);
      g.save(); g.translate(R, R); g.rotate(q.yaw);
      g.translate(-(q.x - sl.x) * zoom, -(q.z - sl.z) * zoom);
      g.strokeStyle = '#13233a'; g.lineWidth = 3 * k; g.strokeRect(-sl.w / 2 * zoom, -sl.d / 2 * zoom, sl.w * zoom, sl.d * zoom);
      g.fillStyle = '#2e3238'; g.fillRect(-3.5 * zoom, -3.15 * zoom, 7 * zoom, 1.3 * zoom);   // balcão
      g.restore();
    } else if (q.dentro) {
      // claustro do Convento: pátio quadrado com galeria
      g.fillStyle = '#efe9dc'; g.fillRect(0, 0, L, L);
      g.save(); g.translate(R, R); g.rotate(q.yaw);
      g.translate(-(q.x - IX) * zoom, -q.z * zoom);
      g.strokeStyle = '#13233a'; g.lineWidth = 3 * k; g.strokeRect(-16 * zoom, -16 * zoom, 32 * zoom, 32 * zoom);
      g.fillStyle = '#6aa84f'; g.fillRect(-7.5 * zoom, -7.5 * zoom, 15 * zoom, 15 * zoom);
      g.strokeStyle = '#c9a46a'; g.lineWidth = 1.5 * k; g.strokeRect(-8 * zoom, -8 * zoom, 16 * zoom, 16 * zoom);
      g.restore();
    } else {
      g.fillStyle = '#5aa6d6'; g.fillRect(0, 0, L, L);
      g.save(); g.translate(R, R); g.rotate(q.yaw);
      const e = zoom / this.ESC;
      g.drawImage(this.base, -(q.x + this.borda) * this.ESC * e, -(q.z + this.borda) * this.ESC * e, this.base.width * e, this.base.height * e);
      g.restore();
    }

    // marcadores (só os do lado de dentro/fora em que o jogador está)
    const aqui = (m: Marcador) => (m.x > IX - 100) === q.dentro;
    const icone = (m: Marcador, fundo: string, txt: string, raio: number) => {
      const [x, y] = tela(m.x, m.z);
      if (Math.hypot(x - R, y - R) > R - raio) return;
      g.fillStyle = fundo; g.strokeStyle = '#13233a'; g.lineWidth = 2 * k;
      g.beginPath(); g.arc(x, y, raio, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `800 ${raio * 1.3}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, x, y + raio * 0.08);
    };
    for (const p of q.paginas) if (aqui(p) && !p.feito) icone(p, '#f2b705', '§', 4.5 * k);
    for (const c of q.casos) if (aqui(c)) icone(c, c.feito ? '#1f9d55' : '#ff6b35', c.feito ? '✓' : '?', 6 * k);

    // rota do GPS: linha azul tracejada pelas ruas
    if (q.rota && q.rota.length > 1 && !q.dentro) {
      g.strokeStyle = '#3d8bfd'; g.lineWidth = 4 * k; g.setLineDash([6 * k, 4 * k]); g.lineCap = 'round';
      g.beginPath(); q.rota.forEach((p, i) => { const [x, y] = tela(p.x, p.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    }
    // alvo da missão: pulsa; fora do mapa vira seta na borda
    if (q.alvo) {
      const [x, y] = tela(q.alvo.x, q.alvo.z), dx = x - R, dy = y - R, dist = Math.hypot(dx, dy), lim = R - 12 * k;
      const pulso = 1 + Math.sin(q.t * 5) * 0.25;
      if (dist <= lim) {
        g.strokeStyle = '#ffd400'; g.lineWidth = 3 * k;
        g.beginPath(); g.arc(x, y, 10 * k * pulso, 0, 7); g.stroke();
      } else {
        const a = Math.atan2(dy, dx), ex = R + Math.cos(a) * lim, ey = R + Math.sin(a) * lim;
        g.save(); g.translate(ex, ey); g.rotate(a); g.scale(pulso, pulso);
        g.fillStyle = '#ffd400'; g.strokeStyle = '#13233a'; g.lineWidth = 2 * k;
        g.beginPath(); g.moveTo(9 * k, 0); g.lineTo(-6 * k, -7 * k); g.lineTo(-6 * k, 7 * k); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }
    }

    // Marvin: seta no centro apontando pro rumo
    const ang = Math.atan2(Math.cos(q.rumo), Math.sin(q.rumo));   // rumo -> ângulo de tela sem giro
    g.save(); g.translate(R, R); g.rotate(q.yaw + ang);
    g.fillStyle = '#3d8bfd'; g.strokeStyle = '#fff'; g.lineWidth = 2 * k;
    g.beginPath(); g.moveTo(10 * k, 0); g.lineTo(-7 * k, -7 * k); g.lineTo(-3 * k, 0); g.lineTo(-7 * k, 7 * k); g.closePath(); g.fill(); g.stroke();
    g.restore();

    // "N" na borda indicando o norte
    const [nx, ny] = [R + Math.sin(q.yaw) * (R - 10 * k), R - Math.cos(q.yaw) * (R - 10 * k)];
    g.fillStyle = '#13233a'; g.font = `800 ${11 * k}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny);
    g.restore();

    // aro
    g.strokeStyle = '#13233a'; g.lineWidth = 3 * k; g.beginPath(); g.arc(R, R, R - 2 * k, 0, Math.PI * 2); g.stroke();
  }
}
