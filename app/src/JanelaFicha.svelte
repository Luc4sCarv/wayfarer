<script lang="ts">
  import { onMount } from 'svelte';
  import { emit, listen } from '@tauri-apps/api/event';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import TitleBar from './lib/inicio/TitleBar.svelte';
  import { TELAS_ATIVAS } from './lib/telasDoSistema';
  import { CH_FICHAS, carregarFichas, salvarFichas } from './lib/armazenamentoApp';
  import { atualizarFicha, criarFichaSalva, mesclarFicha } from './lib/fichas';
  import { fichaParaJson } from './lib/regras/ficha';
  import type { Ficha as FichaT } from './lib/regras/tipos';
  import { noTauri } from './lib/janelas';
  import { EVENTO_MIRANDO, EVENTO_ROLAGEM, RENOVA_MS, mesaAtivaPara } from './lib/rede/ponte';
  import type { ResultadoFicha } from './lib/rolagensFicha';

  let { id }: { id: string } = $props();

  const { Ficha } = TELAS_ATIVAS;
  const inicialSalva = carregarFichas().find((s) => s.id === id) ?? null;
  let dados: FichaT | null = $state(inicialSalva?.ficha ?? null);
  /** o que o formulário desta janela leu por último: serve para saber o que foi mudado aqui */
  let base: FichaT | null = inicialSalva?.ficha ?? null;
  let ultima: string = inicialSalva ? fichaParaJson(inicialSalva.ficha) : '';
  let versao = $state(0); // sobe quando outra janela altera a ficha: remonta o formulário
  let nomeAtual = $state(inicialSalva?.ficha.nome ?? '');

  const titulo = $derived(`${nomeAtual.trim() || 'Sem nome'} — Wayfarer`);
  $effect(() => {
    document.title = titulo;
    if (noTauri()) void getCurrentWindow().setTitle(titulo);
  });

  function fechar() {
    if (noTauri()) void getCurrentWindow().close();
    else window.close();
  }

  function recarregar(f: FichaT) {
    base = f;
    ultima = fichaParaJson(f);
    dados = f;
    nomeAtual = f.nome;
    versao++;
  }

  function mudou(f: FichaT) {
    // lê a lista atual (a principal pode ter mudado outras fichas, ou o PV desta pelo combate) e grava só o que mudou aqui
    const lista = carregarFichas();
    const disco = lista.find((s) => s.id === id)?.ficha;
    const junta = disco && base ? mesclarFicha(base, f, disco) : f;
    base = f;
    ultima = fichaParaJson(f);
    nomeAtual = junta.nome;
    const nova = atualizarFicha(lista, id, junta);
    if (nova !== lista) salvarFichas(nova);
    // o disco tinha algo que este formulário não mostra: remonta com a ficha junta
    if (fichaParaJson(junta) !== ultima) recarregar(junta);
  }

  async function voltarPrincipal() {
    if (noTauri()) await emit('ficha-voltar', id);
    fechar();
  }

  // ficha ligada ao chat de uma mesa aberta na janela principal: as rolagens vão para lá (em vez do toast)
  let mesaAtiva = $state(mesaAtivaPara(id));
  function rolou(r: ResultadoFicha) {
    void emit(EVENTO_ROLAGEM, { fichaId: id, resultado: r });
  }
  // ataque com alvo: a escolha é no mapa, na janela da mesa
  let mirando = $state(false);
  let tMirando: ReturnType<typeof setTimeout> | undefined;
  onMount(() => {
    if (!noTauri()) return;
    const desligar = listen<{ fichaId?: string }>(EVENTO_MIRANDO, (e) => {
      if (e.payload?.fichaId !== id) return;
      mirando = true;
      clearTimeout(tMirando);
      tMirando = setTimeout(() => (mirando = false), 8000);
    });
    return () => {
      clearTimeout(tMirando);
      void desligar.then((f) => f()).catch(() => {});
    };
  });

  onMount(() => {
    const velha = setInterval(() => (mesaAtiva = mesaAtivaPara(id)), RENOVA_MS / 2);
    const h = (e: StorageEvent) => {
      mesaAtiva = mesaAtivaPara(id);
      if (e.key !== CH_FICHAS && e.key !== null) return;
      const s = carregarFichas().find((x) => x.id === id);
      if (!s) return fechar(); // excluída na principal
      if (fichaParaJson(s.ficha) !== ultima) recarregar(s.ficha);
    };
    window.addEventListener('storage', h);
    return () => {
      clearInterval(velha);
      window.removeEventListener('storage', h);
    };
  });

  // importar dentro da janela separada: cria ficha nova na lista (abre na principal ao voltar)
  function importar(f: FichaT) {
    const lista = carregarFichas();
    salvarFichas([...lista, criarFichaSalva(f)]);
  }
</script>

<div class="janela">
  <TitleBar {titulo} />
  {#if mirando}
    <div class="mirando" role="status">Escolha o alvo na janela da mesa. <button type="button" onclick={() => (mirando = false)}>Ok</button></div>
  {/if}
  <div class="ficha-area">
    {#if dados}
      {#key versao}
        <Ficha inicial={dados} onmudar={mudou} onvoltar={voltarPrincipal} onimportar={importar} rotuloVoltar="← Voltar para a janela principal" uiId={id} onrolar={mesaAtiva && noTauri() ? rolou : undefined} />
      {/key}
    {:else}
      <p>Ficha não encontrada.</p>
    {/if}
  </div>
</div>

<style>
  .mirando { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 7px 12px; background: var(--painel); border-bottom: 1px solid var(--aviso); color: var(--texto); font-size: 13px; }
  .mirando button { padding: 2px 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .janela { display: flex; flex-direction: column; height: 100vh; background: var(--janela); }
  .ficha-area { flex: 1; min-height: 0; overflow-y: auto; background: var(--painel-2); }
</style>
