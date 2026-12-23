<script lang="ts">
  // "+" das abas da ficha (Y14): cria uma linha nova vazia na própria lista (aoCriar); a seta ao lado abre a biblioteca
  // de homebrew (A5) para trazer algo já salvo (aoUsar).
  import Plus from 'lucide-svelte/icons/plus';
  import ChevronDown from 'lucide-svelte/icons/chevron-down';
  import { abrirHomebrew } from '../homebrew/editor';
  import { rotuloTipo, type EntradaHb, type TipoHb } from '../homebrew/modelo';

  let { tipo, aoCriar, aoUsar, rotulo = '' }: { tipo: TipoHb; aoCriar: (t: TipoHb) => void; aoUsar: (e: EntradaHb) => void; rotulo?: string } = $props();
  const nome = $derived(rotuloTipo(tipo).toLowerCase());
  async function daBiblioteca() {
    const e = await abrirHomebrew({ tipo, escolher: true });
    if (e) aoUsar(e);
  }
</script>

<span class="hb-grupo">
  <button type="button" class="hb-mais" title="Criar {nome} novo na ficha" aria-label={rotulo || `Adicionar ${nome} novo`} onclick={() => aoCriar(tipo)}><Plus size={14} /></button><button type="button" class="hb-mais seta" title="Da biblioteca…" aria-label="Da biblioteca de homebrew: {nome}" onclick={daBiblioteca}><ChevronDown size={12} /></button>
</span>

<style>
  /* vive dentro da ficha: cores da ficha (--f-*), com as do app de reserva; a cor das telas do app não muda o fundo dela */
  .hb-grupo { display: inline-flex; }
  .hb-mais { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--f-linha, var(--borda)); border-radius: var(--raio); background: none; color: var(--f-texto, var(--texto)); cursor: pointer; }
  .hb-mais.seta { width: 18px; margin-left: -1px; border-top-left-radius: 0; border-bottom-left-radius: 0; }
  .hb-mais:not(.seta) { border-top-right-radius: 0; border-bottom-right-radius: 0; }
  .hb-mais:hover { background: var(--f-botao-hover, var(--hover)); color: var(--f-acento, var(--sage)); }
  .hb-mais:focus-visible { outline: 2px solid var(--f-acento, var(--sage)); outline-offset: 2px; }
</style>
