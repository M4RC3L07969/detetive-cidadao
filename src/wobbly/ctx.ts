// Contexto compartilhado pelos módulos da "pegada Wobbly Life": o que eles precisam do jogo, sem importar o jogo inteiro.
import type * as THREE from 'three';
import type { Mapa } from '../mapa';
import type { Marvin } from '../personagens';
import type { Controles } from '../controles';
import type { Som } from '../som';
import type { Progresso } from '../progresso';
import type { Pedestres } from '../pedestres';
import type { Transito } from '../transito';

export interface Ctx {
  mapa: Mapa;
  marvin: Marvin;
  heroi: THREE.Group;
  ctl: Controles;
  som: Som;
  progresso: Progresso;
  pedestres: Pedestres;
  transito: Transito;
  /** aviso pequeno (feed do lado do painel) e aviso grande no meio da tela */
  notinha: (msg: string, cor?: string) => void;
  avisar: (msg: string, cor?: string) => void;
  /** balão de fala embaixo da tela (com voz inventada) */
  falar: (quem: string, fala: string, tom?: number) => void;
  dentro: () => boolean;
  sala: () => string | null;
  /** jogo rodando (começou e não está pausado) */
  ativo: () => boolean;
  /** XP da partida */
  ganharXp: (xp: number) => void;
  /** registra contagem nas missões diárias */
  diaria: (tipo: import('../diarias').EventoDiaria, n?: number) => void;
}

/** ação que aparece no botão de interagir (E) quando o Marvin está perto */
export interface Interacao { rotulo: string; fazer: () => void; dist: number }

/** número pseudo-aleatório com semente (mesmo mapa = mesmos lugares em toda partida) */
export function semente(s: number): () => number {
  let x = Math.abs(Math.floor(s)) % 233280 || 1;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
}

export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
