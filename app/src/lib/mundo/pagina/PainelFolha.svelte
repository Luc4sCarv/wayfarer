<script lang="ts">
  // O painel de um documento: o papel, os enfeites para pôr e as opções da peça escolhida.
  import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Bold, Copy, Dices, ImagePlus, Italic, Move, Trash2, Type, WandSparkles } from 'lucide-svelte';
  import { daParaFiltrar, filtrarImagem } from '../../filtro/filtro';
  import type { Lingua } from '../../lingua/modelo';
  import { ACERVO, ehTraco, urlDaArte, urlDoAcervo } from './acervo';
  import { BORDAS, EFEITOS, PAUTAS, TAMANHOS, lerPapel, redimensionar, type Folha, type Papel, type Peca } from './folha';
  import { FONTES } from './listaDeFontes';
  import { MANCHAS, corDaMancha } from './manchas';

  let { folha, mexendo, onmoldura, onmoldurapadrao, peca, aba = $bindable(), linguas, onfolha, onpeca, onarte, ontexto, ongaleria, ontirar, onduplicar, onordem, onescrever, onnotexto }: {
    folha: Folha;
    /** a moldura está sendo movida ou esticada na folha */
    mexendo: boolean;
    onmoldura: (sim: boolean) => void;
    onmoldurapadrao: () => void;
    /** a escolhida */
    peca: Peca | null;
    aba: 'papel' | 'enfeites' | 'peca';
    linguas: readonly Lingua[];
    /** `chave`: mudanças seguidas valem um passo só no desfazer */
    onfolha: (f: Folha, chave?: string) => void;
    onpeca: (p: Peca, chave?: string) => void;
    onarte: (src: string) => void;
    ontexto: () => void;
    ongaleria: () => void;
    ontirar: () => void;
    onduplicar: () => void;
    onordem: (frente: boolean) => void;
    onescrever: () => void;
    onnotexto: () => void;
  } = $props();

  const p = $derived(folha.papel);
  async function filtrar(q: Peca) {
    const c = await filtrarImagem(q.src!);
    if (c) onpeca({ ...q, src: c });
  }
  const papel = (parte: Partial<Papel>, chave?: string) => onfolha({ ...folha, papel: lerPapel({ ...p, ...parte }) }, chave);
  let acompanha = $state(true);
  const tamanho = $derived(TAMANHOS.find((t) => t[1] === p.w && t[2] === p.h)?.[0] ?? '');
  const medida = (w: number, h: number) => {
    if (w > 0 && h > 0) onfolha(redimensionar(folha, w, h, acompanha));
  };
  const papeis = ACERVO.filter((a) => a.tipo === 'papel');
  const molduras = ACERVO.filter((a) => a.tipo === 'moldura');
  const GRUPOS = [['Lacres', 'lacre'], ['Gravuras', 'gravura'], ['Frisos e enfeites', 'enfeite']] as const;
  const num = (ev: Event & { currentTarget: HTMLInputElement }) => Number(ev.currentTarget.value);
  const LADOS = [['e', 'À esquerda', AlignLeft], ['c', 'No centro', AlignCenter], ['d', 'À direita', AlignRight]] as const;
</script>

{#snippet fontes()}
  {#each FONTES as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}
  {#if linguas.length}<optgroup label="Letras das línguas">{#each linguas as l (l.id)}<option value={`l-${l.id}`}>{l.nome}</option>{/each}</optgroup>{/if}
{/snippet}
{#snippet desenho(src: string)}
  {#if ehTraco(src)}<i class="traco" style="mask-image:url('{urlDaArte(src)}')"></i>{:else}<img src={urlDaArte(src)} alt="" loading="lazy" draggable="false" />{/if}
{/snippet}

<aside class="painel" aria-label="Papel e enfeites">
  <div class="abas" role="tablist">
    <button type="button" role="tab" aria-selected={aba === 'papel'} onclick={() => (aba = 'papel')}>Papel</button>
    <button type="button" role="tab" aria-selected={aba === 'enfeites'} onclick={() => (aba = 'enfeites')}>Enfeites</button>
    <button type="button" role="tab" aria-selected={aba === 'peca'} disabled={!peca} onclick={() => (aba = 'peca')}>Peça escolhida</button>
  </div>
  <div class="dentro">
  {#if aba === 'papel' || (aba === 'peca' && !peca)}
    <div class="linha">
      <label>Tamanho<select aria-label="Tamanho da folha" value={tamanho} onchange={(ev) => { const t = TAMANHOS.find((x) => x[0] === ev.currentTarget.value); if (t) medida(t[1], t[2]); }}><option value="" disabled>Outro</option>{#each TAMANHOS as t (t[0])}<option value={t[0]}>{t[0]} ({t[1]} × {t[2]})</option>{/each}</select></label>
      <label>Largura<input type="number" aria-label="Largura da folha em milímetros" min="30" max="600" value={p.w} onchange={(ev) => medida(num(ev), p.h)} /></label>
      <label>Altura<input type="number" aria-label="Altura da folha em milímetros" min="30" max="900" value={p.h} onchange={(ev) => medida(p.w, num(ev))} /></label>
    </div>
    <label class="marca"><input type="checkbox" bind:checked={acompanha} /> A letra e os enfeites acompanham o tamanho</label>

    <b>Papel</b>
    <div class="amostras">
      <button type="button" aria-label="Papel liso" title="Liso" aria-pressed={!p.tex} style="background:{p.cor}" onclick={() => papel({ tex: undefined })}></button>
      {#each papeis as a (a.id)}<button type="button" aria-label={`Papel ${a.nome}`} title={a.nome} aria-pressed={p.tex === a.id} style="background-image:url('{urlDoAcervo(a.id)}')" onclick={() => papel({ tex: a.id })}></button>{/each}
    </div>
    <div class="linha">
      <label>Cor<input type="color" aria-label="Cor do papel" value={p.cor} oninput={(ev) => papel({ cor: ev.currentTarget.value }, 'cor')} /></label>
      <label class="cresce">Borda<select aria-label="Borda" value={p.borda} onchange={(ev) => papel({ borda: ev.currentTarget.value as Papel['borda'] })}>{#each BORDAS as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label>
      {#if p.borda === 'rasgada' || p.borda === 'queimada'}<button type="button" class="mu-b ico baixo" aria-label="Outro rasgo" title="Outro rasgo" onclick={() => papel({ semente: 1 + Math.floor(Math.random() * 99999) })}><Dices size={15} /></button>{/if}
      <label class="cresce">Pauta<select aria-label="Pauta" value={p.pauta ?? ''} onchange={(ev) => papel({ pauta: (ev.currentTarget.value || undefined) as Papel['pauta'] })}>{#each PAUTAS as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label>
    </div>

    <b>Moldura</b>
    <div class="amostras altas">
      <button type="button" aria-label="Sem moldura" title="Sem moldura" aria-pressed={!p.mold} onclick={() => papel({ mold: undefined })}>sem</button>
      {#each molduras as a (a.id)}<button type="button" aria-label={`Moldura ${a.nome}`} title={a.nome} aria-pressed={p.mold === a.id} onclick={() => papel({ mold: a.id })}><i class="traco" style="mask-image:url('{urlDoAcervo(a.id)}')"></i></button>{/each}
      <button type="button" aria-label="Moldura futurista" title="Futurista" aria-pressed={p.mold === 'tela'} onclick={() => papel({ mold: 'tela' })}>tela</button>
    </div>
    {#if p.mold}
      <div class="linha">
        <button type="button" class="mu-b mini cresce" aria-pressed={mexendo} title="Também dá para clicar na moldura, na folha" onclick={() => onmoldura(!mexendo)}><Move size={13} /> {mexendo ? 'Pronto' : 'Mover e esticar'}</button>
        {#if p.moldC}<button type="button" class="mu-b mini" onclick={onmoldurapadrao}>Voltar ao lugar</button>{/if}
      </div>
    {/if}
    <div class="linha">
      {#if p.mold}<label>Cor da moldura<input type="color" aria-label="Cor da moldura" value={p.moldCor ?? p.tinta} oninput={(ev) => papel({ moldCor: ev.currentTarget.value }, 'moldCor')} /></label>{/if}
      <label class="cresce">Margem do texto<input type="range" aria-label="Margem do texto" min="0" max={Math.min(90, Math.floor(Math.min(p.w, p.h) * 0.4))} value={p.margem} oninput={(ev) => papel({ margem: num(ev) }, 'margem')} /></label>
    </div>

    <b>Letra da folha</b>
    <div class="linha">
      <label class="cresce">Fonte<select aria-label="Fonte da folha" value={p.f ?? ''} onchange={(ev) => papel({ f: ev.currentTarget.value || undefined })}><option value="">Livro (Lora)</option>{@render fontes()}</select></label>
      <label>Tamanho<input type="number" aria-label="Tamanho da letra da folha" min="5" max="90" value={p.letra} onchange={(ev) => papel({ letra: num(ev) || p.letra })} /></label>
      <label>Cor<input type="color" aria-label="Cor da letra da folha" value={p.tinta} oninput={(ev) => papel({ tinta: ev.currentTarget.value }, 'tinta')} /></label>
    </div>
    <label>Colunas<select aria-label="Colunas do texto" value={p.col ?? 1} onchange={(ev) => papel({ col: Number(ev.currentTarget.value) })}><option value={1}>Uma</option><option value={2}>Duas</option><option value={3}>Três</option></select></label>
  {:else if aba === 'enfeites'}
    <div class="linha">
      <button type="button" class="mu-b cresce" onclick={ontexto}><Type size={14} /> Texto solto</button>
      <button type="button" class="mu-b cresce" onclick={ongaleria}><ImagePlus size={14} /> Imagem</button>
    </div>
    <p class="mu-vazio">Clique para pôr na folha. Depois arraste, gire e mude o tamanho nela.</p>
    <b>Manchas</b>
    <div class="amostras altas">{#each MANCHAS as [id, n] (id)}<button type="button" aria-label={`Mancha: ${n}`} title={n} onclick={() => onarte(`mancha:${id}:${1 + Math.floor(Math.random() * 9999)}`)}><i class="traco" style="background:{corDaMancha(id)}; mask-image:url('{urlDaArte(`mancha:${id}:3`)}')"></i></button>{/each}</div>
    {#each GRUPOS as [nome, tipo] (tipo)}
      <b>{nome}</b>
      <div class="amostras altas">{#each ACERVO.filter((a) => a.tipo === tipo) as a (a.id)}<button type="button" aria-label={a.nome} title={a.nome} onclick={() => onarte(`acervo:${a.id}`)}>{@render desenho(`acervo:${a.id}`)}</button>{/each}</div>
    {/each}
  {:else if peca}
    {#if peca.src === undefined}
      <button type="button" class="mu-b" onclick={onescrever}><Type size={14} /> Escrever (ou dois cliques nele)</button>
      <div class="linha">
        <label class="cresce">Fonte<select aria-label="Fonte do texto solto" value={peca.f ?? ''} onchange={(ev) => onpeca({ ...peca, f: ev.currentTarget.value || undefined })}><option value="">A da folha</option>{@render fontes()}</select></label>
        <label>Tamanho<input type="number" aria-label="Tamanho do texto solto" min="4" max="400" value={peca.tam ?? 17} onchange={(ev) => onpeca({ ...peca, tam: num(ev) || peca.tam })} /></label>
        <label>Cor<input type="color" aria-label="Cor do texto solto" value={peca.cor ?? p.tinta} oninput={(ev) => onpeca({ ...peca, cor: ev.currentTarget.value }, 'cor')} /></label>
      </div>
      <div class="linha">
        {#each LADOS as [id, n, Icone] (id)}<button type="button" class="mu-b ico mini" aria-label={n} title={n} aria-pressed={(peca.a ?? 'c') === id} onclick={() => onpeca({ ...peca, a: id })}><Icone size={14} /></button>{/each}
        <button type="button" class="mu-b ico mini" aria-label="Texto solto em negrito" title="Negrito" aria-pressed={!!peca.b} onclick={() => onpeca({ ...peca, b: peca.b ? undefined : true })}><Bold size={14} /></button>
        <button type="button" class="mu-b ico mini" aria-label="Texto solto em itálico" title="Itálico" aria-pressed={!!peca.i} onclick={() => onpeca({ ...peca, i: peca.i ? undefined : true })}><Italic size={14} /></button>
        <label class="cresce"><select aria-label="Efeito do texto solto" value={peca.ef ?? ''} onchange={(ev) => onpeca({ ...peca, ef: (ev.currentTarget.value || undefined) as Peca['ef'] })}>{#each EFEITOS as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label>
      </div>
    {:else}
      <div class="linha">
        {#if ehTraco(peca.src)}<label>Cor<input type="color" aria-label="Cor da peça" value={peca.cor ?? (peca.src.startsWith('mancha:') ? corDaMancha(peca.src.split(':')[1]) : p.tinta)} oninput={(ev) => onpeca({ ...peca, cor: ev.currentTarget.value }, 'cor')} /></label>
        {:else}<label class="cresce">Mudar a cor<input type="range" aria-label="Mudar a cor da peça" min="-180" max="180" value={peca.h ?? 0} oninput={(ev) => onpeca({ ...peca, h: num(ev) || undefined }, 'h')} /></label>{/if}
        {#if peca.src.startsWith('mancha:')}<button type="button" class="mu-b baixo" onclick={() => onpeca({ ...peca, src: `${peca.src!.split(':').slice(0, 2).join(':')}:${1 + Math.floor(Math.random() * 9999)}` })}><Dices size={14} /> Outra forma</button>{/if}
      </div>
    {/if}
    <label>Largura<input type="range" aria-label="Largura da peça" min="4" max={Math.round(p.w * 1.3)} value={peca.w} oninput={(ev) => onpeca({ ...peca, w: num(ev) }, 'w')} /></label>
    <label>Giro<input type="range" aria-label="Giro da peça" min="-180" max="180" value={peca.g ?? 0} oninput={(ev) => onpeca({ ...peca, g: num(ev) || undefined }, 'g')} /></label>
    <label>Opacidade<input type="range" aria-label="Opacidade da peça" min="5" max="100" value={peca.o ?? 100} oninput={(ev) => onpeca({ ...peca, o: num(ev) }, 'o')} /></label>
    <div class="linha">
      <button type="button" class="mu-b mini" aria-pressed={!peca.atras} onclick={() => onpeca({ ...peca, atras: undefined })}>Na frente do texto</button>
      <button type="button" class="mu-b mini" aria-pressed={!!peca.atras} onclick={() => onpeca({ ...peca, atras: true })}>Atrás do texto</button>
    </div>
    <label class="marca"><input type="checkbox" checked={!!peca.mestre} onchange={(ev) => onpeca({ ...peca, mestre: ev.currentTarget.checked || undefined })} /> Só do mestre (não sai na imagem nem no PDF)</label>
    <div class="linha">
      <button type="button" class="mu-b ico" aria-label="Pôr por cima das outras" title="Pôr por cima das outras" onclick={() => onordem(true)}><ArrowUpToLine size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Pôr por baixo das outras" title="Pôr por baixo das outras" onclick={() => onordem(false)}><ArrowDownToLine size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Duplicar a peça" title="Duplicar (Ctrl+D)" onclick={onduplicar}><Copy size={15} /></button>
      <button type="button" class="mu-b ico perigo" aria-label="Tirar a peça" title="Tirar (Delete)" onclick={ontirar}><Trash2 size={15} /></button>
    </div>
    {#if peca.src?.startsWith('biblioteca/') && daParaFiltrar(peca.src)}<button type="button" class="mu-b mini" onclick={() => void filtrar(peca)}><WandSparkles size={13} /> Filtros da imagem</button>{/if}
    {#if peca.src !== undefined && !peca.src.startsWith('mancha:')}<button type="button" class="mu-b mini" title="O texto passa em volta dela" onclick={onnotexto}>Pôr no meio do texto</button>{/if}
  {/if}
  </div>
</aside>

<style>
  .painel { display: flex; flex-direction: column; min-height: 0; border-left: 1px solid var(--borda); background: var(--painel); }
  .abas { display: flex; border-bottom: 1px solid var(--borda); }
  .abas button { flex: 1; padding: 9px 4px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 12.5px; cursor: pointer; }
  .abas button[aria-selected='true'] { border-bottom-color: var(--sage); color: var(--texto); }
  .abas button:disabled { opacity: 0.45; cursor: default; }
  .dentro { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 12px; }
  .dentro > :global(*) { flex: none; }
  b { margin-top: 4px; font-size: 12px; font-weight: 600; color: var(--muted); }
  p { margin: 0; font-size: 12px; line-height: 1.4; }
  label { display: flex; flex-direction: column; gap: 3px; min-width: 0; font-size: 12px; color: var(--muted); }
  .marca { flex-direction: row; align-items: center; gap: 6px; }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .cresce { flex: 1; }
  .baixo { align-self: flex-end; }
  input[type='number'] { width: 62px; }
  input[type='color'] { width: 44px; padding: 3px !important; cursor: pointer; }
  input[type='range'] { width: 100%; height: 22px !important; padding: 0 !important; accent-color: var(--sage); }
  .linha select { width: 100%; }
  .linha label:has(> select[aria-label='Tamanho da folha']) { flex: 1; }
  .amostras { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .amostras button { height: 40px; padding: 3px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf) center / cover; color: var(--muted); font: inherit; font-size: 11px; cursor: pointer; overflow: hidden; }
  .amostras.altas button { height: 54px; }
  .amostras button:hover { border-color: var(--sage); }
  .traco { display: block; width: 100%; height: 100%; background: var(--texto); mask: center / contain no-repeat; }
  img { display: block; width: 100%; height: 100%; object-fit: contain; }
  [aria-pressed='true'] { border-color: var(--sage) !important; box-shadow: inset 0 0 0 1px var(--sage); }
</style>
