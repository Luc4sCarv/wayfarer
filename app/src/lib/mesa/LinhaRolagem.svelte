<script lang="ts">
  // Rolagem no chat: um quadrado (meia largura) com o formato do dado e o resultado. A conta inteira aparece ao passar o
  // mouse (ou ao focar com o teclado) em cima do dado. Ataque: dois quadrados lado a lado (teste e dano).
  // O cartão grande (CardSimples/CardAtaque) fica só para crítico e falha crítica.
  import IconeDado from './IconeDado.svelte';
  import ParesDados from './ParesDados.svelte';
  import { partesDetalhe, type Rolagem } from '../dados';

  type Estado = 'normal' | 'critico' | 'falha';
  let { autor, rotulo, rolagem, estado = 'normal', etiqueta = '', dano = null, tipoDano = '' }: {
    autor: string;
    rotulo: string;
    rolagem: Rolagem;
    /** destaque do primeiro d20 */
    estado?: Estado;
    etiqueta?: string;
    /** ataque: o dano ao lado */
    dano?: Rolagem | null;
    tipoDano?: string;
  } = $props();

  type Forma = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100' | 'fudge';
  function formaDe(r: Rolagem): Forma {
    const t = r.termos.find((x) => x.tipo === 'dados');
    if (!t || t.tipo !== 'dados') return 'd6';
    if (t.fudge) return 'fudge';
    return [4, 6, 8, 10, 12, 20, 100].includes(t.faces) ? (`d${t.faces}` as Forma) : 'd6';
  }
  /** "(18)+5" -> "[18] + 5": dado entre colchetes, sinais com espaço */
  function conta(r: Rolagem): string {
    return partesDetalhe(r)
      .map((p) => (p.t === 'dado' ? `[${p.valor}]` : p.texto.replace('(', '').replace(')', '').replace(/^([+-])/, ' $1 ')))
      .join('');
  }
</script>

{#snippet quadro(r: Rolagem, nome: string, sobre: string)}
  <button type="button" class="dado" aria-label="{nome} {r.total}: {r.expressao}, {conta(r)}">
    <span class="forma"><IconeDado tipo={formaDe(r)} size={76} contorno /><b class="total">{r.total}</b></span>
    <span class="sob">{sobre}</span>
    <ParesDados rolagem={r} />
    <span class="conta" role="tooltip"><span class="exp">{r.expressao}</span><span class="det">{conta(r)} = {r.total}</span></span>
  </button>
{/snippet}

<div class="lin" class:par={!!dano} class:critico={estado === 'critico'} class:falha={estado === 'falha'}>
  <span class="cab"><strong>{autor}</strong> · {rotulo}{#if etiqueta} · <em>{etiqueta}</em>{/if}</span>
  <div class="dados">
    {@render quadro(rolagem, 'Resultado', dano ? 'Ataque' : rolagem.expressao)}
    {#if dano}{@render quadro(dano, 'Dano', tipoDano ? `Dano (${tipoDano})` : 'Dano')}{/if}
  </div>
</div>

<style>
  .lin { display: flex; flex-direction: column; gap: 4px; width: 50%; min-width: 130px; padding: 5px 6px 6px; border: 1px solid var(--borda); background: var(--painel); border-radius: var(--raio); font-size: 12.5px; box-sizing: border-box; }
  .lin.par { width: 100%; }
  .cab { color: var(--muted); font-size: 11.5px; overflow-wrap: anywhere; }
  .cab strong { color: var(--texto-2); font-weight: 600; }
  .cab em { font-style: normal; color: var(--aviso); }
  .dados { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; }
  .dado { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; padding: 2px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto-2); font: inherit; cursor: help; }
  .dado:active:not(:disabled) { transform: none; }
  .forma { position: relative; display: grid; place-items: center; width: 76px; height: 76px; }
  .forma :global(svg) { position: absolute; inset: 0; }
  .forma :global(.fora) { fill: var(--superf-2); }
  .total { position: relative; font-size: 21px; font-variant-numeric: tabular-nums; color: var(--texto-forte); }
  .critico .total { color: var(--ok, #6f9e7a); }
  .falha .total { color: var(--ruim, #b24a4a); }
  .sob { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: 11px; }
  /* a conta cobre o próprio dado (e cresce para cima): nunca fica cortada pela borda do chat */
  .conta { display: none; position: absolute; z-index: 5; left: 0; bottom: 0; box-sizing: border-box; min-width: 100%; width: max-content; max-width: 220px; min-height: 100%; flex-direction: column; justify-content: center; gap: 3px; padding: 6px 8px; background: var(--menu); border: 1px solid var(--borda-forte); border-radius: var(--raio-p); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35); color: var(--texto); font-size: 12px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; white-space: normal; }
  .dado + .dado .conta { left: auto; right: 0; }
  .dado:hover .conta, .dado:focus-visible .conta { display: flex; }
  .exp { color: var(--muted); }
</style>
