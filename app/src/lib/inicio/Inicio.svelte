<script lang="ts">
  import { Play, Plus, Clock, ArrowRight, CircleHelp, Ellipsis, LogIn } from 'lucide-svelte';
  import { fade } from 'svelte/transition';
  import { dur } from '../anim';
  import CampanhaForm from './CampanhaForm.svelte';
  import GuiaRapido from './GuiaRapido.svelte';
  import CampanhasJogo from './CampanhasJogo.svelte';
  import type { CampanhaDoJogador } from '../perfil';
  import { iniciais, saudacao } from './textos';
  import {
    SISTEMA_PADRAO,
    campanhaDestaque,
    criarCampanha,
    editarCampanha,
    excluirCampanha,
    ordenarPorRecente,
    textoJogado,
    textoSessao,
    type Campanha,
    type DadosCampanha,
  } from '../campanhas';
  import type { FichaSalva } from '../fichas';
  import { removerCapa } from '../arquivos';
  import { limparMapasDaMesa } from '../mesa/limpeza';

  let { campanhas, fichas = [], sistema = SISTEMA_PADRAO, nome, erroSalvar, urlArte = () => '', onabrir, onmudar, onentrar, campanhasJogo = [], onoffline, onreconectar, onsair }: {
    campanhasJogo?: CampanhaDoJogador[];
    onoffline?: (c: CampanhaDoJogador) => void;
    onreconectar?: (c: CampanhaDoJogador) => void;
    onsair?: (c: CampanhaDoJogador) => void;
    campanhas: Campanha[];
    fichas?: FichaSalva[];
    sistema?: string;
    nome: string;
    erroSalvar: boolean;
    /** converte o caminho relativo da arte em URL de exibição ('' = indisponível) */
    urlArte?: (rel: string) => string;
    onabrir: (id: string) => void;
    onmudar: (l: Campanha[]) => void;
    /** abre a tela de entrar numa campanha de outro mestre (rede) */
    onentrar?: () => void;
  } = $props();
  let guia = $state(false);

  const destaque = $derived(campanhaDestaque(campanhas));
  const lista = $derived(ordenarPorRecente(campanhas));
  const arteCss = (c: Campanha) => {
    const u = c.arte ? urlArte(c.arte) : '';
    return u ? `url("${u}")` : 'linear-gradient(135deg, var(--arte-a), var(--arte-b))';
  };

  // formulário: undefined = fechado, null = nova, Campanha = editar
  let form: Campanha | null | undefined = $state(undefined);
  let menuId: string | null = $state(null);
  let confirmaId: string | null = $state(null);

  function salvar(d: DadosCampanha) {
    if (form) onmudar(editarCampanha(campanhas, form.id, d));
    else onmudar([...campanhas, criarCampanha({ ...d, sistema })]);
    form = undefined;
  }
  function excluir(id: string) {
    void removerCapa(id); // só a capa enviada (campanhas/); a biblioteca não é tocada
    limparMapasDaMesa(id);
    onmudar(excluirCampanha(campanhas, id));
    menuId = confirmaId = null;
  }
  function fecharMenu() {
    menuId = confirmaId = null;
  }
</script>

<svelte:window onclick={fecharMenu} />

<h1>{saudacao(nome)}</h1>
<p class="sub">Continue uma campanha, comece uma nova ou entre na de um amigo.</p>

{#if erroSalvar}
  <p class="aviso">Não foi possível salvar: armazenamento cheio. Exclua campanhas ou fichas antigas.</p>
{/if}

{#if destaque}
  <section class="hero" style="--arte:{arteCss(destaque)}">
    <div class="hero-texto">
      <div class="etq"><span class="ponto"></span> CONTINUAR JOGANDO</div>
      <h2>{destaque.nome}</h2>
      <p>{textoSessao(destaque)}</p>
      <button class="retomar" onclick={() => onabrir(destaque.id)}><Play size={13} /> Retomar jogo</button>
    </div>
  </section>
{/if}

<div class="cab">
  <h3>Suas campanhas</h3>
  <span class="botoes">
    {#if onentrar}<button class="sec" onclick={onentrar}><LogIn size={14} /> Entrar numa campanha</button>{/if}
    <button class="nova" onclick={() => (form = null)}><Plus size={14} /> Nova campanha</button>
  </span>
</div>

{#if lista.length === 0}
  <div class="vazio">
    <p>Você ainda não tem campanhas. Comece criando uma, ou veja o guia rápido.</p>
    <span class="botoes centro">
      <button class="retomar" onclick={() => (form = null)}><Plus size={13} /> Criar primeira campanha</button>
      <button class="sec" onclick={() => (guia = true)}><CircleHelp size={13} /> Ver guia rápido</button>
    </span>
  </div>
{:else}
  <div class="grade">
    {#each lista as c (c.id)}
      <article class="card">
        <div class="arte" style="--arte:{arteCss(c)}">
          {#if !(c.arte && urlArte(c.arte))}<span class="ini" aria-hidden="true">{iniciais(c.nome)}</span>{/if}
          <div class="menu-wrap">
            <button class="mais" aria-label="Opções" onclick={(e) => { e.stopPropagation(); menuId = menuId === c.id ? null : c.id; confirmaId = null; }}><Ellipsis size={16} /></button>
            {#if menuId === c.id}
              <div class="menu" role="menu" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}} transition:fade={{ duration: dur(120) }}>
                <button onclick={() => { form = c; menuId = null; }}>Editar</button>
                {#if confirmaId === c.id}
                  <button class="perigo" onclick={() => excluir(c.id)}>Confirmar exclusão</button>
                {:else}
                  <button class="perigo" onclick={() => (confirmaId = c.id)}>Excluir</button>
                {/if}
              </div>
            {/if}
          </div>
        </div>
        <div class="corpo">
          <div class="meta"><span class="sis">{c.sistema}</span><span class="selo">{c.papel === 'mestre' ? 'Mestre' : 'Jogador'}</span></div>
          <h4>{c.nome}</h4>
          <div class="rod">
            <span class="quando"><Clock size={12} /> {textoJogado(c.ultimoJogo, new Date(), c.nuncaJogada === true)}</span>
            <button class="abrir" onclick={() => onabrir(c.id)}>Abrir <ArrowRight size={13} /></button>
          </div>
        </div>
      </article>
    {/each}
  </div>
{/if}

{#if campanhasJogo.length && onoffline && onreconectar && onsair}
  <CampanhasJogo campanhas={campanhasJogo} {onoffline} {onreconectar} {onsair} />
{/if}

{#if lista.length > 0}<footer><button class="guia" onclick={() => (guia = true)}><CircleHelp size={13} /> Guia rápido</button></footer>{/if}

{#if guia}<GuiaRapido onfechar={() => (guia = false)} />{/if}

{#if form !== undefined}
  {#key form?.id ?? 'nova'}
    <CampanhaForm inicial={form} {fichas} {sistema} {urlArte} onsalvar={salvar} oncancelar={() => (form = undefined)} />
  {/key}
{/if}

<style>
  h1 { font-family: var(--serif); font-weight: 400; font-size: 40px; margin: 0 0 8px; letter-spacing: -0.01em; }
  .sub { color: var(--muted); margin: 0 0 24px; }
  .aviso { color: var(--aviso); font-size: 13px; }

  .hero { position: relative; height: 210px; border-radius: var(--raio-m); overflow: hidden; background-image: var(--arte); background-size: cover; background-position: center; display: flex; align-items: center; margin-bottom: 30px; }
  .hero::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, var(--campo) 0%, color-mix(in srgb, var(--campo) 92%, transparent) 28%, color-mix(in srgb, var(--campo) 50%, transparent) 52%, transparent 80%); }
  .hero-texto { position: relative; padding: 0 30px; }
  .etq { font-size: 10.5px; letter-spacing: 0.12em; display: flex; align-items: center; gap: 8px; }
  .ponto { width: 6px; height: 6px; border-radius: var(--raio-circ); background: var(--sage); }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 36px; margin: 12px 0 8px; }
  .hero-texto p { margin: 0 0 16px; font-size: 13px; }
  .retomar { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: var(--raio); border: 0; background: var(--sage); color: var(--sobre-sage); font-size: 13px; font-weight: 600; cursor: pointer; }
  .retomar:hover { filter: brightness(1.08); }

  .cab { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  h3 { font-family: var(--serif); font-weight: 400; font-size: 24px; margin: 0; }
  .nova { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: var(--raio); border: 0; background: var(--btn-forte); color: var(--btn-forte-txt); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .nova:hover { background: var(--btn-forte-hover); }

  .botoes { display: inline-flex; gap: 10px; }
  .botoes.centro { justify-content: center; }
  .sec { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: var(--raio); border: 1px solid var(--borda); background: none; color: var(--texto); font-size: 12.5px; font-weight: 500; cursor: pointer; }
  .sec:hover { background: var(--hover); }
  .ini { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--serif); font-size: 38px; color: color-mix(in srgb, var(--texto) 35%, transparent); pointer-events: none; }
  .guia { display: inline-flex; align-items: center; gap: 8px; border: 0; background: none; padding: 4px 0; color: var(--texto-2); font-size: 12px; cursor: pointer; }
  .guia:hover { color: var(--sage); }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .card { transition: transform 0.18s ease, border-color 0.18s ease; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-m); overflow: hidden; box-shadow: var(--elev-1); }
  .card:hover { transform: translateY(-2px); border-color: var(--borda-forte); box-shadow: var(--elev-2); }
  .arte { height: 112px; background-image: var(--arte); background-size: cover; background-position: center; position: relative; }
  .menu-wrap { position: absolute; top: 8px; right: 8px; }
  .mais { display: grid; place-items: center; width: 28px; height: 28px; border-radius: var(--raio-p); border: 0; background: rgba(0, 0, 0, 0.55); color: #fff; cursor: pointer; }
  .menu { position: absolute; right: 0; top: 32px; min-width: 150px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); padding: 4px; z-index: 5; display: flex; flex-direction: column; box-shadow: var(--elev-2); }
  .menu button { background: none; border: 0; color: var(--texto); text-align: left; padding: 8px 10px; border-radius: var(--raio-p); font-size: 12.5px; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .menu .perigo { color: var(--erro); }
  .corpo { padding: 12px 14px 12px; }
  .meta { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--texto-2); }
  .selo { background: var(--chip); border-radius: var(--raio-p); padding: 2px 8px; font-size: 10.5px; }
  h4 { font-family: var(--serif); font-weight: 400; font-size: 20px; margin: 10px 0 8px; }
  .rod { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--muted); }
  .quando { display: inline-flex; align-items: center; gap: 6px; }
  .abrir { display: inline-flex; align-items: center; gap: 5px; background: none; border: 0; color: var(--texto); font-size: 11.5px; font-weight: 600; cursor: pointer; padding: 0; }
  .abrir:hover { color: var(--sage); }

  .vazio { border: 1px dashed var(--borda); border-radius: var(--raio-m); padding: 36px; text-align: center; color: var(--muted); }
  .vazio p { margin: 0 0 14px; }

  footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--borda); display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--texto-2); }
</style>
