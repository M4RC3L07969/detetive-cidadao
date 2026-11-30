// Rota do GPS sobre a grade de células andáveis: caminho mais curto de verdade (A*, diagonal custa √2) e depois "esticado"
// em retas (string pulling): na rua reta a rota é uma reta, e só sobram curvas onde há esquina ou obstáculo.
// (Antes era uma busca em largura em que diagonal custava igual a reto, e o caminho fazia "dog-legs" em rua reta.)
export interface P { x: number; z: number }

const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * @param cel células andáveis, chaves "cx,cz" (célula = round(coord / passo))
 * @param de posição real de quem anda; @param ate destino real
 * @param deCel / ateCel células andáveis mais perto de cada ponta
 * @returns pontos da rota (começa em `de`, termina em `ate`), ou null se não há caminho
 */
export function rotaPelaGrade(cel: Set<string>, passo: number, de: P, ate: P, deCel: P, ateCel: P): P[] | null {
  const K = (a: number, b: number) => `${Math.round(a / passo)},${Math.round(b / passo)}`;
  const kIni = K(deCel.x, deCel.z), kFim = K(ateCel.x, ateCel.z);
  if (!cel.has(kIni) || !cel.has(kFim)) return null;
  const [fx, fz] = kFim.split(',').map(Number) as [number, number];
  const h = (cx: number, cz: number) => { const dx = Math.abs(cx - fx), dz = Math.abs(cz - fz); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };   // distância "octile"
  const g = new Map<string, number>([[kIni, 0]]), pai = new Map<string, string>(), fechado = new Set<string>();
  const heap: [number, string][] = [];
  const subir = (f: number, k: string) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
  const tirar = (): [number, string] => {
    const topo = heap[0]!, ultimo = heap.pop()!;
    if (heap.length) { heap[0] = ultimo; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l; if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } }
    return topo;
  };
  const [ix, iz] = kIni.split(',').map(Number) as [number, number];
  subir(h(ix, iz), kIni);
  let achou = false;
  while (heap.length) {
    const [, k] = tirar();
    if (fechado.has(k)) continue;
    if (k === kFim) { achou = true; break; }
    fechado.add(k);
    const [cx, cz] = k.split(',').map(Number) as [number, number], gk = g.get(k)!;
    for (const [dx, dz] of VIZ) {
      const kk = `${cx + dx},${cz + dz}`;
      if (!cel.has(kk) || fechado.has(kk)) continue;
      if (dx && dz && (!cel.has(`${cx + dx},${cz}`) || !cel.has(`${cx},${cz + dz}`))) continue;   // diagonal não corta quina
      const ng = gk + (dx && dz ? Math.SQRT2 : 1);
      if (ng < (g.get(kk) ?? Infinity)) { g.set(kk, ng); pai.set(kk, k); subir(ng + h(cx + dx, cz + dz), kk); }
    }
    if (fechado.size > 250000) break;
  }
  if (!achou) return null;
  const cam: P[] = [];
  for (let k = kFim; k; k = pai.get(k) ?? '') { const [a, b] = k.split(',').map(Number) as [number, number]; cam.push({ x: a * passo, z: b * passo }); }
  cam.reverse(); cam[0] = { ...de }; cam.push({ ...ate });
  // enxerga reto: de cada ponto pula pro mais longe que dá pra alcançar em linha reta sobre células andáveis
  const livre = (a: P, b: P, pulaInicio: boolean) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / (passo / 2)));
    for (let i = pulaInicio ? 1 : 0; i <= n; i++) { const t = i / n; if (!cel.has(K(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))) return false; }
    return true;
  };
  const rota: P[] = [cam[0]!]; let a = 0;
  while (a < cam.length - 1) {
    let j = Math.min(cam.length - 1, a + 60);
    while (j > a + 1 && !livre(cam[a]!, cam[j]!, a === 0 || j === cam.length - 1)) j--;
    rota.push(cam[j]!); a = j;
  }
  return rota;
}
