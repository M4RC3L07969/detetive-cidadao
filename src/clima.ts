// Mundo vivo: ciclo de dia e noite (céu, sol, lua, estrelas, postes que acendem) e chuva de vez em quando,
// com chão molhado e poças que refletem o céu e as luzes.
import * as THREE from 'three';
import { hemi, scene, sun } from './motor';
import { VIAS_DE_CARRO, type Mapa } from './mapa';

/** segundos de jogo por hora do relógio: 1 dia inteiro = 24 × 20 s = 8 min */
const SEG_POR_HORA = 20;

type Rgb = [number, number, number];
const CEU: Record<'dia' | 'tarde' | 'noite' | 'chuva', [Rgb, Rgb, Rgb]> = {
  dia: [[0x4a, 0xa8, 0xe0], [0xa8, 0xdc, 0xf5], [0xe8, 0xf6, 0xfb]],
  tarde: [[0x2b, 0x3d, 0x6b], [0xe8, 0x8a, 0x5a], [0xf6, 0xc0, 0x8a]],
  noite: [[0x04, 0x08, 0x18], [0x0b, 0x17, 0x33], [0x1a, 0x27, 0x45]],
  chuva: [[0x5d, 0x68, 0x73], [0x8f, 0x99, 0xa3], [0xb4, 0xbc, 0xc3]],
};
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * k) as Rgb;
const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Clima {
  /** hora do relógio do jogo (0–24); começa de manhã */
  hora = 9;
  /** 0 = seco, 1 = chuva forte */
  chuva = 0;
  private chuvaAlvo = 0;
  private proximaMudanca = 70 + Math.random() * 60;
  /** quanto o chão está molhado (seca devagar depois da chuva) */
  private molhado = 0;
  /** de onde vem a luz principal (sol ou lua), relativo ao jogador */
  readonly dirLuz = new THREE.Vector3(20, 40, 15);

  private ceuCanvas = document.createElement('canvas');
  private ceuTex: THREE.CanvasTexture;
  private reflexoTex: THREE.CanvasTexture;
  private ultimoCeu = '';
  private estrelas: THREE.Points;
  private postes: THREE.Vector3[] = [];
  private lampadaM = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffc970, emissiveIntensity: 0 });
  private halos: THREE.Points;
  private manchas!: THREE.InstancedMesh;
  private manchaM!: THREE.MeshBasicMaterial;
  private pingos: THREE.LineSegments;
  private pocas: THREE.InstancedMesh;
  private pocaM: THREE.MeshBasicMaterial;
  private chaoMolhavel: { m: THREE.MeshStandardMaterial; rough: number; cor: THREE.Color }[] = [];

  constructor(mapa: Mapa) {
    this.ceuCanvas.width = 2; this.ceuCanvas.height = 256;
    this.ceuTex = new THREE.CanvasTexture(this.ceuCanvas); this.ceuTex.colorSpace = THREE.SRGBColorSpace;
    this.reflexoTex = new THREE.CanvasTexture(this.ceuCanvas); this.reflexoTex.colorSpace = THREE.SRGBColorSpace;
    this.reflexoTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = this.ceuTex;

    // estrelas: pontinhos longe, sem neblina, só aparecem de noite
    const pos: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3, r = 780;
      pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    const geoE = new THREE.BufferGeometry(); geoE.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.estrelas = new THREE.Points(geoE, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false }));
    this.estrelas.frustumCulled = false; this.estrelas.renderOrder = -1; scene.add(this.estrelas);

    // postes de luz na calçada das ruas, a cada ~30 m, alternando os lados
    for (const r of mapa.dados.ruas) {
      if (!VIAS_DE_CARRO.has(r.tipo) && r.tipo !== 'pedestrian') continue;
      let resto = 12, lado = 1;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!, L = Math.hypot(bx - ax, bz - az);
        if (!L) continue;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let s = resto; s < L; s += 30) {
          const off = (r.larg / 2 + 0.9) * lado, x = ax + (bx - ax) * (s / L) + nx * off, z = az + (bz - az) * (s / L) + nz * off;
          lado = -lado;
          if (mapa.bloqueado(x, z, 0.4) || mapa.naPista(x, z)) continue;
          if (this.postes.some((p) => Math.abs(p.x - x) < 12 && Math.abs(p.z - z) < 12)) continue;
          this.postes.push(new THREE.Vector3(x, mapa.alturaChao(x, z), z));
        }
        resto = (resto - L) % 30; if (resto < 0) resto += 30;
      }
    }
    const n = this.postes.length;
    const hasteG = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8); hasteG.translate(0, 2.6, 0);
    const bracoG = new THREE.BoxGeometry(0.08, 0.08, 1.1); bracoG.translate(0, 5.15, 0.5);
    const cupulaG = new THREE.CylinderGeometry(0.12, 0.32, 0.22, 12); cupulaG.translate(0, 5.12, 1.0);
    const lampG = new THREE.SphereGeometry(0.17, 12, 8); lampG.translate(0, 4.98, 1.0);
    const ferro = new THREE.MeshStandardMaterial({ color: 0x24303b, roughness: 0.6, metalness: 0.3 });
    const partes = [new THREE.InstancedMesh(hasteG, ferro, n), new THREE.InstancedMesh(bracoG, ferro, n), new THREE.InstancedMesh(cupulaG, ferro, n), new THREE.InstancedMesh(lampG, this.lampadaM, n)];
    const halo: number[] = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    this.postes.forEach((p, i) => {
      // braço virado pro meio da rua
      const ry = Math.atan2(...((): [number, number] => { const q2 = mapa.livreNaCalcada(p.x, p.z); return [p.x - q2.x || 0.001, p.z - q2.z || 0.001]; })());
      q.setFromAxisAngle(new THREE.Object3D().up, ry + Math.PI);
      m4.compose(p, q, new THREE.Vector3(1, 1, 1));
      for (const pt of partes) pt.setMatrixAt(i, m4);
      const l = new THREE.Vector3(0, 4.95, 1.0).applyQuaternion(q).add(p);
      halo.push(l.x, l.y, l.z);
      p.copy(l);   // daqui em diante o poste é lembrado pela posição da lâmpada
    });
    for (const pt of partes) { pt.castShadow = pt.material === ferro; pt.receiveShadow = false; scene.add(pt); }
    const glow = document.createElement('canvas'); glow.width = glow.height = 64;
    const gg = glow.getContext('2d')!, rad = gg.createRadialGradient(32, 32, 1, 32, 32, 32);
    rad.addColorStop(0, 'rgba(255,225,150,1)'); rad.addColorStop(0.25, 'rgba(255,200,110,.45)'); rad.addColorStop(1, 'rgba(255,190,90,0)');
    gg.fillStyle = rad; gg.fillRect(0, 0, 64, 64);
    const geoH = new THREE.BufferGeometry(); geoH.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3));
    this.halos = new THREE.Points(geoH, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(glow), size: 3.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(this.halos);
    // poças de luz no chão embaixo de cada poste (luz "pintada": luz de verdade deixava o chão preto em alguns celulares)
    const luzChao = document.createElement('canvas'); luzChao.width = luzChao.height = 128;
    const lc = luzChao.getContext('2d')!, gr = lc.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,140,.85)'); gr.addColorStop(0.45, 'rgba(255,190,100,.35)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
    lc.fillStyle = gr; lc.fillRect(0, 0, 128, 128);
    this.manchaM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(luzChao), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40 });
    const disco = new THREE.PlaneGeometry(13, 13); disco.rotateX(-Math.PI / 2);
    this.manchas = new THREE.InstancedMesh(disco, this.manchaM, this.postes.length);
    const mm = new THREE.Matrix4();
    this.postes.forEach((p, i) => { mm.makeTranslation(p.x, mapa.alturaChao(p.x, p.z) + 0.05, p.z); this.manchas.setMatrixAt(i, mm); });
    this.manchas.visible = false; this.manchas.renderOrder = 3; scene.add(this.manchas);

    // chuva: risquinhos numa caixa em volta da câmera
    const N = 1800, seg = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 70, y = Math.random() * 34, z = (Math.random() - 0.5) * 70;
      seg.set([x, y, z, x - 0.05, y - 0.7, z - 0.03], i * 6);
    }
    const geoC = new THREE.BufferGeometry(); geoC.setAttribute('position', new THREE.BufferAttribute(seg, 3));
    this.pingos = new THREE.LineSegments(geoC, new THREE.LineBasicMaterial({ color: 0xc8d8e8, transparent: true, opacity: 0, depthWrite: false }));
    this.pingos.frustumCulled = false; this.pingos.visible = false; scene.add(this.pingos);

    // poças: espelhinhos escuros nas praças e calçadas, que refletem o céu (aparecem quando o chão molha)
    this.pocaM = new THREE.MeshBasicMaterial({ color: 0x9fb4c8, envMap: this.reflexoTex, reflectivity: 0.95, transparent: true, opacity: 0, depthWrite: false });
    this.pocaM.polygonOffset = true; this.pocaM.polygonOffsetFactor = -8; this.pocaM.polygonOffsetUnits = -32;
    const geoP = new THREE.CircleGeometry(1, 20); geoP.rotateX(-Math.PI / 2);
    const lugares = Object.values(mapa.pontos).filter(Boolean) as { x: number; z: number }[];
    const pocas: THREE.Matrix4[] = [];
    for (const c of lugares) for (let k = 0; k < 9; k++) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 30;
      const p = mapa.livreNaCalcada(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
      const s = 0.8 + Math.random() * 1.6;
      pocas.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, mapa.alturaChao(p.x, p.z) + 0.03, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 3), new THREE.Vector3(s * 1.5, 1, s)));
    }
    this.pocas = new THREE.InstancedMesh(geoP, this.pocaM, pocas.length);
    pocas.forEach((m, i) => this.pocas.setMatrixAt(i, m));
    this.pocas.visible = false; this.pocas.renderOrder = 2; scene.add(this.pocas);
  }

  get noite(): boolean { return this.hora >= 18.5 || this.hora < 5.5; }
  get chovendo(): boolean { return this.chuva > 0.25; }
  /** "14:30" */
  get relogio(): string { const h = Math.floor(this.hora), m = Math.floor((this.hora - h) * 6) * 10; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }

  /** materiais do chão do cenário (carregado depois): ficam escuros e lisos quando molham */
  registrarChao(raiz: THREE.Object3D): void {
    raiz.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!/^(asfalto|bloquete|calcada|granito|paralelepipedo|chao)/.test(o.name) || !(m instanceof THREE.MeshStandardMaterial)) return;
      if (!this.chaoMolhavel.some((x) => x.m === m)) this.chaoMolhavel.push({ m, rough: m.roughness, cor: m.color.clone() });
    });
  }

  /** força chuva (ou estiagem) agora — pra testes e pra história */
  mudarChuva(sim: boolean): void { this.chuvaAlvo = sim ? 1 : 0; this.proximaMudanca = sim ? 60 : 90; }

  atualizar(dt: number, _centro: THREE.Vector3, camPos: THREE.Vector3, dentro: boolean): void {
    this.hora = (this.hora + dt / SEG_POR_HORA) % 24;
    // tempo: de vez em quando começa a chover, depois para
    this.proximaMudanca -= dt;
    if (this.proximaMudanca <= 0) {
      this.chuvaAlvo = this.chuvaAlvo > 0 ? 0 : Math.random() < 0.45 ? 0.6 + Math.random() * 0.4 : 0;
      this.proximaMudanca = this.chuvaAlvo > 0 ? 40 + Math.random() * 40 : 80 + Math.random() * 90;
    }
    this.chuva += Math.sign(this.chuvaAlvo - this.chuva) * Math.min(Math.abs(this.chuvaAlvo - this.chuva), dt * 0.12);
    this.molhado = this.chuva > this.molhado ? Math.min(1, this.molhado + dt * 0.15) : Math.max(this.chuva, this.molhado - dt * 0.012);

    // sol: sobe às 6h, desce às 18h; de noite a lua (fraquinha, azulada) faz a sombra
    const ang = ((this.hora - 6) / 12) * Math.PI, elev = Math.sin(ang);
    const dia = suave(-0.12, 0.28, elev), tarde = (1 - suave(0.05, 0.45, Math.abs(elev))) * suave(-0.2, 0.05, elev);
    const nublado = this.chuva * 0.75;
    if (elev > -0.05) this.dirLuz.set(Math.cos(ang) * 45, Math.max(8, elev * 45), 15);
    else this.dirLuz.set(-Math.cos(ang) * 30, 40, -12);
    sun.color.setHSL(0.1, 0.55 * (tarde + 0.2), 0.86 + dia * 0.06);
    sun.intensity = (dia * 1.05 * (1 - nublado * 0.7) + (1 - dia) * 0.18) * Math.PI;
    if (dia < 0.5) sun.color.lerp(new THREE.Color(0x9fb4ff), 1 - dia * 2);
    hemi.intensity = (0.22 + 0.73 * dia) * (1 - nublado * 0.25) * Math.PI;
    if (dentro) hemi.intensity = Math.max(hemi.intensity, 0.7 * Math.PI);
    hemi.color.setRGB(0.87 - 0.4 * (1 - dia), 0.94 - 0.35 * (1 - dia), 1);

    // céu e neblina
    const base = dia < 0.5 ? CEU.noite.map((v, i) => mix(v, CEU.tarde[i]!, dia * 2)) : CEU.tarde.map((v, i) => mix(v, CEU.dia[i]!, (dia - 0.5) * 2));
    const c = base.map((v, i) => mix(v, CEU.tarde[i]!, dia >= 0.5 ? tarde * 0.7 : 0));
    const ceu = [0, 1, 2].map((i) => mix(c[i]!, mix(CEU.chuva[i]!, CEU.noite[i]!, 1 - dia), nublado)) as [Rgb, Rgb, Rgb];
    const chave = ceu.map(css).join();
    if (chave !== this.ultimoCeu) {
      this.ultimoCeu = chave;
      const g = this.ceuCanvas.getContext('2d')!, d = g.createLinearGradient(0, 0, 0, 256);
      d.addColorStop(0, css(ceu[0])); d.addColorStop(0.6, css(ceu[1])); d.addColorStop(1, css(ceu[2]));
      g.fillStyle = d; g.fillRect(0, 0, 2, 256);
      this.ceuTex.needsUpdate = true; this.reflexoTex.needsUpdate = true;
      const f = scene.fog as THREE.Fog; f.color.setRGB(ceu[2][0] / 255, ceu[2][1] / 255, ceu[2][2] / 255, THREE.SRGBColorSpace);
      f.near = 90 - this.chuva * 60; f.far = 420 - this.chuva * 230;
    }
    (this.estrelas.material as THREE.PointsMaterial).opacity = (1 - suave(0, 0.35, dia)) * (1 - this.chuva);
    this.estrelas.position.copy(camPos);

    // postes: acendem ao anoitecer; as luzes de verdade vão pros postes mais perto do jogador
    const acesos = 1 - suave(0.25, 0.6, dia);
    this.lampadaM.emissiveIntensity = acesos * 2.2;
    (this.halos.material as THREE.PointsMaterial).opacity = acesos * 0.9;
    this.manchaM.opacity = acesos * 0.9;
    this.manchas.visible = acesos > 0.01 && !dentro;

    // chuva caindo em volta da câmera
    this.pingos.visible = this.chuva > 0.02 && !dentro;
    if (this.pingos.visible) {
      (this.pingos.material as THREE.LineBasicMaterial).opacity = this.chuva * (0.35 + dia * 0.25);
      const a = this.pingos.geometry.getAttribute('position') as THREE.BufferAttribute, arr = a.array as Float32Array, queda = dt * 24;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1]! -= queda; arr[i + 4]! -= queda;
        if (arr[i + 4]! < 0) { arr[i + 1]! += 34; arr[i + 4]! += 34; }
      }
      a.needsUpdate = true;
      this.pingos.position.set(camPos.x, 0, camPos.z);
    }
    // chão molhado: mais escuro e liso; poças aparecem
    for (const x of this.chaoMolhavel) {
      x.m.roughness = x.rough * (1 - this.molhado * 0.55);
      x.m.color.copy(x.cor).multiplyScalar(1 - this.molhado * 0.3);
    }
    this.pocas.visible = this.molhado > 0.02 && !dentro;
    this.pocaM.opacity = this.molhado * 0.75;
    this.pocaM.color.setScalar(0.35 + dia * 0.5);
  }
}
