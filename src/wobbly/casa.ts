// Casa do Marvin: apartamento no Centro (porta na Rua do Ouvidor) onde se montam os móveis comprados na loja.
// Caixa de mudança abre a lista; perto de um móvel dá pra guardar de volta. Fica salvo no progresso.
import * as THREE from 'three';
import { casca, POS, type Interior } from '../interiores';
import { ITENS } from '../progresso';
import { box, rbox, scene, sign } from '../motor';
import { modeloObjeto } from './objetos';
import type { Ctx, Interacao } from './ctx';

interface Montado { id: string; x: number; z: number; ry: number }
const X = POS.casa, W = 16, D = 12;

/**
 * piso laminado: réguas de 1,2 m × 0,2 m em tons de carvalho, emendas desencontradas e veio da madeira.
 * Textura grande (1024 px = 2,4 m × 1,6 m de piso) com mipmap: sem linha fina repetida, não pisca de longe.
 */
function laminado(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d')!, linhas = 8, alt = 1024 / linhas, comp = 512;   // 8 réguas na altura, 2 no comprimento
  let semente = 7; const r = () => ((semente = (semente * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < linhas; i++) {
    const desloc = (i % 4) * comp / 4 + r() * 60;   // emendas desencontradas
    for (let x = -comp; x < 1024 + comp; x += comp) {
      const x0 = x + desloc, l = 52 + r() * 10, h = 30 + r() * 6;
      g.fillStyle = `hsl(${h} 38% ${l}%)`; g.fillRect(x0, i * alt, comp, alt);
      // veio: faixas compridas e suaves
      for (let k = 0; k < 14; k++) {
        const y = i * alt + r() * alt;
        g.strokeStyle = `hsla(${h - 4} 40% ${l - 12 - r() * 8}% / ${0.12 + r() * 0.12})`; g.lineWidth = 1 + r() * 2.5;
        g.beginPath(); g.moveTo(x0, y);
        for (let xx = 0; xx <= comp; xx += 64) g.lineTo(x0 + xx, y + Math.sin(xx / 90 + k) * (2 + r() * 3));
        g.stroke();
      }
      // nó da madeira de vez em quando
      if (r() < 0.25) { g.fillStyle = `hsla(${h - 6} 45% ${l - 22}% / .35)`; g.beginPath(); g.ellipse(x0 + 60 + r() * (comp - 120), i * alt + alt / 2, 14, 6, 0, 0, 7); g.fill(); }
      // emenda da ponta (fresta suave, 3 px)
      g.fillStyle = 'rgba(60,35,15,.35)'; g.fillRect(x0 - 1, i * alt, 3, alt);
    }
    // fresta entre réguas
    g.fillStyle = 'rgba(60,35,15,.35)'; g.fillRect(0, i * alt - 1, 1024, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 2.4, D / 1.6); t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0 });
}

export function criarCasa(): Interior {
  const s = casca(X, W, D, 4, laminado(), 0xfdf1dc, 'RUA DO OUVIDOR');
  sign('CASA DO MARVIN', 5, 0.7, '#3d8bfd', '#ffffff', X, 3.2, -D / 2 + 0.05, 0);
  // janela com vista e a caixa de mudança
  box(3, 1.6, 0.05, 0x9ad7ff, X - 4, 2, -D / 2 + 0.04);
  const caixa = modeloObjeto('caixa').g; caixa.position.set(X + W / 2 - 1.5, 0, D / 2 - 1.8); scene.add(caixa);
  return s;
}

const M = (cor: string | number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, ...extra });
function modeloMovel(valor: string): THREE.Group {
  const [tipo = '', cor = '#888888'] = valor.split(':'), g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const c = M(cor), madeira = M(0x8a6a45);
  switch (tipo) {
    case 'sofa': add(rbox(2, 0.45, 0.9, 0.1), c, 0, 0.3, 0); add(rbox(2, 0.7, 0.25, 0.1), c, 0, 0.7, -0.35); for (const s of [-1, 1]) add(rbox(0.25, 0.6, 0.9, 0.08), c, s * 0.9, 0.45, 0); break;
    case 'cama': add(new THREE.BoxGeometry(1.5, 0.4, 2.1), madeira, 0, 0.2, 0); add(new THREE.BoxGeometry(1.45, 0.18, 2), M(0xffffff), 0, 0.48, 0); add(new THREE.BoxGeometry(1.46, 0.08, 1.3), c, 0, 0.6, 0.3); add(rbox(0.6, 0.15, 0.4, 0.06), M(0xffffff), 0, 0.65, -0.75); add(new THREE.BoxGeometry(1.5, 0.9, 0.08), madeira, 0, 0.45, -1.05); break;
    case 'tv': add(new THREE.BoxGeometry(1.4, 0.45, 0.45), madeira, 0, 0.22, 0); add(new THREE.BoxGeometry(1.3, 0.75, 0.06), c, 0, 0.9, 0); add(new THREE.PlaneGeometry(1.2, 0.66), new THREE.MeshBasicMaterial({ color: 0x3d8bfd }), 0, 0.9, 0.035); break;
    case 'mesa': add(new THREE.BoxGeometry(1.4, 0.06, 0.9), c, 0, 0.75, 0); for (const [x, z] of [[-0.6, -0.38], [0.6, -0.38], [-0.6, 0.38], [0.6, 0.38]] as const) add(new THREE.BoxGeometry(0.06, 0.75, 0.06), c, x, 0.37, z); add(new THREE.BoxGeometry(0.3, 0.12, 0.4), M(0xf2e3b3), 0.2, 0.84, 0); break;
    case 'estante': add(new THREE.BoxGeometry(1.4, 1.9, 0.4), c, 0, 0.95, 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) add(new THREE.BoxGeometry(0.12, 0.32, 0.28), M([0xd62828, 0x3d8bfd, 0x1f9d55, 0xf2b705][(i + j) % 4]!), -0.5 + j * 0.2, 0.3 + i * 0.45, 0.05); break;
    case 'planta': add(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 14), M(0xb5651d), 0, 0.2, 0); for (let i = 0; i < 6; i++) { const f = add(new THREE.SphereGeometry(0.22, 8, 6), c, Math.cos(i) * 0.15, 0.6 + (i % 3) * 0.18, Math.sin(i) * 0.15); f.scale.set(1.2, 0.35, 0.7); f.rotation.y = i; } break;
    case 'tapete': add(new THREE.BoxGeometry(2.2, 0.02, 1.5), c, 0, 0.01, 0); break;
    case 'geladeira': add(rbox(0.75, 1.8, 0.7, 0.08), c, 0, 0.9, 0); add(new THREE.BoxGeometry(0.04, 0.4, 0.04), M(0x9aa4b1, { metalness: 0.8 }), 0.28, 1.2, 0.37); break;
    case 'luminaria': add(new THREE.CylinderGeometry(0.15, 0.2, 0.05, 14), M(0x2b2f36), 0, 0.03, 0); add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), M(0x2b2f36), 0, 0.78, 0); add(new THREE.ConeGeometry(0.25, 0.3, 16, 1, true), M(cor, { emissive: cor, emissiveIntensity: 0.6, side: THREE.DoubleSide }), 0, 1.55, 0); break;
    case 'rede': for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), madeira, s * 1.1, 0.8, 0); { const r = add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.2), M(cor, { side: THREE.DoubleSide }), 0, 1.45, 0); r.scale.set(1.1, 1, 0.45); } break;
    case 'quadro': add(new THREE.BoxGeometry(1, 1.3, 0.06), c, 0, 1.4, 0); add(new THREE.PlaneGeometry(0.85, 1.15), M(0xfaf6ea), 0, 1.4, 0.035); add(new THREE.BoxGeometry(0.06, 1.4, 0.06), madeira, 0, 0.7, -0.1); break;
    case 'pinguim': { const b = add(new THREE.SphereGeometry(0.16, 12, 10), c, 0, 0.18, 0); b.scale.y = 1.4; add(new THREE.SphereGeometry(0.11, 10, 8), M(0xffffff), 0, 0.17, 0.08); add(new THREE.ConeGeometry(0.03, 0.08, 6), M(0xf2b705), 0, 0.33, 0.14).rotation.x = Math.PI / 2; break; }
  }
  return g;
}

export class Casa {
  private montados: { m: Montado; g: THREE.Group }[] = [];
  private painel: HTMLDivElement;
  readonly caixa = { x: X + W / 2 - 1.5, z: D / 2 - 1.8 };

  constructor(private c: Ctx) {
    for (const m of c.progresso.extra<Montado[]>('casa', [])) this.colocar(m);
    this.painel = document.createElement('div'); this.painel.id = 'painelCasa'; this.painel.hidden = true;
    Object.assign(this.painel.style, { position: 'fixed', left: '50%', bottom: '90px', transform: 'translateX(-50%)', zIndex: '30', background: '#fff', borderRadius: '20px', padding: '12px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', maxWidth: 'min(420px, calc(100vw - 32px))', font: '600 14px Inter, sans-serif', color: '#13233a' });
    document.body.append(this.painel);
  }

  private colocar(m: Montado): void {
    const it = ITENS.find((i) => i.id === m.id); if (!it) return;
    const g = modeloMovel(String(it.valor)); g.position.set(X + m.x, 0, m.z); g.rotation.y = m.ry; scene.add(g);
    this.montados.push({ m, g });
  }
  private salvar(): void { this.c.progresso.guardarExtra('casa', this.montados.map((x) => x.m)); }

  interacao(): Interacao | null {
    if (this.c.sala() !== 'casa') { this.painel.hidden = true; return null; }
    const h = this.c.heroi.position;
    const dc = Math.hypot(h.x - this.caixa.x, h.z - this.caixa.z);
    if (dc < 2) return { rotulo: '📦 Montar móveis', fazer: () => this.abrirPainel(), dist: dc };
    let perto: { m: Montado; g: THREE.Group } | null = null, dm = 1.6;
    for (const x of this.montados) { const d = Math.hypot(x.g.position.x - h.x, x.g.position.z - h.z); if (d < dm) { dm = d; perto = x; } }
    if (perto) {
      const it = ITENS.find((i) => i.id === perto!.m.id)!;
      return { rotulo: `📦 Guardar · ${it.nome}`, fazer: () => { perto!.g.removeFromParent(); this.montados.splice(this.montados.indexOf(perto!), 1); this.salvar(); this.c.som.boing(0.1); }, dist: dm };
    }
    return null;
  }

  private abrirPainel(): void {
    const meus = ITENS.filter((i) => i.slot === 'movel' && this.c.progresso.possui(i.id));
    const usados = new Map<string, number>(); for (const x of this.montados) usados.set(x.m.id, (usados.get(x.m.id) ?? 0) + 1);
    this.painel.innerHTML = '<b style="display:block;margin-bottom:8px">📦 Caixa de mudança</b>';
    if (!meus.length) this.painel.insertAdjacentHTML('beforeend', '<p style="font-size:13px;color:#64748b">Nenhum móvel ainda. Compre na 📱 Loja (aba Casa)!</p>');
    const grade = document.createElement('div'); Object.assign(grade.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' });
    for (const it of meus) {
      const b = document.createElement('button'); b.type = 'button';
      Object.assign(b.style, { padding: '8px 4px', borderRadius: '12px', border: '2px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontSize: '12px' });
      b.innerHTML = `<span style="font-size:22px;display:block">${it.emoji}</span>${it.nome}${usados.get(it.id) ? ` ×${usados.get(it.id)}` : ''}`;
      b.onclick = () => {
        // na frente do Marvin, virado pra ele
        const h = this.c.heroi.position, ry = this.c.heroi.rotation.y, px = h.x + Math.sin(ry) * 1.8, pz = h.z + Math.cos(ry) * 1.8;
        const m: Montado = { id: it.id, x: Math.max(-W / 2 + 1, Math.min(W / 2 - 1, px - X)), z: Math.max(-D / 2 + 1, Math.min(D / 2 - 1, pz)), ry: ry + Math.PI };
        this.colocar(m); this.salvar(); this.c.som.boing(0.15); this.painel.hidden = true;
        this.c.notinha(`🏠 ${it.nome} montado! Ande e monte de novo pra arrumar`, 'var(--ok)');
      };
      grade.append(b);
    }
    this.painel.append(grade);
    const fechar = document.createElement('button'); fechar.type = 'button'; fechar.textContent = 'Fechar';
    Object.assign(fechar.style, { marginTop: '8px', width: '100%', padding: '8px', borderRadius: '12px', background: '#13233a', color: '#fff', cursor: 'pointer' });
    fechar.onclick = () => { this.painel.hidden = true; };
    this.painel.append(fechar);
    this.painel.hidden = false;
  }
}
