<script lang="ts">
  import { custoCompraPontos } from '../regras/ficha';
  import { ATRIBUTO_MAX_PONTOS, ATRIBUTO_MIN_PONTOS, modPorRolagem, novaRolagem, PONTOS_TOTAIS, somaTop3 } from '../regras/criacao';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId } from '../regras/tipos';
  import { sa } from '../ficha/util';
  import { usarAssist } from './contexto';

  const c = usarAssist();
  const r = $derived(c.r);
  const custo = $derived(custoCompraPontos(r.pontos) ?? 0);
  const restam = $derived(PONTOS_TOTAIS - custo);
  const rol = $derived(r.rolagem);
  const racaDe = (a: AtributoId) => c.an.d.atributos[a].parcelas.find((p) => p.rotulo === 'raça')?.valor ?? 0;
  const somaRolagem = $derived(rol ? rol.dados.reduce((s, d) => s + modPorRolagem(somaTop3(d)), 0) : 0);

  function pode(a: AtributoId, delta: 1 | -1): boolean {
    const v = r.pontos[a] + delta;
    if (v < ATRIBUTO_MIN_PONTOS || v > ATRIBUTO_MAX_PONTOS) return false;
    const novo = custoCompraPontos({ ...r.pontos, [a]: v });
    return novo !== null && (delta < 0 || novo <= PONTOS_TOTAIS);
  }
  const usado = (i: number, ex: AtributoId) => !!rol && ATRIBUTOS.some((a) => a !== ex && rol.atribuicao[a] === i);
</script>

<section class="passo">
  <h2>Atributos</h2>
  <p class="mut">Os valores são modificadores (0 é a média humana). Escolha: compra de pontos ou rolagem de dados. O bônus da raça entra por cima.</p>
  <p>
    <label><input type="radio" name="metodo" checked={r.metodo === 'pontos'} onchange={() => c.alterar((q) => (q.metodo = 'pontos'))} /> Compra de pontos ({PONTOS_TOTAIS} pontos)</label>
    <label><input type="radio" name="metodo" checked={r.metodo === 'rolagem'} onchange={() => c.alterar((q) => (q.metodo = 'rolagem'))} /> Rolagem (4d6, descarta o menor)</label>
  </p>

  {#if r.metodo === 'pontos'}
    <p>Pontos restantes: <b>{restam}</b> de {PONTOS_TOTAIS}. Todos começam em 0; reduzir um atributo a -1 devolve 1 ponto. Custo: 1 = 1, 2 = 2, 3 = 4, 4 = 7.</p>
    {#if restam > 0}<p class="falta-pontos" role="status">Você ainda tem {restam} {restam === 1 ? 'ponto' : 'pontos'} para gastar. Pode avançar assim, mas o personagem ficará com atributos mais baixos.</p>{/if}
  {:else}
    <p>
      <button type="button" onclick={() => c.alterar((q) => (q.rolagem = novaRolagem(c.rolar)))}>{rol ? 'Rolar de novo (descarta o resultado)' : 'Rolar os atributos'}</button>
      <span class="mut">Seis vezes 4d6, descartando o menor dado de cada. Depois distribua os valores como quiser.</span>
    </p>
    {#if rol}
      <ul class="dados-rolados" aria-label="Resultados das rolagens">
        {#each rol.dados as d, i (i)}
          <li>#{i + 1}: [{d.join(', ')}] = {somaTop3(d)} → <b>{sa(modPorRolagem(somaTop3(d)))}</b></li>
        {/each}
      </ul>
      <p class="mut">Soma dos modificadores: <b>{sa(somaRolagem)}</b>{rol.refeitos ? ` (o menor valor foi rolado de novo ${rol.refeitos} vez(es) para a soma chegar a 6)` : ''}.</p>
    {/if}
  {/if}

  <table class="tab">
    <thead><tr><th>Atributo</th><th>Base</th><th class="n">Raça</th><th class="n">Total</th></tr></thead>
    <tbody>
      {#each ATRIBUTOS as a (a)}
        <tr>
          <td>{NOME_ATRIBUTO[a]}</td>
          <td>
            {#if r.metodo === 'pontos'}
              <span class="qtd-ctl">
                <button type="button" class="icone" aria-label="Diminuir {NOME_ATRIBUTO[a]}" disabled={!pode(a, -1)} onclick={() => c.alterar((q) => q.pontos[a]--)}>−</button>
                <output aria-label="{NOME_ATRIBUTO[a]} base">{r.pontos[a]}</output>
                <button type="button" class="icone" aria-label="Aumentar {NOME_ATRIBUTO[a]}" disabled={!pode(a, 1)} onclick={() => c.alterar((q) => q.pontos[a]++)}>+</button>
              </span>
            {:else if rol}
              <select aria-label="Valor rolado para {NOME_ATRIBUTO[a]}" value={rol.atribuicao[a] === null ? '' : String(rol.atribuicao[a])} onchange={(ev) => c.alterar((q) => (q.rolagem!.atribuicao[a] = ev.currentTarget.value === '' ? null : Number(ev.currentTarget.value)))}>
                <option value="">(escolher)</option>
                {#each rol.dados as d, i (i)}<option value={String(i)} disabled={usado(i, a)}>#{i + 1}: {sa(modPorRolagem(somaTop3(d)))} ({somaTop3(d)})</option>{/each}
              </select>
            {:else}
              <span class="mut">role primeiro</span>
            {/if}
          </td>
          <td class="n">{racaDe(a) ? sa(racaDe(a)) : '—'}</td>
          <td class="n"><b>{sa(c.an.d.atributos[a].total)}</b></td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="mut peq">Se a Inteligência final for positiva, você recebe essa quantidade de perícias treinadas extras (passo Perícias).</p>
</section>
