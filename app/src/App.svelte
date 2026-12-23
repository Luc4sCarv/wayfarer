<script lang="ts">
  import { avisar } from './lib/ui/confirmar';
  import { onMount } from 'svelte';
  import logoUrl from './assets/logo.png';
  import { LayoutGrid, Map, IdCard, FlaskConical, CircleDashed, NotebookPen, Settings, LogIn, Globe, ChevronUp, Check } from 'lucide-svelte';
  import { listen } from '@tauri-apps/api/event';
  import TitleBar from './lib/inicio/TitleBar.svelte';
  import Fichas from './lib/inicio/Fichas.svelte';
  import Ficha from './Ficha.svelte';
  import Assistente from './lib/criacao/Assistente.svelte';
  import Inicio from './lib/inicio/Inicio.svelte';
  import Mesa from './lib/inicio/Mesa.svelte';
  import { nomeParaMesa } from './lib/inicio/textos';
  import Entrar from './lib/inicio/Entrar.svelte';
  import PerfilInicial from './lib/inicio/PerfilInicial.svelte';
  import { carregarCampanhasJogo, carregarSnapshotJogo, criarPerfil, obterOuMigrarPerfil, salvarPerfil, sairDaCampanhaJogo as removerCampanhaJogo, type CampanhaDoJogador, type Perfil } from './lib/perfil';
  import type { ClienteRede } from './lib/rede/cliente';
  import MesaJogador from './lib/mesa/MesaJogador.svelte';
  import Configuracoes from './lib/inicio/Configuracoes.svelte';
  import HomebrewHost from './lib/ui/HomebrewHost.svelte';
  import { podeSair } from './lib/ui/guardaSaida';
  import Tokens from './lib/inicio/Tokens.svelte';
  import Diario from './lib/diario/Diario.svelte';
  import Mapas from './lib/inicio/Mapas.svelte';
  import { arquivosDisponivel, iniciarUrls, removerRetrato, urlArquivo } from './lib/arquivos';
  import { proximaFrase } from './lib/frases';
  import { atualizarFicha, criarFichaSalva, duplicarFicha, excluirFicha, type FichaSalva } from './lib/fichas';
  import { fichaNova } from './lib/regras/ficha';
  import type { Ficha as FichaT } from './lib/regras/tipos';
  import { registrarJogo, vincularFicha, type Campanha } from './lib/campanhas';
  import { abrirFichaNav, abrirMesaNav, breadcrumb, irPara, sairDaMesaNav, type Tela } from './lib/navegacao';
  import { SISTEMAS, sistemaPorId } from './lib/sistemas';
  import { alternarLateral, aplicarArraste, larguraEfetiva } from './lib/lateral';
  import { abrirOuFocarJanelaFicha, focarJanelaFicha, janelasFichaAbertas, noTauri } from './lib/janelas';
  import {
    CH_FICHAS,
    carregarCampanhas,
    carregarFichas,
    carregarLateral,
    carregarNome,
    carregarSistemaId,
    salvarSistemaId,
    salvarCampanhas,
    salvarFichas,
    salvarLateral,
    salvarNome,
  } from './lib/armazenamentoApp';

  // URLs de arquivos do disco (asset protocol): só no Tauri, depois de descobrir a pasta de dados
  let baseArquivos = $state(false);
  const urlArte = $derived((rel: string) => (baseArquivos || /^(data:|https?:|blob:)/i.test(rel) ? urlArquivo(rel) : ''));
  onMount(() => {
    if (arquivosDisponivel()) void iniciarUrls().then(() => (baseArquivos = true)).catch(() => {});
  });

  let tela = $state<Tela>('inicio');
  let fichaId: string | null = $state(null);
  let frase = $state(proximaFrase(null));
  let mesaId: string | null = $state(null);
  // jogador conectado a uma mesa em rede (IP + código)
  type SessaoRede = { cliente: ClienteRede; fichaId: string | undefined; nomeMestre: string; endereco: string; codigo: string };
  let sessaoRede = $state<SessaoRede | null>(null);
  // jogador abrindo uma campanha salva SEM o mestre (modo teste; o snapshot vem do armazenamento)
  type SessaoOffline = { campanhaId: string; nome: string; snapshot: unknown; fichaId: string | undefined };
  let sessaoOffline = $state<SessaoOffline | null>(null);
  let campanhasJogo = $state<CampanhaDoJogador[]>(carregarCampanhasJogo());
  const atualizarCampanhasJogo = () => (campanhasJogo = carregarCampanhasJogo());
  // popup "Entrar numa campanha" (por cima de qualquer tela); reconectando = campanha salva (usa o código guardado)
  let entrarAberto = $state(false);
  let reconectando = $state<CampanhaDoJogador | null>(null);
  async function abrirEntrar(c: CampanhaDoJogador | null = null) {
    // entrar numa campanha troca a tela inteira: a edição aberta se perderia
    if (!(await podeSair())) return;
    reconectando = c;
    entrarAberto = true;
  }
  function fecharEntrar() {
    entrarAberto = false;
    reconectando = null;
  }
  function entrouNaRede(cliente: ClienteRede, fichaId: string | undefined, info: { endereco: string; codigo: string }) {
    fecharEntrar();
    sessaoRede = { cliente, fichaId, nomeMestre: cliente.atual.jogadores.find((j) => j.papel === 'mestre')?.nome ?? '', ...info };
    tela = 'mesa-rede';
  }
  function sairDaRede() {
    sessaoRede?.cliente.desconectar();
    sessaoRede = null;
    tela = 'inicio';
    atualizarCampanhasJogo();
  }
  function abrirOffline(c: CampanhaDoJogador) {
    const snapshot = carregarSnapshotJogo(c.campanhaId);
    if (!snapshot) return;
    sessaoOffline = { campanhaId: c.campanhaId, nome: c.nome, snapshot, fichaId: c.fichaId && fichas.some((f) => f.id === c.fichaId) ? c.fichaId : undefined };
    tela = 'mesa-offline';
  }
  function sairDoOffline() {
    sessaoOffline = null;
    tela = 'inicio';
    atualizarCampanhasJogo();
  }
  // "Reconectar": abre o popup com o código salvo e já tenta entrar; se falhar, o jogador cola um link novo
  function reconectar(c: CampanhaDoJogador) {
    abrirEntrar(c);
  }
  function sairDaCampanha(c: CampanhaDoJogador) {
    campanhasJogo = removerCampanhaJogo(c.campanhaId);
  }
  let origemMesa: Tela | undefined = $state(undefined);
  let campanhas: Campanha[] = $state(carregarCampanhas());
  // perfil do PC: migra o "Seu nome" antigo sem perguntar; null = primeira abertura (tela de criação)
  let perfil = $state<Perfil | null>(obterOuMigrarPerfil(carregarNome()));
  const nome = $derived(perfil?.nome ?? '');
  let sistemaId = $state(carregarSistemaId());
  const sistema = $derived(sistemaPorId(sistemaId));
  let menuSistema = $state(false);
  function escolherSistema(id: string) {
    sistemaId = id;
    salvarSistemaId(id);
    menuSistema = false;
  }
  let erroSalvar = $state(false);
  let fichas: FichaSalva[] = $state(carregarFichas());
  let emJanela: string[] = $state([]);
  let lateral = $state(carregarLateral());
  let arrastando = $state(false);
  let animando = $state(false); // true por um instante quando a lateral troca de recolhida/expandida
  let tAnim: ReturnType<typeof setTimeout> | undefined;
  function definirLateral(nova: typeof lateral) {
    if (nova.recolhida !== lateral.recolhida) {
      animando = true;
      clearTimeout(tAnim);
      tAnim = setTimeout(() => (animando = false), 360);
    }
    lateral = nova;
  }

  async function navegar(destino: Tela) {
    if (destino !== tela && !(await podeSair())) return;
    const e = irPara({ tela, fichaId, frase }, destino);
    if (e.tela !== 'mesa' && e.tela !== 'mesa-jogador') mesaId = null;
    tela = e.tela;
    frase = e.frase;
  }
  function abrirFicha(id: string) {
    if (emJanela.includes(id)) {
      // já aberta em janela própria: só foca; se a janela sumiu, abre no frame
      void focarJanelaFicha(id).then((ok) => {
        if (ok) return;
        void atualizarJanelas();
        const e = abrirFichaNav({ tela, fichaId, frase }, id);
        tela = e.tela;
        fichaId = e.fichaId;
      });
      return;
    }
    const e = abrirFichaNav({ tela, fichaId, frase }, id);
    tela = e.tela;
    fichaId = e.fichaId;
  }
  function persistirFichas(l: FichaSalva[]) {
    if (l === fichas) return;
    fichas = l;
    erroSalvar = !salvarFichas(l);
  }
  function criarEAbrir(f: FichaT) {
    const s = criarFichaSalva(f, new Date(), sistema.nome);
    persistirFichas([...fichas, s]);
    abrirFicha(s.id);
  }
  let assistModo: 'novo' | 'continuar' | 'aleatoria' = $state('continuar');
  function abrirAssistente(m: 'novo' | 'continuar' | 'aleatoria') {
    assistModo = m;
    tela = 'assistente';
  }
  function concluirAssistente(s: FichaSalva) {
    persistirFichas([...fichas, s]);
    abrirFicha(s.id);
  }
  const fichaAtual = $derived(fichas.find((s) => s.id === fichaId) ?? null);

  async function atualizarJanelas() {
    try {
      emJanela = await janelasFichaAbertas();
    } catch {
      /* sem Tauri */
    }
  }
  async function abrirEmJanela(id: string, irParaFichas = true) {
    const s = fichas.find((x) => x.id === id);
    if (!s) return;
    try {
      await abrirOuFocarJanelaFicha(id, `${s.ficha.nome.trim() || 'Sem nome'} — Wayfarer`);
      if (irParaFichas) tela = 'fichas'; // a principal volta para o menu enquanto a ficha vive na janela própria (na mesa, fica na mesa)
      await atualizarJanelas();
    } catch (e) {
      await avisar({ texto: `Não foi possível abrir a janela: ${e instanceof Error ? e.message : e}` });
    }
  }

  function persistir(l: Campanha[]) {
    campanhas = l;
    erroSalvar = !salvarCampanhas(l);
  }
  function abrir(id: string) {
    const c = campanhas.find((x) => x.id === id);
    if (!c) return;
    persistir(registrarJogo(campanhas, id));
    const e = abrirMesaNav({ tela, fichaId, frase, mesaId, origem: origemMesa }, c);
    tela = e.tela;
    mesaId = e.mesaId ?? null;
    origemMesa = e.origem;
  }
  function sairDaMesa() {
    const e = sairDaMesaNav({ tela, fichaId, frase, mesaId, origem: origemMesa });
    tela = e.tela;
    mesaId = null;
    origemMesa = undefined;
  }
  function mudarPerfil(n: string, avatar: string) {
    if (!perfil) return;
    perfil = { id: perfil.id, nome: n, ...(avatar ? { avatar } : {}) };
    salvarPerfil(perfil);
    salvarNome(n); // mantém a chave antiga em dia (a Yura/mesa ainda lê nome em alguns pontos)
  }
  function criouPerfil(n: string, avatar: string) {
    perfil = criarPerfil(n, avatar || undefined);
    salvarNome(n);
  }

  // ---- barra lateral ----
  function iniciarArraste(e: PointerEvent) {
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const l0 = larguraEfetiva(lateral);
    arrastando = true;
    const mover = (ev: PointerEvent) => {
      definirLateral(aplicarArraste(lateral, l0 + (ev.clientX - x0)));
    };
    const soltar = () => {
      arrastando = false;
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      salvarLateral(lateral);
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }
  function alternar() {
    definirLateral(alternarLateral(lateral));
    salvarLateral(lateral);
  }

  onMount(() => {
    // fichas editadas na janela separada chegam aqui pelo evento "storage"
    const aoArmazenar = (e: StorageEvent) => {
      if (e.key === CH_FICHAS || e.key === null) fichas = carregarFichas();
    };
    window.addEventListener('storage', aoArmazenar);
    window.addEventListener('focus', atualizarJanelas);
    void atualizarJanelas();
    let desligar: Promise<() => void> | null = null;
    if (noTauri()) {
      desligar = listen<string>('ficha-voltar', (e) => {
        void atualizarJanelas();
        const e2 = abrirFichaNav({ tela, fichaId, frase }, e.payload);
        fichas = carregarFichas();
        tela = e2.tela;
        fichaId = e2.fichaId;
      });
    }
    return () => {
      window.removeEventListener('storage', aoArmazenar);
      window.removeEventListener('focus', atualizarJanelas);
      void desligar?.then((f) => f());
    };
  });

  const itens: { id: Tela; rotulo: string; icone: typeof LayoutGrid }[] = [
    { id: 'inicio', rotulo: 'Início', icone: LayoutGrid },
    { id: 'mapas', rotulo: 'Mapas e recursos', icone: Map },
    { id: 'fichas', rotulo: 'Fichas', icone: IdCard },
    { id: 'homebrew', rotulo: 'Homebrew', icone: FlaskConical },
    { id: 'tokens', rotulo: 'Tokens', icone: CircleDashed },
    { id: 'diario', rotulo: 'Diário', icone: NotebookPen },
  ];
  const migalhas = $derived(breadcrumb(tela, fichaAtual?.ficha.nome ?? ''));
  const mesa = $derived(campanhas.find((c) => c.id === mesaId) ?? null);
  const naMesa = $derived(tela === 'mesa-jogador' || tela === 'mesa' ? mesa : null);
  const campanhaRede = $derived(
    sessaoRede && tela === 'mesa-rede'
      ? ({ id: 'rede-local', nome: sessaoRede.nomeMestre ? `Mesa de ${sessaoRede.nomeMestre}` : 'Mesa em rede', sistema: sistema.nome, papel: 'jogador', fichaId: sessaoRede.fichaId, sessaoAtual: { numero: 1, titulo: '' }, ultimoJogo: '' } satisfies Campanha)
      : null,
  );
  const campanhaOffline = $derived(
    sessaoOffline && tela === 'mesa-offline'
      ? ({ id: 'offline-' + sessaoOffline.campanhaId, nome: sessaoOffline.nome, sistema: sistema.nome, papel: 'jogador', fichaId: sessaoOffline.fichaId, sessaoAtual: { numero: 1, titulo: '' }, ultimoJogo: '' } satisfies Campanha)
      : null,
  );
  // lê do disco antes: a ficha aberta em janela separada pode ter gravado sem o aviso ter chegado ainda
  const gravarFicha = (id: string, f: FichaT) => persistirFichas(atualizarFicha(carregarFichas(), id, f));
</script>

<svelte:window onclick={() => (menuSistema = false)} onkeydown={(e) => e.key === 'Escape' && (menuSistema = false)} />

<div class="janela">
  <TitleBar titulo={naMesa?.nome ?? campanhaRede?.nome ?? campanhaOffline?.nome ?? ''} />
  {#if !perfil}
    <div class="shell"><main class="painel"><div class="conteudo"><PerfilInicial urlArte={urlArte} onconcluir={criouPerfil} /></div></main></div>
  {:else if naMesa}
    {#key naMesa.id}
      <MesaJogador
        campanha={naMesa}
        {fichas}
        nomeUsuario={nomeParaMesa(nome, naMesa.papel)}
        onsair={sairDaMesa}
        onvincular={(id) => persistir(vincularFicha(campanhas, naMesa.id, id))}
        onabrirficha={noTauri() ? (id) => abrirEmJanela(id, false) : undefined}
        oncriarficha={(s) => persistirFichas([...fichas, s])}
        papel={naMesa.papel}
        onalterarficha={gravarFicha}
      />
    {/key}
  {:else if campanhaRede && sessaoRede}
    {#key sessaoRede.cliente}
      <MesaJogador
        campanha={campanhaRede}
        {fichas}
        nomeUsuario={nomeParaMesa(nome, 'jogador')}
        onsair={sairDaRede}
        onvincular={(id) => sessaoRede && (sessaoRede = { ...sessaoRede, fichaId: id })}
        onabrirficha={noTauri() ? (id) => abrirEmJanela(id, false) : undefined}
        oncriarficha={(s) => persistirFichas([...fichas, s])}
        rede={sessaoRede.cliente}
        {perfil}
        endereco={sessaoRede.endereco}
        codigo={sessaoRede.codigo}
        onalterarficha={gravarFicha}
      />
    {/key}
  {:else if campanhaOffline && sessaoOffline}
    {#key sessaoOffline.campanhaId}
      <MesaJogador
        campanha={campanhaOffline}
        {fichas}
        nomeUsuario={nomeParaMesa(nome, 'jogador')}
        onsair={sairDoOffline}
        onvincular={(id) => sessaoOffline && (sessaoOffline = { ...sessaoOffline, fichaId: id })}
        onabrirficha={noTauri() ? (id) => abrirEmJanela(id, false) : undefined}
        oncriarficha={(s) => persistirFichas([...fichas, s])}
        {perfil}
        offline={{ campanhaId: sessaoOffline.campanhaId, snapshot: sessaoOffline.snapshot, fichaId: sessaoOffline.fichaId }}
        onalterarficha={gravarFicha}
      />
    {/key}
  {:else}
  <div class="shell">
    <aside class="lateral" class:recolhida={lateral.recolhida} class:anima={!arrastando || animando} style="width:{larguraEfetiva(lateral)}px">
      <div class="marca">
        <img class="logo" src={logoUrl} alt="" width="36" height="36" />
        <span class="marca-txt">
          <span class="marca-nome">Wayfarer</span>
          <span class="marca-sub">UNIVERSAL VIRTUAL TABLETOP</span>
        </span>
      </div>
      <nav>
        {#each itens as it (it.id)}
          <button class="nav" class:ativo={tela === it.id || (it.id === 'fichas' && (tela === 'ficha' || tela === 'assistente'))} title={lateral.recolhida ? it.rotulo : undefined} onclick={() => navegar(it.id)}>
            <it.icone size={16} /> <span class="rot">{it.rotulo}</span>
          </button>
        {/each}
      </nav>
      <div class="fim">
        <button class="nav cfg" class:ativo={tela === 'config'} title={lateral.recolhida ? 'Configurações' : undefined} onclick={() => navegar('config')}><Settings size={16} /> <span class="rot">Configurações</span></button>
        {#if SISTEMAS.length > 1}<div class="sis-wrap">
          <button class="nav sis" title={'Sistema: ' + sistema.nome} aria-haspopup="menu" aria-expanded={menuSistema} aria-label={'Sistema de jogo: ' + sistema.nome} onclick={(e) => { e.stopPropagation(); menuSistema = !menuSistema; }}>
            <Globe size={16} /> <span class="rot"><ChevronUp size={12} /></span>
          </button>
          {#if menuSistema}
            <div class="menu-sis" role="menu">
              <div class="menu-tit">Sistema de jogo</div>
              {#each SISTEMAS as s (s.id)}
                <button role="menuitem" class:marcado={s.id === sistemaId} onclick={() => escolherSistema(s.id)}>{s.nome} {#if s.id === sistemaId}<Check size={13} />{/if}</button>
              {/each}
            </div>
          {/if}
        </div>{/if}
      </div>
      <div class="alca" class:ativa={arrastando} role="separator" aria-orientation="vertical" aria-label="Redimensionar barra lateral" onpointerdown={iniciarArraste} ondblclick={alternar}></div>
    </aside>

    <main class="painel">
      <header class="topo">
        <div class="crumb">
          {#each migalhas as m, i (i)}
            {#if i > 0}<span class="sep">›</span>{/if}
            {#if i < migalhas.length - 1}
              <button class="mig" onclick={() => navegar(m.destino)}>{m.rotulo}</button>
            {:else}
              <strong>{m.rotulo}</strong>
            {/if}
          {/each}
        </div>
        {#if tela !== 'inicio'}<button class="btn-borda" onclick={() => abrirEntrar()}><LogIn size={14} /> Entrar numa campanha</button>{/if}
      </header>

      <div class="conteudo" class:sem-pad={tela === 'ficha' || tela === 'diario'}>
        {#key tela}
          <div class="pagina" class:cheia={tela === 'diario'}>
            {#if tela === 'inicio'}
              <Inicio {campanhas} {fichas} sistema={sistema.nome} {nome} {erroSalvar} {urlArte} onabrir={abrir} onmudar={persistir} onentrar={() => abrirEntrar()} {campanhasJogo} onoffline={abrirOffline} onreconectar={reconectar} onsair={sairDaCampanha} />
            {:else if tela === 'fichas'}
              <Fichas
                {fichas}
                {nome}
                {frase}
                {emJanela}
                {urlArte}
                onabrir={abrirFicha}
                onnova={() => criarEAbrir(fichaNova())}
                onguiada={abrirAssistente}
                onimportar={criarEAbrir}
                onduplicar={(id) => persistirFichas(duplicarFicha(fichas, id))}
                onexcluir={(id) => { void removerRetrato(id); persistirFichas(excluirFicha(fichas, id)); }}
              />
            {:else if tela === 'assistente'}
              <Assistente modo={assistModo} sistema={sistema.nome} onconcluir={concluirAssistente} oncancelar={() => navegar('fichas')} />
            {:else if tela === 'ficha' && fichaAtual}
              <div class="ficha-area">
                {#key fichaAtual.id}
                  <Ficha
                    inicial={fichaAtual.ficha}
                    onmudar={(f) => persistirFichas(atualizarFicha(fichas, fichaAtual.id, f))}
                    onvoltar={() => navegar('fichas')}
                    onimportar={criarEAbrir}
                    onjanela={noTauri() ? () => abrirEmJanela(fichaAtual.id) : undefined}
                    uiId={fichaAtual.id}
                  />
                {/key}
              </div>
            {:else if tela === 'homebrew'}
              <HomebrewHost pagina />
            {:else if tela === 'tokens'}
              <Tokens {fichas} onmudar={gravarFicha} />
            {:else if tela === 'config'}
              <Configuracoes {perfil} {urlArte} onperfil={mudarPerfil} />
            {:else if tela === 'mesa'}
              <Mesa campanha={mesa} onvoltar={sairDaMesa} />
            {:else if tela === 'mapas'}
              <Mapas {urlArte} {campanhas} avatar={perfil?.avatar ?? ''} onrefs={(c, av) => { persistir(c); if (perfil && (av ?? '') !== (perfil.avatar ?? '')) mudarPerfil(perfil.nome, av ?? ''); }} />
            {:else if tela === 'diario'}
              <Diario personagens={fichas.map((s) => ({ id: s.id, nome: s.ficha.nome.trim() || 'Sem nome' }))} campanhas={campanhas.map((c) => ({ id: c.id, nome: c.nome }))} />
            {/if}
          </div>
        {/key}
      </div>
    </main>
  </div>
  {/if}
  {#if entrarAberto && perfil}
    {#key reconectando?.campanhaId ?? 'novo'}<Entrar {fichas} {perfil} {urlArte} reconectar={reconectando} onentrou={entrouNaRede} onfechar={fecharEntrar} />{/key}
  {/if}
</div>

<style>
  .janela { display: flex; flex-direction: column; height: 100vh; background: var(--janela); }
  .shell { display: flex; flex: 1; min-height: 0; padding: 0 14px 14px; gap: 14px; background: var(--janela); }
  .lateral { position: relative; z-index: 3; flex: none; display: flex; flex-direction: column; padding: 6px 0; overflow: visible; }
  .marca { display: flex; align-items: center; gap: 10px; height: 62px; box-sizing: border-box; padding: 4px 8px 22px; overflow: hidden; white-space: nowrap; flex: none; }
  .logo { flex: none; width: 36px; height: 36px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); object-fit: cover; }
  .marca-nome { display: block; font-family: var(--serif); font-weight: 500; font-size: 18px; line-height: 1.1; }
  .marca-txt { min-width: 0; overflow: hidden; }
  .marca-sub { display: block; font-size: 8.5px; letter-spacing: 0.1em; white-space: nowrap; color: var(--muted); margin-top: 2px; }
  nav { display: flex; flex-direction: column; gap: 4px; }
  .nav { display: flex; align-items: center; gap: 11px; width: 100%; height: 36px; flex: none; box-sizing: border-box; padding: 0 10px; border: 0; border-radius: var(--raio); background: none; color: var(--texto-2); font-size: 13.5px; text-align: left; cursor: pointer; white-space: nowrap; overflow: hidden; }
  .nav :global(svg) { flex: none; width: 16px; height: 16px; }
  .rot { min-width: 0; overflow: hidden; text-overflow: clip; white-space: nowrap; }
  .nav:hover { background: var(--painel); }
  .nav.ativo { background: var(--sel); color: var(--sage); }
  .fim { margin-top: auto; border-top: 1px solid var(--borda); padding-top: 12px; display: flex; gap: 4px; }
  .cfg { flex: 1; min-width: 0; }
  .sis-wrap { position: relative; flex: none; }
  .sis { width: auto; }
  .recolhida .fim { flex-direction: column; }
  .recolhida .cfg, .recolhida .sis, .recolhida .sis-wrap { width: 100%; }
  .menu-sis { position: absolute; left: 0; bottom: 42px; min-width: 170px; z-index: 6; padding: 4px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); display: flex; flex-direction: column; animation: entrar 0.12s ease-out; box-shadow: var(--elev-2); }
  .recolhida .menu-sis { left: 8px; bottom: 0; transform: translateX(56px); animation: none; }
  .menu-tit { padding: 6px 10px 4px; font-size: 10.5px; letter-spacing: 0.1em; color: var(--muted); text-transform: uppercase; }
  .menu-sis button { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 8px 10px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  .menu-sis button:hover { background: var(--menu-hover); }
  .menu-sis button.marcado { color: var(--sage); }

  /* recolhida: textos fazem fade (opacidade) e os ícones deslizam para o centro dos 64 px */
  .marca-txt, .rot { opacity: 1; transition: opacity 0.12s ease-out 0.1s; }
  .recolhida .marca-txt, .recolhida .rot { opacity: 0; transition: opacity 0.08s ease-out; }
  .nav :global(svg), .logo { transition: transform 0.2s ease-out; }
  .recolhida .nav :global(svg) { transform: translateX(14px); transition: transform 0.2s ease-out 0.08s; }
  .recolhida .logo { transform: translateX(6px); transition: transform 0.2s ease-out 0.08s; }
  .lateral.anima { transition: width 0.2s ease-out; }
  .lateral.recolhida.anima { transition: width 0.2s ease-out 0.08s; }

  /* a alça é a própria linha divisória: centrada na borda esquerda do painel (14 px de vão), mesma altura do painel */
  .alca { position: absolute; top: 0; bottom: 0; right: -17px; width: 6px; cursor: col-resize; z-index: 3; }
  .alca::after { content: ''; position: absolute; top: 16px; bottom: 16px; left: 2px; width: 1px; background: transparent; transition: background-color 0.15s ease; }
  .alca:hover::after, .alca.ativa::after { background: var(--alca); }

  .painel { flex: 1; min-width: 0; display: flex; flex-direction: column; background: var(--painel-2); border: 1px solid var(--borda); border-radius: var(--raio-g); overflow: hidden; }
  .topo { display: flex; align-items: center; justify-content: space-between; padding: 0 40px; height: 60px; flex: none; border-bottom: 1px solid var(--borda); background: var(--superf); }
  .crumb { color: var(--muted); font-size: 13px; }
  .mig { background: none; border: 0; padding: 0; color: var(--muted); font: inherit; cursor: pointer; }
  .mig:hover { color: var(--texto); }
  .crumb strong { color: var(--texto); font-weight: 500; }
  .sep { margin: 0 8px; }
  .btn-borda { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12.5px; font-weight: 500; cursor: pointer; }
  .btn-borda:hover { background: var(--hover); }
  .conteudo { flex: 1; overflow-y: auto; padding: 30px 40px 24px; }
  .conteudo.sem-pad { padding: 0; }
  .pagina { animation: entrar 0.22s ease-out; }
  .pagina.cheia { height: 100%; }
  @keyframes entrar { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .ficha-area { min-height: 100%; }
</style>
