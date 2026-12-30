<script lang="ts">
  // A aparência do parágrafo: estilos, fonte, tamanho, alinhamento, cor e letra gigante. Quem muda o texto é o editor.
  import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ALargeSmall, ChevronDown, Pencil, Plus, RemoveFormatting } from 'lucide-svelte';
  import type { Lingua } from '../../lingua/modelo';
  import type { TipoBloco } from '../texto';
  import EditarEstilos from './EditarEstilos.svelte';
  import { LIMITE_ESTILOS, aparencia, todosOsEstilos, type Estilo } from './estilos';
  import type { Alinhar, Formato } from './formato';
  import { FONTES } from './listaDeFontes';

  let { t, f, linguas, doMundo, onformato, ontipo, onestilos }: {
    t: string;
    /** o que foi posto neste parágrafo */
    f: Formato;
    linguas: readonly Lingua[];
    /** os estilos criados neste mundo */
    doMundo: readonly Estilo[];
    /** `null` limpa; `troca`: no lugar de tudo o que havia; `junta`: passos seguidos valem um só no desfazer */
    onformato: (parte: Formato | null, junta?: string, troca?: boolean) => void;
    ontipo: (t: TipoBloco) => void;
    onestilos: (e: Estilo[]) => void;
  } = $props();

  const estilos = $derived(todosOsEstilos(doMundo));
  const estilo = $derived(estilos.find((e) => e.id === f.e));
  /** estilo e parágrafo somados */
  const vale = $derived<Partial<Estilo>>({ ...estilo, ...f });
  const TITULOS = [['h1', 'Título'], ['h2', 'Subtítulo'], ['h3', 'Título menor']] as const;
  const nome = $derived(estilo?.nome ?? TITULOS.find((x) => x[0] === t)?.[1] ?? 'Texto normal');
  const LADOS = [['e', 'Alinhar à esquerda', AlignLeft], ['c', 'Centralizar', AlignCenter], ['d', 'Alinhar à direita', AlignRight], ['j', 'Justificar', AlignJustify]] as const;

  let aberto = $state<'' | 'estilo' | 'letra'>('');
  let editando = $state(false);
  let nomeando = $state<string | null>(null);
  const amostra = (e: Estilo) => Object.entries(aparencia({ e: e.id, c: 0 }, 'p', estilos).css).filter(([k]) => /^font-(family|style|weight)$|^color$/.test(k)).map(([k, v]) => `${k}:${v}`).join(';');

  function escolher(e: string | null) {
    onformato(e ? { e } : null, undefined, true);
    aberto = '';
  }
  function titulo(x: TipoBloco) {
    ontipo(x);
    aberto = '';
  }
  function salvarEstilo() {
    const n = nomeando?.trim();
    if (!n || doMundo.length >= LIMITE_ESTILOS) return;
    const { e: _, id: __, nome: ___, ...resto } = vale as Partial<Estilo> & Formato;
    const id = `s${Date.now().toString(36)}`;
    onestilos([...doMundo, { ...resto, id, nome: n.slice(0, 60) }]);
    onformato({ e: id }, undefined, true);
    nomeando = null;
    aberto = '';
  }
  const abrir = (q: 'estilo' | 'letra') => {
    aberto = aberto === q ? '' : q;
    nomeando = null;
  };
  /** com o painel da letra aberto, mexer em algo já põe a letra */
  const focar = (e: HTMLElement) => e.focus();
  const naLetra = (parte: Formato) => onformato({ ...(vale.c ? {} : { c: 4 }), ...parte }, 'letra');
</script>

{#snippet opcoesDeFonte()}
  {#each FONTES as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}
  {#if linguas.length}<optgroup label="Letras das línguas">{#each linguas as l (l.id)}<option value={`l-${l.id}`}>{l.nome}</option>{/each}</optgroup>{/if}
{/snippet}

<svelte:window onpointerdown={(ev) => { if (aberto && !(ev.target as Element).closest?.('.apa-menu')) aberto = ''; }}
  onkeydown={(ev) => { if (ev.key === 'Escape' && aberto) { ev.preventDefault(); aberto = ''; } }} />

<div class="apa-menu">
  <button type="button" class="mu-b mini solto estilo" aria-label="Estilo do parágrafo" aria-haspopup="true" aria-expanded={aberto === 'estilo'} onclick={() => abrir('estilo')}><span>{nome}</span> <ChevronDown size={12} /></button>
  {#if aberto === 'estilo'}
    <div class="menu duas" role="group" aria-label="Estilos de texto">
      <div>
        <b>No livro</b>
        <button type="button" class="op" aria-pressed={!f.e && !TITULOS.some((x) => x[0] === t)} onclick={() => { if (TITULOS.some((x) => x[0] === t)) ontipo(t as TipoBloco); escolher(null); }}>Texto normal</button>
        {#each TITULOS as [id, n] (id)}<button type="button" class="op {id}" aria-pressed={t === id} onclick={() => titulo(id)}>{n}</button>{/each}
        <hr />
        <button type="button" class="op com" onclick={() => { onformato(null); aberto = ''; }}><RemoveFormatting size={14} /> Limpar aparência</button>
        {#if nomeando === null}
          <button type="button" class="op com" onclick={() => (nomeando = '')}><Plus size={14} /> Salvar como estilo…</button>
        {:else}
          <form onsubmit={(ev) => { ev.preventDefault(); salvarEstilo(); }}><input use:focar aria-label="Nome do estilo" placeholder="Nome do estilo" maxlength="60" bind:value={nomeando} /><button class="mu-b mini pri" disabled={!nomeando.trim()}>Salvar</button></form>
        {/if}
        <button type="button" class="op com" onclick={() => { editando = true; aberto = ''; }}><Pencil size={14} /> Editar estilos…</button>
      </div>
      <div>
        <b>Aparência</b>
        {#each estilos as e (e.id)}<button type="button" class="op" aria-pressed={f.e === e.id} style={amostra(e)} onclick={() => escolher(e.id)}>{e.nome}</button>{/each}
      </div>
    </div>
  {/if}
</div>

<select class="fonte" aria-label="Fonte" title="Fonte do parágrafo" value={vale.f ?? ''} onchange={(ev) => onformato({ f: ev.currentTarget.value || (estilo?.f ? 'livro' : undefined) })}>
  <option value="">Fonte comum</option>
  {@render opcoesDeFonte()}
</select>
<label class="num" title="Tamanho da letra, em %"><ALargeSmall size={14} /><input type="number" aria-label="Tamanho da letra" min="50" max="600" step="10" value={vale.t ?? 100} onchange={(ev) => onformato({ t: Number(ev.currentTarget.value) || 100 }, 'tamanho')} /></label>
{#each LADOS as [id, n, Icone] (id)}
  <button type="button" class="mu-b ico mini solto" aria-label={n} title={n} aria-pressed={(vale.a ?? 'e') === id} onclick={() => onformato({ a: id as Alinhar })}><Icone size={14} /></button>
{/each}
<input type="color" class="cor" aria-label="Cor do texto" title="Cor do texto do parágrafo" value={vale.k ?? '#808080'} oninput={(ev) => onformato({ k: ev.currentTarget.value }, 'cor')} />

<div class="apa-menu">
  <button type="button" class="mu-b mini solto" aria-label="Letra gigante" title="Primeira letra gigante, com o texto ao lado" aria-haspopup="true" aria-expanded={aberto === 'letra'} aria-pressed={!!vale.c} onclick={() => { if (!vale.c && aberto !== 'letra') onformato({ c: 4 }, 'letra'); abrir('letra'); }}><span class="gigante">A</span> Letra gigante</button>
</div>
{#if aberto === 'letra'}
    <!-- numa linha da barra, para não tapar a letra que se está ajustando -->
    <div class="apa-menu letra" role="group" aria-label="Letra gigante">
      <label>Altura: {vale.c ? `${vale.c} linhas` : 'sem'}<input type="range" aria-label="Linhas da letra gigante" min="2" max="12" value={vale.c || 2} oninput={(ev) => onformato({ c: Number(ev.currentTarget.value) }, 'letra')} /></label>
      <label>Fonte<select aria-label="Fonte da letra gigante" value={vale.cf ?? ''} onchange={(ev) => naLetra({ cf: ev.currentTarget.value || undefined })}><option value="">A mesma do texto</option>{@render opcoesDeFonte()}</select></label>
      <label>Cor<input type="color" class="cor" aria-label="Cor da letra gigante" value={vale.ck ?? '#9b2c1f'} oninput={(ev) => naLetra({ ck: ev.currentTarget.value })} />{#if f.ck}<button type="button" class="mu-b mini solto" onclick={() => naLetra({ ck: undefined })}>A do texto</button>{/if}</label>
      <button type="button" class="mu-b mini" onclick={() => { onformato({ c: estilo?.c ? 0 : undefined, cf: undefined, ck: undefined }); aberto = ''; }}>Tirar a letra gigante</button>
    </div>
{/if}

{#if editando}<EditarEstilos {estilos} {doMundo} fontes={opcoesDeFonte} {onestilos} onfechar={() => (editando = false)} />{/if}

<style>
  .apa-menu { position: relative; display: inline-flex; }
  .estilo { width: 132px; justify-content: space-between !important; }
  .estilo span { overflow: hidden; text-overflow: ellipsis; }
  .gigante { font-family: var(--serif); font-size: 19px; line-height: 1; }
  [aria-pressed='true'] { background: var(--sel) !important; color: var(--sage) !important; }
  .fonte { width: 128px; height: 26px !important; font-size: 12px !important; }
  .num { display: inline-flex; align-items: center; gap: 3px; color: var(--muted); }
  .num input { width: 56px; height: 26px !important; padding: 0 4px !important; font-size: 12px !important; }
  .cor { width: 28px !important; height: 26px !important; padding: 2px !important; cursor: pointer; }
  .menu { position: absolute; z-index: 40; left: 0; top: calc(100% + 4px); padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); font-size: 13px; }
  .duas { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; width: 430px; max-height: min(430px, 60vh); overflow-y: auto; }
  .duas > div { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .duas b { padding: 0 8px 4px; font-size: 11px; color: var(--muted); }
  .op { display: block; padding: 5px 8px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-family: var(--serif); font-size: 14.5px; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: none; }
  .op:hover { background: var(--hover); }
  .op.h1 { font-size: 21px; }
  .op.h2 { font-size: 18px; }
  .op.h3 { font-size: 16px; }
  .op.com { display: flex; align-items: center; gap: 8px; font-family: inherit; font-size: 12.5px; }
  hr { width: 100%; margin: 6px 0; border: 0; border-top: 1px solid var(--borda); }
  form { display: flex; gap: 4px; padding: 3px 4px; }
  form input { flex: 1; width: 0; height: 26px !important; }
  .letra { display: flex; flex-wrap: wrap; align-items: center; order: 9; flex-basis: 100%; gap: 6px 16px; padding: 5px 0 2px; font-size: 12px; }
  .letra label { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
  .letra select { height: 26px; width: 170px; font-size: 12px; }
  .letra input[type='range'] { width: 110px; height: 20px; padding: 0; accent-color: var(--sage); }
</style>
