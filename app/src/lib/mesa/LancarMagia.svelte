<script lang="ts">
  // Lançar magia: primeiro os aprimoramentos, com o texto de cada um e o PM total; depois a mira, com o mapa escurecido,
  // a área e quem vai ser atingido (aliados e você incluídos) antes de confirmar. A do jogador não gasta nada aqui: o PM
  // só sai quando o mestre aplica. A da ameaça (mestre) sai direto. Esc, botão direito sobre o mapa e o × cancelam.
  import { movel } from '../ui/mover';
  import { X, Minus, Plus, Wand2 } from 'lucide-svelte';
  import { NOME_TIPO_DANO } from '../regras/defesas';
  import { ehDirecional, escolheNaArea, maximoDeAlvos, modoDaMira, precisaDeToken, rotuloArea, rotuloResistencia } from '../regras/magias/lancamento';
  import { circuloExigido, podeRepetir } from '../regras/magias/preparar';
  import type { LancamentoDeItem } from '../regras/usoItem';
  import { ABERTURA_CONE } from '../regras/magias/area';
  import { cantoLivre } from './combateTela';
  import { paraPx, type Ponto } from './combateMagia';
  import type { ControleCombate } from './combateControle.svelte';
  import { todosTokens, tokenNoPonto, type Token } from './tokens';
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';

  let { ctrl, vista, pagina }: {
    ctrl: ControleCombate;
    vista: VistaMapa;
    /** a página como este jogador a vê */
    pagina: Pagina;
  } = $props();

  const l = $derived(ctrl.lancando);
  const lanc = $derived(ctrl.lancamento());
  const efeito = $derived(lanc?.preparo.efeito ?? null);
  const modo = $derived(efeito ? modoDaMira(efeito) : 'nenhum');
  const mirando = $derived(l?.etapa === 'mirar');
  const previa = $derived(l && (mirando || modo === 'voce' || modo === 'area') ? ctrl.previaDoLancamento() : null);
  const falta = $derived(ctrl.faltaParaLancar());
  const ameaca = $derived(l?.ameaca ?? null);
  const tokens = $derived(todosTokens(pagina).filter((x) => !!ameaca || x.camada !== 'mestre').map((x) => x.token));
  const manual = $derived(lanc?.preparo.automacao === 'manual');
  const lancadores = $derived(ameaca ? ctrl.tokensQueLancam() : []);
  const max = $derived(efeito ? maximoDeAlvos(efeito) : 0);
  /** há algo para apontar no mapa */
  const precisaMirar = $derived(modo === 'alvos' || modo === 'area');
  const escolhe = $derived(!!efeito && (modo === 'alvos' || (modo === 'area' && escolheNaArea(efeito))));
  const repete = $derived((efeito?.projeteis ?? 0) > 1);
  /** o que o lançamento de um item traz (teste do pergaminho, PM recuperados) */
  const doItem = $derived(l?.item ? (lanc as Partial<LancamentoDeItem> | null) : null);
  const titulo = $derived(doItem?.uso?.nome ?? lanc?.magia.nome ?? 'Carregando…');
  const verbo = $derived(l?.item ? 'Usar' : 'Lançar');

  const celula = $derived(pagina.celulaPx);
  const tela = (p: Ponto) => ({ x: vista.x + p.x * vista.zoom, y: vista.y + p.y * vista.zoom });
  const nomeDe = (t: Token) => ((ameaca || t.mostrarNome) && t.nome ? t.nome : t.meu ? 'Você' : `Alvo sem nome ${tokens.indexOf(t) + 1}`);
  const marca = (t: Token) => (ameaca ? (t.dono ? ' (jogador)' : '') : t.meu ? ' (você)' : t.aliado ? ' (aliado)' : '');

  const atingidos = $derived((previa?.atingidos ?? []).flatMap((x) => {
    const t = tokens.find((y) => y.id === x.token);
    return t ? [{ t, setas: x.setas, secundario: x.secundario, fora: !!x.fora }] : [];
  }));
  /** em quem dá para clicar */
  const candidatos = $derived(modo === 'alvos' ? tokens : modo === 'area' && escolhe ? tokens.filter((t) => previa?.naArea.includes(t.id)) : []);

  // ---------- a área na tela ----------
  const forma = $derived.by(() => {
    const m = previa?.molde;
    const g = previa?.cena;
    if (!m || !g) return null;
    const o = tela(paraPx(m.origem, g));
    const porCelula = g.celulaPx * vista.zoom;
    const r = (m.area.m / g.metrosPorCelula) * porCelula;
    const f = m.area.forma;
    if (f === 'cubo' || f === 'quadrado') return { d: `M ${o.x - r / 2} ${o.y - r / 2} h ${r} v ${r} h ${-r} Z`, o };
    if (f !== 'cone' && f !== 'linha') return { d: `M ${o.x - r} ${o.y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`, o };
    if (!m.alvo) return null;
    const a = tela(paraPx(m.alvo, g));
    const ang = Math.atan2(a.y - o.y, a.x - o.x);
    if (Math.hypot(a.x - o.x, a.y - o.y) < 1) return null;
    // o alcance conta a partir da borda de quem lança
    const fim = r + ((m.conjurador?.lado ?? 1) / 2) * porCelula;
    const p = (dist: number, lado: number, giro = 0) => `${o.x + Math.cos(ang + giro) * dist - Math.sin(ang) * lado} ${o.y + Math.sin(ang + giro) * dist + Math.cos(ang) * lado}`;
    if (f === 'linha') {
      const meio = (0.5 * 1.5 * porCelula) / g.metrosPorCelula;
      return { d: `M ${p(0, meio)} L ${p(fim, meio)} L ${p(fim, -meio)} L ${p(0, -meio)} Z`, o };
    }
    const meia = (ABERTURA_CONE / 2) * (Math.PI / 180);
    return { d: `M ${o.x} ${o.y} L ${p(fim, 0, -meia)} A ${fim} ${fim} 0 0 1 ${p(fim, 0, meia)} Z`, o };
  });

  // ---------- resumo ----------
  const resumoEfeito = $derived.by(() => {
    if (!efeito) return '';
    const danos = (efeito.rajadas?.flatMap((x) => x.dano) ?? efeito.dano ?? []).map((d) => `${d.dados} ${NOME_TIPO_DANO[d.tipo].toLowerCase()}`);
    const p: string[] = [];
    if (danos.length) p.push(`Dano ${danos.join(' + ')}${efeito.projeteis ? ` × ${efeito.projeteis}` : ''}`);
    if (efeito.cura) p.push(`Cura ${efeito.cura.dados}`);
    if (efeito.pv_temp) p.push(`PV temporários ${efeito.pv_temp}`);
    if (efeito.area) p.push(rotuloArea(efeito.area));
    if (efeito.resistencia) p.push(`${rotuloResistencia(efeito)} (CD ${lanc?.conj.cd ?? 0})`);
    return p.join(' · ');
  });
  /** aprimoramento longo: duas linhas, abre ao clicar no texto */
  const LONGO = 80;
  let abertos = $state<Record<string, boolean>>({});
  const marcar = (i: number, vezes: number) => {
    if (!l || l.enviando) return;
    const escolhas = { ...l.escolhas };
    if (vezes > 0) escolhas[i] = Math.min(99, vezes);
    else delete escolhas[i];
    ctrl.mudarMagia({ escolhas });
  };
  // manual com alvos: lançar já vale; marcar é o botão ao lado
  const seguir = () => (precisaMirar && l?.etapa === 'aprimorar' && !(manual && modo === 'alvos') ? ctrl.mudarMagia({ etapa: 'mirar' }) : void ctrl.confirmarLancamento());

  // ---------- mouse no mapa ----------
  let camada: HTMLDivElement | undefined = $state();
  let desceu = { x: 0, y: 0 };
  function noMundo(e: MouseEvent): Ponto {
    const r = camada!.getBoundingClientRect();
    return { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom };
  }
  function clicar(e: MouseEvent) {
    // arrastar o mapa não posiciona nem marca
    if (Math.hypot(e.clientX - desceu.x, e.clientY - desceu.y) >= 6 || !efeito || l?.enviando) return;
    const p = noMundo(e);
    const t = tokenNoPonto(candidatos, p, celula);
    if (t && escolhe) return ctrl.marcarAlvo(t.id);
    // área da ameaça: clicar em quem está dentro tira (ou põe de volta)
    if (ameaca && modo === 'area' && l?.ponto) {
      const dentro = tokenNoPonto(atingidos.map((a) => a.t), p, celula);
      if (dentro) return ctrl.alternarAtingido(dentro.id);
    }
    // área pessoal sem direção: nada a apontar
    if (modo === 'area' && !(efeito.area && !ehDirecional(efeito.area) && precisaDeToken(efeito))) ctrl.mudarMagia({ ponto: p, alvos: [] });
  }
  function mover(e: MouseEvent) {
    const p = noMundo(e);
    ctrl.sobre = tokenNoPonto(candidatos, p, celula)?.id ?? null;
    if (modo === 'area' && !l?.ponto) ctrl.mudarMagia({ mouse: p });
  }

  // trocar de página ou perder a conexão solta a mira
  $effect(() => {
    if (l && (l.pagina !== pagina.id || !ctrl.podeSeguir())) ctrl.cancelarMagia();
  });

  $effect(() => {
    if (!l) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      ctrl.cancelarMagia();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  });

  // o painel vai para o canto que encobre menos tokens
  let largura = $state(0);
  let altura = $state(0);
  let alturaPainel = $state(0);
  const canto = $derived(mirando ? cantoLivre(tokens.map((t) => ({ ...tela(t), raio: (t.celulas * celula * vista.zoom) / 2 })), largura, altura, 290, alturaPainel) : '');
</script>

<div class="medida" bind:clientWidth={largura} bind:clientHeight={altura}></div>

{#if l && mirando}
  <!-- o teclado usa a lista do painel e o Esc; o mapa é só o caminho do mouse -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class="mira-camada magia-camada"
    bind:this={camada}
    onpointerdown={(e) => (desceu = { x: e.clientX, y: e.clientY })}
    onclick={clicar}
    onpointermove={mover}
    oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); ctrl.cancelarMagia(); }}
  >
    <svg width="100%" height="100%" aria-hidden="true">
      <mask id="mira-magia-luz">
        <rect width="100%" height="100%" fill="white" />
        {#if forma}<path d={forma.d} fill="black" />{/if}
        {#each candidatos as t (t.id)}
          {@const c = tela(t)}
          <circle cx={c.x} cy={c.y} r={(t.celulas * celula * vista.zoom) / 2 + 4} fill="black" />
        {/each}
        {#each atingidos as a (a.t.id)}
          {@const c = tela(a.t)}
          <circle cx={c.x} cy={c.y} r={(a.t.celulas * celula * vista.zoom) / 2 + 4} fill="black" />
        {/each}
      </mask>
      <rect class="escuro" width="100%" height="100%" mask="url(#mira-magia-luz)" />
      {#if forma}<path class="area" d={forma.d} />{/if}
    </svg>
    {#each candidatos as t (t.id)}
      {#if !atingidos.some((a) => a.t.id === t.id)}
        {@const lado = t.celulas * celula * vista.zoom}
        {@const c = tela(t)}
        <div class="anel candidato" class:sobre={ctrl.sobre === t.id} data-alvo={t.id} style="left:{c.x}px; top:{c.y}px; width:{lado + 8}px; height:{lado + 8}px"></div>
      {/if}
    {/each}
    {#each atingidos as a (a.t.id)}
      {@const lado = a.t.celulas * celula * vista.zoom}
      {@const c = tela(a.t)}
      <div class="anel atingido" class:sobre={ctrl.sobre === a.t.id} class:fora={a.fora} data-atingido={a.t.id} style="left:{c.x}px; top:{c.y}px; width:{lado + 8}px; height:{lado + 8}px">
        {#if a.setas > 1}<span class="setas">{a.setas}</span>{/if}
      </div>
    {/each}
  </div>
{/if}

{#if l}
  <div class="painel-magia flutua {canto}" bind:offsetHeight={alturaPainel} role="dialog" aria-label={l.item ? 'Usar item' : 'Lançar magia'} use:movel={{ id: 'magia', alca: 'header' }}>
    <header>
      <strong><Wand2 size={13} /> {ameaca ? `${ameaca.nome}: ` : ''}{titulo}</strong>
      <button type="button" class="fechar" aria-label="Cancelar a magia (Esc)" title="Cancelar (Esc)" onclick={() => ctrl.cancelarMagia()}><X size={13} /></button>
    </header>
    {#if lanc && efeito}
      {#if lanc.magia.id !== 'habilidade' && doItem?.uso?.tipo !== 'alquimico'}<div class="resumo">{lanc.magia.circulo}º círculo · {lanc.magia.alcance || 'sem alcance'}{resumoEfeito ? ` · ${resumoEfeito}` : ''}</div>{/if}
      {#if ameaca}
        <div class="da-ameaca">
          {#if lancadores.length > 1 || (lancadores.length && !ameaca.token)}
            <label>Quem lança
              <select aria-label="Token que lança" value={ameaca.token ?? ''} onchange={(e) => ctrl.mudarAmeaca({ token: e.currentTarget.value || null })}>
                {#if !ameaca.token}<option value="">escolha</option>{/if}
                {#each lancadores as t (t.id)}<option value={t.id}>{t.nome || 'sem nome'}</option>{/each}
              </select>
            </label>
          {/if}
          {#if efeito.resistencia || efeito.secundario?.resistencia}
            <label>CD <input type="number" class="cd" min="0" max="999" aria-label="CD da magia" value={lanc.conj.cd || ''} onchange={(e) => ctrl.mudarAmeaca({ cd: e.currentTarget.value.trim() === '' ? null : Math.max(0, Math.trunc(Number(e.currentTarget.value)) || 0) })} /></label>
          {/if}
          <label class="oculto-op"><input type="checkbox" checked={ameaca.oculto} onchange={(e) => ctrl.mudarAmeaca({ oculto: e.currentTarget.checked })} /> Oculto dos jogadores</label>
        </div>
        {#if lanc.dadosDoBloco}<div class="nota">Os dados são os do bloco da ameaça (já com os aprimoramentos dela).</div>{/if}
        {#if lanc.magia.descricao && manual}
          <details class="texto-magia" open={lanc.magia.id === 'habilidade'}><summary>Texto</summary>{lanc.magia.descricao}</details>
        {/if}
      {/if}
      {#if !ameaca && !l.item && (lanc.esotericos.length || lanc.catalisadores.length)}
        <div class="da-ameaca" data-testid="componentes">
          {#if lanc.esotericos.length}
            <label>Esotérico
              <select aria-label="Esotérico usado" value={lanc.esoterico} disabled={!!l.enviando} onchange={(e) => ctrl.mudarMagia({ esoterico: e.currentTarget.value })}>
                <option value="">nenhum</option>
                {#each lanc.esotericos as x (x.chave)}<option value={x.chave}>{x.nome}</option>{/each}
              </select>
            </label>
          {/if}
          {#if lanc.catalisadores.length}
            <label>Catalisador (gasta 1)
              <select aria-label="Catalisador gasto" value={l.catalisador ?? ''} disabled={!!l.enviando} onchange={(e) => ctrl.mudarMagia({ catalisador: e.currentTarget.value })}>
                <option value="">nenhum</option>
                {#each lanc.catalisadores as x (x.chave)}<option value={x.chave}>{x.nome} (x{x.quantidade})</option>{/each}
              </select>
            </label>
          {/if}
        </div>
      {/if}
      {#if doItem?.teste}<div class="nota">Magia que você não conhece: o mestre rola Misticismo ({doItem.teste.bonus >= 0 ? '+' : ''}{doItem.teste.bonus}) contra CD {doItem.teste.cd}; falhando, o pergaminho continua.</div>{/if}
      {#if doItem?.recuperaPm}<div class="nota">Recupera {doItem.recuperaPm} PM.</div>{/if}
      {#if l.etapa === 'aprimorar'}
        <ul class="aprimoramentos">
          {#each (doItem?.fixo ? [] : lanc.magia.aprimoramentos ?? []) as ap, i (i)}
            {@const vezes = l.escolhas[i] ?? 0}
            {@const exige = circuloExigido(lanc.magia, i)}
            {@const travado = exige > lanc.conj.circuloMax}
            {@const preco = ap.truque ? 'Truque' : `+${ap.custo_pm} PM`}
            {@const exigencia = travado ? ` (exige o ${exige}º círculo)` : ''}
            {@const chave = `${l.magia}:${i}`}
            {@const longo = ap.descricao.length + exigencia.length > LONGO}
            {#snippet texto()}
              {#if longo}
                <button type="button" class="texto" class:aberto={abertos[chave]} aria-expanded={!!abertos[chave]} title={abertos[chave] ? 'Recolher o texto' : 'Ver o texto todo'} onclick={() => (abertos[chave] = !abertos[chave])}><b>{preco}</b> {ap.descricao}{exigencia}</button>
              {:else}
                <span><b>{preco}</b> {ap.descricao}{exigencia}</span>
              {/if}
            {/snippet}
            <li class:marcado={vezes > 0} class:travado>
              {#if podeRepetir(lanc.magia, i) && !ap.truque}
                <span class="vezes">
                  <button type="button" aria-label={`Menos uma vez o aprimoramento ${i + 1}`} disabled={!vezes || !!l.enviando} onclick={() => marcar(i, vezes - 1)}><Minus size={11} /></button>
                  <output aria-label={`Vezes do aprimoramento ${i + 1}`}>{vezes}</output>
                  <button type="button" aria-label={`Mais uma vez o aprimoramento ${i + 1}`} disabled={travado || !!l.enviando} onclick={() => marcar(i, vezes + 1)}><Plus size={11} /></button>
                </span>
                {@render texto()}
              {:else if longo}
                <input type="checkbox" aria-label={`${preco}: ${ap.descricao}`} checked={vezes > 0} disabled={(travado && !vezes) || !!l.enviando} onchange={(e) => marcar(i, e.currentTarget.checked ? 1 : 0)} />
                {@render texto()}
              {:else}
                <label>
                  <input type="checkbox" checked={vezes > 0} disabled={(travado && !vezes) || !!l.enviando} onchange={(e) => marcar(i, e.currentTarget.checked ? 1 : 0)} />
                  {@render texto()}
                </label>
              {/if}
            </li>
          {/each}
        </ul>
      {:else}
        <div class="dica">
          {#if modo === 'alvos'}
            {manual ? 'Marque quem recebe, se quiser:' : 'Clique em quem recebe'}{Number.isFinite(max) ? ` (${l.alvos.length} de ${max}${repete ? ' setas' : ''})` : ''}.
          {:else if efeito.area && ehDirecional(efeito.area)}
            {l.ponto ? 'Clique de novo para mudar a direção.' : 'Aponte a direção e clique.'}
          {:else if precisaDeToken(efeito)}
            A área é em volta {ameaca ? 'de quem lança' : 'de você'}.
          {:else}
            {l.ponto ? 'Clique de novo para mover a área.' : 'Aponte e clique para posicionar a área.'}
          {/if}
          {#if ameaca && modo === 'area' && !escolhe}<div>Clique em quem está na área para tirar ou devolver.</div>{/if}
          {#if efeito.alvos.restricao}<div class="restricao">Só vale em: {efeito.alvos.restricao}.</div>{/if}
        </div>
        <ul class="alvos" aria-label="Quem vai ser atingido">
          {#each atingidos as a (a.t.id)}
            <li class:fora={a.fora} onpointerenter={() => (ctrl.sobre = a.t.id)} onpointerleave={() => (ctrl.sobre = null)}>
              <span>{nomeDe(a.t)}{marca(a.t)}{a.secundario ? ' — em volta' : ''}{a.setas > 1 ? ` × ${a.setas}` : ''}{a.fora ? ' — fora' : ''}</span>
              {#if ameaca && modo === 'area' && !escolhe}
                <button type="button" aria-label={`${a.fora ? 'Devolver' : 'Tirar'} ${nomeDe(a.t)}`} onclick={() => ctrl.alternarAtingido(a.t.id)}>{#if a.fora}<Plus size={11} />{:else}<Minus size={11} />{/if}</button>
              {:else if escolhe && !a.secundario}<button type="button" aria-label={`Tirar ${nomeDe(a.t)}`} onclick={() => ctrl.desmarcarAlvo(a.t.id)}><Minus size={11} /></button>{/if}
            </li>
          {:else}
            <li class="vazio">Ninguém ainda.</li>
          {/each}
        </ul>
        {#if escolhe}
          {@const livres = candidatos.filter((t) => repete || !l.alvos.includes(t.id))}
          {#if livres.length && l.alvos.length < max}
            <div class="escolher">
              {#each livres as t (t.id)}
                <button type="button" onclick={() => ctrl.marcarAlvo(t.id)} onpointerenter={() => (ctrl.sobre = t.id)} onpointerleave={() => (ctrl.sobre = null)}><Plus size={11} /> {nomeDe(t)}{marca(t)}</button>
              {/each}
            </div>
          {/if}
        {/if}
      {/if}
      {#each lanc.preparo.manuais as m (m.indice)}<div class="nota">O mestre resolve: {m.texto}</div>{/each}
      {#if lanc.magia.combate.nota}<div class="nota">{lanc.magia.combate.nota}</div>{/if}
      {#each lanc.avisos as a (a)}<div class="nota">{a}</div>{/each}
      {#if lanc.preparo.sacrificioPm}<div class="nota">Sacrifício de {lanc.preparo.sacrificioPm} PM: o app não desconta.</div>{/if}
      <div class="custo">{doItem?.uso?.gasta ? 'Gasta 1 item · ' : ''}Custa <strong>{lanc.custo} PM</strong> {#if ameaca}({ctrl.conjurador()?.barras.pm ? `o token tem ${lanc.pm}` : 'sem barra de PM: nada é descontado'}){:else}(você tem {lanc.pm}){/if}</div>
      {#if !ameaca && lanc.conj.notas.length}<div class="nota">Na conta: {lanc.conj.notas.join('; ')}.</div>{/if}
      {#if l.erro}<div class="aviso erro" role="alert">{l.erro}</div>{:else if falta}<div class="aviso" role="status">{falta}</div>{/if}
      <div class="botoes">
        {#if precisaMirar && l.etapa === 'aprimorar' && !(manual && modo === 'alvos')}
          <button type="button" class="pri" onclick={seguir} disabled={!!lanc.bloqueios.length}>{modo === 'area' ? 'Posicionar área' : 'Escolher alvos'}</button>
        {:else}
          <button type="button" class="pri" onclick={seguir} disabled={!!falta || !!l.enviando}>{l.enviando ? 'Enviando…' : `${verbo} (${lanc.custo} PM)`}</button>
        {/if}
        {#if manual && modo === 'alvos' && l.etapa === 'aprimorar'}<button type="button" class="sec" onclick={() => ctrl.mudarMagia({ etapa: 'mirar' })}>Marcar alvos</button>{/if}
        {#if mirando}<button type="button" class="sec" onclick={() => ctrl.mudarMagia({ etapa: 'aprimorar', ponto: null, mouse: null })}>Voltar</button>{/if}
        <button type="button" class="sec" onclick={() => ctrl.cancelarMagia()}>Cancelar</button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .medida { position: absolute; inset: 0; pointer-events: none; }
  .magia-camada { position: absolute; inset: 0; z-index: 2; overflow: hidden; cursor: crosshair; }
  svg { display: block; pointer-events: none; }
  .escuro { fill: rgba(0, 0, 0, 0.45); }
  .area { fill: color-mix(in srgb, var(--sage) 16%, transparent); stroke: var(--sage); stroke-width: 2; stroke-dasharray: 7 5; }
  .anel { position: absolute; transform: translate(-50%, -50%); box-sizing: border-box; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55); pointer-events: none; }
  .candidato { border: 2px dashed var(--sage); }
  .atingido { border: 3px solid var(--aviso); background: color-mix(in srgb, var(--aviso) 18%, transparent); }
  .anel.sobre { border-style: solid; border-width: 4px; }
  .setas { position: absolute; top: -6px; right: -6px; min-width: 17px; height: 17px; padding: 0 3px; border-radius: 9px; background: var(--aviso); color: #fff; font-size: 11px; font-weight: 700; line-height: 17px; text-align: center; }
  .painel-magia { position: absolute; z-index: 4; left: 10px; top: 52px; width: 290px; max-width: calc(100% - 20px); max-height: calc(100% - 114px); overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: color-mix(in srgb, var(--painel) 96%, transparent); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); color: var(--texto); font-size: 12.5px; cursor: default; }
  .painel-magia.direita { left: auto; right: 10px; }
  .painel-magia.baixo { top: auto; bottom: 62px; }
  /* uma rolagem só: o título e os botões ficam à vista */
  .painel-magia > :global(*) { flex: none; }
  header { position: sticky; top: -8px; z-index: 1; margin: -8px -10px 0; padding: 8px 10px 4px; background: var(--painel); display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  header strong { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
  .resumo, .dica, .nota, .vazio { color: var(--muted); font-size: 11.5px; }
  .restricao { color: var(--aviso); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  .aprimoramentos li { display: flex; gap: 6px; align-items: flex-start; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); color: var(--texto-2); font-size: 11.5px; line-height: 1.35; }
  .aprimoramentos li.marcado { border-color: var(--sage); background: var(--sel); color: var(--texto); }
  .aprimoramentos li.travado { opacity: 0.6; }
  .aprimoramentos label { display: flex; gap: 6px; align-items: flex-start; cursor: pointer; }
  .aprimoramentos input { flex: none; margin: 1px 0 0; }
  .texto { min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .texto.aberto { display: block; }
  .vezes { display: inline-flex; align-items: center; gap: 3px; flex: none; }
  output { min-width: 16px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
  .vezes button, .alvos button { display: grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); cursor: pointer; }
  .vezes button:disabled { opacity: 0.4; cursor: default; }
  .alvos { min-height: 24px; }
  .alvos li { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 2px 4px; }
  .escolher { display: flex; flex-wrap: wrap; gap: 4px; }
  .escolher button { display: inline-flex; align-items: center; gap: 4px; padding: 3px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font-size: 11.5px; cursor: pointer; }
  .escolher button:hover { border-color: var(--sage); background: var(--sel); }
  .custo { font-variant-numeric: tabular-nums; }
  .anel.fora { border-style: dashed; border-color: var(--muted); background: none; }
  .alvos li.fora span { color: var(--muted); }
  .da-ameaca { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 11.5px; }
  .da-ameaca label { display: inline-flex; align-items: center; gap: 5px; }
  .da-ameaca select, .cd { padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; max-width: 170px; }
  .cd { width: 52px; }
  .oculto-op input { margin: 0; }
  .texto-magia { font-size: 11.5px; color: var(--texto-2); white-space: pre-wrap; }
  .texto-magia summary { cursor: pointer; color: var(--texto); }
  .aviso { color: var(--aviso); font-size: 11.5px; }
  .aviso.erro { padding: 4px 6px; border: 1px solid var(--aviso); border-radius: var(--raio-p); }
  .botoes { position: sticky; bottom: -8px; margin: 0 -10px -8px; padding: 6px 10px 8px; background: var(--painel); display: flex; flex-wrap: wrap; gap: 6px; }
  .pri, .sec { padding: 6px 11px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .pri:disabled { opacity: 0.45; cursor: default; }
  .sec { background: none; border: 1px solid var(--borda-forte); color: var(--texto); }
  .sec:hover { background: var(--hover); }
  .fechar { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .fechar:hover { background: var(--hover); }
</style>
