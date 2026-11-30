// Missão em dupla (multiplayer, pegada Wobbly Life): com amigo na sala, aparecem dois círculos de luz (🟠 e 🔵)
// em pontos do Centro. Cada um fica num círculo AO MESMO TEMPO por 3 s e os dois ganham. O par de lugares muda
// a cada minuto e sai igual pra todo mundo da sala (sorteado pelo minuto do relógio), sem precisar de servidor.
import * as THREE from 'three';
import { scene } from './motor';
import type { Mapa } from './mapa';

interface Amigo { id: number; nick: string; x: number; z: number }
const RAIO = 2.4, TEMPO = 3, PREMIO = 20;

function circulo(cor: number): THREE.Group {
  const g = new THREE.Group();
  const anel = new THREE.Mesh(new THREE.RingGeometry(RAIO - 0.25, RAIO, 40), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  anel.rotation.x = -Math.PI / 2; anel.position.y = 0.06; g.add(anel);
  const chao = new THREE.Mesh(new THREE.CircleGeometry(RAIO - 0.25, 40), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.18 }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = 0.05; chao.name = 'chao'; g.add(chao);
  const facho = new THREE.Mesh(new THREE.CylinderGeometry(RAIO, RAIO, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  facho.position.y = 20; g.add(facho);
  g.visible = false; scene.add(g);
  return g;
}

export class Dupla {
  private lugares: { x: number; z: number; nome: string }[];
  private a = circulo(0xff7b00);
  private b = circulo(0x3d8bfd);
  private minuto = -1;
  private juntos = 0;
  private feito = false;
  private hud: HTMLDivElement;

  constructor(private mapa: Mapa, private amigos: () => Amigo[], private aoCompletar: (premio: number, parceiro: string) => void) {
    const p = mapa.pontos;
    this.lugares = ([['Chafariz', p.chafariz], ['Paço Imperial', p.paco], ['Arco do Teles', p.arco], ['Igreja do Carmo', p.igreja], ['Convento', p.convento], ['Barcas', p.barcas], ['Palácio Tiradentes', p.tiradentes]] as const)
      .filter(([, q]) => !!q).map(([nome, q]) => ({ ...mapa.livreNaCalcada(q.x, q.z), nome }));
    this.hud = document.createElement('div'); this.hud.hidden = true;
    Object.assign(this.hud.style, { position: 'fixed', right: '12px', top: '120px', zIndex: '15', background: 'rgba(19,35,58,.9)', color: '#fff', padding: '8px 12px', borderRadius: '14px', font: '700 13px Inter, sans-serif', maxWidth: '230px', pointerEvents: 'none' });
    document.body.append(this.hud);
  }

  /** par do minuto: mesmo resultado em todos os navegadores da sala */
  private sortear(min: number): void {
    const n = this.lugares.length; if (n < 2) return;
    const i = (min * 7) % n; let j = (min * 3 + 1) % n; if (j === i) j = (j + 1) % n;
    for (const [g, l] of [[this.a, this.lugares[i]!], [this.b, this.lugares[j]!]] as const) g.position.set(l.x, this.mapa.alturaChao(l.x, l.z), l.z);
    this.juntos = 0; this.feito = false;
  }

  /** pros minimapas/testes: onde estão os círculos agora */
  get circulos(): { x: number; z: number }[] | null { return this.a.visible ? [this.a.position, this.b.position].map((p) => ({ x: p.x, z: p.z })) : null; }

  atualizar(dt: number, t: number, eu: THREE.Vector3, dentro: boolean): void {
    const amigos = this.amigos(), ativo = amigos.length > 0 && !dentro;
    this.a.visible = this.b.visible = ativo; this.hud.hidden = !ativo;
    if (!ativo) return;
    const min = Math.floor(Date.now() / 60000);
    if (min !== this.minuto) { this.minuto = min; this.sortear(min); }
    for (const g of [this.a, this.b]) { const c = g.getObjectByName('chao') as THREE.Mesh; (c.material as THREE.MeshBasicMaterial).opacity = 0.15 + Math.sin(t * 4) * 0.06; }
    const em = (g: THREE.Group, x: number, z: number) => Math.hypot(x - g.position.x, z - g.position.z) < RAIO;
    // eu num círculo e algum amigo no OUTRO
    const meu = em(this.a, eu.x, eu.z) ? this.a : em(this.b, eu.x, eu.z) ? this.b : null;
    const outro = meu === this.a ? this.b : this.a;
    const parceiro = meu ? amigos.find((f) => em(outro, f.x, f.z)) : undefined;
    const resta = 60 - Math.floor((Date.now() / 1000) % 60);
    const nomeA = this.lugares.find((l) => Math.hypot(l.x - this.a.position.x, l.z - this.a.position.z) < 0.1)?.nome ?? '🟠';
    const nomeB = this.lugares.find((l) => Math.hypot(l.x - this.b.position.x, l.z - this.b.position.z) < 0.1)?.nome ?? '🔵';
    if (this.feito) { this.hud.textContent = `👯 Missão em dupla feita! Novo par em ${resta} s`; return; }
    if (parceiro) {
      this.juntos += dt;
      this.hud.textContent = `👯 Segura aí com ${parceiro.nick}… ${Math.max(0, TEMPO - this.juntos).toFixed(1)} s`;
      if (this.juntos >= TEMPO) { this.feito = true; this.aoCompletar(PREMIO, parceiro.nick); }
    } else {
      this.juntos = Math.max(0, this.juntos - dt * 2);
      this.hud.textContent = `👯 Missão em dupla: um no 🟠 ${nomeA}, outro no 🔵 ${nomeB} · ${resta} s`;
    }
  }
}
