<script lang="ts">
  // Lançar na ficha (sem mesa) com o esotérico na mão e um catalisador: a conta aparece antes, e o botão gasta o PM e o
  // catalisador. Só aparece para quem tem um dos dois.
  import { catalogo } from '../../conteudo';
  import { NOME_TIPO_DANO } from '../../regras/defesas';
  import { aplicarMagiaNaFicha } from '../../regras/magiaFicha';
  import { catalisadoresDaFicha, esotericosNaMao } from '../../regras/magias/componentes';
  import { prepararLancamento } from '../../regras/magias/lancamento';
  import { usarNaFicha } from '../../regras/usoItem';
  import { usarFicha } from '../contexto';

  let { magia, oncusto }: { magia: string; oncusto?: (pm: number | undefined) => void } = $props();
  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const tem = $derived(esotericosNaMao(ficha, catalogo).length > 0 || catalisadoresDaFicha(ficha, catalogo).length > 0);
  let esoterico = $state<string | undefined>(undefined);
  let catalisador = $state('');
  let noOutro = $state(false);
  let linhas = $state<string[]>([]);
  let recusa = $state('');
  const l = $derived(tem ? prepararLancamento(ficha, catalogo, magia, {}, 0, d, { ...(esoterico !== undefined ? { esoterico } : {}), ...(catalisador ? { catalisador } : {}) }) : null);
  $effect(() => oncusto?.(l?.custo));
  const resumo = $derived.by(() => {
    if (!l) return '';
    const e = l.preparo.efeito;
    const partes = [`${l.custo} PM`, `CD ${l.conj.cd}`];
    if (e.dano?.length) partes.push(`dano ${e.dano.map((x) => `${x.dados} ${NOME_TIPO_DANO[x.tipo]?.toLowerCase() ?? x.tipo}`).join(' + ')}`);
    if (e.cura) partes.push(`cura ${e.cura.dados}`);
    return partes.join(' · ');
  });
  const escolheQuem = $derived(!!l && !!(l.preparo.efeito.cura || l.preparo.efeito.pv_temp) && l.preparo.efeito.alvos?.tipo !== 'voce');

  function lancar() {
    if (!l) return;
    recusa = l.bloqueios.join(' ');
    if (recusa) return;
    const r = usarNaFicha(l, !noOutro);
    linhas = [...l.conj.notas, ...r.linhas];
    const efeito = r.efeito;
    if (!efeito) return;
    const pv = d.pvMax.total;
    const pm = d.pmMax.total;
    const semCura = !!d.semCuraMagica;
    Object.assign(c.ficha, aplicarMagiaNaFicha(c.ficha, `uso-${Date.now().toString(36)}`, efeito, 0, false, pv, pm, catalogo, semCura).ficha);
    catalisador = '';
  }
</script>

{#if l}
  <div class="componentes" data-testid="componentes-ficha">
    {#if l.esotericos.length}
      <label>Esotérico
        <select aria-label="Esotérico usado" value={l.esoterico} onchange={(e) => (esoterico = e.currentTarget.value)}>
          <option value="">nenhum</option>
          {#each l.esotericos as x (x.chave)}<option value={x.chave}>{x.nome}</option>{/each}
        </select>
      </label>
    {/if}
    {#if l.catalisadores.length}
      <label>Catalisador (gasta 1)
        <select aria-label="Catalisador gasto" bind:value={catalisador}>
          <option value="">nenhum</option>
          {#each l.catalisadores as x (x.chave)}<option value={x.chave}>{x.nome} (x{x.quantidade})</option>{/each}
        </select>
      </label>
    {/if}
    <span class="conta-lanc">{resumo}</span>
    {#if l.conj.notas.length}<span class="mut">{l.conj.notas.join('; ')}</span>{/if}
    {#if escolheQuem}<label class="em-mim"><input type="checkbox" checked={!noOutro} onchange={(e) => (noOutro = !e.currentTarget.checked)} /> em mim</label>{/if}
    <button type="button" class="mini" onclick={lancar}>Lançar ({l.custo} PM)</button>
    {#if recusa}<p class="recusa" role="alert">{recusa}</p>{/if}
    {#if linhas.length}<p role="status">{linhas.join(' ')}</p>{/if}
  </div>
{/if}

<style>
  .componentes { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 4px 0; padding: 4px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); font-size: 12px; }
  label { display: inline-flex; align-items: center; gap: 4px; }
  select { max-width: 180px; font-size: 12px; }
  .conta-lanc { font-variant-numeric: tabular-nums; font-weight: 600; }
  p { flex-basis: 100%; margin: 0; overflow-wrap: anywhere; }
  .recusa { color: var(--f-aviso); }
</style>
