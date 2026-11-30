// Tela de carregamento: progresso real em bytes de cada modelo, dicas girando.
import { DICAS } from './dados';

const el = (id: string) => document.getElementById(id) as HTMLElement;

export class TelaCarregamento {
  private carregado = new Map<string, number>();
  private total: Map<string, number>;
  private faltam: number;
  private dica = Math.floor(Math.random() * DICAS.length);
  private timerDica: number;

  /** @param tamanhos bytes estimados de cada item (corrigidos quando o servidor informa) */
  constructor(tamanhos: Record<string, number>, private aoTerminar: () => void) {
    this.total = new Map(Object.entries(tamanhos));
    this.faltam = this.total.size;
    this.mostrarDica();
    this.timerDica = window.setInterval(() => this.mostrarDica(), 3200);
  }

  progresso(item: string, e?: ProgressEvent): void {
    if (e?.lengthComputable) this.total.set(item, e.total);
    this.carregado.set(item, e ? e.loaded : this.total.get(item) ?? 0);
    let t = 0, l = 0;
    for (const [k, v] of this.total) { t += v; l += Math.min(v, this.carregado.get(k) ?? 0); }
    const pc = Math.min(100, Math.round((l / t) * 100));
    el('ldfill').style.width = `${pc}%`;
    el('ldtxt').textContent = `${pc < 60 ? 'Montando o Centro do Rio…' : pc < 100 ? 'Acordando o Marvin…' : 'Pronto!'} ${pc}%`;
  }

  pronto(item: string): void {
    this.progresso(item);
    if (--this.faltam > 0) return;
    clearInterval(this.timerDica);
    setTimeout(() => { el('loading').classList.add('done'); this.aoTerminar(); }, 350);
  }

  falhou(item: string, erro: unknown): void {
    console.error(`Falha ao carregar ${item}`, erro);
    el('ldtip').textContent = `Não deu pra carregar ${item}. Seguindo com a versão simples.`;
    this.pronto(item);
  }

  private mostrarDica(): void {
    const d = el('ldtip');
    d.style.opacity = '0';
    setTimeout(() => { d.textContent = DICAS[this.dica++ % DICAS.length] ?? ''; d.style.opacity = '.85'; }, 300);
  }
}
