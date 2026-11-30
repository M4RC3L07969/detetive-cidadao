// Centro do Rio real: cenario.glb (gerado do OpenStreetMap) + mar, barca, nuvens e placas.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mat, modelo, prepararGLTF, scene, sign } from './motor';
import type { TelaCarregamento } from './carregamento';
import type { Lugares } from './lugares';
import type { Mapa, Ponto } from './mapa';

export interface Cenario { atualizar(t: number, dt: number): void }

export function carregarCenario(loader: GLTFLoader, tela: TelaCarregamento): void {
  loader.load(
    modelo('cenario.glb'),
    (g) => {
      prepararGLTF(g.scene);
      // chão, ruas e calçadas só recebem sombra
      g.scene.traverse((o) => { if (/^(chao|calcada|asfalto|bloquete|faixa|grama|granito|trilho)/.test(o.name)) o.castShadow = false; });
      scene.add(g.scene);
      tela.pronto('cenario');
    },
    (e) => tela.progresso('cenario', e),
    (e) => tela.falhou('cenario', e),
  );
}

/** placa em pé, num poste, pra lugares sem fachada própria (loja, terreiro, delegacia) */
function placaDePoste(texto: string, bg: string, fg: string, p0: Ponto, mapa?: Mapa): void {
  // nunca no meio da rua nem dentro de prédio: puxa pra calçada livre mais perto
  const p = mapa && (mapa.naPista(p0.x, p0.z) || mapa.bloqueado(p0.x, p0.z, 0.6)) ? { ...p0, ...mapa.livreNaCalcada(p0.x, p0.z) } : p0;
  mapa?.obstaculos.push({ x: p.x, z: p.z, r: 0.15 });
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 8), mat(0x1f2a36));
  poste.position.set(p.x, 1.5, p.z); poste.castShadow = true; scene.add(poste);
  const ry = p.ry ?? 0;
  sign(texto, 2.6, 0.6, bg, fg, p.x, 3, p.z, ry);
  sign(texto, 2.6, 0.6, bg, fg, p.x, 3, p.z, ry + Math.PI);
}

export function montarCenario(lugares: Lugares, mapa?: Mapa): Cenario {
  // Baía de Guanabara (abaixo do cais)
  const marM = new THREE.MeshPhongMaterial({ color: 0x2a7fb5, shininess: 90, specular: 0x99ccee });
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), marM);
  // abaixo do fundo do fosso do Chafariz (-1,7 m); o muro do cais desce até -2,5 m
  mar.rotation.x = -Math.PI / 2; mar.position.y = -1.9; mar.receiveShadow = true; scene.add(mar);

  for (const p of lugares.placas) sign(p.texto, p.w, p.h, p.bg, p.fg, p.x, p.y, p.z, p.ry);
  const c = lugares.casos;
  placaDePoste('LOJA', '#e9c46a', '#13233a', { ...c.ouvidor, x: c.ouvidor.x + 1.5 }, mapa);
  placaDePoste('TERREIRO', '#ffffff', '#8a3a8a', { ...c.comercio, x: c.comercio.x + 1.5 }, mapa);
  placaDePoste('DELEGACIA', '#223355', '#ffffff', { ...c.assembleia, x: c.assembleia.x + 1.5 }, mapa);

  // barca indo e vindo em frente à estação
  const barca = new THREE.Group();
  const casco = new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, 30), mat(0xffffff)); casco.position.y = 0.6;
  const cabine = new THREE.Mesh(new THREE.BoxGeometry(7.4, 2.4, 20), mat(0x1c6aa3)); cabine.position.y = 3;
  const teto = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.3, 21), mat(0xffffff)); teto.position.y = 4.35;
  barca.add(casco, cabine, teto);
  barca.traverse((o) => { o.castShadow = true; });
  scene.add(barca);
  const b = lugares.barcas, fr = b.ry ?? 0;
  const cais = new THREE.Vector3(b.x - Math.sin(fr) * 35, 0, b.z - Math.cos(fr) * 35);   // atrás da estação, na água
  const largo = new THREE.Vector3(Math.sin(fr) * -1, 0, Math.cos(fr) * -1);

  // nuvens
  const nuvemM = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777 });
  const nuvens: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(5 + Math.random() * 4, 8, 6), nuvemM);
      s.position.set(k * 6, Math.random() * 2, Math.random() * 4); g.add(s);
    }
    g.position.set(-600 + Math.random() * 1200, 110 + Math.random() * 30, -600 + Math.random() * 1200);   // nuvens cobrem o mapa todo (raio 560)
    scene.add(g); nuvens.push(g);
  }

  return {
    atualizar(t, dt) {
      // a barca sai do cais, vai até 220 m e volta
      const ida = (Math.sin(t * 0.05) + 1) / 2;
      barca.position.copy(cais).addScaledVector(largo, 40 + ida * 180);
      barca.rotation.y = Math.atan2(largo.x, largo.z);
      marM.color.setHSL(0.57, 0.62, 0.43 + Math.sin(t * 0.8) * 0.02);
      for (const n of nuvens) { n.position.x += dt * 2.5; if (n.position.x > 380) n.position.x = -380; }
    },
  };
}
