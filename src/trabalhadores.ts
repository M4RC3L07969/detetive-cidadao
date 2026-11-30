// Gente trabalhando no Centro e em Niterói: camelô, vendedor de mate, guarda municipal, turistas,
// a fila das Barcas e, do outro lado da baía, pescador e vendedor de coco. Dá pra conversar com todos (E).
import * as THREE from 'three';

/** malha já posicionada */
const em3 = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
import { mat, mesh, scene } from './motor';
import { pessoa, type Boneco, type Roupa } from './personagens';
import type { Mapa } from './mapa';
import { NX, PONTOS_NITEROI } from './niteroi';

type Tipo = 'camelo' | 'mate' | 'guarda' | 'turista' | 'fila' | 'pescador' | 'coco';
export interface Trabalhador {
  b: Boneco; tipo: Tipo; nome: string; emoji: string; falas: string[]; fala: number; fase: number;
  /** guarda: pontos da ronda; fila: lugar na fila */
  rota?: THREE.Vector3[]; alvo?: number; andando?: boolean;
}

const pele = [0x8d5524, 0xf1c27d, 0x5c3a21, 0xc68642];
function gente(camisa: number, calca: number, roupa: Roupa = {}): Boneco {
  const b = pessoa(camisa, pele[Math.floor(Math.random() * pele.length)], [0x2b1b10, 0x111111, 0x6b4423][Math.floor(Math.random() * 3)], calca, roupa);
  scene.add(b.grupo); return b;
}
const em = (b: Boneco, p: { x: number; z: number }, ry = 0) => { b.grupo.position.set(p.x, 0, p.z); b.grupo.rotation.y = ry; };

export class Trabalhadores {
  readonly lista: Trabalhador[] = [];
  private fila: Trabalhador[] = [];
  private filaInicio = new THREE.Vector3();
  private filaDir = new THREE.Vector3();
  private filaTempo = 5;

  constructor(mapa: Mapa) {
    const p = mapa.pontos, praca = (dx: number, dz: number) => mapa.livreNaCalcada(p.chafariz.x + dx, p.chafariz.z + dz);
    const add = (t: Omit<Trabalhador, 'fala' | 'fase'>) => { const x = { ...t, fala: 0, fase: Math.random() * 10 }; this.lista.push(x); return x; };

    // camelô com barraca e guarda-sol na Praça XV
    const c = praca(-14, 10);
    const barraca = new THREE.Group();
    barraca.add(em3(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.9), mat(0x6b4423)), 0, 0.45, 0));
    for (let i = 0; i < 6; i++) barraca.add(em3(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), mat([0xe63946, 0x48cae4, 0xffd166, 0x06d6a0, 0xffffff, 0xf78c6b][i]!)), -0.6 + i * 0.24, 1.05, 0));
    barraca.add(em3(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), mat(0xdddddd)), 0.9, 1.2, 0));
    barraca.add(em3(new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.5, 8), mat(0xff6b35)), 0.9, 2.5, 0));
    barraca.position.set(c.x, 0, c.z); barraca.traverse((o) => { o.castShadow = true; }); scene.add(barraca);
    mapa.obstaculos.push({ x: c.x, z: c.z, r: 0.9 });
    const camelo = gente(0xffd166, 0x2b3a55, { bone: 0xe63946 }); em(camelo, { x: c.x, z: c.z + 1.1 }, 0);
    add({ b: camelo, tipo: 'camelo', nome: 'Seu Zé, camelô', emoji: '🧺', falas: [
      'Olha a água, olha o biscoito Globo! Pra você, detetive, é de graça.',
      'Trabalho aqui há 20 anos. Ouvi dizer que tem confusão na roleta das Barcas...',
      'Trabalho de rua também é trabalho! Todo trabalhador tem direitos, viu?',
    ] });

    // vendedor de mate com os galões nas costas
    const m = praca(12, -8);
    const mate = gente(0xff6b35, 0xd4b483, { bermuda: true, chapeu: 0xf1faee });
    for (const s of [-1, 1]) { const g = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 12), s > 0 ? 0xf2c200 : 0xc0c6cc, 0, 0, 0); g.removeFromParent(); g.position.set(s * 0.35, 1.25, -0.3); mate.grupo.add(g); }
    em(mate, m, 2);
    add({ b: mate, tipo: 'mate', nome: 'Rafa do mate', emoji: '🧃', falas: [
      'Ó o mate! Limão ou natural? Mate gelado pra refrescar a investigação!',
      'Lá no Arco do Teles tem uma obra esquisita... tem criança trabalhando de noite.',
      'Já pegou a barca pra Niterói? A vista da baía é a mais bonita do Rio!',
    ] });

    // guarda municipal fazendo a ronda pela praça
    const guarda = gente(0x1d3557, 0x1d3557, { bone: 0x1d3557, sapato: 0x111111 });
    const ronda = [praca(-6, -14), praca(16, 4), praca(4, 18), praca(-18, 2)].map((q) => new THREE.Vector3(q.x, 0, q.z));
    em(guarda, ronda[0]!);
    add({ b: guarda, tipo: 'guarda', nome: 'Guarda Municipal', emoji: '👮', rota: ronda, alvo: 1, falas: [
      'Bom dia, cidadão! Atravesse sempre na faixa, o VLT não brinca.',
      'A praça é de todo mundo: pode passear, se reunir em paz, andar de skate com cuidado.',
      'Se vir alguém tendo um direito desrespeitado, procure a Defensoria ou disque 100.',
    ] });

    // turistas tirando foto do Paço e do chafariz
    for (const [dx, dz, ry, cor] of [[8, 14, 3.4, 0xff6b6b], [-10, -12, 0.6, 0x48cae4]] as const) {
      const q = praca(dx, dz), t = gente(cor, 0xd4b483, { bermuda: true, camera: true, mochila: 0x264653, chapeu: 0xe9d8a6 }); em(t, q, ry);
      add({ b: t, tipo: 'turista', nome: 'Turista', emoji: '📸', falas: [
        'Hello! Que lugar lindo! O Paço Imperial já foi casa de reis, sabia?',
        'Vim de longe só pra ver o Centro do Rio. Tem tanta história aqui!',
        'Me disseram que no Paço tem uma exposição... e que querem censurar um quadro!',
      ] });
    }

    // fila das Barcas: gente em fila na porta da estação, andando pra frente de tempos em tempos
    const b = p.barcas, fr = b.ry ?? 0;
    this.filaDir.set(Math.sin(fr), 0, Math.cos(fr));
    let porta = mapa.livreNaCalcada(b.x + this.filaDir.x * 3, b.z + this.filaDir.z * 3);
    // a fila nunca entra na baía nem em prédio: se a direção da estação joga o fim da fila na água, gira até achar uma em que todo mundo fica em terra firme
    const TAM = 7, firme = (px: number, pz: number, dx: number, dz: number) => { for (let i = 0; i < TAM; i++) { const x = px + dx * i * 0.95, z = pz + dz * i * 0.95; if (mapa.naAgua(x, z) || mapa.bloqueado(x, z, 0.2)) return false; } return true; };
    for (const giro of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
      const dx = Math.sin(fr + giro), dz = Math.cos(fr + giro), l = mapa.livreNaCalcada(b.x + dx * 3, b.z + dz * 3);
      if (firme(l.x, l.z, dx, dz)) { this.filaDir.set(dx, 0, dz); porta = l; break; }
    }
    this.filaInicio.set(porta.x, 0, porta.z);
    const roupas: Roupa[] = [{ gravata: 0x8b1e2d, pasta: 0x3b2414 }, { mochila: 0xe76f51 }, {}, { bermuda: true, bone: 0x2a9d8f }, { oculos: true }, { chapeu: 0xe9d8a6 }, { mochila: 0x333333 }];
    roupas.forEach((r, i) => {
      const f = gente([0x1f2430, 0xcfe3f5, 0xf4d6dc, 0xffd166, 0x06d6a0, 0xffffff, 0xa0c4ff][i]!, [0x1f2430, 0x4a4f57, 0x6e6658, 0xd4b483, 0x23272e, 0x8a7f6a, 0x3d5a80][i]!, r);
      const t = add({ b: f, tipo: 'fila', nome: 'Na fila das Barcas', emoji: '⛴️', alvo: i, falas: [
        'Essa fila não anda! Todo dia é assim pra ir trabalhar em Niterói.',
        'Pago passagem todo dia. Transporte público bom é direito, né?',
        'Ouvi que barraram um rapaz na roleta só pela cor da pele. Que absurdo!',
      ] });
      this.fila.push(t); this.posFila(t, i);
    });

    // Niterói: pescador na areia e vendedor de coco no quiosque
    const pesc = gente(0xf1faee, 0x5c7a99, { bermuda: true, chapeu: 0xe9d8a6 });
    em(pesc, { x: PONTOS_NITEROI.praia.x + 18, z: -27 }, Math.PI);
    const vara = mesh(new THREE.CylinderGeometry(0.02, 0.03, 3, 6), 0x5a3418, 0, 0, 0); vara.removeFromParent(); vara.position.set(0.45, 1.6, 0.9); vara.rotation.x = 0.9; pesc.grupo.add(vara);
    add({ b: pesc, tipo: 'pescador', nome: 'Seu Antônio, pescador', emoji: '🎣', falas: [
      'Pesco aqui desde menino. A praia é de todo mundo, ninguém pode fechar.',
      'Tem fábrica jogando sujeira na baía... os peixes estão sumindo.',
      'Do outro lado é o Rio! Olha o Pão de Açúcar lá longe.',
    ] });
    const coco = gente(0x2f8f3a, 0xd4b483, { bermuda: true, bone: 0xffd23f });
    em(coco, { x: NX + 5, z: -15.2 }, 0);
    add({ b: coco, tipo: 'coco', nome: 'Dona Cida do coco', emoji: '🥥', falas: [
      'Água de coco geladinha! Bem-vindo a Niterói, detetive.',
      'O MAC parece um disco voador, né? Foi o Niemeyer que desenhou.',
      'No ponto de ônibus tem estudante que não consegue chegar na escola...',
    ] });
  }

  private posFila(t: Trabalhador, i: number): void {
    const x = this.filaInicio.x + this.filaDir.x * i * 0.95, z = this.filaInicio.z + this.filaDir.z * i * 0.95;
    t.rota = [new THREE.Vector3(x, 0, z)]; t.andando = true;
    if (!t.b.grupo.position.lengthSq()) t.b.grupo.position.set(x, 0, z);
    t.b.grupo.rotation.y = Math.atan2(-this.filaDir.x, -this.filaDir.z);
  }

  /** o mais perto (pra conversar) */
  maisPerto(p: THREE.Vector3, raio = 2.6): Trabalhador | null {
    let melhor: Trabalhador | null = null, dm = raio;
    for (const t of this.lista) { const d = Math.hypot(t.b.grupo.position.x - p.x, t.b.grupo.position.z - p.z); if (d < dm) { dm = d; melhor = t; } }
    return melhor;
  }
  /** próxima fala dessa pessoa (vira pro Marvin) */
  conversar(t: Trabalhador, p: THREE.Vector3): string {
    t.b.grupo.rotation.y = Math.atan2(p.x - t.b.grupo.position.x, p.z - t.b.grupo.position.z);
    const f = t.falas[t.fala % t.falas.length]!; t.fala++; return f;
  }

  atualizar(dt: number, t: number, jogador: THREE.Vector3): void {
    // fila: de tempos em tempos o primeiro entra e vai pro fim; todo mundo anda um lugar
    this.filaTempo -= dt;
    if (this.filaTempo <= 0) {
      this.filaTempo = 6 + Math.random() * 4;
      const primeiro = this.fila.shift()!; this.fila.push(primeiro);
      const fim = this.fila.length - 1;
      primeiro.b.grupo.position.set(this.filaInicio.x + this.filaDir.x * fim * 0.95, 0, this.filaInicio.z + this.filaDir.z * fim * 0.95);
      this.fila.forEach((f, i) => this.posFila(f, i));
    }
    for (const w of this.lista) {
      const g = w.b.grupo;
      if (Math.abs(g.position.x - jogador.x) > 90 || Math.abs(g.position.z - jogador.z) > 90) continue;   // longe: não anima
      let anda = false;
      if ((w.tipo === 'guarda' || w.tipo === 'fila') && w.rota) {
        const alvo = w.rota[w.tipo === 'guarda' ? w.alvo! : 0]!, dx = alvo.x - g.position.x, dz = alvo.z - g.position.z, d = Math.hypot(dx, dz);
        const perto = Math.hypot(jogador.x - g.position.x, jogador.z - g.position.z) < 2.2;
        if (d > 0.08 && !perto) {
          const passo = Math.min(d, (w.tipo === 'guarda' ? 1.2 : 0.9) * dt);
          g.position.x += (dx / d) * passo; g.position.z += (dz / d) * passo; anda = true;
          if (w.tipo === 'guarda') g.rotation.y = Math.atan2(dx, dz);
        } else if (w.tipo === 'guarda' && !perto) w.alvo = (w.alvo! + 1) % w.rota.length;
      }
      const sw = anda ? Math.sin((t + w.fase) * 7) * 0.5 : 0;
      w.b.pernas[0]!.rotation.x = sw; w.b.pernas[1]!.rotation.x = -sw;
      // gestos de trabalho
      const [be, bd] = w.b.bracos as [THREE.Object3D, THREE.Object3D];
      if (w.tipo === 'camelo' || w.tipo === 'mate' || w.tipo === 'coco') { bd.rotation.x = -2.4; bd.rotation.z = 0.3 + Math.sin(t * 4 + w.fase) * 0.4; be.rotation.x = 0; }
      else if (w.tipo === 'turista') { const foto = Math.sin(t * 0.7 + w.fase) > 0; be.rotation.x = bd.rotation.x = foto ? -1.5 : 0; }
      else if (w.tipo === 'pescador') { be.rotation.x = bd.rotation.x = -0.9 + Math.sin(t * 1.5) * 0.05; }
      else { be.rotation.x = -sw * 0.8; bd.rotation.x = sw * 0.8; }
      g.position.y = anda ? Math.abs(Math.sin((t + w.fase) * 7)) * 0.04 : 0;
    }
  }
}
