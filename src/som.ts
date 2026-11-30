// Sons sintetizados no navegador (Web Audio): sem arquivo externo, o jogo continua autocontido.
// Sino do VLT: "dlim-dlim" metálico, com volume pela distância e lado (esquerda/direita) pela posição.

export class Som {
  private ctx: AudioContext | null = null;
  private mestre: GainNode | null = null;
  ligado = true;
  /** volume geral 0..1 (ajustes) */
  private vol = 0.7;
  /** quantas vezes o sino tocou (pra testes) */
  toques = 0;

  /** precisa ser chamado num clique/toque (regra dos navegadores pra liberar áudio) */
  liberar(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.mestre = this.ctx.createGain();
    this.mestre.gain.value = this.ligado ? this.vol : 0;
    this.mestre.connect(this.ctx.destination);
  }

  get volume(): number { return this.vol; }
  /** volume 0..1 e mudo vindos dos ajustes */
  configurar(volume: number, mudo: boolean): void { this.vol = Math.max(0, Math.min(1, volume)); this.ligado = !mudo; this.aplicar(); }
  private aplicar(): void { if (this.mestre) this.mestre.gain.value = this.ligado ? this.vol : 0; }
  /** bipe curto pra testar o volume */
  bipe(): void {
    const ctx = this.ctx, mestre = this.mestre; if (!ctx || !mestre || !this.ligado) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(mestre); o.start(t); o.stop(t + 0.2);
  }

  alternar(): boolean {
    this.ligado = !this.ligado;
    this.aplicar();
    return this.ligado;
  }

  /**
   * sino do VLT: duas batidas.
   * @param volume 0..1 (perto = alto)
   * @param lado -1 (esquerda) .. 1 (direita)
   */
  sinoVlt(volume: number, lado: number): void {
    const ctx = this.ctx, mestre = this.mestre;
    if (!ctx || !mestre || !this.ligado || volume <= 0.01) return;
    this.toques++;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, lado));
    pan.connect(mestre);
    const t0 = ctx.currentTime + 0.02;
    for (const atraso of [0, 0.32]) this.batida(t0 + atraso, volume, pan);
  }

  /** uma batida de sino: parciais inarmônicas (timbre metálico) + "toc" do martelo */
  private batida(t: number, volume: number, saida: AudioNode): void {
    const ctx = this.ctx!;
    const base = 1180;
    const parciais: [number, number, number][] = [   // [razão de frequência, amplitude, duração]
      [1, 1, 1.4], [2.32, 0.55, 0.9], [3.95, 0.32, 0.6], [5.6, 0.18, 0.4], [0.5, 0.25, 1.6],
    ];
    for (const [r, amp, dur] of parciais) {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = base * r;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.22 * amp * volume), t + 0.004);   // rampa exponencial não aceita alvo 0 (volume zerado)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(saida);
      osc.start(t); osc.stop(t + dur + 0.05);
    }
    // "toc": ruído curtinho filtrado
    const n = Math.floor(ctx.sampleRate * 0.03), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 3000; g.gain.value = 0.15 * volume;
    src.connect(f).connect(g).connect(saida); src.start(t);
  }

  // ---------------------------------------------------------------- sons fofos (pegada Wobbly Life)
  private tom(freqs: [number, number], dur: number, vol: number, tipo: OscillatorType = 'sine', atraso = 0): void {
    const ctx = this.ctx, mestre = this.mestre; if (!ctx || !mestre || !this.ligado) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + atraso;
    o.type = tipo; o.frequency.setValueAtTime(freqs[0], t); o.frequency.exponentialRampToValueAtTime(freqs[1], t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(mestre); o.start(t); o.stop(t + dur + 0.02);
  }
  /** "pof": tombo no chão (grave abafado + chiadinho) */
  pof(forca = 1): void {
    this.tom([180, 50], 0.22, 0.4 * forca, 'sine');
    const ctx = this.ctx, mestre = this.mestre; if (!ctx || !mestre || !this.ligado) return;
    const n = Math.floor(ctx.sampleRate * 0.12), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.35 * forca;
    src.connect(f).connect(g).connect(mestre); src.start();
  }
  /** "boing": mola (pulo, objeto quicando) */
  boing(vol = 0.25): void { this.tom([220, 660], 0.18, vol, 'triangle'); this.tom([660, 330], 0.12, vol * 0.5, 'triangle', 0.15); }
  /** "plim": presente, moeda */
  plim(): void { this.tom([1320, 1320], 0.25, 0.18, 'sine'); this.tom([1760, 1760], 0.35, 0.15, 'sine', 0.08); }
  /** "vupt": arremesso */
  vupt(): void { this.tom([300, 900], 0.12, 0.15, 'sawtooth'); }
  /** fala inventada (sons sem sentido) com sílabas de tom aleatório; `tom` 0.6 grave .. 1.6 fino */
  tagarelar(silabas = 6, tom = 1): void {
    for (let i = 0; i < silabas; i++) {
      const f = (220 + Math.random() * 180) * tom;
      this.tom([f, f * (0.8 + Math.random() * 0.5)], 0.09, 0.12, 'square', i * 0.11);
    }
  }
  /** batida de surdo + tamborim (bloco de carnaval) */
  batucada(vol = 0.5): void {
    this.tom([110, 45], 0.3, 0.5 * vol, 'sine');
    for (const a of [0.15, 0.3, 0.375]) this.tom([900, 700], 0.05, 0.12 * vol, 'square', a);
  }
}
