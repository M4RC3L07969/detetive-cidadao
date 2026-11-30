// Tutorial da primeira partida, ANTES de valer pro ranking: conta a história em poucas telas e depois ensina
// fazendo (treino: cronômetro parado, sem perder vida, sem pontos). Cada passo só avança quando o jogador faz a ação.
// Dá pra pular a qualquer hora. Depois, na partida de verdade, as "dicas guiadas" acompanham o 1º caso sem pausar nada.

const CHAVE = 'dc_tutorial_ok';

export interface PassoTutorial {
  titulo: string;
  /** texto pro PC e pro celular (o controle muda) */
  pc: string;
  cel: string;
  /** true quando o jogador fez a ação; sem `feito`, o passo tem botão "Entendi" */
  feito?: () => boolean;
}

/** telas de abertura: quem é o Marvin, o que é o jogo, como se ganha */
const HISTORIA: { emoji: string; titulo: string; texto: string }[] = [
  { emoji: '🕵️', titulo: 'Você é o Marvin, detetive cidadão', texto: 'O Marvin trabalha na <b>Central do Cidadão</b>, no Centro do Rio. Pela Praça XV tem gente com um <b>direito desrespeitado</b>: criança sem escola, paciente sem remédio, trabalhador sem salário.' },
  { emoji: '🔎', titulo: 'Como funciona um caso', texto: '1. Fale com a pessoa marcada com <b>?</b> laranja.<br>2. Ouça as <b>testemunhas</b> e junte as <b>pistas</b> no caderno.<br>3. Aponte <b>qual direito</b> foi desrespeitado.<br>4. Leve o caso a <b>quem resolve</b> (Central do Cidadão, Defensoria…).' },
  { emoji: '🏆', titulo: 'Ranking', texto: 'Cada caso resolvido dá <b>pontos</b>. Acertar de primeira faz <b>combo</b>, terminar rápido e sem perder as <b>3 vidas</b> dá bônus. Sua pontuação vai pro <b>Top 10</b>.<br><b>O cronômetro só começa depois do tutorial.</b>' },
  { emoji: '🧠', titulo: 'Habilidades', texto: 'Casos resolvidos dão <b>pontos de saber</b>. Gaste no <b>📱 → Habilidades</b>: Olhar Atento, Lábia, Faro, Fôlego, Casca Grossa… Cada uma ajuda de um jeito. Moedas compram roupas na <b>loja</b>.' },
];

interface Opcoes {
  /** mostra as telas de história antes */
  historia?: boolean;
  /** pausa o jogo enquanto as telas de história estão abertas */
  aoPausar?: (p: boolean) => void;
  /** acabou (concluiu ou pulou) */
  aoTerminar?: (concluiu: boolean) => void;
  /** rótulo do contador ("Tutorial", "Dica") e mensagem final */
  rotulo?: string;
  final?: string;
  /** dica guiada: não tem botão Pular nem grava "já viu" */
  guia?: boolean;
}

export class Tutorial {
  private caixa: HTMLDivElement;
  private i = -1;
  private passos: PassoTutorial[] = [];
  private espera = 0;
  private op: Opcoes = {};
  ativo = false;

  constructor(id = 'tutorial') {
    this.caixa = document.createElement('div');
    this.caixa.id = id; this.caixa.className = 'tutorial'; this.caixa.hidden = true;
    this.caixa.setAttribute('role', 'dialog'); this.caixa.setAttribute('aria-live', 'polite');
    document.body.append(this.caixa);
  }

  /** testes automáticos (navigator.webdriver) não veem o tutorial: ele travaria os testes */
  static jaViu(): boolean { if (navigator.webdriver) return true; try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } }
  static esquecer(): void { try { localStorage.removeItem(CHAVE); } catch { /* */ } }

  private get celular(): boolean { return matchMedia('(pointer: coarse)').matches; }

  iniciar(passos: PassoTutorial[], op: Opcoes = {}): void {
    this.passos = passos; this.op = op; this.ativo = true;
    if (op.historia) { op.aoPausar?.(true); this.historia(0); } else this.ir(0);
  }

  private historia(k: number): void {
    const h = HISTORIA[k];
    if (!h) { this.op.aoPausar?.(false); this.ir(0); return; }
    this.caixa.className = 'tutorial tut-historia'; this.caixa.hidden = false;
    this.caixa.innerHTML = `<div class="tut-card">
      <div class="tut-emoji">${h.emoji}</div>
      <h3>${h.titulo}</h3><p>${h.texto}</p>
      <div class="tut-pontos">${HISTORIA.map((_, j) => `<i class="${j === k ? 'on' : ''}"></i>`).join('')}</div>
      <div class="tut-botoes"><button type="button" class="tut-pular">Pular tutorial e jogar</button><button type="button" class="tut-ok">${k < HISTORIA.length - 1 ? 'Próximo →' : 'Treinar os controles →'}</button></div>
    </div>`;
    this.caixa.querySelector<HTMLButtonElement>('.tut-ok')!.onclick = () => this.historia(k + 1);
    this.caixa.querySelector<HTMLButtonElement>('.tut-pular')!.onclick = () => this.fim(false);
    this.caixa.querySelector<HTMLButtonElement>('.tut-ok')!.focus();
  }

  private ir(i: number): void {
    this.i = i; this.espera = 0.6;   // um respiro antes de checar (não pula passo sem o jogador ler)
    const p = this.passos[i];
    if (!p) { this.fim(true); return; }
    this.caixa.className = 'tutorial tut-passo'; this.caixa.hidden = false;
    const pular = this.op.guia ? '<button type="button" class="tut-pular">Ocultar dicas</button>' : '<button type="button" class="tut-pular">Pular tutorial</button>';
    this.caixa.innerHTML = `<div class="tut-card">
      <small>${this.op.rotulo ?? 'Treino · não conta no ranking'} · ${i + 1} de ${this.passos.length}</small>
      <h3>${p.titulo}</h3><p>${this.celular ? p.cel : p.pc}</p>
      <div class="tut-botoes">${pular}${p.feito ? '' : '<button type="button" class="tut-ok">Entendi</button>'}</div>
    </div>`;
    this.caixa.querySelector<HTMLButtonElement>('.tut-pular')!.onclick = () => this.fim(false);
    const ok = this.caixa.querySelector<HTMLButtonElement>('.tut-ok'); if (ok) ok.onclick = () => this.ir(i + 1);
  }

  /** chamado todo quadro pelo jogo */
  atualizar(dt: number): void {
    if (!this.ativo || this.i < 0) return;
    const p = this.passos[this.i]; if (!p?.feito) return;
    if ((this.espera -= dt) > 0) return;
    if (p.feito()) {
      this.caixa.querySelector('.tut-card')?.classList.add('tut-feito');
      const prox = this.i + 1;
      this.i = -1;   // trava até o próximo passo aparecer
      setTimeout(() => { if (this.ativo) this.ir(prox); }, 700);
    }
  }

  private fim(concluiu: boolean): void {
    this.ativo = false; this.i = -1; this.op.aoPausar?.(false);
    if (!this.op.guia) try { localStorage.setItem(CHAVE, '1'); } catch { /* sem storage */ }
    this.op.aoTerminar?.(concluiu);
    if (!concluiu || !this.op.final) { this.caixa.hidden = true; return; }
    this.caixa.className = 'tutorial tut-passo';
    this.caixa.innerHTML = `<div class="tut-card tut-feito">${this.op.final}</div>`;
    setTimeout(() => { if (!this.ativo) this.caixa.hidden = true; }, 5000);
  }
}
