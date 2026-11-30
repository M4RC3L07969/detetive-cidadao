// Mapa completo (tecla M) e GPS. O mapa abre em tela cheia, norte pra cima, com a legenda dos lugares (casos,
// páginas, prédios famosos, empregos, veículos, pelada…). Clicando num lugar da legenda ou em qualquer ponto do mapa,
// marca o destino. No jogo, o GPS calcula a rota andando pelas calçadas/ruas (grade de 2 m), mostra
// a linha no mapinha, um facho de luz no destino e a distância na tela. Chegou: a marca some.
import { rotaPelaGrade } from './rota';
import * as THREE from 'three';
import { scene } from './motor';
import type { Mapa } from './mapa';
import type { Minimapa } from './minimapa';
import { digitando } from './digitando';

export interface Lugar { cat: string; emoji: string; nome: string; x: number; z: number }
interface Destino { x: number; z: number; nome: string }

const PASSO = 2, SETAS = 22;

export class Gps {
  private painel: HTMLDivElement;
  private tela: HTMLCanvasElement;
  private lista: HTMLDivElement;
  private hud: HTMLDivElement;
  aberto = false;
  destino: Destino | null = null;
  /** rota atual (mundo), do Marvin até o destino */
  rota: { x: number; z: number }[] = [];
  private calcEm = { x: 1e9, z: 1e9, t: 0 };
  private setas: THREE.InstancedMesh;
  private facho: THREE.Group;
  private desligadas = new Set<string>();
  /** vista do mapa grande: centro (m) e zoom (px por metro) */
  private vista = { x: 0, z: 0, zoom: 1 };
  aoAbrir: (aberto: boolean) => void = () => {};
  // ----- voz (TTS do navegador): fala a distância e as curvas da rota; liga/desliga nos Ajustes e no botão do mapa
  private _voz = false;
  private vozIniciada = false;
  private btnVoz!: HTMLButtonElement;
  private ditos = new Set<string>();
  private ultimaFala = -99;
  private ultimaCurva: { x: number; z: number } | null = null;
  /** o botão do mapa pede pra ligar/desligar; o jogo grava nos Ajustes e devolve em `voz` */
  aoVoz: (ligada: boolean) => void = (on) => { this.voz = on; };
  get voz(): boolean { return this._voz; }
  set voz(on: boolean) {
    const mudou = on !== this._voz && this.vozIniciada; this._voz = on; this.vozIniciada = true;   // a 1ª vez é o jogo abrindo: calado
    if (this.btnVoz) { this.btnVoz.textContent = on ? '🔊 Voz do GPS' : '🔇 Voz do GPS'; this.btnVoz.setAttribute('aria-pressed', String(on)); }
    if (!on) { try { speechSynthesis.cancel(); } catch { /* sem voz */ } }
    else if (mudou) this.falar('Voz do GPS ligada.');
  }
  private falar(txt: string): void {
    if (!this._voz || typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();   // só a instrução mais recente: sem fila atrasada
      const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; u.rate = 1.05;
      const vs = speechSynthesis.getVoices(); const v = vs.find((x) => x.lang.toLowerCase() === 'pt-br') ?? vs.find((x) => x.lang.toLowerCase().startsWith('pt'));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch { /* aparelho sem voz */ }
  }
  private distTxt(m: number): string { return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} quilômetros` : `${Math.max(10, Math.round(m / 10) * 10)} metros`; }

  constructor(private mapa: Mapa, private mini: Minimapa, private lugares: () => Lugar[], private origem: { x: number; z: number }) {
    // ----- painel do mapa grande
    this.painel = document.createElement('div'); this.painel.id = 'mapaGrande'; this.painel.hidden = true;
    this.painel.innerHTML = `<div class="mg-caixa">
      <div class="mg-topo"><b>🗺️ Mapa do Centro</b><span class="mg-dica">Clique num lugar (ou no mapa) pra marcar o GPS · arraste pra mover · roda/pinça pra zoom</span><button type="button" class="mg-voz" aria-pressed="false">🔇 Voz do GPS</button><button type="button" class="mg-tirar">❌ Tirar marca</button><button type="button" class="mg-fechar" aria-label="Fechar">✕</button></div>
      <div class="mg-corpo"><canvas></canvas><div class="mg-lista"></div></div></div>`;
    document.body.append(this.painel);
    this.tela = this.painel.querySelector('canvas')!;
    this.lista = this.painel.querySelector('.mg-lista')!;
    this.painel.querySelector<HTMLButtonElement>('.mg-fechar')!.onclick = () => this.alternar(false);
    this.btnVoz = this.painel.querySelector<HTMLButtonElement>('.mg-voz')!;
    this.btnVoz.onclick = () => this.aoVoz(!this._voz);
    this.painel.querySelector<HTMLButtonElement>('.mg-tirar')!.onclick = () => { this.limpar(); this.desenharMapa(); };
    this.painel.addEventListener('click', (e) => { if (e.target === this.painel) this.alternar(false); });
    addEventListener('keydown', (e) => {
      if (digitando(e) || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'm') this.alternar();
      else if (k === 'escape' && this.aberto) this.alternar(false);
    });
    this.interacaoMapa();
    // ----- HUD de distância
    this.hud = document.createElement('div'); this.hud.id = 'gpsHud'; this.hud.hidden = true;
    document.body.append(this.hud);
    // ----- setas no chão e facho no destino
    const forma = new THREE.Shape(); forma.moveTo(0, 0.55); forma.lineTo(0.5, -0.1); forma.lineTo(0.22, -0.1); forma.lineTo(0.22, -0.5); forma.lineTo(-0.22, -0.5); forma.lineTo(-0.22, -0.1); forma.lineTo(-0.5, -0.1); forma.closePath();
    const geo = new THREE.ShapeGeometry(forma); geo.rotateX(-Math.PI / 2);
    this.setas = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x3d8bfd, transparent: true, opacity: 0.85, depthWrite: false }), SETAS);
    this.setas.count = 0; this.setas.frustumCulled = false; this.setas.renderOrder = 3; scene.add(this.setas);
    this.facho = new THREE.Group();
    const luz = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x3d8bfd, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })); luz.position.y = 30; this.facho.add(luz);
    const anel = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.8, 32), new THREE.MeshBasicMaterial({ color: 0x3d8bfd, side: THREE.DoubleSide })); anel.rotation.x = -Math.PI / 2; anel.position.y = 0.06; anel.name = 'anel'; this.facho.add(anel);
    this.facho.visible = false; scene.add(this.facho);
  }

  // ---------------------------------------------------------------- mapa grande
  alternar(abrir = !this.aberto): void {
    this.aberto = abrir; this.painel.hidden = !abrir; this.aoAbrir(abrir);
    if (abrir) {
      if (document.pointerLockElement) document.exitPointerLock();
      const r = this.tela.getBoundingClientRect(), b = this.mini.bordaM;
      this.tela.width = r.width * devicePixelRatio; this.tela.height = r.height * devicePixelRatio;
      this.vista.zoom = Math.min(this.tela.width, this.tela.height) / (b * 1.4);
      this.montarLista(); this.desenharMapa();
    }
  }
  /** posição do Marvin (o jogo atualiza) pra desenhar no mapa */
  eu = { x: 0, z: 0, rumo: 0 };

  private telaDe(x: number, z: number): [number, number] {
    const v = this.vista; return [this.tela.width / 2 + (x - v.x) * v.zoom, this.tela.height / 2 + (z - v.z) * v.zoom];
  }
  private mundoDe(px: number, py: number): { x: number; z: number } {
    const v = this.vista; return { x: v.x + (px - this.tela.width / 2) / v.zoom, z: v.z + (py - this.tela.height / 2) / v.zoom };
  }

  private interacaoMapa(): void {
    let arrastando: { x: number; y: number; vx: number; vz: number; moveu: boolean } | null = null;
    const toques = new Map<number, { x: number; y: number }>(); let pinca = 0;
    this.tela.addEventListener('pointerdown', (e) => {
      this.tela.setPointerCapture(e.pointerId); toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (toques.size === 2) { const [a, b] = [...toques.values()]; pinca = Math.hypot(a!.x - b!.x, a!.y - b!.y); }
      arrastando = { x: e.clientX, y: e.clientY, vx: this.vista.x, vz: this.vista.z, moveu: false };
    });
    this.tela.addEventListener('pointermove', (e) => {
      if (!arrastando) return;
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (toques.size === 2) {   // pinça: zoom
        const [a, b] = [...toques.values()], d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (pinca) this.zoom(d / pinca); pinca = d; arrastando.moveu = true; return;
      }
      const dx = (e.clientX - arrastando.x) * devicePixelRatio, dy = (e.clientY - arrastando.y) * devicePixelRatio;
      if (Math.hypot(dx, dy) > 6) arrastando.moveu = true;
      this.vista.x = arrastando.vx - dx / this.vista.zoom; this.vista.z = arrastando.vz - dy / this.vista.zoom; this.desenharMapa();
    });
    this.tela.addEventListener('pointerup', (e) => {
      toques.delete(e.pointerId);
      if (arrastando && !arrastando.moveu) {
        const r = this.tela.getBoundingClientRect(), p = this.mundoDe((e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio);
        // clicou perto de um lugar da legenda: marca ele; senão marca o ponto
        const l = this.visiveis().find((q) => { const [a, b] = this.telaDe(q.x, q.z), [c, d] = [(e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio]; return Math.hypot(a - c, b - d) < 16 * devicePixelRatio; });
        this.marcar(l ? { x: l.x, z: l.z, nome: `${l.emoji} ${l.nome}` } : { ...p, nome: '📍 Ponto marcado' });
      }
      if (!toques.size) arrastando = null;
    });
    this.tela.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  }
  private zoom(f: number): void { this.vista.zoom = THREE.MathUtils.clamp(this.vista.zoom * f, 0.3, 12); this.desenharMapa(); }

  private visiveis(): Lugar[] { return this.lugares().filter((l) => !this.desligadas.has(l.cat)); }

  /** legenda: categorias (liga/desliga) e a lista de lugares (clica = marca o GPS) */
  private montarLista(): void {
    const todos = this.lugares(), cats = [...new Set(todos.map((l) => l.cat))];
    this.lista.innerHTML = '';
    for (const cat of cats) {
      const itens = todos.filter((l) => l.cat === cat), on = !this.desligadas.has(cat);
      const h = document.createElement('button'); h.type = 'button'; h.className = `mg-cat${on ? '' : ' off'}`;
      h.textContent = `${on ? '👁️' : '🚫'} ${cat} (${itens.length})`;
      h.onclick = () => { if (on) this.desligadas.add(cat); else this.desligadas.delete(cat); this.montarLista(); this.desenharMapa(); };
      this.lista.append(h);
      if (!on) continue;
      for (const l of itens) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mg-item';
        const d = Math.round(Math.hypot(l.x - this.eu.x, l.z - this.eu.z));
        b.innerHTML = `<span>${l.emoji}</span> ${l.nome} <small>${d} m</small>`;
        b.onclick = () => this.marcar({ x: l.x, z: l.z, nome: `${l.emoji} ${l.nome}` });
        this.lista.append(b);
      }
    }
  }

  private desenharMapa(): void {
    if (!this.aberto) return;
    const g = this.tela.getContext('2d')!, W = this.tela.width, H = this.tela.height, k = devicePixelRatio;
    g.fillStyle = '#5aa6d6'; g.fillRect(0, 0, W, H);
    const esc = this.mini.escala, b = this.mini.bordaM, [x0, y0] = this.telaDe(-b, -b), s = this.vista.zoom / esc;
    g.imageSmoothingEnabled = true; g.drawImage(this.mini.base, x0, y0, this.mini.base.width * s, this.mini.base.height * s);
    // rota
    if (this.rota.length > 1) {
      g.strokeStyle = '#3d8bfd'; g.lineWidth = 5 * k; g.setLineDash([10 * k, 6 * k]); g.lineCap = 'round';
      g.beginPath(); this.rota.forEach((p, i) => { const [a, c] = this.telaDe(p.x, p.z); if (i) g.lineTo(a, c); else g.moveTo(a, c); }); g.stroke(); g.setLineDash([]);
    }
    // lugares
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of this.visiveis()) {
      const [a, c] = this.telaDe(l.x, l.z);
      g.fillStyle = '#fff'; g.strokeStyle = '#13233a'; g.lineWidth = 2 * k; g.beginPath(); g.arc(a, c, 12 * k, 0, 7); g.fill(); g.stroke();
      g.font = `${14 * k}px sans-serif`; g.fillText(l.emoji, a, c + k);
      if (this.vista.zoom > 1.6) { g.font = `700 ${11 * k}px Inter, sans-serif`; g.fillStyle = '#13233a'; g.strokeStyle = '#fff'; g.lineWidth = 3 * k; g.strokeText(l.nome, a, c + 22 * k); g.fillText(l.nome, a, c + 22 * k); }
    }
    // destino
    if (this.destino) {
      const [a, c] = this.telaDe(this.destino.x, this.destino.z);
      g.fillStyle = '#d62828'; g.beginPath(); g.moveTo(a, c); g.arc(a, c - 18 * k, 9 * k, Math.PI * 0.8, Math.PI * 2.2); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(a, c - 18 * k, 3.5 * k, 0, 7); g.fill();
    }
    // Marvin
    const [a, c] = this.telaDe(this.eu.x, this.eu.z), ang = Math.atan2(Math.cos(this.eu.rumo), Math.sin(this.eu.rumo));
    g.save(); g.translate(a, c); g.rotate(ang);
    g.fillStyle = '#3d8bfd'; g.strokeStyle = '#fff'; g.lineWidth = 2 * k;
    g.beginPath(); g.moveTo(13 * k, 0); g.lineTo(-9 * k, -9 * k); g.lineTo(-4 * k, 0); g.lineTo(-9 * k, 9 * k); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.fillStyle = '#13233a'; g.font = `800 ${14 * k}px sans-serif`; g.fillText('N ↑', 26 * k, 22 * k);
  }

  // ---------------------------------------------------------------- GPS
  marcar(d: Destino): void {
    this.destino = d; this.calcEm.t = 0; this.rota = []; this.ditos.clear(); this.ultimaCurva = null; this.ultimaFala = performance.now() / 1000;
    this.falar(`Rota para ${d.nome}. ${this.distTxt(Math.hypot(d.x - this.eu.x, d.z - this.eu.z))}.`);
    this.facho.visible = true; this.facho.position.set(d.x, this.mapa.alturaChao(d.x, d.z), d.z);
    this.calcular(this.eu.x, this.eu.z);
    this.desenharMapa();
  }
  limpar(): void { this.destino = null; this.rota = []; this.ditos.clear(); this.ultimaCurva = null; this.facho.visible = false; this.setas.count = 0; this.hud.hidden = true; }

  /** ponto da rota a `s` metros do Marvin, andando pela linha da rota */
  private pontoNaRota(s: number): { x: number; z: number } {
    const r = this.rota; let acc = 0;
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1]!, b = r[i]!, L = Math.hypot(b.x - a.x, b.z - a.z);
      if (acc + L >= s && L > 0) { const t = (s - acc) / L; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
      acc += L;
    }
    return r[r.length - 1] ?? { x: 0, z: 0 };
  }

  /**
   * voz: "faltam X metros" (uma vez por marco) e "vire à direita/esquerda" (uma vez por curva).
   * A rota sai de uma grade de 2 m e tem degraus; por isso a curva é medida olhando 8 m antes e 8 m depois (o degrau some)
   * e a mesma curva (mesmo lugar, ±14 m) nunca é anunciada duas vezes. Entre uma fala de curva e outra: 5 s.
   */
  private instrucoes(dist: number): void {
    const marcos = [500, 300, 200, 100, 50].filter((m) => dist <= m && !this.ditos.has('d' + m));
    if (marcos.length) { marcos.forEach((m) => this.ditos.add('d' + m)); const m = marcos[marcos.length - 1]!; if (dist >= m * 0.6) { this.falar(`Faltam ${m} metros.`); this.ultimaFala = performance.now() / 1000; } return; }
    if (this.rota.length < 3 || performance.now() / 1000 - this.ultimaFala < 5) return;
    let total = 0; for (let i = 1; i < this.rota.length; i++) total += Math.hypot(this.rota[i]!.x - this.rota[i - 1]!.x, this.rota[i]!.z - this.rota[i - 1]!.z);
    let melhor: { s: number; ang: number } | null = null;
    for (let s = 4; s <= Math.min(26, total - 6); s += 1.5) {
      const a = this.pontoNaRota(Math.max(0, s - 8)), b = this.pontoNaRota(s), c = this.pontoNaRota(Math.min(total, s + 8));
      const d1 = { x: b.x - a.x, z: b.z - a.z }, d2 = { x: c.x - b.x, z: c.z - b.z };
      const ang = Math.atan2(d1.x * d2.z - d1.z * d2.x, d1.x * d2.x + d1.z * d2.z) * 180 / Math.PI;   // x leste, z sul: positivo = direita
      if (Math.abs(ang) >= 55) { if (!melhor || Math.abs(ang) > Math.abs(melhor.ang)) melhor = { s, ang }; }
      else if (melhor) break;   // a curva acabou
    }
    if (!melhor) return;
    const pt = this.pontoNaRota(melhor.s);
    if (this.ultimaCurva && Math.hypot(pt.x - this.ultimaCurva.x, pt.z - this.ultimaCurva.z) < 14) return;   // é a mesma curva de antes
    this.ultimaCurva = pt; this.ultimaFala = performance.now() / 1000;
    const acao = Math.abs(melhor.ang) > 140 ? 'faça o retorno' : melhor.ang > 0 ? 'vire à direita' : 'vire à esquerda';
    this.falar(melhor.s < 9 ? `Agora, ${acao}.` : `Em ${Math.round(melhor.s / 5) * 5} metros, ${acao}.`);
  }

  /** rota pelas células alcançáveis andando (BFS na grade de 2 m), do Marvin até a célula mais perto do destino */
  private calcular(x: number, z: number): void {
    const d = this.destino; if (!d) return;
    const cel = this.mapa.alcancaveis(this.origem.x, this.origem.z, PASSO);
    const ini = this.mapa.alcancavelPerto(x, z, this.origem.x, this.origem.z), fim = this.mapa.alcancavelPerto(d.x, d.z, this.origem.x, this.origem.z);
    this.rota = rotaPelaGrade(cel, PASSO, { x, z }, { x: d.x, z: d.z }, ini, fim) ?? [{ x, z }, { x: d.x, z: d.z }];
  }

  /** chamado todo quadro pelo jogo */
  atualizar(t: number, x: number, z: number, rumo: number, dentro: boolean): void {
    this.eu = { x, z, rumo };
    const d = this.destino;
    if (!d) return;
    const dist = Math.hypot(d.x - x, d.z - z);
    if (dist < 4) { this.hud.hidden = false; this.hud.textContent = `✅ Chegou: ${d.nome}`; const n = d.nome; this.falar(`Você chegou: ${n}.`); this.limpar(); this.hud.hidden = false; this.hud.textContent = `✅ Chegou: ${n}`; setTimeout(() => { if (!this.destino) this.hud.hidden = true; }, 2500); return; }
    // recalcula a rota quando anda 6 m ou a cada 3 s
    if (Math.hypot(x - this.calcEm.x, z - this.calcEm.z) > 6 || t - this.calcEm.t > 3) { this.calcEm = { x, z, t }; this.calcular(x, z); }
    else if (this.rota.length) this.rota[0] = { x, z };
    this.hud.hidden = dentro; this.hud.textContent = `🧭 ${d.nome} · ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`;
    if (this._voz && !dentro) this.instrucoes(dist);
    this.facho.visible = !dentro;
    (this.facho.getObjectByName('anel') as THREE.Mesh).scale.setScalar(1 + Math.sin(t * 4) * 0.12);
    // sem setas no chão enquanto anda (poluíam a rua): ficam só o facho/anel no destino, a linha no mapinha e a distância na tela
    this.setas.count = 0;
    if (this.aberto && Math.floor(t * 4) !== Math.floor((t - 0.016) * 4)) this.desenharMapa();
  }
}
