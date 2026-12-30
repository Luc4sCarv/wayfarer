<script lang="ts" module>
  export interface Entrega {
    /** mundo/documento de onde veio */
    doc: string;
    nome: string;
    bytes: Uint8Array;
    para: { id: string; nome: string }[];
  }
</script>

<script lang="ts">
  // Mestre, dentro da mesa: escolher um documento do Mundos e quem recebe. Vai só a imagem pronta; o que é só do mestre é
  // tirado antes de a folha ser desenhada.
  import '../mundo/mundo.css';
  import { onMount } from 'svelte';
  import { abrirDisco, gravador } from '../mundo/disco';
  import { documentoSecreto, paginasPublicas, type Livro } from '../mundo/livro';
  import { carregarMundo, listarMundos, type MundoCarregado, type ResumoMundo } from '../mundo/mundos';
  import type { Folha } from '../mundo/pagina/folha';
  import { carregarFontesDasLinguas } from '../mundo/pagina/fontes';
  import Miniatura from '../mundo/pagina/Miniatura.svelte';
  import { nomeDaPagina, paginaDoNome } from './documentos';

  let { jogadores, entregues, onentregar, onfechar }: {
    jogadores: { id: string; nome: string }[];
    /** o que já foi entregue nesta mesa: documento, nome e quem tem */
    entregues: { doc?: string; nome: string; para: { id: string }[] }[];
    /** devolve o que deu errado, ou vazio */
    onentregar: (e: Entrega) => Promise<string>;
    onfechar: () => void;
  } = $props();

  const NENHUM: never[] = [];
  const ULTIMO = 'wayfarer-mundo-da-mesa';
  let mundos = $state.raw<ResumoMundo[]>([]);
  let mundo = $state('');
  let aberto = $state.raw<MundoCarregado | null>(null);
  let carregando = $state(true);
  let erro = $state('');
  let ocupado = $state(false);
  let escolhido = $state.raw<(Livro & { folha: Folha }) | null>(null);
  let nome = $state('');
  let para = $state<string[]>([]);
  let feitas = $state(0);

  const documentos = $derived(aberto ? [...aberto.livros.values()].filter((l): l is Livro & { folha: Folha } => !!l.folha && !l.apagadoEm).sort((a, b) => b.editadoEm.localeCompare(a.editadoEm)) : []);
  const linguas = $derived(aberto ? [...aberto.linguas.values()].filter((l) => !l.apagadaEm && Object.keys(l.letras).length) : []);
  const estilos = $derived(aberto?.meta.estilos ?? NENHUM);
  const NADA = new Map<string, never>();
  const paginasDoDoc = (l: Livro) => paginasPublicas(l, aberto?.textos ?? NADA);
  /** as que os jogadores vão receber */
  const paginas = $derived(escolhido ? paginasDoDoc(escolhido) : []);
  const secreto = (l: Livro) => !!aberto && documentoSecreto(l, aberto.textos);
  const todos = $derived(jogadores.length > 0 && para.length === jogadores.length);

  onMount(async () => {
    try {
      await gravador.descarregar();
      mundos = (await listarMundos(await abrirDisco())).filter((m) => !m.apagadoEm && !m.quebrado);
      const ultimo = localStorage.getItem(ULTIMO);
      const id = mundos.find((m) => m.id === ultimo)?.id ?? mundos[0]?.id;
      if (id) await abrir(id);
    } catch (e) {
      erro = `Não deu para abrir os mundos: ${e instanceof Error ? e.message : e}`;
    } finally {
      carregando = false;
    }
  });
  let pedido = 0;
  async function abrir(id: string) {
    const meu = ++pedido;
    mundo = id;
    aberto = null;
    erro = '';
    carregando = true;
    try {
      const m = await carregarMundo(await abrirDisco(), id);
      if (meu !== pedido) return;
      aberto = m;
      carregarFontesDasLinguas(linguas);
      localStorage.setItem(ULTIMO, id);
    } catch (e) {
      if (meu === pedido) erro = `Este mundo não abriu: ${e instanceof Error ? e.message : e}`;
    } finally {
      if (meu === pedido) carregando = false;
    }
  }
  function escolher(l: Livro & { folha: Folha }) {
    const antes = entregues.find((e) => e.doc === `${mundo}/${l.id}`);
    escolhido = l;
    erro = '';
    nome = antes ? paginaDoNome(antes.nome).base : l.titulo.slice(0, 80);
    para = jogadores.filter((j) => (antes ? antes.para.some((p) => p.id === j.id) : true)).map((j) => j.id);
  }
  async function entregar() {
    const l = escolhido;
    if (!l || ocupado || !para.length || !paginas.length) return;
    ocupado = true;
    erro = '';
    feitas = 0;
    try {
      const x = await import('../mundo/pagina/exportar');
      const vao = paginas;
      const chamado = nome.trim() || 'Documento';
      const quem = jogadores.filter((j) => para.includes(j.id));
      // todas desenhadas antes: se uma falhar, nada é entregue pela metade
      const prontas: Uint8Array[] = [];
      for (const p of vao) {
        prontas.push(new Uint8Array(await (await x.emWebp(await x.desenharPagina(p, estilos, linguas))).arrayBuffer()));
        feitas++;
      }
      for (const [i, bytes] of prontas.entries()) {
        const r = await onentregar({ doc: `${mundo}/${l.id}${i ? `#${i + 1}` : ''}`, nome: nomeDaPagina(chamado, i + 1, vao.length), bytes, para: quem });
        if (r) return void (erro = i ? `As páginas antes da ${i + 1} foram entregues. ${r}` : r);
      }
      onfechar();
    } catch (e) {
      erro = `Não deu para montar o documento: ${e instanceof Error ? e.message : e}`;
    } finally {
      ocupado = false;
    }
  }
  const voltar = () => (escolhido ? (escolhido = null) : onfechar());
  const focar = (e: HTMLElement) => e.focus();
</script>

<svelte:window onkeydowncapture={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!ocupado) voltar(); } }} />

<div class="mu ed">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="mu-fundo" onclick={(e) => { if (e.target === e.currentTarget && !ocupado) onfechar(); }}>
    <div class="mu-modal largo" role="dialog" aria-modal="true" aria-label="Entregar um documento" tabindex="-1" use:focar>
      <h2>Entregar um documento</h2>
      {#if escolhido}
        <div class="dois">
          <div class="vistas" class:varias={paginas.length > 1}>{#each paginas as p (p.id)}<Miniatura folha={p.folha} texto={p.texto} {estilos} l={paginas.length > 1 ? 156 : 330} a={paginas.length > 1 ? 210 : 430} />{/each}</div>
          <div class="lado">
            <label class="campo">Nome que os jogadores veem<input type="text" maxlength="80" bind:value={nome} /></label>
            {#if jogadores.length}
              <fieldset>
                <legend>Quem recebe</legend>
                <label><input type="checkbox" checked={todos} onchange={() => (para = todos ? [] : jogadores.map((j) => j.id))} /> Todos</label>
                {#each jogadores as j (j.id)}<label title={j.nome}><input type="checkbox" value={j.id} bind:group={para} /> <span>{j.nome}</span></label>{/each}
              </fieldset>
            {:else}<p class="mu-vazio">Nenhum jogador conectado agora.</p>{/if}
            <p class="mu-vazio">Abre na tela de quem recebe e fica guardado em Artes, no computador da pessoa. O que é só do mestre não vai.</p>
          </div>
        </div>

      {:else}
        {#if mundos.length > 1}<label class="campo">Mundo<select value={mundo} onchange={(e) => void abrir(e.currentTarget.value)}>{#each mundos as m (m.id)}<option value={m.id}>{m.nome}</option>{/each}</select></label>{/if}
        {#if carregando}<p class="mu-vazio">Abrindo...</p>
        {:else if documentos.length}
          <ul class="grade">
            {#each documentos as l (l.id)}
              {@const ps = paginasDoDoc(l)}
              <li><button type="button" class="cartao" disabled={secreto(l)} title={secreto(l) ? 'Tudo neste documento é só do mestre' : l.titulo} onclick={() => escolher(l)}>
                {#if ps.length}<Miniatura folha={ps[0].folha} texto={ps[0].texto} paginas={ps.length} {estilos} l={150} a={180} />{/if}<span>{l.titulo}</span>
                {#if secreto(l)}<small>Só do mestre</small>{:else if entregues.some((e) => e.doc === `${mundo}/${l.id}`)}<small>Já entregue</small>{/if}
              </button></li>
            {/each}
          </ul>
        {:else if !erro}<p class="mu-vazio">{mundos.length ? 'Este mundo ainda não tem documentos.' : 'Você ainda não tem mundos.'} Os documentos são feitos em Mundos, na aba Textos.</p>{/if}
      {/if}
      {#if erro}<p class="mu-erro" role="alert">{erro}</p>{/if}
      <div class="mu-botoes">
        <button type="button" class="mu-b" disabled={ocupado} onclick={voltar}>{escolhido ? 'Voltar' : 'Cancelar'}</button>
        {#if escolhido}<button type="button" class="mu-b pri" disabled={ocupado || !para.length} onclick={entregar}>{ocupado ? (paginas.length > 1 ? `Página ${Math.min(feitas + 1, paginas.length)} de ${paginas.length}...` : 'Entregando...') : 'Entregar'}</button>{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .largo { width: min(820px, 100%) !important; max-height: 88vh !important; }
  .grade { flex: 1; min-height: 0; overflow-y: auto; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 10px; }
  .cartao { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 12.5px; cursor: pointer; overflow-wrap: anywhere; }
  .cartao:hover:not(:disabled) { background: var(--hover); border-color: var(--sage); }
  .cartao:disabled { opacity: 0.5; cursor: default; }
  small { color: var(--muted); }
  .dois { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-wrap: wrap; gap: 20px; }
  .lado { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 14px; padding: 3px; }
  .campo { display: flex; flex-direction: column; gap: 5px; font-size: 13px; }
  fieldset { margin: 0; padding: 8px 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); max-height: 220px; overflow-y: auto; }
  fieldset label { display: flex; align-items: center; gap: 8px; padding: 4px 0; min-width: 0; font-size: 13px; }
  fieldset span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  legend { padding: 0 4px; font-size: 13px; }
  .vistas.varias { display: grid; grid-template-columns: 156px 156px; gap: 14px; align-content: start; }
</style>
