<script lang="ts">
  import {
    armadurasIniciais,
    armasMarciais,
    armasSimples,
    dinheiroRestante,
    dinheiroTotal,
    escudoInicial,
    gastoCompras,
    ITENS_BASICOS,
    itensDaOrigem,
    proficienteMarcial,
    rolarNd6,
  } from '../regras/criacao';
  import Mercado from './Mercado.svelte';
  import { dinheiro } from './formato';
  import { usarAssist } from './contexto';

  import { sufixoLivro } from '../livros/mostrar';
  import Sigla from '../ui/Sigla.svelte';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const marcial = $derived(proficienteMarcial(r, cat));
  const armaduras = $derived(armadurasIniciais(r, cat));
  const escudo = $derived(escudoInicial(r, cat));
  const itensOrigem = $derived(itensDaOrigem(cat.origens[r.origemId], cat));
  let mercadoAberto = $state(false);
  const carga = $derived(c.an.d.carga);
</script>

<section class="passo">
  <h2>Equipamento inicial</h2>
  <p class="mut">Personagens de 1º nível começam com os itens da origem e os itens abaixo (Cap. 3, "Equipamento Inicial").</p>

  <h3>Itens fixos</h3>
  <ul>
    {#each ITENS_BASICOS as id (id)}<li>{cat.itens[id]?.nome ?? id}</li>{/each}
    {#each itensOrigem as it (it.indice)}
      {#if it.tipo !== 'dinheiro'}<li>{it.tipo === 'catalogo' ? `${it.quantidade > 1 ? it.quantidade + '× ' : ''}${cat[it.colecao][it.id]?.nome ?? it.texto}` : it.tipo === 'arma' ? (cat.armas[r.origemArmas[String(it.indice)] ?? '']?.nome ?? `${it.texto} (escolha na etapa Origem)`) : it.texto} <small class="mut">(origem)</small></li>{/if}
    {/each}
    {#if escudo}<li>{cat.armaduras[escudo]?.nome} <small class="mut">(a classe tem proficiência com escudos)</small></li>{/if}
  </ul>

  <h3>Armas</h3>
  <p>
    <label>Uma arma simples
      <select aria-label="Arma simples" value={r.armaSimples} onchange={(ev) => c.alterar((q) => (q.armaSimples = ev.currentTarget.value))}>
        <option value="">(escolher)</option>
        {#each armasSimples(cat) as a (a.id)}<option value={a.id}>{a.nome}{sufixoLivro(a)} ({a.dano}, {a.alcance_tipo === 'corpo_a_corpo' ? 'corpo a corpo' : 'à distância'})</option>{/each}
      </select>
    </label>
  </p>
  {#if marcial}
    <p>
      <label>Uma arma marcial (a classe tem proficiência)
        <select aria-label="Arma marcial" value={r.armaMarcial} onchange={(ev) => c.alterar((q) => (q.armaMarcial = ev.currentTarget.value))}>
          <option value="">(escolher)</option>
          {#each armasMarciais(cat) as a (a.id)}<option value={a.id}>{a.nome}{sufixoLivro(a)} ({a.dano}, {a.alcance_tipo === 'corpo_a_corpo' ? 'corpo a corpo' : 'à distância'})</option>{/each}
        </select>
      </label>
    </p>
  {:else}
    <p class="mut peq">Sem proficiência em armas marciais: só a arma simples.</p>
  {/if}

  <h3>Armadura</h3>
  {#if armaduras.length === 0}
    <p class="mut">Arcanistas começam sem armadura.</p>
  {:else}
    <div class="checks">
      {#each armaduras as id (id)}
        {@const a = cat.armaduras[id]}
        <label><input type="radio" name="armadura" checked={r.armadura === id} onchange={() => c.alterar((q) => (q.armadura = id))} /> {a.nome}<Sigla de={a} /> <small class="mut">({a.tipo}, Defesa +{a.defesa}, penalidade {a.penalidade})</small></label>
      {/each}
    </div>
    {#if !c.an.d.armaduraEscudo.proficienteArmadura}<p class="alerta">Sem proficiência com a armadura escolhida.</p>{/if}
  {/if}

  <h3>Dinheiro</h3>
  <p>
    T$ iniciais (4d6):
    {#if r.nivel > 1}<b>T$ {r.dinheiroInicial}</b> <span class="mut">(personagem de {r.nivel}º nível, Tabela 3-1)</span>{:else}
    <input type="number" min="4" max="24" style="width:4.5em" aria-label="T$ iniciais" value={r.dinheiroInicial ?? ''} oninput={(ev) => c.alterar((q) => (q.dinheiroInicial = ev.currentTarget.value === '' ? null : Math.trunc(Number(ev.currentTarget.value))))} />
    <button type="button" onclick={() => c.alterar((q) => (q.dinheiroInicial = rolarNd6(4, c.rolar)))}>{r.dinheiroInicial === null ? 'Rolar 4d6' : 'Rolar de novo'}</button>{/if}
    {#each itensOrigem as it (it.indice)}{#if it.tipo === 'dinheiro'}<span class="mut"> + {r.dinheiroOrigem === null ? 'salário da origem não rolado (passo Origem)' : dinheiro(r.dinheiroOrigem)}</span>{/if}{/each}
  </p>
  <p>Total {dinheiro(dinheiroTotal(r))} · gasto {dinheiro(gastoCompras(r, cat))} · <b>restante {dinheiro(dinheiroRestante(r, cat))}</b>. Carga {carga.usados} / {carga.limite} espaços.</p>

  <details bind:open={mercadoAberto}>
    <summary>Mercado: comprar itens com o dinheiro inicial (opcional)</summary>
    {#if mercadoAberto}<Mercado />{/if}
  </details>
  {#if Object.keys(r.compras.itens).length + Object.keys(r.compras.armas).length + Object.keys(r.compras.armaduras).length}
    <p class="mut peq">Comprado: {[...Object.entries(r.compras.itens).map(([id, q]) => `${cat.itens[id]?.nome} ×${q}`), ...Object.entries(r.compras.armas).map(([id, q]) => `${cat.armas[id]?.nome} ×${q}`), ...Object.entries(r.compras.armaduras).map(([id, q]) => `${cat.armaduras[id]?.nome} ×${q}`)].join(', ')}. Armadura ou escudo comprado ocupa o espaço vazio; se já houver um, vai como reserva no inventário.</p>
  {/if}
</section>
