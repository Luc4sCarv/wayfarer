<script lang="ts">
  // Defesas estruturadas (combate), usadas na ficha e na ameaça. Sem elas, vale o que der para interpretar do texto livre.
  import { NOME_TIPO_DANO, TIPOS_DANO, defesasVazias, qualidadeDeTexto, textoDasDefesas, type Defesas, type RD, type TextoInterpretado, type TipoDano } from '../regras/defesas';

  let { defesas, doTexto, onmudar }: {
    defesas: Defesas | undefined;
    doTexto: TextoInterpretado;
    /** undefined = voltar a usar o texto */
    onmudar: (d: Defesas | undefined) => void;
  } = $props();

  const copia = (): Defesas => JSON.parse(JSON.stringify(defesas ?? defesasVazias())) as Defesas;
  function mudar(f: (d: Defesas) => void) {
    const d = copia();
    f(d);
    onmudar(d);
  }
  const mudarRd = (i: number, p: Partial<RD>) => mudar((d) => (d.rd[i] = { ...d.rd[i], ...p }));
  const marcar = (lista: 'imunidades' | 'vulnerabilidades', t: TipoDano, sim: boolean) =>
    mudar((d) => (d[lista] = sim ? [...d[lista], t] : d[lista].filter((x) => x !== t)));
  const LISTAS = [['imunidades', 'Imune a'], ['vulnerabilidades', 'Vulnerável a']] as const;
</script>

<div class="defesas-combate">
  {#if !defesas}
    <p>Usado no combate (do texto): {textoDasDefesas(doTexto.defesas) || 'nada'}</p>
    {#if doTexto.naoInterpretado.length}<p>Não interpretado: {doTexto.naoInterpretado.join('; ')}</p>{/if}
    <button type="button" onclick={() => onmudar(JSON.parse(JSON.stringify(doTexto.defesas)) as Defesas)}>Ajustar defesas de combate</button>
  {:else}
    <p>Defesas de combate (substituem o texto):</p>
    {#each defesas.rd as r, i (i)}
      <div>
        RD <input type="number" min="1" max="1000" aria-label="Valor da RD" value={r.valor} onchange={(e) => mudarRd(i, { valor: Math.max(1, Math.trunc(Number(e.currentTarget.value)) || 1) })} />
        <select aria-label="Tipo da RD" value={r.tipos[0] ?? ''} onchange={(e) => mudarRd(i, { tipos: e.currentTarget.value ? [e.currentTarget.value as TipoDano] : [] })}>
          <option value="">geral</option>
          {#each TIPOS_DANO as t (t)}<option value={t}>{NOME_TIPO_DANO[t]}</option>{/each}
        </select>
        exceto <input type="text" size="10" aria-label="Exceção da RD" placeholder="mágico" value={r.exceto.join(', ')} onchange={(e) => mudarRd(i, { exceto: e.currentTarget.value.split(',').map(qualidadeDeTexto).filter(Boolean) })} />
        <button type="button" onclick={() => mudar((d) => d.rd.splice(i, 1))}>Remover RD</button>
      </div>
    {/each}
    <button type="button" onclick={() => mudar((d) => d.rd.push({ valor: 5, tipos: [], exceto: [] }))}>Adicionar RD</button>
    {#each LISTAS as [lista, rotulo] (lista)}
      <fieldset>
        <legend>{rotulo}</legend>
        {#each TIPOS_DANO as t (t)}
          <label><input type="checkbox" checked={defesas[lista].includes(t)} onchange={(e) => marcar(lista, t, e.currentTarget.checked)} /> {NOME_TIPO_DANO[t]}</label>
        {/each}
      </fieldset>
    {/each}
    <label><input type="checkbox" checked={defesas.imuneCriticos} onchange={(e) => mudar((d) => (d.imuneCriticos = e.currentTarget.checked))} /> Imune a acertos críticos</label>
    <button type="button" onclick={() => onmudar(undefined)}>Voltar a usar o texto</button>
  {/if}
</div>
