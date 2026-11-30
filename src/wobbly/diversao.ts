// Foto com pose engraçada (vai pro Álbum) e corrida improvisada (marca a chegada, volta e corre contra o relógio).
import * as THREE from 'three';
import { canvas, scene } from '../motor';
import type { GestoId } from '../gestos';
import type { Ctx } from './ctx';

const CHAVE_FOTOS = 'dc_fotos';
export function lerFotos(): string[] { try { return JSON.parse(localStorage.getItem(CHAVE_FOTOS) ?? '[]') as string[]; } catch { return []; } }

export class Diversao {
  private querFoto = false;
  private flash: HTMLDivElement;
  // corrida
  private chegada: THREE.Group | null = null;
  private correndo = false;
  private cronometro = 0;
  private contagem = 0;
  private hud: HTMLDivElement;

  constructor(private c: Ctx, private gesto: (id: GestoId) => void) {
    this.flash = document.createElement('div');
    Object.assign(this.flash.style, { position: 'fixed', inset: '0', background: '#fff', opacity: '0', pointerEvents: 'none', transition: 'opacity .35s', zIndex: '40' });
    document.body.append(this.flash);
    this.hud = document.createElement('div'); this.hud.hidden = true;
    Object.assign(this.hud.style, { position: 'fixed', left: '50%', top: '108px', transform: 'translateX(-50%)', zIndex: '15', background: 'rgba(255,107,53,.95)', color: '#fff', padding: '6px 14px', borderRadius: '14px', font: '800 16px Inter, sans-serif', pointerEvents: 'none' });
    document.body.append(this.hud);
  }

  get melhorTempo(): number | null { return this.c.progresso.extra<number | null>('corrida', null); }

  /** 📸: o Marvin faz uma pose, a tela pisca e a foto vai pro Álbum */
  foto(): void {
    if (!this.c.ativo()) return;
    const poses: GestoId[] = ['acenar', 'dancar', 'sim'];
    if (this.c.marvin.noChao) this.gesto(poses[Math.floor(Math.random() * poses.length)]!);
    setTimeout(() => { this.querFoto = true; }, 450);
  }
  /** foto automática do tombo (o "replay" vai pro Álbum), no meio da queda */
  private legenda: string | null = null;
  fotoTombo(nota: number, frase: string): void {
    setTimeout(() => { this.legenda = `💥 ${frase} · nota ${nota.toFixed(1)}`; this.querFoto = true; }, 350);
  }
  /** chamado logo depois do render (o buffer ainda tem a imagem) */
  depoisDoRender(): void {
    if (!this.querFoto) return;
    this.querFoto = false;
    const w = 360, h = Math.round(w * canvas.height / canvas.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d')!; g.drawImage(canvas, 0, 0, w, h);
    g.fillStyle = 'rgba(19,35,58,.75)'; g.fillRect(0, h - 22, w, 22); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif';
    g.fillText(`Detetive Cidadão · ${new Date().toLocaleDateString('pt-BR')}`, 8, h - 7);
    if (this.legenda) {   // replay do tombo: faixa de cima com a nota
      g.fillStyle = 'rgba(214,40,40,.85)'; g.fillRect(0, 0, w, 24); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText(this.legenda, 8, 17);
      this.legenda = null;
    }
    const fotos = [cv.toDataURL('image/jpeg', 0.7), ...lerFotos()].slice(0, 8);
    try { localStorage.setItem(CHAVE_FOTOS, JSON.stringify(fotos)); } catch { /* cheio */ }
    this.flash.style.transition = 'none'; this.flash.style.opacity = '0.9';
    requestAnimationFrame(() => { this.flash.style.transition = 'opacity .5s'; this.flash.style.opacity = '0'; });
    this.c.som.plim(); this.c.diaria('foto');
    this.c.notinha('📸 Foto salva no app 📷 Câmera do celular!', 'var(--ok)');
  }

  /** 🏁: 1º toque marca a chegada aqui; 2º toque (longe) larga a corrida; durante a corrida, cancela */
  bandeira(): void {
    if (!this.c.ativo() || this.c.dentro()) return;
    const h = this.c.heroi.position;
    if (this.correndo || this.contagem > 0) { this.correndo = false; this.contagem = 0; this.hud.hidden = true; this.c.notinha('🏁 Corrida cancelada', 'var(--ink)'); return; }
    if (!this.chegada) {
      this.chegada = linhaDeChegada(); this.chegada.position.set(h.x, this.c.mapa.alturaChao(h.x, h.z), h.z); this.chegada.rotation.y = this.c.heroi.rotation.y; scene.add(this.chegada);
      this.c.notinha('🏁 Chegada marcada! Afaste-se e aperte 🏁 (B) de novo pra largar', 'var(--ok)');
      return;
    }
    const d = Math.hypot(this.chegada.position.x - h.x, this.chegada.position.z - h.z);
    if (d < 25) { this.chegada.removeFromParent(); this.chegada = null; this.c.notinha('🏁 Chegada removida (fique a mais de 25 m pra largar)', 'var(--ink)'); return; }
    this.contagem = 3.99; this.hud.hidden = false;
  }

  atualizar(dt: number, t: number): void {
    if (this.chegada) (this.chegada.getObjectByName('faixa') as THREE.Mesh).position.y = 2.2 + Math.sin(t * 3) * 0.05;
    if (this.contagem > 0) {
      const antes = Math.ceil(this.contagem); this.contagem -= dt; const agora = Math.ceil(this.contagem);
      this.hud.textContent = agora > 0 ? `🏁 ${agora}…` : '🏁 VAI!';
      if (agora !== antes) this.c.som.boing(0.2);
      if (this.contagem <= 0) { this.correndo = true; this.cronometro = 0; }
      return;
    }
    if (!this.correndo || !this.chegada) return;
    this.cronometro += dt;
    const h = this.c.heroi.position, d = Math.hypot(this.chegada.position.x - h.x, this.chegada.position.z - h.z);
    this.hud.textContent = `🏁 ${this.cronometro.toFixed(1)} s · faltam ${Math.round(d)} m`;
    if (d < 3) {
      this.correndo = false; this.hud.hidden = true;
      const melhor = this.melhorTempo, recorde = melhor === null || this.cronometro < melhor;
      if (recorde) this.c.progresso.guardarExtra('corrida', Math.round(this.cronometro * 10) / 10);
      const moedas = Math.max(2, Math.min(10, Math.round(d + 60 / Math.max(5, this.cronometro))));
      this.c.progresso.ganhar(moedas); this.c.marvin.comemorar(); this.c.som.plim(); this.c.diaria('corrida');
      this.c.avisar(`🏁 Chegou em ${this.cronometro.toFixed(1)} s${recorde ? ' · NOVO RECORDE!' : ''} · +R$ ${moedas}`, recorde ? '#b8860b' : 'var(--ok)');
    }
  }
  /** pro minimapa: a chegada durante a corrida */
  alvo(): { x: number; z: number } | null { return this.correndo && this.chegada ? { x: this.chegada.position.x, z: this.chegada.position.z } : null; }
}

function linhaDeChegada(): THREE.Group {
  const g = new THREE.Group(), poste = new THREE.MeshStandardMaterial({ color: 0x13233a });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), poste); p.position.set(s * 2.2, 1.3, 0); p.castShadow = true; g.add(p); }
  const tex = document.createElement('canvas'); tex.width = 128; tex.height = 32; const x = tex.getContext('2d')!;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(tex); t.magFilter = THREE.NearestFilter;
  const faixa = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.5), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); faixa.name = 'faixa'; faixa.position.y = 2.2; g.add(faixa);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.5), new THREE.MeshBasicMaterial({ map: t })); chao.rotation.x = -Math.PI / 2; chao.position.y = 0.03; g.add(chao);
  return g;
}
