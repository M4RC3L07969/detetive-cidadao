// Roupas que encaixam PERFEITAMENTE no Marvin: em vez de montar a peça com cilindros (que nunca batem com o corpo),
// copia o pedaço da própria malha do Marvin que a roupa cobre (tronco = camiseta, pernas = calça, topo da cabeça = touca…),
// empurra uns milímetros pra fora pela normal e usa os MESMOS ossos e pesos de pele. A roupa dobra junto em toda
// animação (andar, agachar, skate, tombo), porque é a pele do Marvin com outra cor.
// Valor do item na loja: "pele:<peca>:<cor>[:<estampa>]", ex.: "pele:camiseta:#d62828:listras".
import * as THREE from 'three';

type Peca = 'camiseta' | 'moletom' | 'regata' | 'calca' | 'bermuda' | 'tenis' | 'touca' | 'bone' | 'macacao';
type Estampa = 'lisa' | 'listras' | 'brasil' | 'central' | 'xadrez' | 'dino';

/** quais ossos cada peça cobre e cortes de altura (no espaço da malha: pés em -1, topo da cabeça em ~1) */
const PECAS: Record<Peca, { ossos: string[]; yMin?: number; yMax?: number; folga: number }> = {
  camiseta: { ossos: ['tronco', 'braco.D', 'braco.E'], folga: 0.012 },
  moletom: { ossos: ['tronco', 'braco.D', 'braco.E', 'antebraco.D', 'antebraco.E'], folga: 0.016 },
  regata: { ossos: ['tronco'], folga: 0.01 },
  calca: { ossos: ['bacia', 'perna.D', 'perna.E', 'bota.D', 'bota.E'], yMin: -0.9, folga: 0.012 },
  macacao: { ossos: ['tronco', 'braco.D', 'braco.E', 'antebraco.D', 'antebraco.E', 'bacia', 'perna.D', 'perna.E', 'bota.D', 'bota.E'], yMin: -0.9, folga: 0.016 },
  bermuda: { ossos: ['bacia', 'perna.D', 'perna.E'], yMin: -0.45, folga: 0.012 },
  tenis: { ossos: ['bota.D', 'bota.E'], yMax: -0.89, folga: 0.01 },
  touca: { ossos: ['cabeca'], yMin: 0.83, folga: 0.02 },
  bone: { ossos: ['cabeca'], yMin: 0.88, folga: 0.02 },
};

export const ehRoupaDePele = (v: string | undefined): boolean => !!v && v.startsWith('pele:');

const ler = (v: string) => { const [, peca = 'camiseta', cor = '#ffffff', estampa = 'lisa'] = v.split(':'); return { peca: peca as Peca, cor, estampa: estampa as Estampa }; };

function malhaDoCorpo(modelo: THREE.Object3D): THREE.SkinnedMesh | null {
  let m: THREE.SkinnedMesh | null = null;
  modelo.traverse((o) => { if (!m && (o as THREE.SkinnedMesh).isSkinnedMesh && !o.userData.roupaPele) m = o as THREE.SkinnedMesh; });
  return m;
}

/** cor de cada vértice conforme a estampa (posição na malha decide a listra/faixa) */
function corDaEstampa(est: Estampa, base: THREE.Color, y: number, x: number, osso: string, out: THREE.Color, z = 0): THREE.Color {
  out.copy(base);
  if (est === 'listras' && Math.floor(y * 22) % 2) out.set('#ffffff');
  else if (est === 'xadrez' && (Math.floor(y * 16) + Math.floor(x * 16)) % 2) out.copy(base).multiplyScalar(0.6);
  else if (est === 'brasil') out.set(osso === 'tronco' ? (y > 0.38 ? '#1f9d55' : '#ffd23f') : '#1f9d55');   // camisa da seleção: amarela, gola e mangas verdes
  else if (est === 'central' && y < 0.26 && y > 0.18) out.set('#f2b705');   // faixa dourada no peito
  else if (est === 'dino' && z > 0.09 && Math.abs(x) < 0.14 && y > -0.5) out.set('#f2e6a8');   // barriga clara do dinossauro
  return out;
}

/** cria a peça como SkinnedMesh presa ao mesmo esqueleto do Marvin; null se o modelo não tem malha com pele */
export function vestirPele(v: string, modelo: THREE.Object3D): THREE.Object3D | null {
  const corpo = malhaDoCorpo(modelo); if (!corpo) return null;
  const { peca, cor, estampa } = ler(v), def = PECAS[peca]; if (!def) return null;
  const g0 = corpo.geometry, pos = g0.getAttribute('position'), nor = g0.getAttribute('normal'), jo = g0.getAttribute('skinIndex'), pe = g0.getAttribute('skinWeight');
  // o GLTFLoader pode tirar o ponto do nome do osso ("braco.D" → "bracoD"): compara das duas formas
  const nomes = corpo.skeleton.bones.map((b) => b.name);
  const achar = (n: string) => { const i = nomes.indexOf(n); return i >= 0 ? i : nomes.indexOf(THREE.PropertyBinding.sanitizeNodeName(n)); };
  // osso dominante de cada vértice
  const dono = new Int16Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let bi = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = pe.getComponent(i, k); if (w > bw) { bw = w; bi = jo.getComponent(i, k); } }
    dono[i] = bi;
  }
  const quer = new Set(def.ossos.map(achar).filter((i) => i >= 0));
  const dentro = (i: number) => quer.has(dono[i]!) && (def.yMin === undefined || pos.getY(i) >= def.yMin) && (def.yMax === undefined || pos.getY(i) <= def.yMax);
  // triângulos com os 3 vértices na região
  const idx = g0.index, tri: number[] = [];
  const n = idx ? idx.count : pos.count;
  for (let t = 0; t < n; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    if (dentro(a) && dentro(b) && dentro(c)) tri.push(a, b, c);
  }
  if (!tri.length) return null;
  // posição empurrada pela normal (a casca fica por fora da pele) e cor por vértice (estampa)
  const novaPos = new Float32Array(pos.count * 3), cores = new Float32Array(pos.count * 3), base = new THREE.Color(cor), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    novaPos[i * 3] = pos.getX(i) + nor.getX(i) * def.folga; novaPos[i * 3 + 1] = pos.getY(i) + nor.getY(i) * def.folga; novaPos[i * 3 + 2] = pos.getZ(i) + nor.getZ(i) * def.folga;
    corDaEstampa(estampa, base, pos.getY(i), pos.getX(i), dono[i] === achar('tronco') ? 'tronco' : '', c, pos.getZ(i));
    cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(novaPos, 3));
  geo.setAttribute('normal', nor); geo.setAttribute('skinIndex', jo); geo.setAttribute('skinWeight', pe);
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  geo.setIndex(tri);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: peca === 'tenis' ? 0.5 : 0.85, side: THREE.FrontSide });
  const roupa = new THREE.SkinnedMesh(geo, mat);
  roupa.userData.roupaPele = true; roupa.castShadow = true; roupa.frustumCulled = false;
  corpo.parent!.add(roupa);
  roupa.position.copy(corpo.position); roupa.quaternion.copy(corpo.quaternion); roupa.scale.copy(corpo.scale);
  roupa.bind(corpo.skeleton, corpo.bindMatrix);
  // boné: aba rígida presa no osso da cabeça, na frente da copa
  if (peca === 'bone') {
    geo.computeBoundingBox();
    modelo.updateMatrixWorld(true);
    const bb = geo.boundingBox!, cab = corpo.skeleton.bones[achar('cabeca')];
    if (cab) {
      const aba = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8 }));
      const larg = (bb.max.x - bb.min.x) * 0.36;
      aba.scale.set(larg, 1, larg * 1.25);
      // posição no espaço da malha: borda da frente da copa → espaço do mundo → filho do osso da cabeça
      const p = new THREE.Vector3(0, bb.min.y + 0.01, bb.max.z * 0.82).applyMatrix4(corpo.matrixWorld);
      corpo.parent!.add(aba); aba.position.copy(corpo.parent!.worldToLocal(p)); aba.rotation.x = 0.15; aba.scale.multiply(corpo.scale);
      cab.attach(aba); roupa.userData.extra = aba;
    }
  }
  return roupa;
}

/** tira a peça (e a aba do boné, se tiver) */
export function despir(o: THREE.Object3D | null): void {
  if (!o) return;
  (o.userData.extra as THREE.Object3D | undefined)?.removeFromParent();
  o.removeFromParent();
  if ((o as THREE.Mesh).isMesh) ((o as THREE.Mesh).geometry as THREE.BufferGeometry).dispose();
}

/**
 * medidas reais da copa da cabeça do Marvin no mundo (raio pela largura/profundidade do crânio, sem contar as orelhas,
 * e altura do topo): os chapéus montados usam isso pra assentar no tamanho certo em vez de um raio fixo.
 */
export function medirCabeca(modelo: THREE.Object3D): { raio: number; topo: number; centro: THREE.Vector3 } | null {
  const corpo = malhaDoCorpo(modelo); if (!corpo) return null;
  const pos = corpo.geometry.getAttribute('position'), jo = corpo.geometry.getAttribute('skinIndex'), pe = corpo.geometry.getAttribute('skinWeight');
  const nomes = corpo.skeleton.bones.map((b) => b.name), cab = Math.max(nomes.indexOf('cabeca'), nomes.indexOf(THREE.PropertyBinding.sanitizeNodeName('cabeca')));
  if (cab < 0) return null;
  modelo.updateMatrixWorld(true);
  const p = new THREE.Vector3(), min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  let yTopo = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = pe.getComponent(i, k); if (w > bw) { bw = w; bi = jo.getComponent(i, k); } }
    if (bi !== cab) continue;
    yTopo = Math.max(yTopo, pos.getY(i));
  }
  // copa: só a parte de cima da cabeça (acima das orelhas)
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < yTopo - 0.2) continue;
    let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = pe.getComponent(i, k); if (w > bw) { bw = w; bi = jo.getComponent(i, k); } }
    if (bi !== cab) continue;
    p.fromBufferAttribute(pos, i).applyMatrix4(corpo.matrixWorld); min.min(p); max.max(p);
  }
  if (!Number.isFinite(min.x)) return null;
  return { raio: Math.max(max.x - min.x, max.z - min.z) / 2, topo: max.y, centro: min.clone().add(max).multiplyScalar(0.5) };
}
