<script lang="ts">
  import { NOME_ATRIBUTO, type AtributoId } from '../../regras/tipos';
  import { rolarTeste } from '../../rolagensFicha';
  import { usarFicha } from '../contexto';
  import { sa } from '../util';

  let { a }: { a: AtributoId } = $props();
  const c = usarFicha();
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  // condição não muda o atributo, muda o teste dele
  const teste = $derived(d.testesAtributo[a]);
  const comCondicao = $derived(teste.total !== d.atributos[a].total);
  const dica = $derived(comCondicao ? `${d.atributos[a].texto}. ${teste.texto}` : d.atributos[a].texto);
</script>

<button type="button" class="attr" data-conta={dica} aria-label="{NOME_ATRIBUTO[a]}: rolar teste" onclick={() => c.emitir(rolarTeste(NOME_ATRIBUTO[a], teste.total))}>
  <span class="rot">{a}</span>
  <b>{sa(d.atributos[a].total)}</b>
  {#if comCondicao}<small class="teste-cond">teste {sa(teste.total)}</small>{/if}
  {#if contas}<small class="conta">{dica}</small>{/if}
</button>
