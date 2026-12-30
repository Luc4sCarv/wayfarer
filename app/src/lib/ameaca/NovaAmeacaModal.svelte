<script lang="ts">
  // "Criar ameaça": do livro, rápida (Tabela 7-2) ou manual. Serve ao menu de Fichas e à aba Ameaças da mesa.
  import { X, BookOpen, Zap, SlidersHorizontal } from 'lucide-svelte';
  import { novaAmeaca, normalizarAmeaca, novoIdAmeaca, type AmeacaMestre } from '../mesa/ameacas';
  import { CATEGORIAS_TAMANHO, type CategoriaTamanho } from '../mesa/tokens';
  import { dadosDeNpc, PAPEIS, TABELA_NPC, type Papel } from '../regras/npc';
  import { AMEACAS_DO_LIVRO, comFichaCompleta, type AmeacaDoLivro } from '../regras/ameacasLivro';
  import { casa } from '../ficha/util';
  import { doCatalogoCompleto } from '../conteudo';
  import { passaNoFiltro, variosLivros } from '../livros/mostrar';
  import FiltroLivro from '../ui/FiltroLivro.svelte';
  import Sigla from '../ui/Sigla.svelte';

  let { oncriar, onfechar, ids = [], livro: fixas }: { oncriar: (a: AmeacaMestre) => void; onfechar: () => void; ids?: string[]; livro?: AmeacaDoLivro[] } = $props();

  // as do Básico mais as dos livros ligados
  const livro = $derived(fixas ?? (variosLivros() ? [...AMEACAS_DO_LIVRO, ...comFichaCompleta(Object.values(doCatalogoCompleto('ameacas')))] : AMEACAS_DO_LIVRO));
  let filtroLivro = $state('');
  const comFonte = (a: AmeacaDoLivro) => a as AmeacaDoLivro & { fonte?: { livro: string } };

  let caminho = $state<'' | 'livro' | 'rapida'>('');
  let nome = $state('');
  let nd = $state('1');
  let papel = $state<Papel>('combatente');
  let tamanho = $state<CategoriaTamanho>('medio');
  let busca = $state('');
  let ndFiltro = $state('');
  const nds = $derived([...new Set(livro.map((a) => a.nd))]);
  const visiveis = $derived(livro.filter((a) => casa(a.nome, busca) && (!ndFiltro || a.nd === ndFiltro) && passaNoFiltro(comFonte(a), filtroLivro)));

  function portal(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
  const base = () => ({ ...novaAmeaca(novoIdAmeaca(ids)), tipo: 'Humanoide' });
  function rapida() {
    const dados = dadosDeNpc(nome, nd, papel);
    if (dados) oncriar(normalizarAmeaca({ ...base(), tamanho, dados }));
  }
  function doLivro(e: AmeacaDoLivro) {
    const tipo = e.ficha.tipoTamanho.split(' ').slice(0, -1).join(' ') || 'Monstro';
    const t = CATEGORIAS_TAMANHO.find((c) => e.ficha.tipoTamanho.toLowerCase().endsWith(c.nome.toLowerCase()))?.id ?? 'medio';
    oncriar(normalizarAmeaca({ ...base(), tipo, tamanho: t, dados: structuredClone($state.snapshot(e.ficha)) }));
  }
  const manual = () => oncriar(novaAmeaca(novoIdAmeaca(ids)));
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<div class="fundo" use:portal role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="caixa" role="dialog" aria-modal="true" aria-label="Criar ameaça">
    <button class="x" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    <h2>Criar ameaça</h2>
    {#if caminho === ''}
      <p class="mut">Ameaça é o que o grupo enfrenta: monstro ou NPC. Como você quer montar?</p>
      <div class="opcoes">
        <div class="op">
          <BookOpen size={22} />
          <h3>Do livro</h3>
          <p>Para usar um monstro pronto {variosLivros() ? 'dos livros ligados' : 'do Livro Básico'}: é só procurar e escolher.</p>
          <button disabled={!livro.length} onclick={() => (caminho = 'livro')}>{livro.length ? 'Escolher do livro' : 'Em breve'}</button>
          {#if !livro.length}<small class="mut">As fichas completas do livro ainda não foram carregadas.</small>{/if}
        </div>
        <div class="op">
          <Zap size={22} />
          <h3>Rápida</h3>
          <p>Para um NPC na hora: nome, ND, papel e tamanho, e a ficha sai pronta pela tabela do livro. Menos de um minuto.</p>
          <button class="pri" onclick={() => (caminho = 'rapida')}>Criar rápida</button>
        </div>
        <div class="op">
          <SlidersHorizontal size={22} />
          <h3>Manual</h3>
          <p>Para quem já tem a ficha na cabeça ou no papel: abre em branco e você preenche tudo.</p>
          <button onclick={manual}>Abrir em branco</button>
        </div>
      </div>
    {:else if caminho === 'rapida'}
      <form onsubmit={(e) => { e.preventDefault(); rapida(); }}>
        <label>Nome <input type="text" maxlength="60" bind:value={nome} placeholder="ex.: Capitão da guarda" /></label>
        <label>ND (nível de desafio: o quão forte é; como o nível de um personagem)
          <select bind:value={nd} aria-label="ND">{#each TABELA_NPC as l (l.nd)}<option value={l.nd}>{l.nd}</option>{/each}</select>
        </label>
        <label>Papel
          <select bind:value={papel} aria-label="Papel">{#each Object.entries(PAPEIS) as [id, p] (id)}<option value={id}>{p.nome}</option>{/each}</select>
          <small class="mut">{PAPEIS[papel].resumo}</small>
        </label>
        <label>Tamanho
          <select bind:value={tamanho} aria-label="Tamanho">{#each CATEGORIAS_TAMANHO as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}</select>
        </label>
        <div class="acoes">
          <button type="button" onclick={() => (caminho = '')}>Voltar</button>
          <button type="submit" class="pri">Criar ameaça</button>
        </div>
      </form>
    {:else}
      <div class="linha">
        <input type="search" placeholder="Buscar ameaça" aria-label="Buscar no livro" bind:value={busca} />
        <select aria-label="Filtrar por ND" bind:value={ndFiltro}><option value="">todos os ND</option>{#each nds as n (n)}<option value={n}>ND {n}</option>{/each}</select>
        <FiltroLivro bind:valor={filtroLivro} rotulo="Filtrar ameaças por livro" />
      </div>
      <ul>
        {#each visiveis as a (a.id)}<li><button onclick={() => doLivro(a)}><b>{a.nome}</b><Sigla de={a} /> <span class="mut">ND {a.nd}</span></button></li>{:else}<li class="mut">Nada encontrado.</li>{/each}
      </ul>
      <div class="acoes"><button type="button" onclick={() => (caminho = '')}>Voltar</button></div>
    {/if}
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 210; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .caixa { position: relative; width: 720px; max-width: 94vw; max-height: 90vh; overflow: auto; box-sizing: border-box; padding: 24px; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); font: 13px/1.5 var(--sans, system-ui, sans-serif); }
  .x { position: absolute; top: 12px; right: 12px; display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; background: none; color: var(--muted); }
  h2 { margin: 0 0 4px; font-family: var(--serif); font-weight: 400; font-size: 25px; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .mut { color: var(--muted); }
  .opcoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-top: 14px; }
  .op { display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid var(--borda); border-radius: var(--raio-m); background: var(--painel-2); }
  .op p { flex: 1; margin: 0; color: var(--muted); }
  form { display: flex; flex-direction: column; gap: 10px; max-width: 420px; }
  label { display: flex; flex-direction: column; gap: 3px; font-weight: 600; }
  input, select { padding: 6px 9px; background: var(--campo); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-p); font: inherit; font-weight: 400; }
  .linha { display: flex; gap: 8px; margin: 10px 0; }
  .linha input { flex: 1; }
  ul { margin: 0; padding: 0; list-style: none; }
  li button { width: 100%; margin-bottom: 4px; text-align: left; }
  .acoes { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
  button { padding: 8px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font: inherit; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: default; }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); }
</style>
