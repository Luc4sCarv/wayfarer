<script lang="ts">
  // Os campos de uma data: ano (obrigatório), mês ou estação e dia (se quiser), o fim de um período e a faixa.
  import { diasNoMes, indiceDoMes, type Calendario, type DataMundo, type Quando } from '../tempo';

  let { cal, quando, faixas = [], onmudar, simples, onlimpar }: {
    cal: Calendario;
    quando: Quando | undefined;
    /** as faixas que já existem, para sugerir */
    faixas?: string[];
    onmudar: (q: Quando) => void;
    /** uma data só (nascimento, morte), sem período nem faixa: o rótulo dela */
    simples?: string;
    /** o ano foi apagado (só na data simples) */
    onlimpar?: () => void;
  } = $props();

  const lista = $props.id();
  /** período ligado antes de o fim ser escrito */
  let querFim = $state(false);
  const periodo = $derived(!!quando?.fim || querFim);

  const escolha = (d?: DataMundo) => (d?.mes ? `m:${d.mes}` : d?.estacao ? `e:${d.estacao}` : '');
  const some = (d?: DataMundo) =>
    d?.mes && indiceDoMes(cal, d.mes) < 0 ? { valor: `m:${d.mes}`, nome: `${d.nome ?? '?'} (não existe mais)` }
    : d?.estacao && !cal.estacoes.some((e) => e.id === d.estacao) ? { valor: `e:${d.estacao}`, nome: `${d.nome ?? '?'} (não existe mais)` }
    : null;

  /** lê os três campos de uma das pontas; `null` enquanto não há ano */
  function ler(caixa: Element, antes: DataMundo | undefined): DataMundo | null {
    const [a, q, d] = ['ano', 'quando', 'dia'].map((c) => caixa.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-c="${c}"]`)!);
    const ano = /^\s*-?\d{1,7}\s*$/.test(a.value) ? Number(a.value) : null;
    if (ano === null || Math.abs(ano) > 1_000_000) {
      if (a.value.trim()) a.value = antes ? String(antes.ano) : '';
      return null;
    }
    const [tipo, id] = [q.value.slice(0, 1), q.value.slice(2)];
    if (tipo === 'e') return { ano, estacao: id, nome: cal.estacoes.find((e) => e.id === id)?.nome ?? antes?.nome };
    if (tipo !== 'm') return { ano };
    const i = indiceDoMes(cal, id);
    const nome = i >= 0 ? cal.meses[i].nome : antes?.nome;
    let dia = /^\d{1,3}$/.test(d.value.trim()) && Number(d.value) >= 1 ? Number(d.value) : undefined;
    // um dia digitado agora cabe no mês; um guardado que não cabe mais continua como está
    if (dia !== undefined && i >= 0 && dia !== antes?.dia) dia = Math.min(dia, diasNoMes(cal, i, ano));
    return { ano, mes: id, nome, ...(dia === undefined ? {} : { dia }) };
  }
  function mudou(ev: Event) {
    const raiz = (ev.currentTarget as HTMLElement).closest('.datas')!;
    const ini = ler(raiz.querySelector('[data-ponta="ini"]')!, quando?.ini);
    if (!ini) {
      if (simples && !raiz.querySelector<HTMLInputElement>('[data-c="ano"]')!.value.trim()) onlimpar?.();
      return;
    }
    if (simples) return onmudar({ ini });
    const caixaFim = raiz.querySelector('[data-ponta="fim"]');
    const fim = caixaFim ? ler(caixaFim, quando?.fim) : null;
    const faixa = raiz.querySelector<HTMLInputElement>('[data-c="faixa"]')!.value.trim().slice(0, 40);
    onmudar({ ini, ...(fim ? { fim } : {}), ...(faixa ? { faixa } : {}) });
  }
  function alternarPeriodo(liga: boolean) {
    querFim = liga;
    if (!liga && quando?.fim) {
      const { fim: _, ...resto } = quando;
      onmudar(resto);
    }
  }
</script>

{#snippet ponta(qual: 'ini' | 'fim', d: DataMundo | undefined, rotulo: string)}
  {@const extinto = some(d)}
  <div class="ponta" data-ponta={qual}>
    <label class="ano"><span class="mu-rotulo">{rotulo}</span>
      <input type="text" inputmode="numeric" maxlength="8" data-c="ano" aria-label={`${rotulo} (ano)`} placeholder="ano" value={d?.ano ?? ''} onchange={mudou} />
    </label>
    <label class="mes"><span class="mu-rotulo">Mês ou estação</span>
      <select data-c="quando" aria-label={`${rotulo}: mês ou estação`} value={escolha(d)} onchange={mudou}>
        <option value="">(qualquer)</option>
        {#if extinto}<option value={extinto.valor}>{extinto.nome}</option>{/if}
        <optgroup label="Meses">{#each cal.meses as m (m.id)}<option value={`m:${m.id}`}>{m.nome}</option>{/each}</optgroup>
        {#if cal.estacoes.length}<optgroup label="Estações">{#each cal.estacoes as e (e.id)}<option value={`e:${e.id}`}>{e.nome}</option>{/each}</optgroup>{/if}
      </select>
    </label>
    <label class="dia"><span class="mu-rotulo">Dia</span>
      <input type="text" inputmode="numeric" maxlength="3" data-c="dia" aria-label={`${rotulo}: dia`} disabled={!d?.mes} value={d?.dia ?? ''} onchange={mudou} />
    </label>
  </div>
{/snippet}

<div class="datas">
  {@render ponta('ini', quando?.ini, simples ?? (periodo ? 'Começo' : 'Data'))}
  {#if periodo}{@render ponta('fim', quando?.fim, 'Fim')}{/if}
  {#if !simples}
    <div class="resto">
      <label class="marca"><input type="checkbox" checked={periodo} disabled={!quando} onchange={(e) => alternarPeriodo(e.currentTarget.checked)} /> É um período</label>
      <label class="faixa"><span class="mu-rotulo">Faixa</span>
        <input type="text" maxlength="40" data-c="faixa" aria-label="Faixa da linha do tempo" placeholder="Geral" list={lista} disabled={!quando} value={quando?.faixa ?? ''} onchange={mudou} />
        <datalist id={lista}>{#each faixas as f (f)}<option value={f}></option>{/each}</datalist>
      </label>
    </div>
  {/if}
</div>

<style>
  .datas { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .ponta { display: grid; grid-template-columns: 76px minmax(0, 1fr) 46px; gap: 6px; }
  label { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .ponta input, .ponta select { width: 100%; }
  .resto { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 6px 12px; }
  .marca { flex-direction: row; align-items: center; gap: 6px; height: 34px; font-size: 12.5px; }
  .faixa { flex: 1 1 110px; }
  .faixa input { width: 100%; }
</style>
