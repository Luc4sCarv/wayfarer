<script lang="ts">
  import type { Snippet } from 'svelte';
  import MessageSquare from 'lucide-svelte/icons/message-square';
  import Wand2 from 'lucide-svelte/icons/wand-2';

  // Cartão recolhível. O conteúdo só entra no DOM quando está aberto (listas grandes não pesam).
  let { titulo, sigla = '', etiqueta = '', resumo = '', aberto = $bindable(), onchat, onlancar, children }: {
    titulo: string;
    /** o livro de onde veio (só com mais de um valendo) */
    sigla?: string;
    etiqueta?: string;
    resumo?: string;
    aberto?: boolean | undefined;
    /** botão no cabeçalho que manda o conteúdo ao chat da mesa (sem abrir o cartão) */
    onchat?: () => void;
    /** magia com automação: botão que abre o lançamento na janela da mesa */
    onlancar?: () => void;
    children: Snippet;
  } = $props();
</script>

<details class="cartao" bind:open={aberto}>
  <summary class:lancavel={!!onlancar}>
    <span class="t">{titulo}</span>
    {#if sigla}<span class="sigla-livro">{sigla}</span>{/if}
    {#if etiqueta}<span class="etq">{etiqueta}</span>{/if}
    {#if resumo}<span class="res" title={onlancar ? resumo : undefined}>{resumo}</span>{/if}
    {#if onlancar}<button type="button" class="ao-chat lancar" class:solto={!resumo} title="Lançar na mesa" aria-label="Lançar {titulo}" onclick={(e) => { e.preventDefault(); e.stopPropagation(); onlancar(); }}><Wand2 size={13} /></button>{/if}
    {#if onchat}<button type="button" class="ao-chat" class:solto={!resumo} title="Mandar ao chat" aria-label="Mandar {titulo} ao chat" onclick={(e) => { e.preventDefault(); e.stopPropagation(); onchat(); }}><MessageSquare size={13} /></button>{/if}
  </summary>
  {#if aberto}<div class="cx">{@render children()}</div>{/if}
</details>

<style>
  .cartao { background: var(--f-bloco); border: 1px solid var(--f-linha); border-radius: var(--f-raio); }
  summary { display: flex; align-items: baseline; gap: 6px; padding: 3px 8px 3px 22px; cursor: pointer; list-style: none; position: relative; min-height: 26px; align-items: center; }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: ''; position: absolute; left: 9px; top: 10px; width: 5px; height: 5px; border-right: 1.5px solid var(--f-muted); border-bottom: 1.5px solid var(--f-muted); transform: rotate(-45deg); transition: transform 0.12s ease; }
  details[open] > summary::before { transform: rotate(45deg); top: 8px; }
  summary:hover { background: var(--f-zebra); }
  summary:focus-visible { outline: 2px solid var(--f-acento); outline-offset: -2px; border-radius: var(--f-raio); }
  .t { font-weight: 600; font-size: 13px; min-width: 0; overflow-wrap: anywhere; }
  .etq { flex: none; font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-acento); border: 1px solid var(--f-acento); border-radius: var(--f-raio); padding: 0 5px; }
  .res { margin-left: auto; font-size: 12px; color: var(--f-muted); text-align: right; font-variant-numeric: tabular-nums; }
  /* com o botão Lançar o nome vem primeiro: o resumo encolhe (e corta) antes dele */
  .lancavel .t { flex: 0 0 auto; max-width: 70%; }
  .lancavel .res { flex: 1 1 0; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ao-chat { flex: none; display: grid; place-items: center; width: 24px; height: 22px; padding: 0; border: 0; border-radius: var(--f-raio); background: none; color: var(--f-muted); cursor: pointer; }
  .ao-chat.solto { margin-left: auto; }
  .ao-chat:hover { color: var(--f-acento); background: var(--f-zebra); }
  .cx { padding: 2px 8px 6px; font-size: 13px; line-height: 1.35; border-top: 1px solid var(--f-linha-suave); }
</style>
