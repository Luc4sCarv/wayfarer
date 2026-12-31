<script lang="ts">
  import { inicialDe } from '../fichaUi';
  import { ArrowLeft, Minus, Plus, Wifi, WifiOff } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { nomeTamanho } from '../fichaUi';
  import { textoExtra } from '../dados';
  import LivroARisca from '../ficha/blocos/LivroARisca.svelte';
  import { calcular } from '../regras/calculos';
  import { avisosDeLivros } from '../livros/origem';
  import { ATRIBUTOS, NOME_ATRIBUTO, type Ficha } from '../regras/tipos';
  import { estadoPv, limitarPm, limitarPv, pisoPv } from '../regras/pontos';
  import NotaPessoal from './NotaPessoal.svelte';
  import { campoNumero } from './campoNumero';
  import type { JogadorOnline, PatchPontos } from '../rede/protocolo';

  // Ficha de um jogador vista pelo mestre: tudo só leitura, menos PV, PM (atuais e temporários) e condições.
  let { jogador, ficha, onvoltar, onalterar, online = true, chaveNota = '' }: {
    /** onde ficam as anotações do mestre sobre este personagem ('' = sem anotações) */
    chaveNota?: string;
    jogador: JogadorOnline;
    ficha: Ficha | null;
    onvoltar: () => void;
    onalterar: (p: PatchPontos) => boolean;
    online?: boolean;
  } = $props();

  const d = $derived(ficha ? calcular(ficha, catalogo) : null);
  const r = $derived(jogador.resumo);
  const pvMax = $derived(d?.pvMax.total ?? r?.pvMax ?? 0);
  const pmMax = $derived(d?.pmMax.total ?? r?.pmMax ?? 0);
  const pv = $derived(ficha ? (ficha.pvAtual ?? pvMax) : (r?.pv ?? 0));
  const pm = $derived(ficha ? (ficha.pmAtual ?? pmMax) : (r?.pm ?? 0));
  const pvTemp = $derived(ficha ? (ficha.pvTemp ?? 0) : (r?.pvTemp ?? 0));
  const pmTemp = $derived(ficha ? (ficha.pmTemp ?? 0) : (r?.pmTemp ?? 0));
  const condicoes = $derived(ficha ? ficha.condicoes : (r?.condicoes ?? []));
  const estado = $derived(estadoPv(pv, pvMax));
  const todasCondicoes = $derived(Object.values(catalogo.condicoes).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  const nomeCondicao = (id: string) => catalogo.condicoes[id]?.nome ?? id;
  const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  let abrirCond = $state(false);
  // o que o jogador pegou em cada passo (criação e subidas de nível), na ordem em que foi gravado
  const escolhas = $derived.by(() => {
    const m = new Map<string, string[]>();
    for (const h of ficha?.historico ?? []) m.set(h.fonte, [...(m.get(h.fonte) ?? []), h.escolha]);
    return [...m.entries()];
  });
  let aviso = $state('');

  function enviar(p: PatchPontos) {
    aviso = onalterar(p) ? '' : 'Sem conexão: a alteração não foi enviada.';
  }
  /** caixa vazia não vira 0; a caixa mostra o valor já limitado (o mesmo que a ficha do jogador vai guardar) */
  function digitar(e: Event, atual: number, limite: (v: number) => number, patch: (v: number) => PatchPontos) {
    campoNumero(e.currentTarget as HTMLInputElement, atual, (v) => {
      const n = limite(v);
      enviar(patch(n));
      return n;
    });
  }
  function alternarCondicao(id: string) {
    enviar({ condicoes: condicoes.includes(id) ? condicoes.filter((c) => c !== id) : [...condicoes, id] });
  }
  function passo(e: MouseEvent, base: number) {
    return e.shiftKey ? 5 * base : base;
  }
</script>

<div class="esp">
  <button class="voltar" onclick={onvoltar}><ArrowLeft size={14} /> Jogadores</button>
  <header>
    <div class="avatar">{#if jogador.retrato}<img src={jogador.retrato} alt="" />{:else}{inicialDe(r?.personagem || jogador.nome)}{/if}</div>
    <div class="id">
      <h2>{r?.personagem || 'Sem personagem'}</h2>
      <div class="sub">{jogador.nome}{#if r?.classe} · {r.classe} {r.nivel}{/if}</div>
    </div>
    <span class="net" class:off={!online} title={online ? 'Conectado' : 'Desconectado'}>{#if online}<Wifi size={14} />{:else}<WifiOff size={14} />{/if}</span>
  </header>
  {#if !online}<p class="aviso">Este jogador está desconectado: o que aparece é o último estado recebido e as alterações não serão entregues.</p>{/if}
  {#if !ficha}<p class="aviso">A ficha completa ainda não chegou. Mostrando só o resumo.</p>{/if}
  {#if ficha}{#each avisosDeLivros(ficha, catalogo) as a (a)}<p class="aviso" role="status">{a}</p>{/each}{/if}

  {#if ficha}
    <LivroARisca ligado={ficha.livroARisca !== false} onmudar={(v) => enviar({ livroARisca: v })} />
  {/if}

  <section class="pontos" aria-label="Pontos">
    <div class="pt">
      <div class="cab"><strong>PV</strong><span class="max">/ {pvMax}</span>{#if estado !== 'normal'}<span class="est">{estado}</span>{/if}</div>
      <div class="ctl">
        <button aria-label="Diminuir PV" title="Shift: 5" onclick={(e) => enviar({ pv: Math.max(pisoPv(pvMax), pv - passo(e, 1)) })}><Minus size={13} /></button>
        <input type="number" aria-label="PV atual" value={pv} onchange={(e) => digitar(e, pv, (v) => limitarPv(v, pvMax), (v) => ({ pv: v }))} />
        <button aria-label="Aumentar PV" title="Shift: 5" onclick={(e) => enviar({ pv: Math.min(pvMax, pv + passo(e, 1)) })}><Plus size={13} /></button>
      </div>
      <label class="tmp">temp. <input type="number" min="0" aria-label="PV temporário" value={pvTemp} onchange={(e) => digitar(e, pvTemp, (v) => Math.max(0, v), (v) => ({ pvTemp: v }))} /></label>
    </div>
    <div class="pt">
      <div class="cab"><strong>PM</strong><span class="max">/ {pmMax}</span></div>
      <div class="ctl">
        <button aria-label="Diminuir PM" title="Shift: 5" onclick={(e) => enviar({ pm: Math.max(0, pm - passo(e, 1)) })}><Minus size={13} /></button>
        <input type="number" aria-label="PM atual" value={pm} onchange={(e) => digitar(e, pm, (v) => limitarPm(v, pmMax), (v) => ({ pm: v }))} />
        <button aria-label="Aumentar PM" title="Shift: 5" onclick={(e) => enviar({ pm: Math.min(pmMax, pm + passo(e, 1)) })}><Plus size={13} /></button>
      </div>
      <label class="tmp">temp. <input type="number" min="0" aria-label="PM temporário" value={pmTemp} onchange={(e) => digitar(e, pmTemp, (v) => Math.max(0, v), (v) => ({ pmTemp: v }))} /></label>
    </div>
    <div class="def" title={d?.defesa.texto}><span>Defesa</span><strong>{d?.defesa.total ?? r?.defesa ?? '—'}</strong></div>
  </section>
  {#if aviso}<p class="aviso" role="alert">{aviso}</p>{/if}

  <section>
    <h3>Condições</h3>
    <div class="chips">
      {#each condicoes as c (c)}<button class="chip on" title="Remover" onclick={() => alternarCondicao(c)}>{nomeCondicao(c)} ×</button>{:else}<span class="nada">Nenhuma.</span>{/each}
    </div>
    <button class="link" aria-expanded={abrirCond} onclick={() => (abrirCond = !abrirCond)}>{abrirCond ? 'Fechar lista' : 'Adicionar condição'}</button>
    {#if abrirCond}
      <div class="chips todas">
        {#each todasCondicoes as c (c.id)}
          <button class="chip" class:on={condicoes.includes(c.id)} title={c.descricao} onclick={() => alternarCondicao(c.id)}>{c.nome}</button>
        {/each}
      </div>
    {/if}
  </section>

  {#if ficha}
    <details class="historia" open>
      <summary>História e anotações</summary>
      <h4>Resumo público (todos leem)</h4>
      <p class="notas">{ficha.historiaResumo?.trim() || 'Nada escrito.'}</p>
      <h4>História completa (só o jogador e você)</h4>
      <p class="notas longa">{ficha.historia?.trim() || 'Nada escrito.'}</p>
      {#if chaveNota}<NotaPessoal chave={chaveNota} />{/if}
    </details>
  {/if}

  {#if d && ficha}
    <section>
      <h3>Atributos</h3>
      <div class="atrs">
        {#each ATRIBUTOS as a (a)}
          {@const teste = d.testesAtributo[a]}
          {@const comCondicao = teste.total !== d.atributos[a].total}
          <div class="atr" title={comCondicao ? `${d.atributos[a].texto}. ${teste.texto}` : d.atributos[a].texto}><span>{NOME_ATRIBUTO[a]}</span><strong>{d.atributos[a].total}</strong>{#if comCondicao}<small>teste {sinal(teste.total)}</small>{/if}</div>
        {/each}
      </div>
      <p class="linha-info" title={d.deslocamento.texto}>Deslocamento {d.deslocamento.total} m · {nomeTamanho(d.tamanho)}</p>
    </section>

    {#if d.ataques.length}
      <section>
        <h3>Ataques</h3>
        <ul class="lista">
          {#each d.ataques as a (a.chave)}<li title={a.teste.texto}><span>{a.nome}</span><span class="v">{sinal(a.teste.total)} · {a.dano}{a.extra ? ` · extra ${textoExtra(a.extra)}` : ''} · {a.critico}</span></li>{/each}
        </ul>
      </section>
    {/if}

    <details class="niveis">
      <summary>Escolhas por nível</summary>
      {#each escolhas as [fonte, lista] (fonte)}
        <h4>{fonte}</h4>
        <ul class="lista">
          {#each lista as e, i (i)}<li><span>{e}</span></li>{/each}
        </ul>
      {:else}
        <p class="linha-info">Nada registrado nesta ficha (escolhas feitas à mão não entram no histórico).</p>
      {/each}
    </details>
    <details>
      <summary>Perícias treinadas</summary>
      <ul class="lista">
        {#each d.pericias.filter((p) => p.treinada) as p (p.id)}<li title={p.calculo.texto}><span>{p.nome}</span><span class="v">{sinal(p.calculo.total)}</span></li>{:else}<li class="nada">Nenhuma.</li>{/each}
      </ul>
    </details>
    <details>
      <summary>Poderes e habilidades ({d.habilidades.length})</summary>
      <ul class="lista">
        {#each d.habilidades as h (h.id + h.origem)}<li title={h.descricao}><span>{h.nome}</span><span class="v mut">{h.origem}</span></li>{/each}
      </ul>
    </details>
    {#if d.magias.length}
      <details>
        <summary>Magias ({d.magias.length}){#if d.cdMagia} · CD {d.cdMagia.total}{/if}</summary>
        <ul class="lista">
          {#each d.magias as m (m.id)}<li title={m.descricao}><span>{m.nome}</span><span class="v mut">{m.circulo}º círculo · {m.pm} PM</span></li>{/each}
        </ul>
      </details>
    {/if}
    <details>
      <summary>Inventário ({d.inventario.length}) · {ficha.dinheiro} T$</summary>
      <ul class="lista">
        {#each d.inventario as i (i.nome)}<li><span>{i.nome}</span><span class="v mut">x{i.qtd}</span></li>{:else}<li class="nada">Vazio.</li>{/each}
      </ul>
      <p class="linha-info">Carga {d.carga.usados} / {d.carga.limite}</p>
    </details>
  {/if}
</div>

<style>
  .esp { padding: 10px 12px 18px; overflow-y: auto; height: 100%; display: flex; flex-direction: column; gap: 12px; }
  .voltar { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 12px; cursor: pointer; }
  .voltar:hover { background: var(--hover); }
  header { display: flex; align-items: center; gap: 10px; }
  .avatar { flex: none; width: 44px; height: 44px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); display: grid; place-items: center; font-family: var(--serif); font-size: 20px; overflow: hidden; }
  .avatar img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .id { min-width: 0; flex: 1; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; overflow-wrap: anywhere; }
  .sub { color: var(--muted); font-size: 12px; }
  .net { color: var(--sage); display: inline-flex; }
  .net.off { color: var(--erro); }
  h4 { margin: 8px 0 0; font-size: 12px; font-weight: 600; color: var(--texto-2); }
  h3 { margin: 0 0 6px; font-family: var(--serif); font-weight: 400; font-size: 15px; }
  .aviso { margin: 0; font-size: 12px; color: var(--aviso); line-height: 1.5; }
  .pontos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pt { padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .cab { display: flex; align-items: baseline; gap: 4px; font-size: 13px; }
  .max { color: var(--muted); font-size: 12px; }
  .est { margin-left: auto; font-size: 10.5px; color: var(--erro); text-transform: uppercase; }
  .ctl { display: flex; align-items: center; gap: 4px; }
  .ctl button { flex: none; display: grid; place-items: center; width: 26px; height: 28px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; padding: 0; }
  .ctl button:hover { border-color: var(--sage); }
  input[type='number'] { width: 100%; min-width: 0; padding: 5px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; text-align: center; font-variant-numeric: tabular-nums; }
  input:focus { outline: 1px solid var(--sage); }
  .tmp { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--muted); }
  .tmp input { width: 56px; }
  .def { grid-column: 1 / -1; display: flex; justify-content: space-between; font-size: 13px; color: var(--muted); padding: 0 4px; }
  .def strong { color: var(--texto); }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip { padding: 3px 9px; border: 1px solid var(--borda); border-radius: var(--raio-pilula); background: var(--chip, var(--superf)); color: var(--texto-2); font-size: 11.5px; cursor: pointer; }
  .chip:hover { border-color: var(--sage); }
  .chip.on { background: var(--sage-escuro); border-color: var(--sage); color: var(--sage); }
  .todas { margin-top: 8px; max-height: 190px; overflow-y: auto; }
  .nada { color: var(--muted); font-size: 12px; }
  .link { margin-top: 6px; padding: 0; border: 0; background: none; color: var(--sage); font-size: 12px; cursor: pointer; text-decoration: underline; }
  .atrs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .atr { display: flex; flex-direction: column; align-items: center; padding: 5px 2px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); font-size: 11px; color: var(--muted); }
  .atr strong { font-size: 16px; color: var(--texto); }
  .atr small { font-size: 9.5px; color: var(--sage); white-space: nowrap; }
  .linha-info { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
  .lista { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; }
  .lista li { display: flex; justify-content: space-between; gap: 10px; padding: 4px 8px; border-radius: var(--raio-p); background: var(--painel); }
  .lista li.nada { background: none; }
  .v { font-variant-numeric: tabular-nums; color: var(--sage); text-align: right; }
  .v.mut { color: var(--muted); font-size: 11.5px; }
  details { border-top: 1px solid var(--borda); padding-top: 8px; }
  summary { cursor: pointer; font-size: 13px; color: var(--texto-2); }
  .longa { max-height: 260px; overflow-y: auto; margin-bottom: 10px !important; }
  .notas { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12.5px; color: var(--texto-2); margin: 6px 0 0; }
</style>
