<script lang="ts">
  // As escolhas que as habilidades e os poderes deste passo pedem (linhagem do feiticeiro, magia do qareen, poder da origem).
  import EscolhasPoder from '../ficha/blocos/EscolhasPoder.svelte';
  import { escolhasDoPasso } from '../regras/escolhasDePoder';
  import type { Passo } from '../regras/tipos';
  import { usarAssist } from './contexto';

  let { passo, titulo, exceto = [] }: { passo: Passo; titulo: string; exceto?: string[] } = $props();
  const c = usarAssist();
  const lista = $derived((void c.magiasCarregadas, escolhasDoPasso(c.an.d, passo).filter((e) => !exceto.includes(e.chave))));
  const faltam = $derived(lista.filter((e) => !e.valor).length);
</script>

{#if lista.length}
  <h3>{titulo}{faltam ? `: falta escolher ${faltam}` : ''}</h3>
  <EscolhasPoder ficha={c.an.ficha} d={c.an.d} cat={c.cat} {lista} legenda="Escolha" comTexto mudar={(fn) => c.alterar(fn)} />
{/if}
