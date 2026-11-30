// Desafios: missões paralelas à história (skate e cidade). Painel embaixo da missão; cada um dá XP.
export interface Desafio { id: string; txt: string; xp: number; ok: () => boolean; prog?: () => string }

export class Desafios {
  private feitos = new Set<string>();
  private el: HTMLElement;
  private aberto = false;

  constructor(private lista: Desafio[], private aoCumprir: (d: Desafio) => void) {
    this.el = document.createElement('div'); this.el.id = 'desafios'; this.el.hidden = true;
    this.el.addEventListener('click', () => { this.aberto = !this.aberto; this.el.classList.toggle('aberto', this.aberto); this.desenhar(); });
    this.el.title = 'Clique para ver todos os desafios';
    (document.getElementById('ladoDireito') ?? document.body).append(this.el);
  }

  mostrar(sim: boolean): void { this.el.hidden = !sim; this.desenhar(); }
  get total(): number { return this.feitos.size; }
  /** ids já cumpridos (pra salvar a partida) */
  get cumpridos(): string[] { return [...this.feitos]; }
  /** volta os desafios de uma partida salva, sem dar XP de novo */
  restaurar(ids: string[]): void { for (const id of ids) this.feitos.add(id); this.desenhar(); }

  /** todos, com situação (pra tela de missões do celular) */
  linhas(): { txt: string; ok: boolean; prog?: string; premio: string }[] {
    return this.lista.map((d) => { const ok = this.feitos.has(d.id); return { txt: d.txt, ok, prog: ok ? undefined : d.prog?.(), premio: `+${d.xp} XP` }; });
  }

  /** checa (chamar algumas vezes por segundo) */
  atualizar(): void {
    let mudou = false;
    for (const d of this.lista) if (!this.feitos.has(d.id) && d.ok()) { this.feitos.add(d.id); this.aoCumprir(d); mudou = true; }
    if (mudou || !this.el.hidden) this.desenhar();
  }

  private desenhar(): void {
    const pend = this.lista.filter((d) => !this.feitos.has(d.id));
    const mostra = this.aberto ? this.lista : pend.slice(0, 2);
    const h = document.createElement('div'); h.className = 'dtit';
    h.innerHTML = `<span class="qicone" aria-hidden="true">🏅</span><small>Desafios</small><b>${this.feitos.size}/${this.lista.length}</b><span aria-hidden="true">${this.aberto ? '▴' : '▾'}</span>`;
    const barra = document.createElement('div'); barra.className = 'dbarra';
    barra.innerHTML = `<i style="width:${(this.feitos.size / this.lista.length) * 100}%"></i>`;
    const ul = document.createElement('ul');
    for (const d of mostra) {
      const li = document.createElement('li'), ok = this.feitos.has(d.id);
      li.className = ok ? 'ok' : '';
      const marca = document.createElement('span'); marca.className = 'dmarca'; marca.textContent = ok ? '✓' : '';
      const txt = document.createElement('span'); txt.textContent = d.txt;
      li.append(marca, txt);
      if (!ok && d.prog) { const pr = document.createElement('em'); pr.textContent = d.prog(); li.append(pr); }
      const xp = document.createElement('b'); xp.textContent = `+${d.xp}`; li.append(xp);
      ul.append(li);
    }
    if (!pend.length) { const li = document.createElement('li'); li.textContent = '🏆 Todos os desafios feitos!'; ul.append(li); }
    this.el.replaceChildren(h, barra, ul);
  }
}
