<script lang="ts">
  // Mudar um estilo muda todos os parágrafos do mundo que o usam.
  import type { Snippet } from 'svelte';
  import { PRONTOS, aparencia, type Estilo } from './estilos';

  let { estilos, doMundo, fontes, onestilos, onfechar }: {
    estilos: readonly Estilo[];
    doMundo: readonly Estilo[];
    /** as opções do seletor de fonte */
    fontes: Snippet;
    onestilos: (e: Estilo[]) => void;
    onfechar: () => void;
  } = $props();

  let id = $state('');
  const e = $derived(estilos.find((x) => x.id === id) ?? estilos[0]);
  const pronto = $derived(PRONTOS.some((p) => p.id === e.id));
  const mudado = $derived(doMundo.some((x) => x.id === e.id));
  function mudar(parte: Partial<Estilo>) {
    const novo = { ...e, ...parte };
    for (const k of Object.keys(novo) as (keyof Estilo)[]) if (novo[k] === undefined || (novo[k] as unknown) === false) delete novo[k];
    onestilos(mudado ? doMundo.map((x) => (x.id === e.id ? novo : x)) : [...doMundo, novo]);
  }
  const tirar = () => onestilos(doMundo.filter((x) => x.id !== e.id));
  const css = $derived(aparencia({ e: e.id }, 'p', estilos));
  const estiloCss = $derived(Object.entries(css.css).map(([k, v]) => `${k}:${v}`).join(';'));
  const MEDIDAS = [['recuo', 'Recuo da 1ª linha', 6], ['lados', 'Recuo dos lados', 10], ['antes', 'Espaço antes', 6], ['depois', 'Espaço depois', 6]] as const;
</script>

<svelte:window onkeydown={(ev) => { if (ev.key === 'Escape') { ev.preventDefault(); onfechar(); } }} />
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="mu-fundo" onclick={(ev) => { if (ev.target === ev.currentTarget) onfechar(); }}>
  <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Editar estilos">
    <h2>Editar estilos</h2>
    <p class="mu-vazio">Vale para todos os textos deste mundo que usam o estilo.</p>
    <label>Estilo<select aria-label="Estilo a editar" value={e.id} onchange={(ev) => (id = ev.currentTarget.value)}>{#each estilos as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
    <div class="grade">
      <label>Nome<input type="text" maxlength="60" value={e.nome} onchange={(ev) => { const n = ev.currentTarget.value.trim(); if (n) mudar({ nome: n }); }} /></label>
      <label>Fonte<select value={e.f ?? ''} onchange={(ev) => mudar({ f: ev.currentTarget.value || undefined })}><option value="">Fonte comum</option>{@render fontes()}</select></label>
      <label>Tamanho (%)<input type="number" min="50" max="600" step="10" value={e.t ?? 100} onchange={(ev) => mudar({ t: Math.min(600, Math.max(50, Number(ev.currentTarget.value) || 100)) })} /></label>
      <label>Altura da linha (%)<input type="number" min="80" max="300" step="5" value={e.n ?? 165} onchange={(ev) => mudar({ n: Math.min(300, Math.max(80, Number(ev.currentTarget.value) || 165)) })} /></label>
      <label>Alinhamento<select value={e.a ?? 'e'} onchange={(ev) => mudar({ a: ev.currentTarget.value as Estilo['a'] })}><option value="e">Esquerda</option><option value="c">Centro</option><option value="d">Direita</option><option value="j">Justificado</option></select></label>
      <label>Letra gigante (linhas, 0 = sem)<input type="number" min="0" max="12" value={e.c ?? 0} onchange={(ev) => { const v = Math.min(12, Math.round(Number(ev.currentTarget.value) || 0)); mudar({ c: v < 2 ? undefined : v }); }} /></label>
      {#each MEDIDAS as [k, n, max] (k)}
        <label>{n}<input type="number" min="0" {max} step="0.25" value={e[k] ?? (k === 'depois' ? 0.55 : 0)} onchange={(ev) => mudar({ [k]: Math.min(max, Math.max(0, Number(ev.currentTarget.value) || 0)) })} /></label>
      {/each}
    </div>
    <div class="marcas">
      <label><input type="checkbox" checked={!!e.b} onchange={(ev) => mudar({ b: ev.currentTarget.checked || undefined })} /> Negrito</label>
      <label><input type="checkbox" checked={!!e.i} onchange={(ev) => mudar({ i: ev.currentTarget.checked || undefined })} /> Itálico</label>
      <label><input type="checkbox" checked={!!e.k} onchange={(ev) => mudar({ k: ev.currentTarget.checked ? '#9b2c1f' : undefined })} /> Cor própria</label>
      {#if e.k}<input type="color" aria-label="Cor do estilo" value={e.k} onchange={(ev) => mudar({ k: ev.currentTarget.value })} />{/if}
    </div>
    <div class="amostra"><p data-letra={css.letra ? '' : undefined} style={estiloCss}>Naquela noite o farol acendeu sozinho, e quem estava na praia jurou ter visto alguém subir a escada de pedra, embora a porta estivesse trancada havia trinta anos.</p></div>
    <div class="mu-botoes">
      {#if mudado}<button type="button" class="mu-b" class:perigo={!pronto} onclick={tirar}>{pronto ? 'Voltar ao original' : 'Excluir estilo'}</button>{/if}
      <button type="button" class="mu-b pri" onclick={onfechar}>Pronto</button>
    </div>
  </div>
</div>

<style>
  label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .grade { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .marcas { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
  .marcas label { flex-direction: row; align-items: center; }
  .marcas input[type='color'] { width: 40px; padding: 2px; }
  .amostra { flex: none; padding: 14px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--bg); overflow: hidden; }
  .amostra p { font-family: var(--serif); font-size: 17px; line-height: 1.65; }
</style>
