<script lang="ts">
  // Configurar em lote (Rodada 3, Y1e): uma janela que altera de uma vez tudo o que está selecionado, por tipo (tokens, portas,
  // desenhos e textos). Campo com valores diferentes mostra "—" (misto) e só muda se a pessoa mexer nele. As fontes de luz usam o
  // próprio painel de fonte da mesa (também em lote). A regra de "misto" é `valorComum` (selecaoArea.ts).
  import JanelaFlutuante from './JanelaFlutuante.svelte';
  import { VIS_BARRAS, type Token, type VisBarras, type FormaToken } from './tokens';
  import type { Parede } from './luz';
  import { ESPESSURAS, TAMANHOS_TEXTO, type Anotacao, type Estilo, type EstiloTexto } from './anotacoes';
  import { valorComum } from './selecaoArea';

  let { usuario, areaL, areaA, tokens, portas, desenhos, aoMudarTokens, aoMudarPortas, aoEstiloDesenhos, onfechar }: {
    usuario: string;
    areaL: number;
    areaA: number;
    tokens: Token[];
    portas: Parede[];
    desenhos: Anotacao[];
    aoMudarTokens: (ids: string[], patch: Partial<Omit<Token, 'id' | 'tipo'>>) => void;
    aoMudarPortas: (ids: string[], patch: Partial<Omit<Parede, 'id'>>) => void;
    aoEstiloDesenhos: (patch: Partial<Estilo> & Partial<EstiloTexto>) => void;
    onfechar: () => void;
  } = $props();

  const ids = (l: { id: string }[]) => l.map((x) => x.id);
  const tri = (v: boolean | undefined) => (v ? 'sim' : 'nao');
  const comum = <T,>(l: readonly T[], f: (x: T) => unknown) => valorComum(l.map(f));
  const num = (c: ReturnType<typeof comum>) => (c && !c.misto && typeof c.valor === 'number' ? String(c.valor) : '');
  const textos = $derived(desenhos.filter((a) => a.tipo === 'texto'));
  const formas = $derived(desenhos.filter((a) => a.tipo !== 'texto' && a.tipo !== 'medida'));

  const cor = $derived(comum(tokens, (t) => t.cor));
  const forma = $derived(comum(tokens, (t) => t.forma));
  const nome = $derived(comum(tokens, (t) => t.mostrarNome));
  const barras = $derived(comum(tokens, (t) => t.visBarras));
  const livre = $derived(comum(tokens, (t) => t.livre === true));
  const alcance = $derived(comum(tokens, (t) => t.alcanceVisao ?? 0));
  const escuro = $derived(comum(tokens, (t) => t.visaoEscuro ?? 0));
  const penumbra = $derived(comum(tokens, (t) => t.visaoPenumbra ?? 0));
  const tranca = $derived(comum(portas, (p) => p.trancada === true));
  const aberta = $derived(comum(portas, (p) => p.aberta === true));
  const espessura = $derived(comum(formas, (a) => ('estilo' in a ? a.estilo.espessura : 0)));
  const tamanho = $derived(comum(textos, (a) => (a.tipo === 'texto' ? a.tamanho : 0)));
  const corDes = $derived(comum(desenhos.filter((a) => a.tipo !== 'medida'), (a) => (a.tipo === 'texto' ? a.cor : 'estilo' in a ? a.estilo.traco : '')));

  /** vazio = sem limite (o campo some do token) */
  const numeroOuNada = (v: string) => (v.trim() === '' ? undefined : Math.max(0, Number(v)));
</script>

<JanelaFlutuante id="lote" titulo="Configurar em lote" {usuario} {areaL} {areaA} largPadrao={300} altPadrao={420} canto="esquerda" {onfechar}>
  <div class="lote">
    {#if tokens.length}
      <fieldset>
        <legend>Tokens ({tokens.length})</legend>
        <label>Cor da borda {#if cor?.misto}<span class="misto" title="Valores diferentes">—</span>{/if}
          <input type="color" aria-label="Cor da borda dos tokens" value={cor && !cor.misto ? String(cor.valor) : '#a9cdb0'} onchange={(e) => aoMudarTokens(ids(tokens), { cor: e.currentTarget.value })} />
        </label>
        <label>Forma
          <select aria-label="Forma dos tokens" onchange={(e) => e.currentTarget.value && aoMudarTokens(ids(tokens), { forma: e.currentTarget.value as FormaToken })}>
            {#if forma?.misto}<option value="" selected>—</option>{/if}
            <option value="redondo" selected={!forma?.misto && forma?.valor === 'redondo'}>Redondo</option>
            <option value="quadrado" selected={!forma?.misto && forma?.valor === 'quadrado'}>Quadrado</option>
          </select>
        </label>
        <label>Mostrar o nome
          <select aria-label="Mostrar o nome dos tokens" onchange={(e) => e.currentTarget.value && aoMudarTokens(ids(tokens), { mostrarNome: e.currentTarget.value === 'sim' })}>
            {#if nome?.misto}<option value="" selected>—</option>{/if}
            <option value="sim" selected={!nome?.misto && nome?.valor === true}>Sim</option>
            <option value="nao" selected={!nome?.misto && nome?.valor === false}>Não</option>
          </select>
        </label>
        <label>Quem vê as barras
          <select aria-label="Quem vê as barras dos tokens" onchange={(e) => e.currentTarget.value && aoMudarTokens(ids(tokens), { visBarras: e.currentTarget.value as VisBarras })}>
            {#if barras?.misto}<option value="" selected>—</option>{/if}
            {#each VIS_BARRAS as v (v.id)}<option value={v.id} selected={!barras?.misto && barras?.valor === v.id}>{v.nome}</option>{/each}
          </select>
        </label>
        <label>Mover sem grade
          <select aria-label="Mover os tokens sem grade" onchange={(e) => e.currentTarget.value && aoMudarTokens(ids(tokens), { livre: e.currentTarget.value === 'sim' })}>
            {#if livre?.misto}<option value="" selected>—</option>{/if}
            <option value="nao" selected={!livre?.misto && livre?.valor === false}>Não</option>
            <option value="sim" selected={!livre?.misto && livre?.valor === true}>Sim</option>
          </select>
        </label>
        <label title="Até onde enxergam, em quadrados (0 = sem limite)">Alcance de visão
          <input type="number" min="0" max="200" step="0.5" placeholder={alcance?.misto ? '—' : ''} aria-label="Alcance de visão dos tokens" value={num(alcance)} onchange={(e) => aoMudarTokens(ids(tokens), { alcanceVisao: numeroOuNada(e.currentTarget.value) || undefined })} />
        </label>
        <label title="Visão no escuro, em quadrados (0 = não tem)">Visão no escuro
          <input type="number" min="0" max="200" step="0.5" placeholder={escuro?.misto ? '—' : ''} aria-label="Visão no escuro dos tokens" value={num(escuro)} onchange={(e) => aoMudarTokens(ids(tokens), { visaoEscuro: numeroOuNada(e.currentTarget.value) || undefined })} />
        </label>
        <label title="Visão na penumbra, em quadrados (0 = não tem)">Visão na penumbra
          <input type="number" min="0" max="200" step="0.5" placeholder={penumbra?.misto ? '—' : ''} aria-label="Visão na penumbra dos tokens" value={num(penumbra)} onchange={(e) => aoMudarTokens(ids(tokens), { visaoPenumbra: numeroOuNada(e.currentTarget.value) || undefined })} />
        </label>
      </fieldset>
    {/if}
    {#if portas.length}
      <fieldset>
        <legend>Portas ({portas.length})</legend>
        <label>Estado
          <select aria-label="Estado das portas" onchange={(e) => e.currentTarget.value && aoMudarPortas(ids(portas), { aberta: e.currentTarget.value === 'sim' })}>
            {#if aberta?.misto}<option value="" selected>—</option>{/if}
            <option value="nao" selected={!aberta?.misto && aberta?.valor === false}>Fechadas</option>
            <option value="sim" selected={!aberta?.misto && aberta?.valor === true}>Abertas</option>
          </select>
        </label>
        <label>Trancadas
          <select aria-label="Portas trancadas" onchange={(e) => e.currentTarget.value && aoMudarPortas(ids(portas), { trancada: e.currentTarget.value === 'sim' })}>
            {#if tranca?.misto}<option value="" selected>—</option>{/if}
            <option value="nao" selected={!tranca?.misto && tranca?.valor === false}>Não</option>
            <option value="sim" selected={!tranca?.misto && tranca?.valor === true}>Sim</option>
          </select>
        </label>
      </fieldset>
    {/if}
    {#if desenhos.some((a) => a.tipo !== 'medida')}
      <fieldset>
        <legend>Desenhos e textos ({desenhos.length})</legend>
        <label>Cor {#if corDes?.misto}<span class="misto" title="Valores diferentes">—</span>{/if}
          <input type="color" aria-label="Cor dos desenhos" value={corDes && !corDes.misto && /^#[0-9a-f]{6}$/i.test(String(corDes.valor)) ? String(corDes.valor) : '#e05555'} onchange={(e) => aoEstiloDesenhos({ traco: e.currentTarget.value, cor: e.currentTarget.value })} />
        </label>
        {#if formas.length}
          <label>Espessura do traço
            <select aria-label="Espessura do traço" onchange={(e) => e.currentTarget.value && aoEstiloDesenhos({ espessura: Number(e.currentTarget.value) })}>
              {#if espessura?.misto || !espessura}<option value="" selected>—</option>{/if}
              {#each ESPESSURAS as n (n)}<option value={n} selected={!espessura?.misto && espessura?.valor === n}>{n}</option>{/each}
            </select>
          </label>
        {/if}
        {#if textos.length}
          <label>Tamanho do texto
            <select aria-label="Tamanho do texto" onchange={(e) => e.currentTarget.value && aoEstiloDesenhos({ tamanho: Number(e.currentTarget.value) })}>
              {#if tamanho?.misto || !tamanho}<option value="" selected>—</option>{/if}
              {#each TAMANHOS_TEXTO as n (n)}<option value={n} selected={!tamanho?.misto && tamanho?.valor === n}>{n}</option>{/each}
            </select>
          </label>
        {/if}
      </fieldset>
    {/if}
    {#if !tokens.length && !portas.length && !desenhos.length}
      <p class="vazio">Nada aqui para configurar em lote. As fontes de luz usam o painel de fonte da mesa.</p>
    {/if}
    <p class="dica">"—" quer dizer valores diferentes: só muda se você mexer no campo.</p>
  </div>
</JanelaFlutuante>

<style>
  .lote { height: 100%; overflow-y: auto; padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box; color: var(--texto); font-size: 12.5px; }
  fieldset { margin: 0; padding: 8px 10px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); display: flex; flex-direction: column; gap: 8px; }
  legend { padding: 0 6px; color: var(--muted); font-size: 11.5px; }
  label { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--texto-2); }
  select, input[type='number'] { width: 130px; padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; box-sizing: border-box; }
  input[type='color'] { width: 40px; height: 24px; padding: 0; border: 1px solid var(--borda); background: none; }
  .misto { color: var(--muted); margin-left: 4px; }
  .dica, .vazio { margin: 0; color: var(--muted); font-size: 11.5px; }
</style>
