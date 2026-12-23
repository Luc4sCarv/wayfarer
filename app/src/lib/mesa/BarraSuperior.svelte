<script lang="ts">
  // Barra superior fixa da mesa (só na largura da área do mapa): ferramentas | camadas (mestre) | Combate, Chat flutuante.
  // Clicar na camada ativa abre/fecha o painel flutuante com as ferramentas dela (quem o desenha é a MesaJogador, sob o botão).
  // Só desenha e avisa: o que cada botão faz fica na MesaJogador. O botão da ponta recolhe a barra para ver só o mapa.
  import { CircleUser, Crown, Map as MapaIcone, Layers, Lightbulb, EyeOff, Lock, List, Menu, Swords, MessageSquare, ChevronUp, ChevronDown, Settings, CircleQuestionMark, LogOut } from 'lucide-svelte';
  import MenuContexto from './MenuContexto.svelte';
  import Ponte from './Ponte.svelte';
  import type { PonteBarra } from './mapa';
  import { menusRecolhidos } from './menus';
  import { CAMADAS, type CamadaId, type CamadasPagina } from './paginas';
  import type { ItemContexto } from './menuContexto';
  import type { Snippet } from 'svelte';

  export interface FerrBarra { id: string; nome: string; curto: string; icone: typeof Menu }

  let {
    ehMestre, ferramentas, botaoAtivo, temPainel, painelAberto, onferramenta,
    camadas, ativa, oncamada, onvisivel, ontravar, listaAberta = false, onlista,
    combateOk = true, combateAberto = false, oncombate, chatAberto = false, chatNaoLidas = 0, onchat, chatMinimizado = false,
    menuAberto = $bindable(false), onconfig, onajuda, onsair,
    temPainelCamada = false, painelCamadaAberto = false, larguraMesa = 1200, compacta = false, ponte = null, turno,
  }: {
    /** combate em andamento: rodada e vez, dentro da barra (ausente = sem combate) */
    turno?: Snippet;
    ehMestre: boolean;
    ferramentas: FerrBarra[];
    botaoAtivo: (id: string) => boolean;
    temPainel: (id: string) => boolean;
    painelAberto: string | null;
    onferramenta: (id: string, botao: HTMLElement) => void;
    camadas: CamadasPagina;
    ativa: CamadaId;
    /** clicou numa camada (a MesaJogador ativa, abre ou fecha o painel dela, ancorado no botão) */
    oncamada: (c: CamadaId, botao: HTMLElement) => void;
    onvisivel: (c: 'tokens' | 'mapa' | 'frente', v: boolean) => void;
    ontravar: (c: 'tokens' | 'mapa' | 'frente' | 'mestre', v: boolean) => void;
    listaAberta?: boolean;
    onlista: (botao: HTMLElement) => void;
    /** o jogador só tem Combate quando está numa mesa em rede */
    combateOk?: boolean;
    combateAberto?: boolean;
    oncombate: () => void;
    chatAberto?: boolean;
    /** sussurros não lidos (mostrado só com o chat fora da tela; a mesa manda 0 quando ele está à vista) */
    chatNaoLidas?: number;
    onchat: () => void;
    /** Y8b: o chat está minimizado: aparece um ícone pequeno ao lado do botão, que o restaura */
    chatMinimizado?: boolean;
    menuAberto?: boolean;
    onconfig: () => void;
    onajuda: () => void;
    onsair: () => void;
    /** a camada ativa tem painel de ferramentas */
    temPainelCamada?: boolean;
    painelCamadaAberto?: boolean;
    /** largura da área da mesa (a barra tem a mesma): estreita demais, os rótulos somem e ficam só os ícones */
    larguraMesa?: number;
    /** opção "Barra superior compacta": botões baixos, só ícones */
    compacta?: boolean;
    /** ligação com o painel aberto sob um botão (calculada pela mesa; x/w na largura da barra, h a partir da borda de baixo) */
    ponte?: PonteBarra | null;
  } = $props();
  let altBarra = $state(0);
  const tamIcone = $derived(compacta ? 15 : 18);
  // com o turno na barra sobra menos lugar: os rótulos saem antes
  const soIcones = $derived(compacta || larguraMesa <= (ehMestre ? 840 : 560) + (turno ? 360 : 0));

  const recolhida = $derived($menusRecolhidos['barra-superior'] === true);
  const icones = { tokens: CircleUser, mestre: Crown, mapa: MapaIcone, frente: Layers, luz: Lightbulb };

  const dado = (id: CamadaId) => (CAMADAS.find((c) => c.id === id)?.semOlho ? null : camadas[id as 'tokens' | 'mapa' | 'frente' | 'mestre']);
  const oculta = (id: CamadaId) => id !== 'mestre' && id !== 'luz' && camadas[id as 'tokens' | 'mapa' | 'frente'].visivel === false;
  const travada = (id: CamadaId) => dado(id)?.travada === true;

  // botão direito numa camada: Mostrar/Ocultar e Travar
  let ctx = $state<{ x: number; y: number; id: CamadaId } | null>(null);
  const ctxItens = $derived.by<ItemContexto[]>(() => {
    if (!ctx) return [];
    const c = CAMADAS.find((x) => x.id === ctx!.id)!;
    const l: ItemContexto[] = [];
    if (!c.semOlho && !c.secreta) l.push({ id: 'visivel', rotulo: oculta(c.id) ? 'Mostrar aos jogadores' : 'Ocultar dos jogadores' });
    if (!c.semOlho) l.push({ id: 'travar', rotulo: travada(c.id) ? 'Destravar a camada' : 'Travar a camada' });
    return l;
  });
  function executar(item: string) {
    const id = ctx?.id;
    ctx = null;
    if (!id) return;
    if (item === 'visivel') onvisivel(id as 'tokens' | 'mapa' | 'frente', oculta(id));
    else if (item === 'travar') ontravar(id as 'tokens' | 'mapa' | 'frente' | 'mestre', !travada(id));
  }
  </script>

{#if recolhida}
  <div class="recolhida" class:com-turno={!!turno}>
    {#if turno}<div class="turno">{@render turno()}</div>{/if}
    <button class="rec-btn" title="Mostrar a barra superior" aria-label="Mostrar a barra superior" aria-expanded="false" onclick={() => menusRecolhidos.alternar('barra-superior')}><ChevronDown size={14} /></button>
  </div>
{:else}
  <div class="barra-sup" class:mestre={ehMestre} class:so-icones={soIcones} class:compacta bind:clientHeight={altBarra} role="toolbar" aria-label="Barra da mesa">
    <div class="grupo">
      <div class="rel">
        <button class="b" class:ativo={menuAberto} title="Menu da mesa" aria-label="Menu da mesa" aria-haspopup="menu" aria-expanded={menuAberto} onclick={() => (menuAberto = !menuAberto)}><Menu size={tamIcone} /><span class="nm">Menu</span></button>
        {#if menuAberto}
          <div class="dropdown" role="menu">
            <button role="menuitem" onclick={() => { menuAberto = false; onconfig(); }}><Settings size={14} /> Configurações da mesa</button>
            <button role="menuitem" onclick={() => { menuAberto = false; onajuda(); }}><CircleQuestionMark size={14} /> Ajuda da mesa</button>
            <button role="menuitem" onclick={onsair}><LogOut size={14} /> Sair da mesa</button>
          </div>
        {/if}
      </div>
      {#each ferramentas as f (f.id)}
        <button class="b" class:ativo={botaoAtivo(f.id)} class:tem-painel={temPainel(f.id)} title={f.nome} aria-label={f.nome} aria-pressed={botaoAtivo(f.id)} aria-expanded={temPainel(f.id) ? painelAberto === f.id : undefined} onclick={(e) => onferramenta(f.id, e.currentTarget)}>
          <f.icone size={tamIcone} /><span class="nm">{f.curto}</span>
        </button>
      {/each}
    </div>

    {#if ehMestre}
      <span class="sep" aria-hidden="true"></span>
      <div class="grupo" role="group" aria-label="Camadas">
        {#each CAMADAS.filter((x) => !x.emBreve) as c (c.id)}
          {@const Icone = icones[c.id]}
          <button
            class="b camada"
            class:ativo={ativa === c.id}
            class:aberta={ativa === c.id && painelCamadaAberto && temPainelCamada}
            aria-expanded={ativa === c.id && temPainelCamada ? painelCamadaAberto : undefined}
            class:travada={travada(c.id)}
            class:oculta={oculta(c.id)}
            aria-pressed={ativa === c.id}
            aria-label={c.nome}
            title={`${c.nome}: ${c.dica}${ativa === c.id && temPainelCamada ? ' Clique de novo para as ferramentas da camada.' : ''}${travada(c.id) ? ' (travada)' : ''}${oculta(c.id) ? ' (oculta dos jogadores)' : ''}${c.semOlho ? "" : " Botão direito: mostrar/ocultar e travar."}`}
            onclick={(e) => oncamada(c.id, e.currentTarget)}
            oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); ctx = { x: r.left, y: r.bottom + 4, id: c.id }; }}
          >
            <Icone size={tamIcone} /><span class="nm">{c.nome}</span>
            {#if travada(c.id) || oculta(c.id)}
              <span class="ind" aria-hidden="true">{#if travada(c.id)}<Lock size={10} />{/if}{#if oculta(c.id)}<EyeOff size={10} />{/if}</span>
            {/if}
          </button>
        {/each}
        <button class="b" class:ativo={listaAberta} title="Camadas e conteúdo" aria-label="Camadas e conteúdo" aria-pressed={listaAberta} onclick={(e) => onlista(e.currentTarget)}><List size={tamIcone} /><span class="nm">Camadas</span></button>
      </div>
    {/if}

    <span class="sep" aria-hidden="true"></span>
    <div class="grupo">
      {#if combateOk}
        <button class="b" class:ativo={combateAberto} title="Combate: abre a janela da iniciativa" aria-label="Combate" aria-pressed={combateAberto} onclick={oncombate}><Swords size={tamIcone} /><span class="nm">Combate</span></button>
      {/if}
      <button class="b" class:ativo={chatAberto} title="Chat flutuante: abre o chat numa janela sobre o mapa" aria-label="Chat flutuante" aria-pressed={chatAberto} onclick={onchat}><MessageSquare size={tamIcone} /><span class="nm">Chat</span>{#if chatNaoLidas > 0 && !chatMinimizado}<span class="selo" role="status" aria-label="{chatNaoLidas} sussurro(s) não lido(s)">{chatNaoLidas}</span>{/if}</button>
      {#if chatMinimizado}
        <button class="mini" title="Chat minimizado: clique para abrir de novo" aria-label="Restaurar o Chat flutuante minimizado" onclick={onchat}><MessageSquare size={14} />{#if chatNaoLidas > 0}<span class="selo" role="status" aria-label="{chatNaoLidas} sussurro(s) não lido(s)">{chatNaoLidas}</span>{/if}</button>
      {/if}
    </div>

    {#if turno}<div class="turno">{@render turno()}</div>{/if}

    {#if ponte && altBarra > 0}<Ponte x={ponte.x} y={altBarra - 1} largura={ponte.w} altura={ponte.h} />{/if}
    <button class="rec-btn fim" title="Recolher a barra superior (ver só o mapa)" aria-label="Recolher a barra superior" aria-expanded="true" onclick={() => { menuAberto = false; menusRecolhidos.alternar('barra-superior'); }}><ChevronUp size={14} /></button>
  </div>

{/if}

{#if ctx && ctxItens.length}
  <MenuContexto x={ctx.x} y={ctx.y} itens={ctxItens} rotulo="Menu da camada" onescolher={executar} onfechar={() => (ctx = null)} />
{/if}

<style>
  .turno { display: flex; align-items: center; min-width: 0; margin-left: auto; }
  .turno + .fim { margin-left: 0; }
  .barra-sup { position: relative; z-index: 20; flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 3px 6px; background: var(--painel); border-bottom: 1px solid var(--borda); color: var(--texto-2); }
  .grupo { display: flex; align-items: center; gap: 2px; }
  .sep { align-self: stretch; width: 1px; margin: 4px 4px; background: var(--borda-forte, var(--borda)); }
  .mini { position: relative; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--borda-forte, var(--borda)); border-radius: var(--raio); background: none; color: var(--texto-2); cursor: pointer; }
  .mini:hover { background: var(--hover); color: var(--texto-forte); }
  .rel { position: relative; }
  .b { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 46px; height: 42px; padding: 0 4px; border: 0; border-radius: var(--raio); background: none; color: var(--texto-2); cursor: pointer; }
  .b:hover { background: var(--hover); color: var(--texto-forte); }
  .b.ativo { background: var(--sage-escuro); color: var(--sage); }
  .b.travada:not(.ativo) { color: var(--aviso); }
  .b.oculta { opacity: 0.8; }
  .selo { position: absolute; top: 1px; right: 3px; min-width: 15px; height: 15px; padding: 0 3px; box-sizing: border-box; border-radius: 999px; background: var(--aviso); color: var(--janela); font-size: 10px; font-weight: 700; line-height: 15px; text-align: center; }
  .nm { font-size: 9.5px; line-height: 1; font-weight: 600; white-space: nowrap; }
  .ind { position: absolute; top: 2px; right: 2px; display: flex; gap: 1px; color: var(--aviso); }
  .b.tem-painel::after { content: ''; position: absolute; right: 3px; bottom: 3px; border: 3.5px solid transparent; border-right-color: currentColor; border-bottom-color: currentColor; opacity: 0.7; }
  .b.camada.aberta { background: var(--hover); color: var(--texto-forte); }
  .rec-btn { display: grid; place-items: center; width: 22px; height: 22px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .rec-btn:hover { background: var(--hover); color: var(--texto-forte); }
  .fim { margin-left: auto; flex: none; }
  .recolhida { position: relative; z-index: 20; flex: none; display: flex; justify-content: flex-end; height: 18px; background: var(--painel); border-bottom: 1px solid var(--borda); }
  .recolhida .rec-btn { width: 28px; height: 18px; }
  .recolhida.com-turno { height: auto; min-height: 30px; align-items: center; padding: 2px 6px; gap: 8px; }
  .dropdown { position: absolute; top: calc(100% + 4px); left: 0; z-index: 30; min-width: 200px; padding: 4px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); display: flex; flex-direction: column; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); }
  .dropdown button { display: flex; align-items: center; gap: 8px; white-space: nowrap; padding: 8px 10px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  .dropdown button:hover { background: var(--menu-hover); }
  /* área da mesa estreita: só ícones (a dica fica no title), sem quebrar a barra em duas linhas */
  .so-icones .nm { display: none; }
  .so-icones .b { min-width: 34px; height: 34px; }
  .so-icones.mestre { gap: 4px; padding: 3px 4px; }
  /* compacta: barra bem mais baixa (cerca de 30 px contra 49), separadores finos */
  .barra-sup.compacta { gap: 3px; padding: 1px 4px; }
  .barra-sup.compacta .b { min-width: 30px; height: 28px; padding: 0 3px; border-radius: var(--raio-p); }
  .barra-sup.compacta .sep { margin: 4px 2px; }
  .barra-sup.compacta .rec-btn { width: 20px; height: 20px; }
  .barra-sup.compacta .selo { top: 0; right: 0; min-width: 13px; height: 13px; font-size: 9px; line-height: 13px; }
  .barra-sup.compacta .ind { top: 0; right: 0; }
  .barra-sup.compacta .b.tem-painel::after { right: 2px; bottom: 2px; border-width: 3px; }
</style>
