// Skins do Marvin: trocam a cor da camiseta (o resto do corpo continua igual).
// A camiseta é marcada no modelo pelo UV (faixa branca do atlas, v ≈ 0.1).
import * as THREE from 'three';

export interface Skin { id: string; nome: string; /** matiz alvo 0..1 (null = original) */ matiz: number | null; sat: number; luz: number; /** cor da camiseta (e da amostra na loja) */ amostra: string; /** camiseta com as cores do arco-íris em faixas */ arcoiris?: boolean }

export const SKINS: Skin[] = [
  { id: 'classico', nome: 'Clássico', matiz: null, sat: 1, luz: 1, amostra: '#1f2124' },
  { id: 'esmeralda', nome: 'Esmeralda', matiz: 0.40, sat: 1, luz: 0.95, amostra: '#16a35a' },
  { id: 'rubi', nome: 'Rubi', matiz: 0.99, sat: 1, luz: 1, amostra: '#e0313d' },
  { id: 'ouro', nome: 'Ouro', matiz: 0.12, sat: 1.1, luz: 1.15, amostra: '#e6a817' },
  { id: 'ametista', nome: 'Ametista', matiz: 0.78, sat: 0.95, luz: 1, amostra: '#8a4fd8' },
  { id: 'flamingo', nome: 'Flamingo', matiz: 0.92, sat: 0.8, luz: 1.15, amostra: '#f06aa8' },
  { id: 'noite', nome: 'Noite', matiz: 0.62, sat: 0.35, luz: 0.55, amostra: '#2e3a4f' },
  { id: 'limao', nome: 'Limonada', matiz: 0.17, sat: 1.1, luz: 1.2, amostra: '#d8e021' },
  { id: 'menta', nome: 'Menta', matiz: 0.45, sat: 0.6, luz: 1.2, amostra: '#5fd6b4' },
  { id: 'algodao', nome: 'Algodão-Doce', matiz: 0.8, sat: 0.45, luz: 1.25, amostra: '#c9a8f0' },
  { id: 'lava', nome: 'Lava', matiz: 0.05, sat: 1.2, luz: 1.1, amostra: '#ff5a1f' },
  { id: 'cafe', nome: 'Cafezinho', matiz: 0.07, sat: 0.6, luz: 0.6, amostra: '#7a4a2a' },
  { id: 'galaxia', nome: 'Galáxia', matiz: 0.73, sat: 0.9, luz: 0.5, amostra: '#3b1f7a' },
  { id: 'autismo', nome: 'Neurodiversidade ∞', matiz: 0, sat: 1.15, luz: 1.1, amostra: 'linear-gradient(90deg,#e40303,#ff8c00,#ffed00,#008026,#24408e,#732982)', arcoiris: true },
  { id: 'guardiao', nome: 'Guardião do Art. 5º', matiz: 0.47, sat: 1.2, luz: 1.1, amostra: '#13c4b0' },
];

export const skinPorId = (id: string | null | undefined): Skin => SKINS.find((s) => s.id === id) ?? SKINS[0]!;

export function aplicarSkin(raiz: THREE.Object3D, id: string): void {
  const s = skinPorId(id);
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const original = (m.userData.matOriginal ??= m.material) as THREE.Material | THREE.Material[];
    if (s.matiz === null) { m.material = original; return; }
    const mats = (Array.isArray(original) ? original : [original]).map((orig) => {
      const mat = orig.clone();
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uCorCamiseta = { value: new THREE.Color(s.arcoiris ? '#ffffff' : s.amostra) }; sh.uniforms.uArco = { value: s.arcoiris ? 1 : 0 };
        sh.uniforms.uSat = { value: s.sat }; sh.uniforms.uLuz = { value: s.luz };
        // arco-íris em faixas pelo espaço do modelo
        sh.vertexShader = sh.vertexShader
          .replace('void main() {', 'varying vec3 vObjPos;\nvoid main() {')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('void main() {', `uniform vec3 uCorCamiseta;
uniform float uArco, uSat, uLuz;
varying vec3 vObjPos;
vec3 hsv2rgb(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}
void main() {`)
          .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_MAP
{ float camiseta = step(0.05, vMapUv.y) * step(vMapUv.y, 0.15);
  vec3 arco = pow(hsv2rgb(vec3(fract(vObjPos.y * 1.3 + vObjPos.x * 0.9 + vObjPos.z * 0.6), clamp(0.8 * uSat, 0., 1.), clamp(0.85 * uLuz, 0., 1.))), vec3(2.2));
  diffuseColor.rgb = mix(diffuseColor.rgb, uArco > 0.5 ? arco : uCorCamiseta, camiseta); }
#endif`);
      };
      mat.customProgramCacheKey = () => `skin-${s.id}`;
      return mat;
    });
    m.material = Array.isArray(original) ? mats : mats[0]!;
  });
}
