<script lang="ts">
  // "Qual relação": as guardadas pela pessoa, as de família e as outras; ou uma nova, que pode ficar guardada para usar de novo.
  import { CORES_ETIQUETA, LIMITES_RELACOES, TRACOS_DE_RELACAO, type RelacaoSalva, type TracoDeRelacao } from './modelo';
  import { PROPRIA, opcoesDeRelacao, pedidoDaOpcao, type Pedido } from './relacoes';

  let { meus = [], onguardar, foco = false, escolha = $bindable(''), pronto = $bindable(false), frase = $bindable('…') }: {
    meus?: readonly RelacaoSalva[];
    /** sem isto, a relação nova vale só para esta ligação */
    onguardar?: (r: Omit<RelacaoSalva, 'id'>) => RelacaoSalva;
    foco?: boolean;
    escolha?: string;
    pronto?: boolean;
    /** como a escolhida se lê ("X <frase> Y") */
    frase?: string;
  } = $props();

  let rotulo = $state('');
  let inverso = $state('');
  let guardar = $state(true);
  let cor = $state(4);
  let traco = $state<TracoDeRelacao>('cheia');
  const opcoes = $derived(opcoesDeRelacao(meus));
  const minhas = $derived(opcoes.filter((o) => o.minha));
  $effect(() => {
    pronto = !!escolha && (escolha !== PROPRIA || !!rotulo.trim());
    frase = escolha === PROPRIA ? rotulo.trim() || '…' : (opcoes.find((o) => o.valor === escolha)?.rotulo ?? '…');
  });

  /** O pedido do que está escolhido. A relação nova é guardada agora, se a pessoa deixou marcado. */
  export function pedido(): Pedido | null {
    if (!escolha) return null;
    if (escolha !== PROPRIA) return pedidoDaOpcao(escolha, meus);
    if (!rotulo.trim()) return null;
    if (!onguardar || !guardar) return { tipo: PROPRIA, rotulo, inverso };
    const r = onguardar({ de: rotulo, inverso, cor, traco });
    return { tipo: r.id, rotulo: r.de, inverso: r.inverso };
  }
  const focar = (el: HTMLSelectElement) => { if (foco) el.focus(); };
</script>

<select aria-label="Qual relação" bind:value={escolha} use:focar>
  <option value="" disabled>Escolha a relação…</option>
  {#if minhas.length}<optgroup label="Suas relações">{#each minhas as o (o.valor)}<option value={o.valor}>{o.rotulo}</option>{/each}</optgroup>{/if}
  <optgroup label="Família">{#each opcoes.filter((o) => o.familia) as o (o.valor)}<option value={o.valor}>{o.rotulo}</option>{/each}</optgroup>
  <optgroup label="Outras">{#each opcoes.filter((o) => !o.familia && !o.minha) as o (o.valor)}<option value={o.valor}>{o.rotulo}</option>{/each}</optgroup>
  <option value={PROPRIA}>Criar uma relação…</option>
</select>
{#if escolha === PROPRIA}
  <input type="text" maxlength={LIMITES_RELACOES.nome} aria-label="Nome da relação" placeholder="Ex.: deve dinheiro a" bind:value={rotulo} />
  <input type="text" maxlength={LIMITES_RELACOES.nome} aria-label="Nome visto do outro lado" placeholder="Visto do outro lado (ex.: cobra)" bind:value={inverso} />
  {#if onguardar}
    <label class="guardar"><input type="checkbox" bind:checked={guardar} /> Guardar para usar de novo</label>
    {#if guardar}
      <span class="visual">
        {#each CORES_ETIQUETA as c, i (c)}<button type="button" class="cor" style:background={c} aria-label={`Cor ${i + 1} da relação`} aria-pressed={cor === i} onclick={() => (cor = i)}></button>{/each}
        <select aria-label="Traço da relação" bind:value={traco}>{#each TRACOS_DE_RELACAO as [id, nome] (id)}<option value={id}>{nome}</option>{/each}</select>
      </span>
    {/if}
  {/if}
{/if}

<style>
  .guardar { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .visual { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
  .cor { width: 18px; height: 18px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-circ); cursor: pointer; }
  .cor[aria-pressed='true'] { outline: 2px solid var(--texto); outline-offset: 1px; }
  .visual select { flex: 1 1 110px; }
</style>
