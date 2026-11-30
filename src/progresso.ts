// Progresso que fica guardado no navegador entre partidas: moedas, itens da lojinha, o que está vestido,
// habilidades aprendidas e conquistas (pra destravar itens raros). Só moeda do jogo, nada de dinheiro de verdade.
import type { EstadoDiarias } from './diarias';

export type Slot = 'skin' | 'roupa' | 'calca' | 'calcado' | 'chapeu' | 'rosto' | 'skate' | 'veiculo' | 'movel' | 'rastro' | 'cor' | 'titulo' | 'gesto';
export type HabId = 'olhar' | 'labia' | 'turbo' | 'faro' | 'folego' | 'reflexo' | 'casca' | 'braco';
export type Conquista = 'art5' | 'paginas' | 'noite' | 'habilidades' | 'barao';

export interface Item {
  id: string; slot: Slot; nome: string; emoji: string;
  /** preço em moedas; null = raro, só se ganha com a conquista */
  preco: number | null;
  /** cor (bonés, óculos, skate, nome) ou valor do item (id da skin, texto do título, id do gesto, tipo de rastro) */
  valor: string | number;
  raro?: Conquista;
  /** frase curta pra prévia */
  desc?: string;
  /** só se acha numa caixa-surpresa espalhada pela cidade */
  presente?: boolean;
}

export const CONQUISTAS: Record<Conquista, string> = {
  art5: 'Resolva todos os casos do art. 5º',
  paginas: 'Junte todas as páginas da CF numa partida',
  noite: 'Resolva todos os casos da noite',
  habilidades: 'Aprenda todas as habilidades',
  barao: 'Derrote o Barão do Descaso',
};

/** casos que são do art. 5º (para a conquista) */
export const CASOS_ART5 = ['info', 'barcas', 'ato', 'terreiro', 'preso', 'barao'];

export const ITENS: Item[] = [
  // skins (o id da skin em skins.ts) — trocam as partes azuis do Marvin
  { id: 'skin:classico', slot: 'skin', nome: 'Clássico', emoji: '⚫', preco: 0, valor: 'classico', desc: 'A camiseta preta de sempre do Marvin.' },
  { id: 'skin:autismo', slot: 'skin', nome: 'Neurodiversidade ∞', emoji: '♾️', preco: 0, valor: 'autismo', desc: 'Cores do infinito arco-íris do autismo e da neurodiversidade. Grátis para todos!' },
  { id: 'skin:esmeralda', slot: 'skin', nome: 'Esmeralda', emoji: '🟢', preco: 60, valor: 'esmeralda', desc: 'Verde das matas da Tijuca.' },
  { id: 'skin:rubi', slot: 'skin', nome: 'Rubi', emoji: '🔴', preco: 60, valor: 'rubi', desc: 'Vermelho de detetive apaixonado por justiça.' },
  { id: 'skin:limao', slot: 'skin', nome: 'Limonada', emoji: '🍋', preco: 70, valor: 'limao', desc: 'Amarelo-limão de picolé na praia.' },
  { id: 'skin:menta', slot: 'skin', nome: 'Menta', emoji: '🌿', preco: 70, valor: 'menta', desc: 'Fresquinho como bala de hortelã.' },
  { id: 'skin:ametista', slot: 'skin', nome: 'Ametista', emoji: '🟣', preco: 80, valor: 'ametista', desc: 'Pedra preciosa brasileira.' },
  { id: 'skin:flamingo', slot: 'skin', nome: 'Flamingo', emoji: '🩷', preco: 80, valor: 'flamingo', desc: 'Rosa chiclete.' },
  { id: 'skin:algodao', slot: 'skin', nome: 'Algodão-Doce', emoji: '🍭', preco: 90, valor: 'algodao', desc: 'Lilás clarinho de festa junina.' },
  { id: 'skin:lava', slot: 'skin', nome: 'Lava', emoji: '🌋', preco: 110, valor: 'lava', desc: 'Laranja incandescente.' },
  { id: 'skin:cafe', slot: 'skin', nome: 'Cafezinho', emoji: '☕', preco: 90, valor: 'cafe', desc: 'Marrom de cafezinho do Centro.' },
  { id: 'skin:noite', slot: 'skin', nome: 'Noite', emoji: '🌑', preco: 100, valor: 'noite', desc: 'Discreto para investigar de madrugada.' },
  { id: 'skin:galaxia', slot: 'skin', nome: 'Galáxia', emoji: '🌌', preco: 140, valor: 'galaxia', desc: 'Roxo profundo do espaço.' },
  { id: 'skin:ouro', slot: 'skin', nome: 'Ouro', emoji: '🟡', preco: 150, valor: 'ouro', desc: 'Brilho de campeão.' },
  { id: 'skin:guardiao', slot: 'skin', nome: 'Guardião do Art. 5º', emoji: '💠', preco: null, valor: 'guardiao', raro: 'art5', desc: 'Só para quem domina os direitos fundamentais.' },
  // roupas (peças no corpo, "tipo:cor")
  { id: 'roupa:capa', slot: 'roupa', nome: 'Capa de Herói', emoji: '🦸', preco: 120, valor: 'capa:#d62828', desc: 'Defensor dos direitos, com capa e tudo.' },
  { id: 'roupa:capaazul', slot: 'roupa', nome: 'Capa Noturna', emoji: '🌌', preco: 120, valor: 'capa:#2b2d6e', desc: 'Para as investigações da madrugada.' },
  { id: 'roupa:gravata', slot: 'roupa', nome: 'Gravata Borboleta', emoji: '🎀', preco: 50, valor: 'gravata:#d62828', desc: 'Elegante para ir ao Paço.' },
  { id: 'roupa:cachecol', slot: 'roupa', nome: 'Cachecol Listrado', emoji: '🧣', preco: 60, valor: 'cachecol:#ff6b35', desc: 'Para o ventinho da barca.' },
  { id: 'roupa:mochila', slot: 'roupa', nome: 'Mochila Escolar', emoji: '🎒', preco: 70, valor: 'mochila:#3a86ff', desc: 'Pronto para a Escola Estadual.' },
  { id: 'roupa:colete', slot: 'roupa', nome: 'Colete Salva-vidas', emoji: '🦺', preco: 70, valor: 'colete:#ff7b00', desc: 'Segurança na travessia pra Niterói.' },
  { id: 'roupa:colar', slot: 'roupa', nome: 'Colar de Flores', emoji: '🌺', preco: 60, valor: 'colar:#ff5c8a', desc: 'Clima de praia em Icaraí.' },
  { id: 'roupa:asas', slot: 'roupa', nome: 'Asinhas de Anjo', emoji: '👼', preco: 150, valor: 'asas:#ffffff', desc: 'Um anjo da guarda da Constituição.' },
  { id: 'roupa:faixa', slot: 'roupa', nome: 'Faixa de Campeão', emoji: '🥇', preco: null, valor: 'faixa:#1f9d55', raro: 'paginas', desc: 'Junte todas as páginas da CF.' },
  { id: 'roupa:toga', slot: 'roupa', nome: 'Toga da Justiça', emoji: '⚖️', preco: null, valor: 'toga:#15151a', raro: 'art5', desc: 'Resolva todos os casos do art. 5º.' },
  // chapéus ("tipo:cor")
  { id: 'bone:laranja', slot: 'chapeu', nome: 'Boné Laranja', emoji: '🧢', preco: 40, valor: 'pele:bone:#ff6b35', desc: 'Clássico de skatista.' },
  { id: 'bone:azul', slot: 'chapeu', nome: 'Boné Azul-Marinho', emoji: '🧢', preco: 40, valor: 'pele:bone:#13233a', desc: 'Azul-marinho da Central do Cidadão.' },
  { id: 'chapeu:palha', slot: 'chapeu', nome: 'Chapéu de Praia', emoji: '👒', preco: 70, valor: 'palha:#e8c77a', desc: 'Direto de Copacabana.' },
  { id: 'chapeu:cartola', slot: 'chapeu', nome: 'Cartola', emoji: '🎩', preco: 90, valor: 'cartola:#1b1b1f', desc: 'Elegância do tempo do Paço Imperial.' },
  { id: 'chapeu:boina', slot: 'chapeu', nome: 'Boina de Artista', emoji: '🎨', preco: 60, valor: 'boina:#c0392b', desc: 'Boina francesa, caidinha pro lado.' },
  { id: 'chapeu:boinaazul', slot: 'chapeu', nome: 'Boina Azul-Marinho', emoji: '🔵', preco: 60, valor: 'boina:#13233a', desc: 'Boina azul-marinho de detetive cidadão.' },
  { id: 'chapeu:detetive', slot: 'chapeu', nome: 'Chapéu de Sherlock', emoji: '🕵️', preco: 100, valor: 'detetive:#8a6a45', desc: 'Toda investigação fica mais séria.' },
  { id: 'chapeu:antena', slot: 'chapeu', nome: 'Antena Turbo', emoji: '📡', preco: 80, valor: 'antena:#ff3b6b', desc: 'Capta pistas a quilômetros.' },
  { id: 'chapeu:flores', slot: 'chapeu', nome: 'Tiara de Flores', emoji: '🌸', preco: 60, valor: 'flores:#3f8f3a', desc: 'Primavera no Centro.' },
  { id: 'bone:cf', slot: 'chapeu', nome: 'Boné da Constituição', emoji: '📜', preco: null, valor: 'pele:bone:#f2b705', raro: 'paginas', desc: 'Ganhe juntando todas as páginas da CF.' },
  { id: 'chapeu:coroa', slot: 'chapeu', nome: 'Coroa da Justiça', emoji: '👑', preco: null, valor: 'coroa:#f2b705', raro: 'barao', desc: 'Para quem derrotou o Barão do Descaso.' },
  // reações: rostinho de LED no visor do Marvin ("expressão:cor do LED")
  { id: 'rosto:feliz', slot: 'rosto', nome: 'Felizão', emoji: '😊', preco: 30, valor: 'feliz:#7fe3ff', desc: 'Olhinhos fechados de alegria.' },
  { id: 'rosto:piscada', slot: 'rosto', nome: 'Piscadinha', emoji: '😉', preco: 40, valor: 'piscada:#7fe3ff', desc: 'Tô de olho, hein?' },
  { id: 'rosto:coracao', slot: 'rosto', nome: 'Apaixonado', emoji: '😍', preco: 60, valor: 'coracao:#ff4f8b', desc: 'Apaixonado pela Constituição.' },
  { id: 'rosto:estrelas', slot: 'rosto', nome: 'Deslumbrado', emoji: '🤩', preco: 60, valor: 'estrelas:#ffd23f', desc: 'Olhos brilhando de estrela.' },
  { id: 'rosto:surpreso', slot: 'rosto', nome: 'Surpreso', emoji: '😮', preco: 40, valor: 'surpreso:#7fe3ff', desc: 'Achei uma pista!' },
  { id: 'rosto:bravo', slot: 'rosto', nome: 'Bravo', emoji: '😠', preco: 50, valor: 'bravo:#ff5a3c', desc: 'Contra injustiça não tem conversa.' },
  { id: 'rosto:sono', slot: 'rosto', nome: 'Soneca', emoji: '😴', preco: 40, valor: 'sono:#9fb4ff', desc: 'Zzz... investigou demais.' },
  { id: 'rosto:choro', slot: 'rosto', nome: 'Chorão', emoji: '😭', preco: 40, valor: 'choro:#7fe3ff', desc: 'Errou o caso? Faz parte.' },
  { id: 'rosto:risada', slot: 'rosto', nome: 'Gargalhada', emoji: '😆', preco: 50, valor: 'risada:#7dff8a', desc: 'XD' },
  { id: 'rosto:duvida', slot: 'rosto', nome: 'Desconfiado', emoji: '🤔', preco: 70, valor: 'duvida:#ffb13c', desc: 'Hmm... essa testemunha está escondendo algo.' },
  { id: 'rosto:arcoiris', slot: 'rosto', nome: 'Coração Arco-íris', emoji: '💖', preco: null, valor: 'coracao:arcoiris', raro: 'noite', desc: 'Para quem resolveu todos os casos da noite.' },
  // skates (cor da prancha)
  { id: 'skate:preto', slot: 'skate', nome: 'Skate Preto', emoji: '🛹', preco: 0, valor: 0x1d1d1f, desc: 'O de sempre.' },
  { id: 'skate:fogo', slot: 'skate', nome: 'Skate Fogo', emoji: '🔥', preco: 60, valor: 0xe2471b, desc: 'Vermelho quente.' },
  { id: 'skate:mar', slot: 'skate', nome: 'Skate Baía', emoji: '🌊', preco: 60, valor: 0x1c6aa3, desc: 'Azul da Baía de Guanabara.' },
  { id: 'skate:menta', slot: 'skate', nome: 'Skate Menta', emoji: '🍃', preco: 60, valor: 0x3fd1a0, desc: 'Verde-água.' },
  { id: 'skate:rosa', slot: 'skate', nome: 'Skate Chiclete', emoji: '🩷', preco: 60, valor: 0xff6fb5, desc: 'Rosa de bala.' },
  { id: 'skate:vlt', slot: 'skate', nome: 'Skate VLT', emoji: '🚋', preco: 90, valor: 0xf2c200, desc: 'Amarelo de bonde.' },
  { id: 'skate:ouro', slot: 'skate', nome: 'Skate de Ouro', emoji: '🏆', preco: null, valor: 0xf2b705, raro: 'barao', desc: 'Prêmio da vitória contra o Barão.' },
  // rastros
  { id: 'rastro:poeira', slot: 'rastro', nome: 'Poeira', emoji: '💨', preco: 50, valor: 'poeira', desc: 'Nuvenzinhas no chão.' },
  { id: 'rastro:folhas', slot: 'rastro', nome: 'Folhas', emoji: '🍃', preco: 80, valor: 'folhas', desc: 'Folhas do Passeio Público.' },
  { id: 'rastro:bolhas', slot: 'rastro', nome: 'Bolhas', emoji: '🫧', preco: 80, valor: 'bolhas', desc: 'Bolhas de sabão.' },
  { id: 'rastro:confete', slot: 'rastro', nome: 'Confete', emoji: '🎊', preco: 100, valor: 'confete', desc: 'Carnaval o ano todo.' },
  { id: 'rastro:notas', slot: 'rastro', nome: 'Samba', emoji: '🎵', preco: 100, valor: 'notas', desc: 'Notas musicais por onde passa.' },
  { id: 'rastro:arcoiris', slot: 'rastro', nome: 'Arco-íris', emoji: '🌈', preco: 120, valor: 'arcoiris', desc: 'Todas as cores.' },
  { id: 'rastro:estrelas', slot: 'rastro', nome: 'Estrelas', emoji: '✨', preco: null, valor: 'estrelas', raro: 'habilidades', desc: 'Aprenda todas as habilidades.' },
  // gestos extras (acenar, dançar, sim e não já vêm liberados)
  { id: 'gesto:festa', slot: 'gesto', nome: 'Comemorar', emoji: '🎉', preco: 40, valor: 'festa', desc: 'Pula de alegria.' },
  { id: 'gesto:girar', slot: 'gesto', nome: 'Girar', emoji: '🌀', preco: 40, valor: 'girar', desc: 'Um giro de 360°.' },
  // cor do nome (multiplayer)
  { id: 'cor:padrao', slot: 'cor', nome: 'Cor da sala', emoji: '⚪', preco: 0, valor: '', desc: 'A sala escolhe sua cor.' },
  { id: 'cor:laranja', slot: 'cor', nome: 'Laranja', emoji: '🟠', preco: 30, valor: '#ff6b35', desc: 'Seu nome em laranja.' },
  { id: 'cor:roxo', slot: 'cor', nome: 'Roxo', emoji: '🟣', preco: 30, valor: '#8a4fd8', desc: 'Seu nome em roxo.' },
  { id: 'cor:verde', slot: 'cor', nome: 'Verde', emoji: '🟢', preco: 30, valor: '#1f9d55', desc: 'Seu nome em verde.' },
  { id: 'cor:rosa', slot: 'cor', nome: 'Rosa', emoji: '🩷', preco: 30, valor: '#ff5c8a', desc: 'Seu nome em rosa.' },
  { id: 'cor:ouro', slot: 'cor', nome: 'Dourado', emoji: '🟡', preco: 90, valor: '#e6a817', desc: 'Nome de campeão.' },
  // títulos
  { id: 'titulo:nenhum', slot: 'titulo', nome: 'Sem título', emoji: '▫️', preco: 0, valor: '', desc: 'Só o seu apelido.' },
  { id: 'titulo:curioso', slot: 'titulo', nome: 'Curioso', emoji: '🔎', preco: 20, valor: 'Curioso', desc: 'Pergunta tudo.' },
  { id: 'titulo:carioca', slot: 'titulo', nome: 'Carioca da Gema', emoji: '🏖️', preco: 40, valor: 'Carioca da Gema', desc: 'Conhece cada esquina.' },
  { id: 'titulo:vlt', slot: 'titulo', nome: 'Amigo do VLT', emoji: '🚋', preco: 40, valor: 'Amigo do VLT', desc: 'Nunca atravessa fora da faixa.' },
  { id: 'titulo:skatista', slot: 'titulo', nome: 'Rei do Ollie', emoji: '🛹', preco: 60, valor: 'Rei do Ollie', desc: 'Manda bem no skate.' },
  { id: 'titulo:fa', slot: 'titulo', nome: 'Fã da Constituição', emoji: '📖', preco: 80, valor: 'Fã da Constituição', desc: 'Sabe os artigos de cor.' },
  { id: 'titulo:guardiao5', slot: 'titulo', nome: 'Guardião do Art. 5º', emoji: '🛡️', preco: null, valor: 'Guardião do Art. 5º', raro: 'art5', desc: 'Resolva todos os casos do art. 5º.' },
  // ---- pegada Wobbly Life: roupas absurdas das caixas-surpresa
  { id: 'chapeu:pombo', slot: 'chapeu', nome: 'Fantasia de Pombo', emoji: '🐦', preco: null, valor: 'pombo:#8d96a3', presente: true, desc: 'Um pombo da Praça XV na cabeça.' },
  { id: 'chapeu:peruca', slot: 'chapeu', nome: 'Peruca de Juiz', emoji: '👨‍⚖️', preco: null, valor: 'peruca:#f2f0ea', presente: true, desc: 'Peruca branca de tribunal antigo.' },
  { id: 'chapeu:capelo', slot: 'chapeu', nome: 'Capacete de Toga', emoji: '🎓', preco: null, valor: 'capelo:#15151a', presente: true, desc: 'Capelo de formatura com pendão.' },
  { id: 'chapeu:cone', slot: 'chapeu', nome: 'Cone de Obra', emoji: '🚧', preco: null, valor: 'cone:#ff7b00', presente: true, desc: 'Achado numa obra do Centro.' },
  { id: 'chapeu:abacaxi', slot: 'chapeu', nome: 'Abacaxi', emoji: '🍍', preco: null, valor: 'abacaxi:#f2c200', presente: true, desc: 'Direto da feira.' },
  { id: 'chapeu:chef', slot: 'chapeu', nome: 'Chapéu de Chef', emoji: '👨‍🍳', preco: null, valor: 'chef:#ffffff', presente: true, desc: 'Pra vender biscoito com estilo.' },
  { id: 'chapeu:balde', slot: 'chapeu', nome: 'Balde na Cabeça', emoji: '🪣', preco: null, valor: 'balde:#1d8fe0', presente: true, desc: 'Ninguém sabe por quê.' },
  { id: 'chapeu:sorvete', slot: 'chapeu', nome: 'Casquinha', emoji: '🍦', preco: null, valor: 'sorvete:#ffb3c7', presente: true, desc: 'Sorvete de morango derretendo.' },
  // roupas "de pele": feitas da própria malha do Marvin, encaixam perfeito e dobram com as animações
  { id: 'roupa:camiseta', slot: 'roupa', nome: 'Camiseta Vermelha', emoji: '👕', preco: 50, valor: 'pele:camiseta:#d62828', desc: 'Básica, do jeitinho do corpo.' },
  { id: 'roupa:listrada', slot: 'roupa', nome: 'Camiseta Listrada', emoji: '👕', preco: 60, valor: 'pele:camiseta:#13233a:listras', desc: 'Listras de marinheiro, pra pegar a barca.' },
  { id: 'roupa:selecao', slot: 'roupa', nome: 'Camisa da Seleção', emoji: '🇧🇷', preco: 90, valor: 'pele:camiseta:#ffd23f:brasil', desc: 'Amarela com gola e mangas verdes.' },
  { id: 'roupa:central', slot: 'roupa', nome: 'Camisa da Central', emoji: '🏛️', preco: 80, valor: 'pele:camiseta:#13233a:central', desc: 'Azul-marinho com faixa dourada.' },
  { id: 'roupa:moletom', slot: 'roupa', nome: 'Moletom Cinza', emoji: '🧥', preco: 90, valor: 'pele:moletom:#8d96a3', desc: 'Manga comprida, pro ar-condicionado do Fórum.' },
  { id: 'roupa:xadrez', slot: 'roupa', nome: 'Camisa Xadrez', emoji: '🟥', preco: 80, valor: 'pele:moletom:#c0392b:xadrez', desc: 'Estilo festa junina.' },
  { id: 'roupa:regata', slot: 'roupa', nome: 'Regata de Praia', emoji: '🎽', preco: 40, valor: 'pele:regata:#48cae4', desc: 'Calor de 40 graus no Centro.' },
  { id: 'roupa:calca', slot: 'calca', nome: 'Calça Jeans', emoji: '👖', preco: 70, valor: 'pele:calca:#2b4c7e', desc: 'Jeans que veste certinho.' },
  { id: 'roupa:bermuda', slot: 'calca', nome: 'Bermuda Florida', emoji: '🩳', preco: 50, valor: 'pele:bermuda:#ff6b35:listras', desc: 'Direto de Icaraí.' },
  { id: 'roupa:tenis', slot: 'calcado', nome: 'Tênis Neon', emoji: '👟', preco: 60, valor: 'pele:tenis:#7dff8a', desc: 'Sola colorida pra correr dos carros.' },
  { id: 'chapeu:touca', slot: 'chapeu', nome: 'Touca de Lã', emoji: '🧶', preco: 50, valor: 'pele:touca:#d62828:listras', desc: 'Justinha na cabeça.' },
  // fantasias de corpo inteiro (pegada Wobbly Life)
  { id: 'roupa:banana', slot: 'roupa', nome: 'Fantasia de Banana', emoji: '🍌', preco: 180, valor: 'banana:#ffd23f', desc: 'Ninguém leva a sério uma banana detetive.' },
  { id: 'roupa:dino', slot: 'roupa', nome: 'Macacão de Dinossauro', emoji: '🦖', preco: 220, valor: 'pele:macacao:#3fae5a:dino', desc: 'Com rabo e tudo. Combina com o capuz.' },
  { id: 'chapeu:dino', slot: 'chapeu', nome: 'Capuz de Dinossauro', emoji: '🦕', preco: 120, valor: 'dino:#3fae5a', desc: 'Rawr! Completa o macacão.' },
  { id: 'roupa:cristo', slot: 'roupa', nome: 'Fantasia de Cristo Redentor', emoji: '⛪', preco: 250, valor: 'pele:macacao:#f4f1ea', desc: 'Abra os braços (gesto) e vire cartão-postal.' },
  { id: 'chapeu:aureola', slot: 'chapeu', nome: 'Auréola', emoji: '😇', preco: 90, valor: 'aureola:#f2b705', desc: 'Brilha em cima da cabeça.' },
  { id: 'roupa:boia', slot: 'roupa', nome: 'Boia de Patinho', emoji: '🦆', preco: null, valor: 'boia:#ffd23f', presente: true, desc: 'Pronto pra Baía de Guanabara.' },
  { id: 'roupa:tutu', slot: 'roupa', nome: 'Saia de Bailarina', emoji: '🩰', preco: null, valor: 'tutu:#ff8fc7', presente: true, desc: 'Leveza nos tombos.' },
  { id: 'roupa:caixa', slot: 'roupa', nome: 'Fantasia de Caixa', emoji: '📦', preco: null, valor: 'caixa:#c8a06a', presente: true, desc: 'Um processo em forma de gente.' },
  { id: 'roupa:pomboasa', slot: 'roupa', nome: 'Asas de Pombo', emoji: '🪽', preco: null, valor: 'asas:#8d96a3', presente: true, desc: 'Combina com a Fantasia de Pombo.' },
  // ---- veículos (K sobe no que estiver escolhido; sem nenhum, é o skate)
  { id: 'veiculo:patinete', slot: 'veiculo', nome: 'Patinete', emoji: '🛴', preco: 80, valor: 'patinete', desc: 'Direção leve, mas cuidado com o meio-fio.' },
  { id: 'veiculo:bike', slot: 'veiculo', nome: 'Bicicleta', emoji: '🚲', preco: 140, valor: 'bike', desc: 'Rápida e meio bamba.' },
  { id: 'veiculo:pipoca', slot: 'veiculo', nome: 'Carrinho de Pipoca', emoji: '🍿', preco: 120, valor: 'pipoca', desc: 'Lento, pesado e solta pipoca.' },
  { id: 'veiculo:rolima', slot: 'veiculo', nome: 'Carrinho de Rolimã', emoji: '🛷', preco: 100, valor: 'rolima', desc: 'Muito rápido e quase sem freio.' },
  { id: 'veiculo:minivlt', slot: 'veiculo', nome: 'Mini-VLT', emoji: '🚋', preco: 220, valor: 'minivlt', desc: 'Um bondinho só seu (com sino!).' },
  { id: 'veiculo:bikelaranja', slot: 'veiculo', nome: 'Bike Laranja', emoji: '🧡', preco: 150, valor: 'bikelaranja', desc: 'Bicicleta de aluguel das estações laranja. Aqui ela é sua!' },
  { id: 'veiculo:patins', slot: 'veiculo', nome: 'Patins', emoji: '🛼', preco: 110, valor: 'patins', desc: 'Patins quad do Aterro. Dá pra girar e fazer mortal. Segura a curva!' },
  { id: 'veiculo:sofa', slot: 'veiculo', nome: 'Sofá Motorizado', emoji: '🛋️', preco: null, valor: 'sofa', presente: true, desc: 'Achado numa caixa-surpresa. Não pergunte.' },
  // ---- móveis da Casa do Marvin
  { id: 'movel:sofa', slot: 'movel', nome: 'Sofá', emoji: '🛋️', preco: 60, valor: 'sofa:#3d8bfd', desc: 'Pra descansar depois dos casos.' },
  { id: 'movel:cama', slot: 'movel', nome: 'Cama', emoji: '🛏️', preco: 70, valor: 'cama:#ff6b35', desc: 'O Marvin também cansa.' },
  { id: 'movel:tv', slot: 'movel', nome: 'TV', emoji: '📺', preco: 80, valor: 'tv:#15181c', desc: 'Passa o jornal da Central.' },
  { id: 'movel:mesa', slot: 'movel', nome: 'Mesa', emoji: '🪑', preco: 40, valor: 'mesa:#8a6a45', desc: 'Pra espalhar os processos.' },
  { id: 'movel:estante', slot: 'movel', nome: 'Estante de Livros', emoji: '📚', preco: 60, valor: 'estante:#7a4a26', desc: 'Constituição, códigos e gibis.' },
  { id: 'movel:planta', slot: 'movel', nome: 'Planta', emoji: '🪴', preco: 25, valor: 'planta:#2f9e44', desc: 'Costela-de-adão.' },
  { id: 'movel:tapete', slot: 'movel', nome: 'Tapete', emoji: '🟥', preco: 30, valor: 'tapete:#c0392b', desc: 'Felpudo.' },
  { id: 'movel:geladeira', slot: 'movel', nome: 'Geladeira', emoji: '🧊', preco: 90, valor: 'geladeira:#e9eef2', desc: 'Cheia de mate gelado.' },
  { id: 'movel:luminaria', slot: 'movel', nome: 'Luminária', emoji: '💡', preco: 35, valor: 'luminaria:#ffd23f', desc: 'Luz quentinha.' },
  { id: 'movel:rede', slot: 'movel', nome: 'Rede', emoji: '🏖️', preco: 50, valor: 'rede:#ff5c8a', desc: 'Clima de Niterói.' },
  { id: 'movel:quadro', slot: 'movel', nome: 'Quadro da CF', emoji: '🖼️', preco: 45, valor: 'quadro:#c9a24a', desc: 'A Constituição emoldurada.' },
  { id: 'movel:pinguim', slot: 'movel', nome: 'Pinguim de Geladeira', emoji: '🐧', preco: null, valor: 'pinguim:#15151a', presente: true, desc: 'Clássico de toda casa brasileira.' },
  { id: 'titulo:madrugada', slot: 'titulo', nome: 'Detetive da Madrugada', emoji: '🌙', preco: null, valor: 'Detetive da Madrugada', raro: 'noite', desc: 'Resolva todos os casos da noite.' },
];

export const NOMES_SLOT: Record<Slot, string> = { skin: 'Skins', roupa: 'Roupas', calca: 'Calças', calcado: 'Calçados', chapeu: 'Chapéus', rosto: 'Reações', skate: 'Skates', veiculo: 'Veículos', movel: 'Móveis', rastro: 'Rastros', gesto: 'Gestos', cor: 'Cor do nome', titulo: 'Títulos' };

export interface Habilidade { id: HabId; nome: string; emoji: string; txt: string; custo: number; requer?: HabId }
/** árvore: Olhar Atento → Lábia e Faro; Fôlego → Reflexo → Casca Grossa; Skate Turbo e Braço Forte são galhos à parte */
export const HABILIDADES: Habilidade[] = [
  { id: 'olhar', nome: 'Olhar Atento', emoji: '👁️', txt: 'Destaca a pista-chave de cada testemunha no caderno.', custo: 1 },
  { id: 'labia', nome: 'Lábia', emoji: '🗣️', txt: 'Mais uma chance na hora de apontar o direito.', custo: 2, requer: 'olhar' },
  { id: 'faro', nome: 'Faro', emoji: '🐾', txt: 'Uma pista já vem anotada quando você abre um caso.', custo: 2, requer: 'olhar' },
  { id: 'turbo', nome: 'Skate Turbo', emoji: '🚀', txt: 'Skate 30% mais rápido.', custo: 1 },
  // galho do corpo: Fôlego → Reflexo → Casca Grossa
  { id: 'folego', nome: 'Fôlego', emoji: '🏃', txt: 'Corre 25% mais rápido a pé.', custo: 1 },
  { id: 'reflexo', nome: 'Reflexo', emoji: '⚡', txt: 'Depois de um atropelamento, fica 6 s sem tomar dano (em vez de 3).', custo: 2, requer: 'folego' },
  { id: 'casca', nome: 'Casca Grossa', emoji: '🛡️', txt: 'Começa a partida com 4 vidas.', custo: 3, requer: 'reflexo' },
  { id: 'braco', nome: 'Braço Forte', emoji: '💪', txt: 'Arremessa objetos 50% mais longe.', custo: 1 },
];

/** estado da partida salvo pra continuar depois */
export interface Partida {
  pontos: number; vidas: number; decorrido: number; missao: number; capitulo: number;
  resolvidos: string[]; entregues: string[]; escolhas: string[];
  /** pistas anotadas por caso (índice da pista em CASOS[i].pistas) */
  caderno: Record<string, number[]>;
  paginas: number[]; desafios: string[];
}

interface Save {
  moedas: number; saber: number; itens: string[]; equip: Partial<Record<Slot, string>>; hab: HabId[];
  /** ids dos casos resolvidos alguma vez */
  casos: string[]; conquistas: Conquista[];
  /** partida em andamento (casos, pistas, missões…), pra continuar depois; null = nenhuma */
  partida?: Partida | null;
  /** missões diárias de hoje (contagem, feitas, sequência de dias) */
  diarias?: EstadoDiarias | null;
  /** quando mudou (ms) — o mais novo vence na sincronização com o servidor */
  atualizado?: number;
  /** coisas da pegada Wobbly Life: presentes achados, móveis da casa, recordes de corrida e tombos, empregos */
  extras?: Record<string, unknown>;
}
const CHAVE = 'dc_save';
const NOVO = (): Save => ({ moedas: 0, saber: 0, itens: ['skin:classico', 'skin:autismo', 'cor:padrao', 'titulo:nenhum'], equip: {}, hab: [], casos: [], conquistas: [] });

/** ids que mudaram de nome (a bike deixou de ser de marca, a camisa da PGE virou da Central): quem já tinha continua com o item */
const RENOMEADOS: Record<string, string> = { 'veiculo:bikeitau': 'veiculo:bikelaranja', 'roupa:pge': 'roupa:central' };
function migrar(s: Save): void {
  s.itens = [...new Set(s.itens.map((i) => RENOMEADOS[i] ?? i))];
  for (const k of Object.keys(s.equip) as Slot[]) { const v = s.equip[k]; if (v && RENOMEADOS[v]) s.equip[k] = RENOMEADOS[v]; }
}

export class Progresso {
  private s: Save;
  /** chamado quando algo muda (pra HUD e pra vestir o Marvin de novo) */
  aoMudar: () => void = () => {};
  aoConquistar: (c: Conquista, itens: Item[]) => void = () => {};

  constructor() {
    let s = NOVO();
    try { const j = localStorage.getItem(CHAVE); if (j) s = { ...s, ...JSON.parse(j) as Partial<Save> }; } catch { /* sem storage */ }
    // skin escolhida antes da lojinha existir continua valendo se for a clássica
    migrar(s);
    this.darGratis(s);
    this.s = s;
  }
  /** a loja de veículos e os veículos da rua abrem no capítulo 2 (o jogo liga isso) */
  lojaVeiculos = false;
  /** o skate é o primeiro presente: vem com o 1º caso resolvido */
  get temSkate(): boolean { return this.possui('skate:preto'); }
  /** chamado a cada mudança, com o progresso inteiro (pra mandar pro servidor) */
  aoSalvar: (dados: object) => void = () => {};
  /** itens grátis que entraram depois (ex.: skin da neurodiversidade): todo mundo ganha, inclusive progresso vindo do servidor */
  private darGratis(s: Save): void { for (const it of ITENS) if (it.preco === 0 && !s.itens.includes(it.id) && (it.id !== 'skate:preto' || s.casos.length > 0)) s.itens.push(it.id); }

  private salvar(): void { this.s.atualizado = Date.now(); this.aoSalvar(this.s); try { localStorage.setItem(CHAVE, JSON.stringify(this.s)); } catch { /* */ } this.aoMudar(); }

  get atualizado(): number { return this.s.atualizado ?? 0; }
  /** progresso que veio do servidor (outro aparelho, ou navegador limpo) */
  importar(dados: Partial<Save>, quando: number): void {
    if (quando <= this.atualizado) return;
    this.s = { ...NOVO(), ...dados, atualizado: quando };
    migrar(this.s); this.darGratis(this.s);
    try { localStorage.setItem(CHAVE, JSON.stringify(this.s)); } catch { /* */ }
    this.aoMudar();
  }
  /** casos resolvidos alguma vez (figurinhas do Álbum) */
  get casosResolvidos(): string[] { return [...this.s.casos]; }
  get partida(): Partida | null { return this.s.partida ?? null; }
  /** guarda a partida (sem disparar aoMudar: é chamado a toda hora durante o jogo) */
  guardarPartida(p: Partida | null): void {
    this.s.partida = p; this.s.atualizado = Date.now();
    try { localStorage.setItem(CHAVE, JSON.stringify(this.s)); } catch { /* */ }
    this.aoSalvar(this.s);
  }
  get diarias(): EstadoDiarias | null { return this.s.diarias ?? null; }
  /** guarda as missões do dia (sem disparar aoMudar, como a partida) */
  guardarDiarias(d: EstadoDiarias): void {
    this.s.diarias = structuredClone(d); this.s.atualizado = Date.now();
    try { localStorage.setItem(CHAVE, JSON.stringify(this.s)); } catch { /* */ }
    this.aoSalvar(this.s);
  }
  get moedas(): number { return this.s.moedas; }
  get saber(): number { return this.s.saber; }
  ganhar(moedas: number, saber = 0): void { this.s.moedas += moedas; this.s.saber += saber; this.salvar(); }

  /** dado extra salvo (presentes, casa, recordes…) */
  extra<T>(chave: string, padrao: T): T { return (this.s.extras?.[chave] as T | undefined) ?? padrao; }
  guardarExtra(chave: string, valor: unknown, avisar = false): void {
    (this.s.extras ??= {})[chave] = valor;
    if (avisar) { this.salvar(); return; }
    this.s.atualizado = Date.now();
    try { localStorage.setItem(CHAVE, JSON.stringify(this.s)); } catch { /* */ }
    this.aoSalvar(this.s);
  }
  /** ganha um item de graça (caixa-surpresa); false se já tinha */
  ganharItem(id: string): boolean {
    if (this.possui(id) || !ITENS.some((i) => i.id === id)) return false;
    this.s.itens.push(id); this.salvar(); return true;
  }

  possui(id: string): boolean { return this.s.itens.includes(id); }
  equipado(slot: Slot): Item | undefined { const id = this.s.equip[slot]; return id ? ITENS.find((i) => i.id === id) : undefined; }
  comprar(it: Item): string | null {
    if (this.possui(it.id)) return null;
    if (it.slot === 'veiculo' && !this.lojaVeiculos) return 'A loja de veículos abre no capítulo 2';
    if (it.preco === null) return it.presente ? 'Esse só se acha numa caixa-surpresa 🎁 pela cidade' : `Item raro: ${CONQUISTAS[it.raro!]}`;
    if (this.s.moedas < it.preco) return `Faltam R$ ${it.preco - this.s.moedas}`;
    this.s.moedas -= it.preco; this.s.itens.push(it.id); this.s.equip[it.slot] = it.id; this.salvar(); return null;
  }
  /** veste (ou tira, se já está vestido e o slot pode ficar vazio) */
  equipar(it: Item): void {
    if (!this.possui(it.id)) return;
    if (it.slot === 'movel') return;
    const opcional = it.slot === 'chapeu' || it.slot === 'rosto' || it.slot === 'roupa' || it.slot === 'rastro' || it.slot === 'veiculo';
    if (opcional && this.s.equip[it.slot] === it.id) delete this.s.equip[it.slot]; else this.s.equip[it.slot] = it.id;
    this.salvar();
  }
  gestoLiberado(id: string): boolean { return !ITENS.some((i) => i.slot === 'gesto' && i.valor === id) || this.possui(`gesto:${id}`); }

  tem(h: HabId): boolean { return this.s.hab.includes(h); }
  aprender(h: Habilidade): string | null {
    if (this.tem(h.id)) return null;
    if (h.requer && !this.tem(h.requer)) return `Aprenda antes: ${HABILIDADES.find((x) => x.id === h.requer)!.nome}`;
    if (this.s.saber < h.custo) return `Precisa de ${h.custo} ponto(s) de saber`;
    this.s.saber -= h.custo; this.s.hab.push(h.id);
    if (HABILIDADES.every((x) => this.tem(x.id))) this.conquistar('habilidades'); else this.salvar();
    return null;
  }

  resolveu(id: string, todosDaNoite: string[]): void {
    if (!this.s.casos.includes(id)) this.s.casos.push(id);
    if (!this.possui('skate:preto')) this.s.itens.push('skate:preto');
    if (CASOS_ART5.every((c) => this.s.casos.includes(c))) this.conquistar('art5');
    if (todosDaNoite.every((c) => this.s.casos.includes(c))) this.conquistar('noite');
    if (id === 'barao') this.conquistar('barao');
    this.salvar();
  }
  conquistar(c: Conquista): void {
    if (this.s.conquistas.includes(c)) return;
    this.s.conquistas.push(c);
    const novos = ITENS.filter((i) => i.raro === c);
    for (const i of novos) if (!this.possui(i.id)) this.s.itens.push(i.id);
    this.salvar(); this.aoConquistar(c, novos);
  }
  temConquista(c: Conquista): boolean { return this.s.conquistas.includes(c); }
}
