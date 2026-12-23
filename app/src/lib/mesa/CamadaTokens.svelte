<script lang="ts">
  // Interação com os tokens: seleção (clique, Shift, área), arrasto com encaixe na grade e régua de distância, atalhos,
  // clique longo = ping, e o menu do token. O desenho fica no CanvasTokens (um canvas só). A lógica de regras está em tokens.ts.
  import CanvasTokens, { type PingVisual, type PreviaArrasto } from './CanvasTokens.svelte';
  import { janelasAbertas } from './janelasAbertas.svelte';
  import MenuToken, { type Atalho } from './MenuToken.svelte';
  import { ladoPx,
    alternarSelecao, destinosDoArrasto, encaixaNaGrade, distanciaPercorrida, novoIdToken, tokenNoPonto, todosTokens,
    type AcaoToken, type Movimento, type Token,
  } from './tokens';
  import { tokensEditaveis } from './selecaoArea';
  import type { CamadaId, Pagina } from './paginas';
  import type { Recorte } from './recortes';
  import type { MolduraId } from '../regras/molduras';
  import type { VistaMapa } from './mapa';
  import type { ContextoGrade } from './geometria';
  import { configMesa } from '../configMesa';
  import { caminhoCruza, type Seg } from './visibilidade';

  let {
    mapaEl, pagina, vista, largura, altura, grade, ehMestre, camadaAtiva, ferramenta, ferramentaLuz = '', barrasEscondidas = false, selecionados = $bindable([]), urlDaImagem, urlDoRecorte, daVez, pings, versao,
    condicoes, donos, mirando = false, bloqueios = [], recuarMenu = false, menuId = $bindable(null), tracando = false, atalhosDe = () => [], onatalho = () => {}, onmover, onacao, onping, onpv, pontosLocais = (t) => t, oniniciativa, onficha, onimagem, onconfigurar = () => {}, onaviso = () => {}, molduraDe,
  }: {
    molduraDe?: (t: Token) => MolduraId | undefined;
    mapaEl: HTMLElement | undefined;
    pagina: Pagina;
    vista: VistaMapa;
    largura: number;
    altura: number;
    grade: ContextoGrade;
    ehMestre: boolean;
    camadaAtiva: CamadaId;
    /** há outro painel/menu aberto: o mini-menu do token fica quieto para não cobri-lo */
    recuarMenu?: boolean;
    ferramenta: string;
    /** ferramenta da camada Luz (a troca dela também fecha o menu do token) */
    ferramentaLuz?: string;
    /** esconde as barras de PV/PM de todos os tokens (tecla Tab) */
    barrasEscondidas?: boolean;
    selecionados?: string[];
    urlDaImagem: (t: Token) => string | null;
    urlDoRecorte?: (r: Recorte) => string | null;
    daVez: readonly string[];
    pings: readonly PingVisual[];
    versao: number;
    condicoes: { id: string; nome: string }[];
    /** modo mira do combate: o clique no mapa é da mira */
    mirando?: boolean;
    donos: { id: string; nome: string }[];
    /** Fase 9: paredes e portas fechadas que barram o arrasto (vazio = luz dinâmica desligada). O mestre nunca é barrado (move qualquer token, inclusive de jogador, sem Alt); só o jogador é. */
    bloqueios?: readonly Seg[];
    /** token cujo submenu foi aberto por clique (qualquer camada, ferramenta ou painel aberto); null = nenhum */
    menuId?: string | null;
    /** o mapa está no meio de um traço (parede, ponto de parede): o clique no token não abre o submenu */
    tracando?: boolean;
    /** atalhos do painel lateral oferecidos para este token (a mesa decide por permissão e tipo) */
    atalhosDe?: (t: Token) => Atalho[];
    onatalho?: (a: Atalho, t: Token) => void;
    /** posições novas (mestre aplica direto; jogador manda ao servidor) */
    onmover: (movs: Movimento[]) => void;
    /** só o mestre */
    onacao: (a: AcaoToken) => void;
    onping: (x: number, y: number, puxar: boolean) => void;
    onpv: (t: Token, alvo: 'pv' | 'pm', valor: number, max: number) => void;
    /** PV/PM mostrados no menu do token do próprio jogador (vêm da ficha dele, sem esperar a rede) */
    pontosLocais?: (t: Token) => Token;
    oniniciativa: (ids: string[]) => void;
    onficha: (t: Token) => void;
    onimagem: (id: string) => void;
    /** abrir a configuração em lote da seleção (vários tokens) */
    onconfigurar?: () => void;
    /** aviso curto na tela (token travado, parede no caminho) */
    onaviso?: (texto: string) => void;
  } = $props();

  const LONGO_MS = 550;
  const MOVE_MIN = 5;

  const todos = $derived(todosTokens(pagina));
  // O mestre não mexe no que está travado (o token ou a camada dele); o menu de contexto continua oferecendo destravar.
  // Tokens e Mestre andam juntos para o mestre: o token oculto (camada Mestre) continua selecionável sem trocar de camada.
  // A regra está em selecaoArea.ts (a seleção em área usa a mesma). Na ordem de desenho: o último fica por cima.
  const acessiveis = $derived(tokensEditaveis(pagina, ehMestre, camadaAtiva));
  const ativo = $derived(ferramenta === 'selecionar');

  // limpa a seleção do que sumiu ou saiu da camada
  $effect(() => {
    const ok = new Set(acessiveis.map((t) => t.id));
    if (selecionados.some((id) => !ok.has(id))) selecionados = selecionados.filter((id) => ok.has(id));
  });

  let previa = $state.raw<PreviaArrasto | null>(null);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = mapaEl!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mundo = (e: { clientX: number; clientY: number }) => {
    const p = local(e);
    return { x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom };
  };
  const unidade = (u: string) => (u === 'm' ? 'm' : u);

  function aoApertar(e: PointerEvent) {
    if (!ativo || e.button !== 0 || !mapaEl) return;
    const alvo = e.target as HTMLElement;
    if (alvo.closest('.flutua, .mira-camada')) return;
    const p0 = mundo(e);
    const hit = tokenNoPonto(acessiveis, p0, pagina.celulaPx);
    const comShift = e.shiftKey;
    const inicioTela = { x: e.clientX, y: e.clientY };

    if (hit) {
      e.stopPropagation();
      e.preventDefault();
      if (comShift) {
        selecionados = alternarSelecao(selecionados, hit.id, true);
        return;
      }
      if (!selecionados.includes(hit.id)) selecionados = [hit.id];
      arrastar(e, hit, p0);
      return;
    }
    // vazio: o arrasto vira seleção por área (SelecaoArea); clique solto limpa; clique longo parado vira ping
    let moveu = false;
    let longo: ReturnType<typeof setTimeout> | undefined = setTimeout(() => {
      longo = undefined;
      if (!moveu) onping(p0.x, p0.y, comShift && ehMestre);
    }, LONGO_MS);
    const mexer = (ev: PointerEvent) => {
      if (!moveu && Math.hypot(ev.clientX - inicioTela.x, ev.clientY - inicioTela.y) < MOVE_MIN) return;
      moveu = true;
      clearTimeout(longo);
      longo = undefined;
    };
    const soltar = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      clearTimeout(longo);
      if (!moveu && !comShift && ev.type === 'pointerup') {
        if (selecionados.length) selecionados = [];
      }
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  }

  function arrastar(e: PointerEvent, lider: Token, p0: { x: number; y: number }) {
    const tokens = acessiveis.filter((t) => selecionados.includes(t.id));
    const limite = { largura: pagina.colunas * pagina.celulaPx, altura: pagina.linhas * pagina.celulaPx };
    const inicio = { x: e.clientX, y: e.clientY };
    let movendo = false;
    let movs: Movimento[] = [];
    let bloqueado = false;
    let avisado = false;
    const mexer = (ev: PointerEvent) => {
      if (!movendo && Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < MOVE_MIN) return;
      movendo = true;
      // o mestre travou: o token do jogador nem sai do lugar (o servidor também recusa)
      if (!ehMestre && tokens.some((t) => t.travado)) {
        if (!avisado) onaviso('O mestre travou este token: não dá para movê-lo agora.');
        avisado = true;
        return;
      }
      const q = mundo(ev);
      movs = destinosDoArrasto(tokens, lider.id, { x: q.x - p0.x, y: q.y - p0.y }, grade, limite, encaixaNaGrade(pagina.grade.encaixar, lider, ev.altKey));
      const d = movs.find((m) => m.id === lider.id);
      if (!d) return;
      bloqueado = bloqueios.length > 0 && !ehMestre && tokens.some((t) => movs.some((m) => m.id === t.id && caminhoCruza({ x: t.x, y: t.y }, m, bloqueios)));
      const dist = distanciaPercorrida({ x: lider.x, y: lider.y }, d, grade);
      const n = Math.round(dist.valor * 100) / 100;
      const c = Math.round(dist.celulas * 100) / 100;
      previa = { movs, origem: { x: lider.x, y: lider.y }, destino: { x: d.x, y: d.y }, rotulo: bloqueado ? 'Bloqueado por uma parede ou porta fechada' : `${n} ${unidade(grade.escala.unidade)} · ${c} ${c === 1 ? 'quadrado' : 'quadrados'}`, bloqueado };
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      window.removeEventListener('keydown', tecla, true);
      const confirmar = ev.type === 'pointerup' && movendo && !bloqueado;
      previa = null;
      if (movendo) calarMenu(lider.id);
      if (ev.type === 'pointerup' && movendo && bloqueado) onaviso('Há uma parede ou porta fechada no caminho.');
      const mudou = movs.filter((m) => tokens.some((t) => t.id === m.id && (t.x !== m.x || t.y !== m.y)));
      if (confirmar && mudou.length) onmover(mudou);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        movs = [];
        movendo = false;
        bloqueado = false;
        previa = null;
      }
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
    window.addEventListener('keydown', tecla, true);
  }

  // nome ao passar o mouse (Configurações): o token visível sob o ponteiro, de qualquer camada
  let hoverId = $state<string | null>(null);
  function aoPassar(e: PointerEvent) {
    if (e.buttons !== 0 || (e.target as HTMLElement).closest?.('.flutua')) return void (hoverId = null);
    const visiveis = todos.filter((x) => ehMestre || x.camada !== 'mestre').map((x) => x.token);
    hoverId = tokenNoPonto(visiveis, mundo(e), pagina.celulaPx)?.id ?? null;
  }
  $effect(() => {
    const el = mapaEl;
    if (!el || !$configMesa.nomeAoPassar) {
      hoverId = null;
      return;
    }
    const sair = () => (hoverId = null);
    el.addEventListener('pointermove', aoPassar);
    el.addEventListener('pointerleave', sair);
    return () => {
      el.removeEventListener('pointermove', aoPassar);
      el.removeEventListener('pointerleave', sair);
    };
  });

  // ---------- clique no token = submenu ----------
  // Um clique (menos de MOVE_MIN px, menos de LONGO_MS, sem Shift/Ctrl) num token visível abre o submenu dele com QUALQUER camada ativa,
  // painel aberto ou ferramenta, sem atrapalhar nada: o ouvinte fica na janela (fase de captura, antes dos outros) e só OBSERVA, não
  // consome o evento. Arrastar passa do limite e não abre; Shift/Ctrl são seleção múltipla; clique longo é ping. Ferramentas que
  // desenham no clique (Desenhar, Texto, Régua, Efeitos) ficam com o clique, a menos que Alt esteja apertado; o traço de parede/porta
  // da camada Luz também (`tracando`). Clique no vazio fecha o submenu. Ver o relatório (Fase 9, parte B).
  const FERRAMENTAS_QUE_DESENHAM = ['desenhar', 'borracha', 'texto', 'regua', 'fx'];
  function aoClicarParaMenu(e: PointerEvent) {
    if (e.button !== 0 || !mapaEl || !(e.target instanceof Node) || !mapaEl.contains(e.target)) return;
    if ((e.target as HTMLElement).closest?.('.flutua, .mira-camada, .fx-camada')) return;
    const p0 = mundo(e);
    const visiveis = todos.filter((x) => ehMestre || x.camada !== 'mestre').map((x) => x.token);
    const alvo = tokenNoPonto(visiveis, p0, pagina.celulaPx);
    const inicio = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    const multi = e.shiftKey || e.ctrlKey || e.metaKey;
    const alt = e.altKey;
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointerup', fim, true);
      window.removeEventListener('pointercancel', fim, true);
      if (ev.type !== 'pointerup' || Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) >= MOVE_MIN || ev.timeStamp - inicio.t >= LONGO_MS) return;
      if (multi) return void (menuId = null);
      if (tracando || (FERRAMENTAS_QUE_DESENHAM.includes(ferramenta) && !alt)) return;
      menuId = alvo ? alvo.id : null;
    };
    window.addEventListener('pointerup', fim, true);
    window.addEventListener('pointercancel', fim, true);
  }
  $effect(() => {
    window.addEventListener('pointerdown', aoClicarParaMenu, true);
    return () => window.removeEventListener('pointerdown', aoClicarParaMenu, true);
  });
  // trocar de ferramenta fecha o menu do token; o mini-menu do token selecionado só volta com uma nova seleção/clique
  let fechadoPorTroca = $state(false);
  let chaveFerr: string | null = null;
  $effect(() => {
    const k = `${ferramenta}|${ferramentaLuz}`;
    if (chaveFerr !== null && k !== chaveFerr) {
      menuId = null;
      fechadoPorTroca = true;
    }
    chaveFerr = k;
  });
  $effect(() => {
    void selecionados.join(',');
    fechadoPorTroca = false;
  });
  // o token sumiu (apagado, mudou de página, ficou fora da visão) ou há seleção múltipla: o submenu fecha
  $effect(() => {
    if (menuId && !todos.some((x) => x.token.id === menuId && (ehMestre || x.camada !== 'mestre'))) menuId = null;
    else if (menuId && selecionados.length > 1) menuId = null;
  });
  const alvoMenu = $derived(menuId ? (todos.find((x) => x.token.id === menuId) ?? null) : null);
  const podeEditarToken = (t: Token) => ehMestre;
  /** caixas (px do mapa) dos tokens que o menu não pode tapar: todos os que dá para clicar, menos o dono do menu */
  function caixasDosOutros(id: string) {
    return todos
      .filter((x) => x.token.id !== id && (ehMestre || x.camada !== 'mestre'))
      .map(({ token: t }) => {
        const x = t.x * vista.zoom + vista.x;
        const y = t.y * vista.zoom + vista.y;
        const m = (ladoPx(t, pagina.celulaPx) * vista.zoom) / 2;
        return { x0: x - m, y0: y - m, x1: x + m, y1: y + m };
      });
  }

  // captura antes do pan e das anotações
  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    el.addEventListener('pointerdown', aoApertar, true);
    return () => el.removeEventListener('pointerdown', aoApertar, true);
  });

  /** token recém-arrastado ou recém-colocado: o mini-menu da seleção não abre sozinho (um clique nele abre) */
  let calado = $state<string | null>(null);
  export function calarMenu(id: string | null) {
    calado = id;
    menuId = null;
  }

  // ---------- ações do mestre ----------
  const unico = $derived(ehMestre && selecionados.length === 1 ? (todos.find((x) => x.token.id === selecionados[0]) ?? null) : null);
  /** duplica os tokens dados (padrão: a seleção); usado também pelo menu de contexto */
  export function duplicar(alvos: string[] = selecionados) {
    if (!ehMestre || !alvos.length) return;
    const existentes = todos.map((x) => x.token.id);
    const novosIds: string[] = [];
    for (const _ of alvos) novosIds.push(novoIdToken([...existentes, ...novosIds]));
    onacao({ t: 'duplicar', ids: [...alvos], novosIds, deslocamento: { x: pagina.celulaPx, y: pagina.celulaPx } });
    selecionados = novosIds;
  }
  export function excluir(alvos: string[] = selecionados) {
    if (!ehMestre || !alvos.length) return;
    onacao({ t: 'remover', ids: [...alvos] });
    selecionados = selecionados.filter((id) => !alvos.includes(id));
  }
  function teclado(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (e.key === 'Escape' && menuId && !el?.closest?.('input, textarea, select, [contenteditable="true"]')) {
      menuId = null;
      return;
    }
    if (!ehMestre || !ativo) return;
    if (el?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (!selecionados.length) return;
    if (mirando) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      excluir();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      duplicar();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '[' || e.key === ']')) {
      // Ctrl+] sobe um passo, Ctrl+[ desce; com Shift vai até o topo / o fundo
      e.preventDefault();
      const sobe = e.key === ']';
      onacao({ t: 'ordem', ids: [...selecionados], como: e.shiftKey ? (sobe ? 'topo' : 'fundo') : sobe ? 'frente' : 'tras' });
    } else if (e.key === '[' || e.key === ']') {
      onacao({ t: 'girar', ids: [...selecionados], graus: e.key === ']' ? 45 : -45 });
    } else if (e.key === 'Escape') {
      selecionados = [];
    }
  }
</script>

<svelte:window onkeydown={teclado} />

<CanvasTokens {pagina} {vista} {largura} {altura} {selecionados} {ehMestre} {urlDaImagem} {urlDoRecorte} {daVez} {previa} retangulo={null} {pings} {versao} {hoverId} {barrasEscondidas} {molduraDe} />

{#if (alvoMenu || (unico && unico.token.id !== calado && !recuarMenu && !fechadoPorTroca)) && !previa && !mirando}
  {@const alvo = (alvoMenu ?? unico)!}
  <MenuToken
    token={pontosLocais(alvo.token)}
    mapaL={largura}
    mapaA={altura}
    vizinhos={caixasDosOutros(alvo.token.id)}
    janelas={[...janelasAbertas.values()]}
    onpontos={(a, valor, max) => (!ehMestre || alvo.token.ligacao?.tipo === 'jogador' ? onpv(alvo.token, a, valor, max) : onacao({ t: 'mudar', id: alvo.token.id, patch: { barras: { ...alvo.token.barras, [a]: { v: valor, max } } } }))}
    camada={alvo.camada}
    {vista}
    celulaPx={pagina.celulaPx}
    {condicoes}
    {donos}
    podeFicha={alvo.token.ligacao?.tipo === 'jogador'}
    editavel={podeEditarToken(alvo.token)}
    podePontos={!ehMestre && alvo.token.meu === true}
    disponiveis={atalhosDe(alvo.token)}
    onatalho={(a) => onatalho(a, alvo.token)}
    onfechar={menuId ? () => (menuId = null) : undefined}
    onmudar={(patch) => onacao({ t: 'mudar', id: alvo.token.id, patch })}
    oncamada={(c) => onacao({ t: 'camada', ids: [alvo.token.id], para: c })}
    ongirar={(g) => onacao({ t: 'girar', ids: [alvo.token.id], graus: g })}
    onduplicar={() => duplicar([alvo.token.id])}
    onexcluir={() => excluir([alvo.token.id])}
    oniniciativa={() => oniniciativa([alvo.token.id])}
    onficha={() => onficha(alvo.token)}
    onpv={(a, valor, max) => onpv(alvo.token, a, valor, max)}
    onimagem={() => onimagem(alvo.token.id)}
  />
{:else if ehMestre && selecionados.length > 1 && !previa && !mirando}
  <div class="multi flutua" role="toolbar" aria-label="Vários tokens selecionados">
    <span>{selecionados.length} tokens</span>
    <button onclick={onconfigurar} title="Mudar vários tokens de uma vez (cor, forma, barras, visão...)">Configurar</button>
    <button onclick={() => oniniciativa([...selecionados])}>Iniciativa</button>
    <button onclick={() => onacao({ t: 'camada', ids: [...selecionados], para: 'tokens' })}>Tokens</button>
    <button onclick={() => onacao({ t: 'camada', ids: [...selecionados], para: 'mestre' })}>Mestre</button>
    <button onclick={() => onacao({ t: 'camada', ids: [...selecionados], para: 'frente' })}>Frente</button>
    <button onclick={() => duplicar()}>Duplicar</button>
    <button onclick={() => excluir()}>Excluir</button>
  </div>
{/if}

<style>
  .multi { position: absolute; z-index: 4; left: 50%; bottom: 70px; transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 6px 10px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); font-size: 12.5px; color: var(--texto); }
  .multi button { padding: 4px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .multi button:hover { background: var(--hover); }
</style>
