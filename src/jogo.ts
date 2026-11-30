// Regras do jogo: estado, HUD, missões, casos, viagem Convento ↔ praça, fim de jogo e o loop.
import { criarAlerj } from './alerj';
import { criarTorreSe } from './torreSe';
import { criarCatracas } from './catracas';
import { Desafios } from './desafios';
import { Diarias } from './diarias';
import { criarPistaSkate } from './skate';
import { criarRodaGestos } from './gestos';
import { Clima } from './clima';
import { Progresso, type Partida, type Slot } from './progresso';
import { Menu } from './menu';
import { Provador } from './provador';
import { Ajustes } from './ajustes';
import { criarDefensoria, criarEscola, criarEstacao, criarPaco, criarPosto, type Interior, type Retangulo } from './interiores';
import { criarNiteroi } from './niteroi';
import { criarObras } from './obras';
import { criarCercado } from './cercado';
import { criarMarinha } from './marinha';
import { Trabalhadores, type Trabalhador } from './trabalhadores';
import { Rastro, type TipoRastro } from './rastro';
import { CAPITULOS, ELOGIOS_TEO, FALA_FINAL, PROVOCACOES_TEO, mostrarCena } from './historia';
import { Multiplayer } from './multiplayer';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CASOS, IX, ORGAOS, TITULOS, type Caso, type Escolha, type Orgao, type Pista } from './dados';
import { bloqueado, cam, redimensionar, renderer, scene, sign, sun } from './motor';
import { TelaCarregamento } from './carregamento';
import { carregarCenario, montarCenario } from './cenario';
import { carregarMapa } from './mapa';
import { calcularLugares } from './lugares';
import { criarClaustro, PORTA_DENTRO } from './claustro';
import { criarCentral, PORTAS_CENTRAL, SALA_CENTRAL } from './central';
import { atualizarNpcs, criarNpcs, criarPaginas, Marvin, MANOBRAS, pessoa, seloOk, type Boneco, type Manobra, type Npc } from './personagens';
import { Transito } from './transito';
import { Controles, PITCH_PADRAO } from './controles';
import { Ranking } from './ranking';
import { Minimapa, type Marcador } from './minimapa';
import { Pedestres } from './pedestres';
import { Som } from './som';
import { digitando } from './digitando';
import { Wobbly, criarCasa } from './wobbly';
import { lerFotos } from './wobbly/diversao';
import type { Interacao } from './wobbly/ctx';
import { Tutorial } from './tutorial';
import { Dupla } from './dupla';
import { Gps, type Lugar } from './gps';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Sala = 'convento' | 'central' | 'paco' | 'estacao' | 'escola' | 'posto' | 'defensoria' | 'niteroi' | 'casa';
/** porta entre a rua e um interior */
interface Porta { nome: string; sala: Sala; fora: THREE.Vector3; frente: number; dentro: THREE.Vector3; rumoDentro: number; saida: THREE.Vector3 }
/** viagem de barca entre a estação da Praça XV e Niterói */
interface Viagem { nome: string; de: Sala; ponto: THREE.Vector3; para: Sala; chegada: THREE.Vector3; rumo: number }
type Alvo = { tipo: 'npc'; npc: Npc } | { tipo: 'porta'; porta: Porta; entrar: boolean } | { tipo: 'viagem'; v: Viagem } | { tipo: 'conversa'; w: Trabalhador } | { tipo: 'longe'; r: Remota } | { tipo: 'orgao'; o: Orgao } | { tipo: 'extra'; i: Interacao } | null;
/** testemunha que está em outro lugar do mapa (investigação estilo RPG) */
interface Remota { caso: string; pista: Pista; b: Boneco; marca: THREE.Sprite }

/** ponto pra onde a câmera mira (peito/cabeça do Marvin, que tem 1,75 m) */
const OLHO = 1.25;

export async function iniciarJogo(): Promise<void> {
  // ---------------------------------------------------------------- mundo
  const play = $<HTMLButtonElement>('play');
  const textoPlay = play.innerHTML;
  play.disabled = true; play.textContent = 'Carregando…';
  const tela = new TelaCarregamento({ cenario: 3.9e6, marvin: 4.9e6, mapa: 0.11e6 }, () => { play.disabled = false; play.innerHTML = textoPlay; });
  const loader = new GLTFLoader();
  carregarCenario(loader, tela);
  const marvin = new Marvin(loader, tela);
  const mapa = await carregarMapa(tela);
  const lugares = calcularLugares(mapa);
  const mp = new Multiplayer(loader, (x, z) => mapa.alturaChao(x, z));
  const cenario = montarCenario(lugares, mapa);
  criarClaustro();
  criarAlerj(mapa);
  criarTorreSe(mapa);
  const obras = criarObras(mapa);
  criarCercado(mapa);
  criarMarinha(mapa);
  {   // pista de skate da Praça XV, entre o chafariz e as Barcas, alinhada com a praça
    const c = mapa.pontos.chafariz, b = mapa.pontos.barcas, dx = c.x - b.x, dz = c.z - b.z;
    criarPistaSkate(mapa, b.x + dx * 0.47, b.z + dz * 0.47 + 6, Math.atan2(-dz, dx));
  }
  criarCentral();
  const heroi = marvin.grupo;
  const SPAWN = new THREE.Vector3(lugares.inicio.x, 0, lugares.inicio.z);
  const PORTA_FORA = new THREE.Vector3(lugares.portaConvento.x, 0, lugares.portaConvento.z);
  const frenteConvento = lugares.portaConvento.ry ?? 0;
  const PORTAS: Porta[] = [
    { nome: 'Convento do Carmo', sala: 'convento', fora: PORTA_FORA, frente: frenteConvento, dentro: new THREE.Vector3(IX, 0, 11), rumoDentro: Math.PI, saida: PORTA_DENTRO },
  ];
  for (const [chave, interna] of [['pge', PORTAS_CENTRAL.principal], ['pge_carmo', PORTAS_CENTRAL.principal], ['pge_lateral', PORTAS_CENTRAL.lateral]] as const) {
    const p = mapa.pontos[chave as keyof typeof mapa.pontos];
    if (p) PORTAS.push({ nome: 'Central do Cidadão', sala: 'central', fora: new THREE.Vector3(p.x, 0, p.z), frente: p.ry ?? 0, dentro: interna.dentro, rumoDentro: interna.rumo, saida: interna.saida });
  }
  // prédios novos e Niterói
  const iPaco = criarPaco(), iEstacao = criarEstacao(), iEscola = criarEscola(), iPosto = criarPosto(), iDef = criarDefensoria(), iNiteroi = criarNiteroi(), iCasa = criarCasa();
  /** cada sala: retângulo (câmera e minimapa), teto da câmera e nome que aparece no topo */
  const SALAS: Record<Sala, { r: Retangulo; teto: number; nome: string }> = {
    convento: { r: { x: IX, z: 0, w: 32, d: 32 }, teto: 7.5, nome: 'Dentro do Convento do Carmo' },
    central: { r: SALA_CENTRAL, teto: 5.4, nome: 'Dentro da Central do Cidadão' },
    paco: { r: iPaco.sala, teto: iPaco.teto, nome: 'Paço Imperial · Exposição' },
    estacao: { r: iEstacao.sala, teto: iEstacao.teto, nome: 'Estação das Barcas · Praça XV' },
    escola: { r: iEscola.sala, teto: iEscola.teto, nome: 'Escola Estadual' },
    posto: { r: iPosto.sala, teto: iPosto.teto, nome: 'Posto de Saúde' },
    defensoria: { r: iDef.sala, teto: iDef.teto, nome: 'Defensoria Pública' },
    niteroi: { r: iNiteroi.sala, teto: iNiteroi.teto, nome: 'Niterói · Orla' },
    casa: { r: iCasa.sala, teto: iCasa.teto, nome: 'Casa do Marvin' },
  };
  /** em que sala fica um ponto (null = rua do Centro) */
  const salaDoPonto = (x: number, z: number): Sala | null => (Object.keys(SALAS) as Sala[]).find((k) => { const r = SALAS[k].r; return Math.abs(x - r.x) <= r.w / 2 + 1 && Math.abs(z - r.z) <= r.d / 2 + 1; }) ?? null;
  const portaDe = (nome: string, sl: Sala, p: { x: number; z: number; ry?: number }, i: Interior) =>
    PORTAS.push({ nome, sala: sl, fora: new THREE.Vector3(p.x, 0, p.z), frente: p.ry ?? 0, dentro: i.dentro, rumoDentro: i.rumo, saida: i.saida });
  portaDe('Paço Imperial', 'paco', mapa.pontos.paco, iPaco);
  portaDe('Estação das Barcas', 'estacao', mapa.pontos.barcas, iEstacao);
  // escola e posto: entrada na calçada, com placa num poste e um tapete de luz marcando a porta
  const naRua = (nome: string, t: number, lado: number, dx: number, dz: number) => { const r = mapa.naRua(nome, t, lado); return r ? { ...mapa.livreNaCalcada(r.x, r.z), ry: r.ry } : { ...mapa.livreNaCalcada(mapa.pontos.chafariz.x + dx, mapa.pontos.chafariz.z + dz), ry: 0 }; };
  const entradaRua = (texto: string, bg: string, fg: string, p: { x: number; z: number; ry?: number }) => {
    // poste ao lado da porta, mas sempre na calçada (nunca na pista nem dentro do prédio)
    let px = p.x + 1.4, pz = p.z;
    if (mapa.naPista(px, pz) || mapa.bloqueado(px, pz, 0.6)) { px = p.x - 1.4; if (mapa.naPista(px, pz) || mapa.bloqueado(px, pz, 0.6)) ({ x: px, z: pz } = mapa.livreNaCalcada(p.x, p.z)); }
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1f2a36 }));
    poste.position.set(px, 1.6, pz); poste.castShadow = true; scene.add(poste);
    for (const k of [0, Math.PI]) sign(texto, 3, 0.62, bg, fg, px, 3.1, pz, (p.ry ?? 0) + Math.PI / 2 + k);
    mapa.obstaculos.push({ x: px, z: pz, r: 0.15 });
  };
  const pEscola = naRua('Rua da Assembléia', 0.78, -1, 30, 40), pPosto = naRua('Rua do Ouvidor', 0.3, -1, -30, 40);
  // Defensoria e Ministérios Públicos nos endereços reais (Castelo e Rua México)
  const pDef = mapa.pontos.defensoria ?? naRua('Rua da Assembléia', 0.2, 1, 40, -20);
  entradaRua('ESCOLA ESTADUAL', '#1f4d3a', '#ffffff', pEscola); entradaRua('POSTO DE SAÚDE · SUS', '#1f9d55', '#ffffff', pPosto);
  portaDe('Escola Estadual', 'escola', pEscola, iEscola);
  portaDe('Posto de Saúde', 'posto', pPosto, iPosto);
  // Casa do Marvin: apartamento na Rua do Ouvidor, onde se montam os móveis da loja
  const pCasa = naRua('Rua do Ouvidor', 0.62, 1, -40, 30);
  entradaRua('CASA DO MARVIN', '#3d8bfd', '#ffffff', pCasa);
  portaDe('Casa do Marvin', 'casa', pCasa, iCasa);
  entradaRua('DEFENSORIA PÚBLICA', '#0a6b4f', '#ffffff', pDef);
  portaDe('Defensoria Pública', 'defensoria', pDef, iDef);
  /** MPRJ, MPT e MPF: atendente na porta que recebe os casos (sem interior) */
  const balcoes: { o: Orgao; x: number; z: number }[] = [];
  for (const o of ['mprj', 'mpt', 'mpf'] as const) {
    const p = mapa.pontos[o]; if (!p) continue;
    const og = ORGAOS[o];
    entradaRua(og.curto === 'MPRJ' ? 'MINISTÉRIO PÚBLICO RJ' : og.curto === 'MPT' ? 'MINISTÉRIO PÚB. TRABALHO' : 'MINISTÉRIO PÚB. FEDERAL', og.cor, '#ffffff', p);
    const at = pessoa(Number.parseInt(og.cor.slice(1), 16), 0x8d5524, 0x111111, 0x2b3a55, { gravata: 0xf2b705 });
    at.grupo.position.set(p.x, 0, p.z); at.grupo.rotation.y = p.ry ?? 0; scene.add(at.grupo);
    const t = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, depthWrite: false }));
    t.rotation.x = -Math.PI / 2; t.position.set(p.x, mapa.alturaChao(p.x, p.z) + 0.04, p.z); scene.add(t);
    mapa.obstaculos.push({ x: p.x, z: p.z, r: 0.35 });
    // onde o jogador fica pra falar com o atendente: na frente da porta, num lugar que dá pra chegar andando
    // (cálculo de ~1 s: guardado no navegador, refeito só quando o mapa muda)
    const chave = `dc_balcao_${o}_${mapa.dados.predios.length}_${Math.round(p.x)}_${Math.round(p.z)}`;
    let pe: { x: number; z: number } | null = null;
    try { pe = JSON.parse(localStorage.getItem(chave) ?? 'null') as { x: number; z: number } | null; } catch { /* */ }
    if (!pe) { pe = mapa.alcancavelPerto(p.x + Math.sin(p.ry ?? 0) * 1.4, p.z + Math.cos(p.ry ?? 0) * 1.4, lugares.inicio.x, lugares.inicio.z); try { localStorage.setItem(chave, JSON.stringify(pe)); } catch { /* */ } }
    balcoes.push({ o, x: pe.x, z: pe.z });
    if (Math.hypot(pe.x - p.x, pe.z - p.z) > 3) { at.grupo.position.set(pe.x, 0, pe.z); t.position.set(pe.x, mapa.alturaChao(pe.x, pe.z) + 0.04, pe.z); }
  }
  // tapete de luz em cada porta da rua (pra achar as entradas)
  const tapeteM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, depthWrite: false });
  for (const pt of PORTAS) { const t = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 32), tapeteM); t.rotation.x = -Math.PI / 2; t.position.set(pt.fora.x, mapa.alturaChao(pt.fora.x, pt.fora.z) + 0.04, pt.fora.z); scene.add(t); }
  // barca: estação da Praça XV ↔ estação Arariboia
  const VIAGENS: Viagem[] = [
    { nome: '⛴️ Embarcar para Niterói', de: 'estacao', ponto: iEstacao.embarque, para: 'niteroi', chegada: iNiteroi.dentro, rumo: 0 },
    { nome: '⛴️ Voltar de barca para o Rio', de: 'niteroi', ponto: iNiteroi.saida, para: 'estacao', chegada: iEstacao.embarque.clone().add(new THREE.Vector3(0, 0, 2.2)), rumo: Math.PI },
  ];
  const trabalhadores = new Trabalhadores(mapa);
  let sala: Sala | null = null;
  heroi.position.copy(SPAWN); heroi.rotation.y = frenteConvento;
  const npcs = criarNpcs((c) => {
    const base = c.local ? lugares.casos[c.local] : { x: c.x ?? IX, z: c.z ?? 0 };
    return c.desloc ? mapa.livrePerto(base.x + c.desloc[0], base.z + c.desloc[1]) : base;
  });
  // testemunhas espalhadas pelo mapa: aparecem quando o caso é aberto e somem depois de ouvidas
  const pontoLonge = (l: NonNullable<Pista['longe']>['lugar']) => {
    if (typeof l !== 'string') return l;
    const base = l === 'comercio' ? lugares.casos.comercio : mapa.pontos[l];
    return mapa.livreNaCalcada(base.x + 3, base.z + 3);
  };
  const marcaLonge = new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#1d8fe0'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), depthTest: false });
  const remotas: Remota[] = [];
  for (const c of CASOS) for (const pista of c.pistas ?? []) {
    if (!pista.longe) continue;
    const pt = pontoLonge(pista.longe.lugar), b = pessoa([0x48cae4, 0xffd166, 0xef476f, 0x06d6a0, 0x9b5de5][remotas.length % 5]!);
    b.grupo.position.set(pt.x, 0, pt.z); b.grupo.visible = false; scene.add(b.grupo);
    const marca = new THREE.Sprite(marcaLonge); marca.scale.set(0.8, 0.8, 1); marca.position.set(pt.x, 2.5, pt.z); marca.visible = false; marca.renderOrder = 6; scene.add(marca);
    remotas.push({ caso: c.id, pista, b, marca });
  }
  /** testemunha longe ativa: o caso já foi aberto, não foi resolvido e ela ainda não foi ouvida */
  const remotaAtiva = (r: Remota) => caderno.has(r.caso) && !resolvidosIds.has(r.caso) && !caderno.get(r.caso)!.includes(r.pista);
  const clima = new Clima(mapa);
  const progresso = new Progresso();
  const rastro = new Rastro();
  const paginas = criarPaginas([...lugares.paginas, [IX - 12, -12], [IX + 12, 10]]);
  const transito = new Transito(mapa);
  const estatua = mapa.dados.predios.find((p) => p.nome === 'Estátua do General Osório');
  const centroDe = (a: [number, number][]) => ({ x: a.reduce((s2, p) => s2 + p[0], 0) / a.length, z: a.reduce((s2, p) => s2 + p[1], 0) / a.length });
  const pontosTuristicos = [mapa.pontos.chafariz, mapa.pontos.paco, mapa.pontos.arco, mapa.pontos.barcas, mapa.pontos.convento, mapa.pontos.igreja, mapa.pontos.tiradentes]
    .concat(estatua ? [centroDe(estatua.aneis[0]!)] : []);
  const pedestres = new Pedestres(mapa, 70, pontosTuristicos);
  transito.pedestres = () => pedestres.posicoes();
  pedestres.sinal = transito.sinal;
  const som = new Som();
  addEventListener('keydown', (e) => { if (digitando(e)) return; if (e.key.toLowerCase() === 'n' && !e.repeat) { ajustes.mudar({ mudo: !ajustes.v.mudo }); notinha(ajustes.v.mudo ? '🔇 Som desligado' : '🔊 Som ligado', 'var(--ink)'); } });
  /** sino do VLT: toca quando um VLT se aproxima (por VLT: última distância e tempo até poder tocar de novo) */
  const sinos = new Map<number, { d: number; espera: number }>();
  function sinoDoVlt(dt: number): void {
    if (dentro || !ajustes.v.somVlt) return;
    transito.estado().forEach((e, i) => {
      if (!e.vlt) return;
      const d = Math.hypot(e.x - heroi.position.x, e.z - heroi.position.z);
      const st = sinos.get(i) ?? { d, espera: 0 };
      st.espera -= dt;
      // o VLT toca o sino com frequência andando no meio dos pedestres: a cada 3–5 s enquanto estiver por perto
      if (d < 60 && Math.abs(d - st.d) > 0.01 && st.espera <= 0) {
        // lado: posição do VLT em relação à direção da câmera
        const fx = -Math.sin(ctl.yaw), fz = -Math.cos(ctl.yaw), dx = (e.x - heroi.position.x) / (d || 1), dz = (e.z - heroi.position.z) / (d || 1);
        som.sinoVlt(Math.min(1, 1.1 - d / 60), fx * dz - fz * dx < 0 ? 0.6 : -0.6);
        st.espera = 3 + Math.random() * 2;
      }
      st.d = d; sinos.set(i, st);
    });
  }

  // ponto de partida: na porta da Casa do Marvin (Rua do Ouvidor), de costas pra porta, olhando pra rua
  const cpBarcas = mapa.livrePerto(lugares.barcas.x - Math.sin(lugares.barcas.ry ?? 0) * 6, lugares.barcas.z - Math.cos(lugares.barcas.ry ?? 0) * 6);
  const frenteCasa = pCasa.ry ?? 0;
  const casaInicio = { x: pCasa.x + Math.sin(frenteCasa) * 2.5, z: pCasa.z + Math.cos(frenteCasa) * 2.5 };
  heroi.position.set(casaInicio.x, 0, casaInicio.z); heroi.rotation.y = frenteCasa;
  // câmera do lado da rua, olhando o Marvin com a porta da casa ao fundo (atrás dele fica o poste da placa)
  const yawInicial = frenteCasa + 0.5, rumoInicial = frenteCasa;
  // catracas nas duas pontas de cada plataforma do VLT (entrada da estação)
  for (const { a, b } of mapa.dados.plataformasVlt ?? []) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, rumo = Math.atan2(dx, dz);
    criarCatracas(mapa, a[0] + ux * 1.5, a[1] + uz * 1.5, rumo, 2);
    criarCatracas(mapa, b[0] - ux * 1.5, b[1] - uz * 1.5, rumo, 2);
  }
  const bloqueadoAgora = (x: number, z: number) => (dentro ? bloqueado(x, z) : mapa.bloqueado(x, z));
  const ctl = new Controles();
  const ranking = new Ranking();
  // ajustes: som, sensibilidade e lado dos controles (salvos no aparelho)
  const ajustes = new Ajustes();
  ajustes.aoMudar = (v) => { som.configurar(v.volume, v.mudo); ctl.sensibilidade = v.sensibilidade; ctl.invX = v.inverterX ? -1 : 1; ctl.invY = v.inverterY ? -1 : 1; };
  ajustes.aplicar();
  let salvarEm = performance.now() + 20000, salvos = 0;

  // ---------------------------------------------------------------- estado
  let pausado = true, pontos = 0, resolvidos = 0, paginasPegas = 0, vidas = 3, alvo: Alvo = null, invencivel = 0, dentro = false, rumo = frenteConvento;
  ctl.aoPular = () => {
    if (pausado) return;
    // de skate, no ar: 2º espaço = kickflip (com Shift = 360 flip)
    if (marvin.skate && !marvin.noChao) {
      // Espaço no ar: 1ª manobra do veículo; com Shift, a 2ª (sem veículo: skate, kickflip / 360 flip)
      const par = wob.veiculo ? wob.veiculo.manobras : (['kickflip', '360flip'] as const);
      const m = par?.[ctl.correndo ? 1 : 0];
      if (m && marvin.manobra(m)) mp.evento(m);
      return;
    }
    if (marvin.noChao && !wob.travado) { mp.evento('pulo'); som.boing(0.08); }
    if (!wob.travado) marvin.pular();
  };
  ctl.podeTravar = () => !pausado;
  // PC: dica "clique pra controlar a câmera" e solta o mouse quando abre caso/menu
  const dicaMouse = $('dicamouse');
  function atualizarMouse(): void {
    if (pausado && ctl.travado) document.exitPointerLock();
    dicaMouse.hidden = !(ctl.pc && comecou && !pausado && !ctl.travado);
  }
  document.addEventListener('pointerlockchange', atualizarMouse);
  let decorrido = 0, combo = 0, comecou = false, nick = '';
  /** escolhas que mudam o que vem depois, capítulo da história (índice em CAPITULOS) e pistas anotadas */
  const escolhas = new Set<Escolha>();
  /** casos resolvidos que ainda precisam ser entregues na Defensoria (id → moedas), e os já entregues */
  const aEntregar = new Map<string, number>();
  const entregues = new Set<string>();
  let capitulo = 0;
  const caderno = new Map<string, Pista[]>();
  const resolvidosIds = new Set<string>();
  const CASOS_NOITE = CASOS.filter((c) => c.quando === 'noite').map((c) => c.id);
  /** caso pode ser feito agora? (noite, escolha feita antes, capítulo da história) */
  const disponivel = (c: Caso) => (!c.requer || escolhas.has(c.requer)) && (!c.capitulo || capitulo + 1 >= c.capitulo) && (c.quando !== 'noite' || clima.noite);
  /** casos que existem nesta partida (o do Seu Joaquim só se você ajudou ele) */
  const totalCasos = () => CASOS.filter((c) => !c.requer || escolhas.has(c.requer)).length;

  const act = $<HTMLButtonElement>('act'), modal = $('modal'), mcard = $('mcard'), toast = $('toast'), place = $('place'), fade = $('fade');
  let timerToast = 0;
  /** aviso grande no meio da tela: coisas importantes (missão da história, nível, capítulo, perigo) */
  function avisar(msg: string, cor = 'var(--bad)'): void {
    toast.textContent = msg; toast.style.background = cor; toast.hidden = false;
    clearTimeout(timerToast); timerToast = window.setTimeout(() => { toast.hidden = true; }, 1700);
  }
  // avisos pequenos (desafio, manobra, página, missão do dia...): plaquinhas que aparecem ao lado do painel da missão
  const feed = document.createElement('div'); feed.id = 'feed'; feed.setAttribute('aria-live', 'polite'); document.body.append(feed);
  function posicionarFeed(): void {
    const lado = $('ladoDireito'), recolhido = lado.classList.contains('na-lateral');
    const r = (recolhido ? $('abaPainel') : lado).getBoundingClientRect();
    feed.style.left = 'auto';
    if (r.left > 260) { feed.style.top = `${r.top}px`; feed.style.right = `${innerWidth - r.left + 8}px`; }   // tela larga: à esquerda do painel
    else { feed.style.top = `${r.top + 4}px`; feed.style.right = `${innerWidth - r.right + 6}px`; }        // celular: por cima do canto do painel
  }
  function notinha(msg: string, cor = 'var(--ok)'): void {
    posicionarFeed();
    const n = document.createElement('div'); n.className = 'nota'; n.textContent = msg; n.style.setProperty('--cor', cor);
    feed.prepend(n);
    while (feed.children.length > 3) feed.lastElementChild!.remove();
    setTimeout(() => { n.classList.add('saindo'); setTimeout(() => n.remove(), 300); }, 2600);
  }

  // ---------------------------------------------------------------- missões e HUD
  const feito = (id: string) => npcs.find((n) => n.id === id)?.feito ?? false;
  /** cada missão: texto, quando está cumprida e quais casos o mapinha aponta */
  const MISSOES: { txt: string; ok: () => boolean; casos?: string[]; paginas?: boolean; defensoria?: boolean }[] = [
    { txt: 'Entre no Convento do Carmo e fale com a Dra. Helena', ok: () => feito('proc'), casos: ['proc'] },
    { txt: 'Investigue o caso do Protocolo do Convento', ok: () => feito('info'), casos: ['info'] },
    { txt: 'O erro foi de um órgão do Estado: leve o caso à recepção da Central do Cidadão (Rua do Carmo)', ok: () => entregues.has('info'), defensoria: true },
    { txt: 'Junte 3 páginas da CF (§ douradas)', ok: () => paginasPegas >= 3, paginas: true },
    { txt: 'Atravesse a Primeiro de Março pela faixa e vá ao Paço Imperial', ok: () => feito('paco'), casos: ['paco'] },
    { txt: 'Entre no Paço e investigue a exposição', ok: () => feito('censura'), casos: ['censura'] },
    { txt: 'Investigue o Arco do Teles, o ato na praça e a roleta das Barcas', ok: () => ['arco', 'barcas', 'ato'].every(feito), casos: ['arco', 'barcas', 'ato'] },
    { txt: 'Entre na estação das Barcas e ajude o Seu Jorge', ok: () => feito('gratuidade'), casos: ['gratuidade'] },
    { txt: 'Investigue a loja, o terreiro e a delegacia', ok: () => ['loja', 'terreiro', 'preso'].every(feito), casos: ['loja', 'terreiro', 'preso'] },
    { txt: 'Entre na Escola Estadual e no Posto de Saúde', ok: () => ['escola', 'imigrante'].every(feito), casos: ['escola', 'imigrante'] },
    { txt: 'Pegue a barca para Niterói e resolva os 3 casos de lá', ok: () => ['praia', 'baia', 'transporte'].every(feito), casos: ['praia', 'baia', 'transporte'] },
    { txt: 'Espere a noite (os postes acendem) e volte ao Arco do Teles', ok: () => feito('calcada'), casos: ['calcada'] },
    { txt: 'De noite, enfrente o Barão do Descaso na Praça XV', ok: () => feito('barao'), casos: ['barao'] },
    { txt: 'Feche todos os casos', ok: () => resolvidos >= totalCasos() },
  ];

  let missao = 0, ultimoNivel = 0;

  // ---------------------------------------------------------------- desafios (paralelos à história)
  const est = { distSkate: 0, maxAr: 0, ar: 0, decolTempos: [] as number[], decolAnt: 0, faixasVerde: 0, naFaixa: false, visitas: new Set<string>(), acenos: 0, dancouBarcas: false, manobras: [] as Manobra[] };
  const pontosVisita: [string, { x: number; z: number }][] = [['Chafariz', mapa.pontos.chafariz], ['Arco do Teles', mapa.pontos.arco], ['Paço Imperial', mapa.pontos.paco]];
  const desafios = new Desafios([
    { id: 'skate', txt: '🛹 Suba no skate (tecla K)', xp: 20, ok: () => marvin.skate },
    { id: 'rampa', txt: '🛫 Decole numa rampa da pista de skate', xp: 30, ok: () => marvin.decolagens > 0 && marvin.skate },
    { id: 'ar', txt: '🦅 Fique 1 s no ar de skate', xp: 40, ok: () => est.maxAr >= 1, prog: () => `${est.maxAr.toFixed(1)} s` },
    { id: 'combo', txt: '🔥 3 decolagens em 10 s', xp: 50, ok: () => est.decolTempos.filter((x) => t - x < 10).length >= 3 },
    { id: 'dist', txt: '🏁 Ande 300 m de skate', xp: 40, ok: () => est.distSkate >= 300, prog: () => `${Math.floor(est.distSkate)}/300 m` },
    { id: 'kickflip', txt: '🌀 Kickflip (Espaço 2× no skate)', xp: 30, ok: () => est.manobras.includes('kickflip') },
    { id: 'mortal', txt: '🛼 Mortal de patins (Shift + Espaço 2×)', xp: 40, ok: () => est.manobras.includes('mortal') },
    { id: 'tailwhip', txt: '🚲 Tailwhip de bike ou patinete (Espaço 2×)', xp: 40, ok: () => est.manobras.includes('tailwhip') },
    { id: '360flip', txt: '💫 360 Flip (Shift + Espaço 2×)', xp: 40, ok: () => est.manobras.includes('360flip') },
    { id: 'manobras', txt: '🤘 Acerte 5 manobras', xp: 50, ok: () => est.manobras.length >= 5, prog: () => `${Math.min(5, est.manobras.length)}/5` },
    { id: 'faixa', txt: '🚦 Atravesse 3x na faixa com sinal fechado pros carros', xp: 40, ok: () => est.faixasVerde >= 3, prog: () => `${est.faixasVerde}/3` },
    { id: 'turista', txt: '🗺️ Visite o Chafariz, o Arco do Teles e o Paço', xp: 40, ok: () => est.visitas.size >= 3, prog: () => `${est.visitas.size}/3` },
    { id: 'acenar', txt: '👋 Acene (gesto 1) para 3 pessoas na rua', xp: 30, ok: () => est.acenos >= 3, prog: () => `${est.acenos}/3` },
    { id: 'danca', txt: '🕺 Dance (gesto 2) na frente das Barcas', xp: 30, ok: () => est.dancouBarcas },
  ], (d) => { pontos += d.xp; progresso.ganhar(5); hud(); notinha(`🏅 Desafio: ${d.txt.replace(/^\S+ /, '')} +${d.xp} XP · +R$ 5`, '#b8860b'); });
  // missões diárias (fora da história): ganham moedas; fechar as 3 dá bônus e conta a sequência de dias
  const diarias = new Diarias(() => progresso.diarias, (e) => progresso.guardarDiarias(e), (r) => {
    progresso.ganhar(r.moedas, r.saber); hud();
    if (r.todas) { marvin.comemorar(); som.bipe(); avisar(`📅 Missões do dia completas! +R$ ${r.moedas}${r.saber ? ` · 🧠 +${r.saber}` : ''}${diarias.estado.seq > 1 ? ` · 🔥 ${diarias.estado.seq} dias seguidos` : ''}`, '#b8860b'); }
    else notinha(`📅 Missão do dia: ${r.missao!.txt.replace(/^\S+ /, '')} · +R$ ${r.moedas}`, '#b8860b');
  });
  const lugaresDiaria: [string, { x: number; z: number } | undefined][] = Object.entries(mapa.pontos);
  // ---------------------------------------------------------------- pegada Wobbly Life (corpo molenga, empregos, presentes, casa…)
  const wob = new Wobbly({
    mapa, marvin, heroi, ctl, som, progresso, pedestres, transito, notinha, avisar,
    falar: (quem, fala, tom = 1) => falarBalao(quem, fala, tom),
    dentro: () => dentro, sala: () => sala, ativo: () => comecou && !pausado,
    ganharXp: (xp) => { pontos += xp; hud(); },
    diaria: (tipo, n = 1) => diarias.registrar(tipo, n),
  }, (id) => { marvin.gesto(id); mp.balao(heroi, id); mp.evento(id); });
  // travessia de barquinho (Wobbly): boia no mar da Praça XV ↔ píer em Niterói
  const trocarDeLugar = (fazer: () => void, msg: string) => {
    pausado = true; act.hidden = true; fade.style.opacity = '1';
    setTimeout(() => { fazer(); posicionarCamera(true); fade.style.opacity = '0'; pausado = false; avisar(msg, 'var(--ok)'); }, 450);
  };
  wob.pilotar.aoIrNiteroi = () => trocarDeLugar(() => {
    dentro = true; sala = 'niteroi'; heroi.position.copy(iNiteroi.dentro); rumo = iNiteroi.rumo; heroi.rotation.y = rumo; ctl.yaw = rumo + Math.PI;
  }, '🛬 Chegou em Niterói! (a volta é pelo barquinho no píer)');
  // objeto arremessado acerta amigo do multiplayer: ele cai (na tela dele e na de todos); e quando me acertam, eu caio
  // missão em dupla: dois círculos no Centro, cada amigo num, ao mesmo tempo
  const dupla = new Dupla(mapa, () => mp.amigos(), (premio, parceiro) => { progresso.ganhar(premio); som.plim(); marvin.comemorar(); avisar(`👯 Missão em dupla com ${parceiro}! +R$ ${premio}`, 'var(--ok)'); });
  wob.objetos.amigos = () => mp.amigos();
  wob.objetos.amigoNoColo = () => mp.carregando;
  wob.objetos.aoAgarrarAmigo = (id) => mp.agarrar(id);
  wob.objetos.aoArremessarAmigo = (vx, vz) => mp.arremessar(vx, vz);
  // fui jogado longe pelo amigo: corpo molenga voando
  mp.aoSerArremessado = (vx, vz) => { wob.molenga.tombar('objeto', Math.min(16, Math.hypot(vx, vz) * 1.2), { x: vx, z: vz }, 6); avisar('🌀 Você foi arremessado!', 'var(--bad)'); };
  /** no colo de um amigo: fico deitado nos braços dele; Espaço escapa */
  function noColo(): void {
    if (mp.carregadoPor === null) return;
    const p = mp.posicaoDe(mp.carregadoPor);
    if (!p || dentro || treino) { mp.escapar(); return; }
    if (ctl.tecla(' ')) { mp.escapar(); heroi.rotation.set(0, heroi.rotation.y, 0); notinha('💨 Escapou!', 'var(--ok)'); return; }
    heroi.position.set(p.x + Math.sin(p.rot) * 0.6, p.y + 1.1, p.z + Math.cos(p.rot) * 0.6);
    heroi.rotation.set(0, p.rot + Math.PI / 2, -Math.PI / 2, 'YXZ');
  }
  wob.objetos.aoAcertarAmigo = (id, dx, dz, f) => mp.acertar(id, dx, dz, f);
  mp.aoSerAcertado = (quem, dx, dz, f) => {
    if (treino || pausado || dentro) return;
    wob.molenga.tombar('objeto', Math.max(6, f), { x: dx, z: dz });
    avisar(`💥 ${quem} te acertou!`, 'var(--bad)');
  };
  // avião/helicóptero bateu: tela vermelha rápida e o Marvin reaparece no ponto de partida do veículo
  wob.pilotar.aoCair = (fazer, msg) => {
    pausado = true; act.hidden = true; fade.style.background = '#7a0f0f'; fade.style.opacity = '1';
    setTimeout(() => { fazer(); posicionarCamera(true); fade.style.opacity = '0'; pausado = false; invencivel = 2; avisar(msg, 'var(--bad)'); setTimeout(() => { fade.style.background = ''; }, 500); }, 600);
  };
  wob.pilotar.aoVoltarRio = () => trocarDeLugar(() => { dentro = false; sala = null; wob.pilotar.chegarDoMar(); }, '🚤 De volta à Baía, perto da Praça XV');
  const ultimaPos = { x: NaN, z: NaN };
  let checaDesafios = 0, salvaDiarias = 0;
  function acompanharDesafios(dt: number): void {
    if (!comecou || pausado) return;
    if (marvin.skate && marvin.noChao) { est.distSkate += velSkate.length() * dt; diarias.registrar('skate_m', velSkate.length() * dt); }
    // caminhada: o quanto o herói andou a pé (pulos de teleporte/porta, acima de 3 m num quadro, não contam)
    const passo = Math.hypot(heroi.position.x - ultimaPos.x, heroi.position.z - ultimaPos.z);
    if (!marvin.skate && !dentro && passo > 0.01 && passo < 3) diarias.registrar('pe_m', passo);
    ultimaPos.x = heroi.position.x; ultimaPos.z = heroi.position.z;
    if (marvin.skate && !marvin.noChao) { est.ar += dt; est.maxAr = Math.max(est.maxAr, est.ar); } else est.ar = 0;
    if (marvin.decolagens > est.decolAnt) { est.decolAnt = marvin.decolagens; if (marvin.skate) { est.decolTempos.push(t); diarias.registrar('decolagem'); } }
    // faixa: conta ao entrar numa zebra com o sinal fechado pros carros
    const s = transito.sinal, hx = heroi.position.x, hz = heroi.position.z;
    const f = dentro ? undefined : s.faixas.find((fa) => {
      const ox = hx - fa.x, oz = hz - fa.z;
      return Math.abs(ox * Math.sin(fa.rumo) + oz * Math.cos(fa.rumo)) < 1.6 && Math.abs(ox * Math.cos(fa.rumo) - oz * Math.sin(fa.rumo)) < fa.larg / 2;
    });
    if (f && !est.naFaixa && s.cor(f) === 'vermelho') { est.faixasVerde++; diarias.registrar('faixa'); }
    est.naFaixa = !!f;
    for (const [n, p] of pontosVisita) if (!dentro && Math.hypot(hx - p.x, hz - p.z) < 12) est.visitas.add(n);
    for (const [n, p] of lugaresDiaria) if (p && !dentro && Math.hypot(hx - p.x, hz - p.z) < 12) diarias.registrar('lugar', 1, n);
    checaDesafios += dt;
    if (checaDesafios > 0.25) { checaDesafios = 0; desafios.atualizar(); }
    salvaDiarias += dt;
    if (salvaDiarias > 3) { salvaDiarias = 0; diarias.salvarSePreciso(); }
  }

  // ---------------------------------------------------------------- mapinha de objetivos
  const minimapa = new Minimapa(mapa);
  // mapa completo (M) com legenda e GPS até o lugar marcado
  const gps = new Gps(mapa, minimapa, (): Lugar[] => {
    const p = mapa.pontos, L: Lugar[] = [];
    const marco = (emoji: string, nome: string, q?: { x: number; z: number }) => { if (q) L.push({ cat: '🏛️ Lugares', emoji, nome, x: q.x, z: q.z }); };
    marco('🏛️', 'Central do Cidadão', p.pge); marco('⛪', 'Convento do Carmo', p.convento); marco('⛪', 'Igreja do Carmo', p.igreja); marco('👑', 'Paço Imperial', p.paco);
    marco('🧱', 'Arco do Teles', p.arco); marco('⛴️', 'Estação das Barcas', p.barcas); marco('🏛️', 'Palácio Tiradentes (ALERJ)', p.tiradentes); marco('⛲', 'Chafariz', p.chafariz);
    marco('⚖️', 'Defensoria Pública', p.defensoria); marco('⚖️', 'MPRJ', p.mprj); marco('⚖️', 'MPT', p.mpt); marco('⚖️', 'MPF', p.mpf);
    for (const n of npcs) if (!n.feito && disponivel(CASOS[n.i]!)) { const q = posNpc(n); L.push({ cat: '❓ Casos', emoji: '❓', nome: `Caso: ${CASOS[n.i]!.p}`, x: q.x, z: q.z }); }
    paginas.forEach((pg, i) => { if (!pg.pega) L.push({ cat: '📜 Páginas da CF', emoji: '📜', nome: `Página ${i + 1}`, x: pg.sprite.position.x, z: pg.sprite.position.z }); });
    for (const e of wob.empregos.lugares) L.push({ cat: '💼 Empregos', ...e });
    for (const v of wob.pilotar.lugares) L.push({ cat: '🚁 Veículos', ...v });
    return L;
  }, { x: SPAWN.x, z: SPAWN.z });
  minimapa.aoClicar = () => gps.alternar();
  gps.aoAbrir = (aberto) => { if (comecou) pausado = aberto || !modal.hidden; };
  // voz do GPS (TTS): botão do mapa e Ajustes mexem na mesma opção; no mudo, o GPS também fica quieto
  const aplicarAntes = ajustes.aoMudar;
  ajustes.aoMudar = (v) => { aplicarAntes(v); gps.voz = v.vozGps && !v.mudo; };
  gps.aoVoz = (on) => ajustes.mudar({ vozGps: on });
  gps.voz = ajustes.v.vozGps && !ajustes.v.mudo;
  minimapa.mostrar(false);
  const interior = (m: Marcador) => m.x > IX - 100;
  const posNpc = (n: Npc): Marcador => ({ x: n.boneco.grupo.position.x, z: n.boneco.grupo.position.z, feito: n.feito });
  /** o mais perto do Marvin, preferindo os do mesmo lado (dentro/fora do Convento) */
  function maisPerto(ms: Marcador[]): Marcador | null {
    let melhor: Marcador | null = null, dm = Infinity;
    for (const m of ms) {
      const d = Math.hypot(m.x - heroi.position.x, m.z - heroi.position.z) + (interior(m) === dentro ? 0 : 1e5);
      if (d < dm) { dm = d; melhor = m; }
    }
    return melhor;
  }
  /** onde fica o objetivo da missão atual (se estiver do outro lado da porta, aponta pra porta) */
  function alvoMissao(): Marcador | null {
    const m = MISSOES[missao];
    const ativos = npcs.filter((n) => !n.feito && disponivel(CASOS[n.i]!));
    let a: Marcador | null = null;
    if (!m) return null;
    // testemunha longe de um caso da missão tem prioridade: sem ela não dá pra fechar o caso
    const longe = remotas.filter((r) => remotaAtiva(r) && (!m.casos || m.casos.includes(r.caso))).map((r) => ({ x: r.b.grupo.position.x, z: r.b.grupo.position.z }));
    if (m.defensoria) a = { x: SALA_CENTRAL.x, z: SALA_CENTRAL.z - 1.2 };
    else if (m.paginas) a = maisPerto(paginas.filter((p) => !p.pega).map((p) => ({ x: p.sprite.position.x, z: p.sprite.position.z })));
    else if (longe.length) a = maisPerto(longe);
    else a = maisPerto((m.casos ? ativos.filter((n) => m.casos!.includes(n.id)) : ativos).map(posNpc));
    if (!a) return null;
    return rota(a);
  }
  /** caminho até o alvo passando pelas portas e pela barca: devolve o próximo ponto a seguir */
  function rota(a: Marcador): Marcador {
    const destino = salaDoPonto(a.x, a.z), aqui = dentro ? sala : null;
    if (destino === aqui) return a;
    const v = (de: Sala) => VIAGENS.find((x) => x.de === de)!.ponto;
    if (aqui === 'niteroi') return { x: v('niteroi').x, z: v('niteroi').z };            // volta de barca
    if (destino === 'niteroi') {
      if (aqui === 'estacao') return { x: v('estacao').x, z: v('estacao').z };          // portão de embarque
      if (aqui) { const p = PORTAS.find((q) => q.sala === aqui)!; return { x: p.saida.x, z: p.saida.z }; }
      const p = PORTAS.find((q) => q.sala === 'estacao')!; return { x: p.fora.x, z: p.fora.z };
    }
    if (aqui) { const p = PORTAS.find((q) => q.sala === aqui)!; return { x: p.saida.x, z: p.saida.z }; }
    const p = PORTAS.find((q) => q.sala === destino)!; return { x: p.fora.x, z: p.fora.z };
  }
  function atualizarMissoes(): void {
    while (missao < MISSOES.length && MISSOES[missao]!.ok()) { missao++; pontos += 50; progresso.ganhar(5); avisar('⭐ Missão cumprida! +50 XP · +R$ 5', 'var(--ok)'); }
    $('qtext').textContent = MISSOES[missao]?.txt ?? 'Todas as missões feitas!';
    const nv = Math.min(TITULOS.length - 1, Math.floor(pontos / 250));
    $('lvl').textContent = `Nível ${nv + 1} · ${TITULOS[nv]}`;
    $('xpfill').style.width = `${nv === TITULOS.length - 1 ? 100 : (pontos % 250) / 2.5}%`;
    if (nv > ultimoNivel) { ultimoNivel = nv; setTimeout(() => avisar(`🎖 Subiu de nível: ${TITULOS[nv]}`, '#b8860b'), 900); }
  }
  /** 3 vidas, ou 4 com a habilidade Casca Grossa */
  const maxVidas = () => (progresso.tem('casca') ? 4 : 3);
  function hud(): void {
    atualizarMissoes();
    $('cases').textContent = `${resolvidos}/${totalCasos()}`;
    $('coins').textContent = String(progresso.moedas);
    $('pts').textContent = String(pontos);
    $('pages').textContent = `${paginasPegas}/${paginas.length}`;
    $('lives').textContent = '❤'.repeat(vidas) + '♡'.repeat(Math.max(0, maxVidas() - vidas));
    salvarPartida();
  }

  // ---------------------------------------------------------------- partida salva (continuar depois)
  let timerPartida = 0;
  /** guarda a partida um pouco depois da última mudança (no aparelho e no servidor) */
  function salvarPartida(): void {
    if (!comecou) return;
    clearTimeout(timerPartida);
    timerPartida = window.setTimeout(() => progresso.guardarPartida(fotoPartida()), 1500);
  }
  function fotoPartida(): Partida {
    const cad: Record<string, number[]> = {};
    for (const [id, l] of caderno) { const c = CASOS.find((x) => x.id === id); if (c?.pistas) cad[id] = l.map((p) => c.pistas!.indexOf(p)).filter((i) => i >= 0); }
    return {
      pontos, vidas, decorrido: Math.round(decorrido), missao, capitulo, resolvidos: [...resolvidosIds], entregues: [...entregues], escolhas: [...escolhas],
      caderno: cad, paginas: paginas.flatMap((p, i) => (p.pega ? [i] : [])), desafios: desafios.cumpridos,
    };
  }
  function restaurarPartida(p: Partida): void {
    pontos = p.pontos; vidas = p.vidas; decorrido = p.decorrido; missao = p.missao; capitulo = p.capitulo;
    ultimoNivel = Math.min(TITULOS.length - 1, Math.floor(pontos / 250));
    for (const e of p.escolhas) escolhas.add(e as Escolha);
    for (const id of p.entregues) entregues.add(id);
    for (const id of p.resolvidos) {
      resolvidosIds.add(id);
      const n = npcs.find((x) => x.id === id); if (n) { n.feito = true; n.marcador.material.map = seloOk; n.marcador.material.needsUpdate = true; }
      if (id !== 'proc' && !entregues.has(id)) aEntregar.set(id, 10);
    }
    resolvidos = resolvidosIds.size;
    for (const [id, idx] of Object.entries(p.caderno)) { const c = CASOS.find((x) => x.id === id); if (c?.pistas) caderno.set(id, idx.map((i) => c.pistas![i]!).filter(Boolean)); }
    for (const i of p.paginas) { const pg = paginas[i]; if (pg) { pg.pega = true; pg.sprite.visible = false; } }
    paginasPegas = p.paginas.length;
    desafios.restaurar(p.desafios);
  }
  const fmt = (s: number) => { s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---------------------------------------------------------------- início
  /** veste o Marvin com o que está equipado na lojinha */
  const valor = (sl: Slot) => progresso.equipado(sl)?.valor;
  const skinEscolhida = () => (typeof valor('skin') === 'string' ? (valor('skin') as string) : 'classico');
  // Marvin 3D do menu inicial (o mesmo provador do celular: o canvas volta pro menu quando o celular fecha)
  const provador = new Provador(loader);
  const marvinNoMenu = () => {
    if (comecou) return;
    $('marvinMenu').append(provador.canvas); provador.modoMenu = true;
    provador.mostrar({ skin: skinEscolhida(), ...visualAtual(), rastro: (valor('rastro') as TipoRastro | undefined) });
    $('menuMoedas').textContent = String(progresso.moedas); $('menuSaber').textContent = String(progresso.saber);
  };
  const visualAtual = () => {
    const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
    return { chapeu: str(valor('chapeu')), rosto: str(valor('rosto')), roupa: str(valor('roupa')), calca: str(valor('calca')), calcado: str(valor('calcado')), skate: typeof valor('skate') === 'number' ? (valor('skate') as number) : undefined };
  };
  function aplicarVisual(): void {
    marvin.trocarSkin(skinEscolhida());
    marvin.vestir(visualAtual());
    if (!menu.aberto) marvinNoMenu();
    rastro.tipo = (valor('rastro') as TipoRastro | undefined) ?? null;
    const titulo = valor('titulo');
    $('titulo').textContent = titulo ? `🏷️ ${titulo}` : ''; $('titulo').hidden = !titulo;
  }
  // painel da missão: toque recolhe/abre (lembrado no aparelho)
  const quest = $('quest');
  const recolherMissao = (sim: boolean) => { quest.classList.toggle('recolhida', sim); $('questSeta').textContent = sim ? '▾' : '▴'; try { localStorage.setItem('dc_missao_recolhida', sim ? '1' : ''); } catch { /* */ } };
  try { recolherMissao(localStorage.getItem('dc_missao_recolhida') === '1'); } catch { /* */ }
  quest.onclick = () => recolherMissao(!quest.classList.contains('recolhida'));
  // painel inteiro (missão + desafios) recolhe pra lateral: fica só uma aba 🎯 na borda
  const lado = $('ladoDireito');
  const aba = document.createElement('button'); aba.id = 'abaPainel'; aba.type = 'button'; aba.title = 'Mostrar missões'; aba.innerHTML = '<span>🎯</span><b>‹</b>'; aba.hidden = true;
  document.body.append(aba);
  const guardar = document.createElement('button'); guardar.id = 'guardarPainel'; guardar.type = 'button'; guardar.title = 'Recolher pra lateral'; guardar.textContent = '›';
  lado.prepend(guardar);
  const recolherPainel = (sim: boolean) => {
    lado.classList.toggle('na-lateral', sim); aba.hidden = !sim || !comecou;
    try { localStorage.setItem('dc_painel_lateral', sim ? '1' : ''); } catch { /* */ }
  };
  guardar.onclick = (e) => { e.stopPropagation(); recolherPainel(true); };
  aba.onclick = () => recolherPainel(false);
  try { if (localStorage.getItem('dc_painel_lateral') === '1') lado.classList.add('na-lateral'); } catch { /* */ }
  quest.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); quest.click(); } };
  let atualizarBotaoSkate = () => {};
  progresso.aoMudar = () => { aplicarVisual(); atualizarBotaoSkate(); wob.sincronizarVeiculo(); $('coins').textContent = String(progresso.moedas); menu.desenhar(); };
  progresso.aoConquistar = (_c, itens) => { if (itens.length) setTimeout(() => avisar(`✦ Item raro ganho: ${itens.map((i) => i.nome).join(', ')}!`, '#8a4fd8'), 1200); };
  const menu = new Menu(progresso, {
    missoes: () => ({
      capitulo: `Capítulo ${CAPITULOS[capitulo]!.n}: ${CAPITULOS[capitulo]!.titulo}`,
      nivel: $('lvl').textContent ?? '',
      // história: as feitas, a de agora e só um "???" da próxima (sem estragar a surpresa)
      historia: [
        ...MISSOES.slice(0, missao + 1).map((m, i) => ({ txt: m.txt, ok: i < missao, atual: i === missao, premio: '+50 XP' })),
        ...(missao + 1 < MISSOES.length ? [{ txt: '??? Próxima missão', ok: false }] : []),
      ],
      dia: { linhas: diarias.linhas(), seq: diarias.estado.seq, renova: diarias.renova(), bonus: diarias.estado.bonus },
      desafios: desafios.linhas(),
      casos: CASOS.filter((c) => !c.requer || escolhas.has(c.requer)).map((c) => {
        if (entregues.has(c.id) || (resolvidosIds.has(c.id) && !aEntregar.has(c.id))) return { txt: c.t, ok: true, premio: '✓' };
        if (aEntregar.has(c.id)) return { txt: c.t, ok: false, atual: true, prog: 'Resolvido! Leve ao órgão certo pra receber' };
        if (!disponivel(c)) return { txt: '??? Caso escondido', ok: false, prog: c.quando === 'noite' ? 'Só aparece de noite' : 'Aparece mais pra frente na história' };
        const pistas = caderno.get(c.id)?.length ?? 0;
        return { txt: c.t, ok: false, prog: `📍 ${c.p}${pistas ? ` · ${pistas} pista(s) no caderno` : ''}` };
      }),
    }),
    caderno, resolvidos: resolvidosIds,
    capitulo: () => `Capítulo ${CAPITULOS[capitulo]!.n}: ${CAPITULOS[capitulo]!.titulo}`,
    destacar: () => progresso.tem('olhar'),
    hora: () => `${clima.noite ? '🌙' : '☀️'} ${clima.relogio}`,
  }, () => modal.hidden, provador, ajustes, () => som.bipe());
  // atalho pra tela de missões do celular (estilo Pip-Boy), no fim do painel
  const verMissoes = document.createElement('button'); verMissoes.id = 'verMissoes'; verMissoes.type = 'button';
  verMissoes.innerHTML = '🎯 Ver todas as missões<span class="max-sm:hidden"> (Tab)</span>';
  verMissoes.onclick = () => menu.abrir('missoes');
  lado.append(verMissoes);
  // Ajustes → "Recomeçar missões": apaga só a partida (moedas, itens, habilidades e álbum ficam)
  menu.aoRecomecar = () => { clearTimeout(timerPartida); progresso.guardarPartida(null); if (comecou) { comecou = false; location.reload(); } };
  menu.aoAlternar = (aberto) => { if (aberto) { provador.modoMenu = false; if (document.pointerLockElement) document.exitPointerLock(); }   // celular aberto: o mouse já fica livre, sem precisar do Esc
     pausado = aberto || !comecou; if (!aberto && comecou) hud(); if (!aberto) marvinNoMenu(); };
  const botaoMochila = document.createElement('button'); botaoMochila.id = 'btnMochila'; botaoMochila.type = 'button'; botaoMochila.title = 'Celular: inventário (I), loja (L), habilidades e caderno (J)'; botaoMochila.textContent = '📱'; botaoMochila.hidden = true;
  botaoMochila.onclick = () => (menu.aberto ? menu.fechar() : menu.abrir()); $('dock').append(botaoMochila);
  // 🏠 voltar pro menu inicial (útil no celular, onde não tem Esc): o progresso já fica salvo a cada mudança
  menu.aoInicio = () => location.reload();
  // botão e tecla V: alterna 1ª / 3ª pessoa
  /** corpo do Marvin na camada 1: a câmera em 1ª pessoa não desenha, mas a luz do sol ainda faz a sombra */
  const camadaMarvin = () => heroi.traverse((o) => { o.layers.set(1); });
  sun.shadow.camera.layers.enable(1);
  const botaoCam = document.createElement('button'); botaoCam.id = 'btnCamera'; botaoCam.type = 'button'; botaoCam.title = 'Câmera: 1ª / 3ª pessoa (V)'; botaoCam.textContent = '👁️'; botaoCam.hidden = true;
  const alternarCamera = () => { camadaMarvin(); ctl.primeiraPessoa = !ctl.primeiraPessoa; ctl.olharV = 0; botaoCam.textContent = ctl.primeiraPessoa ? '🎥' : '👁️'; notinha(ctl.primeiraPessoa ? '👁️ 1ª pessoa' : '🎥 3ª pessoa', 'var(--ink)'); posicionarCamera(true); };
  botaoCam.onclick = alternarCamera;   // não vai pro dock: fica no app 📷 Câmera do celular (e tecla V)
  addEventListener('keydown', (e) => { if (!digitando(e) && !e.repeat && e.key.toLowerCase() === 'v' && comecou && !pausado) alternarCamera(); });
  // botões do menu inicial
  $('menuPersonalizar').onclick = () => menu.abrir('inv');
  $('menuLoja').onclick = () => menu.abrir('loja');
  $('menuAjustes').onclick = () => menu.abrir('ajustes');
  for (const [botao, painel] of [['menuRanking', 'painelRanking'], ['menuComo', 'painelComo']] as const) {
    const el = $(painel);
    $(botao).onclick = () => { el.hidden = false; };
    el.addEventListener('click', (e) => { if (e.target === el || (e.target as HTMLElement).closest('[data-fechar]')) el.hidden = true; });
  }
  aplicarVisual(); wob.sincronizarVeiculo();
  menu.extraAlbum = () => wob.album();
  menu.camera = { foto: () => wob.diversao.foto(), alternar: () => alternarCamera(), primeira: () => ctl.primeiraPessoa, fotos: () => lerFotos() };
  // progresso da lojinha salvo no servidor: baixa o mais novo ao conectar e envia (com espera) a cada mudança
  let envioProgresso = 0;
  progresso.aoSalvar = (dados) => {
    if (!ranking.online) return;
    clearTimeout(envioProgresso);
    envioProgresso = window.setTimeout(() => void ranking.api('progresso', { method: 'PUT', body: JSON.stringify({ dados }) }).catch(() => {}), 1500);
  };
  ranking.aoConectar = () => {
    void ranking.api('progresso').then((r) => r.json()).then((j: { dados: object | null; atualizado: number }) => {
      if (j.dados && j.atualizado > progresso.atualizado) { progresso.importar(j.dados, j.atualizado); diarias.carregar(progresso.diarias); }
      else if (progresso.atualizado > j.atualizado) progresso.aoSalvar({ ...JSON.parse(localStorage.getItem('dc_save') ?? '{}') });
    }).catch(() => {});
  };
  criarRodaGestos((id) => {
    if (!marvin.noChao) return;
    marvin.gesto(id); mp.balao(heroi, id); mp.evento(id);
    if (id === 'dancar') marvin.expressao('feliz', 3); else if (id === 'acenar') marvin.expressao('piscadinha', 1.5); else if (id === 'nao') marvin.expressao('bravo', 1.5);
    const hx = heroi.position.x, hz = heroi.position.z;
    if (id === 'acenar' && !dentro && pedestres.posicoes().some((p) => Math.hypot(p.x - hx, p.z - hz) < 6)) { est.acenos++; diarias.registrar('aceno'); }
    if (id === 'dancar' && !dentro && Math.hypot(cpBarcas.x - hx, cpBarcas.z - hz) < 18) est.dancouBarcas = true;
    if (id === 'dancar' && !dentro) diarias.registrar('danca');
    wob.eventos.aoGesto(id);
  }, () => comecou && !pausado, (id) => progresso.gestoLiberado(id));
  // sala: sozinho, criar (gera código) ou entrar com código. ?sala=XXXX no link já abre "entrar"
  const limparCodigo = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const novoCodigo = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  let modo: 'solo' | 'criar' | 'entrar' = 'solo', codigoCriado = '';
  const campoSala = $<HTMLInputElement>('campoSala');
  const escolherModo = (m: typeof modo) => {
    modo = m;
    document.querySelectorAll<HTMLButtonElement>('#modoSala button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.modo === m)));
    $('infoSala').hidden = m === 'solo'; $('salaCriada').hidden = m !== 'criar'; campoSala.hidden = m !== 'entrar';
    if (m === 'criar') { codigoCriado ||= novoCodigo(); $('codigoSala').textContent = codigoCriado; }
    if (m === 'entrar') campoSala.focus();
  };
  document.querySelectorAll<HTMLButtonElement>('#modoSala button').forEach((b) => { b.onclick = () => escolherModo(b.dataset.modo as typeof modo); });
  $('copiarSala').onclick = () => {
    const link = `${location.origin}${location.pathname}?sala=${codigoCriado}`;
    void navigator.clipboard?.writeText(link).then(() => { $('copiarSala').textContent = 'Copiado!'; }, () => { $('copiarSala').textContent = link; });
  };
  campoSala.oninput = () => { campoSala.value = limparCodigo(campoSala.value); };
  const salaDoLink = limparCodigo(new URLSearchParams(location.search).get('sala') ?? '');
  const campoNick = $<HTMLInputElement>('nick');
  try { campoNick.value = localStorage.getItem('dc_nick') ?? ''; } catch { /* sem storage */ }
  campoNick.addEventListener('keydown', (e) => { if (e.key === 'Enter') play.click(); });
  // ---------------------------------------------------------------- jogador visitante; o navegador lembra o progresso
  $('usuarioNome').textContent = 'Visitante'; $('usuarioAvatar').textContent = '👤';
  // sair: esquece a pessoa neste navegador (token, progresso local e apelido)
  $('sair').onclick = () => {
    for (const k of ['dc_sessao', 'dc_token', 'dc_save', 'dc_nick']) { try { localStorage.removeItem(k); } catch { /* */ } }
    location.reload();
  };
  if (salaDoLink) { campoSala.value = salaDoLink; escolherModo('entrar'); }
  play.onclick = () => {
    nick = campoNick.value.trim().slice(0, 16);
    if (nick.length < 2) { campoNick.focus(); campoNick.placeholder = 'Digite um apelido (2+ letras)'; return; }
    const salaEscolhida = modo === 'criar' ? codigoCriado : modo === 'entrar' ? limparCodigo(campoSala.value) : '';
    if (modo === 'entrar' && salaEscolhida.length < 3) { campoSala.focus(); campoSala.placeholder = 'Digite o código da sala'; return; }
    try { localStorage.setItem('dc_nick', nick); } catch { /* sem storage */ }
    void ranking.iniciar(nick);
    const salva = progresso.partida;
    if (salva) restaurarPartida(salva);
    if (!salva) vidas = maxVidas();
    const primeiraVez = !salva && !Tutorial.jaViu();
    // ordem da coluna de botões (de cima pra baixo)
    wob.mostrar();
    for (const id of ['btnMochila', 'btnSkate', 'btnGestos', 'btnAgarrar', 'btnCorrida']) { const b = document.getElementById(id); if (b) $('dock').append(b); }
    $('abaPainel').hidden = !$('ladoDireito').classList.contains('na-lateral');
    // compila os shaders de tudo que está na cena antes de começar (evita travadinhas na primeira vez que cada coisa aparece)
    void renderer.compileAsync(scene, cam).catch(() => {});
    $('start').hidden = true; minimapa.mostrar(true); som.liberar(); pausado = false; comecou = true; hud(); $('btnGestos').hidden = false; botaoMochila.hidden = false; atualizarBotaoSkate(); $('hora').hidden = false; clima.registrarChao(scene); desafios.mostrar(true); diarias.mostrar(true); mp.aoAvisar = (txt) => avisar(txt, 'var(--ok)'); if (salaEscolhida) mp.conectar(nick, skinEscolhida(), salaEscolhida, String(valor('cor') ?? ''), String(valor('titulo') ?? ''));
    if (primeiraVez) comecarTutorial();
  };

  // ---------------------------------------------------------------- tutorial (antes da partida valer) e dicas guiadas do 1º caso
  // Treino: cronômetro parado, sem perder vida, sem abrir caso e pontos zerados no fim. Só depois a partida vale pro ranking.
  let treino = false;
  const tutorial = new Tutorial();
  const guia = new Tutorial('guiaCaso');
  function comecarTutorial(): void {
    treino = true;
    const ini = { x: heroi.position.x, z: heroi.position.z, yaw: ctl.yaw }, pontosAntes = pontos;
    // caixa de treino bem na frente do Marvin, pra aprender a agarrar e arremessar
    const fr = heroi.rotation.y, caixa = wob.objetos.criar('caixa', heroi.position.x + Math.sin(fr) * 2.5, heroi.position.z + Math.cos(fr) * 2.5);
    let pulou = false, segurou = false;
    tutorial.iniciar([
      { titulo: '🚶 Ande pelo Centro', pc: 'Use <b>W A S D</b> (ou as setas) pra andar. Segure <b>Shift</b> pra correr.', cel: 'Arraste o <b>joystick</b> no canto esquerdo pra andar; empurre até a borda pra correr.',
        feito: () => Math.hypot(heroi.position.x - ini.x, heroi.position.z - ini.z) > 4 },
      { titulo: '👀 Olhe em volta', pc: '<b>Clique na tela</b> e mexa o mouse pra girar a câmera. <b>Esc</b> solta o mouse.', cel: '<b>Arraste o dedo</b> na tela (fora do joystick) pra girar a câmera.',
        feito: () => Math.abs(Math.atan2(Math.sin(ctl.yaw - ini.yaw), Math.cos(ctl.yaw - ini.yaw))) > 0.8 },
      { titulo: '⤒ Pule', pc: 'Aperte <b>Espaço</b> pra pular (dá pra subir em degraus e bancos). <b>C</b> abaixa.', cel: 'Toque em <b>⤒</b> pra pular. <b>⤓</b> abaixa.',
        feito: () => { if (!marvin.noChao) pulou = true; return pulou && marvin.noChao; } },
      { titulo: '✋ Pegue a caixa', pc: 'Tem uma <b>caixa</b> aqui perto. Chegue nela e <b>clique</b> (com o mouse preso na tela) ou aperte <b>F</b> pra agarrar.', cel: 'Tem uma <b>caixa</b> aqui perto. Chegue nela e toque em <b>✋</b> pra agarrar.',
        feito: () => { if (wob.objetos.segurado) segurou = true; return segurou; } },
      { titulo: '🎯 Arremesse', pc: '<b>Clique</b> (ou F) de novo pra jogar longe. Correndo (Shift) vai mais longe. Acertou alguém? Ele cai!', cel: 'Toque em <b>✋</b> de novo pra jogar longe. Acertou alguém? Ele cai!',
        feito: () => !wob.objetos.segurado },
      { titulo: '💬 Interaja', pc: 'Vá até a <b>porta do Convento do Carmo</b>. Perto de porta, pessoa ou veículo aparece um <b>botão no meio da tela</b>: aperte <b>E</b>.', cel: 'Vá até a <b>porta do Convento do Carmo</b>. Perto de porta, pessoa ou veículo aparece um <b>botão no meio da tela</b>: toque nele.',
        feito: () => !!alvo },
      { titulo: '📱 Celular: caderno, habilidades e loja', pc: '<b>J</b> abre o caderno de pistas, <b>M</b> o mapa completo (marque um lugar e siga as setas do GPS), <b>L</b> a loja. As <b>habilidades</b> ficam no 📱 e custam pontos de saber.', cel: 'O <b>📱</b> tem caderno de pistas, mapa, loja e <b>habilidades</b> (custam pontos de saber).' },
      { titulo: '🚗 Cuidado com o trânsito', pc: 'Na partida, carro e VLT tiram <b>1 vida</b> (você tem 3). Atravesse na <b>faixa</b>.', cel: 'Na partida, carro e VLT tiram <b>1 vida</b> (você tem 3). Atravesse na <b>faixa</b>.' },
    ], {
      historia: true, aoPausar: (p) => { pausado = p; },
      final: '<h3>⏱️ Valendo!</h3><p>O cronômetro começou. Siga a <b>missão no topo</b> e a seta do mapinha.</p>',
      aoTerminar: () => {
        treino = false;
        // a partida começa limpa: volta pra frente do Convento, cronômetro e pontos do zero
        if (wob.objetos.segurado === caixa) { wob.objetos.segurado = null; marvin.segurando = false; }
        wob.objetos.remover(caixa);
        if (!dentro) { heroi.position.copy(SPAWN); heroi.rotation.y = frenteConvento; ctl.yaw = frenteConvento + Math.PI; posicionarCamera(true); }
        decorrido = 0; pontos = pontosAntes; vidas = maxVidas(); hud();
        comecarGuia();
      },
    });
  }
  /** dicas guiadas da partida de verdade: acompanham o 1º caso sem pausar (o cronômetro está valendo) */
  function comecarGuia(): void {
    const totalPistas = () => [...caderno.values()].reduce((n, l) => n + l.length, 0);
    const p0 = totalPistas(), r0 = resolvidos, e0 = entregues.size;
    guia.iniciar([
      { titulo: '🗣️ Abra o caso', pc: 'Entre no Convento e fale com a <b>Dra. Helena</b> (E). Ela te passa o primeiro caso.', cel: 'Entre no Convento e fale com a <b>Dra. Helena</b> (botão no meio da tela).',
        feito: () => !modal.hidden || caderno.size > 0 },
      { titulo: '📒 Junte pistas', pc: 'Fale com quem tem <b>?</b> e com as <b>testemunhas</b>. Cada conversa anota uma pista no caderno (<b>J</b>).', cel: 'Fale com quem tem <b>?</b> e com as <b>testemunhas</b>. Cada conversa anota uma pista no caderno (📱).',
        feito: () => totalPistas() > p0 || resolvidos > r0 },
      { titulo: '⚖️ Aponte o direito', pc: 'Com pistas suficientes, escolha <b>qual direito</b> foi desrespeitado. Leia as pistas: a destacada é a mais importante. Acertar de primeira faz <b>combo</b>.', cel: 'Com pistas suficientes, escolha <b>qual direito</b> foi desrespeitado. Acertar de primeira faz <b>combo</b>.',
        feito: () => resolvidos > r0 },
      { titulo: '🏛️ Entregue a quem resolve', pc: 'Siga a missão: leve o caso ao <b>órgão certo</b> (a recepção da Central do Cidadão, a Defensoria…). Isso dá moedas e fecha o caso.', cel: 'Siga a missão: leve o caso ao <b>órgão certo</b> (Central do Cidadão, Defensoria…). Isso dá moedas e fecha o caso.',
        feito: () => entregues.size > e0 },
    ], { guia: true, rotulo: 'Dica do 1º caso', final: '<h3>🎉 Primeiro caso fechado!</h3><p>Agora é com você, detetive. Gaste os <b>pontos de saber</b> nas <b>habilidades</b> pelo 📱.</p>' });
  }
  document.getElementById('tutorialDeNovo')?.addEventListener('click', () => {
    Tutorial.esquecer(); $('painelComo').hidden = true;
    notinha(comecou ? '🎓 O tutorial aparece na próxima partida' : '🎓 O tutorial aparece quando você entrar', 'var(--ink)');
  });

  // ---------------------------------------------------------------- interação
  function interagir(): void {
    if (!alvo || pausado) return;
    if (alvo.tipo === 'npc' && treino) { notinha('🎓 Termine o treino pra começar os casos', 'var(--ink)'); return; }
    if (alvo.tipo === 'npc') abrirCaso(alvo.npc);
    else if (alvo.tipo === 'porta') viajar(alvo.porta, alvo.entrar);
    else if (alvo.tipo === 'viagem') atravessar(alvo.v);
    else if (alvo.tipo === 'longe') ouvirLonge(alvo.r);
    else if (alvo.tipo === 'orgao') entregarCasos(alvo.o);
    else if (alvo.tipo === 'extra') alvo.i.fazer();
    else falar(alvo.w);
  }
  act.onclick = interagir;
  addEventListener('keydown', (e) => { if (digitando(e)) return; if (e.key.toLowerCase() === 'e' && !e.repeat) { e.preventDefault(); interagir(); } });

  /** porta por onde entrou: duas portas da rua (esquina e meio da Rua do Carmo) dão no mesmo saguão; sai pela mesma */
  let entrouPor: Porta | null = null;
  function viajar(porta: Porta, entrar: boolean): void {
    if (entrar) entrouPor = porta;
    else if (entrouPor && entrouPor.saida === porta.saida) porta = entrouPor;
    pausado = true; act.hidden = true; fade.style.opacity = '1';
    setTimeout(() => {
      dentro = entrar; sala = entrar ? porta.sala : null;
      if (entrar) { heroi.position.copy(porta.dentro); rumo = porta.rumoDentro; ctl.yaw = rumo + Math.PI; }
      else { heroi.position.set(porta.fora.x + Math.sin(porta.frente) * 2.5, 0, porta.fora.z + Math.cos(porta.frente) * 2.5); rumo = porta.frente; ctl.yaw = porta.frente; }
      heroi.rotation.y = rumo; posicionarCamera(true); fade.style.opacity = '0'; pausado = false;
    }, 320);
  }

  /** barca: travessia da Baía de Guanabara (cena curta) entre a estação da Praça XV e Arariboia */
  function atravessar(v: Viagem): void {
    if (v.para === 'niteroi' && capitulo < 3) { avisar('🔒 A barca pra Niterói abre no capítulo 4: termine os casos do Centro antes.', 'var(--ink)'); return; }
    pausado = true; act.hidden = true; modal.hidden = false;
    mcard.innerHTML = `<span class="tag">Barcas · Baía de Guanabara</span><div class="travessia" aria-hidden="true"><span class="barco">⛴️</span><span class="onda"></span></div><h2>${v.para === 'niteroi' ? 'Atravessando para Niterói…' : 'Voltando para a Praça XV…'}</h2><p class="muted">${v.para === 'niteroi' ? 'Lá do meio da baía dá pra ver o Pão de Açúcar, a Ponte Rio-Niterói e o MAC.' : 'De volta ao Centro do Rio, com a Praça XV na frente.'}</p>`;
    setTimeout(() => {
      fade.style.opacity = '1';
      setTimeout(() => {
        modal.hidden = true; dentro = true; sala = v.para;
        heroi.position.copy(v.chegada); rumo = v.rumo; ctl.yaw = rumo + Math.PI; heroi.rotation.y = rumo;
        posicionarCamera(true); fade.style.opacity = '0'; pausado = false;
        avisar(v.para === 'niteroi' ? '⛴️ Bem-vindo a Niterói!' : '⛴️ De volta à Praça XV', 'var(--ok)');
      }, 320);
    }, 2400);
  }

  /** conversa rápida com quem está trabalhando (balão embaixo da tela) */
  const balao = document.createElement('div'); balao.id = 'balao'; balao.hidden = true; balao.setAttribute('role', 'status'); document.body.append(balao);
  let timerBalao = 0;
  function falar(w: Trabalhador): void {
    falarBalao(`${w.emoji} ${w.nome}`, trabalhadores.conversar(w, heroi.position));
  }
  /** balão embaixo da tela com a fala, e uma voz inventada (sons sem sentido, legenda no balão) */
  function falarBalao(quem: string, fala: string, tom = 0.8 + Math.random() * 0.6, ms = 5000): void {
    balao.innerHTML = `<b></b><p></p>`; balao.querySelector('b')!.textContent = quem; balao.querySelector('p')!.textContent = fala;
    balao.hidden = false; clearTimeout(timerBalao); timerBalao = window.setTimeout(() => { balao.hidden = true; }, ms);
    som.tagarelar(Math.min(10, 3 + Math.round(fala.length / 12)), tom);
  }

  /** foi até a testemunha que estava longe: a pista entra no caderno */
  function ouvirLonge(r: Remota): void {
    caderno.get(r.caso)!.push(r.pista);
    r.b.grupo.lookAt(heroi.position.x, 0, heroi.position.z);
    falarBalao(`${r.pista.emoji} ${r.pista.quem}`, r.pista.fala, undefined, 6000);
    const caso = CASOS.find((c) => c.id === r.caso)!;
    notinha(`📓 Pista anotada! Volte ao caso: ${caso.t}`, 'var(--ok)');
    salvarPartida();
  }

  /**
   * entrega dos casos num órgão (Defensoria, MPRJ, MPT ou MPF): o jogador escolhe qual caso protocolar ali.
   * Órgão certo: moedas e saber. Errado: o atendente explica pra onde o caso deve ir (rede de proteção).
   */
  function entregarCasos(o: Orgao): void {
    pausado = true; act.hidden = true; modal.hidden = false;
    const og = ORGAOS[o], fechar = () => { modal.hidden = true; pausado = false; hud(); };
    const art = o === 'central' || o === 'defensoria' ? 'a' : 'o';   // a Central, a Defensoria, o MPRJ…
    const quem = o === 'defensoria' ? 'Defensora Marta' : o === 'central' ? 'Dra. Helena · Coordenadora' : `Atendente do ${og.curto}`, rosto = o === 'defensoria' ? '👩🏾‍⚖️' : o === 'central' ? '👩‍⚖️' : '🧑🏽‍💼';
    const cabeca = (fala: string) => `<span class="tag">${esc(og.nome)} · ${esc(og.endereco)}</span><div class="cena"><div class="retrato" style="--cor:${og.cor}">${rosto}</div><div><b class="quem">${esc(quem)}</b><p class="fala">${fala}</p></div></div>`;
    const desenhar = (msg = '') => {
      const pend = [...aEntregar.keys()].map((id) => CASOS.find((c) => c.id === id)!);
      if (!pend.length) {
        mcard.innerHTML = cabeca(`Aqui ${art} ${esc(og.curto)} ${esc(og.faz)}. Quando resolver um caso desse tipo, traga aqui.`) + (msg ? `<div class="art">${msg}</div>` : '') + '<button class="go">Combinado</button>';
        mcard.querySelector<HTMLButtonElement>('.go')!.onclick = fechar; return;
      }
      mcard.innerHTML = cabeca(`Bem-vindo! ${art.toUpperCase()} ${esc(og.curto)} ${esc(og.faz)}. Qual caso você quer protocolar aqui?`) + (msg ? `<div class="art">${msg}</div>` : '') +
        `<div class="opts">${pend.map((c) => `<button class="opt" data-id="${c.id}">📁 ${esc(c.t)} <span class="muted">· ${esc(c.p)}</span></button>`).join('')}</div><button class="voltar">Voltar depois</button>`;
      mcard.querySelectorAll<HTMLButtonElement>('.opt').forEach((b) => {
        b.onclick = () => {
          const c = CASOS.find((x) => x.id === b.dataset.id)!, certo = (c.orgao ?? 'defensoria') === o;
          if (!certo) {
            const d = ORGAOS[c.orgao ?? 'defensoria'];
            desenhar(`🤔 Esse caso não é com a gente. <b>${esc(c.t)}</b> vai para o <b>${esc(d.nome)}</b> (${esc(d.endereco)}): ele ${esc(d.faz)}.`);
            return;
          }
          const moedas = aEntregar.get(c.id) ?? 10; aEntregar.delete(c.id); entregues.add(c.id);
          progresso.ganhar(moedas, 1); pontos += 30; marvin.comemorar(); salvarPartida();
          desenhar(o === 'central'
            ? `✅ <b>${esc(c.t)}</b>: a Central do Cidadão orientou o órgão do Estado, que vai corrigir — direito garantido sem processo e sem gasto com a Justiça. <span class="ganhos">+R$ ${moedas} · 🧠 +1 · ⭐ +30 XP</span>`
            : `✅ <b>${esc(c.t)}</b> protocolado! Com essas provas ${art} ${esc(og.curto)} vai agir. <span class="ganhos">+R$ ${moedas} · 🧠 +1 · ⭐ +30 XP</span>`);
        };
      });
      mcard.querySelector<HTMLButtonElement>('.voltar')!.onclick = fechar;
    };
    desenhar();
  }

  const sorteio = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]!;
  const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

  function abrirCaso(npc: Npc): void {
    pausado = true; act.hidden = true;
    marvin.gesto('pensar');   // clipe Pensar do modelo enquanto lê o caso
    const c = CASOS[npc.i]!;
    npc.boneco.grupo.lookAt(heroi.position.x, 0, heroi.position.z);
    modal.hidden = false;
    // a Coordenadora abre o capítulo 1 com uma cena antes da pergunta
    if (c.id === 'proc') { const cap = CAPITULOS[0]!; mostrarCena(mcard, `Capítulo ${cap.n} · ${cap.titulo}`, cap.abre, () => acusar(npc)); return; }
    if (!c.pistas) { acusar(npc); return; }
    investigar(npc);
  }

  /** investigação: conversa com as testemunhas, anota pistas no caderno e só depois aponta o direito */
  function investigar(npc: Npc): void {
    const c = CASOS[npc.i]!, pistas = c.pistas!;
    const anotadas = caderno.get(c.id) ?? [];
    caderno.set(c.id, anotadas);
    if (progresso.tem('faro') && !anotadas.length) anotadas.push(pistas.find((p) => p.chave && !p.longe) ?? pistas.find((p) => !p.longe) ?? pistas[0]!);
    const minimo = Math.min(2, pistas.length), olhar = progresso.tem('olhar');
    // testemunha que está longe: só dá pra apontar o direito depois de ir falar com ela
    const faltaLonge = () => pistas.filter((p) => p.longe && !anotadas.includes(p));
    const desenhar = () => {
      const ouvidas = new Set(anotadas);
      mcard.innerHTML = `<span class="tag">${esc(c.p)} · investigação</span><h2>${esc(c.t)}</h2><p>${esc(c.s)}</p>
        <p style="font-weight:600">Converse com as testemunhas:</p>
        <div class="testemunhas">${pistas.map((p, k) => p.longe && !ouvidas.has(p)
          ? `<button class="opt testemunha longe" disabled>${p.emoji} ${esc(p.quem)}<small>📍 ${esc(p.longe.onde)}</small></button>`
          : `<button class="opt testemunha${ouvidas.has(p) ? ' ouvida' : ''}" data-k="${k}">${p.emoji} ${esc(p.quem)}${ouvidas.has(p) ? ' ✓' : ''}</button>`).join('')}</div>
        ${faltaLonge().length ? '<p class="muted">📍 Tem testemunha em outro lugar do Centro: vá até o <b style="color:#1d8fe0">!</b> azul no mapa.</p>' : ''}
        <div class="caderninho"><b>📓 Caderno (${anotadas.length}/${pistas.length})</b>${anotadas.length ? `<ul>${anotadas.map((p) => `<li class="${p.chave && olhar ? 'chave' : ''}">${p.emoji} <b>${esc(p.quem)}:</b> ${esc(p.fala)}${p.chave && olhar ? ' <em>👁️ pista-chave</em>' : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhuma pista anotada.</p>'}</div>
        <button class="go" id="apontar" ${anotadas.length < minimo || faltaLonge().length ? 'disabled' : ''}>⚖️ Apontar o direito violado${faltaLonge().length ? ' (fale com quem está longe)' : anotadas.length < minimo ? ` (junte ${minimo} pistas)` : ''}</button>
        <button class="voltar" id="sairCaso">Investigar depois</button>`;
      mcard.querySelectorAll<HTMLButtonElement>('.testemunha').forEach((b) => {
        b.onclick = () => { const p = pistas[Number(b.dataset.k)]!; if (!anotadas.includes(p)) anotadas.push(p); desenhar(); salvarPartida(); };
      });
      mcard.querySelector<HTMLButtonElement>('#apontar')!.onclick = () => acusar(npc);
      mcard.querySelector<HTMLButtonElement>('#sairCaso')!.onclick = () => { modal.hidden = true; pausado = false; };
    };
    desenhar();
  }

  /** a pergunta: chances limitadas (Lábia dá mais uma) */
  function acusar(npc: Npc): void {
    const c = CASOS[npc.i]!, investigacao = !!c.pistas;
    let chances = investigacao ? 2 + (progresso.tem('labia') ? 1 : 0) : 99, erros = 0;
    const coracoes = () => (investigacao ? `<p class="chances">Chances: ${'⚖️'.repeat(chances)}</p>` : '');
    mcard.innerHTML = `<span class="tag">${esc(c.p)}</span><h2>${esc(c.t)}</h2><p>${esc(c.s)}</p><p style="font-weight:600">${c.id === 'proc' ? 'Sua resposta:' : 'Qual direito está sendo violado?'}</p><div class="chs">${coracoes()}</div><div class="opts">${c.o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div>`;
    for (const b of mcard.querySelectorAll<HTMLButtonElement>('.opt')) {
      b.onclick = () => {
        if (Number(b.dataset.k) === c.a) marvin.gesto('apontar');   // acertou: aponta (o Comemorar vem depois)
        if (Number(b.dataset.k) !== c.a) {
          b.classList.add('wrong'); b.disabled = true; erros++; chances--; marvin.expressao('triste', 3);
          mcard.querySelector('.chs')!.innerHTML = coracoes();
          if (erros === 1 && Math.random() < 0.6) avisar(sorteio(PROVOCACOES_TEO), 'var(--bad)');
          if (chances <= 0) {
            combo = 0;
            for (const x of mcard.querySelectorAll<HTMLButtonElement>('.opt')) x.disabled = true;
            const caixa = document.createElement('div');
            caixa.innerHTML = '<div class="art">🧊 O caso esfriou. Releia o caderno, converse de novo e tente outra vez.</div><button class="go" style="margin-top:12px;width:100%">Voltar ao Centro</button>';
            mcard.appendChild(caixa);
            caixa.querySelector<HTMLButtonElement>('.go')!.onclick = () => { modal.hidden = true; pausado = false; };
          }
          return;
        }
        b.classList.add('right');
        let moedas = 10;
        if (erros === 0) { combo++; const bonus = (combo - 1) * 25; pontos += 100 + bonus; moedas += 5; if (combo > 1) notinha(`🔥 Combo x${combo}! +${bonus}`, 'var(--accent)'); else if (Math.random() < 0.3) avisar(sorteio(ELOGIOS_TEO), 'var(--ink)'); } else { combo = 0; pontos += 50; }
        resolvidos++; resolvidosIds.add(c.id); marvin.comemorar(); mp.evento('festa'); npc.feito = true;
        const tinhaSkate = progresso.temSkate;
        progresso.resolveu(c.id, CASOS_NOITE);
        if (!tinhaSkate) setTimeout(() => avisar('🛹 Você ganhou um skate! Aperte K pra subir (Espaço 2× no ar = manobra).', 'var(--ok)'), 1200);
        // a Coordenadora paga na hora; os outros casos pagam quando são entregues na Defensoria Pública
        if (c.id === 'proc') progresso.ganhar(moedas, 1); else aEntregar.set(c.id, moedas);
        npc.marcador.material.map = seloOk; npc.marcador.material.needsUpdate = true;
        for (const x of mcard.querySelectorAll<HTMLButtonElement>('.opt')) x.disabled = true;
        const acabou = resolvidos >= totalCasos() && !(c.id === 'info');
        const caixa = document.createElement('div');
        caixa.innerHTML = `<div class="art">📜 ${esc(c.art)}</div><p class="ganhos">${c.id === 'proc' ? `+R$ ${moedas} · 🧠 +1 ponto de saber` : `📁 Leve o caso ao órgão certo para receber +R$ ${moedas} e 🧠 +1: se quem errou foi o <b>Estado</b>, à <b>Central do Cidadão</b> (Rua do Carmo); se foi um particular, à Defensoria ou aos Ministérios Públicos`}</p><button class="go" style="margin-top:12px;width:100%">${acabou ? 'Ver resultado' : 'Continuar'}</button>`;
        mcard.appendChild(caixa);
        caixa.querySelector<HTMLButtonElement>('.go')!.onclick = () => depoisDoCaso(c, acabou);
      };
    }
  }

  /** depois de resolver: escolhas com consequência, avanço de capítulo e fim */
  function depoisDoCaso(c: Caso, acabou: boolean): void {
    const voltar = () => { modal.hidden = true; hud(); pausado = false; };
    if (c.id === 'info') {
      mcard.innerHTML = `<span class="tag">Uma escolha</span><h2>Seu Joaquim agradece</h2>
        <p>"Obrigado, detetive! Agora tenho que ir à Defensoria Pública e não sei o caminho... Você me acompanha?"</p>
        <div class="opts"><button class="opt" data-e="sim">🤝 Acompanhar o Seu Joaquim (o relógio anda 1 hora)</button><button class="opt" data-e="nao">🏃 Seguir investigando</button></div>`;
      mcard.querySelectorAll<HTMLButtonElement>('.opt').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.e === 'sim') { escolhas.add('ajudouJoaquim'); clima.hora = (clima.hora + 1) % 24; pontos += 30; avisar('🤝 Você ajudou o Seu Joaquim. Ele pode voltar a precisar de você…', 'var(--ok)'); }
          avancarCapitulo(voltar);
        };
      });
      return;
    }
    if (acabou) { mostrarCena(mcard, 'Final', FALA_FINAL, () => fim(true)); return; }
    avancarCapitulo(voltar);
  }
  /** se os casos do capítulo atual acabaram, abre o próximo com a cena dele */
  function avancarCapitulo(depois: () => void): void {
    const cap = CAPITULOS[capitulo]!, prox = CAPITULOS[capitulo + 1];
    if (prox && cap.casos.every((id) => resolvidosIds.has(id))) {
      capitulo++;
      mostrarCena(mcard, `Capítulo ${prox.n} · ${prox.titulo}`, prox.abre, () => { avisar(`📖 Capítulo ${prox.n}: ${prox.titulo}`, '#5b2a86'); depois(); });
      return;
    }
    depois();
  }

  function fim(venceu: boolean): void {
    clearTimeout(timerPartida); progresso.guardarPartida(null);   // acabou: a próxima começa do zero
    pausado = true; comecou = false; modal.hidden = false; act.hidden = true;
    const bonusTempo = venceu ? Math.max(0, Math.round(900 - decorrido)) : 0, bonusVidas = venceu ? vidas * 100 : 0, total = pontos + bonusTempo + bonusVidas;
    const medalha = !venceu ? '' : total >= 1900 ? '🥇' : total >= 1500 ? '🥈' : '🥉';
    mcard.innerHTML = (venceu
      ? `<span class="tag">Centro investigado · ${fmt(decorrido)}</span><div class="medal">${medalha}</div><h2>Você é ${TITULOS[ultimoNivel]}!</h2>`
      : '<span class="tag">Fim de jogo</span><h2>Atropelado no Centro!</h2><p>Atravessar na faixa e olhar para os dois lados também é cidadania.</p>') +
      `<div class="score"><span>XP (casos, páginas, missões, combos)</span><b>${pontos}</b><span>Bônus de tempo</span><b>${bonusTempo}</b><span>Bônus de vidas</span><b>${bonusVidas}</b><span class="tot">Total</span><span class="tot">${total}</span></div>
      <p class="muted" id="savest">Salvando no ranking…</p>
      <div class="rank"><h3>🏆 Top 10 dos FIAs</h3><div class="rlist"></div></div>
      ${venceu ? '<p class="muted">Direito desrespeitado de verdade? Procure a Defensoria Pública, o Conselho Tutelar ou disque 100.</p>' : ''}<button class="go">Jogar de novo</button>`;
    ranking.render();
    mcard.querySelector<HTMLButtonElement>('.go')!.onclick = () => location.reload();
    void ranking.salvar({ nick, score: total, medal: medalha, time: Math.round(decorrido), win: venceu, casos: resolvidos, fim: true }).then((msg) => { const st = document.getElementById('savest'); if (st) st.textContent = msg; });
  }

  function atropelado(): void {
    if (invencivel > 0 || pausado) return;
    if (treino) { som.pof(0.8); avisar('🚗 No jogo valendo, isso tiraria 1 vida!'); invencivel = 2; return; }
    vidas--; hud(); som.pof(1.2); marvin.expressao('choro', 7); avisar('🚗 Olha o trânsito! −1 vida');
    if (vidas <= 0) { setTimeout(() => fim(false), 600); return; }
    // renasce onde foi atropelado (na calçada mais perto, fora da pista)
    const volta = dentro ? heroi.position.clone() : (() => { const p = mapa.livreNaCalcada(heroi.position.x, heroi.position.z); return new THREE.Vector3(p.x, 0, p.z); })();
    // corpo molenga: o Marvin sai voando na direção do carro, dá cambalhota e quica (pegada Wobbly Life); depois a tela vermelha
    const b = transito.batida;
    if (!dentro) wob.molenga.tombar('carro', Math.min(16, b.vel * 1.3), { x: b.x, z: b.z }, 7 + Math.min(5, b.vel * 0.3));
    invencivel = 99; act.hidden = true;
    setTimeout(() => renascer(volta), dentro ? 0 : 1400);
  }
  function renascer(volta: THREE.Vector3): void {
    pausado = true;
    const aviso = $('renascer'); aviso.textContent = `🚗 Atropelado! Restam ${vidas} ${vidas === 1 ? 'vida' : 'vidas'}`; aviso.hidden = false;
    fade.style.background = '#7a0f0f'; fade.style.opacity = '1';
    setTimeout(() => {
      if (!comecou) { aviso.hidden = true; return; }
      heroi.visible = true; heroi.position.copy(volta); posicionarCamera(true);
      fade.style.opacity = '0'; pausado = false; invencivel = progresso.tem('reflexo') ? 6 : 3;   // piscando, sem tomar dano
      setTimeout(() => { aviso.hidden = true; fade.style.background = ''; }, 900);
    }, 700);
  }

  // ---------------------------------------------------------------- câmera
  const desejada = new THREE.Vector3();
  let cameraLivre = false;
  function posicionarCamera(instantaneo = false): void {
    if (cameraLivre) return;   // fotos e testes controlam a câmera direto
    // 1ª pessoa: câmera nos olhos do Marvin, olhando pra onde o yaw aponta; o corpo some
    if (ctl.primeiraPessoa) {
      const fx = -Math.sin(ctl.yaw), fz = -Math.cos(ctl.yaw), olhos = heroi.position.y + 1.55;
      cam.position.set(heroi.position.x + fx * 0.35, olhos, heroi.position.z + fz * 0.35);
      const c = Math.cos(ctl.olharV);
      cam.lookAt(cam.position.x + fx * c, olhos + Math.sin(ctl.olharV), cam.position.z + fz * c);
      cam.layers.disable(1);
      return;
    }
    cam.layers.enable(1);
    const fechado = dentro && sala !== 'niteroi';
    // dirigindo o VLT do emprego (23 m de bonde): câmera bem atrás e mais alta, senão fica dentro do vagão
    const d0 = wob.distanciaCamera ? Math.max(ctl.distancia, wob.distanciaCamera) : fechado ? Math.min(ctl.distancia, 6.5) : ctl.distancia, k = 1 / Math.cos(PITCH_PADRAO);
    // inclinação do mouse (PC); dentro do claustro a câmera não passa do teto
    const d = d0 * Math.cos(ctl.pitch) * k, h = Math.min(fechado ? 7.5 : 80, Math.max(0.8, d0 * Math.sin(ctl.pitch) * k));
    // voando: a câmera acompanha a altura do veículo (senão fica no chão olhando pra cima)
    desejada.set(heroi.position.x + Math.sin(ctl.yaw) * d, h + (wob.pilotar.pilotando ? heroi.position.y : 0), heroi.position.z + Math.cos(ctl.yaw) * d);
    // não atravessa prédio: se tiver parede entre o Marvin e a câmera, ela chega mais perto
    let bloqueou = false;
    if (!dentro) {
      const ox = heroi.position.x, oy = heroi.position.y + OLHO, oz = heroi.position.z;
      const f = mapa.visada(ox, oy, oz, desejada.x, desejada.y, desejada.z);
      if (f < 1) {
        const k2 = Math.max(f, 1.6 / Math.max(d0, 0.01));
        desejada.set(ox + (desejada.x - ox) * k2, oy + (desejada.y - oy) * k2, oz + (desejada.z - oz) * k2);
        bloqueou = true;
      }
    }
    // dentro de um interior a câmera não sai da sala (senão enxerga por trás da parede e por baixo do piso)
    if (dentro) {
      const r = SALAS[sala ?? 'convento'].r;
      desejada.x = THREE.MathUtils.clamp(desejada.x, r.x - r.w / 2 + 0.6, r.x + r.w / 2 - 0.6);
      desejada.z = THREE.MathUtils.clamp(desejada.z, r.z - r.d / 2 + 0.6, r.z + r.d / 2 - 0.6);
      desejada.y = Math.min(desejada.y, SALAS[sala ?? 'convento'].teto);
    }
    // copa de árvore: se a câmera cair dentro da folhagem, chega mais perto do Marvin até sair dela
    if (!dentro) {
      const ox = heroi.position.x, oy = heroi.position.y + OLHO, oz = heroi.position.z;
      const naCopa = (x: number, y: number, z: number) => y > 1.8 && y < 8 && mapa.dados.arvores.some(([ax, az]) => Math.abs(ax - x) < 3.2 && Math.abs(az - z) < 3.2 && Math.hypot(ax - x, az - z) < 3.2);
      let f = 1;
      while (f > 0.25 && naCopa(ox + (desejada.x - ox) * f, oy + (desejada.y - oy) * f, oz + (desejada.z - oz) * f)) f -= 0.08;
      if (f < 1) { desejada.set(ox + (desejada.x - ox) * f, oy + (desejada.y - oy) * f, oz + (desejada.z - oz) * f); bloqueou = true; }
    }
    // a lente também não pode encostar em parede (a visada passa raspando a quina e a câmera fica dentro do prédio)
    const ox = heroi.position.x, oy = heroi.position.y + OLHO, oz = heroi.position.z;
    const puxar = (alvo: THREE.Vector3): boolean => {
      if (dentro || !mapa.encostaPredio(alvo.x, alvo.y, alvo.z)) return false;
      const bx = alvo.x, by = alvo.y, bz = alvo.z;
      for (let f = 0.9; f > 0.05; f -= 0.1) {
        alvo.set(ox + (bx - ox) * f, oy + (by - oy) * f, oz + (bz - oz) * f);
        if (!mapa.encostaPredio(alvo.x, alvo.y, alvo.z)) return true;
      }
      // sem espaço atrás: sobe por cima do Marvin olhando pra baixo
      alvo.set(ox, oy + 2.5, oz); return true;
    };
    if (puxar(desejada)) bloqueou = true;
    // chegando perto por causa de parede: na hora (senão aparece o lado de dentro); afastando: suave
    // muito longe (viagem, teleporte): pula direto em vez de deslizar pelo mapa
    if (instantaneo || bloqueou || cam.position.distanceTo(desejada) > 40) cam.position.copy(desejada); else cam.position.lerp(desejada, 0.12);
    // o deslizamento suave pode cortar a quina de um prédio: confere de novo onde a câmera parou
    if (!dentro && (mapa.encostaPredio(cam.position.x, cam.position.y, cam.position.z) || mapa.visada(ox, oy, oz, cam.position.x, cam.position.y, cam.position.z) < 1)) cam.position.copy(desejada);
    // garante que a posição suavizada também não está dentro de prédio
    if (!dentro && cam.position.y < mapa.alturaEm(cam.position.x, cam.position.z)) cam.position.copy(desejada);
    cam.lookAt(heroi.position.x, heroi.position.y + OLHO, heroi.position.z);
  }
  addEventListener('resize', redimensionar); redimensionar();
  /** painel da missão/desafios nunca passa por cima dos botões: a altura máxima vai até o primeiro botão embaixo dele */
  function ajustarPainel(): void {
    const painel = document.getElementById('ladoDireito'); if (!painel) return;
    const r = painel.getBoundingClientRect();
    let limite = innerHeight - 8;
    for (const id of ['dock', 'act']) {
      const el = document.getElementById(id); if (!el || el.hidden) continue;
      const b = el.getBoundingClientRect();
      if (b.width && b.left < r.right && b.right > r.left && b.top > r.top) limite = Math.min(limite, b.top - 8);
    }
    for (const el of document.querySelectorAll<HTMLElement>('.rbtns')) {
      const b = el.getBoundingClientRect();
      if (b.width && b.left < r.right && b.right > r.left && b.top > r.top) limite = Math.min(limite, b.top - 8);
    }
    painel.style.maxHeight = `${Math.max(48, limite - r.top)}px`;
  }
  addEventListener('resize', () => requestAnimationFrame(ajustarPainel));
  setInterval(ajustarPainel, 500);
  ctl.yaw = yawInicial; rumo = rumoInicial; posicionarCamera(true);

  // ---------------------------------------------------------------- loop
  // skate: K liga/desliga (botão 🛹 no celular)
  const velSkate = new THREE.Vector3();
  const alternarSkate = () => {
    if (pausado || dentro || !marvin.noChao || wob.travado) return;
    // sem progresso não tem veículo: o skate vem com o 1º caso resolvido, o resto com o capítulo 2 (loja e rua)
    if (!marvin.skate && !progresso.temSkate && !progresso.equipado('veiculo')) { notinha('🔒 Resolva o 1º caso pra ganhar seu skate. No capítulo 2, a rua e a loja liberam mais veículos.', 'var(--ink)'); return; }
    marvin.skate = !marvin.skate; velSkate.set(0, 0, 0);
    const vc = wob.veiculo;
    notinha(!marvin.skate ? '🚶 A pé' : vc ? `🛞 De ${vc.nome}! Espaço 2× no ar = manobra (Shift = outra). Troque no 📱 Inventário (I) › Veículos` : '🛹 De skate! Espaço = ollie, Espaço no ar = kickflip (Shift = 360)', 'var(--ink)');
  };
  addEventListener('keydown', (e) => { if (!digitando(e) && e.key.toLowerCase() === 'k' && !e.repeat) alternarSkate(); });
  const botaoSkate = document.createElement('button'); botaoSkate.id = 'btnSkate'; botaoSkate.type = 'button'; botaoSkate.title = 'Skate (K)'; botaoSkate.textContent = '🛹'; botaoSkate.hidden = true;
  botaoSkate.onclick = alternarSkate; $('dock').append(botaoSkate);
  /** o 🛹 só aparece pra quem já tem skate ou outro veículo equipado */
  atualizarBotaoSkate = () => { botaoSkate.hidden = !comecou || !(progresso.temSkate || progresso.equipado('veiculo') || marvin.skate); };
  const relogio = new THREE.Clock();
  let t = 0, zonaAtual = '', tempoNaAgua = 0;
  const quadro = () => {
    // menu inicial (opaco) na frente: não gasta GPU/CPU desenhando a cidade por trás; o Marvin do menu usa o renderer do provador
    if (!comecou) { relogio.getDelta(); return; }
    const dtReal = Math.min(relogio.getDelta(), 0.05), dt = dtReal * wob.escalaTempo; t += dt;
    if (comecou && !pausado && !treino) { decorrido += dt; const ct = fmt(decorrido); if ($('clock').textContent !== ct) $('clock').textContent = ct; }
    ctl.atualizar(dt);
    if (transito.atualizar(dt, heroi.position, !dentro && !wob.imune)) atropelado();
    cenario.atualizar(t, dt);
    if (invencivel > 0 && invencivel < 90) { invencivel -= dt; heroi.visible = Math.floor(invencivel * 10) % 2 === 0; } else if (invencivel <= 0) heroi.visible = true;

    // movimento relativo à câmera
    const travado = wob.travado, dir = ctl.direcao(), L = Math.hypot(dir.x, dir.z), ritmo = pausado || travado ? 0 : Math.min(1, L);
    const antesX = heroi.position.x, antesZ = heroi.position.z;
    let bateu = false;
    const correr = ctl.correndo && !ctl.abaixado && marvin.noChao;
    const alto = (x: number, z: number) => !dentro && mapa.alturaChao(x, z) - marvin.altura > 0.45;
    if (dentro && marvin.skate) marvin.skate = false;
    const vc = wob.veiculo;
    if (marvin.skate && travado) velSkate.set(0, 0, 0);
    else if (marvin.skate) {
      // skate: velocidade com inércia (acelera aos poucos, embala, freia devagar) e quica em parede
      if (ritmo > 0.12) {
        const cx = dir.x / L, cz = dir.z / L, y = ctl.yaw;
        const wx = cx * Math.cos(y) + cz * Math.sin(y), wz = -cx * Math.sin(y) + cz * Math.cos(y), max = (ctl.correndo ? 12 : 9) * ritmo * (progresso.tem('turbo') ? 1.3 : 1) * (vc?.velocidade ?? 1);   // corrida a pé ≈ 10 m/s; veículos ~30% mais lentos que antes (18/13), pra dar pra manobrar
        const k = Math.min(1, dt * (marvin.noChao ? 2.2 * (vc?.aderencia ?? 1) : 0.2));   // no ar quase não muda a direção
        velSkate.x += (wx * max - velSkate.x) * k; velSkate.z += (wz * max - velSkate.z) * k;
      } else if (marvin.noChao) velSkate.multiplyScalar(Math.max(0, 1 - dt * (ctl.abaixado ? 2.5 : 0.35)));
      const nx = heroi.position.x + velSkate.x * dt, nz = heroi.position.z + velSkate.z * dt;
      const vAntes = velSkate.length();
      if (!bloqueadoAgora(nx, heroi.position.z) && !alto(nx, heroi.position.z)) heroi.position.x = nx; else { velSkate.x *= -0.3; bateu = true; }
      if (!bloqueadoAgora(heroi.position.x, nz) && !alto(heroi.position.x, nz)) heroi.position.z = nz; else { velSkate.z *= -0.3; bateu = true; }
      // bateu forte (parede, poste, meio-fio alto): voa do skate
      if (bateu && vAntes > 9 && !dentro) wob.tombar('skate', vAntes);
      if (velSkate.length() > 0.4) rumo = Math.atan2(velSkate.x, velSkate.z);
    } else if (ritmo > 0.12) {
      const cx = dir.x / L, cz = dir.z / L, y = ctl.yaw;
      const wx = cx * Math.cos(y) + cz * Math.sin(y), wz = -cx * Math.sin(y) + cz * Math.cos(y), passo = 5.5 * ritmo * marvin.fatorVelocidade * (correr ? 1.8 : 1) * (progresso.tem('folego') ? 1.25 : 1) * dt;
      let nx = heroi.position.x + wx * passo, nz = heroi.position.z + wz * passo;
      // degrau de até 45 cm sobe andando; mais alto que isso só pulando
      if (!bloqueadoAgora(nx, heroi.position.z) && !alto(nx, heroi.position.z)) heroi.position.x = nx;
      if (!bloqueadoAgora(heroi.position.x, nz) && !alto(heroi.position.x, nz)) heroi.position.z = nz;
      // quase não saiu do lugar empurrando pra frente: deu de cara em algo
      bateu = Math.hypot(heroi.position.x - antesX, heroi.position.z - antesZ) < passo * 0.3;
      rumo = Math.atan2(wx, wz);
    }
    let dr = rumo - heroi.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); if (!travado) heroi.rotation.y += dr * 0.25;
    if (marvin.skate && !travado) {
      const v = velSkate.length(), fx = Math.sin(heroi.rotation.y), fz = Math.cos(heroi.rotation.y), px = heroi.position.x, pz = heroi.position.z;
      const inclina = marvin.noChao ? -Math.atan2(mapa.alturaChao(px + fx * 0.6, pz + fz * 0.6) - mapa.alturaChao(px - fx * 0.6, pz - fz * 0.6), 1.2) : 0;
      marvin.inclinar(Math.max(-0.35, Math.min(0.35, -dr * 1.5)) * Math.min(1, v / 8) * (1 + (vc?.balanco ?? 0) * 4) + (vc ? Math.sin(t * 9) * vc.balanco * Math.min(1, v / 6) : 0), inclina, dt);
    }
    atualizarMouse();
    marvin.pisar(dentro ? 0 : mapa.alturaChao(heroi.position.x, heroi.position.z), dt);
    marvin.abaixar(!pausado && ctl.abaixado);
    marvin.velVeiculo = marvin.skate ? velSkate.length() : 0;
    wob.ruaLiberada = capitulo >= 1;   // capítulo 2: veículos da rua e loja de veículos
    marvin.animar(dt, t, correr ? Math.min(1.8, ritmo * 1.8) : ritmo);
    mp.atualizar(dt, t, heroi, correr ? Math.min(1.8, ritmo * 1.8) : ritmo, ctl.abaixado && !pausado, sala ?? '', dentro, wob.codigoVeiculo);
    pedestres.atualizar(dt, t, heroi.position, dentro);
    acompanharDesafios(dt);
    tutorial.atualizar(dtReal); guia.atualizar(dtReal);
    // caiu na baía (ejetado de helicóptero/avião, tombo na beira…): depois de meio segundo na água volta pra casa, sem perder vida
    if (comecou && !dentro && !wob.pilotar.pilotando && mapa.naAgua(heroi.position.x, heroi.position.z)) {
      tempoNaAgua += dtReal;
      if (tempoNaAgua > 0.5) {
        tempoNaAgua = 0; marvin.aterrissar(); marvin.skate = false; velSkate.set(0, 0, 0);
        heroi.position.set(casaInicio.x, 0, casaInicio.z); heroi.rotation.set(0, frenteCasa, 0); heroi.scale.setScalar(1); rumo = frenteCasa;
        posicionarCamera(true); som.pof(0.8); avisar('🌊 Caiu na água! O Marvin voltou pra casa (sem perder vida).', 'var(--ink)');
      }
    } else tempoNaAgua = 0;
    wob.atualizar(dtReal, t, { vel: marvin.skate ? velSkate.length() : Math.hypot(heroi.position.x - antesX, heroi.position.z - antesZ) / Math.max(dt, 1e-3), correndo: correr, bateu: bateu && ritmo > 0.5 });
    if (marvin.manobraFeita) {
      const m = MANOBRAS[marvin.manobraFeita]; est.manobras.push(marvin.manobraFeita); diarias.registrar('manobra'); marvin.manobraFeita = null;
      pontos += m.xp; hud(); notinha(`🤸 ${m.nome}! +${m.xp} XP`, 'var(--ok)');
    }
    if (marvin.manobraFalhou) { marvin.manobraFalhou = false; wob.tombar('manobra', Math.max(8, velSkate.length())); }
    // ranking: salva o recorde durante a partida (não só no fim), a cada 20 s se os pontos subiram
    if (comecou && !treino && performance.now() > salvarEm) { salvarEm = performance.now() + 20000; if (pontos > salvos) { salvos = pontos; void ranking.salvar({ nick, score: pontos, medal: '', time: Math.round(decorrido), win: false, casos: resolvidos }); } }
    sinoDoVlt(dt);
    noColo();
    gps.atualizar(t, heroi.position.x, heroi.position.z, heroi.rotation.y, dentro);
    if (comecou && !treino) dupla.atualizar(dt, t, heroi.position, dentro);

    // o que está perto
    alvo = null; let melhor = 2.8;
    atualizarNpcs(npcs, dt, t, heroi.position, (x, z) => !mapa.bloqueado(x, z, 0.3) && !mapa.naPista(x, z), pausado);
    for (const n of npcs) {
      const pode = disponivel(CASOS[n.i]!) || n.feito;
      n.boneco.grupo.visible = n.marcador.visible = pode;
      if (!pode) continue;
      n.marcador.position.y = 2.45 + Math.sin(t * 3 + n.i) * 0.12;
      const d = Math.hypot(heroi.position.x - n.boneco.grupo.position.x, heroi.position.z - n.boneco.grupo.position.z);
      if (!n.feito && d < melhor) { melhor = d; alvo = { tipo: 'npc', npc: n }; }
    }
    if (!alvo) {
      for (const p of PORTAS) {
        if (!dentro && Math.hypot(heroi.position.x - p.fora.x, heroi.position.z - p.fora.z) < 3.5) { alvo = { tipo: 'porta', porta: p, entrar: true }; break; }
        if (dentro && sala === p.sala && Math.hypot(heroi.position.x - p.saida.x, heroi.position.z - p.saida.z) < 2.4) { alvo = { tipo: 'porta', porta: p, entrar: false }; break; }
      }
    }
    if (!alvo && dentro) for (const v of VIAGENS) if (sala === v.de && Math.hypot(heroi.position.x - v.ponto.x, heroi.position.z - v.ponto.z) < 2.6) alvo = { tipo: 'viagem', v };
    // testemunhas longe (aparecem quando o caso foi aberto) e a defensora no balcão
    for (const r of remotas) {
      const ativa = remotaAtiva(r);
      r.b.grupo.visible = r.marca.visible = ativa;
      if (!ativa) continue;
      r.marca.position.y = 2.5 + Math.sin(t * 3) * 0.12;
      if (!alvo && Math.hypot(heroi.position.x - r.b.grupo.position.x, heroi.position.z - r.b.grupo.position.z) < 2.6) alvo = { tipo: 'longe', r };
    }
    if (!alvo && dentro && sala === 'central' && Math.hypot(heroi.position.x - SALA_CENTRAL.x, heroi.position.z - (SALA_CENTRAL.z - 1.2)) < 3) alvo = { tipo: 'orgao', o: 'central' };
    if (!alvo && dentro && sala === 'defensoria' && Math.hypot(heroi.position.x - iDef.balcao.x, heroi.position.z - iDef.balcao.z) < 2.8) alvo = { tipo: 'orgao', o: 'defensoria' };
    if (!alvo && !dentro) for (const b of balcoes) if (Math.hypot(heroi.position.x - b.x, heroi.position.z - b.z) < 2.4) { alvo = { tipo: 'orgao', o: b.o }; break; }
    if (!alvo && !pausado) { const i = wob.interacao(); if (i) alvo = { tipo: 'extra', i }; }
    if (!alvo) { const w = trabalhadores.maisPerto(heroi.position); if (w) alvo = { tipo: 'conversa', w }; }
    trabalhadores.atualizar(dt, t, heroi.position);
    for (const p of paginas) {
      if (p.pega) continue;
      p.sprite.position.y = 0.9 + Math.sin(t * 4 + p.sprite.position.x) * 0.18; p.sprite.rotation.y = t * 1.6 + p.sprite.position.x;
      if (!pausado && Math.hypot(heroi.position.x - p.sprite.position.x, heroi.position.z - p.sprite.position.z) < 1.4) {
        p.pega = true; p.sprite.visible = false; paginasPegas++; pontos += 20; progresso.ganhar(2); if (paginasPegas === paginas.length) progresso.conquistar('paginas'); hud(); notinha('§ Página da CF! +20 XP · +R$ 2', 'var(--ok)');
      }
    }
    if (!pausado) {
      act.hidden = !alvo;
      if (alvo) {
        const txt = alvo.tipo === 'npc' ? (alvo.npc.id === 'proc' ? '💬 Conversar' : '🔍 Investigar') : alvo.tipo === 'viagem' ? alvo.v.nome : alvo.tipo === 'conversa' ? `💬 Falar · ${alvo.w.nome}` : alvo.tipo === 'longe' ? `💬 Ouvir · ${alvo.r.pista.quem}` : alvo.tipo === 'orgao' ? `📁 ${ORGAOS[alvo.o].curto} · casos (${aEntregar.size})` : alvo.tipo === 'extra' ? alvo.i.rotulo : alvo.entrar ? `🚪 Entrar · ${alvo.porta.nome}` : '🚪 Sair';
        const rot = ctl.pc ? `${txt} [E]` : txt;
        if (act.textContent !== rot) act.textContent = rot;
      }
    }

    let zona = 'Centro do Rio';
    if (dentro) zona = SALAS[sala ?? 'convento'].nome;
    else zona = lugares.zonas.find(([, x, z, r]) => Math.hypot(heroi.position.x - x, heroi.position.z - z) < r)?.[0] ?? zona;
    if (zona !== zonaAtual) { zonaAtual = zona; place.textContent = `📍 ${zona}`; }

    // 1ª pessoa: o Marvin vira junto com a câmera e o corpo não aparece (só na tela; a sombra continua)
    if (ctl.primeiraPessoa) { camadaMarvin(); if (!marvin.skate) { rumo = ctl.yaw + Math.PI; heroi.rotation.y = rumo; } }
    posicionarCamera();
    clima.atualizar(comecou && !pausado ? dt : 0, heroi.position, cam.position, dentro && sala !== 'niteroi');
    rastro.atualizar(dt, heroi.position, (!dentro || sala === 'niteroi') && heroi.visible);
    const hora = `${clima.noite ? '🌙' : '☀️'}${clima.chovendo ? '🌧️' : ''} ${clima.relogio}`;
    if ($('hora').textContent !== hora) $('hora').textContent = hora;
    sun.position.set(heroi.position.x + clima.dirLuz.x, clima.dirLuz.y, heroi.position.z + clima.dirLuz.z);
    sun.target.position.set(heroi.position.x, 0, heroi.position.z);
    minimapa.desenhar({
      x: heroi.position.x, z: heroi.position.z, rumo: heroi.rotation.y, yaw: ctl.yaw, dentro, t, sala: dentro && sala && sala !== 'convento' ? SALAS[sala].r : undefined,
      casos: [...npcs.filter((n) => disponivel(CASOS[n.i]!) || n.feito).map(posNpc), ...remotas.filter(remotaAtiva).map((r) => ({ x: r.b.grupo.position.x, z: r.b.grupo.position.z }))], paginas: paginas.map((p) => ({ x: p.sprite.position.x, z: p.sprite.position.z, feito: p.pega })),
      alvo: comecou ? (gps.destino ?? wob.alvoMinimapa() ?? alvoMissao()) : null, rota: gps.rota,
    });
    renderer.render(scene, cam);
    wob.diversao.depoisDoRender();
  };
  // se um quadro der erro, o three.js para de pedir os próximos e o jogo congela de vez; aqui o erro só pula aquele quadro (e vai pro console)
  let errosQuadro = 0;
  renderer.setAnimationLoop(() => {
    try { quadro(); } catch (e) {
      if (errosQuadro++ < 5 || errosQuadro % 600 === 0) console.error('[Detetive] erro no quadro (jogo seguiu rodando):', e);
    }
  });

  // ganchos pra testes automatizados (ex.: Playwright) sem expor o estado inteiro
  Object.assign(window, {
    __detetive: {
      heroi, ctl, cam, mapa, clima, provador, cameraLivre: (sim: boolean) => { cameraLivre = sim; }, minimapaBase: () => (minimapa as unknown as { base: HTMLCanvasElement }).base.toDataURL('image/png'), pedEstados: () => pedestres.estados(), pedestresObj: pedestres, obras: () => obras.map((o) => [o.position.x, o.position.z, o.rotation.y]), remotas: () => remotas.map((r) => ({ caso: r.caso, quem: r.pista.quem, x: r.b.grupo.position.x, z: r.b.grupo.position.z, ativa: remotaAtiva(r) })), aEntregar: () => [...aEntregar.keys()], entregues: () => [...entregues], npcs: () => npcs.map((n) => ({ id: n.id, x: n.boneco.grupo.position.x, z: n.boneco.grupo.position.z, feito: n.feito })), progresso, diarias, menu, escolhas, caderno, capitulo: () => capitulo, checkpointBarcas: cpBarcas, inicioCasa: casaInicio, pedestres: () => pedestres.posicoes(), portas: PORTAS, sala: () => sala, veiculos: () => transito.grupos(), transito: () => transito.estado(), sinal: transito.sinal, transitoObj: transito, mp, som, marvin, wob, renderInfo: () => ({ desenhos: renderer.info.render.calls, programas: renderer.info.programs?.length }),
      inicio: { x: SPAWN.x, z: SPAWN.z, ry: frenteConvento }, atropelar: () => atropelado(), paginas: () => paginas.map((p) => ({ x: p.sprite.position.x, z: p.sprite.position.z })), objPaginas: () => paginas.map((p) => p.sprite),
      olharParaCamera: () => { rumo = ctl.yaw; heroi.rotation.y = rumo; },
      sairSala: () => { dentro = false; sala = null; heroi.position.copy(SPAWN); posicionarCamera(true); },
      irNiteroi: () => { capitulo = Math.max(capitulo, 3); atravessar(VIAGENS[0]!); },
      lugares: () => [
        ['convento', SPAWN.x, SPAWN.z, frenteConvento + 0.5],
        ['paco', lugares.casos.paco.x, lugares.casos.paco.z, (mapa.pontos.paco.ry ?? 0) + 0.4],
        ['praca', lugares.casos.praca.x, lugares.casos.praca.z, 2.4],
        ['arco', lugares.casos.arco.x, lugares.casos.arco.z, (mapa.pontos.arco.ry ?? 0) + 0.3],
        ['barcas', lugares.casos.barcas.x, lugares.casos.barcas.z, (mapa.pontos.barcas.ry ?? 0) + 0.3],
      ],
    },
  });
}
