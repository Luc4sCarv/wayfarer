<script lang="ts">
  import { inicialDe } from '../fichaUi';
  import { ChevronRight, MapPinPlus, GripVertical } from 'lucide-svelte';
  import PainelAnfitriao from './PainelAnfitriao.svelte';
  import FichaEspelho from './FichaEspelho.svelte';
  import type { EstadoRede } from '../rede/estado';
  import type { InfoMesa } from '../rede/anfitriao';
  import type { JogadorOnline, PatchPontos } from '../rede/protocolo';
  import type { Ficha } from '../regras/tipos';
  import type { PerfilRegistrado } from './perfisMesa';
  import { tempoRelativo } from '../campanhas';
  import { resumoHb, rotuloTipo, type EntradaHb } from '../homebrew/modelo';
  import type { Decisao } from '../homebrew/aprovacao';
  import type { LivroFora } from '../livros/mesaLivros';

  let { papel, estado, anfitriao, onalterar, oncolocar, onarrastar, meuId = '', abrir = null, registrados = [], onremoverperfil, onesquecer, noMapa, homebrewPendente = [], ondecidirhb, livrosFora = [], onlivrofora, compacto = false, escolhido = '', onescolher, onduplo, chaveNota }: {
    /** mestre: onde ficam as anotações dele sobre cada jogador */
    chaveNota?: (jogadorId: string) => string;
    papel: 'mestre' | 'jogador';
    estado: EstadoRede;
    /** só o mestre: controles de abrir/fechar a mesa */
    anfitriao?: { info: InfoMesa | null; ocupado: boolean; erro: string; disponivel: boolean; porta: number; onabrir: () => void; onfechar: () => void };
    onalterar: (jogadorId: string, p: PatchPontos) => boolean;
    /** mestre: cria o token do jogador no mapa */
    oncolocar?: (j: JogadorOnline) => void;
    /** começa o arrasto do cartão até o mapa (mestre: de qualquer jogador; jogador: só do próprio) */
    onarrastar?: (e: PointerEvent, j: JogadorOnline) => void;
    /** id do perfil de quem está vendo (o jogador só arrasta o próprio cartão) */
    meuId?: string;
    /** pede para abrir a ficha de um jogador (n muda a cada pedido) */
    abrir?: { jogadorId: string; n: number } | null;
    /** mestre: perfis que já entraram na campanha (online ou não) */
    registrados?: PerfilRegistrado[];
    /** mestre: tira um perfil da campanha (só os que não estão online) */
    onremoverperfil?: (id: string) => void;
    /** mestre: quem trocou de computador volta a entrar */
    onesquecer?: (id: string) => void;
    /** diz se o jogador já tem token neste mapa (o texto do cartão muda: arrastar de novo só move) */
    noMapa?: (j: JogadorOnline) => boolean;
    /** mestre: homebrew de jogadores esperando decisão (Y12) */
    homebrewPendente?: { jogadorId: string; jogador: string; entrada: EntradaHb }[];
    ondecidirhb?: (jogadorId: string, entrada: EntradaHb, decisao: Decisao) => void;
    /** mestre: fichas de jogadores com livro que a mesa não usa */
    livrosFora?: (LivroFora & { instalado: boolean })[];
    onlivrofora?: (x: LivroFora, usar: boolean) => void;
    /** jogador: o grupo no alto da aba Ficha (sem rolagem própria, cartões menores) */
    compacto?: boolean;
    escolhido?: string;
    /** jogador: um clique no cartão mostra a ficha resumida */
    onescolher?: (j: JogadorOnline) => void;
    /** jogador: dois cliques abrem a ficha completa */
    onduplo?: (j: JogadorOnline) => void;
  } = $props();
  $effect(() => {
    if (abrir) abertoId = abrir.jogadorId;
  });

  const jogadores = $derived(estado.jogadores.filter((j) => j.papel === 'jogador'));
  let abertoId = $state<string | null>(null);
  const aberto = $derived(jogadores.find((j) => j.id === abertoId) ?? null);
  const pct = (a: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, a / max)) : 0);
  const conectado = $derived(estado.status === 'conectado');
  const idsOnline = $derived(new Set(jogadores.map((j) => j.id)));
  const offlines = $derived(registrados.filter((p) => !idsOnline.has(p.id)));
  let removendo = $state<string | null>(null);
  let esquecidos = $state<string[]>([]);
  const dicaArrasto = (j: JogadorOnline) => (noMapa?.(j) ? "Já está no mapa (arraste para mover)" : "Arraste para o mapa");
  const arrastavel = (j: JogadorOnline) => !!onarrastar && (papel === 'mestre' || (!!meuId && j.id === meuId));
</script>

{#snippet cartao(j: JogadorOnline, r: JogadorOnline['resumo'])}
                <div class="avatar">{#if j.retrato}<img src={j.retrato} alt="" />{:else}{inicialDe(r?.personagem || j.nome)}{/if}</div>
                <div class="info">
                  <div class="nome" title={r?.personagem || j.nome}>{r?.personagem || j.nome}</div>
                  <div class="sub">{j.nome}{#if r?.classe} · {r.classe} {r.nivel}{/if}</div>
                  {#if r}
                    <div class="barras">
                      <div class="b" title="PV {r.pv}/{r.pvMax}{r.pvTemp ? ` (+${r.pvTemp} temp.)` : ''}"><span class="rot">PV</span><span class="trilho"><span class="pv" style="transform:scaleX({pct(r.pv, r.pvMax)})"></span></span><span class="n">{r.pv}/{r.pvMax}</span></div>
                      <div class="b" title="PM {r.pm}/{r.pmMax}{r.pmTemp ? ` (+${r.pmTemp} temp.)` : ''}"><span class="rot">PM</span><span class="trilho"><span class="pm" style="transform:scaleX({pct(r.pm, r.pmMax)})"></span></span><span class="n">{r.pm}/{r.pmMax}</span></div>
                    </div>
                    <div class="meta">Defesa {r.defesa}{#if r.condicoes.length} · {r.condicoes.length} {r.condicoes.length === 1 ? 'condição' : 'condições'}{/if}</div>
                  {:else}
                    <div class="meta">Sem ficha vinculada.</div>
                  {/if}
                  {#if arrastavel(j)}<div class="dica">{dicaArrasto(j)}</div>{/if}
                </div>
{/snippet}

<div class="jog" class:compacto>
  {#if aberto && papel === 'mestre'}
    <FichaEspelho jogador={aberto} ficha={(estado.fichas[aberto.id] as Ficha | undefined) ?? null} onvoltar={() => (abertoId = null)} onalterar={(p) => onalterar(aberto.id, p)} online={conectado} chaveNota={chaveNota?.(aberto.id) ?? ''} />
  {:else}
    {#if papel === 'mestre' && anfitriao}
      <PainelAnfitriao info={anfitriao.info} ocupado={anfitriao.ocupado} erro={anfitriao.erro} disponivel={anfitriao.disponivel} porta={anfitriao.porta} conectados={jogadores.length} onabrir={anfitriao.onabrir} onfechar={anfitriao.onfechar} />
    {/if}
    {#if estado.status === 'reconectando' && !compacto}<p class="banda">Reconectando à mesa...</p>{/if}
    <div class="lista-area">
      {#if papel === 'mestre' && homebrewPendente.length}
        <section class="hb-fila" aria-label="Homebrew para aprovar">
          <h4>Homebrew para aprovar ({homebrewPendente.length})</h4>
          <ul>
            {#each homebrewPendente as p (p.jogadorId + p.entrada.id + p.entrada.atualizadoEm)}
              <li class="card hb-item" data-testid="hb-pendente">
                <div class="info">
                  <div class="nome">{p.entrada.nome}</div>
                  <div class="sub">{rotuloTipo(p.entrada.tipo)} de {p.jogador}</div>
                  <details><summary>Ver detalhes</summary><p class="hb-det">{resumoHb(p.entrada)}</p></details>
                </div>
                <button class="rm" aria-label="Aprovar {p.entrada.nome}" onclick={() => ondecidirhb?.(p.jogadorId, p.entrada, 'aprovado')}>Aprovar</button>
                <button class="rm" aria-label="Recusar {p.entrada.nome}" onclick={() => ondecidirhb?.(p.jogadorId, p.entrada, 'recusado')}>Recusar</button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if papel === 'mestre' && livrosFora.length}
        <section class="hb-fila" aria-label="Livros que a mesa não usa">
          <h4>Livros que a mesa não usa ({livrosFora.length})</h4>
          <ul>
            {#each livrosFora as x (x.chave)}
              <li class="card hb-item livro-item" data-testid="livro-fora">
                <div class="info">
                  <div class="nome">{x.nome}</div>
                  <div class="sub quebra">{x.jogador} usa: {x.coisas.join(', ')}{x.instalado ? '' : ' (livro não instalado neste app)'}</div>
                </div>
                {#if x.instalado}<button class="rm" aria-label="Usar {x.nome} na mesa" onclick={() => onlivrofora?.(x, true)}>Usar na mesa</button>{/if}
                <button class="rm" aria-label="Deixar {x.nome} de fora ({x.jogador})" onclick={() => onlivrofora?.(x, false)}>Deixar de fora</button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if compacto}<p class="vazio grupo-dica">Grupo · um clique: ficha resumida{#if onduplo}{' · dois cliques no seu: ficha completa'}{/if}</p>{/if}
      {#if papel === 'mestre' && !anfitriao?.info}
        <p class="vazio">Quando você convidar jogadores, eles aparecem aqui.</p>
      {:else if jogadores.length === 0}
        <p class="vazio">Ninguém além de você por aqui ainda.</p>
      {:else}
        <ul>
          {#each jogadores as j (j.id)}
            {@const r = j.resumo}
            <li>
              {#if papel === 'mestre'}
                <div class="linha-card">
                  {#if onarrastar}<div class="alca" role="button" tabindex="-1" aria-label="Arraste até o mapa para criar o token" title="Arraste até o mapa" onpointerdown={(e) => onarrastar(e, j)}><GripVertical size={14} /></div>{/if}
                  <button class="card clic" class:arrastavel={arrastavel(j)} title={arrastavel(j) ? dicaArrasto(j) : undefined} onclick={() => (abertoId = j.id)} onpointerdown={(e) => arrastavel(j) && onarrastar?.(e, j)}>{@render cartao(j, r)}<ChevronRight size={16} /></button>
                  {#if oncolocar}<button class="ib" title="Colocar no mapa" aria-label="Colocar {r?.personagem || j.nome} no mapa" onclick={() => oncolocar(j)}><MapPinPlus size={15} /></button>{/if}
                </div>
              {:else}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                <div class="card" role="group" tabindex={onescolher ? 0 : undefined} aria-current={escolhido === j.id ? 'true' : undefined} aria-label={arrastavel(j) ? (noMapa?.(j) ? "Seu personagem (já está no mapa; arraste para mover)" : "Seu personagem (arraste para o mapa)") : (r?.personagem || j.nome)} class:clic={!!onescolher} class:escolhido={escolhido === j.id} class:arrastavel={arrastavel(j)} title={arrastavel(j) ? dicaArrasto(j) : onescolher ? 'Clique para ver' : undefined} onpointerdown={(e) => arrastavel(j) && onarrastar?.(e, j)} onclick={() => onescolher?.(j)} ondblclick={() => onduplo?.(j)} onkeydown={(e) => e.key === 'Enter' && onescolher?.(j)}>{@render cartao(j, r)}</div>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
      {#if papel === 'mestre' && registrados.length}
        <section class="reg" aria-label="Perfis da campanha">
          <h4>Perfis da campanha ({registrados.length})</h4>
          {#if offlines.length === 0}<p class="vazio">Todos os perfis registrados estão online.</p>{/if}
          <ul>
            {#each offlines as p (p.id)}
              <li class="card reg-item">
                <div class="avatar">{#if p.avatar}<img src={p.avatar} alt="" />{:else}{inicialDe(p.personagem || p.nome)}{/if}</div>
                <div class="info">
                  <div class="nome">{p.nome}</div>
                  <div class="sub">Offline{#if p.personagem} · {p.personagem}{/if}{#if p.ultimaVez} · visto {tempoRelativo(p.ultimaVez)}{/if}</div>
                </div>
                {#if onremoverperfil}
                  {#if removendo === p.id}
                    <button class="rm" onclick={() => { onremoverperfil(p.id); removendo = null; }}>Remover</button>
                    <button class="rm" onclick={() => (removendo = null)}>Cancelar</button>
                  {:else}
                    {#if onesquecer}<button class="rm" aria-label="Esquecer o computador de {p.nome}" title="Para quem trocou de computador: a próxima entrada liga o perfil ao novo" onclick={() => { onesquecer(p.id); esquecidos = [...esquecidos, p.id]; }} disabled={esquecidos.includes(p.id)}>{esquecidos.includes(p.id) ? 'Computador esquecido' : 'Esquecer este computador'}</button>{/if}
                    <button class="rm" aria-label="Remover {p.nome} da campanha" onclick={() => (removendo = p.id)}>Remover da campanha</button>
                  {/if}
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    </div>
  {/if}
</div>

<style>
  .jog { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .lista-area { flex: 1; min-height: 0; overflow-y: auto; padding: 10px; }
  .jog.compacto { height: auto; }
  .compacto .lista-area { overflow: visible; padding: 8px 12px; }
  .compacto ul { gap: 4px; }
  .compacto .card { padding: 4px 6px; }
  .compacto .avatar { width: 32px; height: 32px; font-size: 15px; }
  .grupo-dica { margin: 0 0 6px; font-size: 11px; }
  .card.escolhido { border-color: var(--sage); background: var(--sel); }
  .hb-fila { margin-bottom: 12px; }
  .hb-fila h4 { margin: 0 0 6px; font-size: 12px; color: var(--muted); font-weight: 600; }
  .hb-det { margin: 4px 0 0; font-size: 12px; color: var(--texto-2); white-space: normal; }
  /* o nome e o que se usa numa linha, os botões embaixo */
  .livro-item { flex-wrap: wrap; justify-content: flex-end; }
  .livro-item .info { flex: 1 1 100%; }
  .livro-item .nome, .sub.quebra { white-space: normal; overflow-wrap: anywhere; }
  .reg { margin-top: 16px; }
  .reg h4 { margin: 0 0 6px; font-size: 12px; color: var(--muted); font-weight: 600; }
  .reg-item { opacity: 0.85; flex-wrap: wrap; justify-content: flex-end; }
  .reg-item .info { flex: 1 1 140px; }
  .rm { flex: none; padding: 4px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); font: inherit; font-size: 11.5px; cursor: pointer; }
  .rm:hover { background: var(--hover); color: var(--texto-forte); }
  .vazio { margin: 8px 4px; color: var(--muted); font-size: 12.5px; }
  .banda { margin: 0; padding: 6px 12px; background: color-mix(in srgb, var(--aviso) 18%, transparent); color: var(--aviso); font-size: 12px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .linha-card { display: flex; align-items: center; gap: 4px; }
  .linha-card .card { flex: 1; min-width: 0; }
  .alca { display: grid; place-items: center; flex: none; width: 16px; height: 40px; color: var(--muted); cursor: grab; touch-action: none; }
  .ib { display: grid; place-items: center; flex: none; width: 30px; height: 30px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); cursor: pointer; }
  .ib:hover { background: var(--hover); color: var(--texto-forte); }
  .card { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); font: inherit; text-align: left; }
  .card.clic { cursor: pointer; }
  .card.arrastavel { cursor: grab; touch-action: none; user-select: none; }
  .dica { font-size: 10.5px; color: var(--muted); }
  .card.clic:hover { border-color: var(--sage); background: var(--sel); }
  .avatar { flex: none; width: 44px; height: 44px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); display: grid; place-items: center; font-family: var(--serif); font-size: 20px; overflow: hidden; }
  .avatar img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .nome { font-family: var(--serif); font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sub, .meta { font-size: 11.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .barras { display: flex; flex-direction: column; gap: 3px; margin-top: 2px; }
  .b { display: grid; grid-template-columns: 20px 1fr auto; align-items: center; gap: 6px; font-size: 10.5px; color: var(--muted); }
  .trilho { height: 6px; border-radius: var(--raio-pilula); background: var(--campo); overflow: hidden; }
  .trilho span { display: block; height: 100%; width: 100%; transform-origin: left; transition: transform 0.25s ease; }
  .pv { background: #b94a48; }
  .pm { background: #4a7fb9; }
  .n { font-variant-numeric: tabular-nums; color: var(--texto-2); }
</style>
