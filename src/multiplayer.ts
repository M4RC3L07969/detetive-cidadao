// Multiplayer "ver os outros": cada jogador vê os outros Marvins da mesma sala andando pelo Centro.
// Sala vem de ?sala=ABCD na URL (sem isso: sala GERAL). Servidor: servidor/multiplayer.mjs.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Marvin, MANOBRAS, type Manobra } from './personagens';
import { ORDEM_VEICULOS, VEICULOS, modeloVeiculo } from './wobbly/veiculos';
import { ctex, scene } from './motor';
import type { TelaCarregamento } from './carregamento';
import { GESTOS, ehGesto, type GestoId } from './gestos';
import { digitando } from './digitando';

/** balões de emoji acima da cabeça (gestos) */
const baloes: { s: THREE.Sprite; alvo: THREE.Object3D; t: number }[] = [];
const texEmoji = new Map<string, THREE.CanvasTexture>();
export function atualizarBaloes(dt: number): void {
  for (let i = baloes.length - 1; i >= 0; i--) {
    const b = baloes[i]!; b.t += dt;
    const sobe = Math.min(1, b.t * 4);
    b.s.position.set(b.alvo.position.x, b.alvo.position.y + 2.75 + sobe * 0.45, b.alvo.position.z);
    b.s.scale.setScalar(0.9 * sobe);
    (b.s.material as THREE.SpriteMaterial).opacity = b.t > 2 ? Math.max(0, 1 - (b.t - 2) * 2) : 1;
    if (b.t > 2.5) { scene.remove(b.s); baloes.splice(i, 1); }
  }
}

/** x, y(chão), z, rotação, ritmo, abaixado(0/1), dentro(0/1), veículo (0 a pé, 1 skate, 2+ veículo da loja/rua) */
type Estado = [number, number, number, number, number, number, number, number?];

interface Remoto {
  id: number; nick: string; cor: string; marvin: Marvin; etiqueta: THREE.Sprite; anel: THREE.Mesh;
  alvo: THREE.Vector3; rot: number; ritmo: number; abaixado: boolean; skate: number; veic: number; sala: string; visto: number;
  /** levou objetada: segundos desde a queda (cai duro e levanta) */
  queda?: number;
}

const telaMuda = { pronto() {}, progresso() {}, falhou() {} } as unknown as TelaCarregamento;
const HZ = 12;

function etiquetaNome(nick: string, cor: string, titulo = ''): THREE.Sprite {
  const tex = ctex(256, 96, (g, W) => {
    const H = 64;
    if (titulo) {   // título da lojinha numa faixinha dourada embaixo do nome
      g.font = '700 20px Inter, sans-serif';
      const tw = Math.min(W - 8, g.measureText(titulo).width + 20);
      g.fillStyle = 'rgba(184,134,11,0.85)'; g.beginPath(); g.roundRect((W - tw) / 2, 62, tw, 28, 12); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(titulo, W / 2, 77);
    }
    g.font = '600 30px Inter, sans-serif';
    const w = Math.min(W - 8, g.measureText(nick).width + 36);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.roundRect((W - w) / 2, 8, w, H - 16, 22); g.fill();
    g.fillStyle = cor; g.beginPath(); g.arc((W - w) / 2 + 16, H / 2, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nick, W / 2 + 8, H / 2 + 1);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(2, 0.75, 1); s.center.set(0.5, 0.67); s.renderOrder = 10;
  return s;
}

export class Multiplayer {
  private ws: WebSocket | null = null;
  private remotos = new Map<number, Remoto>();
  private envio = 0;
  private ultimo = '';
  sala = '';
  /** mensagem curta pra mostrar na tela (entrou/saiu) */
  aoAvisar: (txt: string) => void = () => {};

  constructor(private loader: GLTFLoader, private alturaChao: (x: number, z: number) => number) {
    THREE.Cache.enabled = true;   // reaproveita o marvin.glb pra cada jogador
  }

  get conectados(): number { return this.remotos.size + (this.ws?.readyState === WebSocket.OPEN ? 1 : 0); }

  private meuNick = ''; private minhaCor = '#fff'; private minhaSala = '';
  private lista: HTMLElement | null = null;

  /** TAB (segurando) mostra quem está online na sala */
  private criarLista(): void {
    const el = document.createElement('div'); el.id = 'online'; el.hidden = true; document.body.append(el); this.lista = el;
    addEventListener('keydown', (e) => { if (e.key === 'Tab' && !digitando(e)) { e.preventDefault(); if (this.ws) { this.desenharLista(); el.hidden = false; } } });
    addEventListener('keyup', (e) => { if (e.key === 'Tab') el.hidden = true; });
    addEventListener('blur', () => { el.hidden = true; });
  }

  private desenharLista(): void {
    const el = this.lista; if (!el) return;
    const onde = (s: string) => ({ convento: 'Convento do Carmo', central: 'Central do Cidadão' } as Record<string, string>)[s] ?? 'Centro do Rio';
    const linha = (nick: string, cor: string, sala: string, eu: boolean) => {
      const li = document.createElement('li');
      const bola = document.createElement('i'); bola.style.background = cor;
      const n = document.createElement('b'); n.textContent = nick + (eu ? ' (você)' : '');
      const o = document.createElement('span'); o.textContent = onde(sala);
      li.append(bola, n, o); return li;
    };
    const titulo = document.createElement('h3'); titulo.textContent = `Sala ${this.sala} · ${this.remotos.size + 1} online`;
    const ul = document.createElement('ul');
    ul.append(linha(this.meuNick, this.minhaCor, this.minhaSala, true), ...[...this.remotos.values()].sort((a, b) => a.nick.localeCompare(b.nick)).map((r) => linha(r.nick, r.cor, r.sala, false)));
    const dica = document.createElement('small'); dica.textContent = 'Chame amigos com o link: ?sala=' + this.sala;
    el.replaceChildren(titulo, ul, dica);
  }

  conectar(nick: string, skin: string, sala: string, cor = '', titulo = ''): void {
    this.sala = sala;
    this.meuNick = nick; if (!this.lista) this.criarLista();
    if (this.ws) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${location.host}/mp?sala=${encodeURIComponent(this.sala)}&nick=${encodeURIComponent(nick)}&skin=${encodeURIComponent(skin)}&cor=${encodeURIComponent(cor)}&titulo=${encodeURIComponent(titulo)}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onmessage = (e) => this.receber(JSON.parse(String(e.data)));
    ws.onclose = () => {
      this.ws = null;
      for (const id of [...this.remotos.keys()]) this.remover(id);
      window.setTimeout(() => this.conectar(nick, skin, sala, cor, titulo), 3000);   // tenta de novo
    };
  }

  private receber(m: { t: string; id?: number; dx?: number; dz?: number; f?: number; vx?: number; vz?: number; nick?: string; cor?: string; p?: Estado; s?: string; e?: string; sala?: string; skin?: string; titulo?: string; outros?: { id: number; nick: string; cor: string; skin?: string; titulo?: string; estado: Estado | null }[] }): void {
    if (m.t === 'oi') {
      this.minhaCor = m.cor ?? this.minhaCor;
      for (const o of m.outros ?? []) { this.adicionar(o.id, o.nick, o.cor, o.skin, o.titulo); if (o.estado) this.atualizarEstado(o.id, o.estado, ''); }
      this.aoAvisar(`🌐 Sala ${m.sala}: ${this.remotos.size + 1} detetive(s) online`);
    } else if (m.t === 'entrou' && m.id) { this.adicionar(m.id, m.nick ?? '?', m.cor ?? '#fff', m.skin, m.titulo); this.aoAvisar(`👋 ${m.nick} entrou na sala`); }
    else if (m.t === 'saiu' && m.id) { const r = this.remotos.get(m.id); if (r) this.aoAvisar(`🚪 ${r.nick} saiu`); this.remover(m.id); }
    else if (m.t === 'pos' && m.id && m.p) this.atualizarEstado(m.id, m.p, m.s ?? '');
    else if (m.t === 'ev' && m.id) {
      const r = this.remotos.get(m.id); if (!r) return;
      if (m.e === 'pulo') r.marvin.pular(); else if (m.e === 'festa') r.marvin.comemorar();
      else if (m.e && m.e in MANOBRAS) { r.marvin.manobra(m.e as Manobra); r.marvin.manobraFeita = null; }
      if (ehGesto(m.e)) { r.marvin.gesto(m.e); this.balao(r.marvin.grupo, m.e); }
    } else if (m.t === 'acerto' && m.id) {
      // fui acertado: o jogo derruba o meu Marvin (corpo molenga)
      const r = this.remotos.get(m.id);
      this.aoSerAcertado(r?.nick ?? 'Alguém', m.dx ?? 0, m.dz ?? 0, m.f ?? 8);
    } else if (m.t === 'agarrar' && m.id) { this.carregadoPor = m.id; this.aoAvisar(`🙃 ${this.remotos.get(m.id)?.nick ?? 'Alguém'} te agarrou! Espaço pra escapar`); }
    else if (m.t === 'arremessar' && m.id) { if (this.carregadoPor === m.id) { this.carregadoPor = null; this.aoSerArremessado(m.vx ?? 0, m.vz ?? 0); } }
    else if (m.t === 'solto' && m.id) { if (this.carregando === m.id) { this.carregando = null; this.aoAvisar(`💨 ${this.remotos.get(m.id)?.nick ?? 'Ele'} escapou!`); } }
    else if (m.t === 'caiu' && m.id) this.derrubarRemoto(m.id, m.dx ?? 0, m.dz ?? 0);
    else if (m.t === 'cheia') this.aoAvisar('Sala cheia');
  }

  private adicionar(id: number, nick: string, cor: string, skin = 'classico', titulo = ''): void {
    if (this.remotos.has(id)) return;
    const marvin = new Marvin(this.loader, telaMuda, undefined, skin);
    const etiqueta = etiquetaNome(nick, cor, titulo); scene.add(etiqueta);
    const anel = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85 }));
    anel.rotation.x = -Math.PI / 2; scene.add(anel);
    marvin.grupo.visible = false;
    this.remotos.set(id, { id, nick, cor, marvin, etiqueta, anel, alvo: new THREE.Vector3(), rot: 0, ritmo: 0, abaixado: false, skate: 0, veic: 0, sala: '', visto: 0 });
  }

  private remover(id: number): void {
    if (this.carregando === id) this.carregando = null;
    if (this.carregadoPor === id) this.carregadoPor = null;
    const r = this.remotos.get(id); if (!r) return;
    scene.remove(r.marvin.grupo, r.etiqueta, r.anel);
    this.remotos.delete(id);
  }

  private atualizarEstado(id: number, p: Estado, sala: string): void {
    const r = this.remotos.get(id); if (!r) return;
    const primeira = r.visto === 0;
    r.alvo.set(p[0], 0, p[2]); r.rot = p[3]; r.ritmo = p[4]; r.abaixado = p[5] === 1; r.skate = Math.max(0, Math.floor(p[7] ?? 0)); r.sala = sala; r.visto = performance.now();
    if (primeira) { r.marvin.grupo.position.set(p[0], 0, p[2]); r.marvin.grupo.rotation.y = p[3]; }
  }

  /** mostra o emoji do gesto em cima de alguém */
  balao(alvo: THREE.Object3D, id: GestoId): void {
    const emoji = GESTOS.find((g) => g.id === id)?.emoji ?? '❓';
    let tex = texEmoji.get(emoji);
    if (!tex) {
      tex = ctex(128, 128, (g) => {
        g.fillStyle = '#fff'; g.strokeStyle = '#13233a'; g.lineWidth = 6;
        g.beginPath(); g.roundRect(8, 8, 112, 96, 28); g.moveTo(52, 104); g.lineTo(64, 122); g.lineTo(76, 104); g.fill(); g.stroke();
        g.font = '62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 58);
      });
      texEmoji.set(emoji, tex);
    }
    for (const b of baloes) if (b.alvo === alvo) b.t = 99;   // troca o balão anterior
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    s.renderOrder = 11; scene.add(s); baloes.push({ s, alvo, t: 0 });
  }

  /** agarrar amigo: quem eu estou carregando, e quem está me carregando (eu fico no colo dele até ser jogado ou escapar) */
  carregando: number | null = null;
  carregadoPor: number | null = null;
  aoSerArremessado: (vx: number, vz: number) => void = () => {};
  private mandar(m: object): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  agarrar(id: number): void { this.carregando = id; this.mandar({ t: 'agarrar', alvo: id }); }
  arremessar(vx: number, vz: number): void { if (this.carregando === null) return; this.mandar({ t: 'arremessar', alvo: this.carregando, vx, vz }); this.carregando = null; }
  escapar(): void { if (this.carregadoPor === null) return; this.mandar({ t: 'solto', alvo: this.carregadoPor }); this.carregadoPor = null; }
  /** posição e rumo de um jogador remoto (pra ficar no colo dele) */
  posicaoDe(id: number): { x: number; y: number; z: number; rot: number } | null {
    const r = this.remotos.get(id); if (!r) return null;
    const g = r.marvin.grupo; return { x: g.position.x, y: g.position.y, z: g.position.z, rot: g.rotation.y };
  }
  /** o jogo derruba o meu Marvin quando outro jogador me acerta com um objeto */
  aoSerAcertado: (quem: string, dx: number, dz: number, forca: number) => void = () => {};
  /** outros jogadores visíveis (pra objeto arremessado poder acertar) */
  amigos(): { id: number; nick: string; x: number; z: number }[] {
    return [...this.remotos.values()].filter((r) => r.marvin.grupo.visible && !r.queda).map((r) => ({ id: r.id, nick: r.nick, x: r.marvin.grupo.position.x, z: r.marvin.grupo.position.z }));
  }
  /** acertei um amigo: avisa o servidor e já mostra ele caindo aqui (sem esperar a rede) */
  acertar(id: number, dx: number, dz: number, forca: number): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'acerto', alvo: id, dx, dz, f: forca }));
    this.derrubarRemoto(id, dx, dz);
  }
  private derrubarRemoto(id: number, dx: number, dz: number): void {
    const r = this.remotos.get(id); if (!r || r.queda !== undefined) return;
    r.queda = 0; if (dx || dz) r.rot = Math.atan2(dx, dz);
  }

  evento(e: 'pulo' | 'festa' | Manobra | GestoId): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'ev', e })); }

  /** chamado todo quadro: envia meu estado e anima os outros */
  atualizar(dt: number, t: number, eu: THREE.Object3D, ritmo: number, abaixado: boolean, minhaSala: string, dentro: boolean, veiculo = 0): void {
    this.envio += dt; this.minhaSala = minhaSala;
    if (this.lista && !this.lista.hidden && t % 0.5 < dt) this.desenharLista();
    if (this.envio >= 1 / HZ && this.ws?.readyState === WebSocket.OPEN) {
      this.envio = 0;
      const p: Estado = [eu.position.x, 0, eu.position.z, eu.rotation.y, ritmo, abaixado ? 1 : 0, dentro ? 1 : 0, veiculo].map((v) => Math.round(v * 100) / 100) as Estado;
      const msg = JSON.stringify({ t: 'pos', p, s: minhaSala });
      if (msg !== this.ultimo || t % 1 < dt) { this.ws.send(msg); this.ultimo = msg; }   // parado: só um "estou aqui" por segundo
    }
    atualizarBaloes(dt);
    const k = Math.min(1, dt * 10);
    for (const r of this.remotos.values()) {
      const g = r.marvin.grupo;
      const visivel = r.visto > 0 && r.sala === minhaSala;
      g.visible = r.etiqueta.visible = r.anel.visible = visivel;
      if (!visivel) continue;
      if (g.position.distanceTo(new THREE.Vector3(r.alvo.x, g.position.y, r.alvo.z)) > 8) g.position.set(r.alvo.x, g.position.y, r.alvo.z);   // teleporte (porta, checkpoint)
      g.position.x += (r.alvo.x - g.position.x) * k; g.position.z += (r.alvo.z - g.position.z) * k;
      let dr = r.rot - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.rotation.y += dr * k;
      r.marvin.pisar(minhaSala ? 0 : this.alturaChao(g.position.x, g.position.z));
      if (r.veic !== r.skate) {   // prancha ou veículo dos outros jogadores
        r.veic = r.skate;
        const id = r.skate >= 2 ? ORDEM_VEICULOS[r.skate - 2] : undefined;
        r.marvin.trocarVeiculo(id ? modeloVeiculo(id) : null, id ? VEICULOS[id]?.pose : undefined, id ? VEICULOS[id]?.agacho : undefined);
      }
      if (r.marvin.skate !== r.skate > 0) r.marvin.skate = r.skate > 0;
      r.marvin.velVeiculo = r.marvin.skate ? r.ritmo * 9 : 0;
      r.marvin.abaixar(r.abaixado);
      r.marvin.animar(dt, t, r.ritmo);
      if (r.queda !== undefined) {   // caiu duro pra frente, fica no chão e levanta (o grupo gira em volta dos pés)
        r.queda += dt; const q = r.queda, deitado = Math.PI / 2 - 0.08;
        g.rotation.x = q < 0.35 ? deitado * (q / 0.35) ** 2 : q < 2.35 ? deitado : q < 2.85 ? deitado * (1 - (q - 2.35) / 0.5) : 0;
        if (q >= 2.85) { g.rotation.x = 0; r.queda = undefined; }
      }
      r.etiqueta.position.set(g.position.x, g.position.y + 2.3, g.position.z);
      r.anel.position.set(g.position.x, g.position.y + 0.04, g.position.z);
    }
  }
}
