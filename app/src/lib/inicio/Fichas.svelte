<script lang="ts">
  import { Plus, Clock, ArrowRight, CircleHelp, Ellipsis, SquareArrowOutUpRight } from 'lucide-svelte';
  import NovaFichaModal from './NovaFichaModal.svelte';
  import ImportarRoll20 from './ImportarRoll20.svelte';
  import type { Ficha } from '../regras/tipos';
  import GuiaRapido from './GuiaRapido.svelte';
  import { iniciais } from './textos';
  import { catalogo } from '../conteudo';
  import { separarFichas, nivelDaFicha, type FichaSalva } from '../fichas';
  import { tempoRelativo, SISTEMA_PADRAO } from '../campanhas';
  import { fade } from 'svelte/transition';
  import { dur } from '../anim';
  import Pastas from '../ui/Pastas.svelte';
  import Ameacas from './Ameacas.svelte';
  import { carregarMenu, salvarMenu, type MenuFichas } from '../pastas';

  let { fichas, nome = '', frase = '', emJanela = [], urlArte = () => '', onabrir, onnova, onguiada, onduplicar, onexcluir, onimportar }: {
    /** ficha montada pela importação do Roll20 (já conferida pela pessoa) */
    onimportar: (f: Ficha) => void;
    fichas: FichaSalva[];
    nome?: string;
    frase?: string;
    emJanela?: string[];
    urlArte?: (rel: string) => string;
    onabrir: (id: string) => void;
    onnova: (sistema: string) => void;
    onguiada: (modo: 'novo' | 'continuar' | 'aleatoria', sistema: string) => void;
    onduplicar: (id: string) => void;
    onexcluir: (id: string) => void;
  } = $props();

  const grupos = $derived(separarFichas(fichas));
  let modal = $state(false);
  let roll20 = $state(false);
  let menu = $state.raw<MenuFichas>(carregarMenu());
  function mudarMenu(m: Partial<MenuFichas>) {
    menu = { ...menu, ...m };
    salvarMenu(menu);
  }
  const porId = $derived(new Map(fichas.map((s) => [s.id, s])));
  const itens = $derived(grupos.prontas.map((s) => ({ id: s.id, nome: s.ficha.nome, quando: Date.parse(s.editadaEm), nivel: nivelDaFicha(s.ficha, catalogo.xpPorNivel) })));
  let guia = $state(false);
  let menuId: string | null = $state(null);
  let confirmaId: string | null = $state(null);

  const capaDe = (s: FichaSalva) => (s.ficha.retrato ? urlArte(s.ficha.retrato) : '');
  const fecharMenu = () => (menuId = confirmaId = null);
  const subtitulo = (s: FichaSalva) => {
    const r = catalogo.racas[s.ficha.racaId]?.nome;
    const c = catalogo.classes[s.ficha.classeId]?.nome;
    return [r, c].filter(Boolean).join(' · ') || 'Sem raça ou classe';
  };
</script>

<svelte:window onclick={fecharMenu} />

{#snippet card(s: FichaSalva)}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <article class="card" role="button" tabindex="0" onclick={() => onabrir(s.id)} onkeydown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onabrir(s.id)}>
    <div class="arte">
      {#if !capaDe(s)}<span class="ini" aria-hidden="true">{iniciais(s.ficha.nome)}</span>{/if}
      {#if capaDe(s)}<img class="capa" src={capaDe(s)} alt="" loading="lazy" decoding="async" width="320" height="100" />{/if}
      <div class="menu-wrap" role="presentation" onclick={(e) => e.stopPropagation()}>
        <button class="mais" aria-label="Opções" onclick={(e) => { e.stopPropagation(); menuId = menuId === s.id ? null : s.id; confirmaId = null; }}><Ellipsis size={16} /></button>
        {#if menuId === s.id}
          <div class="menu" role="menu" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}} transition:fade={{ duration: dur(120) }}>
            <button onclick={() => { onduplicar(s.id); fecharMenu(); }}>Duplicar</button>
            {#if confirmaId === s.id}
              <button class="perigo" onclick={() => { onexcluir(s.id); fecharMenu(); }}>Confirmar exclusão</button>
            {:else}
              <button class="perigo" onclick={() => (confirmaId = s.id)}>Excluir</button>
            {/if}
          </div>
        {/if}
      </div>
    </div>
    <div class="corpo">
      <div class="meta"><span class="sis">{s.sistema ?? SISTEMA_PADRAO}</span><span class="selo">Nv {nivelDaFicha(s.ficha, catalogo.xpPorNivel)}</span></div>
      {#if emJanela.includes(s.id)}<div class="janela-tag"><SquareArrowOutUpRight size={11} /> Aberta em janela</div>{/if}
      <h4>{s.ficha.nome.trim() || 'Sem nome'}</h4>
      <div class="subt">{subtitulo(s)}</div>
      <div class="rod">
        <span class="quando"><Clock size={12} /> Editada {tempoRelativo(s.editadaEm)}</span>
        <span class="abrir">{emJanela.includes(s.id) ? 'Focar' : 'Abrir'} <ArrowRight size={13} /></span>
      </div>
    </div>
  </article>
{/snippet}

{#snippet daPasta(id: string)}{@const s = porId.get(id)}{#if s}{@render card(s)}{/if}{/snippet}

<div class="abas" role="tablist" aria-label="Tipo de ficha">
  {#each [['personagens', 'Personagens'], ['ameacas', 'Ameaças']] as const as [id, rot] (id)}
    <button type="button" role="tab" aria-selected={menu.aba === id} class:on={menu.aba === id} onclick={() => mudarMenu({ aba: id })}>{rot}</button>
  {/each}
</div>

{#if menu.aba === 'ameacas'}
  <Ameacas arvore={menu.ameacas} onarvore={(ameacas) => mudarMenu({ ameacas })} />
{:else}
<div class="personagens">
<div class="cab">
  <h3>Suas fichas</h3>
  <button class="nova" onclick={() => (modal = true)}><Plus size={14} /> Nova ficha</button>
</div>

{#if grupos.prontas.length || menu.personagens.pastas.length}
  <Pastas arvore={menu.personagens} onmudar={(personagens) => mudarMenu({ personagens })} {itens} item={daPasta} />
{:else if fichas.length === 0}
  <div class="vazio">
    <p>Você ainda não tem fichas.</p>
    <button class="criar" onclick={() => (modal = true)}><Plus size={13} /> Criar primeira ficha</button>
  </div>
{:else}
  <div class="vazio"><p>Nenhuma ficha completa ainda. Dê nome ao personagem para tirá-lo dos rascunhos.</p></div>
{/if}

{#if grupos.rascunhos.length}
  <div class="cab segunda"><h3>Rascunhos</h3></div>
  <div class="grade">{#each grupos.rascunhos as s (s.id)}{@render card(s)}{/each}</div>
{/if}
</div>
{/if}

<footer><button class="guia" onclick={() => (guia = true)}><CircleHelp size={13} /> Guia rápido</button></footer>

{#if roll20}<ImportarRoll20 onfechar={() => (roll20 = false)} onimportar={(f) => { roll20 = false; onimportar(f); }} />{/if}

{#if guia}<GuiaRapido onfechar={() => (guia = false)} />{/if}

{#if modal}
  <NovaFichaModal onroll20={() => { modal = false; roll20 = true; }} onfechar={() => (modal = false)} onavancada={(s) => { modal = false; onnova(s); }} onguiada={(m, s) => { modal = false; onguiada(m, s); }} />
{/if}

<style>
  .abas { display: flex; gap: 4px; margin-bottom: 16px; border-bottom: 1px solid var(--borda); }
  .abas button { padding: 8px 16px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font-size: 13px; font-weight: 600; cursor: pointer; }
  .abas button.on { color: var(--texto); border-bottom-color: var(--sage); }
  .cab { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  .segunda { margin-top: 32px; }
  h3 { font-family: var(--serif); font-weight: 400; font-size: 24px; margin: 0; }
  .nova { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: var(--raio); border: 0; background: var(--btn-forte); color: var(--btn-forte-txt); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .nova:hover { background: var(--btn-forte-hover); }
  .criar { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: var(--raio); border: 0; background: var(--sage); color: var(--sobre-sage); font-size: 13px; font-weight: 600; cursor: pointer; }

  .ini { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--serif); font-size: 36px; color: color-mix(in srgb, var(--texto) 35%, transparent); pointer-events: none; }
  .guia { display: inline-flex; align-items: center; gap: 8px; border: 0; background: none; padding: 4px 0; color: var(--texto-2); font-size: 12px; cursor: pointer; }
  .guia:hover { color: var(--sage); }
  /* cartões um pouco mais estreitos, com a imagem em foco (vale também dentro das pastas) */
  .personagens { --col-pasta: 220px; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
  .janela-tag { display: inline-flex; align-items: center; gap: 5px; margin-top: 8px; font-size: 10.5px; color: var(--sage); }
  .card:hover { transform: translateY(-2px); border-color: var(--borda-forte); box-shadow: var(--elev-2); }
  .card:focus-visible { outline: 1px solid var(--sage); }
  .card { cursor: pointer; transition: transform 0.18s ease, border-color 0.18s ease; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-m); overflow: hidden; box-shadow: var(--elev-1); }
  .arte { height: 156px; background-image: linear-gradient(135deg, var(--arte-a), var(--arte-b)); position: relative; }
  .capa { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .menu-wrap { z-index: 1; position: absolute; top: 8px; right: 8px; }
  .mais { display: grid; place-items: center; width: 28px; height: 28px; border-radius: var(--raio-p); border: 0; background: rgba(0, 0, 0, 0.55); color: #fff; cursor: pointer; }
  .menu { position: absolute; right: 0; top: 32px; min-width: 150px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); padding: 4px; z-index: 5; display: flex; flex-direction: column; box-shadow: var(--elev-2); }
  .menu button { background: none; border: 0; color: var(--texto); text-align: left; padding: 8px 10px; border-radius: var(--raio-p); font-size: 12.5px; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .menu .perigo { color: var(--erro); }
  .corpo { padding: 12px 14px; }
  .meta { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--texto-2); }
  .selo { background: var(--chip); border-radius: var(--raio-p); padding: 2px 8px; font-size: 10.5px; }
  h4 { font-family: var(--serif); font-weight: 400; font-size: 20px; margin: 10px 0 4px; }
  .subt { font-size: 12px; color: var(--texto-2); margin-bottom: 8px; }
  .rod { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--muted); }
  .quando { display: inline-flex; align-items: center; gap: 6px; }
  .abrir { display: inline-flex; align-items: center; gap: 5px; color: var(--texto); font-size: 11.5px; font-weight: 600; }
  .card:hover .abrir { color: var(--sage); }
  .vazio { border: 1px dashed var(--borda); border-radius: var(--raio-m); padding: 36px; text-align: center; color: var(--muted); }
  .vazio p { margin: 0 0 14px; }
  .vazio p:last-child { margin: 0; }
  footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--borda); display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--texto-2); }
</style>
