<script lang="ts">
  // A aba Mundos: abre na lista (capa, nome, "Criar mundo"); dentro de um mundo é a TelaMundo.
  // Ao abrir, os diários de antes viram murais (uma vez). Nada daqui vai pela rede.
  import { onMount } from 'svelte';
  import { Anvil, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { lerArquivoBiblioteca } from '../arquivos';
  import { salvarItem } from '../biblioteca';
  import { confirmar } from '../ui/confirmar';
  import { registrarGuarda } from '../ui/guardaSaida';
  import { abrirDisco, gravador, type EstadoGravacao } from './disco';
  import { galeriaEmDia } from './galeria';
  import { migrarDiarios } from './migracao';
  import AbrirLivro from './estante/AbrirLivro.svelte';
  import CapaDeLivro from './estante/CapaDeLivro.svelte';
  import EscolherCapa from './estante/EscolherCapa.svelte';
  import { livroDe } from './estante/capas';
  import { agoraIso, type LivroDoMundo } from './modelo';
  import { apagarMundoDeVez, carregarMundo, criarMundo, listarMundos, mudarMundo, type ResumoMundo } from './mundos';
  import { Oficina } from './oficina.svelte';
  import { cobrirImagem } from './arte/nevoa';
  import { EXTENSAO, LIMITES, exportarMundo, importarMundo } from './pacote';
  import TelaMundo from './TelaMundo.svelte';
  import './mundo.css';

  type Nomeado = { id: string; nome: string };
  let { personagens = [], campanhas = [], onabrirficha }: { personagens?: Nomeado[]; campanhas?: Nomeado[]; onabrirficha?: (id: string) => void } = $props();

  let mundos = $state.raw<ResumoMundo[]>([]);
  let oficina = $state.raw<Oficina | null>(null);
  let carregando = $state(true);
  let ocupado = $state('');
  let erro = $state('');
  let nota = $state('');
  let gravacao = $state.raw<EstadoGravacao>({ pendente: false, erro: null });

  const vivos = $derived(mundos.filter((m) => !m.apagadoEm));
  const apagados = $derived(mundos.filter((m) => m.apagadoEm));
  const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));
  async function tentar(f: () => Promise<void>, oQue: string) {
    erro = '';
    try {
      await f();
    } catch (e) {
      erro = `${oQue}: ${mensagem(e)}`;
    }
    ocupado = '';
  }
  const recarregar = async () => void (mundos = await listarMundos(await abrirDisco()));

  async function comecar() {
    await galeriaEmDia().catch(() => {});
    await gravador.descarregar();
    await tentar(async () => {
      const r = await migrarDiarios(await abrirDisco(), localStorage);
      if (r.migrados) nota = `${r.migrados === 1 ? 'O seu diário virou um mural' : `Os seus ${r.migrados} diários viraram murais`} do mundo “Meu mundo”. Os originais continuam guardados.`;
      if (r.ilegiveis) nota += ' Há um diário antigo que não deu para ler; ele continua guardado como estava.';
    }, 'Não foi possível trazer os diários antigos (eles continuam guardados)');
    const antes = erro;
    await tentar(recarregar, 'Não foi possível ler os mundos');
    erro ||= antes;
    carregando = false;
  }

  onMount(() => {
    const parar = gravador.assinar((e) => (gravacao = e));
    void comecar();
    // trocar de tela só depois de escrito; se não deu, a pessoa decide
    registrarGuarda(async () => (await gravador.descarregar()) || confirmar({ titulo: 'Mudanças não salvas', texto: 'Não foi possível salvar as últimas mudanças do mundo. Sair mesmo assim?', confirmar: 'Sair mesmo assim', cancelar: 'Ficar', perigo: true }));
    const guardar = () => void gravador.descarregar();
    window.addEventListener('pagehide', guardar);
    return () => {
      window.removeEventListener('pagehide', guardar);
      registrarGuarda(null);
      parar();
      guardar();
    };
  });

  // ---------- abrir, criar, apagar ----------
  async function abrir(id: string) {
    await tentar(async () => {
      nota = '';
      oficina = new Oficina(await carregarMundo(await abrirDisco(), id));
    }, 'O mundo não abriu (os arquivos continuam como estavam)');
  }
  /** o livro que está saindo da estante; o mundo é lido enquanto ele voa */
  let voo = $state.raw<{ id: string; nome: string; livro: LivroDoMundo; capa?: string; de: DOMRect } | null>(null);
  let lida = $state.raw<Oficina | null>(null);
  async function abrirLivro(m: { id: string; nome: string; livro?: LivroDoMundo; capa?: string }, onde: Element | null | undefined) {
    if (voo) return;
    if (!onde || !dur(1)) return void (await abrir(m.id));
    lida = null;
    nota = '';
    voo = { id: m.id, nome: m.nome, livro: livroDe(m), capa: m.capa, de: onde.getBoundingClientRect() };
    await tentar(async () => void (lida = new Oficina(await carregarMundo(await abrirDisco(), m.id))), 'O mundo não abriu (os arquivos continuam como estavam)');
    if (!lida) voo = null;
  }
  async function voltar() {
    await gravador.descarregar();
    oficina = null;
    await tentar(recarregar, 'Não foi possível ler os mundos');
  }
  const foco = (el: HTMLInputElement) => el.focus();
  let criando = $state(false);
  let nome = $state('');
  let capa = $state('');
  let livro = $state.raw<LivroDoMundo>({ cor: 0, emblema: 'letra' });
  function novo() {
    // a primeira cor que ainda não está na estante
    const usadas = new Set(vivos.map((m) => livroDe(m).cor));
    livro = { cor: Math.max(0, [0, 1, 2, 3, 4, 5, 6, 7, 8].findIndex((i) => !usadas.has(i))), emblema: 'letra' };
    criando = true;
  }
  async function criar(ev: Event) {
    ev.preventDefault();
    if (!nome.trim() || ocupado) return;
    ocupado = 'Criando…';
    await tentar(async () => {
      const m = await criarMundo(await abrirDisco(), nome, capa || undefined, livro);
      const abrindo = abrirLivro(m, document.querySelector('[data-livro-novo]'));
      criando = false;
      nome = capa = '';
      await abrindo;
    }, 'Não foi possível criar o mundo');
  }
  async function apagar(id: string, nomeDele: string) {
    if (!(await confirmar({ titulo: 'Apagar o mundo', texto: `Mandar “${nomeDele}” para a lixeira? Dá para restaurar na lista de mundos.`, confirmar: 'Apagar o mundo', perigo: true }))) return;
    await tentar(async () => {
      await gravador.descarregar();
      await mudarMundo(await abrirDisco(), id, (m) => ({ ...m, apagadoEm: agoraIso() }));
      oficina = null;
      await recarregar();
    }, 'Não foi possível apagar o mundo');
  }
  async function restaurar(id: string) {
    await tentar(async () => {
      await mudarMundo(await abrirDisco(), id, (m) => {
        const volta = { ...m };
        delete volta.apagadoEm;
        return volta;
      });
      await recarregar();
    }, 'Não foi possível restaurar o mundo');
  }
  async function apagarDeVez(id: string, nomeDele: string) {
    if (!(await confirmar({ titulo: 'Apagar de vez', texto: `Apagar “${nomeDele}” e tudo o que está nele? Não dá para desfazer. As imagens continuam na Galeria.`, confirmar: 'Apagar de vez', perigo: true }))) return;
    await tentar(async () => {
      await apagarMundoDeVez(await abrirDisco(), id);
      await recarregar();
    }, 'Não foi possível apagar o mundo');
  }

  // ---------- exportar e importar ----------
  async function exportar(semMestre: boolean) {
    const o = oficina;
    if (!o) return;
    await tentar(async () => {
      // o que ainda está na tela (texto sendo escrito) entra na exportação
      await gravador.descarregar();
      const r = await exportarMundo(o.carregado(), lerArquivoBiblioteca, semMestre, cobrirImagem);
      const url = URL.createObjectURL(new Blob([r.texto], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${o.meta.nome.replace(/[<>:"/\\|?*]/g, ' ').trim() || 'mundo'}${semMestre ? ' (sem segredos)' : ''}${EXTENSAO}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      nota = `Mundo exportado para a pasta de downloads.${r.faltaram ? ` ${r.faltaram === 1 ? 'Uma imagem não foi encontrada e ficou' : `${r.faltaram} imagens não foram encontradas e ficaram`} de fora.` : ''}`;
    }, 'Não foi possível exportar');
  }
  async function importar(ev: Event) {
    const campo = ev.currentTarget as HTMLInputElement;
    const f = campo.files?.[0];
    campo.value = '';
    if (!f) return;
    ocupado = 'Importando…';
    nota = '';
    await tentar(async () => {
      if (f.size > LIMITES.arquivo) throw new Error('arquivo grande demais');
      const r = await importarMundo(await abrirDisco(), await f.text(), async (pasta, n, bytes) => (await salvarItem(pasta, n, bytes)).caminho);
      await recarregar();
      nota = `“${r.nome}” foi importado como um mundo novo.`;
    }, 'Não foi possível importar o arquivo');
  }
</script>

<div class="mu mundos-tela">
  {#if gravacao.erro}
    <p class="mu-erro faixa" role="alert">Não foi possível salvar: {gravacao.erro} <button type="button" class="mu-b mini" onclick={() => gravador.descarregar()}>Tentar de novo</button></p>
  {/if}
  {#if erro}<p class="mu-erro faixa" role="alert">{erro}</p>{/if}
  {#if nota}
    <p class="nota" role="status"><span>{nota}</span><button type="button" class="mu-b ico mini solto" aria-label="Fechar o aviso" onclick={() => (nota = '')}><X size={13} /></button></p>
  {/if}

  <div class="resto">
    {#if oficina}
      {#key oficina}
        <TelaMundo {oficina} {personagens} {campanhas} erroSalvar={!!gravacao.erro} onvoltar={voltar} onexportar={exportar} onapagar={() => apagar(oficina!.id, oficina!.meta.nome)} {onabrirficha} />
      {/key}
    {:else}
      <div class="lista">
        <div class="meio">
          <header>
            <div>
              <h2><Anvil size={22} /> Mundos</h2>
              <p class="mu-vazio">Seus mundos de jogo: pessoas, lugares, histórias e murais. Ficam neste computador.</p>
            </div>
            {#if vivos.length}
              <div class="acoes">
                <label class="mu-b arquivo"><Upload size={14} /> Importar<input type="file" accept={`${EXTENSAO},.json`} aria-label="Importar um mundo" onchange={importar} /></label>
                <button type="button" class="mu-b pri" onclick={novo}><Plus size={14} /> Criar mundo</button>
              </div>
            {/if}
          </header>
          {#if ocupado}<p role="status">{ocupado}</p>{/if}
          {#if carregando}
            <p class="mu-vazio">Abrindo…</p>
          {:else if !vivos.length}
            <div class="vazio">
              <Anvil size={40} />
              <p>Nenhum mundo ainda. Comece dando um nome ao seu.</p>
              <button type="button" class="mu-b pri" onclick={novo}><Plus size={14} /> Criar mundo</button>
              <label class="mu-b solto arquivo"><Upload size={14} /> Importar um arquivo<input type="file" accept={`${EXTENSAO},.json`} aria-label="Importar um mundo" onchange={importar} /></label>
            </div>
          {:else}
            <ul class="cartoes">
              {#each vivos as m, i (m.id)}
                <li style:--i={Math.min(i, 12)}>
                  {#if m.quebrado}
                    <div class="quebrado" role="note">
                      <strong>Um mundo não abriu</strong>
                      <span>{m.quebrado}. A pasta <code>mundos/{m.id}</code> continua como estava.</span>
                    </div>
                  {:else}
                    <button type="button" class="cartao" class:fora={voo?.id === m.id} title={m.nome} onclick={(e) => abrirLivro(m, e.currentTarget.querySelector('.livro'))}>
                      <span class="livro"><CapaDeLivro nome={m.nome} livro={livroDe(m)} capa={m.capa} /></span>
                    </button>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
          {#if apagados.length}
            <details class="apagados">
              <summary><Trash2 size={13} /> Mundos na lixeira ({apagados.length})</summary>
              <ul>
                {#each apagados as m (m.id)}
                  <li><span>{m.nome}</span>
                    <button type="button" class="mu-b mini" aria-label={`Restaurar ${m.nome}`} onclick={() => restaurar(m.id)}><RotateCcw size={12} /> Restaurar</button>
                    <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${m.nome}`} onclick={() => apagarDeVez(m.id, m.nome)}>Apagar de vez</button></li>
                {/each}
              </ul>
            </details>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</div>

{#if criando}
  <div class="mu">
    <div class="mu-fundo" role="presentation">
      <div class="mu-modal largo" role="dialog" aria-modal="true" aria-label="Criar mundo" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); criando = false; } }}>
      <form onsubmit={criar}>
        <h2>Criar mundo</h2>
        <EscolherCapa {nome} bind:livro bind:capa>
          <label class="campo">Nome do mundo
            <input type="text" maxlength="80" placeholder="Ex.: Arton" bind:value={nome} use:foco />
          </label>
        </EscolherCapa>
        <div class="mu-botoes">
          <button type="button" class="mu-b" onclick={() => (criando = false)}>Cancelar</button>
          <button type="submit" class="mu-b pri" disabled={!nome.trim()}>Criar</button>
        </div>
      </form>
      </div>
    </div>
  </div>
{/if}
{#if voo}<AbrirLivro nome={voo.nome} livro={voo.livro} capa={voo.capa} de={voo.de} carregado={!!lida} onaberto={() => (oficina = lida)} onfim={() => { voo = null; lida = null; }} />{/if}

<style>
  .mundos-tela { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .resto { flex: 1; min-height: 0; }
  .faixa { border-bottom: 1px solid var(--borda); }
  .nota { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0; padding: 7px 14px; border-bottom: 1px solid var(--borda); background: var(--sel); font-size: 13px; }
  .lista { height: 100%; overflow-y: auto; }
  .meio { max-width: 940px; margin: 0 auto; padding: 28px 32px 40px; display: flex; flex-direction: column; gap: 18px; }
  header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 26px; }
  header p { margin: 4px 0 0; }
  .acoes { display: flex; gap: 8px; }
  .arquivo { position: relative; }
  .arquivo input { position: absolute; inset: 0; opacity: 0; cursor: pointer; font-size: 0; }
  .arquivo:focus-within { outline: 2px solid var(--sage); }
  .vazio { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 48px 16px; text-align: center; color: var(--muted); }
  .vazio p { margin: 0; color: var(--texto); }
  .cartoes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, 172px); gap: 30px 28px; padding: 8px 4px; }
  .cartao { display: block; width: 100%; aspect-ratio: 2 / 3; padding: 0; border: 0; border-radius: 3px 7px 7px 3px; background: none; font: inherit; cursor: pointer; perspective: 900px; }
  .cartao:focus-visible { outline: 2px solid var(--sage); outline-offset: 5px; }
  .cartao.fora { visibility: hidden; }
  /* os livros chegam à estante um depois do outro */
  .cartoes li { animation: chega 0.26s cubic-bezier(0.25, 0.1, 0.2, 1) backwards; animation-delay: calc(var(--i) * 28ms); }
  @keyframes chega { from { opacity: 0; translate: 0 14px; } }
  .livro { position: relative; display: block; width: 100%; height: 100%; transform-origin: 0 50%; transition: transform 180ms ease; }
  /* o miolo: as folhas que aparecem à direita e embaixo da capa */
  .livro::before { content: ''; position: absolute; z-index: -1; inset: 3px -5px -5px 3px; border-radius: 2px 5px 5px 2px; background: repeating-linear-gradient(90deg, #e9dfc6 0 1px, #c9bb97 1px 2px); box-shadow: 3px 5px 10px rgba(0, 0, 0, 0.35); }
  .cartao:hover .livro { transform: translateY(-5px) rotateY(-9deg); }
  .quebrado { height: 100%; box-sizing: border-box; display: flex; flex-direction: column; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); padding: 12px; gap: 6px; border-color: var(--erro); font-size: 12.5px; }
  .quebrado code { overflow-wrap: anywhere; }
  .apagados summary { cursor: pointer; color: var(--muted); font-size: 13px; }
  .apagados ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .apagados li { display: flex; align-items: center; gap: 8px; }
  .apagados li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  form { display: flex; flex-direction: column; gap: 12px; }
  .campo { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
</style>
