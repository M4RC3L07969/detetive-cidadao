// Provador do celular: Marvin em 3D girando, vestindo o que está equipado + o item que você está olhando na loja.
// Um renderizador só (o canvas muda de lugar na tela do celular), desenha apenas quando está visível.
import * as THREE from 'three';
import { despir, ehRoupaDePele, vestirPele } from './roupaPele';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { montarAcessorios, prenderNaCabeca, vestirRoupa } from './acessorios';
import { modelo } from './motor';
import { criarPrancha, pintarPrancha } from './personagens';
import { pintarParticula, type TipoRastro } from './rastro';
import { aplicarSkin } from './skins';
import { Rosto, humorDaReacao } from './rosto';

/** que parte do corpo a miniatura mostra */
export type Foco = 'cabeca' | 'corpo' | 'costas' | 'peito' | 'pes';
/** câmera (posição, alvo) e giro do Marvin pra cada foco */
const ENQUADRAMENTO: Record<Foco, [[number, number, number], [number, number, number], number]> = {
  cabeca: [[0, 1.82, 2.3], [0, 1.6, 0], 0.35],
  corpo: [[0, 1.0, 4.2], [0, 0.9, 0], 0.35],
  peito: [[0, 1.2, 2.3], [0, 1.05, 0], 0.3],
  costas: [[0, 1.2, 2.6], [0, 1.0, 0], Math.PI - 0.5],
  pes: [[0, 0.75, 2.8], [0, 0.3, 0], 0.9],
};

export interface Look { skin: string; chapeu?: string; rosto?: string; roupa?: string; calca?: string; calcado?: string; skate?: number; rastro?: TipoRastro; gesto?: string }

const CLIPES: Record<string, string> = { acenar: 'Acenar', dancar: 'Dancar', festa: 'Comemorar' };

export class Provador {
  readonly canvas = document.createElement('canvas');
  private renderer: THREE.WebGLRenderer | null = null;
  private cena = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private pivo = new THREE.Group();
  private raiz: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private clipes: THREE.AnimationClip[] = [];
  private acao: THREE.AnimationAction | null = null;
  private acc: THREE.Group | null = null;
  private roupa: THREE.Object3D | null = null;
  private pecas: THREE.Object3D[] = [];
  private prancha: THREE.Group;
  private particulas: THREE.Sprite[] = [];
  private look: Look = { skin: 'classico' };
  private relogio = new THREE.Clock();
  /** no menu inicial: parado de frente, alternando descanso e tchauzinho */
  modoMenu = false;

  constructor(loader: GLTFLoader) {
    this.canvas.className = 'block w-full h-full';
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x8a7f6a, 2.4));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(2, 4, 3); this.cena.add(sol);
    this.cam.position.set(0, 1.15, 4.4); this.cam.lookAt(0, 0.9, 0);
    this.cena.add(this.pivo);
    // chão: um disco suave
    const chao = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 }));
    chao.rotation.x = -Math.PI / 2; chao.position.y = 0.005; this.pivo.add(chao);
    this.prancha = criarPrancha(this.pivo); this.prancha.visible = false;
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.scale.setScalar(0.16); s.visible = false;
      s.userData.fase = i / 26; this.cena.add(s); this.particulas.push(s);
    }
    loader.load(modelo('marvin.glb'), (g) => {
      const r = g.scene; this.raiz = r;
      this.rosto = new Rosto(r);   // reações da loja = expressões do rosto vivo (igual ao jogo)
      const caixa = new THREE.Box3().setFromObject(r), k = 1.75 / (caixa.max.y - caixa.min.y);
      r.scale.setScalar(k); r.position.y = -caixa.min.y * k;
      this.pivo.add(r);
      this.mixer = new THREE.AnimationMixer(r); this.clipes = g.animations;
      this.mostrar(this.look, true);
    });
    const quadro = () => {
      requestAnimationFrame(quadro);
      const dt = Math.min(0.05, this.relogio.getDelta());
      if (!this.canvas.isConnected || !this.canvas.offsetParent) return;
      this.desenhar(dt);
    };
    quadro();
  }

  // ---------------------------------------------------------------- miniaturas dos itens (loja e inventário)
  private mini: THREE.WebGLRenderer | null = null;
  private miniCam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private fotos = new Map<string, string>();
  private fila: { id: string; look: Look; foco: Foco; ok: (url: string) => void }[] = [];
  private fotografando = false;
  /** foto já tirada (ou undefined) */
  foto(id: string): string | undefined { return this.fotos.get(id); }
  /** pede a foto de um item: o Marvin vestido com ele, enquadrado na parte do corpo certa */
  miniatura(id: string, look: Look, foco: Foco): Promise<string> {
    const pronta = this.fotos.get(id); if (pronta) return Promise.resolve(pronta);
    return new Promise((ok) => { this.fila.push({ id, look, foco, ok }); if (!this.fotografando) this.proximaFoto(); });
  }
  /** tira as fotos em lotes, no mesmo quadro, e devolve o visual de antes (a prévia grande não pisca) */
  private proximaFoto(): void {
    if (!this.fila.length) { this.fotografando = false; return; }
    this.fotografando = true;
    if (!this.raiz) { setTimeout(() => this.proximaFoto(), 300); return; }
    requestAnimationFrame(() => {
      this.mini ??= new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.mini.setSize(160, 160); this.mini.setPixelRatio(1); this.mini.outputColorSpace = THREE.SRGBColorSpace;
      const salvo = this.look, giro = this.pivo.rotation.y, part = this.particulas.map((p) => p.visible);
      for (const p of this.particulas) p.visible = false;
      for (const job of this.fila.splice(0, 6)) {
        this.mostrar({ ...job.look, gesto: undefined }, true);
        this.mixer?.stopAllAction(); this.mixer?.update(0); this.acao = null;
        const [pos, alvo, rot] = ENQUADRAMENTO[job.foco];
        this.pivo.rotation.y = rot; this.miniCam.position.set(...pos); this.miniCam.lookAt(...alvo);
        this.mini.render(this.cena, this.miniCam);
        const url = this.mini.domElement.toDataURL('image/png');
        this.fotos.set(job.id, url); job.ok(url);
      }
      this.pivo.rotation.y = giro; this.particulas.forEach((p, i) => { p.visible = part[i]!; });
      this.mostrar(salvo, true);
      this.proximaFoto();
    });
  }

  /** veste o Marvin da prévia com esse visual */
  mostrar(look: Look, forcar = false): void {
    const antes = this.look; this.look = look;
    const r = this.raiz; if (!r) return;
    if (forcar || antes.skin !== look.skin) { aplicarSkin(r, look.skin); const ro = this.rosto; if (ro?.ok) r.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const mat of [m.material].flat()) ro.instalar(mat); }); }
    if (this.rosto) this.rosto.base = humorDaReacao(look.rosto);
    if (forcar || antes.chapeu !== look.chapeu || antes.rosto !== look.rosto || antes.roupa !== look.roupa || antes.calca !== look.calca || antes.calcado !== look.calcado) {
      this.acc?.removeFromParent();
      // acessório preso em pose parada (a animação mexe a cabeça depois)
      this.acao?.stop(); this.mixer?.stopAllAction(); this.mixer?.update(0);
      this.pivo.rotation.y = 0; r.updateMatrixWorld(true);
      despir(this.roupa); for (const p of this.pecas) despir(p);
      this.roupa = ehRoupaDePele(look.roupa) ? vestirPele(look.roupa!, r) : vestirRoupa(look.roupa, r, this.pivo);
      this.pecas = [look.calca, look.calcado, look.chapeu].filter(ehRoupaDePele).map((x) => vestirPele(x!, r)).filter((x): x is THREE.Object3D => !!x);
      const semPele = ehRoupaDePele(look.chapeu) ? { ...look, chapeu: undefined } : look;
      this.acc = montarAcessorios(this.rosto?.ok ? { ...semPele, rosto: undefined } : semPele);
      if (this.acc) prenderNaCabeca(this.acc, r, this.pivo, 1.75);
      this.acao = null;
    }
    // skate: o Marvin sobe na prancha
    this.prancha.visible = look.skate !== undefined;
    if (look.skate !== undefined) pintarPrancha(this.prancha, look.skate);
    r.position.y = (r.userData.y0 ??= r.position.y) + (this.prancha.visible ? 0.16 : 0);
    // gesto ou aceno
    const nome = CLIPES[look.gesto ?? ''] ?? (look.gesto === undefined ? 'Parado' : 'Acenar');
    const clip = this.clipes.find((c) => c.name === nome) ?? this.clipes.find((c) => c.name === 'Parado') ?? this.clipes[0];
    if (clip && this.mixer && this.acao?.getClip() !== clip) { this.acao?.fadeOut(0.2); this.acao = this.mixer.clipAction(clip).reset().fadeIn(0.2).play(); }
    for (const p of this.particulas) { p.visible = !!look.rastro; if (look.rastro) pintarParticula(p.material, look.rastro, p.userData.fase as number); }
  }

  /** ciclo do menu (só animações que já vêm no marvin.glb): 0–4 s descansa, 4–7 s dá tchauzinho */
  private cicloMenu(t: number): string { return t % 7 < 4 ? 'Parado' : 'Acenar'; }

  private rosto: Rosto | null = null;
  private desenhar(dt: number): void {
    this.rosto?.atualizar(dt, { x: 0, y: 0 });
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.renderer ??= new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
    const rr = this.renderer;
    rr.setPixelRatio(Math.min(2, devicePixelRatio)); rr.outputColorSpace = THREE.SRGBColorSpace;
    if (c.width !== Math.round(w * rr.getPixelRatio()) || c.height !== Math.round(h * rr.getPixelRatio())) { rr.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    const agora = performance.now() / 1000;
    let fase = '';
    if (this.modoMenu) {
      // de frente, levemente virado; sem girar
      this.pivo.rotation.y += (0.25 - this.pivo.rotation.y) * Math.min(1, dt * 4);
      fase = this.cicloMenu(agora);
      const nome = fase === 'Acenar' ? 'Acenar' : 'Parado';
      const clip = this.clipes.find((c) => c.name === nome);
      if (clip && this.mixer && this.acao?.getClip() !== clip) { this.acao?.fadeOut(0.3); this.acao = this.mixer.clipAction(clip).reset().fadeIn(0.3).play(); }
    } else {
      this.pivo.rotation.y += dt * 0.7;
      if (this.look.gesto === 'girar') this.pivo.rotation.y += dt * 5;
    }
    this.mixer?.update(dt);
    // rastro: espiral subindo em volta dos pés
    const t = performance.now() / 1000;
    for (const p of this.particulas) {
      if (!p.visible) continue;
      const f = ((p.userData.fase as number) + t * 0.35) % 1, a = f * Math.PI * 6;
      p.position.set(Math.cos(a) * 0.75, f * 1.6, Math.sin(a) * 0.75);
      p.material.opacity = Math.sin(f * Math.PI);
      p.material.rotation = a;
    }
    rr.render(this.cena, this.cam);
  }
}
