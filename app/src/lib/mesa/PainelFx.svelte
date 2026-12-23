<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
  import PreviaFx from './PreviaFx.svelte';
  import { ChevronDown, ChevronRight } from 'lucide-svelte';
  import { CORES_FX, EFEITOS_FX, ELEMENTOS_FX, anguloVaria, faixaFx, nomeFx, type AjustesGuardados, type GrupoFx } from './fx';
  import type { ControleFx } from './fxControle.svelte';
  import type { ElementoMagia } from '../animacoes/elementos';
  import { configMesa, mudarConfig } from '../configMesa';
  import type { Posicao } from './mapa';
  import { untrack } from 'svelte';

  let { ctrl, ehMestre, liberado, alturaMax, pos, onfechar, minhas = null, largReal = $bindable(0), altReal = $bindable(0) }: {
    ctrl: ControleFx;
    ehMestre: boolean;
    /** os jogadores podem lançar (o que o servidor diz) */
    liberado: boolean;
    alturaMax: number;
    pos: Posicao;
    onfechar: () => void;
    /** jogador: ids das magias da ficha dele (null = mestre, sem a opção) */
    minhas?: string[] | null;
    largReal?: number;
    altReal?: number;
  } = $props();

  // "só as magias da minha ficha": lembrado neste computador
  const CH_SO = 'wayfarer-fx-so-minhas';
  let soMinhas = $state(typeof localStorage !== 'undefined' && localStorage.getItem(CH_SO) === '1');
  const filtrando = $derived(soMinhas && minhas !== null);
  const meus = $derived(filtrando ? EFEITOS_FX.filter((x) => x.grupo !== 'basica' && minhas!.includes(x.id)) : []);
  function marcarSo(v: boolean) {
    soMinhas = v;
    try { localStorage.setItem(CH_SO, v ? '1' : '0'); } catch { /* sem armazenamento: vale só agora */ }
  }
  // o efeito escolhido nunca fica escondido pelo filtro
  $effect(() => {
    if (filtrando && meus.length && !meus.some((x) => x.id === ctrl.escolhido)) ctrl.escolhido = meus[0].id;
  });

  const def = $derived(ctrl.def);
  const varia = $derived(anguloVaria(ctrl.def, ctrl.guardados[ctrl.escolhido] ?? {}));
  const aj = $derived(ctrl.ajustes());
  const campos = $derived([...Object.keys(def.num), ...(def.comprimento ? ['comprimento'] : [])] as ('tamanho' | 'raio' | 'largura' | 'altura' | 'abertura' | 'angulo' | 'quantidade' | 'comprimento')[]);
  let maisAberto = $state(untrack(() => ctrl.def.grupo !== 'basica'));
  const parados = $derived(ctrl.ativos.filter((f) => ctrl.podeParar(f)));
  const grupos: { id: GrupoFx; nome: string }[] = [{ id: 'epica', nome: 'Épicas' }, { id: 'famosa', nome: 'Famosas' }];
  const dica = $derived(def.alvo === 'ponto' ? 'Clique no mapa (ou num token) para lançar.' : def.alvo === 'arrasto' ? 'Arraste no mapa da origem até o alvo.' : 'Clique para explodir ali, ou arraste da origem ao alvo.');

  const valor = (c: (typeof campos)[number]) => (aj as AjustesGuardados)[c];
  const comPadrao = (c: (typeof campos)[number]) => valor(c) ?? 8;
</script>

{#snippet botoes(g: GrupoFx)}
  <div class="grade" class:larga={g !== 'basica'}>
    {#each EFEITOS_FX.filter((x) => x.grupo === g) as x (x.id)}
      <button type="button" class="ef" class:ativo={ctrl.escolhido === x.id} aria-pressed={ctrl.escolhido === x.id} data-efeito={x.id} onclick={() => (ctrl.escolhido = x.id)}>{x.nome}</button>
    {/each}
  </div>
{/snippet}

<PainelFlutuante titulo="Efeitos (FX)" {pos} largura={300} {onfechar} bind:largReal bind:altReal>
  <div class="rolo" style="max-height:{alturaMax}px">
    {#if !ehMestre && !liberado}<p class="alerta" role="status">O mestre desligou o FX para os jogadores.</p>{/if}
    {#if minhas !== null}
      <label class="caixa"><input type="checkbox" checked={soMinhas} onchange={(e) => marcarSo(e.currentTarget.checked)} /> Só as magias da minha ficha</label>
    {/if}
    {#if filtrando}
      <div class="grade larga" role="group" aria-label="Magias da minha ficha">
        {#each meus as x (x.id)}
          <button type="button" class="ef" class:ativo={ctrl.escolhido === x.id} aria-pressed={ctrl.escolhido === x.id} data-efeito={x.id} onclick={() => (ctrl.escolhido = x.id)}>{x.nome}</button>
        {/each}
      </div>
      {#if !meus.length}<p class="alerta" role="status">Nenhuma magia da sua ficha tem efeito no menu.</p>{/if}
    {:else}
    {@render botoes('basica')}
    <button type="button" class="mais" aria-expanded={maisAberto} onclick={() => (maisAberto = !maisAberto)}>
      {#if maisAberto}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if} Magias épicas e famosas
    </button>
    {#if maisAberto}
      <!-- rolagem própria: os ajustes continuam à vista -->
      <div class="escondidas">
        {#each grupos as g (g.id)}
          <p class="legenda">{g.nome}</p>
          {@render botoes(g.id)}
        {/each}
      </div>
    {/if}
    {/if}

    <div class="ajustes" role="group" aria-label="Ajustes de {def.nome}">
      <p class="titulo">{def.nome}</p>
      <PreviaFx efeito={def.id} ajustes={aj} />
      <p class="dica">{dica}</p>
      {#if def.elemento}
        <label class="linha">Elemento
          <select aria-label="Elemento" value={aj.elemento} disabled={!!aj.cor} onchange={(e) => ctrl.ajustar({ elemento: e.currentTarget.value as ElementoMagia })}>
            {#each ELEMENTOS_FX as el (el.id)}<option value={el.id}>{el.nome}</option>{/each}
          </select>
        </label>
      {/if}
      {#if def.cor}
        <label class="caixa"><input type="checkbox" checked={!!aj.cor} onchange={(e) => ctrl.ajustar({ cor: e.currentTarget.checked ? CORES_FX[1].cor : undefined })} /> Cor própria</label>
        {#if aj.cor}
          <div class="cores" role="group" aria-label="Cor própria">
            {#each CORES_FX as c (c.cor)}
              <button type="button" class="amostra" class:ativo={aj.cor === c.cor} style="background:{c.cor}" title={c.nome} aria-label={c.nome} aria-pressed={aj.cor === c.cor} data-cor={c.cor} onclick={() => ctrl.ajustar({ cor: c.cor })}></button>
            {/each}
            <input type="color" aria-label="Escolher outra cor" value={aj.cor} onchange={(e) => ctrl.ajustar({ cor: e.currentTarget.value })} />
          </div>
        {/if}
      {/if}
      {#if def.projetil}
        <label class="linha">Projétil
          <select aria-label="Projétil" value={aj.projetil} onchange={(e) => ctrl.ajustar({ projetil: e.currentTarget.value as AjustesGuardados['projetil'] })}>
            <option value="flecha">Flecha</option><option value="virote">Virote</option><option value="arremesso">Arremesso</option>
          </select>
        </label>
      {/if}
      {#each campos as c (c)}
        {@const f = faixaFx(c, def)}
        {#if c === 'comprimento'}
          <label class="caixa"><input type="checkbox" checked={valor(c) !== undefined} onchange={(e) => ctrl.ajustar({ comprimento: e.currentTarget.checked ? 8 : undefined })} /> Comprimento fixo (o arrasto só dá a direção)</label>
        {/if}
        {#if c === 'angulo' && def.id === 'slash'}
          <label class="caixa"><input type="checkbox" checked={varia} onchange={(e) => ctrl.ajustar({ angulo: e.currentTarget.checked ? undefined : def.num.angulo })} /> Ângulo variado (cada corte sai num ângulo)</label>
        {/if}
        {#if (c !== 'comprimento' || valor(c) !== undefined) && !(c === 'angulo' && varia)}
          <label class="desliza">{f.rotulo}: {comPadrao(c)}{f.unidade}
            <input type="range" min={f.min} max={f.max} step={f.passo} value={comPadrao(c)} aria-label={f.rotulo} oninput={(e) => ctrl.ajustar({ [c]: Number(e.currentTarget.value) })} />
          </label>
        {/if}
      {/each}
      {#if def.persistente}
        <label class="caixa"><input type="checkbox" checked={!!aj.persistente} onchange={(e) => ctrl.ajustar({ persistente: e.currentTarget.checked })} /> Aura persistente</label>
      {/if}
      <label class="caixa" class:apagado={aj.persistente}><input type="checkbox" checked={!!aj.repetir} disabled={!!aj.persistente} onchange={(e) => ctrl.ajustar({ repetir: e.currentTarget.checked })} /> Repetir (até parar)</label>
      <button type="button" class="padrao" onclick={() => ctrl.restaurar()}>Voltar ao padrão</button>
    </div>

    {#if parados.length}
      <ul class="ativos" aria-label="Efeitos contínuos ligados">
        {#each parados as f (f.id)}
          <li><span>{nomeFx(f.efeito)}</span><button type="button" aria-label="Parar {nomeFx(f.efeito)}" onclick={() => ctrl.parar(f)}>Parar</button></li>
        {/each}
      </ul>
    {/if}
    {#if ehMestre}
      <label class="caixa"><input type="checkbox" checked={$configMesa.fxJogadores} onchange={(e) => mudarConfig({ fxJogadores: e.currentTarget.checked })} /> Jogadores podem usar FX</label>
      <button type="button" class="padrao" onclick={() => ctrl.pararTodos()}>Parar todos os FX</button>
    {/if}
  </div>
</PainelFlutuante>

<style>
  .rolo { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; min-height: 80px; margin: -4px -6px; padding: 4px 6px; font-size: 12.5px; }
  .rolo > * { flex: none; }
  p { margin: 0; }
  .alerta { padding: 6px 8px; border: 1px solid var(--aviso); border-radius: var(--raio-p); color: var(--aviso); }
  .grade { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; }
  .grade.larga { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ef { min-height: 26px; padding: 3px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 11.5px; line-height: 1.15; cursor: pointer; }
  .ef:hover { background: var(--hover); }
  .ef.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .mais { display: flex; align-items: center; gap: 4px; align-self: flex-start; padding: 2px 0; border: 0; background: none; color: var(--muted); font-size: 11.5px; cursor: pointer; }
  .mais:hover { color: var(--texto-forte); text-decoration: underline; }
  .escondidas { display: flex; flex-direction: column; gap: 5px; max-height: 150px; overflow-y: auto; padding-right: 4px; }
  .escondidas > * { flex: none; }
  .legenda, .dica { color: var(--muted); font-size: 11.5px; }
  .ajustes { display: flex; flex-direction: column; gap: 7px; padding-top: 8px; border-top: 1px solid var(--borda); }
  .titulo { font-weight: 600; }
  .linha { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  select { flex: 1; min-width: 0; max-width: 180px; padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; }
  .caixa { display: flex; align-items: center; gap: 6px; color: var(--texto-2); }
  .apagado { opacity: 0.55; }
  .desliza { display: flex; flex-direction: column; gap: 2px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  .desliza input { width: 100%; }
  .cores { display: flex; align-items: center; gap: 6px; }
  .amostra { width: 22px; height: 22px; padding: 0; border: 2px solid var(--borda-forte); border-radius: 50%; cursor: pointer; }
  .amostra.ativo { border-color: var(--texto-forte); box-shadow: 0 0 0 2px var(--sage); }
  input[type='color'] { width: 34px; height: 26px; padding: 0; border: 1px solid var(--borda); background: none; cursor: pointer; }
  .padrao { padding: 5px 9px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .padrao:hover { background: var(--hover); }
  .ativos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; border-top: 1px solid var(--borda); padding-top: 8px; }
  .ativos li { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .ativos button { padding: 2px 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 11.5px; cursor: pointer; }
  .ativos button:hover { background: var(--hover); }
</style>
