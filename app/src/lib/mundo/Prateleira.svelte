<script lang="ts">
  // O lado direito da Biblioteca quando nenhuma entrada está aberta: todas as pastas, ou o que há numa delas.
  import { ArrowLeft, Plus } from 'lucide-svelte';
  import { PASTAS_PRONTAS, coisasDe, tiposEmUso, type Coisa } from './coisas';
  import GradeDeCoisas from './GradeDeCoisas.svelte';
  import { ICONES_DE_COISA } from './iconesDeCoisa';
  import IconeTipo from './IconeTipo.svelte';
  import type { Oficina } from './oficina.svelte';

  let { oficina, pasta, onpasta, onabrir, oncriar }: {
    oficina: Oficina;
    /** null = todas; 'mapa'...; 'e:personagem' = as entradas de um tipo */
    pasta: string | null;
    onpasta: (p: string | null) => void;
    onabrir: (c: Coisa) => void;
    /** 'mapa'...; 'e:personagem'; 'e:' = uma entrada qualquer */
    oncriar: (p: string) => void;
  } = $props();

  const tipos = $derived(tiposEmUso(oficina));
  const pronta = $derived(PASTAS_PRONTAS.find((p) => p.tipo === pasta));
  const tipo = $derived(pasta?.startsWith('e:') ? tipos.find((t) => `e:${t.id}` === pasta) : undefined);
  const coisas = $derived(pronta ? coisasDe(oficina, pronta.tipo) : tipo ? coisasDe(oficina, 'entrada').filter((c) => c.entrada === tipo.id) : []);
</script>

<div class="prateleira">
  {#if pronta || tipo}
    <header>
      <button type="button" class="mu-b ico solto" aria-label="Todas as pastas" title="Todas as pastas" onclick={() => onpasta(null)}><ArrowLeft size={16} /></button>
      <h2>{pronta?.nome ?? tipo!.nome}</h2><small>{coisas.length}</small>
      {#if pronta?.tipo !== 'visao'}<button type="button" class="mu-b novo" onclick={() => oncriar(pasta!)}><Plus size={14} /> Criar</button>{/if}
    </header>
    {#if coisas.length}<GradeDeCoisas {oficina} {coisas} onclicar={onabrir} />
    {:else}<p class="mu-vazio">Nada aqui ainda. O que você criar aparece nesta pasta sozinho.</p>{/if}
  {:else}
    <header><h2>Tudo do mundo</h2></header>
    <p class="mu-vazio">{oficina.vivas.length ? 'Escolha uma pasta, uma entrada na lista, ou crie uma nova.' : 'A Biblioteca guarda personagens, lugares, itens e o que mais o mundo tiver.'}</p>
    <div class="pastas">
      {#each PASTAS_PRONTAS as p (p.tipo)}
        {@const Icone = ICONES_DE_COISA[p.tipo]}
        <button type="button" onclick={() => onpasta(p.tipo)}><Icone size={20} /><strong>{p.nome}</strong><small>{coisasDe(oficina, p.tipo).length}</small></button>
      {/each}
      {#each tipos as t (t.id)}
        <button type="button" onclick={() => onpasta(`e:${t.id}`)}><IconeTipo tipo={t.id} tamanho={20} /><strong>{t.nome}</strong><small>{oficina.vivas.filter((e) => e.tipo === t.id).length}</small></button>
      {/each}
    </div>
    <button type="button" class="mu-b pri novo" onclick={() => oncriar('e:')}><Plus size={14} /> Criar uma entrada</button>
  {/if}
</div>

<style>
  .prateleira { display: flex; flex-direction: column; gap: 14px; padding: 22px 26px 40px; }
  header { display: flex; align-items: center; gap: 10px; }
  header .novo { margin-left: auto; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  small { color: var(--muted); font-size: 12px; }
  p { margin: 0; }
  .pastas { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .pastas button { display: flex; align-items: center; gap: 10px; padding: 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; box-shadow: var(--elev-1); }
  .pastas button:hover { background: var(--hover); border-color: var(--sage); }
  .pastas strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .pastas :global(svg) { flex: none; color: var(--sage); }
  .prateleira > .novo { align-self: flex-start; }
</style>
