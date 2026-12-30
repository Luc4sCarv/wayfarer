<script lang="ts">
  import { usarFicha } from '../contexto';
  import { setTxt, type CampoTxt } from '../util';
  import EditorDefesas from '../EditorDefesas.svelte';
  import { textoDaFicha } from '../../regras/defesasFicha';
  import type { Defesas } from '../../regras/defesas';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const CAMPOS_DEFESA: [CampoTxt, string][] = [
    ['resistencias', 'Resistências'],
    ['reducaoDano', 'Redução de dano'],
    ['imunidades', 'Imunidades'],
    ['vulnerabilidades', 'Vulnerabilidades'],
  ];
  const doTexto = $derived(textoDaFicha(ficha));
  function mudarDefesas(def: Defesas | undefined) {
    if (def) ficha.defesas = def;
    else delete ficha.defesas;
  }
  const defesasAuto = $derived(d.notasRaca.filter((n) => /^(imunidade|redução de dano)/i.test(n)));
  // o que os poderes, a origem e a raça dão pela conta (F2b)
  const dosPoderes = $derived([
    ...d.poderes.rd.map((x) => `redução de dano ${x.valor}${x.dano ? ` (${x.dano})` : ''}: ${x.fonte}`),
    ...d.poderes.imunidades.map((x) => `imunidade a ${x.alvo}: ${x.fonte}`),
  ]);
</script>

<section class="bloco">
  <h2>Defesas</h2>
  {#each CAMPOS_DEFESA as [campo, rotulo]}
    <label class="campo"><span class="rot">{rotulo}</span><input type="text" value={ficha[campo] ?? ''} oninput={(e) => setTxt(ficha, campo, e)} /></label>
  {/each}
  <EditorDefesas defesas={ficha.defesas} {doTexto} onmudar={mudarDefesas} />
  {#if defesasAuto.length}
    <p class="rot auto-t">Da raça</p>
    <ul class="auto">{#each defesasAuto as n}<li>{n}</li>{/each}</ul>
  {/if}
  {#if dosPoderes.length}
    <p class="rot auto-t">Dos poderes</p>
    <ul class="auto" data-testid="defesas-poderes">{#each dosPoderes as n}<li>{n}</li>{/each}</ul>
  {/if}
</section>
