// Som curto de "nova mensagem" gerado na hora (Web Audio): sem arquivo de áudio. Falha em silêncio se o navegador bloquear.
let ctx: AudioContext | null = null;
/** quantas vezes tocou (útil para conferir nos testes) */
export const contagemSom = { n: 0 };

export function tocarSomMensagem(volume = 0.15): void {
  contagemSom.n++;
  try {
    const AC = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return;
    ctx ??= new AC();
    void ctx.resume?.();
    const t = ctx.currentTime;
    for (const [i, f] of [660, 880].entries()) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(volume, t + i * 0.09 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t + i * 0.09);
      o.stop(t + i * 0.09 + 0.18);
    }
  } catch {
    /* sem áudio: tudo bem */
  }
}
