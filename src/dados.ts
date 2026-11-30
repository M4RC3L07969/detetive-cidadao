// Conteúdo do jogo: casos, missões, títulos, zonas e posições. Sem lógica.

/** posição X do interior do Convento (fica longe da cidade, na mesma cena) */
export const IX = 2000;

/** onde ficam os prédios e Niterói (iguais a interiores.ts e niteroi.ts; repetidos aqui pra este arquivo continuar só com dados) */
const PACO = 4000, ESTACAO = 5000, ESCOLA = 6000, POSTO = 7000, NIT = 9000;

export type Local = 'paco' | 'arco' | 'barcas' | 'praca' | 'ouvidor' | 'comercio' | 'assembleia';

export interface Caso {
  id: string;
  /** lugar mostrado na etiqueta */
  p: string;
  /** dentro do Convento: posição fixa no claustro */
  x?: number;
  z?: number;
  /** fora: lugar do mapa real (resolvido em lugares.ts) */
  local?: Local;
  /** título */
  t: string;
  /** situação */
  s: string;
  /** opções */
  o: string[];
  /** índice da resposta certa */
  a: number;
  /** artigo da Constituição */
  art: string;
  /** testemunhas: quem, emoji e o que conta. `chave` = pista que aponta direto pro direito (Olhar Atento destaca) */
  pistas?: Pista[];
  /** só aparece de noite / só depois de uma escolha / só a partir de um capítulo */
  quando?: 'noite';
  requer?: Escolha;
  capitulo?: number;
  /** afastamento do ponto do lugar (pra dois casos no mesmo lugar) */
  desloc?: [number, number];
  /** pra onde o caso deve ser levado depois de resolvido (a Coordenadora não precisa) */
  orgao?: Orgao;
}

/** órgãos da rede de proteção que existem no mapa (endereços reais do OpenStreetMap) */
export type Orgao = 'central' | 'defensoria' | 'mprj' | 'mpt' | 'mpf';
export const ORGAOS: Record<Orgao, { nome: string; curto: string; endereco: string; emoji: string; cor: string; faz: string }> = {
  // Central do Cidadão (órgão fictício do jogo): quando um órgão do Estado erra, orienta a correção ou fecha um acordo, sem processo
  central: { nome: 'Central do Cidadão · Câmara de Acordos', curto: 'Central', endereco: 'Rua do Carmo', emoji: '🏛️', cor: '#13233a', faz: 'representa o Estado e faz o controle de legalidade: quando um órgão do próprio Estado erra, orienta a correção e busca acordo, sem precisar de processo' },
  defensoria: { nome: 'Defensoria Pública do Estado do RJ', curto: 'Defensoria', endereco: 'Av. Marechal Câmara, 314', emoji: '⚖️', cor: '#0a6b4f', faz: 'defende de graça quem não pode pagar advogado: o preso, a família sem atendimento, quem teve um pedido negado' },
  mprj: { nome: 'Ministério Público do Estado do RJ', curto: 'MPRJ', endereco: 'Av. Marechal Câmara, 370', emoji: '🏛️', cor: '#7a1f2b', faz: 'defende os direitos de todos (coletivos), investiga crimes como o racismo e cobra o poder público' },
  mpt: { nome: 'Ministério Público do Trabalho', curto: 'MPT', endereco: 'Av. Churchill, 94', emoji: '👷', cor: '#b35c00', faz: 'cuida do trabalho: combate o trabalho infantil, o salário abaixo do mínimo e a exploração' },
  mpf: { nome: 'Ministério Público Federal', curto: 'MPF', endereco: 'Rua México, 158', emoji: '🦅', cor: '#1d3f8f', faz: 'cuida do que é da União: praias, o mar e a Baía de Guanabara, e o meio ambiente federal' },
};

export interface Pista {
  quem: string; emoji: string; fala: string; chave?: boolean;
  /** testemunha que está em outro lugar do mapa: é preciso ir até ela (RPG). `lugar` = ponto do mapa ou posição fixa (interiores) */
  longe?: { lugar: LugarLonge | { x: number; z: number }; onde: string };
}
export type LugarLonge = 'chafariz' | 'paco' | 'arco' | 'igreja' | 'tiradentes' | 'comercio' | 'convento';
export type Escolha = 'ajudouJoaquim';

export const CASOS: Caso[] = [
 {id:'proc',p:'Convento do Carmo · Central do Cidadão',x:IX,z:-14.4,t:'A Coordenadora',s:'"Bem-vindo à Central do Cidadão! Antes de investigar o Centro, me diga: quem defende o Estado do Rio na Justiça e orienta os órgãos estaduais?"',o:['A Procuradoria Geral do Estado','A Polícia Militar','O Tribunal de Contas'],a:0,
  art:'Art. 132: os Procuradores do Estado fazem a defesa judicial e a consultoria jurídica do Estado.'},
 {id:'info',orgao:'central',p:'Convento do Carmo · Protocolo',x:IX-10,z:0,t:'No protocolo',s:'Um homem quer saber de um processo do Estado sobre ele, e dizem que ele não tem direito de ver nada.',o:['Direito de informação e petição','Direito ao lazer','Direito de herança'],a:0,
  art:'Art. 5º, XXXIII e XXXIV: todos podem receber informações de órgãos públicos e pedir certidões para defender seus direitos.',pistas:[{quem:'Atendente',emoji:'🧑‍💼',fala:'"Me mandaram não mostrar nada pra ninguém. Ordem de cima."'},{quem:'Advogada',emoji:'👩‍⚖️',longe:{lugar:'paco',onde:'saiu da fila e foi para a frente do Paço Imperial'},fala:'"Qualquer pessoa pode pedir informação ao órgão público, e pedir certidão pra defender direito. Está na Constituição!"',chave:true},{quem:'O homem',emoji:'🧓',fala:'"Só quero saber o que o Estado decidiu sobre a minha casa."'}]},
 {id:'paco',orgao:'mpf',p:'Paço Imperial',local:'paco',t:'Exposição no Paço',s:'Barram um cadeirante de entrar: "aqui não tem como, volta outro dia".',o:['Direito à acessibilidade','Direito de greve','Direito ao voto'],a:0,
  art:'Art. 227, §2º e art. 244: a lei garante adaptação de prédios públicos e transporte para pessoas com deficiência.',pistas:[{quem:'Guia do museu',emoji:'🧑‍🏫',fala:'"A rampa existe, mas trancaram com cadeado porque dá trabalho abrir."',chave:true},{quem:'O visitante',emoji:'🧑‍🦽',fala:'"Vim de longe só pra ver a exposição. Todo mundo sobe a escada e eu fico aqui."'},{quem:'Turista',emoji:'📸',fala:'"Prédio público tem que ser pra todo mundo, né?"'}]},
 {id:'arco',orgao:'mpt',p:'Arco do Teles',local:'arco',t:'Obra no Arco do Teles',s:'Um menino de 13 anos carrega saco de cimento numa obra, de noite.',o:['Direito à moradia','Proibição do trabalho infantil','Liberdade de expressão'],a:1,
  art:'Art. 7º, XXXIII: menores de 16 não trabalham (só aprendiz, a partir de 14). Noturno, perigoso ou insalubre, só depois dos 18.',pistas:[{quem:'Vizinha',emoji:'👵',longe:{lugar:'comercio',onde:'mora no casario da Travessa do Comércio'},fala:'"Ele tem 13 anos! Devia estar dormindo pra ir pra escola amanhã."',chave:true},{quem:'Mestre de obras',emoji:'👷',fala:'"Ele é forte, aguenta. E sai mais barato que um adulto."'},{quem:'O menino',emoji:'👦',fala:'"Meu pai disse que tenho que ajudar. Tô cansado."'}]},
 {id:'barcas',orgao:'mprj',p:'Estação das Barcas',local:'barcas',t:'Fila das Barcas',s:'O segurança barra um jovem negro na roleta e deixa os outros passarem.',o:['Racismo é crime','Direito ao trabalho','Direito autoral'],a:0,
  art:'Art. 5º, XLII: racismo é crime inafiançável e imprescritível.',pistas:[{quem:'Passageira',emoji:'👩',fala:'"Eu passei sem mostrar nada. Ele só parou o rapaz."'},{quem:'O jovem',emoji:'🧑🏿',fala:'"Tenho o bilhete na mão! Ele disse que eu \'tinha cara de quem pula catraca\'."',chave:true},{quem:'Camelô',emoji:'🧺',longe:{lugar:'chafariz',onde:'trabalha na barraca perto do Chafariz'},fala:'"Toda semana é a mesma coisa com os meninos negros aqui."'}]},
 {id:'ato',orgao:'mprj',p:'Praça XV',local:'praca',t:'Ato na praça',s:'Estudantes fazem um ato pacífico, sem armas, e mandam todo mundo ir embora.',o:['Direito do consumidor','Direito de reunião pacífica','Direito de propriedade'],a:1,
  art:'Art. 5º, XVI: todos podem se reunir pacificamente, sem armas, em locais públicos, só avisando a autoridade antes.',pistas:[{quem:'Estudante',emoji:'🧑‍🎓',fala:'"A gente avisou a Prefeitura ontem. Ninguém aqui tem arma."',chave:true},{quem:'Guarda',emoji:'👮',fala:'"Recebi ordem de esvaziar a praça. Não sei de quem."'},{quem:'Vendedor de mate',emoji:'🧃',longe:{lugar:'tiradentes',onde:'foi vender mate na frente do Palácio Tiradentes'},fala:'"Tá tudo calmo, só cartaz e música."'}]},
 {id:'loja',orgao:'mpt',p:'Rua do Ouvidor',local:'ouvidor',t:'Loja da rua',s:'A dona da loja paga metade do salário mínimo ao funcionário e diz que "é o que tem".',o:['Direito ao salário mínimo','Liberdade de crença','Direito de asilo'],a:0,
  art:'Art. 7º, IV: todo trabalhador tem direito a salário mínimo, que cubra moradia, comida, educação, saúde e transporte.',pistas:[{quem:'O funcionário',emoji:'🧑',fala:'"Trabalho oito horas por dia e ganho metade do mínimo."',chave:true},{quem:'A dona',emoji:'👩‍💼',fala:'"O movimento está fraco, não dá pra pagar mais."'},{quem:'Cliente',emoji:'🛍️',longe:{lugar:'arco',onde:'foi tomar um café no Arco do Teles'},fala:'"Mas a loja vive cheia!"'}]},
 {id:'terreiro',orgao:'mprj',p:'Travessa do Comércio',local:'comercio',t:'O terreiro',s:'Vizinhos tentam fechar um terreiro de candomblé "porque essa religião não pode".',o:['Direito à saúde','Liberdade de crença','Direito de greve'],a:1,
  art:'Art. 5º, VI: a liberdade de religião é inviolável, e os locais de culto são protegidos.',pistas:[{quem:'Mãe de santo',emoji:'👵🏿',fala:'"Estamos aqui há 40 anos. Cultuamos em paz."'},{quem:'Vizinho',emoji:'😠',fala:'"Essa religião não pode, tem que fechar!"'},{quem:'Professora',emoji:'👩‍🏫',longe:{lugar:{x:ESCOLA-4,z:-5},onde:'está dando aula na Escola Estadual'},fala:'"No Brasil cada um pode ter a sua fé, ou nenhuma. E o lugar de culto é protegido."',chave:true}]},
 {id:'preso',orgao:'defensoria',p:'Delegacia',local:'assembleia',t:'Na delegacia',s:'Um jovem é preso, ninguém diz o motivo e não deixam ligar para a família nem para advogado.',o:['Direitos do preso','Direito ao lazer','Direito à previdência'],a:0,
  art:'Art. 5º, LXII a LXIV: o preso deve saber seus direitos, quem o prendeu, e a família e um advogado devem ser avisados.',pistas:[{quem:'Mãe do jovem',emoji:'👩🏽',longe:{lugar:'igreja',onde:'foi rezar na Igreja do Carmo'},fala:'"Ninguém me ligou! Soube pela vizinha."'},{quem:'Escrivão',emoji:'🗂️',fala:'"O delegado mandou não deixar telefonar."'},{quem:'O jovem',emoji:'🧑🏽',fala:'"Não me disseram por que fui preso, nem quem me prendeu."',chave:true}]},
 {id:'calcada',orgao:'defensoria',p:'Arco do Teles · noite',local:'arco',desloc:[7,5],quando:'noite',t:'Noite no Arco',s:'De madrugada, jogam água fria numa família que dorme na calçada para "limpar a rua".',o:['Dignidade da pessoa humana','Direito de herança','Direito de greve'],a:0,
  art:'Art. 1º, III e art. 6º: a dignidade da pessoa humana é base da República, e moradia e assistência aos desamparados são direitos sociais.',
  pistas:[{quem:'Mãe com o bebê',emoji:'👩🏾‍🍼',fala:'"A gente não tem pra onde ir. O abrigo estava cheio."'},{quem:'Assistente social',emoji:'🧑‍⚕️',fala:'"Ninguém pode ser tratado como lixo. Quem está sem casa precisa de acolhimento, não de humilhação."',chave:true},{quem:'Vigia',emoji:'🔦',fala:'"O Barão do Descaso mandou deixar a rua \'bonita\' antes do amanhecer."'}]},
 {id:'joaquim',orgao:'defensoria',p:'Posto de Saúde',x:POSTO+3,z:1,requer:'ajudouJoaquim',t:'Seu Joaquim voltou',s:'Seu Joaquim, que você ajudou no Convento, teve atendimento negado no posto de saúde porque "não tem comprovante de residência".',o:['Direito à saúde','Direito ao lazer','Direito autoral'],a:0,
  art:'Art. 196: a saúde é direito de todos e dever do Estado, com acesso universal e igualitário.',
  pistas:[{quem:'Seu Joaquim',emoji:'🧓',fala:'"Graças a você descobri o processo da minha casa. Mas agora o posto não quer me atender!"'},{quem:'Enfermeira',emoji:'👩‍⚕️',fala:'"O SUS é para todo mundo. Comprovante não pode ser motivo pra deixar alguém sem atendimento."',chave:true},{quem:'Seu Joaquim',emoji:'🧓',fala:'"E escutei que o Barão do Descaso quer cercar a Praça XV à noite..."'}]},
 {id:'barao',orgao:'mprj',p:'Praça XV · noite',local:'praca',desloc:[9,-7],quando:'noite',capitulo:5,t:'O Barão do Descaso',s:'O Barão do Descaso cercou a Praça XV com grades e cobra "pedágio" de quem quer passar a pé para as Barcas.',o:['Liberdade de locomoção','Direito do consumidor','Direito de propriedade'],a:0,
  art:'Art. 5º, XV: é livre a locomoção no território nacional em tempo de paz. Praça é bem de uso comum do povo.',
  pistas:[{quem:'Trabalhador',emoji:'🧑🏻‍🔧',fala:'"Pago duas passagens pra chegar no trabalho e agora pedágio pra atravessar a praça?"'},{quem:'Téo',emoji:'🧢',fala:'"Tá, admito: você chegou primeiro. Ele não é dono da praça, ela é de todo mundo!"',chave:true},{quem:'Barão do Descaso',emoji:'🎩',fala:'"Quem manda aqui sou eu. Quer passar? Paga."'}]},
 {id:'censura',orgao:'mpf',p:'Paço Imperial · exposição',x:PACO,z:-5,t:'O quadro proibido',s:'Seguranças querem tirar um quadro da exposição porque "o governador não gostou do que ele mostra".',o:['Liberdade de expressão artística, sem censura','Direito de propriedade','Direito de greve'],a:0,
  art:'Art. 5º, IX: é livre a expressão da atividade intelectual, artística, científica e de comunicação, sem censura ou licença.',
  pistas:[{quem:'A artista',emoji:'👩‍🎨',fala:'"Pintei a fila do posto de saúde. Agora dizem que é feio mostrar isso."'},{quem:'Curador',emoji:'🧑‍💼',fala:'"A Constituição proíbe censura. Arte pode criticar, sim!"',chave:true},{quem:'Segurança',emoji:'💂',fala:'"Só cumpro ordem. Mandaram tirar e pronto."'}]},
 {id:'gratuidade',orgao:'central',p:'Estação das Barcas',x:ESTACAO-1,z:2,t:'A roleta do Seu Jorge',s:'Seu Jorge, de 72 anos, mostra a identidade, mas o funcionário diz que "idoso tem que pagar igual todo mundo".',o:['Gratuidade no transporte para maiores de 65 anos','Direito de herança','Liberdade de crença'],a:0,
  art:'Art. 230, § 2º: aos maiores de 65 anos é garantida a gratuidade dos transportes coletivos urbanos.',
  pistas:[{quem:'Seu Jorge',emoji:'👴',fala:'"Tenho 72 anos! Sempre passei de graça."'},{quem:'Funcionário',emoji:'🧑‍🔧',fala:'"O chefe falou que agora todo mundo paga."'},{quem:'Estudante de Direito',emoji:'📚',fala:'"Está na Constituição: mais de 65 anos não pagam transporte coletivo urbano."',chave:true}]},
 {id:'escola',orgao:'central',p:'Escola Estadual',x:ESCOLA+2,z:-4,t:'A taxa da escola',s:'A diretora diz que só fica matriculado quem pagar uma "taxa de manutenção" todo mês.',o:['Ensino público gratuito','Direito do consumidor','Direito de propriedade'],a:0,
  art:'Art. 206, IV e art. 208: o ensino público em escola oficial é gratuito, e o acesso ao ensino obrigatório é direito de todos.',
  pistas:[{quem:'Mãe de aluna',emoji:'👩🏾',fala:'"Não tenho como pagar. Minha filha vai ficar sem estudar?"'},{quem:'Professora',emoji:'👩‍🏫',fala:'"Escola pública é gratuita. Ninguém pode cobrar pra estudar aqui."',chave:true},{quem:'Aluna',emoji:'👧🏾',fala:'"Eu gosto tanto daqui... quero continuar."'}]},
 {id:'imigrante',orgao:'defensoria',p:'Posto de Saúde',x:POSTO-4,z:-1,t:'Família venezuelana',s:'A recepção recusa atender uma família vinda da Venezuela: "aqui é só pra brasileiro".',o:['Igualdade: estrangeiros que moram aqui têm os mesmos direitos','Direito ao lazer','Direito autoral'],a:0,
  art:'Art. 5º (caput) e art. 196: todos são iguais perante a lei, brasileiros e estrangeiros residentes no país; e a saúde é direito de todos.',
  pistas:[{quem:'Pai da família',emoji:'👨🏽',fala:'"Moramos no Rio há um ano. Minha filha está com febre."'},{quem:'Enfermeira',emoji:'👩‍⚕️',fala:'"O SUS atende todo mundo que está aqui. A Constituição fala em brasileiros e estrangeiros residentes."',chave:true},{quem:'Recepcionista',emoji:'🧑‍💼',fala:'"Me disseram que estrangeiro não tem direito..."'}]},
 {id:'praia',orgao:'mpf',p:'Niterói · praia',x:NIT+10,z:-24,t:'A praia cercada',s:'Um condomínio colocou uma cerca na areia: "praia particular, só para moradores".',o:['A praia é bem público de uso comum','Direito de greve','Direito ao voto'],a:0,
  art:'Art. 20, IV: as praias são bens da União. A lei garante livre acesso a elas, sempre, em qualquer direção.',
  pistas:[{quem:'Seu Antônio, pescador',emoji:'🎣',fala:'"Pesco aqui há 50 anos e agora não posso passar?"'},{quem:'Síndico',emoji:'🧔',fala:'"A areia em frente ao prédio é nossa."'},{quem:'Guarda-vidas',emoji:'🏊',fala:'"Praia é da União, de uso de todos. Ninguém pode cercar."',chave:true}]},
 {id:'baia',orgao:'mpf',p:'Niterói · orla',x:NIT-15,z:-10,t:'Esgoto na baía',s:'Um cano de uma fábrica despeja água suja e com cheiro forte direto na Baía de Guanabara.',o:['Direito ao meio ambiente equilibrado','Direito de herança','Liberdade de crença'],a:0,
  art:'Art. 225: todos têm direito ao meio ambiente ecologicamente equilibrado, e quem polui tem que reparar o dano.',
  pistas:[{quem:'Bióloga',emoji:'🧪',fala:'"A água está cheia de óleo. Os peixes estão morrendo."',chave:true},{quem:'Funcionário da fábrica',emoji:'🏭',fala:'"Tratar a água custa caro, aí joga direto."'},{quem:'Criança',emoji:'🧒',fala:'"Eu queria tomar banho de mar, mas tá fedendo."'}]},
 {id:'transporte',orgao:'mprj',p:'Niterói · ponto de ônibus',x:NIT+25,z:12,t:'Sem ônibus pra escola',s:'Estudantes da zona rural perdem aula porque cortaram o transporte escolar.',o:['Direito ao transporte escolar','Direito de propriedade','Direito de asilo'],a:0,
  art:'Art. 208, VII: o Estado deve garantir ao aluno material didático, transporte, alimentação e assistência à saúde.',
  pistas:[{quem:'Estudante',emoji:'🎒',fala:'"Ando duas horas a pé. Chego cansado e atrasado."'},{quem:'Motorista',emoji:'🚌',fala:'"Disseram que acabou a verba do transporte escolar."'},{quem:'Dra. Helena (por telefone)',emoji:'👩‍⚖️',fala:'"Transporte escolar é dever do Estado, está no art. 208."',chave:true}]}
];

export const TITULOS = ['Cidadão Curioso', 'Aprendiz de Direitos', 'Detetive Júnior', 'Investigador do Centro', 'Defensor da CF', 'Guardião da Constituição'];

export const DICAS = [
  '💡 O Convento do Carmo é a casa da Central do Cidadão.',
  '🔍 Procure os ? laranjas: cada um é um direito desrespeitado.',
  '§ Junte as páginas da Constituição espalhadas pela praça.',
  '🚗 Olho nos carros e no VLT na Primeiro de Março!',
  '🔥 Acertar de primeira faz combo de XP.',
  '⛴️ As Barcas ligam a Praça XV a Niterói.',
  '🌙 De noite os postes acendem e aparecem casos novos.',
  '📓 Converse com as testemunhas e junte pistas no caderno antes de acusar.',
  '🛍️ Ganhe dinheiro (R$) jogando e gaste na lojinha (tecla L).',
];
