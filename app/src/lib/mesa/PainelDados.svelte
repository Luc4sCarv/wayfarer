<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
  import IconeDado from './IconeDado.svelte';
  import { ABAS_VISIBILIDADE, LINHAS_DADOS, MODS, expressaoGrade } from './painelDados';
  import { MAX_DADOS, ROTULO_MODO, type ModDado, type ModoRolagem } from '../dados';
  import { Play } from 'lucide-svelte';
  import type { Visibilidade } from './chat';
  import type { Posicao } from './mapa';

  let { pos, onrolar, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    /** rola a expressão (o pai manda para o chat) */
    onrolar: (expressao: string, visibilidade: Visibilidade, modo?: ModoRolagem) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  let vis = $state<Visibilidade>('todos');
  let mod = $state<ModDado | null>(null);
  let avancada = $state(false);
  /** vale para os cliques e para a expressão, até ser trocado */
  let modo = $state<ModoRolagem | null>(null);
  const MODOS: { id: ModoRolagem | null; nome: string; dica: string }[] = [
    { id: null, nome: 'Normal', dica: 'Cada dado é rolado uma vez' },
    { id: 'vantagem', nome: ROTULO_MODO.vantagem, dica: 'Cada dado é rolado duas vezes e fica o maior' },
    { id: 'desvantagem', nome: ROTULO_MODO.desvantagem, dica: 'Cada dado é rolado duas vezes e fica o menor' },
  ];
  let expr = $state('');

  function clicar(i: number, qtd: number) {
    const linha = LINHAS_DADOS[i];
    onrolar(expressaoGrade(linha, qtd, mod), vis, modo ?? undefined);
    if (linha.faces !== 'f') mod = null; // o modificador vale só para o próximo clique
  }
  /** o que está na caixa de cada dado (fica para repetir) */
  let quantos = $state<Record<string, number | null>>({});
  const valida = (q: number | null | undefined) => (typeof q === 'number' && Number.isFinite(q) && q >= 1 ? Math.min(MAX_DADOS, Math.floor(q)) : 0);
  function rolarQuantos(i: number) {
    const q = valida(quantos[LINHAS_DADOS[i].id]);
    if (!q) return;
    quantos[LINHAS_DADOS[i].id] = q;
    clicar(i, q);
  }
  function rolarAvancada() {
    if (!expr.trim()) return;
    onrolar(expr.trim(), vis, modo ?? undefined);
  }
</script>

<PainelFlutuante titulo="Rolo de dados" {pos} largura={340} {onfechar} bind:largReal bind:altReal>
  <p class="legenda">Quem vê a rolagem:</p>
  <div class="abas" role="tablist" aria-label="Quem vê a rolagem" title="Quem vê a rolagem">
    {#each ABAS_VISIBILIDADE as a (a.id)}
      <button role="tab" aria-selected={vis === a.id} class:ativa={vis === a.id} title={a.dica} onclick={() => (vis = a.id)}>{a.nome}</button>
    {/each}
  </div>

  <div class="abas" role="radiogroup" aria-label="Como rolar">
    {#each MODOS as m (m.nome)}
      <button type="button" role="radio" aria-checked={modo === m.id} class:ativa={modo === m.id} title={m.dica} onclick={() => (modo = m.id)}>{m.nome}</button>
    {/each}
  </div>

  <p class="legenda">Clique no dado para rolar 1. Quantidade: digite na caixa ao lado e aperte Enter.</p>
  <div class="grade">
    {#each LINHAS_DADOS as l, i (l.id)}
      {@const q = valida(quantos[l.id])}
      <div class="linha-dado">
        <button type="button" class="um" data-rolar={l.id} title="Rolar {expressaoGrade(l, 1, mod)}" aria-label="Rolar {expressaoGrade(l, 1, mod)}" onclick={() => clicar(i, 1)}><IconeDado tipo={l.id} size={26} /><span>{l.rotulo}</span></button>
        <input type="number" min="1" max={MAX_DADOS} placeholder="qtd" aria-label="Quantidade de {l.rotulo}" bind:value={quantos[l.id]} onkeydown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); rolarQuantos(i); } }} />
        <button type="button" class="ir" disabled={!q} title={q ? `Rolar ${expressaoGrade(l, q, mod)}` : 'Digite quantos dados'} aria-label="Rolar a quantidade de {l.rotulo}" onclick={() => rolarQuantos(i)}><Play size={12} /></button>
      </div>
    {/each}
  </div>

  {#if avancada}
    <div class="mods-av">
      <span class="legenda">Modificador do próximo clique:</span>
      {#each MODS as m (m.mod)}
        <button class="mod" class:ativo={mod === m.mod} title={m.nome} aria-label={m.nome} aria-pressed={mod === m.mod} onclick={() => (mod = mod === m.mod ? null : m.mod)}>{m.curto} <small>{m.rotulo}</small></button>
      {/each}
    </div>
    <input class="expr" placeholder="Ex.: 2d6+1d4+3" aria-label="Expressão de rolagem" bind:value={expr} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); rolarAvancada(); } }} />
  {/if}

  <div class="rodape">
    <button class="avancada" class:ativa={avancada} aria-expanded={avancada} onclick={() => (avancada = !avancada)}>Avançado (expressão e explosão)</button>
  </div>
</PainelFlutuante>

<style>
  .legenda { margin: 0; color: var(--muted); font-size: 11.5px; }
  .mods-av { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
  .mod small { color: var(--muted); font-weight: 400; }
  .abas { display: flex; gap: 4px; padding: 3px; background: var(--campo); border: 1px solid var(--borda); border-radius: var(--raio); }
  .abas button { flex: 1; height: 26px; border: 1px solid transparent; border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 13px; cursor: pointer; }
  .abas button:hover { background: var(--menu); color: var(--texto-forte); }
  .abas button.ativa { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .grade { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; }
  .linha-dado { display: flex; align-items: center; gap: 3px; min-width: 0; }
  .um { flex: 1; display: flex; align-items: center; gap: 4px; min-width: 0; height: 38px; padding: 0 2px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .um:hover { background: var(--hover); color: var(--sage); }
  .um :global(svg) { flex: none; }
  .linha-dado input { flex: none; width: 36px; height: 28px; padding: 0 4px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; text-align: center; -moz-appearance: textfield; appearance: textfield; }
  .linha-dado input::-webkit-inner-spin-button { -webkit-appearance: none; }
  .linha-dado input:focus { outline: 1px solid var(--sage); }
  .ir { flex: none; display: grid; place-items: center; width: 22px; height: 28px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--superf-2); color: var(--texto); cursor: pointer; }
  .ir:hover:not(:disabled) { background: var(--hover); color: var(--sage); }
  .ir:disabled { opacity: 0.4; cursor: default; }
  .expr { height: 34px; padding: 0 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  .expr:focus { outline: 1px solid var(--sage); }
  .rodape { display: flex; align-items: center; justify-content: flex-start; padding-top: 4px; border-top: 1px solid var(--borda); }
  .avancada { border: 0; background: none; color: var(--sage); font-size: 13px; cursor: pointer; padding: 4px 2px; }
  .avancada:hover, .avancada.ativa { text-decoration: underline; }
  .mod { min-width: 32px; height: 30px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--superf-2); color: var(--texto-2); font-size: 13px; font-weight: 600; cursor: pointer; padding: 0 6px; }
  .mod:hover { background: var(--hover); }
  .mod.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
</style>
