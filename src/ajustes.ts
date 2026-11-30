// Ajustes do jogador (ficam no navegador): controles invertidos pra canhoto, volume, mudo e sensibilidade da câmera.
export interface ValoresAjustes { canhoto: boolean; volume: number; mudo: boolean; sensibilidade: number; /** câmera: inverter eixo horizontal / vertical */ inverterX: boolean; inverterY: boolean; /** GPS fala as instruções da rota (TTS) */ vozGps: boolean; /** sino do VLT */ somVlt: boolean }
const CHAVE = 'dc_ajustes';
const PADRAO: ValoresAjustes = { canhoto: false, volume: 0.7, mudo: false, sensibilidade: 1, inverterX: false, inverterY: false, vozGps: false, somVlt: true };

export class Ajustes {
  v: ValoresAjustes = { ...PADRAO };
  /** aplica no jogo (som, posição dos botões…) */
  aoMudar: (v: ValoresAjustes) => void = () => {};
  constructor() { try { this.v = { ...PADRAO, ...(JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<ValoresAjustes>) }; } catch { /* sem storage */ } }
  mudar(parcial: Partial<ValoresAjustes>): void {
    this.v = { ...this.v, ...parcial };
    try { localStorage.setItem(CHAVE, JSON.stringify(this.v)); } catch { /* */ }
    this.aplicar();
  }
  aplicar(): void { document.body.classList.toggle('canhoto', this.v.canhoto); this.aoMudar(this.v); }
}
