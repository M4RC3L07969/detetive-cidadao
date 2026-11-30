// Marvin (jogador), NPCs dos casos e páginas da Constituição.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CASOS, IX, type Caso } from './dados';
import { montarAcessorios, prenderNaCabeca, vestirRoupa } from './acessorios';
import { despir, ehRoupaDePele, vestirPele } from './roupaPele';
import { Rosto, humorDaReacao, type Humor } from './rosto';
import { ctex, mat, modelo, prepararGLTF, rbox, scene, type Cor } from './motor';
import type { TelaCarregamento } from './carregamento';

function capsula(r: number, len: number, c: Cor): THREE.Group {
  const g = new THREE.Group(), m = mat(c);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), m));
  for (const y of [len / 2, -len / 2]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.y = y; g.add(s); }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------- pessoas
export interface Boneco { grupo: THREE.Group; pernas: THREE.Object3D[]; bracos: THREE.Object3D[] }

/** peças de roupa e acessórios opcionais do boneco */
export interface Roupa {
  /** cor do sapato (padrão: tênis branco) */
  sapato?: number;
  /** terno: o tronco vira paletó, com camisa branca e gravata dessa cor aparecendo na frente */
  gravata?: number;
  /** bermuda: perna da calça curta e canela de fora */
  bermuda?: boolean;
  chapeu?: number;
  bone?: number;
  mochila?: number;
  camera?: boolean;
  oculos?: boolean;
  /** pasta executiva na mão direita */
  pasta?: number;
}

/** material único das pessoas: a cor de cada peça vai no vértice */
const matPessoa = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
/**
 * junta as malhas opacas de cor lisa dentro de `raiz` numa malha só (cor por vértice), sem entrar nos grupos de `pular`
 * (braços e pernas, que giram sozinhos). A aparência fica igual; o número de desenhos por pessoa cai muito.
 */
function fundirPecas(raiz: THREE.Object3D, pular: Set<THREE.Object3D>): void {
  raiz.updateMatrixWorld(true);
  const inv = raiz.matrixWorld.clone().invert(), geos: THREE.BufferGeometry[] = [], usadas: THREE.Mesh[] = [];
  const visitar = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (pular.has(c)) continue;
      const m = c as THREE.Mesh;
      if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial && !m.material.map && !m.material.transparent && m.material.roughness === 0.78) {
        let geo = m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld));
        if (geo.index) geo = geo.toNonIndexed();
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
        const n = geo.attributes.position!.count, cor = m.material.color, cores = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { cores[i * 3] = cor.r; cores[i * 3 + 1] = cor.g; cores[i * 3 + 2] = cor.b; }
        geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
        geos.push(geo); usadas.push(m);
      }
      visitar(c);
    }
  };
  visitar(raiz);
  if (geos.length < 2) return;
  const junta = mergeGeometries(geos); if (!junta) return;
  for (const m of usadas) m.removeFromParent();
  const unica = new THREE.Mesh(junta, matPessoa); unica.castShadow = true; unica.name = 'pecas';
  raiz.add(unica);
}

export function pessoa(camisa: number, pele = 0xc68642, cabelo = 0x2b1b10, calca = 0x2b3a55, roupa: Roupa = {}): Boneco {
  const g = new THREE.Group();
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const pernas = [-0.17, 0.17].map((x) => {
    const l = new THREE.Group(); l.position.set(x, 0.85, 0);
    if (roupa.bermuda) {
      const coxa = capsula(0.135, 0.18, calca); coxa.position.y = -0.2;
      const canela = capsula(0.11, 0.3, pele); canela.position.y = -0.48;
      l.add(coxa, canela);
    } else {
      const c = capsula(0.13, 0.5, calca); c.position.y = -0.36; l.add(c);
    }
    const tenis = new THREE.Mesh(rbox(0.28, 0.16, 0.42, 0.07), mat(roupa.sapato ?? 0xf5f5f5)); tenis.position.set(0, -0.77, 0.05); tenis.castShadow = true;
    l.add(tenis); g.add(l); return l;
  });
  add(new THREE.Mesh(rbox(0.72, 0.82, 0.42, 0.16), mat(camisa)), 0, 1.27, 0);
  const bracos = [-0.47, 0.47].map((x) => {
    const l = new THREE.Group(); l.position.set(x, 1.58, 0);
    const c = capsula(0.1, 0.42, camisa); c.position.y = -0.26;
    const mao = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), mat(pele)); mao.position.y = -0.6; mao.castShadow = true;
    l.add(c, mao);
    if (roupa.pasta !== undefined && x > 0) {   // pasta executiva na mão direita
      const p = new THREE.Mesh(rbox(0.12, 0.34, 0.46, 0.03), mat(roupa.pasta)); p.position.set(0, -0.82, 0); p.castShadow = true; l.add(p);
    }
    g.add(l); return l;
  });
  // terno: camisa branca e gravata na frente do paletó
  if (roupa.gravata !== undefined) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.02), mat(0xf8f8f8)), 0, 1.5, 0.215);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.02), mat(roupa.gravata)), 0, 1.47, 0.228);
  }
  if (roupa.mochila !== undefined) add(new THREE.Mesh(rbox(0.5, 0.56, 0.24, 0.08), mat(roupa.mochila)), 0, 1.33, -0.32);
  if (roupa.camera) {
    add(new THREE.Mesh(rbox(0.2, 0.13, 0.1, 0.02), mat(0x15181c)), 0.05, 1.42, 0.26);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10), mat(0x15181c)), 0.05, 1.42, 0.33).rotation.x = Math.PI / 2;
  }
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), mat(pele)), 0, 1.74, 0);
  // cabeça um pouco maior que o real (jeito de boneco fofo); olhos grandes com brilho
  add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), mat(pele)), 0, 2.06, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(cabelo)), 0, 2.11, -0.02);
  for (const x of [-0.13, 0.13]) {
    add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0x111111)), x, 2.09, 0.32);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })), x + 0.02, 2.11, 0.375);
  }
  if (roupa.oculos) add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.04), mat(0x101215)), 0, 2.1, 0.35);
  if (roupa.chapeu !== undefined) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.03, 20), mat(roupa.chapeu)), 0, 2.36, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.22, 16), mat(roupa.chapeu)), 0, 2.47, 0);
  }
  if (roupa.bone !== undefined) {
    add(new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(roupa.bone)), 0, 2.17, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.28), mat(roupa.bone)), 0, 2.18, 0.41);
  }
  // desempenho: as peças fixas viram uma malha só (corpo) e uma por braço/perna: ~5 desenhos em vez de ~22
  for (const membro of [...pernas, ...bracos]) fundirPecas(membro, new Set());
  fundirPecas(g, new Set([...pernas, ...bracos]));
  g.scale.setScalar(ESCALA_PESSOA);   // tamanho de gente no mapa em escala real
  return { grupo: g, pernas, bracos };
}

// ---------------------------------------------------------------- Marvin
interface PartesSimples { pernas: THREE.Object3D[]; bracos: THREE.Object3D[]; cabeca: THREE.Object3D; olhos: THREE.Object3D[] }

/** Marvin de formas 3D (2,95 de altura, escalado depois): aparece enquanto o modelo de verdade carrega (ou se ele falhar) */
function marvinSimples(): { grupo: THREE.Group; partes: PartesSimples } {
  const g = new THREE.Group();
  const PELE = 0xf0c2a0, CAMISETA = 0x1f2124, JEANS = 0x3b5578, CABELO = 0x4a3324, TENIS = 0xf2f2f0;
  const add = (geo: THREE.BufferGeometry, c: Cor, x: number, y: number, z: number, p: THREE.Object3D = g) => {
    const o = new THREE.Mesh(geo, mat(c)); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o;
  };
  const pernas = [-0.145, 0.145].map((x) => {
    const l = new THREE.Group(); l.position.set(x, 1.26, 0);
    const c = capsula(0.115, 0.95, JEANS); c.position.y = -0.6; l.add(c);
    add(rbox(0.17, 0.13, 0.4, 0.05), TENIS, 0, -1.2, 0.06, l); g.add(l); return l;
  });
  const quadril = add(new THREE.CylinderGeometry(0.26, 0.25, 0.25, 18), JEANS, 0, 1.3, 0); quadril.scale.z = 0.66;
  const tronco = capsula(0.3, 0.42, CAMISETA); tronco.position.y = 1.72; tronco.scale.z = 0.62; g.add(tronco);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 12), PELE, 0, 2.14, 0);
  const bracos = [-0.37, 0.37].map((x, i) => {
    const l = new THREE.Group(); l.position.set(x, 1.98, 0);
    add(new THREE.SphereGeometry(0.11, 14, 10), CAMISETA, 0, -0.04, 0, l);
    const c = capsula(0.075, 0.75, PELE); c.position.y = -0.45; l.add(c);
    l.rotation.z = i ? -0.08 : 0.08; g.add(l); return l;
  });
  const cabeca = new THREE.Group(); cabeca.position.y = 2.53; g.add(cabeca);
  add(new THREE.SphereGeometry(0.36, 24, 18), PELE, 0, 0, 0, cabeca).scale.set(0.76, 1, 0.87);
  add(new THREE.SphereGeometry(0.375, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), CABELO, 0, 0.03, -0.01, cabeca).scale.set(0.78, 1, 0.9);
  add(new THREE.SphereGeometry(0.1, 14, 10), CABELO, 0, -0.27, 0.2, cabeca).scale.set(1.1, 0.8, 0.6);
  const olhos = [-0.087, 0.087].map((x) => {
    const e = add(new THREE.SphereGeometry(0.03, 10, 8), 0x1e1612, x, 0.03, 0.3, cabeca); e.scale.set(1, 1.15, 0.5);
    return e;
  });
  return { grupo: g, partes: { pernas, bracos, cabeca, olhos } };
}

/** altura do Marvin em metros (o mapa é em escala real) */
export const ALTURA_MARVIN = 1.9;

/** altura do topo da prancha (o Marvin fica em cima disso) */
const ALTURA_PRANCHA = 0.15;

/** prancha de skate (shape preto com lixa, trucks e rodinhas), presa embaixo do Marvin */
export function criarPrancha(pai: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  // larga o bastante pra bota inteira do Marvin (o pé dele é grande); um pouco pra frente, onde fica a ponta do pé
  const shape = new THREE.Mesh(rbox(0.74, 0.05, 1.45, 0.02), new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.9 }));
  shape.name = 'shape';
  shape.position.set(0.06, ALTURA_PRANCHA - 0.025, 0); g.add(shape);   // topo exatamente na altura dos pés
  // trucks e rodas grandes amarelas, pra fora da prancha (dá pra ver de qualquer lado)
  const metalM = new THREE.MeshStandardMaterial({ color: 0xa0a4a8, metalness: 0.8, roughness: 0.3 });
  const rodaM = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.4 });
  for (const z of [-0.5, 0.5]) {
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.08), metalM); truck.position.set(0.06, 0.085, z); g.add(truck);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.14), metalM); base.position.set(0.06, 0.11, z); g.add(base);
    for (const x of [-0.33, 0.33]) {
      const roda = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 16), rodaM);
      roda.rotation.z = Math.PI / 2; roda.position.set(0.06 + x, 0.065, z); roda.name = 'roda'; g.add(roda);
    }
  }
  // pivô no meio da prancha: as manobras giram em volta do centro dela, não do chão
  const giro = new THREE.Group(); giro.position.set(0.06, 0.1, 0);
  for (const o of [...g.children]) { o.position.x -= 0.06; o.position.y -= 0.1; giro.add(o); }
  g.add(giro); g.userData.giro = giro;
  g.traverse((o) => { o.castShadow = true; });
  pai.add(g);
  return g;
}

export function pintarPrancha(p: THREE.Group, cor = 0x1d1d1f): void {
  const shape = p.getObjectByName('shape') as THREE.Mesh | undefined;
  if (shape) (shape.material as THREE.MeshStandardMaterial).color.setHex(cor);
}

/** o que o Marvin está vestindo (cores) */
export interface Visual { chapeu?: string; rosto?: string; roupa?: string; calca?: string; calcado?: string; skate?: number }

/** manobras no ar (Espaço 2×; com Shift = a 2ª do veículo): skate, patins, bike, patinete e sofá */
export type Manobra = 'kickflip' | '360flip' | 'giro360' | 'mortal' | 'tailwhip' | 'superman' | 'barspin';
export const MANOBRAS: Record<Manobra, { nome: string; xp: number; dur: number }> = {
  kickflip: { nome: 'Kickflip', xp: 10, dur: 0.42 },
  '360flip': { nome: '360 Flip', xp: 20, dur: 0.55 },
  giro360: { nome: 'Giro 360', xp: 15, dur: 0.5 },
  mortal: { nome: 'Mortal pra trás', xp: 30, dur: 0.75 },
  tailwhip: { nome: 'Tailwhip', xp: 15, dur: 0.5 },
  superman: { nome: 'Superman', xp: 25, dur: 0.6 },
  barspin: { nome: 'Barspin', xp: 20, dur: 0.5 },
};
/** altura (na prancha) em torno da qual o veículo gira nas manobras, e do centro do corpo do Marvin */
const PIVO_Y = 0.35, CENTRO_CORPO = 0.9;
import { aplicarSkin } from './skins';
import { GESTOS, type Gesto, type GestoId } from './gestos';
/** escala dos NPCs (o boneco é feito com ~2,35 m) */
const ESCALA_PESSOA = 0.76;

type Animacao = 'Parado' | 'Andar' | 'Comemorar' | 'Acenar' | 'Dancar' | 'Pular' | 'Agachar' | 'AndarAgachado' | 'Sim' | 'Nao' | 'Girar' | 'Tchau' | 'Pensar' | 'Apontar' | 'Sentar' | 'Sentado';

export class Marvin {
  readonly grupo = new THREE.Group();
  private simples: PartesSimples | null;
  private mixer: THREE.AnimationMixer | null = null;
  private acoes = new Map<string, THREE.AnimationAction>();
  private atual = '';
  private comemorando = 0;
  /** pulo: altura atual e velocidade vertical (m/s) */
  private alturaPulo = 0;
  private vy = 0;
  private abaixado = false;
  /** altura do chão onde o Marvin está (degrau, plataforma); sobe suave, cai com gravidade */
  private chao = 0;
  private chaoAlvo = 0;
  private agacho = 0;   // 0 = em pé, 1 = abaixado (suavizado)
  /** ossos usados no agachar (joelho = junta perna→bota) */
  private ossos: Record<'bacia' | 'tronco' | 'cabeca' | 'pernaD' | 'pernaE' | 'botaD' | 'botaE', THREE.Object3D> | null = null;
  /** pose dos ossos antes do agachar ser aplicado (restaurada a cada quadro, antes do mixer) */
  private poseBase: { o: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  /** guarda a pose original do osso (uma vez por quadro) pra desfazer antes da próxima animação */
  private guardarOsso(b: THREE.Object3D): void { if (!this.poseBase.some((x) => x.o === b)) this.poseBase.push({ o: b, q: b.quaternion.clone(), p: b.position.clone() }); }

  constructor(loader: GLTFLoader, tela: TelaCarregamento, altura = ALTURA_MARVIN, private skin = 'classico') {
    const s = marvinSimples();
    s.grupo.scale.setScalar(altura / 2.95);
    this.grupo.add(s.grupo);
    this.simples = s.partes;
    scene.add(this.grupo);
    loader.load(
      modelo('marvin.glb'),
      (g) => {
        prepararGLTF(g.scene);
        // rosto vivo: instalado no material antes da skin e do mixer
        this.rosto = new Rosto(g.scene); this.rosto.base = humorDaReacao(this.visual.rosto); this.instalarRosto(g.scene);
        aplicarSkin(g.scene, this.skin); this.instalarRosto(g.scene); this.modelo = g.scene;
        const caixa = new THREE.Box3().setFromObject(g.scene), k = altura / (caixa.max.y - caixa.min.y);
        g.scene.scale.setScalar(k);
        g.scene.position.y = -caixa.min.y * k;
        this.yModelo = g.scene.position.y;   // pés no chão (base pro skate subir em cima da prancha)
        this.grupo.clear(); this.grupo.scale.set(1, 1, 1); this.grupo.add(g.scene); this.simples = null;
        const osso = (n: string) => g.scene.getObjectByName(n) ?? g.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
        const nomes = { bacia: 'bacia', tronco: 'tronco', cabeca: 'cabeca', pernaD: 'perna.D', pernaE: 'perna.E', botaD: 'bota.D', botaE: 'bota.E' } as const;
        const achados = Object.fromEntries(Object.entries(nomes).map(([k, n]) => [k, osso(n)]));
        if (Object.values(achados).every(Boolean)) this.ossos = achados as NonNullable<Marvin['ossos']>;
        this.mixer = new THREE.AnimationMixer(g.scene);
        for (const c of g.animations) this.acoes.set(c.name, this.mixer.clipAction(c));
        // segurando um objeto: os braços vêm do clipe "Segurar" e o resto do corpo do clipe de sempre
        const BRACOS = /^(braco|antebraco|mao)/;
        const seg = g.animations.find((c) => c.name === 'Segurar');
        if (seg) {
          for (const c of g.animations) this.acoes.set(`${c.name}#corpo`, this.mixer.clipAction(new THREE.AnimationClip(`${c.name}#corpo`, c.duration, c.tracks.filter((k) => !BRACOS.test(k.name)))));
          this.bracosSegurar = this.mixer.clipAction(new THREE.AnimationClip('Segurar#bracos', seg.duration, seg.tracks.filter((k) => BRACOS.test(k.name))));
        }
        const arr = this.acoes.get('Arremessar'); if (arr) { arr.setLoop(THREE.LoopOnce, 1); arr.clampWhenFinished = true; }
        // clipes de uma vez só (seguram a última pose); os de laço (Pensar, Sentado, AndarAgachado) continuam repetindo
        for (const n of ['Agachar', 'Sentar', 'Sim', 'Nao', 'Girar', 'Tchau', 'Apontar']) for (const k of [n, `${n}#corpo`]) { const x = this.acoes.get(k); if (x) { x.setLoop(THREE.LoopOnce, 1); x.clampWhenFinished = true; } }
        this.tocar('Parado', 0);
        this.montarAcessorios();
        tela.pronto('marvin');
      },
      (e) => tela.progresso('marvin', e),
      (e) => tela.falhou('marvin', e),
    );
  }

  private modelo: THREE.Object3D | null = null;
  private yModelo = 0;
  /** manobra no ar (skate): qual, há quanto tempo, e o resultado pro jogo ler (e zerar) */
  private manobraTipo: Manobra | null = null;
  private manobraT = 0;
  private liftManobra = 0;
  manobraFeita: Manobra | null = null;
  manobraFalhou = false;
  /** começa uma manobra (só de skate e no ar); false se não deu */
  manobra(tipo: Manobra): boolean {
    if (!this.skate || this.noChao || this.manobraTipo) return false;
    this.manobraTipo = tipo; this.manobraT = 0; return true;
  }
  private atualizarManobra(dt: number): void {
    const giro = this.prancha?.userData.giro as THREE.Object3D | undefined, pivo = this.pivoVeic;
    const emVeic = !!(this.veiculoAtual && this.skate && pivo);
    const zerar = () => {
      if (giro) { giro.rotation.set(0, 0, 0); giro.position.y = 0.1; }
      if (pivo) { pivo.rotation.set(0, 0, 0); pivo.position.set(0, PIVO_Y, 0); }
      this.liftManobra = 0; this.giroManobra = 0; this.flipManobra = 0;
    };
    zerar();
    if (!this.manobraTipo) return;
    if (this.noChao) { this.manobraTipo = null; this.manobraFalhou = true; return; }   // caiu antes de completar
    this.manobraT += dt;
    const tipo = this.manobraTipo, k = Math.min(1, this.manobraT / MANOBRAS[tipo].dur), volta = k * Math.PI * 2, sobe = Math.sin(k * Math.PI);
    if (!emVeic) {
      if (giro) { giro.rotation.set(0, tipo === '360flip' ? volta : 0, volta); giro.position.y = 0.1 + sobe * 0.35; }   // kickflip: gira no eixo comprido; 360: gira e roda
      this.liftManobra = sobe * 0.3;
    } else if (pivo) {
      pivo.position.y = PIVO_Y + sobe * 0.3; this.liftManobra = sobe * 0.3;
      switch (tipo) {
        case 'tailwhip': pivo.rotation.y = volta; break;                          // o veículo roda debaixo dos pés
        case 'barspin': pivo.rotation.z = volta; break;                           // gira em volta do próprio eixo
        case 'giro360': pivo.rotation.y = volta; this.giroManobra = volta; break; // Marvin e veículo giram juntos
        case 'superman': { pivo.position.z = -sobe * 0.7; pivo.rotation.x = sobe * 0.5; this.flipManobra = sobe * 0.35; break; }   // veículo se estica pra trás
        case 'mortal': {                                                          // mortal pra trás: corpo e veículo giram em torno do mesmo centro
          const th = -volta, ca = (Number(this.veiculoAtual!.userData.altura ?? 0.3)) + CENTRO_CORPO, d = ca - PIVO_Y;
          this.flipManobra = th; this.liftManobra = sobe * 0.5;
          pivo.rotation.x = th; pivo.position.y = ca - d * Math.cos(th) + sobe * 0.5; pivo.position.z = -d * Math.sin(th);
          break;
        }
        default: break;
      }
    }
    if (k >= 1) { this.manobraFeita = this.manobraTipo; this.manobraTipo = null; }
  }
  private giroManobra = 0;
  private flipManobra = 0;
  private vChao = 0;
  /** quantas vezes decolou de uma rampa (pros desafios) */
  decolagens = 0;
  private hAnterior = 0;
  /** andando de skate: prancha nos pés, pose de equilíbrio, decola mais nas rampas */
  private prancha: THREE.Group | null = null;
  get skate(): boolean { return !!this.prancha?.visible; }
  set skate(sim: boolean) {
    if (sim && !this.prancha) { this.prancha = criarPrancha(this.grupo); pintarPrancha(this.prancha, this.visual.skate); }
    if (this.prancha && this.prancha.visible !== sim && this.noChao) this.vy = 2.4;   // pulinho ao subir e ao descer
    if (this.prancha) this.prancha.visible = sim;
    if (!sim) { this.grupo.rotation.x = 0; this.grupo.rotation.z = 0; }
  }
  /** inclinação do skate: `curva` deita pro lado da curva, `rampa` acompanha a subida/descida */
  inclinar(curva: number, rampa: number, dt: number): void {
    this.grupo.rotation.order = 'YXZ';
    const k = Math.min(1, dt * 10);
    this.grupo.rotation.z += (curva - this.grupo.rotation.z) * k;
    this.grupo.rotation.x += (rampa - this.grupo.rotation.x) * k;
  }
  trocarSkin(id: string): void { this.skin = id; if (this.modelo) { aplicarSkin(this.modelo, id); this.instalarRosto(this.modelo); } }
  /** rosto vivo: olhos, piscar e expressões desenhados por cima do visor */
  rosto: Rosto | null = null;
  private instalarRosto(raiz: THREE.Object3D): void {
    const r = this.rosto; if (!r?.ok) return;
    raiz.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const mat of [m.material].flat()) r.instalar(mat); });
  }
  /** muda a expressão do rosto por alguns segundos */
  expressao(h: Humor, segundos = 2): void { this.rosto?.mostrar(h, segundos); }

  /** acessórios da lojinha: boné e óculos presos na cabeça, cor da prancha */
  private visual: Visual = {};
  private acessorios: THREE.Group | null = null;
  vestir(v: Visual): void {
    this.visual = v;
    if (this.rosto) this.rosto.base = humorDaReacao(v.rosto);
    if (this.prancha) pintarPrancha(this.prancha, v.skate);
    this.montarAcessorios();
  }
  private roupaAtual: THREE.Object3D | null = null;
  private chapeuPele: THREE.Object3D | null = null;
  /** calça e calçado (sempre de pele) */
  private pecasPele: THREE.Object3D[] = [];
  private montarAcessorios(): void {
    despir(this.roupaAtual); despir(this.chapeuPele); this.chapeuPele = null;
    for (const p of this.pecasPele) despir(p);
    const v = this.visual;
    this.pecasPele = this.modelo ? [v.calca, v.calcado].filter(ehRoupaDePele).map((x) => vestirPele(x!, this.modelo!)).filter((x): x is THREE.Object3D => !!x) : [];
    // roupa/touca/boné "de pele" (encaixe perfeito, dobra com o corpo); o resto continua peça montada
    this.roupaAtual = ehRoupaDePele(v.roupa) ? (this.modelo ? vestirPele(v.roupa!, this.modelo) : null) : vestirRoupa(v.roupa, this.ossos ? this.modelo : null, this.grupo);
    if (ehRoupaDePele(v.chapeu) && this.modelo) this.chapeuPele = vestirPele(v.chapeu!, this.modelo);
    this.acessorios?.removeFromParent(); this.acessorios = null;
    // com o rosto vivo, a reação da loja vira expressão do rosto (não a plaquinha de LED)
    const semChapeu = ehRoupaDePele(v.chapeu) ? { ...v, chapeu: undefined } : v;
    const g = montarAcessorios(this.rosto?.ok ? { ...semChapeu, rosto: undefined } : semChapeu);
    if (!g) return;
    prenderNaCabeca(g, this.ossos ? this.modelo : null, this.grupo, ALTURA_MARVIN);
    this.acessorios = g;
  }


  /** gesto em andamento (emote) e quanto tempo falta; andar cancela */
  private gestoAtual: GestoId | null = null;
  private gestoT = 0;
  /** fim do gesto em tempo de relógio (ms): termina na hora mesmo com o jogo lento */
  private gestoFim = 0;
  private cabecaBase: THREE.Quaternion | null = null;
  private giroModelo = 0;
  get fazendoGesto(): GestoId | null { return this.gestoAtual; }
  gesto(id: GestoId): void {
    const g = GESTOS.find((x) => x.id === id); if (!g || !this.noChao) return;
    this.gestoAtual = id; this.gestoT = g.duracao; this.gestoFim = performance.now() + g.duracao * 1000;
    // mesmo gesto de novo: recomeça o clipe (sem zerar `atual`, senão a animação anterior nunca sai)
    const a = g.clip && this.atual === g.clip ? this.acoes.get(g.clip) : null; if (a) a.reset().play();
  }

  comemorar(segundos = 2.2): void { this.comemorando = segundos; this.expressao('risada', segundos + 0.5); }

  /** física molenga (wobbly): roda depois do mixer, mexendo nos ossos por cima da animação */
  depoisDeAnimar: ((dt: number) => void) | null = null;
  /** osso do modelo pelo nome (braco.D, antebraco.E, tronco, cabeca…); null enquanto carrega */
  osso(nome: string): THREE.Object3D | null {
    const m = this.modelo; if (!m) return null;
    return m.getObjectByName(nome) ?? m.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(nome)) ?? null;
  }
  /** o que vai no lugar da prancha (veículo da loja ou emprestado da rua); null = skate normal */
  private veiculoAtual: THREE.Object3D | null = null;
  private pivoVeic: THREE.Group | null = null;
  private poseVeiculo: string | null = null;
  private agachoVeic = 0.28;
  /** velocidade do veículo (m/s), o jogo atualiza todo quadro: dita o ritmo da pedalada e da patinada */
  velVeiculo = 0;
  private fasePose = 0;
  private empurrao = 0;
  trocarVeiculo(v: THREE.Object3D | null, pose?: string, agacho?: number): void {
    if (!this.prancha) { this.prancha = criarPrancha(this.grupo); pintarPrancha(this.prancha, this.visual.skate); this.prancha.visible = false; }
    if (!this.pivoVeic) { this.pivoVeic = new THREE.Group(); this.pivoVeic.position.y = PIVO_Y; this.prancha.add(this.pivoVeic); }
    this.veiculoAtual?.removeFromParent(); this.veiculoAtual = v;
    this.poseVeiculo = v ? (pose ?? 'sentado') : null; this.agachoVeic = v ? (agacho ?? 0.3) : 0.28;
    (this.prancha.userData.giro as THREE.Object3D).visible = !v; this.pivoVeic.visible = !!v;
    if (v) { v.visible = true; v.position.set(0, -PIVO_Y, 0); this.pivoVeic.add(v); }
  }
  private lerBraco(nome: string): THREE.Object3D | null {
    const m = this.modelo; if (!m) return null;
    return m.getObjectByName(nome) ?? m.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(nome)) ?? null;
  }
  private bracosOsso: { D: THREE.Object3D; E: THREE.Object3D } | null | undefined;
  /**
   * pose em cima do veículo (por cima da animação "Parado"): pedalar na bike, dar impulso no patinete,
   * patinar de verdade nos patins. Sentado/empurrando: só o agachar (e o clipe "Andar" no carrinho de pipoca).
   */
  private posarVeiculo(dt: number, ritmo: number): void {
    const o = this.ossos, pose = this.poseVeiculo;
    if (!o || !pose || !this.skate || !this.veiculoAtual) return;
    const v = this.velVeiculo, entrada = ritmo > 0.12;
    let fD = 0, fE = 0, bD = 0, bE = 0;   // coxa pra frente (rad) e braço pra frente (rad)
    if (pose === 'bike') {
      this.fasePose += dt * Math.min(v, 14) * 1.3;
      const amp = Math.min(1, v / 2.5) * 0.5; fD = Math.sin(this.fasePose) * amp; fE = -fD;
      bD = bE = 0.9;   // mãos no guidão
    } else if (pose === 'patinete') {
      const quer = entrada && v < 8 ? 1 : 0;   // dá impulso com o pé de trás enquanto acelera; em velocidade só desliza
      this.empurrao += (quer - this.empurrao) * Math.min(1, dt * 6);
      this.fasePose += dt * 5.5 * this.empurrao;
      fE = -Math.max(0, Math.sin(this.fasePose)) * 0.7 * this.empurrao; bD = bE = 0.8;
    } else if (pose === 'patins') {
      const amp = Math.min(1, v / 4) * (entrada || v > 2 ? 0.55 : 0.1);
      this.fasePose += dt * (2.5 + v * 0.45);
      fD = Math.sin(this.fasePose) * amp; fE = -fD; bD = -fD * 0.9; bE = fE * -0.9;   // braços balançam contra as pernas
      const pD = this.veiculoAtual.getObjectByName('patinD'), pE = this.veiculoAtual.getObjectByName('patinE');
      if (pD) pD.position.z = Math.sin(this.fasePose) * amp * 0.25;   // cada patim desliza junto com a perna
      if (pE) pE.position.z = -Math.sin(this.fasePose) * amp * 0.25;
    }
    if (!fD && !fE && !bD && !bE) return;
    const qGrupo = this.grupo.getWorldQuaternion(new THREE.Quaternion());
    const lado = new THREE.Vector3(1, 0, 0).applyQuaternion(qGrupo), qPai = new THREE.Quaternion(), qGiro = new THREE.Quaternion();
    const girar = (b: THREE.Object3D, ang: number) => {
      this.guardarOsso(b); b.parent!.getWorldQuaternion(qPai); qGiro.setFromAxisAngle(lado, ang);
      b.quaternion.premultiply(qPai.clone().invert().multiply(qGiro).multiply(qPai));
    };
    girar(o.pernaD, -fD); girar(o.botaD, fD);   // a bota desfaz a coxa: sola continua reta no pedal/patim
    girar(o.pernaE, -fE); girar(o.botaE, fE);
    if (this.bracosOsso === undefined) { const D = this.lerBraco('braco.D'), E = this.lerBraco('braco.E'); this.bracosOsso = D && E ? { D, E } : null; }
    if (this.bracosOsso && (bD || bE)) { girar(this.bracosOsso.D, -bD); girar(this.bracosOsso.E, -bE); }
  }
  /** segurando um objeto nos braços (clipe Segurar nos braços, o resto do corpo anima normal) */
  segurando = false;
  private bracosSegurar: THREE.AnimationAction | null = null;
  /** segundos que faltam do clipe Arremessar */
  private arremessando = 0;
  /** toca o arremesso; devolve em quantos segundos o objeto deve sair da mão (55% do clipe) */
  arremessar(): number {
    const a = this.acoes.get('Arremessar'); if (!a) return 0;
    const d = a.getClip().duration; this.arremessando = d; this.atual = ''; return d * 0.55;
  }
  /** cancela o pulo (tombo): volta pro chão */
  aterrissar(): void { this.alturaPulo = 0; this.vy = 0; }

  get noChao(): boolean { return this.alturaPulo <= 0 && this.vy <= 0; }

  /** altura dos pés agora (chão + pulo) */
  get altura(): number { return this.chao + this.alturaPulo; }

  /** novo chão embaixo do Marvin. Subindo degrau: acompanha suave. Descendo: vira queda (com gravidade). */
  pisar(h: number, dt = 0): void {
    // velocidade com que o chão vem subindo (rampa): ao sair pela ponta, vira impulso pra cima
    const subida = this.vChao;
    if (dt > 0) { const inst = (h - this.hAnterior) / dt; this.vChao = h >= this.hAnterior - 0.01 ? this.vChao * 0.6 + inst * 0.4 : 0; }
    this.hAnterior = h;
    if (h < this.chao - 0.05 && this.noChao) {   // saiu do degrau/rampa: cai (ou decola, se vinha subindo rápido)
      this.alturaPulo = this.chao - h; this.chao = h; this.chaoAlvo = h;
      this.vy = subida > 0.8 ? Math.min(8, subida * (this.skate ? 1.6 : 1.15)) : Math.min(this.vy, 0);
      if (this.vy > 1) this.decolagens++;
      return;
    }
    if (h < this.chao && !this.noChao) { this.alturaPulo += this.chao - h; this.chao = h; }   // no ar: só troca a referência
    this.chaoAlvo = h;
  }

  /** pula se estiver no chão (abaixado não pula) */
  pular(): void {
    if (!this.noChao || this.abaixado) return;
    this.vy = this.skate ? 6.2 : 5.2;   // ~75 cm a pé; de skate o ollie vai mais alto (dá tempo de manobra)
    const a = this.acoes.get('Pular');
    if (a) { a.timeScale = a.getClip().duration / 0.8; this.atual = ''; }
  }

  abaixar(sim: boolean): void { this.abaixado = sim && this.noChao ? true : sim && this.abaixado; }

  /** abaixado a pé: usa os clipes Agachar/AndarAgachado do modelo em vez de dobrar os ossos no código */
  private get agachaPorClipe(): boolean { return this.abaixado && this.noChao && !this.skate && this.acoes.has('Agachar') && this.acoes.has('AndarAgachado'); }

  /** multiplicador de velocidade (abaixado anda devagar) */
  get fatorVelocidade(): number { return 1 - this.agacho * 0.55; }

  /** @param ritmo 0..1, quanto do joystick está empurrado (0 = parado) */
  animar(dt: number, t: number, ritmo: number): void {
    const andando = ritmo > 0.12;
    // degrau: o chão sobe suave até o alvo
    if (this.chaoAlvo > this.chao) {
      const sobe = Math.min(this.chaoAlvo - this.chao, dt * 4);
      this.chao += sobe; this.alturaPulo = Math.max(0, this.alturaPulo - sobe);
    }
    // pulo: gravidade simples
    if (this.alturaPulo > 0 || this.vy > 0) {
      this.vy -= 18 * dt;
      this.alturaPulo = Math.max(0, this.alturaPulo + this.vy * dt);
      if (this.alturaPulo === 0) this.vy = 0;
    }
    this.agacho += ((this.abaixado ? 1 : this.skate && this.noChao ? this.agachoVeic : 0) - this.agacho) * Math.min(1, dt * 14);

    if (this.mixer) {
      // desfaz o agachar do quadro anterior antes do mixer (ossos sem trilha não acumulam)
      for (let i = this.poseBase.length - 1; i >= 0; i--) { const b = this.poseBase[i]!; b.o.quaternion.copy(b.q); b.o.position.copy(b.p); }
      this.poseBase = [];
      if (this.cabecaBase && this.ossos) { this.ossos.cabeca.quaternion.copy(this.cabecaBase); this.cabecaBase = null; }
      this.mixer.update(dt);
      if (this.gestoAtual && (andando || !this.noChao)) this.gestoAtual = null;   // mexeu: cancela o gesto
      const gesto = this.gestoAtual ? GESTOS.find((x) => x.id === this.gestoAtual)! : null;
      this.arremessando = Math.max(0, this.arremessando - dt);
      const segura = this.segurando && !!this.bracosSegurar && this.arremessando <= 0;
      if (this.bracosSegurar) {
        if (segura && !this.bracosSegurar.isRunning()) this.bracosSegurar.reset().fadeIn(0.2).play();
        else if (!segura && this.bracosSegurar.isRunning() && this.bracosSegurar.getEffectiveWeight() > 0.99) this.bracosSegurar.fadeOut(0.2);
      }
      this.corpoSo = segura;
      if (this.arremessando > 0) this.tocar('Arremessar', 0.1);
      else if (!this.noChao) this.tocar('Pular', 0.1);
      else if (this.comemorando > 0) { this.comemorando -= dt; this.tocar('Comemorar'); }
      else if (gesto?.id === 'sentar' && this.acoes.has('Sentado')) {   // senta (0,6 s) e fica sentado em laço
        const s = this.acoes.get('Sentar');
        this.tocar(s && this.atual === 'Sentar' && !s.isRunning() ? 'Sentado' : this.atual === 'Sentado' ? 'Sentado' : 'Sentar');
      }
      else if (gesto) this.tocar((gesto.clip && this.acoes.has(gesto.clip) ? gesto.clip : gesto.id === 'sim' || gesto.id === 'nao' || gesto.id === 'girar' ? 'Parado' : gesto.clip ?? 'Parado') as Animacao);
      else if (this.agachaPorClipe) this.tocar(andando ? 'AndarAgachado' : 'Agachar', 0.15);
      else this.tocar(andando && (!this.skate || (this.veiculoAtual && this.poseVeiculo === 'empurrar')) ? 'Andar' : 'Parado');
      const ag = this.acoes.get('AndarAgachado'); if (ag) ag.timeScale = 0.6 + ritmo * 0.9;
      const a = this.acoes.get('Andar'); if (a) a.timeScale = (0.6 + ritmo * 0.9) * this.fatorVelocidade;   // ritmo > 1 = correndo
      this.grupo.position.y = this.chao + this.alturaPulo;
      this.atualizarManobra(dt);
      this.gestoProcedural(gesto, dt);
      this.posarVeiculo(dt, ritmo);
      if (!this.agachaPorClipe) this.dobrarJoelhos();   // sem clipe (ou no skate): dobra os joelhos na mão
      this.depoisDeAnimar?.(dt);
      this.rosto?.atualizar(dt);
      return;
    }
    // modelo simples (carregando): só encolhe
    const sy = 1 - this.agacho * 0.32, sxz = 1 + this.agacho * 0.08;
    this.grupo.scale.set(sxz, sy, sxz);
    const p = this.simples; if (!p) return;
    let balanco = 0;
    if (andando) {
      const sw = Math.sin(t * 12) * 0.7 * ritmo;
      p.pernas[0]!.rotation.x = sw; p.pernas[1]!.rotation.x = -sw; p.bracos[0]!.rotation.x = -sw; p.bracos[1]!.rotation.x = sw;
      balanco = Math.abs(Math.sin(t * 12)) * 0.06;
    } else {
      for (const o of [...p.pernas, ...p.bracos]) o.rotation.x *= 0.8;
    }
    if (!this.noChao) for (const o of p.bracos) o.rotation.x = -2.4;   // braços pra cima no pulo
    this.grupo.position.y = this.chao + this.alturaPulo + balanco;
    const piscada = t % 3.5 < 0.12 ? 0.15 : 1;
    for (const o of p.olhos) o.scale.y = 1.15 * piscada;
    p.cabeca.rotation.z = Math.sin(t * 2) * 0.04;
  }

  /**
   * Agachar com articulação: coxa dobra pra frente no quadril, bota gira de volta no joelho
   * (sola continua reta no chão), quadril desce/recua até os pés voltarem ao lugar,
   * tronco inclina pra frente e a cabeça compensa olhando pra frente.
   */
  private dobrarJoelhos(): void {
    const o = this.ossos, k = this.agacho;
    if (!o || k < 0.002) return;
    for (const b of [o.bacia, o.tronco, o.cabeca, o.pernaD, o.pernaE, o.botaD, o.botaE]) this.guardarOsso(b);

    const qGrupo = this.grupo.getWorldQuaternion(new THREE.Quaternion());
    const lado = new THREE.Vector3(1, 0, 0).applyQuaternion(qGrupo);    // eixo do joelho
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(qGrupo);  // eixo pra abrir os joelhos
    const qPai = new THREE.Quaternion(), qGiro = new THREE.Quaternion();
    /** gira o osso em torno de um eixo do mundo, mantendo a pose da animação por baixo */
    const girar = (b: THREE.Object3D, eixo: THREE.Vector3, ang: number) => {
      b.parent!.getWorldQuaternion(qPai);
      qGiro.setFromAxisAngle(eixo, ang);
      b.quaternion.premultiply(qPai.clone().invert().multiply(qGiro).multiply(qPai));
    };
    const pes = () => {
      o.botaD.updateWorldMatrix(true, false); o.botaE.updateWorldMatrix(true, false);
      return new THREE.Vector3().setFromMatrixPosition(o.botaD.matrixWorld)
        .add(new THREE.Vector3().setFromMatrixPosition(o.botaE.matrixWorld)).multiplyScalar(0.5);
    };
    const antes = pes();
    const coxa = 1.45 * k, abre = 0.18 * k;
    girar(o.pernaD, lado, -coxa); girar(o.pernaE, lado, -coxa);   // coxa sobe: joelho vai pra FRENTE
    girar(o.pernaD, frente, -abre); girar(o.pernaE, frente, abre); // joelhos um pouco abertos
    girar(o.botaD, frente, abre); girar(o.botaE, frente, -abre);   // bota volta reta
    girar(o.botaD, lado, coxa); girar(o.botaE, lado, coxa);       // canela volta: sola plana no chão
    girar(o.tronco, lado, 0.35 * k);                               // inclina pra frente (equilíbrio)
    girar(o.cabeca, lado, -0.3 * k);                               // olhar continua pra frente
    // quadril desce e recua até os pés voltarem pro mesmo ponto (nada afunda nem desliza)
    const delta = antes.sub(pes());
    const pai = o.bacia.parent!; pai.updateWorldMatrix(true, false);
    const local = pai.worldToLocal(o.bacia.getWorldPosition(new THREE.Vector3()).add(delta));
    o.bacia.position.copy(local);
  }

  /** gestos sem clipe no modelo: mexem a cabeça ou giram o corpo por cima da animação */
  private gestoProcedural(g: Gesto | null, dt: number): void {
    const modelo = this.modelo;
    if (g) { this.gestoT = Math.min(this.gestoT - dt, (this.gestoFim - performance.now()) / 1000); if (this.gestoT <= 0) { this.gestoAtual = null; g = null; } }
    const decorrido = g ? g.duracao - this.gestoT : 0;
    const cab = this.ossos?.cabeca;
    if (g && cab && (g.id === 'sim' || g.id === 'nao') && !this.acoes.has(g.id === 'sim' ? 'Sim' : 'Nao')) {
      this.cabecaBase = cab.quaternion.clone();
      const amp = Math.sin(Math.min(1, this.gestoT * 2) * Math.PI / 2);   // termina suave
      const eixo = g.id === 'sim' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      cab.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(eixo, Math.sin(decorrido * 12) * (g.id === 'sim' ? 0.3 : 0.45) * amp));
    }
    if (modelo) {
      if (g?.id === 'girar' && !this.acoes.has('Girar')) this.giroModelo = (decorrido / g.duracao) * Math.PI * 4;
      else this.giroModelo = 0;
      const veic = this.skate ? this.veiculoAtual : null;
      modelo.rotation.order = 'YXZ';
      modelo.rotation.y = this.giroModelo + this.giroManobra + (this.skate && !veic ? Math.PI / 2 : 0);   // de skate: de lado na prancha, pés ao longo dela (veículo: de frente)
      modelo.rotation.x = this.flipManobra;
      // mortal/superman: o corpo gira em torno do próprio centro (não dos pés)
      const cf = Math.cos(this.flipManobra), sf = Math.sin(this.flipManobra);
      modelo.position.z = -CENTRO_CORPO * sf;
      modelo.position.y = this.yModelo + (veic ? Number(veic.userData.altura ?? 0.3) + this.liftManobra : this.skate ? ALTURA_PRANCHA + this.liftManobra : 0) + CENTRO_CORPO * (1 - cf);   // em cima da prancha, não dentro
      if (g?.id === 'girar' && !this.acoes.has('Girar')) this.grupo.position.y += Math.abs(Math.sin(decorrido * Math.PI * 2 / g.duracao * 2)) * 0.25;
    }
  }

  /** true = toca a versão do clipe sem os braços (os braços estão segurando algo) */
  private corpoSo = false;
  private tocar(nomeBase: Animacao | 'Arremessar', fade = 0.25): void {
    if (!this.acoes.has(nomeBase) && !this.acoes.has(`${nomeBase}#corpo`)) nomeBase = 'Parado';   // modelo antigo sem o clipe
    const nome = this.corpoSo && this.acoes.has(`${nomeBase}#corpo`) ? `${nomeBase}#corpo` : nomeBase;
    const a = this.acoes.get(nome);
    if (!a || this.atual === nome) return;
    a.reset().fadeIn(fade).play();
    for (const [n, o] of this.acoes) if (n !== nome && o.isRunning()) o.fadeOut(fade);   // tira todas as outras (não só a "atual")
    this.atual = nome;
  }
}

// ---------------------------------------------------------------- NPCs e páginas
function selo(bg: string, ch: string, fg: string): THREE.CanvasTexture {
  return ctex(128, 128, (x) => {
    x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#13233a'; x.stroke();
    x.fillStyle = fg; x.font = 'bold 76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  });
}
const seloPergunta = selo('#ff6b35', '?', '#fffaf0');
export const seloOk = selo('#1f9d55', '✓', '#fff');

export interface Npc {
  boneco: Boneco; marcador: THREE.Sprite; feito: boolean; i: number; id: string;
  /** ponto do caso: o NPC passeia em volta dele, sem se afastar */
  casa: { x: number; z: number };
  /** para onde está andando agora (null = parado olhando em volta) */
  destino: { x: number; z: number } | null;
  espera: number; fase: number;
}
export interface Pagina { sprite: THREE.Object3D; pega: boolean }

const CORES_NPC = [0x13233a, 0x3a86ff, 0x8338ec, 0xffbe0b, 0x06d6a0, 0xef476f, 0x118ab2, 0x9b5de5, 0x00bbf9];

export function criarNpcs(posicao: (c: Caso) => { x: number; z: number }): Npc[] {
  const npcs = CASOS.map((c, i): Npc => {
    const { x, z } = posicao(c);
    const b = pessoa(CORES_NPC[i % CORES_NPC.length]!, [0x8d5524, 0xf1c27d, 0x5c3a21][i % 3], [0x2b1b10, 0x6b4423, 0x111111][i % 3]);
    b.grupo.position.set(x, 0, z); scene.add(b.grupo);
    const marcador = new THREE.Sprite(new THREE.SpriteMaterial({ map: seloPergunta }));
    marcador.scale.set(0.9, 0.9, 1); marcador.position.set(x, 2.45, z); marcador.renderOrder = 5; scene.add(marcador);
    return { boneco: b, marcador, feito: false, i, id: c.id, casa: { x, z }, destino: null, espera: 1 + Math.random() * 3, fase: Math.random() * 10 };
  });
  // atendente do protocolo (figurante)
  const atendente = pessoa(0xffffff, 0xf1c27d);
  atendente.grupo.position.set(IX - 14, 0, 0); atendente.grupo.rotation.y = Math.PI / 2; scene.add(atendente.grupo);
  return npcs;
}

/** páginas da CF: livrinho aberto (capa verde, folhas com linhas de texto e o §), flutuando com um brilho em volta */
const texFolha = ctex(128, 160, (g, W, H) => {
  g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1f6b3a'; g.font = 'bold 34px serif'; g.textAlign = 'center'; g.fillText('§', W / 2, 40);
  g.fillStyle = 'rgba(40,40,40,.55)';
  for (let y = 58; y < H - 12; y += 11) g.fillRect(14, y, W - 28 - ((y * 7) % 23), 3);
});
const capaM = new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.6 });
const folhaM = new THREE.MeshStandardMaterial({ map: texFolha, roughness: 0.8, side: THREE.DoubleSide });
const brilhoTex = ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,230,140,.9)'); r.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
function livrinho(): THREE.Group {
  const g = new THREE.Group(), livro = new THREE.Group();
  for (const lado of [-1, 1]) {
    const metade = new THREE.Group(); metade.rotation.y = lado * 0.32;   // aberto em V
    const capa = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.025), capaM); capa.position.set(lado * 0.17, 0, -0.015); metade.add(capa);
    const folha = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.42), folhaM); folha.position.set(lado * 0.165, 0, 0.002); metade.add(folha);
    livro.add(metade);
  }
  livro.rotation.x = -0.35; g.add(livro);
  const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, transparent: true, depthWrite: false }));
  brilho.scale.setScalar(1.3); g.add(brilho);
  g.traverse((o) => { o.castShadow = (o as THREE.Mesh).isMesh; });
  return g;
}

export function criarPaginas(posicoes: [number, number][]): Pagina[] {
  return posicoes.map(([x, z]) => {
    const sprite = livrinho(); sprite.position.set(x, 0.9, z); scene.add(sprite);
    return { sprite, pega: false };
  });
}

const RAIO_PASSEIO = 2.2;
/** vira suave para um ângulo (pelo caminho mais curto) */
function virar(g: THREE.Object3D, alvo: number, k: number): void {
  let d = alvo - g.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  g.rotation.y += d * Math.min(1, k);
}

/**
 * NPCs dos casos: passeiam devagar em volta do ponto, param, olham em volta.
 * Quando o Marvin chega perto, param, viram pra ele e acenam (se o caso ainda está aberto).
 */
export function atualizarNpcs(npcs: Npc[], dt: number, t: number, heroi: THREE.Vector3, livre: (x: number, z: number) => boolean, conversando: boolean): void {
  for (const n of npcs) {
    const g = n.boneco.grupo, b = n.boneco;
    const dMarvin = Math.hypot(heroi.x - g.position.x, heroi.z - g.position.z);
    let andando = false;
    if (dMarvin < 6 || conversando) {
      n.destino = null; n.espera = 1.5;
      if (dMarvin < 6) virar(g, Math.atan2(heroi.x - g.position.x, heroi.z - g.position.z), dt * 5);
    } else if (n.destino) {
      const dx = n.destino.x - g.position.x, dz = n.destino.z - g.position.z, d = Math.hypot(dx, dz);
      if (d < 0.1) { n.destino = null; n.espera = 2 + Math.random() * 4; }
      else {
        const passo = Math.min(d, 0.9 * dt), nx = g.position.x + (dx / d) * passo, nz = g.position.z + (dz / d) * passo;
        if (livre(nx, nz)) { g.position.x = nx; g.position.z = nz; andando = true; virar(g, Math.atan2(dx, dz), dt * 6); }
        else { n.destino = null; n.espera = 1; }
      }
    } else {
      n.espera -= dt;
      // parado: olha devagar pros lados
      g.rotation.y += Math.sin((t + n.fase) * 0.6) * dt * 0.35;
      if (n.espera <= 0) {
        const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * RAIO_PASSEIO;
        const x = n.casa.x + Math.cos(a) * r, z = n.casa.z + Math.sin(a) * r;
        if (livre(x, z)) n.destino = { x, z }; else n.espera = 0.5;
      }
    }
    // pernas e braços
    const sw = andando ? Math.sin((t + n.fase) * 7) * 0.5 : 0;
    b.pernas[0]!.rotation.x += (sw - b.pernas[0]!.rotation.x) * Math.min(1, dt * 12);
    b.pernas[1]!.rotation.x += (-sw - b.pernas[1]!.rotation.x) * Math.min(1, dt * 12);
    b.bracos[0]!.rotation.x += (-sw * 0.8 - b.bracos[0]!.rotation.x) * Math.min(1, dt * 12);
    const aceno = !n.feito && dMarvin < 6 && !conversando;
    if (aceno) { b.bracos[1]!.rotation.x = -2.6; b.bracos[1]!.rotation.z = 0.35 + Math.sin(t * 9) * 0.35; }
    else {
      const alvo = andando ? sw * 0.8 : n.feito ? 0 : Math.sin(t * 4 + n.i) * 0.15;
      b.bracos[1]!.rotation.x += (alvo - b.bracos[1]!.rotation.x) * Math.min(1, dt * 10);
      b.bracos[1]!.rotation.z *= 1 - Math.min(1, dt * 10);
    }
    // respiração: sobe e desce de leve; ao andar, balança
    g.position.y = andando ? Math.abs(Math.sin((t + n.fase) * 7)) * 0.04 : Math.sin((t + n.fase) * 1.8) * 0.008;
    n.marcador.position.x = g.position.x; n.marcador.position.z = g.position.z;
  }
}
