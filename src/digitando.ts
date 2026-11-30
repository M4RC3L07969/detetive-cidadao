/** true se a tecla foi digitada num campo de texto (apelido, código da sala): atalhos do jogo não valem */
export const digitando = (e: Event): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};
