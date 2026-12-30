<script lang="ts" module>
  export interface VistaTempo {
    qual: 'linha' | 'calendario';
    linha: { centro: number; pxDia: number } | null;
    mes: { ano: number; mes: number } | null;
  }
</script>

<script lang="ts">
  // Linha do tempo e Calendário: os mesmos eventos (entradas do tipo Evento com data) em duas vistas, o painel do que
  // está escolhido e a lista dos que ainda não têm data, que se arrastam para a linha ou para um dia.
  import { tick, untrack } from 'svelte';
  import { CalendarCog, ChevronLeft, ChevronRight, Lock, Maximize, Minus, Plus, X } from 'lucide-svelte';
  import { agoraIso, novaEntrada, type Entrada } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import { dataEm, deAbsoluto, diaDaSemana, diasNoMes, escreverAno, escreverData, escreverQuando, faseDaLua, inicioDoMes, intervaloDoQuando, problemaDoQuando, type Calendario, type Quando } from '../tempo';
  import CampoData from './CampoData.svelte';
  import EditarCalendario from './EditarCalendario.svelte';
  import GradeDoMes, { temDia } from './GradeDoMes.svelte';
  import LinhaDoTempo, { type Evento } from './LinhaDoTempo.svelte';

  let { oficina, onabrirentrada, onaviso, onvista }: {
    oficina: Oficina;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string) => void;
    onvista: (v: 'linha' | 'calendario') => void;
  } = $props();

  const guardada = untrack(() => (oficina.vistaTempo as VistaTempo | null) ?? { qual: 'linha' as const, linha: null, mes: null });
  let qual = $state(guardada.qual);
  let olhando = $state(guardada.mes);
  let linhaGuardada = $state.raw(guardada.linha);
  const guardar = () => (oficina.vistaTempo = { qual, linha: linhaGuardada, mes: olhando } satisfies VistaTempo);
  export function ver(v: 'linha' | 'calendario') {
    qual = v;
    guardar();
    onvista(v);
  }

  const cal = $derived(oficina.calendario);
  const todos = $derived(oficina.vivas.filter((e) => e.tipo === 'evento'));
  const eventos = $derived<Evento[]>(todos.flatMap((e) => (e.quando ? [{ id: e.id, nome: e.nome, quando: e.quando, secreto: !!e.soMestre }] : [])));
  const semData = $derived(todos.filter((e) => !e.quando));
  const faixas = $derived([...new Set(eventos.flatMap((e) => (e.quando.faixa ? [e.quando.faixa] : [])))].sort((a, b) => a.localeCompare(b, 'pt')));

  let escolhido = $state<string | null>(null);
  const sel = $derived(escolhido ? todos.find((e) => e.id === escolhido) : undefined);
  /** o evento que está sendo criado */
  let novo = $state<{ nome: string; quando: Quando | undefined; soMestre: boolean } | null>(null);
  let diaSel = $state<number | null>(null);
  let editando = $state(false);
  let linha = $state<ReturnType<typeof LinhaDoTempo>>();

  // ---------- calendário: o mês à vista ----------
  const anoDoMeio = () => (linhaGuardada ? deAbsoluto(cal, linhaGuardada.centro).ano : eventos.length ? deAbsoluto(cal, intervaloDoQuando(cal, eventos[0].quando)[0]).ano : 1);
  const mes = $derived.by(() => {
    if (olhando) return { ano: olhando.ano, mes: Math.min(olhando.mes, cal.meses.length - 1) };
    // começa no primeiro evento com dia, se houver
    const e = eventos.find((x) => temDia(x.quando));
    if (!e) return { ano: anoDoMeio(), mes: 0 };
    const d = deAbsoluto(cal, intervaloDoQuando(cal, e.quando)[0]);
    return { ano: d.ano, mes: d.mes };
  });
  function irMes(ano: number, m: number) {
    const n = cal.meses.length;
    olhando = { ano: ano + Math.floor(m / n), mes: ((m % n) + n) % n };
    diaSel = null;
    guardar();
  }
  const dia = $derived(diaSel === null ? null : deAbsoluto(cal, diaSel));
  const doDia = $derived(diaSel === null ? [] : eventos.filter((e) => temDia(e.quando) && dentro(e, diaSel!, diaSel! + 1)));
  const dentro = (e: Evento, a: number, b: number) => {
    const [x, y] = intervaloDoQuando(cal, e.quando);
    return x < b && y > a;
  };
  /** os que caem neste mês sem um dia certo */
  const doMes = $derived.by(() => {
    const a = inicioDoMes(cal, mes.ano, mes.mes);
    const b = a + diasNoMes(cal, mes.mes, mes.ano);
    return eventos.filter((e) => !temDia(e.quando) && dentro(e, a, b));
  });

  // ---------- eventos ----------
  function criar(quando: Quando) {
    escolhido = null;
    novo = { nome: '', quando, soMestre: false };
  }
  function criarSolto() {
    if (qual === 'calendario') {
      const d = dia ?? { ano: mes.ano, mes: mes.mes, dia: 0 };
      const m = cal.meses[d.mes];
      return criar({ ini: { ano: d.ano, mes: m.id, nome: m.nome, ...(d.dia ? { dia: d.dia } : {}) } });
    }
    criar({ ini: { ano: anoDoMeio() } });
  }
  function confirmar(ev: Event) {
    ev.preventDefault();
    if (!novo?.nome.trim()) return;
    const e: Entrada = { ...novaEntrada(novo.nome, 'evento'), ...(novo.quando ? { quando: novo.quando } : {}), ...(novo.soMestre ? { soMestre: true as const } : {}) };
    oficina.fazer({ entradas: [e] });
    novo = null;
    escolhido = e.id;
  }
  function datar(id: string, quando: Quando | undefined) {
    oficina.mudarEntrada(id, { quando }, 'quando');
    // se a data nova cai fora da tela, a linha vai até ela
    if (quando) void tick().then(() => linha?.mostrar(id));
  }
  const segredo = (id: string, liga: boolean) => oficina.mudarEntrada(id, { soMestre: liga ? true : undefined });
  function excluir(e: Entrada) {
    oficina.mudarEntrada(e.id, { apagadaEm: agoraIso() });
    escolhido = null;
    onaviso(`“${e.nome}” foi para a lixeira.`);
  }
  const ligados = (e: Entrada, tipo: string) => (oficina.relacoes.get(e.id) ?? []).filter((p) => p.rel.tipo === tipo).map((p) => p.outro);
  function escolher(id: string | null) {
    escolhido = id;
    novo = null;
  }

  // o canvas está com o foco quando o formulário nasce: o autofocus do navegador não valeria
  const focar = (el: HTMLInputElement) => el.focus();

  // ---------- arrastar um evento sem data ----------
  let arrasto = $state<{ id: string; nome: string; x: number; y: number; andou: boolean } | null>(null);
  let engolirClique = false;
  function pegar(ev: PointerEvent, e: Entrada) {
    if (ev.button !== 0) return;
    const botao = ev.currentTarget as HTMLElement;
    botao.setPointerCapture(ev.pointerId);
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    arrasto = { id: e.id, nome: e.nome, x: x0, y: y0, andou: false };
    const mover = (m: PointerEvent) => {
      if (!arrasto) return;
      const andou = arrasto.andou || Math.hypot(m.clientX - x0, m.clientY - y0) > 5;
      arrasto = { ...arrasto, x: m.clientX, y: m.clientY, andou };
      if (andou) linha?.apontar(m.clientX, m.clientY);
    };
    const fim = (m: PointerEvent) => {
      botao.removeEventListener('pointermove', mover);
      botao.removeEventListener('pointerup', fim);
      botao.removeEventListener('pointercancel', fim);
      const a = arrasto;
      arrasto = null;
      if (!a?.andou) return void linha?.soltar(-1, -1);
      engolirClique = true;
      setTimeout(() => (engolirClique = false));
      let quando: Quando | null = linha?.soltar(m.clientX, m.clientY) ?? null;
      if (qual === 'calendario' && m.type === 'pointerup') {
        const alvo = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('[data-dia]');
        if (alvo) {
          diaSel = Number(alvo.dataset.dia);
          quando = { ini: dataEm(cal, diaSel, 'dia') };
        }
      }
      if (quando && m.type === 'pointerup') {
        datar(a.id, quando);
        escolhido = a.id;
        novo = null;
        onaviso(`“${a.nome}”: ${escreverData(cal, quando.ini)}.`);
      }
    };
    botao.addEventListener('pointermove', mover);
    botao.addEventListener('pointerup', fim);
    botao.addEventListener('pointercancel', fim);
  }

  /** tudo o que tem data e o calendário novo pode mudar de lugar: eventos, nascimentos e mortes */
  const datadas = $derived(oficina.vivas.flatMap((e) => [
    ...(e.quando ? [{ id: e.id, nome: e.nome, quando: e.quando }] : []),
    ...(e.vida?.nascimento ? [{ id: `${e.id}:n`, nome: `Nascimento de ${e.nome}`, quando: { ini: e.vida.nascimento } }] : []),
    ...(e.vida?.morte ? [{ id: `${e.id}:m`, nome: `Morte de ${e.nome}`, quando: { ini: e.vida.morte } }] : []),
  ]));

  function aplicarCalendario(c: Calendario) {
    editando = false;
    oficina.fazer({ calendario: c });
    onaviso('Calendário trocado.');
  }
  function luaCheia(id: string, abs: number) {
    oficina.fazer({ calendario: { ...cal, luas: cal.luas.map((l) => (l.id === id ? { ...l, cheia: abs } : l)) } });
  }
  const anoEscrito = (v: string) => {
    if (/^\s*-?\d{1,6}\s*$/.test(v)) irMes(Number(v), mes.mes);
  };
</script>

<div class="tempo">
  <div class="topo-tempo">
    <div class="vistas" role="group" aria-label="Vista">
      <button type="button" class="mu-b" aria-pressed={qual === 'linha'} onclick={() => ver('linha')}>Linha do tempo</button>
      <button type="button" class="mu-b" aria-pressed={qual === 'calendario'} onclick={() => ver('calendario')}>Calendário</button>
    </div>
    {#if qual === 'linha'}
      <button type="button" class="mu-b ico" aria-label="Afastar" title="Afastar (-)" onclick={() => linha?.aproximar(1 / 1.6)}><Minus size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Aproximar" title="Aproximar (+)" onclick={() => linha?.aproximar(1.6)}><Plus size={15} /></button>
      <button type="button" class="mu-b" title="Enquadrar tudo (Home)" onclick={() => linha?.enquadrar()}><Maximize size={14} /> Enquadrar tudo</button>
    {:else}
      <button type="button" class="mu-b ico" aria-label="Mês anterior" title="Mês anterior" onclick={() => irMes(mes.ano, mes.mes - 1)}><ChevronLeft size={15} /></button>
      <select aria-label="Mês" value={String(mes.mes)} onchange={(e) => irMes(mes.ano, Number(e.currentTarget.value))}>
        {#each cal.meses as m, i (m.id)}<option value={String(i)}>{m.nome}</option>{/each}
      </select>
      <input class="ano" type="text" inputmode="numeric" maxlength="7" aria-label="Ano" title={escreverAno(cal, mes.ano)} value={mes.ano} onchange={(e) => anoEscrito(e.currentTarget.value)} />
      <button type="button" class="mu-b ico" aria-label="Próximo mês" title="Próximo mês" onclick={() => irMes(mes.ano, mes.mes + 1)}><ChevronRight size={15} /></button>
    {/if}
    <span class="folga"></span>
    <button type="button" class="mu-b pri" onclick={criarSolto}><Plus size={14} /> Novo evento</button>
    <button type="button" class="mu-b" onclick={() => (editando = true)}><CalendarCog size={14} /> Editar o calendário</button>
  </div>

  <div class="meio">
    <div class="principal">
      {#if qual === 'linha'}
        <LinhaDoTempo bind:this={linha} {cal} {eventos} selecionado={escolhido} vista={linhaGuardada}
          onvista={(v) => { linhaGuardada = v; guardar(); }} onselecionar={escolher} onabrir={onabrirentrada} oncriar={criar} />
        {#if !eventos.length && !novo}
          <div class="vazio">
            <p>{semData.length ? 'Nenhum evento na linha ainda. Clique nela, ou arraste um da lista ao lado.' : 'Nenhum evento ainda. Clique na linha para criar o primeiro.'}</p>
            <button type="button" class="mu-b pri" onclick={criarSolto}>Criar evento</button>
          </div>
        {/if}
      {:else}
        <GradeDoMes {cal} {eventos} ano={mes.ano} mes={mes.mes} dia={diaSel} ondia={(d) => { diaSel = d; escolhido = null; novo = null; }} onevento={escolher} />
      {/if}
    </div>

    <aside aria-label="Evento e lista">
      {#if novo}
        <form class="bloco" aria-label="Novo evento" onsubmit={confirmar}>
          <h3>Novo evento</h3>
          <input type="text" maxlength="120" aria-label="Nome do evento" placeholder="O que aconteceu?" use:focar bind:value={novo.nome} onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); novo = null; } }} />
          <CampoData {cal} quando={novo.quando} {faixas} onmudar={(q) => (novo!.quando = q)} />
          <label class="marca"><input type="checkbox" bind:checked={novo.soMestre} /> Só do mestre</label>
          <div class="botoes">
            <button type="button" class="mu-b mini" onclick={() => (novo = null)}>Cancelar</button>
            <button type="submit" class="mu-b mini pri" disabled={!novo.nome.trim()}>Criar</button>
          </div>
        </form>
      {:else if sel}
        {@const falha = sel.quando ? problemaDoQuando(cal, sel.quando) : null}
        <div class="bloco" class:secreto={sel.soMestre} role="group" aria-label={`Evento ${sel.nome}`}>
          <div class="titulo">
            {#if sel.soMestre}<Lock size={14} aria-label="(só do mestre)" />{/if}
            <h3>{sel.nome}</h3>
            <button type="button" class="mu-b ico mini solto" aria-label="Fechar o evento" onclick={() => (escolhido = null)}><X size={13} /></button>
          </div>
          <p class="quando">{sel.quando ? escreverQuando(cal, sel.quando) : 'Sem data'}</p>
          {#if falha}<p class="falha" role="alert">No calendário de agora, {falha}. A data continua guardada.</p>{/if}
          {#if !sel.quando && sel.campos.quando}<p class="mu-rotulo">Em "Quando" estava escrito: {sel.campos.quando}</p>{/if}
          {#key sel.id}<CampoData {cal} quando={sel.quando} {faixas} onmudar={(q) => datar(sel.id, q)} />{/key}
          <label class="marca"><input type="checkbox" checked={!!sel.soMestre} onchange={(e) => segredo(sel.id, e.currentTarget.checked)} /> Só do mestre (não vai no mundo dado a um amigo)</label>
          {#if ligados(sel, 'aconteceu').length}<p class="mu-rotulo">Onde: {ligados(sel, 'aconteceu').map((x) => x.nome).join(', ')}</p>{/if}
          {#if ligados(sel, 'participou').length}<p class="mu-rotulo">Quem: {ligados(sel, 'participou').map((x) => x.nome).join(', ')}</p>{/if}
          <div class="botoes">
            <button type="button" class="mu-b mini pri" onclick={() => onabrirentrada(sel.id)}>Abrir a entrada</button>
            {#if sel.quando}
              {#if qual === 'linha'}<button type="button" class="mu-b mini" onclick={() => linha?.mostrar(sel.id)}>Mostrar na linha</button>{/if}
              <button type="button" class="mu-b mini" onclick={() => datar(sel.id, undefined)}>Tirar a data</button>
            {/if}
            <button type="button" class="mu-b mini perigo" onclick={() => excluir(sel)}>Lixeira</button>
          </div>
        </div>
      {:else if qual === 'calendario' && dia && diaSel !== null}
        <div class="bloco" role="group" aria-label="Dia escolhido">
          <h3>{escreverData(cal, { ano: dia.ano, mes: cal.meses[dia.mes].id, dia: dia.dia })}</h3>
          <p class="mu-rotulo">{cal.semana[diaDaSemana(cal, diaSel)]}</p>
          {#each doDia as e (e.id)}<button type="button" class="mu-b mini item" onclick={() => escolher(e.id)}>{#if e.secreto}<Lock size={11} aria-label="(só do mestre)" />{/if}{e.nome}</button>{/each}
          <button type="button" class="mu-b mini" onclick={criarSolto}><Plus size={12} /> Criar evento neste dia</button>
          {#each cal.luas as l (l.id)}
            <div class="lua"><span class="mu-rotulo">{l.nome}: {faseDaLua(l, diaSel)}</span><button type="button" class="mu-b mini" onclick={() => luaCheia(l.id, diaSel!)}>{cal.luas.length > 1 ? `${l.nome} cheia neste dia` : 'Lua cheia neste dia'}</button></div>
          {/each}
        </div>
      {/if}

      {#if qual === 'calendario' && doMes.length && !novo && !sel}
        <div class="bloco" role="group" aria-label="Neste mês, sem dia certo">
          <h3>Neste mês, sem dia certo</h3>
          {#each doMes.slice(0, 30) as e (e.id)}<button type="button" class="mu-b mini item" title={escreverQuando(cal, e.quando)} onclick={() => escolher(e.id)}>{#if e.secreto}<Lock size={11} aria-label="(só do mestre)" />{/if}{e.nome}</button>{/each}
        </div>
      {/if}

      <section class="sem-data" aria-label="Sem data">
        <h3>Sem data <small>{semData.length}</small></h3>
        {#if semData.length}
          <p class="mu-rotulo">Arraste para {qual === 'linha' ? 'a linha' : 'um dia'}, ou clique e escreva a data.</p>
          <ul>
            {#each semData as e (e.id)}
              <li><button type="button" class="mu-b mini item" class:sel={escolhido === e.id} onpointerdown={(ev) => pegar(ev, e)} onclick={() => { if (!engolirClique) escolher(e.id); }}>{#if e.soMestre}<Lock size={11} aria-label="(só do mestre)" />{/if}{e.nome}</button></li>
            {/each}
          </ul>
        {:else}
          <p class="mu-rotulo">Todos os eventos têm data.</p>
        {/if}
      </section>
      {#if qual === 'linha'}<p class="mu-rotulo dica">Clique para criar. Arraste na régua de cima (ou com Shift) para um período. A roda aproxima.</p>{/if}
    </aside>
  </div>
</div>

{#if arrasto?.andou}<div class="fantasma" style:left={`${arrasto.x + 12}px`} style:top={`${arrasto.y + 8}px`}>{arrasto.nome}</div>{/if}
{#if editando}<EditarCalendario {cal} eventos={datadas} onaplicar={aplicarCalendario} onfechar={() => (editando = false)} />{/if}

<style>
  .tempo { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .topo-tempo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 10px; border-bottom: 1px solid var(--borda); }
  .vistas { display: flex; margin-right: 8px; }
  .vistas .mu-b { border-radius: 0; }
  .vistas .mu-b:first-child { border-radius: var(--raio-p) 0 0 var(--raio-p); }
  .vistas .mu-b:last-child { border-radius: 0 var(--raio-p) var(--raio-p) 0; border-left: 0; }
  .vistas .mu-b[aria-pressed='true'] { background: var(--sel); color: var(--sage); }
  .ano { width: 74px; }
  .folga { flex: 1; }
  .meio { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 264px; }
  .principal { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .vazio { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 16px 20px; max-width: 90%; text-align: center; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); pointer-events: none; }
  .vazio button { pointer-events: auto; }
  .vazio p { margin: 0; }
  aside { display: flex; flex-direction: column; gap: 10px; min-height: 0; overflow-y: auto; padding: 10px; border-left: 1px solid var(--borda); background: var(--painel); }
  .bloco { display: flex; flex-direction: column; gap: 7px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); }
  .bloco.secreto { border: 1px dashed var(--aviso); background: color-mix(in srgb, var(--aviso) 9%, transparent); }
  h3 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; overflow-wrap: anywhere; }
  h3 small { color: var(--muted); font-family: var(--sans, sans-serif); font-size: 12px; }
  .titulo { display: flex; align-items: center; gap: 6px; }
  .titulo h3 { flex: 1; min-width: 0; }
  .titulo :global(svg) { flex: none; }
  p { margin: 0; }
  .quando { font-size: 13.5px; font-weight: 600; }
  .falha { font-size: 12.5px; color: var(--aviso); }
  .marca { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .item { justify-content: flex-start; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .item.sel { background: var(--sel); border-color: var(--sage); }
  .lua { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  .sem-data { display: flex; flex-direction: column; gap: 6px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li .item { width: 100%; cursor: grab; touch-action: none; }
  .dica { margin-top: auto; }
  .fantasma { position: fixed; z-index: 3000; pointer-events: none; padding: 4px 10px; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--menu); font-size: 12.5px; box-shadow: var(--elev-2); }
</style>
