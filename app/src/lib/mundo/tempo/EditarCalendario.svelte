<script lang="ts">
  // O calendário do mundo: meses, semana, ano bissexto, luas, estações e feriados. Antes de aplicar, diz que datas
  // passam a ser lidas de outro jeito. Nenhuma data é apagada nem reescrita.
  import { untrack } from 'svelte';
  import { X } from 'lucide-svelte';
  import { novoId } from '../modelo';
  import { calendarioPadrao, mudancasDeCalendario, LIMITES_TEMPO, type Calendario, type Marco, type MudancaDeData, type Quando } from '../tempo';

  let { cal, eventos, onaplicar, onfechar }: {
    cal: Calendario;
    eventos: { id: string; nome: string; quando: Quando }[];
    onaplicar: (c: Calendario) => void;
    onfechar: () => void;
  } = $props();

  let r = $state(untrack(() => structuredClone($state.snapshot(cal)) as Calendario));
  let aviso = $state<{ novo: Calendario; datas: MudancaDeData[]; marcos: string[] } | null>(null);
  let erro = $state('');

  const numero = (v: string, min: number, max: number, padrao: number) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) && n >= min && n <= max ? n : padrao;
  };

  function pronto(): { c: Calendario; marcos: string[] } | null {
    const c = $state.snapshot(r) as Calendario;
    const nomes = [...c.meses, ...c.luas, ...c.estacoes, ...c.feriados].map((x) => x.nome);
    if ([...nomes, ...c.semana].some((n) => !n.trim())) {
      erro = 'Falta um nome.';
      return null;
    }
    c.nome = c.nome.trim() || 'Calendário do mundo';
    c.antes = c.antes.trim() || 'antes do marco';
    const existe = new Set(c.meses.map((m) => m.id));
    // feriado ou estação num mês tirado vai junto (e o aviso diz)
    const marcos = [...c.estacoes, ...c.feriados].filter((m) => !existe.has(m.mes)).map((m) => m.nome);
    c.estacoes = c.estacoes.filter((m) => existe.has(m.mes));
    c.feriados = c.feriados.filter((m) => existe.has(m.mes));
    if (c.bissexto && !existe.has(c.bissexto.mes)) delete c.bissexto;
    return { c, marcos };
  }
  function usar(ev: Event) {
    ev.preventDefault();
    erro = '';
    const p = pronto();
    if (!p) return;
    const datas = mudancasDeCalendario(cal, p.c, eventos);
    if (datas.length || p.marcos.length) aviso = { novo: p.c, datas, marcos: p.marcos };
    else onaplicar(p.c);
  }
</script>

{#snippet marcos(titulo: string, um: string, lista: Marco[])}
  <fieldset>
    <legend>{titulo}</legend>
    {#each lista as m, i (m.id)}
      <div class="linha">
        <input type="text" maxlength="60" aria-label={`Nome: ${um} ${i + 1}`} bind:value={m.nome} />
        <select aria-label={`Mês: ${um} ${i + 1}`} bind:value={m.mes}>
          {#each r.meses as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}
          {#if !r.meses.some((x) => x.id === m.mes)}<option value={m.mes}>(mês tirado)</option>{/if}
        </select>
        <input class="num" type="text" inputmode="numeric" maxlength="3" aria-label={`Dia: ${um} ${i + 1}`} value={m.dia} onchange={(e) => (m.dia = Math.round(numero(e.currentTarget.value, 1, LIMITES_TEMPO.dias, m.dia)))} />
        <button type="button" class="mu-b ico mini solto" aria-label={`Tirar ${m.nome}`} onclick={() => lista.splice(i, 1)}><X size={13} /></button>
      </div>
    {/each}
    <button type="button" class="mu-b mini" disabled={lista.length >= LIMITES_TEMPO.marcos} onclick={() => lista.push({ id: novoId(), nome: '', mes: r.meses[0].id, dia: 1 })}>+ {um}</button>
  </fieldset>
{/snippet}

<!-- na janela: o foco pode estar fora (no botão que abriu, ou em nada depois de trocar de passo) -->
<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); if (aviso) aviso = null; else onfechar(); } }} />

<div class="mu-fundo" role="presentation">
  <div class="mu-modal cal" role="dialog" aria-modal="true" aria-label="Calendário do mundo">
    {#if aviso}
      <h2>O que muda</h2>
      <p>Nenhuma data é apagada: cada evento continua guardado como você escreveu, e voltando o calendário volta a aparecer como era.</p>
      {#if aviso.datas.length}
        <p><strong>{aviso.datas.length === 1 ? '1 data passa a ser lida de outro jeito' : `${aviso.datas.length} datas passam a ser lidas de outro jeito`}</strong></p>
        <ul class="muda">
          {#each aviso.datas.slice(0, 40) as d (d.id)}
            <li><strong>{d.nome}</strong>: {d.antes === d.depois ? d.antes : `${d.antes} → ${d.depois}`}{#if d.problema}<em>{` (${d.problema})`}</em>{/if}</li>
          {/each}
          {#if aviso.datas.length > 40}<li>e mais {aviso.datas.length - 40}.</li>{/if}
        </ul>
      {/if}
      {#if aviso.marcos.length}<p>Saem junto com o mês tirado: {aviso.marcos.join(', ')}.</p>{/if}
      <div class="mu-botoes"><button type="button" class="mu-b" onclick={() => (aviso = null)}>Voltar</button><button type="button" class="mu-b pri" onclick={() => onaplicar(aviso!.novo)}>Aplicar</button></div>
    {:else}
      <form onsubmit={usar}>
        <h2>Calendário do mundo</h2>
        <label class="campo"><span class="mu-rotulo">Nome</span><input type="text" maxlength="60" aria-label="Nome do calendário" bind:value={r.nome} /></label>
        <fieldset>
          <legend>Meses</legend>
          <div class="meses">
            {#each r.meses as m, i (m.id)}
              <div class="linha">
                <input type="text" maxlength="60" aria-label={`Nome do mês ${i + 1}`} bind:value={m.nome} />
                <input class="num" type="text" inputmode="numeric" maxlength="3" aria-label={`Dias do mês ${i + 1}`} value={m.dias} onchange={(e) => { m.dias = Math.round(numero(e.currentTarget.value, 1, LIMITES_TEMPO.dias, m.dias)); e.currentTarget.value = String(m.dias); }} />
                <button type="button" class="mu-b ico mini solto" aria-label={`Tirar o mês ${m.nome}`} disabled={r.meses.length <= 1} onclick={() => r.meses.splice(i, 1)}><X size={13} /></button>
              </div>
            {/each}
          </div>
          <button type="button" class="mu-b mini" disabled={r.meses.length >= LIMITES_TEMPO.meses} onclick={() => r.meses.push({ id: novoId(), nome: '', dias: 30 })}>+ Mês</button>
        </fieldset>
        <fieldset>
          <legend>Dias da semana</legend>
          <div class="meses">
            {#each r.semana as _, i (i)}
              <div class="linha">
                <input type="text" maxlength="60" aria-label={`Dia da semana ${i + 1}`} bind:value={r.semana[i]} />
                <button type="button" class="mu-b ico mini solto" aria-label={`Tirar o dia da semana ${i + 1}`} disabled={r.semana.length <= 1} onclick={() => r.semana.splice(i, 1)}><X size={13} /></button>
              </div>
            {/each}
          </div>
          <button type="button" class="mu-b mini" disabled={r.semana.length >= LIMITES_TEMPO.semana} onclick={() => r.semana.push('')}>+ Dia</button>
        </fieldset>
        <fieldset>
          <legend>Ano bissexto</legend>
          <label class="marca"><input type="checkbox" checked={!!r.bissexto} onchange={(e) => { if (e.currentTarget.checked) r.bissexto = { cada: 4, mes: r.meses.at(-1)!.id }; else delete r.bissexto; }} /> Alguns anos têm um dia a mais</label>
          {#if r.bissexto}
            <div class="linha">
              <span>A cada</span>
              <input class="num" type="text" inputmode="numeric" maxlength="4" aria-label="De quantos em quantos anos" value={r.bissexto.cada} onchange={(e) => (r.bissexto!.cada = Math.round(numero(e.currentTarget.value, 2, 1000, r.bissexto!.cada)))} />
              <span>anos, em</span>
              <select aria-label="Mês do dia a mais" bind:value={r.bissexto.mes}>{#each r.meses as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select>
            </div>
          {/if}
        </fieldset>
        <fieldset>
          <legend>Luas</legend>
          {#each r.luas as l, i (l.id)}
            <div class="linha">
              <input type="text" maxlength="60" aria-label={`Nome da lua ${i + 1}`} bind:value={l.nome} />
              <input class="num" type="text" inputmode="decimal" maxlength="6" aria-label={`Dias de uma cheia à outra, lua ${i + 1}`} value={l.ciclo} onchange={(e) => (l.ciclo = numero(e.currentTarget.value, 2, 1000, l.ciclo))} />
              <span class="mu-rotulo">dias de uma cheia à outra</span>
              <button type="button" class="mu-b ico mini solto" aria-label={`Tirar a lua ${l.nome}`} onclick={() => r.luas.splice(i, 1)}><X size={13} /></button>
            </div>
          {/each}
          <button type="button" class="mu-b mini" disabled={r.luas.length >= LIMITES_TEMPO.luas} onclick={() => r.luas.push({ id: novoId(), nome: '', ciclo: 30, cheia: 14 })}>+ Lua</button>
          <p class="mu-rotulo">Para acertar a lua: no calendário, clique no dia em que ela está cheia.</p>
        </fieldset>
        {@render marcos('Estações (quando começam)', 'Estação', r.estacoes)}
        {@render marcos('Feriados', 'Feriado', r.feriados)}
        <label class="campo"><span class="mu-rotulo">Anos antes do marco zero são escritos como "200 …"</span><input type="text" maxlength="60" aria-label="Como escrever anos antes do marco zero" bind:value={r.antes} /></label>
        {#if erro}<p class="mu-erro" role="alert">{erro}</p>{/if}
        <div class="mu-botoes">
          <button type="button" class="mu-b solto" onclick={() => (r = calendarioPadrao())}>Usar o calendário pronto</button>
          <button type="button" class="mu-b" onclick={onfechar}>Cancelar</button>
          <button type="submit" class="mu-b pri">Usar este calendário</button>
        </div>
      </form>
    {/if}
  </div>
</div>

<style>
  .cal { width: min(620px, 100%); }
  form { display: flex; flex-direction: column; gap: 12px; }
  .campo { display: flex; flex-direction: column; gap: 3px; }
  fieldset { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin: 0; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); min-width: 0; }
  legend { font-weight: 600; font-size: 13px; padding: 0 4px; }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; width: 100%; font-size: 13px; }
  .linha input[type='text']:not(.num) { flex: 1 1 110px; }
  .linha .num { width: 62px; }
  .meses { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px 12px; width: 100%; }
  .meses .linha { flex-wrap: nowrap; }
  .marca { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .muda { margin: 0; padding-left: 18px; max-height: 40vh; overflow: auto; font-size: 13px; line-height: 1.6; }
  .muda em { color: var(--aviso); font-style: normal; }
</style>
