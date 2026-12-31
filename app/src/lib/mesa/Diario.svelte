<script lang="ts">
  // Ficha resumida do jogador na mesa (aba "Ficha"): o que se usa jogando, sem abrir a ficha completa.
  // PV, PM e XP editáveis (o combate muda os mesmos campos, então aparece aqui na hora).
  import { ExternalLink, Link2, Dices, Minus, Plus, MessageSquare, ChevronRight, Wand2 } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { agruparProficiencias, inicialDe } from '../fichaUi';
  import { textoExtra } from '../dados';
  import { calcular } from '../regras/calculos';
  import { avisosDeLivros } from '../livros/origem';
  import { estadoPv, pisoPv } from '../regras/pontos';
  import { aplicarPontos } from '../rede/pontos';
  import { miniaturaDoRetrato } from '../rede/miniatura';
  import { textoMagia, textoPoder } from '../textoChat';
  import type { FichaSalva } from '../fichas';
  import { campoNumero } from './campoNumero';
  import EscolhaRolagem from '../ficha/blocos/EscolhaRolagem.svelte';
  import EmUso from '../ficha/blocos/EmUso.svelte';
  import Historia from '../ficha/paineis/Historia.svelte';
  import LigarEfeitos from '../ficha/blocos/LigarEfeitos.svelte';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtaqueCalculado, type AtributoId, type Ficha, type PericiaCalculada } from '../regras/tipos';

  let { fichas, vinculada, onvincular, onpericia, onataque, onatacar, onabrir, onatributo, onalterar, onmensagem, soResumo = false, onlancar, onusar, lancaveis, comVisibilidade = false }: {
    /** as rolagens vão para o chat de uma mesa: dá para escolher quem vê */
    comVisibilidade?: boolean;
    fichas: FichaSalva[];
    vinculada: FichaSalva | null;
    onvincular: (id: string | undefined) => void;
    onpericia: (p: PericiaCalculada) => void;
    onataque: (a: AtaqueCalculado) => void;
    /** em mesa conectada: clicar no ataque entra na mira (a rolagem sem alvo fica no dado ao lado) */
    onatacar?: (a: AtaqueCalculado) => void;
    onabrir?: (id: string) => void;
    /** magias com automação: o botão "Lançar" abre os aprimoramentos e a mira no mapa */
    onlancar?: (id: string) => void;
    /** "Usar" um item na mesa (jogador conectado) */
    onusar?: (item: string, magia: string) => void;
    lancaveis?: ReadonlySet<string>;
    onatributo: (nome: string, total: number, atributo: AtributoId) => void;
    onalterar: (f: Ficha) => void;
    onmensagem: (t: { titulo: string; texto: string }) => void;
    /** só a leitura da ficha resumida ("Ver como jogador" na ficha): sem trocar de ficha */
    soResumo?: boolean;
  } = $props();

  let trocando = $state(false);
  const d = $derived(vinculada ? calcular(vinculada.ficha, catalogo) : null);
  const f = $derived(vinculada?.ficha ?? null);
  const subtitulo = $derived(
    f && d
      ? [catalogo.racas[f.racaId]?.nome, catalogo.classes[f.classeId]?.nome, `nível ${d.nivel}`].filter(Boolean).join(' · ')
      : '',
  );
  const pvAtual = $derived(f && d ? (f.pvAtual ?? d.pvMax.total) : 0);
  const pmAtual = $derived(f && d ? (f.pmAtual ?? d.pmMax.total) : 0);
  const profs = $derived(d ? agruparProficiencias(d.proficiencias) : null);
  const nomeCondicao = (id: string) => catalogo.condicoes[id]?.nome ?? id;
  const dosPoderes = $derived(d?.interruptores.filter((b) => b.peca.startsWith('poder:')) ?? []);
  const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const nomeFicha = (s: FichaSalva) => s.ficha.nome.trim() || 'Sem nome';
  let escolha = $state('');

  let foto = $state<string | undefined>(undefined);
  const relRetrato = $derived(f?.retrato);
  $effect(() => {
    const rel = relRetrato;
    foto = undefined;
    if (rel) void miniaturaDoRetrato(rel, f?.tokenFoco).then((u) => rel === relRetrato && (foto = u)).catch(() => {});
  });

  type AbaResumo = 'ataques' | 'habilidades' | 'magias';
  let abaResumo = $state<AbaResumo>('ataques');
  const ABAS: { id: AbaResumo; rotulo: string }[] = [{ id: 'ataques', rotulo: 'Ataques' }, { id: 'habilidades', rotulo: 'Habilidades' }, { id: 'magias', rotulo: 'Magias' }];
  let aberto = $state<string | null>(null);
  const alternar = (k: string) => (aberto = aberto === k ? null : k);

  const caixa = (e: Event) => e.currentTarget as HTMLInputElement;
  /** grava e devolve o que ficou na ficha (o valor é limitado ao piso e ao máximo) */
  function pontos(alvo: 'pv' | 'pm', valor: number): number {
    if (!f || !d) return valor;
    const n = aplicarPontos(f, alvo === 'pv' ? { pv: valor } : { pm: valor }, d.pvMax.total, d.pmMax.total);
    onalterar(n);
    return alvo === 'pv' ? (n.pvAtual ?? d.pvMax.total) : (n.pmAtual ?? d.pmMax.total);
  }
  /** "Em uso" muda uma cópia da ficha e grava */
  function mudar<T>(fn: (x: Ficha) => T): T {
    const copia = structuredClone($state.snapshot(f!)) as Ficha;
    const r = fn(copia);
    onalterar(copia);
    return r;
  }
  function xp(valor: number): number {
    const novo = Math.max(0, Math.round(valor));
    if (f) onalterar({ ...f, xp: novo });
    return novo;
  }
</script>

{#snippet barraPontos(alvo: 'pv' | 'pm', rotulo: string, atual: number, max: number, temp: number, piso: number)}
  <div class="pt">
    <div class="pt-cab"><strong>{rotulo}</strong><span class="max">/ {max}</span>{#if temp}<span class="max">+{temp} temp.</span>{/if}{#if alvo === 'pv' && estadoPv(atual, max) !== 'normal'}<span class="est">{estadoPv(atual, max)}</span>{/if}</div>
    <div class="ctl">
      <button type="button" aria-label="Diminuir {rotulo}" title="Shift: 5" onclick={(e) => pontos(alvo, Math.max(piso, atual - (e.shiftKey ? 5 : 1)))}><Minus size={13} /></button>
      <input type="number" aria-label="{rotulo} atual" value={atual} onchange={(e) => campoNumero(caixa(e), atual, (v) => pontos(alvo, v))} onkeydown={(e) => e.stopPropagation()} />
      <button type="button" aria-label="Aumentar {rotulo}" title="Shift: 5" onclick={(e) => pontos(alvo, Math.min(max, atual + (e.shiftKey ? 5 : 1)))}><Plus size={13} /></button>
    </div>
  </div>
{/snippet}

<div class="diario">
  {#if !vinculada || trocando}
    <div class="vinc">
      {#if !vinculada}
        <p class="txt">O mestre ainda não liberou fichas para você. Por enquanto, vincule uma ficha sua a esta mesa.</p>
      {/if}
      {#if fichas.length === 0}
        <p class="txt">Você não tem fichas salvas. Crie uma no menu Fichas.</p>
      {:else}
        <label>Ficha
          <select bind:value={escolha}>
            <option value="">— escolha —</option>
            {#each fichas as s (s.id)}<option value={s.id}>{nomeFicha(s)}</option>{/each}
          </select>
        </label>
        <div class="acoes">
          <button class="pri" disabled={!escolha} onclick={() => { onvincular(escolha); trocando = false; escolha = ''; }}><Link2 size={13} /> Vincular ficha</button>
          {#if vinculada}
            <button class="sec" onclick={() => { trocando = false; escolha = ''; }}>Cancelar</button>
            <button class="sec" onclick={() => { onvincular(undefined); trocando = false; }}>Desvincular</button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if vinculada && d && f && !trocando}
    <header class="cab">
      <div class="foto">{#if foto}<img src={foto} alt="" />{:else}{inicialDe(nomeFicha(vinculada))}{/if}</div>
      <div class="id">
        <h2>{nomeFicha(vinculada)}</h2>
        <div class="sub">{subtitulo}</div>
        <label class="xp">XP <input type="number" min="0" aria-label="XP" value={f.xp} onchange={(e) => campoNumero(caixa(e), f.xp, xp)} onkeydown={(e) => e.stopPropagation()} /></label>
      </div>
      <div class="def" title={d.defesa.texto}><span>Defesa</span><strong>{d.defesa.total}</strong></div>
    </header>

    {#each avisosDeLivros(f, catalogo) as a (a)}<p class="faltando" role="status">{a}</p>{/each}

    <div class="pontos">
      {@render barraPontos('pv', 'PV', pvAtual, d.pvMax.total, f.pvTemp ?? 0, pisoPv(d.pvMax.total))}
      {@render barraPontos('pm', 'PM', pmAtual, d.pmMax.total, f.pmTemp ?? 0, 0)}
    </div>
    {#if f.condicoes.length}<p class="conds">{#each f.condicoes as c (c)}<span class="tag" title={catalogo.condicoes[c]?.descricao}>{nomeCondicao(c)}</span>{/each}</p>{/if}

    <EscolhaRolagem {comVisibilidade} />
    <div class="atrs" role="group" aria-label="Atributos (clique para rolar)">
      {#each ATRIBUTOS as a (a)}
        {@const teste = d.testesAtributo[a]}
        {@const comCondicao = teste.total !== d.atributos[a].total}
        <button type="button" class="atr" title={comCondicao ? `Rolar teste de ${NOME_ATRIBUTO[a as AtributoId]}: ${teste.texto}` : `Rolar teste de ${NOME_ATRIBUTO[a as AtributoId]}`} onclick={() => onatributo(NOME_ATRIBUTO[a], teste.total, a as AtributoId)}>
          <span>{a.toUpperCase()}</span><strong>{sinal(d.atributos[a].total)}</strong>{#if comCondicao}<small>teste {sinal(teste.total)}</small>{/if}
        </button>
      {/each}
    </div>

    <div class="abas-resumo" role="tablist" aria-label="Ataques, habilidades e magias">
      {#each ABAS as t (t.id)}
        <button type="button" role="tab" aria-selected={abaResumo === t.id} class:ativa={abaResumo === t.id} onclick={() => { abaResumo = t.id; aberto = null; }}>{t.rotulo}</button>
      {/each}
    </div>

    {#if abaResumo === 'ataques'}
      <ul class="lista">
        {#each d.ataques as a (a.armaId + a.nome)}
          <li class:dois={!!onatacar} class:fora={!!a.indisponivel}>
            <button disabled={!!a.indisponivel} onclick={() => (onatacar ?? onataque)(a)} title={a.indisponivel ?? `${onatacar ? 'Atacar: escolher o alvo no mapa' : 'Rolar ataque e dano'}. ${a.teste.texto}`}>
              <span class="n">{a.nome}</span>
              <span class="v">{sinal(a.teste.total)}</span>
              <span class="x">{a.dano}{a.extra ? ` · extra ${textoExtra(a.extra)}` : ''} · crít. {a.critico}</span>
            </button>
            {#if onatacar}<button class="sem-alvo" disabled={!!a.indisponivel} onclick={() => onataque(a)} title="Rolar sem alvo" aria-label="Rolar {a.nome} sem alvo"><Dices size={14} /></button>{/if}
          </li>
        {:else}
          <li class="txt">Nenhum ataque.</li>
        {/each}
      </ul>
    {:else if abaResumo === 'habilidades'}
      {#if !soResumo && dosPoderes.length}
        <!-- os poderes de ligar ficam à mão, sem abrir "Em uso" -->
        <fieldset class="liga-mesa" data-testid="interruptores-poderes">
          <legend>Ligar quando valer</legend>
          <LigarEfeitos lista={dosPoderes} pmMax={d.pmMax.total} {mudar} ficha={f ?? undefined} rolou={(titulo, texto) => onmensagem({ titulo, texto })} />
        </fieldset>
      {/if}
      <ul class="lista">
        {#each d.habilidades as h (h.id + h.origem)}
          <li class="item">
            <button type="button" class="abre" aria-expanded={aberto === 'h' + h.id} onclick={() => alternar('h' + h.id)}><ChevronRight size={12} /><span class="n">{h.nome}</span><span class="x">{h.origem}</span></button>
            <button type="button" class="chat" title="Mandar ao chat" aria-label="Mandar {h.nome} ao chat" onclick={() => onmensagem(textoPoder(h))}><MessageSquare size={14} /></button>
            {#if aberto === 'h' + h.id}<p class="desc">{h.descricao}</p>{/if}
          </li>
        {:else}
          <li class="txt">Nenhuma habilidade.</li>
        {/each}
      </ul>
    {:else}
      {#if d.cdMagia}<p class="txt">CD das magias: {d.cdMagia.total}</p>{/if}
      <ul class="lista">
        {#each d.magias as m (m.id)}
          <li class="item">
            <button type="button" class="abre" aria-expanded={aberto === 'm' + m.id} onclick={() => alternar('m' + m.id)}><ChevronRight size={12} /><span class="n">{m.nome}</span><span class="x">{m.circulo}º · {m.pm} PM</span></button>
            {#if onlancar && lancaveis?.has(m.id)}<button type="button" class="chat lancar" title="Lançar na mesa" aria-label="Lançar {m.nome}" onclick={() => onlancar(m.id)}><Wand2 size={14} /></button>{/if}
            <button type="button" class="chat" title="Mandar ao chat" aria-label="Mandar {m.nome} ao chat" onclick={() => onmensagem(textoMagia(m))}><MessageSquare size={14} /></button>
            {#if aberto === 'm' + m.id}<p class="desc">{textoMagia(m).texto}</p>{/if}
          </li>
        {:else}
          <li class="txt">Nenhuma magia conhecida.</li>
        {/each}
      </ul>
    {/if}

    {#if !soResumo}
      <details class="sec-d em-uso-mesa" data-testid="em-uso-mesa">
        <summary>Em uso</summary>
        <EmUso fonte={{ ficha: f, d, mudar }} compacto {onusar} rolou={(titulo, texto) => onmensagem({ titulo, texto })} />
      </details>
    {/if}

    <details class="sec-d">
      <summary>Perícias</summary>
      <ul class="lista">
        {#each d.pericias as p (p.id)}
          <li>
            <button disabled={!p.utilizavel} onclick={() => onpericia(p)} title={p.utilizavel ? p.calculo.texto : 'Somente treinada: a ficha não é treinada nesta perícia'}>
              <span class="n">{p.nome}{#if p.treinada}<span class="trein" title="Treinada"> •</span>{/if}</span>
              <span class="v">{sinal(p.calculo.total)}</span>
            </button>
          </li>
        {/each}
      </ul>
    </details>

    <details class="sec-d">
      <summary>Proficiências e deslocamento</summary>
      <p class="txt" title={d.deslocamento.texto}>Deslocamento {d.deslocamento.total} m</p>
      {#if profs}
        {#each [['Armas', profs.armas], ['Armaduras', profs.armaduras], ['Escudos', profs.escudos], ['Outras', profs.outras]] as [rotulo, lista] (rotulo)}
          {#if lista.length}<p class="txt"><b>{rotulo}:</b> {(lista as string[]).join(', ')}</p>{/if}
        {/each}
      {/if}
      {#if f.idiomas}<p class="txt"><b>Idiomas:</b> {f.idiomas}</p>{/if}
    </details>

    <details class="sec-d">
      <summary>Equipamento</summary>
      <p class="txt">T$ {f.dinheiro} · carga {d.carga.usados} / {d.carga.limite}</p>
      <ul class="lista">
        {#each d.inventario as i, k (k)}<li class="linha"><span>{i.nome}</span><span class="x">x{i.qtd}</span></li>{:else}<li class="txt">Vazio.</li>{/each}
      </ul>
    </details>

    {#if !soResumo}
      <details class="sec-d" data-testid="historia-mesa">
        <summary>Anotações e história</summary>
        <Historia ficha={f} retrato="" semQuem onmudar={(p) => onalterar({ ...f, ...p })} />
      </details>
    {:else if f.anotacoes.trim()}
      <details class="sec-d">
        <summary>Anotações</summary>
        <p class="desc">{f.anotacoes}</p>
      </details>
    {/if}

    <div class="acoes rodape">
      {#if onabrir}<button class="sec" onclick={() => onabrir(vinculada.id)}><ExternalLink size={13} /> Abrir ficha completa</button>{/if}
      {#if !soResumo}<button class="sec" onclick={() => (trocando = true)}>Trocar ficha</button>{/if}
    </div>
  {/if}
</div>

<style>
  .diario { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
  .vinc { display: flex; flex-direction: column; gap: 10px; }
  .txt { color: var(--muted); font-size: 12.5px; margin: 0; line-height: 1.5; }
  .txt b { font-weight: 600; color: var(--texto-2); }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }
  select, input { padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  select:focus, input:focus { outline: 1px solid var(--sage); }
  .cab { display: flex; gap: 10px; align-items: flex-start; }
  .foto { flex: none; width: 56px; height: 56px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); display: grid; place-items: center; font-family: var(--serif); font-size: 24px; overflow: hidden; }
  .foto img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .id { flex: 1; min-width: 0; }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 19px; margin: 0; overflow-wrap: anywhere; }
  .sub { color: var(--muted); font-size: 12px; }
  .xp { flex-direction: row; align-items: center; gap: 6px; margin-top: 3px; }
  .xp input { width: 82px; padding: 2px 6px; font-size: 12px; }
  .def { flex: none; display: flex; flex-direction: column; align-items: center; min-width: 50px; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); font-size: 10.5px; color: var(--muted); }
  .def strong { font-size: 20px; color: var(--texto); }
  .pontos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .pt { padding: 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .pt-cab { display: flex; align-items: baseline; gap: 4px; font-size: 13px; }
  .max { color: var(--muted); font-size: 12px; }
  .est { margin-left: auto; font-size: 10.5px; color: var(--erro); text-transform: uppercase; }
  .ctl { display: flex; align-items: center; gap: 4px; }
  .ctl button { flex: none; display: grid; place-items: center; width: 24px; height: 28px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; }
  .ctl button:hover { border-color: var(--sage); }
  .ctl input { width: 100%; min-width: 0; text-align: center; font-variant-numeric: tabular-nums; }
  .conds { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; }
  .tag { padding: 2px 8px; border: 1px solid var(--borda); border-radius: var(--raio-pilula); font-size: 11.5px; color: var(--texto-2); }
  .atrs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .atr { display: flex; flex-direction: column; align-items: center; padding: 4px 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); color: var(--muted); font: inherit; font-size: 10.5px; cursor: pointer; }
  .atr strong { font-size: 15px; color: var(--texto); }
  .atr small { font-size: 9.5px; color: var(--sage); white-space: nowrap; }
  .atr:hover { border-color: var(--sage); background: var(--sel); }
  .abas-resumo { display: flex; border-bottom: 1px solid var(--borda); }
  .abas-resumo button { flex: 1; padding: 6px 4px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 12.5px; cursor: pointer; }
  .abas-resumo button.ativa { color: var(--texto); border-bottom-color: var(--sage); font-weight: 600; }
  .acoes { display: flex; gap: 8px; flex-wrap: wrap; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: var(--raio); font-size: 12.5px; font-weight: 500; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .pri:disabled { opacity: 0.5; cursor: not-allowed; }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); }
  .sec:hover { background: var(--menu); }
  .lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .lista button { display: grid; grid-template-columns: 1fr auto; gap: 0 10px; width: 100%; padding: 6px 10px; border: 1px solid transparent; border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .lista button:hover:not(:disabled) { border-color: var(--sage); background: var(--sel); }
  .lista button:disabled { opacity: 0.4; cursor: not-allowed; }
  .lista li.dois { display: flex; gap: 2px; }
  .lista li.dois > button:first-child { flex: 1; min-width: 0; }
  .lista button.sem-alvo, .lista button.chat { display: grid; grid-template-columns: none; place-items: center; flex: none; width: 34px; padding: 0; }
  .lista li.item { display: flex; flex-wrap: wrap; gap: 2px; }
  .lista li.item > .abre { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0; width: auto; }
  .lista li.item > .abre .n { flex: 1; min-width: 0; }
  .abre :global(svg) { flex: none; transition: transform 0.12s ease; }
  .abre[aria-expanded='true'] :global(svg) { transform: rotate(90deg); }
  .desc { flex-basis: 100%; margin: 2px 0 4px; padding: 0 4px; font-size: 12px; line-height: 1.45; color: var(--texto-2); white-space: pre-wrap; overflow-wrap: anywhere; }
  .lista li.linha { display: flex; justify-content: space-between; gap: 8px; padding: 4px 8px; background: var(--painel); border-radius: var(--raio-p); font-size: 12.5px; }
  .v { font-variant-numeric: tabular-nums; color: var(--sage); font-weight: 600; }
  .x { font-size: 11px; color: var(--muted); }
  .lista li > button .x { grid-column: 1 / -1; }
  .trein { color: var(--sage); }
  .sec-d { border-top: 1px solid var(--borda); padding-top: 8px; }
  .sec-d summary { cursor: pointer; font-size: 13px; color: var(--texto-2); margin-bottom: 4px; }
  .rodape { border-top: 1px solid var(--borda); padding-top: 10px; }
  /* os nomes que o "Em uso" da ficha usa, com as cores do app */
  .em-uso-mesa { --f-texto: var(--texto); --f-muted: var(--muted); --f-linha: var(--borda); --f-linha-suave: var(--borda); --f-acento: var(--sage); --f-aviso: var(--aviso); --f-raio: var(--raio-p); }
  .liga-mesa { display: flex; flex-direction: column; gap: 1px; margin: 0 0 6px; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; }
  .liga-mesa legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  .liga-mesa :global(button.mini) { padding: 2px 8px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); background: none; color: var(--f-texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .liga-mesa :global(button.mini:hover:not(:disabled)) { border-color: var(--f-acento); }
  .faltando { margin: 0; font-size: 12px; color: var(--aviso); line-height: 1.5; overflow-wrap: anywhere; }
</style>
