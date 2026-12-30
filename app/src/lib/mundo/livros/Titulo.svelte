<script lang="ts">
  // O nome do capítulo, no alto da página. Escreve-se nele direto; o botão ao lado muda a forma (no livro todo ou só aqui).
  import { AlignCenter, AlignLeft, AlignRight, Bold, CaseUpper, Eye, EyeOff, Italic, Palette } from 'lucide-svelte';
  import { scale } from 'svelte/transition';
  import { dur } from '../../anim';
  import type { Lingua } from '../../lingua/modelo';
  import { LIMITES_LIVRO } from '../livro';
  import { FONTES } from '../pagina/listaDeFontes';
  import { ENFEITES, FORMAS, PADRAO, TAMANHO, cssDoTitulo, type Enfeite, type FormaTitulo } from './titulo';

  let { titulo, doLivro, propria, linguas, onnome, onforma, onentrar }: {
    titulo: string;
    /** a forma do livro e a só deste capítulo */
    doLivro?: FormaTitulo;
    propria?: FormaTitulo;
    linguas: readonly Lingua[];
    onnome: (t: string) => void;
    /** `soAqui`: só este capítulo; senão o livro todo (e este volta a seguir o livro) */
    onforma: (f: FormaTitulo, soAqui: boolean) => void;
    /** Enter: vai para o texto */
    onentrar: () => void;
  } = $props();

  const x = $derived(propria ?? doLivro ?? PADRAO);
  let aberto = $state(false);
  /** a escolha feita na janela; até lá, vale o que está gravado */
  let escolha = $state<boolean | null>(null);
  const soAqui = $derived(escolha ?? !!propria);
  const mudar = (parte: Partial<FormaTitulo>) => {
    const f: Record<string, unknown> = { ...x, ...parte };
    for (const k in f) if (!f[k]) delete f[k];
    onforma(f as FormaTitulo, soAqui);
  };
  function onde(s: boolean) {
    escolha = s;
    // passar para o livro todo leva a forma que está à vista
    onforma(x, s);
  }
  const abrir = () => { aberto = !aberto; escolha = null; };
  const LADOS = [['e', 'À esquerda', AlignLeft], ['c', 'No centro', AlignCenter], ['d', 'À direita', AlignRight]] as const;
  const LETRAS = [['b', 'Negrito', Bold], ['i', 'Itálico', Italic], ['cx', 'Tudo em maiúsculas', CaseUpper]] as const;
  const enfeite = $derived(ENFEITES.find((e) => e.id === x.enf));
</script>

<svelte:window onpointerdown={(ev) => { if (aberto && !(ev.target as Element).closest?.('.forma-titulo')) aberto = false; }}
  onkeydowncapture={(ev) => { if (ev.key === 'Escape' && aberto) { ev.preventDefault(); ev.stopImmediatePropagation(); aberto = false; } }} />

<div class="titulo" class:fora={x.fora} class:aberto>
  <textarea rows="1" maxlength={LIMITES_LIVRO.titulo} aria-label="Título do capítulo" placeholder="Título do capítulo" value={titulo} style={x.fora ? '' : cssDoTitulo(x)} spellcheck="false"
    oninput={(e) => onnome(e.currentTarget.value.replace(/\s*\n\s*/g, ' '))} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onentrar(); } }}></textarea>
  {#if enfeite && !x.fora}<div class="enfeite" class:fio={enfeite.id === 'fio'} style={`text-align:${x.a === 'e' ? 'left' : x.a === 'd' ? 'right' : 'center'};color:${x.k ?? ''}`} aria-hidden="true">{enfeite.v}</div>{/if}
  {#if x.fora}<small><EyeOff size={12} /> Não aparece na página</small>{/if}
  <div class="forma-titulo">
    <button type="button" class="mu-b ico mini solto" aria-label="Forma do título" title="Mudar a forma do título, ou esconder" aria-haspopup="true" aria-expanded={aberto} onclick={abrir}><Palette size={15} /></button>
    {#if aberto}
      <div class="menu" role="group" aria-label="Forma do título" transition:scale={{ duration: dur(120), start: 0.96 }}>
        <div class="onde" role="group" aria-label="Onde vale">
          <button type="button" class="mu-b mini" aria-pressed={!soAqui} onclick={() => onde(false)}>O livro todo</button>
          <button type="button" class="mu-b mini" aria-pressed={soAqui} onclick={() => onde(true)}>Só este capítulo</button>
        </div>
        <div class="prontas">
          {#each FORMAS as p (p.id)}<button type="button" style={cssDoTitulo({ ...p.f, t: undefined, a: 'c' }).replace(/font-size:[^;]+/, '')} onclick={() => onforma(p.f, soAqui)}>{p.nome}</button>{/each}
        </div>
        <div class="linha">
          <select aria-label="Fonte do título" value={x.f ?? ''} onchange={(e) => mudar({ f: e.currentTarget.value })}>
            <option value="">Fonte comum</option>
            {#each FONTES as f (f.id)}<option value={f.id}>{f.nome}</option>{/each}
            {#if linguas.length}<optgroup label="Letras das línguas">{#each linguas as l (l.id)}<option value={`l-${l.id}`}>{l.nome}</option>{/each}</optgroup>{/if}
          </select>
          <input type="color" aria-label="Cor do título" title="Cor do título" value={x.k ?? '#808080'} oninput={(e) => mudar({ k: e.currentTarget.value })} />
        </div>
        <label class="linha">Tamanho <input type="range" aria-label="Tamanho do título" min={TAMANHO[0]} max={TAMANHO[1]} step="5" value={x.t ?? 100} oninput={(e) => mudar({ t: e.currentTarget.valueAsNumber })} /></label>
        <div class="linha">
          {#each LADOS as [id, nome, Icone] (id)}<button type="button" class="mu-b ico mini solto" aria-label={nome} title={nome} aria-pressed={(x.a ?? 'c') === id} onclick={() => mudar({ a: id })}><Icone size={14} /></button>{/each}
          <span class="risco"></span>
          {#each LETRAS as [id, nome, Icone] (id)}<button type="button" class="mu-b ico mini solto" aria-label={nome} title={nome} aria-pressed={!!x[id]} onclick={() => mudar({ [id]: !x[id] })}><Icone size={14} /></button>{/each}
        </div>
        <label class="linha">Enfeite <select aria-label="Enfeite do título" value={x.enf ?? ''} onchange={(e) => mudar({ enf: (e.currentTarget.value || undefined) as Enfeite | undefined })}>{#each ENFEITES as e (e.id)}<option value={e.id}>{e.nome} {e.v}</option>{/each}</select></label>
        <button type="button" class="mu-b mini" onclick={() => mudar({ fora: !x.fora || undefined })}>{#if x.fora}<Eye size={13} /> Mostrar na página{:else}<EyeOff size={13} /> Esconder na página{/if}</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .titulo { position: relative; max-width: 680px; margin: 0 auto; padding: 34px 44px 6px; font-size: 17px; color: var(--texto-forte); cursor: auto; }
  textarea { display: block; width: 100%; box-sizing: border-box; field-sizing: content; min-height: 1.3em; padding: 4px 0; border: 0; border-radius: var(--raio-p); outline: none; resize: none; overflow: hidden; background: none; color: inherit; line-height: 1.25; }
  textarea:hover { background: color-mix(in srgb, var(--hover) 55%, transparent); }
  textarea:focus { background: var(--hover); }
  .enfeite { min-height: 1.2em; margin-top: 8px; font-size: 20px; line-height: 1.2; color: var(--muted); letter-spacing: 0.2em; }
  .enfeite.fio { min-height: 0; width: 38%; height: 1px; margin: 16px auto 10px; background: currentColor; }
  .fora { padding-block: 14px 0; color: var(--muted); }
  .fora textarea { font: inherit; font-size: 13px; }
  small { display: flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--muted); }
  .forma-titulo { position: absolute; top: 34px; right: 8px; opacity: 0.35; transition: opacity 0.15s; }
  .fora .forma-titulo { top: 12px; }
  .titulo:hover .forma-titulo, .forma-titulo:focus-within, .aberto .forma-titulo { opacity: 1; }
  .menu { position: absolute; z-index: 40; right: 0; top: calc(100% + 4px); width: 290px; box-sizing: border-box; padding: 12px; display: flex; flex-direction: column; gap: 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); color: var(--texto); font-size: 12.5px; box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); transform-origin: top right; }
  .onde { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .prontas { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .prontas button { min-height: 36px; padding: 0 6px; overflow: hidden; white-space: nowrap; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font-size: 15px; cursor: pointer; }
  .prontas button:hover { border-color: var(--sage); }
  .linha { display: flex; align-items: center; gap: 6px; }
  .linha select, .linha input[type='range'] { flex: 1; min-width: 0; }
  .linha input[type='color'] { width: 34px; padding: 2px; }
  .risco { width: 1px; height: 18px; background: var(--borda); }
  .menu [aria-pressed='true'] { background: var(--sel); color: var(--sage); border-color: var(--sage); }
</style>
