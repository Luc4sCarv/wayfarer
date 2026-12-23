<script lang="ts">
  import { usarAssist, alternar } from './contexto';
  import { sa } from '../ficha/util';

  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const classe = $derived(cat.classes[r.classeId]);
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const fixas = $derived((classe?.pericias.fixas ?? []).filter((x): x is string => typeof x === 'string'));
  const ous = $derived((classe?.pericias.fixas ?? []).filter((x): x is { ou: string[] } => typeof x !== 'string'));
  const qtd = $derived(classe?.pericias.escolha.quantidade ?? 0);
  const int = $derived(c.an.d.atributos.int.total);
  const extras = $derived(Math.max(0, int));
  const treinadas = $derived(c.an.d.pericias.filter((p) => p.treinada));
  const fontesOutras = (id: string) => treinadas.find((p) => p.id === id)?.fontesTreino ?? [];
  const livro = $derived(r.livroARisca !== false);
  const dados = (id: string) => cat.pericias.find((p) => p.id === id) as (typeof cat.pericias)[number] & { descricao?: string } | undefined;
  const calculada = (id: string) => c.an.d.pericias.find((p) => p.id === id);
</script>

{#snippet cartao(id: string, marcado: boolean, travado: boolean, nota: string, marcar: () => void)}
  {@const p = dados(id)}
  {@const v = calculada(id)}
  <label class="pericia" class:on={marcado} class:travada={travado}>
    <span class="pe-cab">
      <input type="checkbox" checked={marcado} disabled={travado} onchange={marcar} />
      <b>{p?.nome ?? id}</b>
      <span class="pe-attr">{p?.atributo}</span>
      {#if v}<span class="pe-total" title="Total agora: {v.calculo.texto}">{sa(v.calculo.total)}</span>{/if}
    </span>
    <span class="pe-desc">{p?.descricao ?? ''}</span>
    {#if p?.somente_treinada}<span class="pe-nota">Só dá para usar se treinada.</span>{/if}
    {#if nota}<span class="pe-nota">{nota}</span>{/if}
  </label>
{/snippet}

<section class="passo">
  <h2>Perícias</h2>
  {#if !classe}
    <p class="alerta">Escolha a classe primeiro.</p>
  {:else}
    <p class="mut">Perícias treinadas somam +2 no 1º nível. Perícias já treinadas por outra fonte (raça, origem) não rendem treino adicional: prefira outras.</p>
    <h3>Da classe ({classe.nome})</h3>
    <p><b>Fixas:</b> {[...fixas.map(nomePericia)].join(', ') || '—'}.</p>
    {#each ous as ou, i (i)}
      <p>
        {ou.ou.map(nomePericia).join(' ou ')}:
        {#each ou.ou as id (id)}
          <label><input type="radio" name={'ou' + i} checked={r.classePericiaOu.includes(id)} onchange={() => c.alterar((q) => (q.classePericiaOu = [...q.classePericiaOu.filter((x) => !ou.ou.includes(x)), id]))} /> {nomePericia(id)}</label>
        {/each}
      </p>
    {/each}
    <h3>Escolha {qtd} ({r.classePericias.length}/{qtd})</h3>
    {#if livro && r.classePericias.length >= qtd}<p class="mut peq">Limite de {qtd} atingido: desmarque uma para trocar.</p>{/if}
    <div class="pericias-grade">
      {#each classe.pericias.escolha.opcoes as id (id)}
        {@const marcado = r.classePericias.includes(id)}
        {@const outras = fontesOutras(id).filter((f) => f !== 'classe')}
        {@render cartao(id, marcado, livro && !marcado && r.classePericias.length >= qtd, outras.length ? `Já treinada: ${outras.join(', ')}.` : '', () => c.alterar((q) => alternar(q.classePericias, id)))}
      {/each}
    </div>

    <h3>Inteligência {sa(int)}: {extras} perícia(s) extra(s) ({r.periciasExtras.length}/{extras})</h3>
    {#if extras === 0 && livro}
      <p class="mut">Só há perícias extras com Inteligência positiva (qualquer perícia, não precisa ser da classe).</p>
    {:else}
      <div class="pericias-grade">
        {#each cat.pericias as p (p.id)}
          {@const marcado = r.periciasExtras.includes(p.id)}
          {@const outras = fontesOutras(p.id).filter((f) => f !== 'extra')}
          {@render cartao(p.id, marcado, livro && !marcado && r.periciasExtras.length >= extras, outras.length ? 'Já treinada.' : '', () => c.alterar((q) => alternar(q.periciasExtras, p.id)))}
        {/each}
      </div>
    {/if}

    <h3>Perícias treinadas até aqui ({treinadas.length})</h3>
    <p class="treinadas">{#each treinadas as p (p.id)}<span class="treinada"><b>{p.nome}</b> <small class="mut">{p.fontesTreino.join(', ')}</small></span>{:else}nenhuma{/each}</p>
  {/if}
</section>
