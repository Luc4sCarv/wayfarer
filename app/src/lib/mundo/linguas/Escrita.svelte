<script lang="ts">
  // Desenhar letras próprias: escolhe a letra, desenha no quadrado, e o texto já aparece escrito nelas.
  import { Eraser, Undo2 } from 'lucide-svelte';
  import { LIMITES_LINGUA, fraseExemplo, type Lingua, type Traco } from '../../lingua/modelo';
  import Escrito from './Escrito.svelte';
  import { caminhoDoTraco, letraDe, letrasUsadas } from './letras';

  let { l, mudar, livre = false }: {
    l: Lingua;
    mudar: (n: Lingua, chave?: string) => void;
    /** na língua pronta: um campo para escrever o que quiser nas letras */
    livre?: boolean;
  } = $props();

  const frase = $derived(fraseExemplo(l).map((f) => f.palavra).join(' '));
  let escrever = $state('');
  const usadas = $derived(letrasUsadas(l, frase));
  // svelte-ignore state_referenced_locally
  let letra = $state([...letraDe(frase)].find((c) => usadas.includes(c)) ?? usadas[0] ?? 'a');
  const tracos = $derived(l.letras[letra] ?? []);
  /** a frase de exemplo; se a letra escolhida não está nela, mais uma palavra que a use, para o desenho aparecer */
  const amostra = $derived.by(() => {
    const tem = (t: string) => letraDe(t).includes(letra);
    const outra = tem(frase) ? '' : l.palavras.find((p) => tem(p.palavra))?.palavra;
    return outra ? `${frase} ${outra}` : frase;
  });

  let quadro = $state<SVGSVGElement>();
  let riscando = $state.raw<Traco | null>(null);
  const ponto = (ev: PointerEvent) => {
    const r = quadro!.getBoundingClientRect();
    const n = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
    return [n(((ev.clientX - r.left) / r.width) * 100), n(((ev.clientY - r.top) / r.height) * 100)];
  };
  function comecar(ev: PointerEvent) {
    if (ev.button !== 0 || tracos.length >= LIMITES_LINGUA.tracos) return;
    ev.preventDefault();
    try { quadro!.setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
    riscando = ponto(ev);
  }
  function andar(ev: PointerEvent) {
    if (!riscando) return;
    if (ev.buttons === 0) return fim();
    const [x, y] = ponto(ev);
    const [ux, uy] = riscando.slice(-2);
    if (Math.hypot(x - ux, y - uy) < 1.5 || riscando.length >= LIMITES_LINGUA.pontos) return;
    riscando = [...riscando, x, y];
  }
  function fim() {
    if (!riscando) return;
    const novo = riscando;
    riscando = null;
    gravar([...tracos, novo]);
  }
  function gravar(t: Traco[]) {
    const letras = { ...l.letras, [letra]: t };
    if (!t.length) delete letras[letra];
    mudar({ ...l, letras });
  }
</script>

<div class="escrita">
  <svg bind:this={quadro} class="papel" viewBox="0 0 100 100" role="img" aria-label={`Desenhar a letra ${letra}`}
    onpointerdown={comecar} onpointermove={andar} onpointerup={fim} onpointercancel={fim}>
    <line x1="0" x2="100" y1="22" y2="22" /><line x1="0" x2="100" y1="78" y2="78" />
    {#if !tracos.length && !riscando}<text x="50" y="72">{letra}</text>{/if}
    {#each tracos as t, i (i)}<path d={caminhoDoTraco(t)} />{/each}
    {#if riscando}<path d={caminhoDoTraco(riscando)} />{/if}
  </svg>
  <div class="lado">
    <div class="letras" role="group" aria-label="Letras da língua">
      {#each usadas as c (c)}
        <button type="button" class="mu-b" class:sel={c === letra} class:feita={!!l.letras[c]?.length} aria-pressed={c === letra} aria-label={`Letra ${c}`} onclick={() => (letra = c)}>{c}</button>
      {/each}
    </div>
    <div class="acoes">
      <button type="button" class="mu-b mini" disabled={!tracos.length} onclick={() => gravar(tracos.slice(0, -1))}><Undo2 size={12} /> Tirar o último traço</button>
      <button type="button" class="mu-b mini" disabled={!tracos.length} onclick={() => gravar([])}><Eraser size={12} /> Limpar a letra</button>
    </div>
    {#if livre}
      <label class="livre">Escreva na língua<input type="text" maxlength="200" aria-label="Escreva na língua" placeholder={frase} bind:value={escrever} /></label>
    {/if}
    <div class="amostra" aria-label="No texto"><Escrito texto={escrever.trim() || amostra} letras={l.letras} tamanho={34} /></div>
  </div>
</div>

<style>
  .escrita { display: flex; gap: 16px; flex-wrap: wrap; }
  .papel { flex: none; width: 230px; height: 230px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--campo); touch-action: none; cursor: crosshair; color: var(--texto); }
  .papel line { stroke: var(--borda); stroke-width: 0.6; stroke-dasharray: 3 3; }
  .papel path { fill: none; stroke: currentColor; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
  .papel text { text-anchor: middle; font-family: var(--serif); font-size: 72px; fill: var(--muted); opacity: 0.25; }
  .lado { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 10px; }
  .letras { display: flex; flex-wrap: wrap; gap: 4px; max-height: 118px; overflow-y: auto; }
  .letras button { width: 32px; padding: 0; font-size: 14px; }
  .letras button.feita { border-color: var(--sage); color: var(--sage); }
  .letras button.sel { background: var(--sel); outline: 2px solid var(--sage); outline-offset: -2px; }
  .acoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .livre { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .amostra { padding: 4px 0; }
</style>
