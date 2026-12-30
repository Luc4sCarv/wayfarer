<script lang="ts">
  import Ban from 'lucide-svelte/icons/ban';
  import { definirAtributoPericia, definirBonusPericia } from '../../regras/ficha';
  import { campoNumero } from '../../mesa/campoNumero';
  import { ATRIBUTOS, type AtributoId } from '../../regras/tipos';
  import { rolarTeste } from '../../rolagensFicha';
  import { gastarNoTeste } from '../../regras/usosAtaque';
  import { usarFicha } from '../contexto';
  import { catalogo } from '../../conteudo';

  /** por que não dá para tentar: obrigação do deus, ou o que está ligado (Fúria) */
  const tituloProibida = (de: string) => (Object.values(catalogo.deuses).some((x) => x.nome === de) ? `Proibida: devoto de ${de} não pode tentar` : `Proibida durante ${de}: não dá para tentar`);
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
  function rolar(p: (typeof d.pericias)[number]) {
    if (!p.utilizavel) return;
    const r = rolarTeste(p.nome, p.calculo.total);
    gastarNoTeste(ficha, d, p.id, p.nome);
    emitir(r);
  }
  const bonusDe = (id: string) => ficha.bonusPericia?.[id];
  const ligadoEm = (id: string) => d.interruptores.filter((b) => b.ligado && b.pericias.includes(id));
  function mudarBonus(e: Event, id: string) {
    const caixa = e.currentTarget as HTMLInputElement;
    // apagar o número tira o bônus
    if (!caixa.value.trim()) return definirBonusPericia(ficha, id, 0);
    campoNumero(caixa, bonusDe(id)?.valor ?? 0, (v) => {
      definirBonusPericia(ficha, id, v);
      return ficha.bonusPericia?.[id]?.valor ?? 0;
    });
  }
</script>

<section class="bloco pericias" aria-label="Perícias">
  <div class="cab">
    <h2>Perícias</h2>
    <label class="so"><input type="checkbox" bind:checked={soTreinadas} /> só treinadas</label>
  </div>
  <input type="search" class="busca" placeholder="Buscar perícia" aria-label="Buscar perícia" bind:value={buscaPericia} />
  <div class="per-cab" aria-hidden="true"><span>Perícia</span><span>Atr.</span><span title="Bônus posto à mão, somado no total">Bônus</span><span>Total</span></div>
  <ul class="lista-per">
    {#each periciasVis as p (p.id)}
      <li class="per" class:nao={!p.utilizavel} class:trein={p.treinada} class:dest={DESTAQUE.has(p.id)}>
        <button type="button" class="per-n" aria-disabled={!p.utilizavel} data-conta={contaPericia(p)} onclick={() => rolar(p)}>
          <span class="marca" aria-label={p.treinada ? 'treinada' : 'não treinada'}></span>
          <span class="pn">{p.nome}{#if p.somenteTreinada}<sup title="somente treinada">*</sup>{/if}</span>
          {#if d.poderes.proibidas[p.id]}<span class="proibida" role="img" aria-label="proibida" title={tituloProibida(d.poderes.proibidas[p.id])}><Ban size={11} /></span>{/if}
          {#if ligadoEm(p.id).length}<span class="ligado" title={ligadoEm(p.id).map((b) => `${b.condicao}: ${b.resumo} (${b.fonte})`).join('; ')}>ligado</span>{/if}
        </button>
        <select class="pa-sel" class:alt={p.atributo !== p.atributoPadrao} aria-label="Atributo de {p.nome}" title={p.atributo !== p.atributoPadrao ? `Trocado (o do livro é ${p.atributoPadrao.toUpperCase()})` : 'Atributo do livro'} value={p.atributo} onchange={(e) => definirAtributoPericia(ficha, p.id, e.currentTarget.value as AtributoId, p.atributoPadrao)}>
          {#each ATRIBUTOS as a}<option value={a}>{a.toUpperCase()}</option>{/each}
        </select>
        <input type="number" class="bonus" class:tem={!!bonusDe(p.id)?.valor} aria-label="Bônus em {p.nome}" placeholder="0" value={bonusDe(p.id)?.valor || ''} onchange={(e) => mudarBonus(e, p.id)} />
        <button type="button" class="pt" aria-disabled={!p.utilizavel} aria-label="Rolar {p.nome}" data-conta={contaPericia(p)} onclick={() => rolar(p)}>{p.utilizavel ? sa(p.calculo.total) : '—'}</button>
        {#if bonusDe(p.id)?.valor}
          <input type="text" class="bonus-nome" maxlength="40" aria-label="Nome do bônus em {p.nome}" placeholder="de onde vem (opcional)" value={bonusDe(p.id)?.nome ?? ''} onchange={(e) => definirBonusPericia(ficha, p.id, bonusDe(p.id)!.valor, e.currentTarget.value)} />
        {/if}
        {#if contas}<small class="conta">{p.calculo.texto}{p.fontesTreino.length ? ` [treino: ${p.fontesTreino.join(', ')}]` : ''}</small>{/if}
      </li>
    {/each}
  </ul>
  <p class="mut peq">* somente treinada. Clique no nome ou no total para rolar; o atributo de cada perícia pode ser trocado, e a coluna Bônus soma à mão.</p>
</section>
