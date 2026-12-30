<script lang="ts">
  // O alfabeto da língua: cada som, como se escreve e como se lê. Dá para pôr outro (até um segundo "a"), juntar dois num
  // só ("s" + "h") e tirar. As palavras novas usam só o que está aqui.
  import { Copy, Plus, RotateCcw, Trash2 } from 'lucide-svelte';
  import { alfabetoPronto, escritaDe, iguais, leituraDe, limparEscrita, nomeDaForma, tipoDe } from '../../lingua/alfabeto';
  import { LIMITES_LINGUA, alfabetoDe, escreverSomComo, lerSomComo, porSom, tirarSom, type Lingua } from '../../lingua/modelo';
  import { caminhoDoTraco } from './letras';

  let { l, mudar }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void } = $props();

  const alfabeto = $derived(alfabetoDe(l));
  const GRUPOS = [['letra', 'Letras'], ['numero', 'Números'], ['sinal', 'Pontuação']] as const;
  let forma = $state('');
  const som = $derived(alfabeto.find((s) => s.forma === forma));
  const irmaos = $derived(som ? iguais(alfabeto, som.forma) : []);
  const letras = $derived(alfabeto.filter((s) => tipoDe(s.forma) === 'letra'));
  const mexido = $derived(!!l.alfabeto && l.alfabeto.map((s) => s.forma + s.leitura).join() !== alfabetoPronto(l.inspiracoes).map((s) => s.forma + s.leitura).join());
  let nova = $state('');
  let comoLe = $state('');
  let aviso = $state('');

  function por(escrita: string, leitura: string) {
    const r = porSom(l, escrita, leitura);
    if (!r) return void (aviso = 'Não coube: escreva de uma a quatro letras.');
    mudar(r.l);
    forma = r.forma;
    aviso = iguais(alfabetoDe(r.l), r.forma).length > 1 ? `“${escritaDe(r.forma)}” já existia: este é o ${nomeDaForma(r.forma)}. Nas palavras você escolhe qual usar.` : '';
  }
  function acrescentar(ev: Event) {
    ev.preventDefault();
    if (!limparEscrita(nova)) return;
    por(nova, comoLe);
    nova = comoLe = '';
  }
  function reescrever(ev: Event & { currentTarget: HTMLInputElement }) {
    if (!som) return;
    const r = escreverSomComo(l, som.forma, ev.currentTarget.value);
    if (!r) return void (ev.currentTarget.value = escritaDe(som.forma));
    if (r.l !== l) mudar(r.l);
    forma = r.forma;
  }
</script>

<div class="alfabeto">
  {#each GRUPOS as [tipo, nome] (tipo)}
    {@const lista = alfabeto.filter((s) => tipoDe(s.forma) === tipo)}
    <div class="grupo" role="group" aria-label={nome}>
      {#each lista as s (s.forma)}
        <button type="button" class:sel={s.forma === forma} aria-pressed={s.forma === forma} aria-label={`Som ${nomeDaForma(s.forma)}`} title={s.leitura} onclick={() => { forma = forma === s.forma ? '' : s.forma; aviso = ''; }}>
          <b>{nomeDaForma(s.forma)}</b>{#if tipo === 'letra'}<small>{s.leitura}</small>{/if}
          {#if l.letras[s.forma]?.length}<svg viewBox="0 0 100 100" aria-hidden="true">{#each l.letras[s.forma] as x, i (i)}<path d={caminhoDoTraco(x)} />{/each}</svg>{/if}
        </button>
      {/each}
    </div>
  {/each}
</div>
{#if som}
  <div class="um" role="group" aria-label={`Mudar o som ${nomeDaForma(som.forma)}`}>
    {#key som.forma}
      {#if tipoDe(som.forma) === 'letra'}<label>Como se escreve<input class="curto" type="text" maxlength="4" aria-label="Como se escreve" value={escritaDe(som.forma)} onchange={reescrever} /></label>{/if}
      <label class="le">Como se lê<input type="text" maxlength={LIMITES_LINGUA.leitura} aria-label="Como se lê" value={som.leitura} onchange={(e) => mudar(lerSomComo(l, som.forma, e.currentTarget.value.trim()))} /></label>
    {/key}
    {#if tipoDe(som.forma) === 'letra'}
      <button type="button" class="mu-b mini" title={`Outro som também escrito “${escritaDe(som.forma)}”, com leitura e desenho próprios`} onclick={() => por(escritaDe(som.forma), '')}><Copy size={12} /> Outro “{escritaDe(som.forma)}”</button>
      <select class="mini" aria-label="Juntar com outra letra" value="" onchange={(e) => { const x = e.currentTarget.value; e.currentTarget.value = ''; if (x) por(escritaDe(som.forma) + x, leituraDe(escritaDe(som.forma) + x, l.inspiracoes)); }}>
        <option value="">Juntar com…</option>
        {#each letras.filter((s) => s.forma === escritaDe(s.forma) && s.forma.length === 1) as s (s.forma)}<option value={s.forma}>{escritaDe(som.forma)} + {s.forma}</option>{/each}
      </select>
    {/if}
    <button type="button" class="mu-b mini" disabled={letras.length < 3 && tipoDe(som.forma) === 'letra'} onclick={() => { mudar(tirarSom(l, som.forma)); forma = ''; }}><Trash2 size={12} /> Tirar</button>
    {#if irmaos.length > 1}<span class="mu-vazio">Há {irmaos.length} sons escritos “{escritaDe(som.forma)}”. Em cada palavra você escolhe qual.</span>{/if}
  </div>
{/if}
<form onsubmit={acrescentar}>
  <input class="curto" type="text" maxlength="4" aria-label="Som novo: como se escreve" placeholder="a, sh, ñ…" bind:value={nova} />
  <input type="text" maxlength={LIMITES_LINGUA.leitura} aria-label="Som novo: como se lê" placeholder="Como se lê (se quiser)" bind:value={comoLe} />
  <button type="submit" class="mu-b mini" disabled={!limparEscrita(nova)}><Plus size={12} /> Acrescentar som</button>
  {#if mexido}<button type="button" class="mu-b mini solto" title="Volta às letras que vêm com a inspiração; os desenhos ficam" onclick={() => { const { alfabeto: _, ...n } = l; mudar(l.etapa === undefined ? { ...n, alfabeto: [...alfabetoDe(n)] } : n); forma = ''; aviso = ''; }}><RotateCcw size={12} /> O da inspiração</button>{/if}
</form>
{#if aviso}<p class="mu-vazio" role="status">{aviso}</p>{/if}

<style>
  .alfabeto { display: flex; flex-direction: column; gap: 8px; }
  .grupo { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 4px; }
  .grupo:not(:first-child) { grid-template-columns: repeat(auto-fill, 48px); }
  .grupo:not(:first-child) svg { top: 9px; }
  .grupo:not(:first-child) button:has(svg) b { margin-right: 16px; }
  .grupo button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; min-width: 0; min-height: 34px; padding: 3px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; cursor: pointer; }
  .grupo button:hover { background: var(--hover); }
  .grupo button.sel { border-color: var(--sage); background: var(--sel); }
  .grupo b { font-family: var(--serif); font-weight: 500; font-size: 17px; line-height: 20px; }
  .grupo small { max-width: 100%; font-size: 10.5px; line-height: 13px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grupo svg { position: absolute; top: 3px; right: 3px; width: 15px; height: 15px; fill: none; stroke: var(--sage); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; }
  .um { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); }
  label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .le { flex: 1 1 160px; }
  .le input { width: 100%; }
  .curto { width: 86px; }
  select { height: 26px; font-size: 12px; }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  form input:not(.curto) { flex: 0 1 220px; }
  p { margin: 0; }
</style>
