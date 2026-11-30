// Teclado, joystick de toque e câmera (arrastar, botões ⟲ ⟳, roda do mouse).
import { canvas } from './motor';
import { digitando } from './digitando';

/** inclinação equivalente à câmera original (altura = 0,72 x distância) */
export const PITCH_PADRAO = Math.atan(0.72);

export class Controles {
  /** ângulo da câmera em volta do jogador */
  yaw = 0;
  distancia = 7;
  /** câmera em primeira pessoa (olhos do Marvin) */
  primeiraPessoa = false;
  /** olhar pra cima/baixo em 1ª pessoa (rad, + = cima) */
  olharV = 0;
  /** inclinação da câmera (rad): 0 = na altura do jogador, maior = mais de cima */
  pitch = PITCH_PADRAO;
  /** computador com mouse: esconde joystick e usa o mouse pra câmera */
  readonly pc = matchMedia('(hover: hover) and (pointer: fine)').matches;
  /** o jogo diz se pode prender o mouse agora (não pode com menu/caso aberto) */
  podeTravar: () => boolean = () => true;
  get travado(): boolean { return document.pointerLockElement === canvas; }
  private teclas = new Set<string>();
  private joy = { x: 0, y: 0 };
  /** multiplica a velocidade de girar a câmera (ajustes) */
  sensibilidade = 1;
  /** -1 inverte o eixo da câmera (ajustes) */
  invX = 1;
  invY = 1;
  private giro = 0;

  constructor() {
    addEventListener('keydown', (e) => {
      if (digitando(e)) return;
      this.teclas.add(e.key.toLowerCase());
      if (e.key === ' ') { e.preventDefault(); if (!e.repeat) this.aoPular?.(); }
    });
    addEventListener('keyup', (e) => this.teclas.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.teclas.clear());
    this.joystick();
    this.botoesAcao();
    this.camera();
  }

  tecla(k: string): boolean { return this.teclas.has(k); }

  /** chamado no Espaço ou no botão ⤒ */
  aoPular: (() => void) | null = null;
  private abaixarToque = false;
  private subirToque = false;
  /** Espaço ou o botão ↑ segurado (avião/helicóptero sobem; o pulo continua no toque) */
  get subindo(): boolean { return this.tecla(' ') || this.subirToque; }
  /** Ctrl ou C (Ctrl+W fecha a aba no navegador; C é o jeito seguro), ou o botão ⤓ segurado */
  /** joystick empurrado até a borda: corre (no celular não tem Shift) */
  private corridaToque = false;
  /** Shift, ou joystick todo pra frente */
  get correndo(): boolean { return this.tecla('shift') || this.corridaToque; }
  get abaixado(): boolean { return this.tecla('control') || this.tecla('c') || this.abaixarToque; }

  /** direção pedida pelo jogador (x lateral, z frente/trás), sem normalizar */
  direcao(): { x: number; z: number } {
    let x = this.joy.x, z = this.joy.y;
    if (this.tecla('a') || this.tecla('arrowleft')) x -= 1;
    if (this.tecla('d') || this.tecla('arrowright')) x += 1;
    if (this.tecla('w') || this.tecla('arrowup')) z -= 1;
    if (this.tecla('s') || this.tecla('arrowdown')) z += 1;
    return { x, z };
  }

  atualizar(dt: number): void {
    this.yaw += this.giro * 1.8 * dt;
    if (this.tecla('q')) this.yaw += 1.8 * dt;
    if (this.tecla('r')) this.yaw -= 1.8 * dt;
  }

  private joystick(): void {
    const joy = document.getElementById('joy')!, knob = document.getElementById('knob')!;
    let id: number | null = null;
    const mover = (e: PointerEvent) => {
      const r = joy.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy), m = 50;
      if (d > m) { dx = (dx / d) * m; dy = (dy / d) * m; }
      this.joy = { x: dx / m, y: dy / m };
      // histerese: passa a correr quando o botão chega na borda (≥ 92%) e só pára de correr abaixo de 80%
      const f = Math.min(d, m) / m; this.corridaToque = f >= (this.corridaToque ? 0.8 : 0.92);
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    joy.addEventListener('pointerdown', (e) => { id = e.pointerId; joy.setPointerCapture(id); mover(e); });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === id) mover(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      joy.addEventListener(t, () => { id = null; this.joy = { x: 0, y: 0 }; this.corridaToque = false; knob.style.transform = ''; });
    }
  }

  private botoesAcao(): void {
    const pulo = document.getElementById('bjump'), agacha = document.getElementById('bcrouch');
    pulo?.addEventListener('pointerdown', (e) => { e.preventDefault(); this.subirToque = true; pulo.setPointerCapture(e.pointerId); this.aoPular?.(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pulo?.addEventListener(t, () => { this.subirToque = false; });
    if (agacha) {
      agacha.addEventListener('pointerdown', (e) => { this.abaixarToque = true; agacha.setPointerCapture(e.pointerId); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) agacha.addEventListener(t, () => { this.abaixarToque = false; });
    }
  }

  private camera(): void {
    // PC: clique prende o mouse; mexer gira (lados) e inclina (cima/baixo); Esc solta
    if (this.pc) {
      canvas.addEventListener('click', () => { if (!this.travado && this.podeTravar()) void canvas.requestPointerLock(); });
      addEventListener('mousemove', (e) => {
        if (!this.travado) return;
        this.yaw -= e.movementX * 0.0025 * this.sensibilidade * this.invX;
        if (this.primeiraPessoa) this.olharV = Math.max(-1.2, Math.min(1.2, this.olharV - e.movementY * 0.002 * this.sensibilidade * this.invY));
        else this.pitch = Math.max(0.08, Math.min(1.3, this.pitch + e.movementY * 0.002 * this.invY));
      });
    }
    // toque (ou mouse sem trava): arrastar gira a câmera
    let id: number | null = null, ultimoX = 0, ultimoY = 0;
    canvas.addEventListener('pointerdown', (e) => { if (this.travado) return; id = e.pointerId; ultimoX = e.clientX; ultimoY = e.clientY; canvas.setPointerCapture(id); });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      this.yaw -= (e.clientX - ultimoX) * 0.008 * this.sensibilidade * this.invX; ultimoX = e.clientX;
      // em 1ª pessoa, arrastar pra cima/baixo também olha pra cima/baixo
      if (this.primeiraPessoa) this.olharV = Math.max(-1.2, Math.min(1.2, this.olharV + (e.clientY - ultimoY) * 0.006 * this.sensibilidade * this.invY));
      ultimoY = e.clientY;
    });
    for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, (e) => { if (e.pointerId === id) id = null; });
    canvas.addEventListener('wheel', (e) => { this.distancia = Math.max(3, Math.min(16, this.distancia + e.deltaY * 0.01)); e.preventDefault(); }, { passive: false });
    for (const [elId, d] of [['rl', 1], ['rr', -1]] as const) {
      const b = document.getElementById(elId)!;
      b.addEventListener('pointerdown', (e) => { this.giro = d; b.setPointerCapture(e.pointerId); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, () => { this.giro = 0; });
    }
  }
}
