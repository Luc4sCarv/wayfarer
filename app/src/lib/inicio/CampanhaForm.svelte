<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import { dur } from '../anim';
  import EscolherSistema from './EscolherSistema.svelte';
  import CapaCampo from './CapaCampo.svelte';
  import ListaLivros from '../ui/ListaLivros.svelte';
  import { LIVROS } from '../livros/instalados';
  import { carregarLivrosPadrao } from '../livros/preferencias';
  import { aplicarCapa, type EscolhaCapa } from '../capa';
  import { SISTEMA_PADRAO, novoIdCampanha, type Campanha, type DadosCampanha, type Papel } from '../campanhas';
  import type { FichaSalva } from '../fichas';

  let { inicial = null, fichas = [], sistema = SISTEMA_PADRAO, urlArte = () => '', onsalvar, oncancelar }: { inicial?: Campanha | null; fichas?: FichaSalva[]; sistema?: string; urlArte?: (rel: string) => string; onsalvar: (d: DadosCampanha) => void; oncancelar: () => void } = $props();

  let nome = $state(inicial?.nome ?? '');
  // svelte-ignore state_referenced_locally
  let sis = $state(inicial?.sistema ?? sistema);
  let papel: Papel = $state(inicial?.papel ?? 'mestre');
  let numero = $state(inicial?.sessaoAtual.numero ?? 1);
  let titulo = $state(inicial?.sessaoAtual.titulo ?? '');
  let fichaId = $state(inicial?.fichaId ?? '');
  // campanha nova nasce com o padrão de Configurações; a que já existe, com o que tinha (sem o campo = só o Básico)
  let livros = $state(inicial ? [...(inicial.livros ?? [])] : carregarLivrosPadrao());
  let erro = $state('');
  let capa: EscolhaCapa = $state({ tipo: 'manter' });
  const id = inicial?.id ?? novoIdCampanha();
  let salvando = $state(false);
  let campoNome: HTMLInputElement | undefined = $state();
  $effect(() => { campoNome?.focus(); });

  async function enviar(e: Event) {
    e.preventDefault();
    if (!nome.trim()) {
      erro = 'Dê um nome à campanha para continuar.';
      campoNome?.focus();
      return;
    }
    if (salvando) return;
    salvando = true;
    try {
      const arte = await aplicarCapa(id, inicial?.arte, capa);
      onsalvar({ id, nome, papel, sistema: sis, numeroSessao: numero, tituloSessao: titulo, fichaId: fichaId || undefined, ...(arte !== undefined ? { arte } : {}), ...(papel === 'mestre' ? { livros: $state.snapshot(livros) } : {}) });
    } catch (err) {
      erro = `Não foi possível salvar a imagem: ${err instanceof Error ? err.message : err}`;
      salvando = false;
    }
  }
</script>

<div class="fundo" transition:fade|global={{ duration: dur(160) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && oncancelar()}>
  <form class="modal" transition:scale|global={{ duration: dur(180), start: 0.96 }} onsubmit={enviar}>
    <h2>{inicial ? 'Editar campanha' : 'Nova campanha'}</h2>
    <label>Nome <input bind:this={campoNome} bind:value={nome} maxlength="60" placeholder="Ex.: A Maldição de Valkaria" aria-invalid={!!erro && !nome.trim()} class:invalido={!!erro && !nome.trim()} oninput={() => (erro = '')} /></label>
    {#if inicial}<p class="sis">Sistema: <strong>{sis}</strong></p>{:else}<EscolherSistema bind:valor={sis} />{/if}
    <label>Seu papel
      <select bind:value={papel}>
        <option value="mestre">Mestre (conduz o jogo)</option>
        <option value="jogador">Jogador</option>
      </select>
    </label>
    <div class="linha">
      <label class="num">Sessão nº <input type="number" min="1" bind:value={numero} /></label>
      <label class="gr">Título da sessão (opcional) <input bind:value={titulo} maxlength="80" placeholder="Ex.: A chegada à taverna" /></label>
    </div>
    <CapaCampo arte={inicial?.arte} {urlArte} bind:escolha={capa} />
    {#if papel === 'mestre' && LIVROS.length > 1}
      <fieldset class="livros-mesa">
        <legend>Livros desta mesa</legend>
        <ListaLivros escolhidos={livros} onmudar={(ids) => (livros = ids)} />
      </fieldset>
    {/if}
    {#if papel === 'jogador' && fichas.length}
      <label>Ficha vinculada (opcional)
        <select bind:value={fichaId}>
          <option value="">Nenhuma</option>
          {#each fichas as s (s.id)}<option value={s.id}>{s.ficha.nome.trim() || 'Sem nome'}</option>{/each}
        </select>
      </label>
    {/if}
    {#if erro}<p class="erro">{erro}</p>{/if}
    <div class="acoes">
      <button type="button" class="sec" onclick={oncancelar}>Cancelar</button>
      <button type="submit" class="pri" disabled={salvando}>{inicial ? 'Salvar' : 'Criar campanha'}</button>
    </div>
  </form>
</div>

<style>
  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 10; }
  .modal { width: 440px; max-width: 92vw; max-height: 92vh; overflow-y: auto; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); padding: 22px; display: flex; flex-direction: column; gap: 14px; box-shadow: var(--elev-3); }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 24px; margin: 0; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }
  input, select { padding: 9px 11px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  input:focus, select:focus { outline: 1px solid var(--sage); }
  input.invalido { border-color: var(--erro); }
  .sis { margin: 0; font-size: 12px; color: var(--muted); }
  .sis strong { color: var(--texto-2); font-weight: 500; }
  .linha { display: flex; gap: 10px; }
  .num { width: 100px; }
  .gr { flex: 1; }
  .erro { color: var(--erro); margin: 0; font-size: 12.5px; }
  .livros-mesa { margin: 0; padding: 0; border: 0; min-width: 0; }
  .livros-mesa legend { padding: 0; font-size: 12px; color: var(--muted); }
  .acoes { display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px; }
  .sec, .pri { padding: 9px 16px; border-radius: var(--raio); font-size: 13px; font-weight: 500; cursor: pointer; }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
</style>
