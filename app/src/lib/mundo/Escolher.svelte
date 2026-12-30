<script lang="ts">
  // Campo de ligação: digite o nome de uma entrada; se não existe, oferece "Criar <nome>".
  import { paraBusca } from '../diario/modelo';
  import type { Entrada } from './modelo';

  let { entradas, fora = new Set<string>(), rotulo, dica = 'Digite um nome', tipoNome, onescolher, oncriar }: {
    entradas: readonly Entrada[];
    /** ids que não entram na lista */
    fora?: ReadonlySet<string>;
    rotulo: string;
    dica?: string;
    /** nome do tipo de cada entrada (mostrado ao lado) */
    tipoNome: (id: string) => string;
    onescolher: (id: string) => void;
    oncriar?: (nome: string) => void;
  } = $props();

  let texto = $state('');
  let aberto = $state(false);
  let vez = $state(0);
  const t = $derived(paraBusca(texto));
  const achados = $derived(
    !aberto ? [] : entradas
      .filter((e) => !fora.has(e.id) && (!t || [e.nome, ...e.apelidos].some((n) => paraBusca(n).includes(t))))
      .sort((a, b) => Number(!paraBusca(a.nome).startsWith(t)) - Number(!paraBusca(b.nome).startsWith(t)))
      .slice(0, 8),
  );
  const podeCriar = $derived(!!oncriar && !!t && !entradas.some((e) => paraBusca(e.nome) === t));
  const total = $derived(achados.length + (podeCriar ? 1 : 0));

  function escolher(i: number) {
    if (i < achados.length) onescolher(achados[i].id);
    else if (podeCriar) oncriar!(texto.trim());
    else return;
    texto = '';
    aberto = false;
  }
  function tecla(ev: KeyboardEvent) {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      aberto = true;
      if (total) vez = (vez + (ev.key === 'ArrowDown' ? 1 : total - 1)) % total;
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (total) escolher(Math.min(vez, total - 1));
    } else if (ev.key === 'Escape' && aberto) {
      ev.preventDefault();
      ev.stopPropagation();
      aberto = false;
    }
  }
</script>

<div class="esc">
  <input type="text" maxlength="120" role="combobox" aria-expanded={aberto && total > 0} aria-controls="esc-lista" aria-label={rotulo} placeholder={dica} autocomplete="off"
    bind:value={texto} oninput={() => { aberto = true; vez = 0; }} onfocus={() => { aberto = true; vez = 0; }} onblur={() => (aberto = false)} onkeydown={tecla} />
  {#if aberto && total}
    <!-- o clique na lista não pode tirar o foco do campo antes de acontecer -->
    <ul role="listbox" onmousedown={(e) => e.preventDefault()}>
      {#each achados as e, i (e.id)}
        <li role="option" aria-selected={vez === i}><button type="button" tabindex="-1" class:sel={vez === i} onclick={() => escolher(i)}><span>{e.nome}</span><small>{tipoNome(e.tipo)}</small></button></li>
      {/each}
      {#if podeCriar}
        <li role="option" aria-selected={vez === achados.length}><button type="button" tabindex="-1" class="criar" class:sel={vez === achados.length} onclick={() => escolher(achados.length)}>Criar “{texto.trim()}”</button></li>
      {/if}
    </ul>
  {/if}
</div>

<style>
  .esc { position: relative; flex: 1 1 140px; min-width: 120px; }
  .esc input { width: 100%; }
  ul { position: absolute; z-index: 20; left: 0; right: 0; top: 100%; min-width: 220px; max-height: 240px; overflow-y: auto; margin: 2px 0 0; padding: 4px; list-style: none; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  li button { display: flex; width: 100%; align-items: baseline; justify-content: space-between; gap: 8px; padding: 6px 8px; border: 0; border-radius: var(--raio-xs); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  li button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li button small { color: var(--muted); flex: none; }
  li button:hover, li button.sel { background: var(--menu-hover); }
  .criar { font-weight: 600; }
</style>
