<script lang="ts">
  import { definirAtributoPericia } from '../../regras/ficha';
  import { ATRIBUTOS, type AtributoId } from '../../regras/tipos';
  import { rolarTeste } from '../../rolagensFicha';
  import { usarFicha } from '../contexto';
  import { sa, casa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  const emitir = c.emitir;
  let soTreinadas = $state(false);
  let buscaPericia = $state('');
  const periciasVis = $derived(
    d.pericias.filter((p) => (!soTreinadas || p.treinada) && casa(p.nome, buscaPericia)),
  );
  const contaPericia = (p: (typeof d.pericias)[number]) =>
    p.utilizavel ? p.calculo.texto + (p.fontesTreino.length ? ` [treino: ${p.fontesTreino.join(', ')}]` : '') : 'Somente treinada: sem treino, não pode ser usada.';
  const DESTAQUE = new Set(['iniciativa', 'fortitude', 'reflexos', 'vontade']);
  const rolar = (p: (typeof d.pericias)[number]) => p.utilizavel && emitir(rolarTeste(p.nome, p.calculo.total));
</script>

<section class="bloco pericias" aria-label="Perícias">
  <div class="cab">
    <h2>Perícias</h2>
    <label class="so"><input type="checkbox" bind:checked={soTreinadas} /> só treinadas</label>
  </div>
  <input type="search" class="busca" placeholder="Buscar perícia" aria-label="Buscar perícia" bind:value={buscaPericia} />
  <div class="per-cab" aria-hidden="true"><span>Perícia</span><span>Atr.</span><span>Total</span></div>
  <ul class="lista-per">
    {#each periciasVis as p (p.id)}
      <li class="per" class:nao={!p.utilizavel} class:trein={p.treinada} class:dest={DESTAQUE.has(p.id)}>
        <button type="button" class="per-n" aria-disabled={!p.utilizavel} data-conta={contaPericia(p)} onclick={() => rolar(p)}>
          <span class="marca" aria-label={p.treinada ? 'treinada' : 'não treinada'}></span>
          <span class="pn">{p.nome}{#if p.somenteTreinada}<sup title="somente treinada">*</sup>{/if}</span>
        </button>
        <select class="pa-sel" class:alt={p.atributo !== p.atributoPadrao} aria-label="Atributo de {p.nome}" title={p.atributo !== p.atributoPadrao ? `Trocado (o do livro é ${p.atributoPadrao.toUpperCase()})` : 'Atributo do livro'} value={p.atributo} onchange={(e) => definirAtributoPericia(ficha, p.id, e.currentTarget.value as AtributoId, p.atributoPadrao)}>
          {#each ATRIBUTOS as a}<option value={a}>{a.toUpperCase()}</option>{/each}
        </select>
        <button type="button" class="pt" aria-disabled={!p.utilizavel} aria-label="Rolar {p.nome}" data-conta={contaPericia(p)} onclick={() => rolar(p)}>{p.utilizavel ? sa(p.calculo.total) : '—'}</button>
        {#if contas}<small class="conta">{p.calculo.texto}{p.fontesTreino.length ? ` [treino: ${p.fontesTreino.join(', ')}]` : ''}</small>{/if}
      </li>
    {/each}
  </ul>
  <p class="mut peq">* somente treinada. Clique no nome ou no total para rolar; o atributo de cada perícia pode ser trocado.</p>
</section>
