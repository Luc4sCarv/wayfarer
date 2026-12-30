<script lang="ts">
  import { NOME_ATRIBUTO, type AtributoId } from '../../regras/tipos';
  import { rolarTeste } from '../../rolagensFicha';
  import { gastarNoTeste } from '../../regras/usosAtaque';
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
  function rolar() {
    const r = rolarTeste(NOME_ATRIBUTO[a], teste.total);
    // o que vale um teste (Força Indomável) desliga depois de rolado
    gastarNoTeste(c.ficha, d, `atributo:${a}`, NOME_ATRIBUTO[a]);
    c.emitir(r);
  }
</script>

<button type="button" class="attr" data-conta={dica} aria-label="{NOME_ATRIBUTO[a]}: rolar teste" onclick={rolar}>
  <span class="rot">{a}</span>
  <b>{sa(d.atributos[a].total)}</b>
  {#if comCondicao}<small class="teste-cond">teste {sa(teste.total)}</small>{/if}
  {#if contas}<small class="conta">{dica}</small>{/if}
</button>
