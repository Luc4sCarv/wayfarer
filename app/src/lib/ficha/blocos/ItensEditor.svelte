<script lang="ts">
  import { catalogo } from '../../conteudo';
  import { usarFicha } from '../contexto';
  import { casa } from '../util';
  import { campoNumero } from '../../mesa/campoNumero';
  import X from 'lucide-svelte/icons/x';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  let buscaItem = $state('');
  const itensFiltrados = $derived(Object.values(catalogo.itens).filter((i) => casa(i.nome, buscaItem)));
  const magicosFiltrados = $derived(Object.values(catalogo.itensMagicos).filter((i) => casa(i.nome, buscaItem)).slice(0, 80));
  // grava ao confirmar (Enter ou sair da caixa): caixa vazia volta ao que era, em vez de virar 0
  const mudar = (e: Event, atual: number, gravar: (v: number) => void) =>
    campoNumero(e.currentTarget as HTMLInputElement, atual, (v) => {
      const n = Math.max(0, v);
      gravar(n);
      return n;
    });
  function addItem(id: string, magico: boolean) {
    const ex = ficha.itens.find((x) => x.id === id && !!x.magico === magico);
    if (ex) ex.quantidade++;
    else ficha.itens.push({ id, quantidade: 1, magico });
  }
</script>

<!-- tudo em coluna e sem largura fixa: cabe no widget estreito (os nomes longos das listas não empurram nada) -->
<div class="itens-ed">
  <div class="it-topo">
    <label class="dinheiro">Dinheiro (T$) <input type="number" min="0" value={ficha.dinheiro} onchange={(e) => mudar(e, ficha.dinheiro, (v) => (ficha.dinheiro = v))} /></label>
    <label class="it-busca">Buscar item <input type="search" bind:value={buscaItem} /></label>
  </div>
  <div class="escolhas">
    <label>Itens gerais
      <select onchange={(e) => { if (e.currentTarget.value) addItem(e.currentTarget.value, false); e.currentTarget.value = ''; }}>
        <option value="">(escolher)</option>
        {#each itensFiltrados as i}<option value={i.id}>{i.nome} ({i.espacos ?? 0} esp., T$ {i.preco_ts ?? '—'})</option>{/each}
      </select>
    </label>
    <label>Itens mágicos
      <select onchange={(e) => { if (e.currentTarget.value) addItem(e.currentTarget.value, true); e.currentTarget.value = ''; }}>
        <option value="">(escolher{Object.keys(catalogo.itensMagicos).length ? '' : ' - carregando'})</option>
        {#each magicosFiltrados as i}<option value={i.id}>{i.nome} ({i.categoria})</option>{/each}
      </select>
    </label>
  </div>
  {#if ficha.itens.length || ficha.itensLivres.length}
    <ul class="lista">
      {#each ficha.itens as it, i}
        <li>
          <span class="it-nome">{(it.magico ? catalogo.itensMagicos[it.id] : catalogo.itens[it.id])?.nome ?? it.id}{it.magico ? ' (mágico)' : ''}</span>
          <label class="q">Qtd. <input type="number" min="0" value={it.quantidade} onchange={(e) => mudar(e, it.quantidade, (v) => (ficha.itens[i].quantidade = v))} /></label>
          <span class="esp" title="Espaços ocupados">{it.magico ? (catalogo.itensMagicos[it.id]?.categoria === 'pocao' ? 0.5 : 1) * it.quantidade : (catalogo.itens[it.id]?.espacos ?? 0) * it.quantidade} esp.</span>
          <button type="button" class="tirar" title="remover" aria-label="remover" onclick={() => ficha.itens.splice(i, 1)}><X size={13} /></button>
        </li>
      {/each}
      {#each ficha.itensLivres as it, i}
        <li>
          <span class="it-nome"><input type="text" aria-label="Nome do item" bind:value={it.nome} /></span>
          <label class="q">Qtd. <input type="number" min="0" value={it.quantidade} onchange={(e) => mudar(e, it.quantidade, (v) => (ficha.itensLivres[i].quantidade = v))} /></label>
          <label class="q">Esp. <input type="number" min="0" step="0.5" value={it.espacos} onchange={(e) => mudar(e, it.espacos, (v) => (ficha.itensLivres[i].espacos = v))} /></label>
          <button type="button" class="tirar" title="remover" aria-label="remover" onclick={() => ficha.itensLivres.splice(i, 1)}><X size={13} /></button>
        </li>
      {/each}
    </ul>
  {/if}
  <button type="button" class="livre" onclick={() => ficha.itensLivres.push({ nome: 'Item', quantidade: 1, espacos: 1 })}>novo item livre</button>
  <p class="carga" class:alerta={d.carga.sobrecarregado}>
    Carga: <b>{d.carga.usados} / {d.carga.limite}</b> espaços (máximo {d.carga.maximo})
    {d.carga.sobrecarregado ? '— SOBRECARREGADO (armadura –5, deslocamento –3 m)' : ''}
    <small class="mut">(inclui armas, armadura e escudo escolhidos; itens mágicos: 1 espaço, poções 0,5)</small>
  </p>
</div>

<style>
  .itens-ed { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  label { display: flex; flex-direction: column; gap: 2px; margin: 0; min-width: 0; font-size: 12px; }
  .it-topo, .escolhas { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 6px; }
  input, select { box-sizing: border-box; width: 100%; max-width: 100%; min-width: 0; }
  .lista { list-style: none; margin: 0; padding: 0 !important; display: flex; flex-direction: column; max-height: 220px; overflow-y: auto; }
  .lista li { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; margin: 0; padding: 2px 0; border-top: 1px solid var(--f-linha-suave); }
  .it-nome { flex: 1 1 110px; min-width: 0; overflow-wrap: anywhere; }
  .q { flex: none; flex-direction: row; align-items: center; gap: 3px; }
  .q input { width: 52px; }
  .esp { flex: none; font-size: 11.5px; color: var(--f-muted); }
  .tirar { flex: none; display: grid; place-items: center; width: 24px; height: 24px; min-height: 0; padding: 0; }
  .livre { align-self: flex-start; }
  .carga { margin: 0; font-size: 12px; }
</style>
