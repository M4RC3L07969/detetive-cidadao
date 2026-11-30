// História em capítulos, com personagens fixos: a Coordenadora mentora, o rival e o vilão.
// Cada capítulo abre com uma cena curta (falas uma de cada vez) e fecha quando os casos dele são resolvidos.

export type PersonagemId = 'helena' | 'teo' | 'barao' | 'marvin';
export const PERSONAGENS: Record<PersonagemId, { nome: string; emoji: string; papel: string; cor: string }> = {
  helena: { nome: 'Dra. Helena', emoji: '👩‍⚖️', papel: 'Coordenadora e sua mentora na Central do Cidadão', cor: '#13233a' },
  teo: { nome: 'Téo', emoji: '🧢', papel: 'Detetive mirim rival: quer resolver tudo antes de você', cor: '#d64545' },
  barao: { nome: 'Barão do Descaso', emoji: '🎩', papel: 'O vilão: acha que as regras não valem pra ele', cor: '#5b2a86' },
  marvin: { nome: 'Marvin', emoji: '🧔', papel: 'Você! O detetive da Central do Cidadão', cor: '#1d8fe0' },
};

export interface Fala { quem: PersonagemId; txt: string }
export interface Capitulo { n: number; titulo: string; abre: Fala[]; casos: string[] }

export const CAPITULOS: Capitulo[] = [
  {
    n: 1, titulo: 'O Convento', casos: ['proc', 'info'],
    abre: [
      { quem: 'helena', txt: 'Marvin! Que bom que chegou. A Central do Cidadão cuida para que o próprio Estado do Rio respeite a lei, em benefício da sociedade.' },
      { quem: 'helena', txt: 'Quando o erro for de um órgão do Estado, traga o caso pra recepção da Central: a gente orienta a correção ou faz um acordo na Câmara de Acordos, sem precisar de processo. Se o erro for de um particular, o caminho é a Defensoria ou o Ministério Público.' },
      { quem: 'helena', txt: 'Um detetive cidadão não chuta resposta: conversa com as pessoas, anota as pistas no caderno e só depois aponta o direito.' },
      { quem: 'teo', txt: 'Ah, o detetive novo... Eu sou o Téo. Aposto que resolvo os casos do Centro antes de você!' },
    ],
  },
  {
    n: 2, titulo: 'A Praça XV', casos: ['paco', 'censura', 'arco', 'barcas', 'gratuidade', 'ato'],
    abre: [
      { quem: 'helena', txt: 'Muito bem! Agora o Centro: o Paço Imperial (por fora e por dentro), o Arco do Teles, a estação das Barcas e a praça.' },
      { quem: 'teo', txt: 'Já tô indo pro Paço. Te vejo lá... se você chegar.' },
      { quem: 'helena', txt: 'Atenção: estão dizendo que tem alguém por trás de tudo isso. Um tal de Barão do Descaso.' },
    ],
  },
  {
    n: 3, titulo: 'As Ruas do Centro', casos: ['loja', 'terreiro', 'preso', 'escola', 'imigrante'],
    abre: [
      { quem: 'helena', txt: 'Agora as ruas: a loja do Ouvidor, o terreiro, a delegacia, a Escola Estadual e o Posto de Saúde. Entre nos prédios!' },
      { quem: 'teo', txt: 'Escola e posto de saúde? Esses eu conheço bem. Mas vou deixar você tentar.' },
    ],
  },
  {
    n: 4, titulo: 'Do Outro Lado da Baía', casos: ['praia', 'baia', 'transporte'],
    abre: [
      { quem: 'helena', txt: 'O Barão também anda por Niterói. Pegue a barca na estação da Praça XV: o portão de embarque fica lá dentro.' },
      { quem: 'teo', txt: 'Niterói! Lá tem o MAC, aquele museu que parece disco voador. Bora!' },
    ],
  },
  {
    n: 5, titulo: 'A Noite do Centro', casos: ['calcada', 'barao'],
    abre: [
      { quem: 'barao', txt: 'Hahaha! Detetive? Aqui no Centro quem manda sou eu. Regras são para os outros.' },
      { quem: 'helena', txt: 'Ele age de noite, Marvin. Quando os postes acenderem, aparecem casos novos. E o Barão vai estar na Praça XV.' },
      { quem: 'teo', txt: 'Tá... eu admito que sozinho não dá. Bora juntos pegar esse Barão?' },
    ],
  },
];

export const FALA_FINAL: Fala[] = [
  { quem: 'barao', txt: 'Nãããão! Tiraram minhas grades... A praça é mesmo de todo mundo.' },
  { quem: 'teo', txt: 'Valeu, Marvin. Você é um detetive de verdade.' },
  { quem: 'helena', txt: 'A Constituição só vale quando alguém defende. Hoje esse alguém foi você. Parabéns, Guardião!' },
];

/** frases do rival quando o jogador erra ou acerta */
export const PROVOCACOES_TEO = ['🧢 Téo: Essa eu acertava de olho fechado!', '🧢 Téo: Volta no caderno, detetive...', '🧢 Téo: Tô na sua frente, hein!'];
export const ELOGIOS_TEO = ['🧢 Téo: Tá, essa foi boa.', '🧢 Téo: Hmm... não é que você é rápido?'];

/** cena: mostra as falas uma de cada vez dentro do cartão e chama `fim` no final */
export function mostrarCena(card: HTMLElement, titulo: string, falas: Fala[], fim: () => void): void {
  let i = 0;
  const passo = () => {
    const f = falas[i]!, p = PERSONAGENS[f.quem];
    card.innerHTML = `<span class="tag">${titulo}</span>
      <div class="cena"><div class="retrato" style="--cor:${p.cor}" aria-hidden="true">${p.emoji}</div>
      <div><b class="quem">${p.nome}</b><p class="fala"></p></div></div>
      <button class="go">${i < falas.length - 1 ? 'Continuar ▶' : 'Bora!'}</button>`;
    card.querySelector('.fala')!.textContent = f.txt;
    const b = card.querySelector<HTMLButtonElement>('.go')!;
    b.onclick = () => { i++; if (i < falas.length) passo(); else fim(); };
    b.focus();
  };
  passo();
}
