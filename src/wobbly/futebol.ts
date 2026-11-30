// Bola solta na Praça XV (sem trave): chuta andando/correndo contra a bola ou agarra e arremessa (F/clique).
// Se a bola vai longe, volta pro meio da parte aberta da praça sozinha.
import type { Ctx } from './ctx';
import type { Objeto, Objetos } from './objetos';

const DIST = 26;   // tamanho da área livre procurada e distância em que a bola "foi longe"

export class Futebol {
  private bola: Objeto;
  readonly centro: { x: number; z: number };
  private espera = 0;

  constructor(private c: Ctx, private objetos: Objetos) {
    const p = c.mapa.pontos.chafariz, m = c.mapa;
    // lugar na parte livre da praça, perto do chafariz: procura um retângulo sem prédio nem pista
    this.centro = { x: p.x, z: p.z };
    let achou = false;
    for (let r = 20; r < 90 && !achou; r += 6) for (let a = 0; a < Math.PI * 2 && !achou; a += Math.PI / 8) for (const ang of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const cx = p.x + Math.cos(a) * r, cz = p.z + Math.sin(a) * r, ex = Math.cos(ang), ez = Math.sin(ang);
      const livre = (dx: number, dz: number) => !m.bloqueado(cx + dx, cz + dz, 0.6) && !m.naPista(cx + dx, cz + dz);
      let ok = true;
      for (let s = -DIST / 2 - 2; s <= DIST / 2 + 2 && ok; s += 2) for (const lado of [-6, 0, 6]) if (!livre(ex * s - ez * lado, ez * s + ex * lado)) { ok = false; break; }
      if (ok) { this.centro = { x: cx, z: cz }; achou = true; break; }
    }
    this.bola = objetos.criar('bola', this.centro.x, this.centro.z);
  }

  atualizar(dt: number): void {
    if (this.espera > 0) { this.espera -= dt; if (this.espera <= 0) this.recolocar(); return; }
    if (this.objetos.segurado === this.bola) return;
    const b = this.bola.g.position;
    if (Math.hypot(b.x - this.centro.x, b.z - this.centro.z) > DIST) this.espera = 3;   // foi pra longe: volta pro meio daqui a pouco
  }

  private recolocar(): void {
    this.bola.vel.set(0, 0, 0); this.bola.giro.set(0, 0, 0);
    this.bola.g.position.set(this.centro.x, this.c.mapa.alturaChao(this.centro.x, this.centro.z) + 1.5, this.centro.z);
  }
}
