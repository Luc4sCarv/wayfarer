<script lang="ts">
  import { tick } from 'svelte';
  // As caixas de "Ligar quando valer": efeito condicional ou ativado, de item ou de poder. O que custa PM mostra o custo
  // e desconta ao ligar; o que sobe com o nível deixa escolher o degrau; o que é de um clique tem "Usar".
  import { catalogo } from '../../conteudo';
  import { ligarPagando, usarAcao } from '../../regras/emUso';
  import { avisoDoBotao, marcarNaFicha } from '../../regras/usosAtaque';
  import { desfazerUso, fotoDoUso, podeDesfazerUso, type FotoDoUso } from '../../regras/desfazerUso';
  import { semAcento } from '../../regras/formato';
  import type { Interruptor } from '../../regras/itensConta';
  import type { Ficha } from '../../regras/tipos';
  import { calcular } from '../../regras/calculos';
  import { usarFicha } from '../contexto';

  interface Props {
    lista: readonly Interruptor[];
    pmMax: number;
    mudar: <T>(fn: (f: Ficha) => T) => T;
    /** para dizer por que um botão por ataque desligou */
    ficha?: Ficha;
    /** no painel da mesa: manda a rolagem do "Usar" ao chat */
    rolou?: (titulo: string, texto: string) => void;
  }
  let { lista, pmMax, mudar, ficha, rolou }: Props = $props();
  // no painel da mesa não há contexto da ficha: a rolagem fica escrita aqui e vai ao chat
  const ctx = usarFicha() as ReturnType<typeof usarFicha> | undefined;
  let recusa = $state<{ chave: string; texto: string } | null>(null);
  let rolado = $state<{ chave: string; texto: string } | null>(null);

  function trocar(b: Interruptor, caixa: HTMLInputElement) {
    const tinhaFoco = document.activeElement === caixa;
    const motivo = mudar((f) => ligarPagando(f, b, caixa.checked, pmMax));
    // ligar muda a linha de grupo: o foco vai junto
    if (tinhaFoco) tick().then(() => { if (!caixa.isConnected) document.querySelector<HTMLInputElement>(`[data-botao="${CSS.escape(b.chave)}"] input`)?.focus(); });
    recusa = motivo ? { chave: b.chave, texto: motivo } : null;
    if (motivo) caixa.checked = false;
  }

  function usar(b: Interruptor) {
    const { r, foto } = mudar((f) => {
      const antes = JSON.parse(JSON.stringify(f)) as Ficha;
      const r = usarAcao(f, b, pmMax, Math.random, b.ganha?.cura ? calcular(f, catalogo).pvMax.total : undefined);
      return { r, foto: fotoDoUso(antes, f) };
    });
    ultimo = foto ? { chave: b.chave, foto } : null;
    recusa = r.recusa ? { chave: b.chave, texto: r.recusa } : null;
    rolado = null;
    if (r.recusa) return;
    if (r.rolagem) {
      rolado = { chave: b.chave, texto: `${r.rolagem.expressao}: ${r.rolagem.total}${b.ganha?.cura ? ' PV recuperados' : ''}` };
      ctx?.emitir({ titulo: b.fonte, ...(b.condicao === b.fonte ? {} : { subtitulo: b.condicao }), linhas: [{ rotulo: 'Rolagem', rolagem: r.rolagem }] });
      rolou?.(nome(b), rolado.texto);
    } else rolado = { chave: b.chave, texto: 'usado' };
  }

  /** o último "Usar" que mudou a ficha (PM, PV, itens): dá para voltar enquanto ninguém mexer no mesmo */
  let ultimo = $state<{ chave: string; foto: FotoDoUso } | null>(null);
  function voltar() {
    const u = ultimo;
    if (!u) return;
    mudar((f) => desfazerUso(f, u.foto));
    ultimo = null;
    rolado = null;
  }

  function degrau(b: Interruptor, k: number) {
    mudar((f) => {
      const graus = { ...f.efeitosGrau, [b.chave]: k };
      if (!k) delete graus[b.chave];
      if (Object.keys(graus).length) f.efeitosGrau = graus;
      else delete f.efeitosGrau;
    });
  }

  // "Ataque Especial: no dano" já diz de quem é
  const nome = (b: Interruptor) => (b.condicao.startsWith(b.fonte) ? b.condicao : `${b.fonte}: ${b.condicao}`);

  // Com muitas linhas: os ligados primeiro, o resto em grupos que se recolhem, e busca a partir de 12
  const SECOES = [['classe', 'Classe'], ['poderes', 'Poderes'], ['itens', 'Itens'], ['situacao', 'Situação']] as const;
  const AGRUPA = 8;
  const BUSCA = 12;
  let busca = $state('');
  const fechados = $state<Record<string, boolean>>({});
  const simples = (s: string) => semAcento(s).toLowerCase();
  const termo = $derived(lista.length >= BUSCA ? simples(busca.trim()) : '');
  const vistos = $derived(termo ? lista.filter((b) => simples(`${b.condicao} ${b.fonte} ${b.resumo}`).includes(termo)) : lista);
  const agrupado = $derived(lista.length >= AGRUPA);
  const ligados = $derived(vistos.filter((b) => b.ligado));
  const grupos = $derived(SECOES.map(([id, rotulo]) => ({ id, rotulo, itens: vistos.filter((b) => !b.ligado && (b.secao ?? 'poderes') === id) })).filter((g) => g.itens.length));
</script>

{#snippet linha(b: Interruptor)}
  <div class="linha-liga" data-botao={b.chave}>
    {#if b.acao}
      <button type="button" class="mini" aria-label="Usar {nome(b)}" disabled={!!b.bloqueio} onclick={() => usar(b)}>Usar</button>
      <span class="liga-t">{#if b.condicao === b.resumo}{b.resumo}{:else}<b>{b.condicao}</b> {b.resumo}{/if}{#if b.pm}<em class="pm">{b.pm} PM</em>{/if}{#if b.condicao !== b.fonte} <span class="mut">· {b.fonte}</span>{/if}</span>
    {:else}
      <label class="liga-l" class:on={b.ligado}>
        <input type="checkbox" checked={b.ligado} disabled={!!b.bloqueio && !b.ligado} onchange={(e) => trocar(b, e.currentTarget)} />
        <span><b>{b.condicao}</b> {b.resumo}{#if b.pm}<em class="pm">{b.porAtaque ? (b.pericias.length ? 'próximo teste, ' : 'próximo ataque, ') : ''}{b.pm} PM</em>{/if} <span class="mut">· {b.fonte}</span></span>
      </label>
    {/if}
    {#if b.graus}
      <!-- ligado, o degrau já foi pago: desligue para trocar -->
      <select class="degrau" aria-label="Degrau de {nome(b)}" value={String(b.grau ?? 0)} disabled={b.ligado} onchange={(e) => degrau(b, Number(e.currentTarget.value))}>
        {#each b.graus as g (g.k)}<option value={String(g.k)}>{g.rotulo}</option>{/each}
      </select>
    {/if}
    {#if b.bloqueio}<span class="preso">{b.bloqueio}</span>{/if}
  </div>
  {#if recusa?.chave === b.chave}<p class="recusa" role="alert">{recusa.texto}</p>{/if}
  {#if rolado?.chave === b.chave}<p class="rolado" role="status">{rolado.texto}</p>{/if}
  {#if ficha && ultimo?.chave === b.chave && podeDesfazerUso(ficha, ultimo.foto)}<p class="rolado"><button type="button" class="mini" aria-label="Desfazer {nome(b)}" onclick={voltar}>Desfazer</button></p>{/if}
  {@const uso = ficha && b.porAtaque ? avisoDoBotao(ficha, b.chave) : null}
  {#if uso}
    <p class="uso" role="status">{uso.texto}{#if uso.devolver}{@const d = uso.devolver} <button type="button" class="mini" onclick={() => mudar((f) => marcarNaFicha(f, d.id, d.acertou, pmMax))}>{d.rotulo}</button>{/if}</p>
  {/if}
{/snippet}

{#if lista.length >= BUSCA}
  <input type="search" class="busca-liga" placeholder="Buscar ({lista.length})" aria-label="Buscar em Ligar quando valer" bind:value={busca} />
{/if}
{#if agrupado}
  {#if ligados.length}
    <div class="grupo-liga" data-grupo="ligados">
      <p class="grupo-t">Ligados ({ligados.length})</p>
      {#each ligados as b (b.chave)}{@render linha(b)}{/each}
    </div>
  {/if}
  {#each grupos as g (g.id)}
    <details class="grupo-liga" data-grupo={g.id} open={termo ? true : !fechados[g.id]} ontoggle={(e) => { if (!termo) fechados[g.id] = !e.currentTarget.open; }}>
      <summary class="grupo-t">{g.rotulo} ({g.itens.length})</summary>
      {#each g.itens as b (b.chave)}{@render linha(b)}{/each}
    </details>
  {/each}
  {#if termo && !vistos.length}<p class="uso">Nada com "{busca.trim()}".</p>{/if}
{:else}
  {#each vistos as b (b.chave)}{@render linha(b)}{/each}
{/if}

<style>
  .busca-liga { width: 100%; box-sizing: border-box; font-size: 12.5px; margin: 0 0 4px; }
  .grupo-liga { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  details.grupo-liga:not([open]) { display: block; }
  .grupo-t { margin: 4px 0 1px; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--f-muted); }
  summary.grupo-t { cursor: pointer; }
  summary.grupo-t:focus-visible { outline: 2px solid var(--f-acento); outline-offset: 1px; }
  .linha-liga { display: flex; flex-direction: row; flex-wrap: wrap; align-items: flex-start; gap: 2px 6px; min-width: 0; font-size: 12.5px; color: var(--f-texto); }
  .liga-l { display: flex; flex-direction: row; align-items: flex-start; gap: 4px; font-size: 12.5px; margin: 0; color: var(--f-texto); min-width: 0; }
  .liga-l.on { color: var(--f-acento); }
  .liga-t { min-width: 0; flex: 1 1 180px; overflow-wrap: anywhere; }
  .degrau { font-size: 12px; padding: 0 2px; max-width: 100%; }
  .pm { font-style: normal; font-weight: 600; margin-left: 5px; white-space: nowrap; }
  .mut, .preso { color: var(--f-muted); }
  .preso { font-size: 11.5px; }
  .recusa { margin: 0 0 2px 20px !important; font-size: 12px; color: var(--f-aviso); }
  .uso { margin: 0 0 2px 20px !important; font-size: 11.5px; color: var(--f-muted); overflow-wrap: anywhere; }
  .rolado { margin: 0 0 2px 20px !important; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
