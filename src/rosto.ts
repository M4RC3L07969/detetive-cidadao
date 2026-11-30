// Rosto vivo do Marvin: olhos (íris que olha pros lados, pupila, brilho), pálpebras, piscar, sobrancelhas
// e boca desenhados por cima da textura da cabeça (que só tem pele, cabelo e barba).
// A cabeça usa UV equirretangular na faixa de cima do atlas (v de 0.25 a 1, costura atrás): o shader volta
// do UV pro ponto da esfera e desenha tudo em "coordenadas de frente" (x pra esquerda do Marvin, y pra cima).
import * as THREE from 'three';

export type Humor =
  | 'normal' | 'feliz' | 'surpreso' | 'impaciente' | 'duvida' | 'piscadinha' | 'triste' | 'apaixonado'
  | 'concentrado' | 'atento' | 'sono' | 'bocejo'
  | 'tonto' | 'bravo' | 'estrelas' | 'risada' | 'choro';

/** [pálpebra de cima, de baixo, olho especial (0 nada, 1 ^, 2 coração, 3 espiral, 4 estrela), tamanho (<1 arregala)] */
type Olho = readonly [number, number, number, number];
type Boca = 'pintada' | 'o' | 'reta' | 'triste' | 'bocejo' | 'aberta';
interface Expressao {
  L: Olho; R: Olho; boca: Boca;
  /** sobrancelhas: [inclinação (+ triste, − bravo), sobe a esquerda, sobe a direita] */
  sobr?: readonly [number, number, number];
  /** quanto a boca "pintada" sorri (0 reta, 1 sorriso) */
  sorriso?: number;
  bravo?: number; lagrima?: boolean;
}

const HUMORES: Record<Humor, Expressao> = {
  normal: { L: [0, 0, 0, 1], R: [0, 0, 0, 1], boca: 'pintada' },
  feliz: { L: [0, 0, 1, 1], R: [0, 0, 1, 1], boca: 'pintada', sorriso: 1, sobr: [0, 0.01, 0.01] },
  surpreso: { L: [0, 0, 0, 0.87], R: [0, 0, 0, 0.87], boca: 'o', sobr: [0, 0.05, 0.05] },
  impaciente: { L: [0.42, 0, 0, 1], R: [0.42, 0, 0, 1], boca: 'reta', sobr: [-0.02, 0, 0] },
  duvida: { L: [0.18, 0.08, 0, 1], R: [0.18, 0.08, 0, 1], boca: 'reta', sobr: [0, 0.06, -0.01] },
  piscadinha: { L: [0, 0, 0, 1], R: [0, 0, 1, 1], boca: 'pintada', sorriso: 1, sobr: [0, 0.015, 0] },
  triste: { L: [0.34, 0, 0, 1], R: [0.34, 0, 0, 1], boca: 'triste', sobr: [0.06, 0, 0] },
  apaixonado: { L: [0, 0, 2, 1], R: [0, 0, 2, 1], boca: 'pintada', sorriso: 1, sobr: [0.02, 0.02, 0.02] },
  concentrado: { L: [0.24, 0.06, 0, 1], R: [0.24, 0.06, 0, 1], boca: 'reta', sobr: [-0.03, 0, 0] },
  atento: { L: [0, 0, 0, 0.92], R: [0, 0, 0, 0.92], boca: 'pintada', sobr: [0, 0.02, 0.02] },
  sono: { L: [0.4, 0.14, 0, 1], R: [0.4, 0.14, 0, 1], boca: 'reta', sobr: [0.01, -0.01, -0.01] },
  bocejo: { L: [0.47, 0.3, 0, 1], R: [0.47, 0.3, 0, 1], boca: 'bocejo', sobr: [0.03, 0.02, 0.02] },
  tonto: { L: [0, 0, 3, 1], R: [0, 0, 3, 1], boca: 'o', sobr: [0.03, 0.03, 0] },
  bravo: { L: [0.12, 0, 0, 1], R: [0.12, 0, 0, 1], boca: 'reta', sobr: [-0.07, 0, 0], bravo: 1 },
  estrelas: { L: [0, 0, 4, 1], R: [0, 0, 4, 1], boca: 'aberta', sobr: [0, 0.03, 0.03] },
  risada: { L: [0, 0, 1, 1], R: [0, 0, 1, 1], boca: 'aberta', sobr: [0, 0.02, 0.02] },
  choro: { L: [0.3, 0, 0, 1], R: [0.3, 0, 0, 1], boca: 'triste', sobr: [0.06, 0, 0], lagrima: true },
};
const BOCA: Record<Boca, number> = { pintada: 0, o: 1, reta: 2, triste: 3, bocejo: 4, aberta: 5 };

/** quanto a íris anda quando o Marvin olha pro lado (coordenadas de frente) */
const OLHAR = new THREE.Vector2(0.028, 0.018);

/** reação equipada na loja ("expressão:cor") → humor do rosto */
export function humorDaReacao(v: string | undefined): Humor {
  const t = (v ?? '').split(':')[0] ?? '';
  return ({ feliz: 'feliz', piscada: 'piscadinha', coracao: 'apaixonado', estrelas: 'estrelas', surpreso: 'surpreso', bravo: 'bravo', sono: 'sono', choro: 'choro', risada: 'risada', duvida: 'duvida' } as Record<string, Humor>)[t] ?? 'normal';
}

const GLSL = /* glsl */ `
uniform vec4 mvOlhoL, mvOlhoR;
uniform vec4 mvSobr;
uniform vec2 mvOlhar;
uniform float mvBoca, mvSorriso, mvPulso, mvTempo, mvLagrima;
uniform vec3 mvEsclera, mvIrisClara, mvIrisEscura, mvPupila, mvCilio, mvSobrancelha, mvLabio, mvBocaDentro, mvDente, mvCoracao, mvEstrela, mvLagrimaCor;
float mvDot2( vec2 v ) { return dot( v, v ); }
float mvSdElipse( vec2 p, vec2 r ) { return ( length( p / r ) - 1.0 ) * min( r.x, r.y ); }
float mvSdCoracao( vec2 p ) {
  p.x = abs( p.x );
  if ( p.y + p.x > 1.0 ) return sqrt( mvDot2( p - vec2( 0.25, 0.75 ) ) ) - 0.35355339;
  return sqrt( min( mvDot2( p - vec2( 0.0, 1.0 ) ), mvDot2( p - 0.5 * max( p.x + p.y, 0.0 ) ) ) ) * sign( p.x - p.y );
}
// estrela de 5 pontas (Inigo Quilez, sdStar5)
float mvSdEstrela( vec2 p, float r, float rf ) {
  const vec2 k1 = vec2( 0.809016994375, -0.587785252292 );
  const vec2 k2 = vec2( -k1.x, k1.y );
  p.x = abs( p.x );
  p -= 2.0 * max( dot( k1, p ), 0.0 ) * k1;
  p -= 2.0 * max( dot( k2, p ), 0.0 ) * k2;
  p.x = abs( p.x );
  p.y -= r;
  vec2 ba = rf * vec2( -k1.y, k1.x ) - vec2( 0, 1 );
  float h = clamp( dot( p, ba ) / dot( ba, ba ), 0.0, r );
  return length( p - ba * h ) * sign( p.y * ba.x - p.x * ba.y );
}
float mvCobre( float d, float aa ) { return 1.0 - smoothstep( -aa, aa, d ); }

/** desenha o rosto por cima da cor da textura; uv = UV da cabeça */
vec3 mvRosto( vec3 cor, vec2 uv ) {
  float vh = ( uv.y - 0.25 ) / 0.75;
  float phi = uv.x * 6.2831853 - 1.5707963, th = ( 1.0 - vh ) * 3.14159265;
  vec3 q = vec3( -cos( phi ) * sin( th ), cos( th ), sin( phi ) * sin( th ) );
  float naCara = step( 0.25, uv.y ) * smoothstep( 0.05, 0.15, q.z );
  vec2 f = q.xy;
  float aa = max( fwidth( f.x ) + fwidth( f.y ), 1e-5 ) * 0.7;

  // ---- olhos (L = lado +x, a esquerda do Marvin)
  float s = f.x > 0.0 ? 1.0 : -1.0;
  vec4 sh = f.x > 0.0 ? mvOlhoL : mvOlhoR;
  vec2 e = f - vec2( 0.3 * s, 0.1 );
  vec2 rr = vec2( 0.112, 0.084 ) / sh.w;
  float dentroX = -e.x * s;
  float topo = rr.y * ( 1.0 - 2.0 * sh.x ) - mvSobr.w * ( 0.02 + 0.3 * max( dentroX, -0.05 ) );
  float base = -rr.y * ( 1.0 - 2.0 * sh.y );
  float dEl = mvSdElipse( e, rr );
  float dVis = max( dEl, max( e.y - topo, base - e.y ) );
  float tipo = sh.z;
  float especial = step( 1.5, tipo );
  float arco = step( 0.5, tipo ) * ( 1.0 - step( 1.5, tipo ) );

  vec3 olho = mvEsclera;
  vec2 ie = e - mvOlhar * ( 1.0 - especial ) + vec2( 0.0, 0.004 );
  float ri = 0.062, di = length( ie );
  vec3 iris = mix( mvIrisClara, mvIrisEscura, smoothstep( ri * 0.4, ri, di ) );
  float temIris = 1.0 - especial;
  olho = mix( olho, iris, mvCobre( di - ri, aa ) * temIris );
  olho = mix( olho, mvPupila, mvCobre( di - ri * 0.48, aa ) * temIris );
  olho = mix( olho, vec3( 1.0 ), mvCobre( length( ie - vec2( -0.018, 0.022 ) ) - 0.014, aa ) * temIris );
  // coração (2), espiral girando (3), estrela (4)
  float hs = 0.115 * ( 1.0 + 0.1 * mvPulso );
  float hd = mvSdCoracao( ( e - vec2( 0.0, -0.058 ) ) / hs ) * hs;
  olho = mix( olho, mvCoracao, mvCobre( hd, aa ) * step( 1.5, tipo ) * ( 1.0 - step( 2.5, tipo ) ) );
  float ang = atan( e.y, e.x ) + mvTempo * 6.0, r = length( e );
  float sp = abs( fract( r / 0.022 - ang / 6.2831853 ) - 0.5 );
  float espiral = ( 1.0 - smoothstep( 0.14, 0.24, sp ) ) * ( 1.0 - smoothstep( 0.068, 0.078, r ) );
  olho = mix( olho, mvPupila, espiral * step( 2.5, tipo ) * ( 1.0 - step( 3.5, tipo ) ) );
  float sd = mvSdEstrela( e, 0.068 * ( 1.0 + 0.08 * mvPulso ), 0.45 );
  olho = mix( olho, mvEstrela, mvCobre( sd, aa ) * step( 3.5, tipo ) );

  float visivel = mvCobre( dVis, aa ) * ( 1.0 - arco );
  cor = mix( cor, olho, visivel * naCara );
  // contorno: mais grosso em cima (cílios); com o olho fechado vira um risco
  float grossura = 0.003 + 0.009 * smoothstep( -0.03, 0.03, e.y - ( topo - 0.03 ) );
  float contorno = mvCobre( abs( dVis ) - grossura, aa ) * step( dEl, grossura + 0.01 ) * ( 1.0 - arco );
  // olho fechado de alegria: arco "^"
  float dArco = abs( e.y + 0.005 - 0.36 * ( 0.1 - e.x * e.x / 0.1 ) ) - 0.011;
  float linhaArco = mvCobre( dArco, aa ) * ( 1.0 - smoothstep( 0.1, 0.12, abs( e.x ) ) ) * arco;
  cor = mix( cor, mvCilio, max( contorno, linhaArco ) * naCara );

  // ---- sobrancelhas grossas
  float bx = abs( f.x ), t = ( bx - 0.12 ) / 0.34;
  float sobe = f.x > 0.0 ? mvSobr.y : mvSobr.z;
  float yc = 0.25 + sobe + 0.03 * sin( 3.14159265 * clamp( t, 0.0, 1.0 ) ) - 0.03 * t + mvSobr.x * ( 1.0 - t );
  float dSob = max( abs( f.y - yc ) - ( 0.034 - 0.012 * t ), max( 0.12 - bx, bx - 0.46 ) );
  cor = mix( cor, mvSobrancelha, mvCobre( dSob, aa ) * naCara );

  // ---- lágrima descendo (choro)
  float tl = fract( mvTempo * 0.6 + ( s > 0.0 ? 0.0 : 0.5 ) );
  vec2 tp = e - vec2( 0.06 * s, -0.1 - tl * 0.2 );
  float gota = mvCobre( length( tp * vec2( 1.0, 0.65 ) ) - 0.022, aa ) * mvLagrima * ( 1.0 - tl * 0.6 );
  cor = mix( cor, mvLagrimaCor, gota * naCara );

  // ---- boca (dentro do buraco da barba, em volta de y = -0.36)
  float bxm = f.x, sorri = mvBoca < 0.5 ? mvSorriso : mvBoca > 2.5 && mvBoca < 3.5 ? -1.0 : 0.0;
  float ym = -0.36 + sorri * ( 1.1 * bxm * bxm - 0.012 );
  float linha = mvCobre( abs( f.y - ym ) - 0.006, aa ) * ( 1.0 - smoothstep( 0.14, 0.16, abs( bxm ) ) );
  float labio = mvCobre( mvSdElipse( vec2( bxm, f.y - ym + 0.025 ), vec2( 0.11, 0.022 ) ), aa );
  float fina = step( mvBoca, 0.5 ) + step( 1.5, mvBoca ) * step( mvBoca, 3.5 );
  cor = mix( cor, mvLabio, labio * 0.85 * fina * naCara );
  cor = mix( cor, mvCilio, linha * fina * naCara );
  float oBoca = mvCobre( mvSdElipse( f - vec2( 0.0, -0.37 ), vec2( 0.055, 0.045 ) ), aa ) * step( 0.5, mvBoca ) * step( mvBoca, 1.5 );
  float bocejo = mvCobre( mvSdElipse( f - vec2( 0.0, -0.38 ), vec2( 0.075, 0.075 ) ), aa ) * step( 3.5, mvBoca ) * step( mvBoca, 4.5 );
  float yTopo = -0.345 + 0.14 * bxm * bxm;
  float dAberta = max( mvSdElipse( f - vec2( 0.0, -0.375 ), vec2( 0.125, 0.07 ) ), f.y - yTopo );
  float aberta = mvCobre( dAberta, aa ) * step( 4.5, mvBoca );
  cor = mix( cor, mvBocaDentro, max( max( oBoca, bocejo ), aberta ) * naCara );
  cor = mix( cor, mvDente, mvCobre( max( dAberta, yTopo - 0.028 - f.y ), aa ) * step( 4.5, mvBoca ) * naCara );
  return cor;
}
`;

const cor = (h: string) => ({ value: new THREE.Color(h) });

export class Rosto {
  private u = {
    mvOlhoL: { value: new THREE.Vector4(0, 0, 0, 1) }, mvOlhoR: { value: new THREE.Vector4(0, 0, 0, 1) },
    mvSobr: { value: new THREE.Vector4() }, mvOlhar: { value: new THREE.Vector2() },
    mvBoca: { value: 0 }, mvSorriso: { value: 0.35 }, mvPulso: { value: 0 }, mvTempo: { value: 0 }, mvLagrima: { value: 0 },
    mvEsclera: cor('#faf8f4'), mvIrisClara: cor('#806c40'), mvIrisEscura: cor('#4a3c24'), mvPupila: cor('#161210'),
    mvCilio: cor('#2d201a'), mvSobrancelha: cor('#3a2a1e'), mvLabio: cor('#b0685c'), mvBocaDentro: cor('#6e282d'),
    mvDente: cor('#fafaf8'), mvCoracao: cor('#e22b52'), mvEstrela: cor('#f5be14'), mvLagrimaCor: cor('#78bef0'),
  };
  readonly ok: boolean;
  private humor: Humor = 'normal';
  /** humor por um tempo (tombo, caso resolvido…); depois volta pro base */
  private temp: { h: Humor; ate: number } | null = null;
  base: Humor = 'normal';
  private piscaEm = 2 + Math.random() * 3;
  private piscando = 0;
  private olhar = new THREE.Vector2();
  private alvoOlhar = new THREE.Vector2();
  private trocaOlhar = 1;

  /** `modelo` com a malha do Marvin (a que tem UV da cabeça) */
  constructor(modelo: THREE.Object3D) {
    let achou = false;
    modelo.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.getAttribute('uv') && (m.material as THREE.MeshStandardMaterial).map) achou = true; });
    this.ok = achou;
  }

  /** instala o desenho do rosto num material (encadeia com outro onBeforeCompile, como o da skin) */
  instalar(mat: THREE.Material): void {
    if (!this.ok || (mat as THREE.Material & { _rosto?: boolean })._rosto) return;
    (mat as THREE.Material & { _rosto?: boolean })._rosto = true;
    const antes = mat.onBeforeCompile.bind(mat), chave = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (sh, r) => { antes(sh, r); this.remendar(sh); };
    mat.customProgramCacheKey = () => `${chave()}-rosto-marvin`;
    mat.needsUpdate = true;
  }

  private remendar(sh: THREE.WebGLProgramParametersWithUniforms): void {
    Object.assign(sh.uniforms, this.u);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `#ifdef USE_MAP\n${GLSL}\n#endif\nvoid main() {`)
      .replace('#include <map_fragment>', /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  sampledDiffuseColor.rgb = mvRosto( sampledDiffuseColor.rgb, vMapUv );
  diffuseColor *= sampledDiffuseColor;
#endif`);
  }

  /** muda a expressão por alguns segundos (depois volta pra base) */
  mostrar(h: Humor, segundos = 2): void { this.temp = { h, ate: performance.now() + segundos * 1000 }; }

  /** todo quadro: piscar, olhar pros lados e aplicar a expressão */
  atualizar(dt: number, olharPara?: { x: number; y: number }): void {
    if (!this.ok) return;
    if (this.temp && performance.now() > this.temp.ate) this.temp = null;
    this.humor = this.temp?.h ?? this.base;
    const e = HUMORES[this.humor];
    // piscar (não pisca com olho especial)
    this.piscaEm -= dt;
    if (this.piscaEm <= 0) { this.piscando = 0.16; this.piscaEm = 2.5 + Math.random() * 3.5; }
    this.piscando = Math.max(0, this.piscando - dt);
    const fecha = this.piscando > 0 ? Math.sin((this.piscando / 0.16) * Math.PI) * 0.5 : 0;
    // olhar: segue o alvo, ou dá umas olhadinhas
    this.trocaOlhar -= dt;
    if (olharPara) this.alvoOlhar.set(olharPara.x, olharPara.y);
    else if (this.trocaOlhar <= 0) { this.trocaOlhar = 1.2 + Math.random() * 2.5; this.alvoOlhar.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.6); }
    this.olhar.lerp(this.alvoOlhar, Math.min(1, dt * 8));
    const alc = Math.max(1, this.olhar.length());
    this.u.mvOlhar.value.set(this.olhar.x / alc, this.olhar.y / alc).multiply(OLHAR);
    for (const [v, [cima, baixo, esp, tam]] of [[this.u.mvOlhoL.value, e.L], [this.u.mvOlhoR.value, e.R]] as const) v.set(esp > 0 ? cima : Math.max(cima, fecha), esp > 0 ? baixo : Math.max(baixo, fecha), esp, tam);
    const [inc, sobeL, sobeR] = e.sobr ?? [0, 0, 0];
    this.u.mvSobr.value.set(inc, sobeL, sobeR, e.bravo ?? 0);
    this.u.mvBoca.value = BOCA[e.boca];
    this.u.mvSorriso.value = e.sorriso ?? 0.35;
    this.u.mvLagrima.value = e.lagrima ? 1 : 0;
    this.u.mvTempo.value = performance.now() / 1000;
    const batida = (performance.now() / 800) % 1;
    this.u.mvPulso.value = Math.max(0, Math.sin(batida * Math.PI * 4)) * (batida < 0.5 ? 1 : 0);
  }
}
