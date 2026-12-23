<script lang="ts">
  import { Dices, Crosshair, Play, SkipForward, Square, ArrowDownWideNarrow, X, Plus, Megaphone, Swords, Skull } from 'lucide-svelte';
  import type { AcaoIniciativa, EstadoIniciativa } from '../rede/protocolo';

  let { papel, estado, meuId, bonus, disponivel, aviso, onacao, onrolar, oncentralizar, aguardando = [], ameacasPendentes = 0, onrolarameacas, caidos = new Set() }: {
    papel: 'mestre' | 'jogador';
    estado: EstadoIniciativa;
    meuId: string;
    /** bônus de Iniciativa da ficha vinculada (null = sem ficha) */
    bonus: number | null;
    /** false: sem mesa aberta/conectada */
    disponivel: boolean;
    aviso: string;
    onacao: (acao: AcaoIniciativa, extra?: { valor?: number; nome?: string; id?: string }) => void;
    /** rola 1d20 + bônus, mostra no chat e informa o valor */
    onrolar: () => void;
    /** leva a vista do mapa até o token de quem tem a vez (ausente: sem botão) */
    oncentralizar?: () => void;
    /** jogadores que ainda não responderam ao pedido de iniciativa */
    aguardando?: string[];
    /** tokens de ameaça no mapa que ainda não estão na iniciativa */
    ameacasPendentes?: number;
    onrolarameacas?: () => void;
    /** ids das entradas com 0 PV ou menos (só as que esta tela pode ver) */
    caidos?: ReadonlySet<string>;
  } = $props();

  const mestre = $derived(papel === 'mestre');
  const minha = $derived(estado.entradas.find((e) => e.dono === meuId) ?? null);
  let valorManual = $state<string | number | null>('');
  let nomeNpc = $state('');
  let valorNpc = $state<string | number | null>('');
  const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  // campos type="number" com bind:value entregam number (ou null se vazio), não texto
  const inteiro = (t: string | number | null | undefined) => {
    const s = String(t ?? '').trim();
    return s !== '' && Number.isFinite(Number(s)) ? Math.trunc(Number(s)) : null;
  };
  const vez = $derived(estado.ativa ? (estado.entradas[estado.turno] ?? null) : null);
  /** o jogador rola quando o mestre pediu (ou chegando no meio do combate), uma vez só; o servidor confere o mesmo */
  const podeRolar = $derived(!minha && (estado.pedindo || estado.ativa));

  function informar() {
    const v = inteiro(valorManual);
    if (v === null) return;
    onacao('definir', { valor: v });
    valorManual = '';
  }
  function adicionar() {
    const v = inteiro(valorNpc);
    if (v === null) return;
    onacao('adicionar', { nome: nomeNpc.trim() || 'Ameaça', valor: v });
    nomeNpc = '';
    valorNpc = '';
  }
</script>

<div class="ini">
  {#if !disponivel}
    <p class="vazio">Sem conexão com a mesa.</p>
  {:else}
    <header>
      <h3>Iniciativa</h3>
      {#if estado.ativa}<span class="rodada">Rodada {estado.rodada}</span>{/if}
    </header>
    {#if estado.ativa && estado.vezOculta}<div class="vez" aria-live="polite">Vez do <strong>mestre</strong></div>{/if}
    {#if vez}<div class="vez" aria-live="polite">Vez de <strong>{vez.nome}</strong>{#if oncentralizar}<button class="cen" title="Centralizar o mapa em quem tem a vez" aria-label="Centralizar o mapa em quem tem a vez" onclick={oncentralizar}><Crosshair size={14} /></button>{/if}</div>{/if}
    {#if aviso}<p class="aviso" role="alert">{aviso}</p>{/if}

    {#if !mestre}
      <section class="meu">
        {#if podeRolar}
          {#if bonus !== null}
            <button class="pri" onclick={onrolar}><Dices size={14} /> Rolar 1d20{sinal(bonus)}</button>
          {/if}
          <div class="manual">
            <input type="number" placeholder="ou informe o valor" aria-label="Valor da iniciativa" bind:value={valorManual} onkeydown={(e) => e.key === 'Enter' && informar()} />
            <button class="sec" disabled={inteiro(valorManual) === null} onclick={informar}>Informar</button>
          </div>
        {:else if minha}
          <p class="dica">Sua iniciativa: <strong>{minha.valor}</strong>. Para rolar de novo ou sair da ordem, peça ao mestre.</p>
        {:else}
          <p class="dica">Você rola quando o mestre pedir a iniciativa.</p>
        {/if}
      </section>
    {:else}
      <section class="mestre">
        <div class="add">
          <input class="nome" placeholder="Nome (ameaça/NPC)" aria-label="Nome" maxlength="40" bind:value={nomeNpc} onkeydown={(e) => e.key === 'Enter' && adicionar()} />
          <input class="val" type="number" placeholder="Valor" aria-label="Iniciativa" bind:value={valorNpc} onkeydown={(e) => e.key === 'Enter' && adicionar()} />
          <button class="sec" title="Adicionar" aria-label="Adicionar" disabled={inteiro(valorNpc) === null} onclick={adicionar}><Plus size={14} /></button>
        </div>
        <div class="botoes">
          {#if !estado.ativa}
            <button class="sec" title="Pede a todos os jogadores que rolem a iniciativa pela ficha" onclick={() => onacao('pedir')}><Megaphone size={14} /> Pedir iniciativa</button>
            <button class="sec" title="Rola a iniciativa de todas as ameaças no mapa, pela ficha de cada uma" disabled={ameacasPendentes === 0} onclick={onrolarameacas}><Swords size={14} /> Rolar ameaças</button>
            <button class="pri" disabled={estado.entradas.length === 0} onclick={() => onacao('iniciar')}><Play size={14} /> Iniciar combate</button>
          {:else}
            <button class="pri" onclick={() => onacao('proximo')}><SkipForward size={14} /> Próximo turno</button>
          {/if}
          <button class="sec" title="Reordena pela iniciativa, do maior para o menor" disabled={estado.entradas.length < 2} onclick={() => onacao('ordenar')}><ArrowDownWideNarrow size={14} /> Ordenar</button>
          {#if estado.ativa || estado.entradas.length}
            <button class="sec" onclick={() => onacao('encerrar')}><Square size={14} /> Encerrar combate</button>
          {/if}
        </div>
        {#if estado.pedindo}<p class="dica" role="status">{aguardando.length ? `Aguardando: ${aguardando.join(', ')}.` : 'Todos os jogadores responderam.'}</p>{/if}
      </section>
    {/if}

    {#if estado.entradas.length === 0}
      <p class="vazio">Ninguém na iniciativa ainda.</p>
    {:else}
      <ol>
        {#each estado.entradas as e, i (e.id)}
          <li class:atual={estado.ativa && i === estado.turno} class:meu={e.dono === meuId} aria-current={estado.ativa && i === estado.turno ? 'true' : undefined}>
            <span class="pos">{i + 1}</span>
            <span class="nm">{e.nome}{#if mestre && e.npc}<em>{" "}(NPC)</em>{/if}</span>
            {#if caidos.has(e.id)}<span class="caido"><Skull size={12} aria-hidden="true" /> caído</span>{/if}
            {#if mestre}
              <input class="edit" type="number" aria-label="Iniciativa de {e.nome}" value={e.valor} onchange={(ev) => { const v = inteiro(ev.currentTarget.value); if (v !== null) onacao('editar', { id: e.id, valor: v }); }} />
            {:else}
              <span class="vl">{e.valor}</span>
            {/if}
            {#if mestre}<button class="x" title="Remover" aria-label="Remover {e.nome}" onclick={() => onacao('remover', { id: e.id })}><X size={13} /></button>{/if}
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</div>

<style>
  .ini { padding: 12px; overflow-y: auto; height: 100%; display: flex; flex-direction: column; gap: 10px; }
  header { display: flex; align-items: baseline; gap: 10px; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .rodada { margin-left: auto; padding: 2px 9px; border-radius: var(--raio-pilula); background: var(--sage-escuro); color: var(--sage); font-size: 11.5px; font-weight: 600; }
  .vez { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--sel); font-size: 13px; }
  .cen { margin-left: auto; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .cen:hover { background: var(--hover); }
  .vazio { margin: 6px 2px; color: var(--muted); font-size: 12.5px; line-height: 1.5; }
  .aviso { margin: 0; color: var(--aviso); font-size: 12px; }
  .dica { margin: 0; color: var(--muted); font-size: 12px; }
  section { display: flex; flex-direction: column; gap: 8px; }
  .manual, .add { display: flex; gap: 6px; align-items: center; }
  input { min-width: 0; padding: 7px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  input:focus { outline: 1px solid var(--sage); }
  .manual input { flex: 1; }
  .add .nome { flex: 1; }
  .add .val { width: 64px; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { align-self: flex-start; background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); font-weight: 500; }
  .sec:hover:not(:disabled) { background: var(--menu); }
  .pri:disabled, .sec:disabled { opacity: 0.45; cursor: not-allowed; }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border: 1px solid transparent; border-radius: var(--raio); background: var(--painel); font-size: 13px; }
  li.atual { border-color: var(--borda-forte); background: var(--sel); }
  li.meu .nm { color: var(--sage); }
  .pos { width: 18px; text-align: right; color: var(--muted); font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nm em { color: var(--muted); font-style: normal; font-size: 11px; }
  .caido { display: inline-flex; align-items: center; gap: 3px; color: var(--erro); font-size: 11px; font-weight: 600; }
  .vl { font-weight: 600; font-variant-numeric: tabular-nums; }
  .edit { width: 54px; text-align: center; padding: 3px 4px; }
  .x { display: grid; place-items: center; width: 22px; height: 22px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .x:hover { background: var(--hover); color: var(--erro); }
</style>
