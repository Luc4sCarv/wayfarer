<script lang="ts">
  // Uma folha desenhada: papel, moldura, peças e o texto. Serve ao editor (que põe o texto dele aqui dentro), às
  // miniaturas (texto parado) e ao PNG, que é uma cópia deste mesmo HTML.
  import './folha.css';
  import { tick, type Snippet } from 'svelte';
  import { paragrafo } from '../livros/blocos';
  import { ehTraco, emSvg, propDaArte, urlDaArte, urlDoAcervo } from './acervo';
  import { todosOsEstilos, familia, type Estilo } from './estilos';
  import { PX, type Folha, type Peca } from './folha';
  import { corDaMancha } from './manchas';
  import { caixaDaMoldura, molduraTela, svgDoPapel, topoDoPapel } from './papel';
  import { vestir } from './vestir';

  let { folha, esc = 1, el = $bindable(), corpo, conteudo, estilos = [], editando = null, onescrito }: {
    folha: Folha;
    /** quanto ela aparece ampliada na tela */
    esc?: number;
    el?: HTMLDivElement;
    /** o texto vivo do editor... */
    corpo?: Snippet;
    /** ...ou um texto guardado, parado */
    conteudo?: string;
    estilos?: readonly Estilo[];
    /** o texto solto que está sendo escrito */
    editando?: string | null;
    onescrito?: (id: string, txt: string) => void;
  } = $props();

  const uid = $props.id();
  const p = $derived(folha.papel);
  const mm = (v: number) => `${Math.round(v * PX * 100) / 100}px`;
  const svg = $derived(svgDoPapel(p, p.tex ? urlDoAcervo(p.tex) : '', `f${uid}`));
  const cm = $derived(caixaDaMoldura(p));
  const moldura = $derived(!p.mold ? '' : p.mold === 'tela' ? emSvg(p.moldC ? molduraTela(cm[2], cm[3]) : molduraTela(p.w, p.h)) : urlDoAcervo(p.mold));
  const topo = $derived(topoDoPapel(p));
  const LADO = { e: 'left', c: 'center', d: 'right', j: 'justify' } as const;
  const doTexto = (q: Peca) => `font-size:${q.tam ?? 17}px;color:${q.cor ?? p.tinta};${q.f ? `font-family:${familia(q.f) ?? 'inherit'};` : ''}text-align:${LADO[q.a ?? 'c']};${q.b ? 'font-weight:700;' : ''}${q.i ? 'font-style:italic;' : ''}`;

  function fixo(no: HTMLElement, x: { t: string; e: readonly Estilo[] }) {
    const por = ({ t, e }: typeof x) => {
      const todos = todosOsEstilos(e);
      no.replaceChildren(...t.split('\n').map((l) => {
        const q = paragrafo(l);
        vestir(q, todos);
        return q;
      }));
    };
    por(x);
    return { update: por };
  }
  function escrever(no: HTMLElement, q: Peca) {
    no.textContent = q.txt ?? '';
    void tick().then(() => {
      no.focus({ preventScroll: true });
      getSelection()?.selectAllChildren(no);
    });
    // sair de qualquer jeito (clicar fora, trocar de tela) guarda
    let feito = false;
    const guardar = () => {
      if (!feito) onescrito?.(q.id, no.innerText.replace(/\n$/, ''));
      feito = true;
    };
    const tecla = (ev: KeyboardEvent) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        guardar();
      }
    };
    no.addEventListener('blur', guardar);
    no.addEventListener('keydown', tecla);
    return { destroy: guardar };
  }
</script>

{#snippet peca(q: Peca)}
  <div class="wf-peca" data-peca={q.id} data-so-mestre={q.mestre ? '' : undefined} style="left:{mm(q.x)};top:{mm(q.y)};width:{mm(q.w)};z-index:{q.atras ? 1 : 3};rotate:{q.g ?? 0}deg;opacity:{(q.o ?? 100) / 100}">
    {#if q.src !== undefined}
      {@const url = urlDaArte(q.src)}
      {#if !url}<div class="wf-falta"></div>
      {:else if ehTraco(q.src)}<span class="wf-traco" style="aspect-ratio:1/{propDaArte(q.src)};background-color:{q.cor ?? (q.src.startsWith('mancha:') ? corDaMancha(q.src.split(':')[1]) : p.tinta)};mask-image:url('{url}')"></span>
      {:else}<img src={url} alt="" draggable="false" style={q.h ? `filter:hue-rotate(${q.h}deg)` : ''} />{/if}
    {:else if editando === q.id}
      <div class="wf-solto" contenteditable="plaintext-only" role="textbox" tabindex="0" aria-multiline="true" aria-label="Escrever o texto solto" style={doTexto(q)} use:escrever={q}></div>
    {:else}<div class="wf-solto {q.ef ? `wf-ef-${q.ef}` : ''}" style={doTexto(q)}>{q.txt}</div>{/if}
  </div>
{/snippet}

<div class="wf-folha" bind:this={el} style="width:{mm(p.w)};height:{mm(p.h)};color:{p.tinta};font-size:{p.letra}px;{p.f ? `font-family:${familia(p.f)};` : ''}--wf-l:{p.letra * 1.5}px;--wf-m:{mm(p.margem)};--wf-t:{mm(p.margem + topo)};--wf-h:{mm(p.h)};--wf-col:{p.col ?? 1};{esc === 1 ? '' : `transform:scale(${esc});`}">
  <div class="wf-papel">{@html svg}</div>
  {#if moldura}<div class="wf-moldura" style="left:{mm(cm[0])};top:{mm(cm[1])};width:{mm(cm[2])};height:{mm(cm[3])};background-color:{p.moldCor ?? p.tinta};mask-image:url('{moldura}')"></div>{/if}
  {#each folha.pecas as q (q.id)}{@render peca(q)}{/each}
  <div class="wf-texto" class:wf-colunas={(p.col ?? 1) > 1} class:wf-pautada={p.pauta === 'linhas'}>
    {#if corpo}{@render corpo()}{:else}<div class="mu-corpo" use:fixo={{ t: conteudo ?? '', e: estilos }}></div>{/if}
  </div>
</div>
