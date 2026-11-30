// Exporta o modelo do VLT (src/vltModelo.ts) pra OBJ, pra renderizar no Blender e conferir o visual fora do navegador:
//   npx esbuild blender/ferramentas/exporta_vlt_obj.ts --bundle --platform=node --format=cjs --outfile=/tmp/vlt3d/exporta.cjs && node /tmp/vlt3d/exporta.cjs
import * as THREE from 'three';
import { modeloVlt } from '../../src/vltModelo';
import * as fs from 'fs';
const { g } = modeloVlt(); g.updateMatrixWorld(true);
let obj = 'mtllib vlt.mtl\n', mtl = '', vb = 1; const cores = new Set<string>();
g.traverse((o) => {
  const m = o as THREE.Mesh; if (!m.isMesh) return;
  const geo = m.geometry.clone().applyMatrix4(m.matrixWorld), pos = geo.getAttribute('position'), idx = geo.getIndex();
  const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
  const grupos = geo.groups.length ? geo.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
  obj += `o p${vb}\n`;
  for (let i = 0; i < pos.count; i++) obj += `v ${pos.getX(i).toFixed(4)} ${pos.getY(i).toFixed(4)} ${pos.getZ(i).toFixed(4)}\n`;
  for (const gr of grupos) {
    const hex = (mats[gr.materialIndex ?? 0] ?? mats[0]!).color.getHexString(); cores.add(hex); obj += `usemtl c${hex}\n`;
    for (let i = gr.start; i < gr.start + gr.count; i += 3) { const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2; obj += `f ${a + vb} ${b + vb} ${c + vb}\n`; }
  }
  vb += pos.count;
});
for (const h of cores) { const c = new THREE.Color('#' + h); mtl += `newmtl c${h}\nKd ${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)}\n`; }
fs.writeFileSync('/tmp/vlt3d/vlt.obj', obj); fs.writeFileSync('/tmp/vlt3d/vlt.mtl', mtl);
console.log('ok', vb - 1, 'vértices');
