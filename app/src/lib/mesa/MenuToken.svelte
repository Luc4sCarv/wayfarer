<script lang="ts">
  // Menu do token selecionado (só o mestre): botões redondos em volta do token (como na referência 13). Cada botão abre
  // um quadro pequeno ao lado: barras, PV/PM, condições, configurações e camada. Tudo vira ação do reducer de tokens.
  import { HeartPulse, Settings, CircleDot, Eye, X, FileText, Swords, Dices, MessageCircle, Lightbulb, StickyNote, ChevronRight } from 'lucide-svelte';
  import {
    ALCANCE_VISAO_MAX, CATEGORIAS_TAMANHO, CELULAS_MAX, COLOSSAL_MIN, CORES_TOKEN, VIS_BARRAS, celulasDaCategoria, barraNova,
    type CamadaToken, type CategoriaTamanho, type Token, type VisBarras,
  } from './tokens';
  import type { VistaMapa } from './mapa';
  import PvPmMini from './PvPmMini.svelte';
  import { movel, type Lugar } from '../ui/mover';
  import { posicaoPilha, posicaoQuadro, recorteDosVizinhos, type Caixa } from './menuTokenAjuda';

  /** atalhos que abrem no painel lateral (aba Token, Ficha, Iniciativa ou Chat) */
  export type Atalho = 'ficha' | 'iniciativa' | 'condicoes' | 'pv' | 'rolar' | 'sussurrar' | 'luz' | 'notas';

  let { token, camada, vista, celulaPx, mapaL = 0, mapaA = 0, vizinhos = [], janelas = [], onpontos, condicoes, donos, podeFicha, editavel = true, podePontos = false, disponiveis = ['condicoes', 'pv'], onatalho = () => {}, onfechar, onmudar, oncamada, ongirar, onduplicar, onexcluir, oniniciativa, onficha, onpv, onimagem }: {
    token: Token;
    camada: CamadaToken;
    vista: VistaMapa;
    celulaPx: number;
    /** tamanho da área do mapa (px): os menus nunca saem dela */
    mapaL?: number;
    mapaA?: number;
    /** caixas dos outros tokens na tela (px do mapa): o menu foge delas e, sem espaço, é recortado em volta */
    vizinhos?: Caixa[];
    /** janelas flutuantes abertas: a pilha também foge delas (estas ficam por cima, sem recorte) */
    janelas?: Caixa[];
    /** PV/PM direto no menu (mestre em qualquer token; jogador só no dele, pela ficha) */
    onpontos?: (alvo: 'pv' | 'pm', valor: number, max: number) => void;
    /** catálogo das condições (id e nome) */
    condicoes: { id: string; nome: string }[];
    /** jogadores conectados (id do perfil e nome), para escolher o dono */
    donos: { id: string; nome: string }[];
    podeFicha: boolean;
    /** pode alterar o token (mestre); fora disso só aparecem as ações de leitura */
    editavel?: boolean;
    /** o jogador, no token dele: só o mini-controle de PV/PM (vai para a ficha dele) */
    podePontos?: boolean;
    /** atalhos oferecidos a quem clicou (depende de permissão e do tipo do token) */
    disponiveis?: Atalho[];
    onatalho?: (a: Atalho) => void;
    /** fecha o menu (quando ele foi aberto por clique no token) */
    onfechar?: () => void;
    onmudar: (patch: Partial<Token>) => void;
    oncamada: (c: CamadaToken) => void;
    ongirar: (graus: number) => void;
    onduplicar: () => void;
    onexcluir: () => void;
    oniniciativa: () => void;
    onficha: () => void;
    /** token ligado a jogador: PV/PM vão para a ficha dele */
    onpv: (alvo: 'pv' | 'pm', valor: number, max: number) => void;
    onimagem: () => void;
  } = $props();

  type Quadro = 'barras' | 'config';
  let mais = $state(false);
  // trocar de token fecha os quadros (o objeto do token é recriado a cada edição; só o id conta)
  let idAnterior = '';
  $effect(() => {
    const id = token.id;
    if (id === idAnterior) return;
    idAnterior = id;
    quadro = null;
    mais = false;
  });
  let quadro = $state<Quadro | null>(null);
  /** o quadro arrastado fica onde foi deixado enquanto está aberto; ao abrir de novo, volta para o lado do token */
  let levado = $state<Lugar | null>(null);
  $effect(() => {
    void quadro;
    levado = null;
  });
  const alternar = (q: Quadro) => (quadro = quadro === q ? null : q);

  const cx = $derived(token.x * vista.zoom + vista.x);
  const cy = $derived(token.y * vista.zoom + vista.y);
  const raio = $derived((token.celulas * celulaPx * vista.zoom) / 2 + 14);
  // só a edição do token fica aqui, com rótulo visível; girar, duplicar, excluir, camada, iniciativa e ficha estão no botão direito
  const botoes = $derived([
    { id: 'config' as const, nome: 'Token', dica: 'Configurações do token', icone: Settings, ativo: quadro === 'config', acao: () => alternar('config') },
    { id: 'barras' as const, nome: 'Barras', dica: 'Barras: quem vê', icone: Eye, ativo: quadro === 'barras', acao: () => alternar('barras') },
  ]);
  const ATALHOS: { id: Atalho; nome: string; dica: string; icone: typeof Settings; grupo: 'a' | 'mais' }[] = [
    { id: 'ficha', nome: 'Ficha', dica: 'Abrir a ficha no painel lateral', icone: FileText, grupo: 'a' },
    { id: 'iniciativa', nome: 'Iniciativa', dica: 'Pôr na iniciativa (rola) e abrir a aba Iniciativa', icone: Swords, grupo: 'a' },
    { id: 'condicoes', nome: 'Condições', dica: 'Condições do token, no painel lateral', icone: CircleDot, grupo: 'a' },
    { id: 'pv', nome: 'PV e PM', dica: 'PV e PM do token, no painel lateral', icone: HeartPulse, grupo: 'a' },
    { id: 'rolar', nome: 'Rolar', dica: 'Rolar ataque ou teste deste token (vai para o chat)', icone: Dices, grupo: 'a' },
    { id: 'sussurrar', nome: 'Sussurrar', dica: 'Abrir o chat em modo sussurro (o jogador fala com o mestre; o mestre, com o dono do token)', icone: MessageCircle, grupo: 'a' },
    { id: 'luz', nome: 'Luz e visão', dica: 'Luz e visão do token, no painel lateral', icone: Lightbulb, grupo: 'mais' },
    { id: 'notas', nome: 'Notas', dica: 'Notas do token (só o mestre vê)', icone: StickyNote, grupo: 'mais' },
  ];
  const principais = $derived(ATALHOS.filter((a) => a.grupo === 'a' && disponiveis.includes(a.id)));
  const extras = $derived(ATALHOS.filter((a) => a.grupo === 'mais' && disponiveis.includes(a.id)));

  const num = (t: string) => (t.trim() !== '' && Number.isFinite(Number(t)) ? Math.max(0, Math.round(Number(t))) : null);
  function mudarCategoria(c: CategoriaTamanho) {
    onmudar({ categoria: c, celulas: celulasDaCategoria(c, c === 'colossal' ? Math.max(COLOSSAL_MIN, token.celulas) : 6) });
  }
  // a pilha de botões vira para a esquerda / sobe / desce para não passar da borda do mapa
  let pilhaL = $state(0);
  let pilhaA = $state(0);
  const pilhaPos = $derived(posicaoPilha({ cx, cy, raio, w: pilhaL, h: pilhaA, areaL: mapaL, areaA: mapaA, vizinhos: [...vizinhos, ...janelas] }));
  const recorte = $derived(recorteDosVizinhos(cx + pilhaPos.left, cy + pilhaPos.top, pilhaL, pilhaA, vizinhos));
  // o quadro fica depois da pilha, mesmo quando ela se afastou do token
  const raioQuadro = $derived(Math.max(raio, pilhaPos.lado === 'direita' ? pilhaPos.left : -(pilhaPos.left + pilhaL)));
  let quadroL = $state(230);
  // o quadro nunca passa da borda de baixo do mapa: sobe o que precisar e, se ainda for alto, rola por dentro
  let elQuadro = $state<HTMLElement>();
  let quadroA = $state(0);
  let areaA = $state(0);
  $effect(() => {
    if (!elQuadro) return;
    areaA = (elQuadro.offsetParent as HTMLElement | null)?.clientHeight ?? 0;
  });
  const quadroPos = $derived(posicaoQuadro({ cx, cy, raio: raioQuadro, pilhaL, lado: pilhaPos.lado, quadroL, quadroA, areaL: mapaL, areaA: mapaA > 0 ? mapaA : areaA }));
</script>

<div class="menu-token flutua" style="left:{cx}px; top:{cy}px" role="toolbar" aria-label="Menu do token {token.nome}">
  <div class="pilha" bind:offsetWidth={pilhaL} bind:offsetHeight={pilhaA} style="left:{pilhaPos.left}px; top:{pilhaPos.top}px" style:clip-path={recorte || null}>
    {#if onfechar}<button class="rb fecha" title="Fechar o menu do token" aria-label="Fechar o menu do token" onclick={onfechar}><X size={14} /> {token.nome}</button>{/if}
    {#if (editavel || podePontos) && onpontos && (token.barras.pv || token.barras.pm)}
      <div class="grupo pontos" role="group" aria-label="PV e PM direto aqui"><PvPmMini {token} {onpontos} /></div>
    {/if}
    {#if editavel}
      <div class="grupo editar" role="group" aria-label="Editar o token aqui">
        {#each botoes as b (b.id)}
          <button class="rb" class:ativo={b.ativo} title={b.dica} aria-label={b.dica} aria-pressed={b.ativo} onclick={b.acao}><b.icone size={14} /> {b.nome}</button>
        {/each}
      </div>
    {/if}
    {#if principais.length || extras.length}
      <div class="grupo atalhos" role="group" aria-label="Abrir no painel lateral">
        {#each principais as a (a.id)}
          <button class="rb" title={a.dica} aria-label={a.dica} onclick={() => onatalho(a.id)}><a.icone size={14} /> {a.nome}</button>
        {/each}
        {#if extras.length}
          <button class="rb" class:ativo={mais} aria-expanded={mais} title="Mais atalhos do painel lateral" aria-label="Mais atalhos" onclick={() => (mais = !mais)}><ChevronRight size={14} /> Mais</button>
          {#if mais}
            {#each extras as a (a.id)}
              <button class="rb" title={a.dica} aria-label={a.dica} onclick={() => onatalho(a.id)}><a.icone size={14} /> {a.nome}</button>
            {/each}
          {/if}
        {/if}
      </div>
    {/if}
  </div>
</div>

{#if quadro}
  <div class="quadro flutua" bind:this={elQuadro} bind:offsetHeight={quadroA} bind:offsetWidth={quadroL} style="left:{levado?.x ?? quadroPos.left}px; top:{levado?.y ?? quadroPos.top}px" use:movel={{ mudou: (l) => (levado = l) }} role="dialog" aria-label="Token: {quadro}">
    <button class="fechar" title="Fechar" aria-label="Fechar" onclick={() => (quadro = null)}><X size={13} /></button>
    {#if quadro === 'barras'}
      <h4>Quem vê as barras de PV e PM</h4>
      {#each VIS_BARRAS as v (v.id)}
        <label class="op"><input type="radio" name="visbarras" checked={token.visBarras === v.id} onchange={() => onmudar({ visBarras: v.id as VisBarras })} /> {v.nome}</label>
      {/each}
      <label class="op"><input type="checkbox" checked={!!token.barras.pv} onchange={(e) => onmudar({ barras: { ...token.barras, pv: e.currentTarget.checked ? barraNova(10) : null } })} /> Mostrar PV</label>
      <label class="op"><input type="checkbox" checked={!!token.barras.pm} onchange={(e) => onmudar({ barras: { ...token.barras, pm: e.currentTarget.checked ? barraNova(10) : null } })} /> Mostrar PM</label>
    {:else if quadro === 'config'}
      <h4>Configurações</h4>
      <label class="campo">Nome <input type="text" maxlength="60" value={token.nome} onchange={(e) => onmudar({ nome: e.currentTarget.value.trim() || token.nome })} /></label>
      <label class="op"><input type="checkbox" checked={token.mostrarNome} onchange={(e) => onmudar({ mostrarNome: e.currentTarget.checked })} /> Mostrar o nome embaixo</label>
      <label class="campo">Tamanho
        <select value={token.categoria} onchange={(e) => mudarCategoria(e.currentTarget.value as CategoriaTamanho)}>
          {#each CATEGORIAS_TAMANHO as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
        </select>
      </label>
      {#if token.categoria === 'colossal'}
        <label class="campo">Lado (quadrados) <input type="number" min={COLOSSAL_MIN} max={CELULAS_MAX} value={token.celulas} onchange={(e) => { const n = num(e.currentTarget.value); if (n !== null) onmudar({ celulas: Math.min(CELULAS_MAX, Math.max(COLOSSAL_MIN, n)) }); }} /></label>
      {/if}
      <label class="campo" title="Com a iluminação dinâmica ligada, até onde este token enxerga (em quadrados). Vazio = só as paredes limitam.">Alcance da visão (quadrados)
        <input type="number" min="0" max={ALCANCE_VISAO_MAX} step="0.5" placeholder="sem limite" aria-label="Alcance da visão em quadrados" value={token.alcanceVisao ?? ''} onchange={(e) => { const t = e.currentTarget.value.trim(); const n = Number(t); onmudar({ alcanceVisao: t !== '' && Number.isFinite(n) && n > 0 ? Math.min(ALCANCE_VISAO_MAX, n) : undefined }); }} />
      </label>
      <label class="campo">Forma
        <select value={token.forma} onchange={(e) => onmudar({ forma: e.currentTarget.value as Token['forma'] })}>
          <option value="redondo">Redondo</option><option value="quadrado">Quadrado</option>
        </select>
      </label>
      <div class="campo">Cor da borda
        <div class="cores">
          {#each CORES_TOKEN as c (c)}<button class="cor" class:on={token.cor === c} style="background:{c}" aria-label="Cor {c}" onclick={() => onmudar({ cor: c })}></button>{/each}
          <input type="color" aria-label="Outra cor" value={token.cor} onchange={(e) => onmudar({ cor: e.currentTarget.value })} />
        </div>
      </div>
      <label class="campo">Rotação (graus) <input type="number" min="0" max="359" value={token.rot} onchange={(e) => { const n = num(e.currentTarget.value); if (n !== null) onmudar({ rot: n % 360 }); }} /></label>
      <label class="campo">Dono (pode mover)
        <select value={token.dono ?? ''} onchange={(e) => onmudar({ dono: e.currentTarget.value || null })}>
          <option value="">Só o mestre</option>
          {#each donos as d (d.id)}<option value={d.id}>{d.nome}</option>{/each}
          {#if token.dono && !donos.some((d) => d.id === token.dono)}<option value={token.dono}>{token.dono}</option>{/if}
        </select>
      </label>
      <button class="peq" onclick={onimagem}>Trocar a imagem...</button>
    {/if}
  </div>
{/if}

<style>
  /* 3: os painéis de ferramenta (rolo de dados) vêm depois no DOM e ficam por cima; as janelas (4) também */
  .menu-token { position: absolute; z-index: 3; width: 0; height: 0; pointer-events: none; }
  .pilha { position: absolute; width: max-content; display: flex; flex-direction: column; gap: 4px; }
  .grupo { display: flex; flex-direction: column; gap: 4px; padding-top: 4px; border-top: 1px solid var(--borda); }
  .grupo:first-child { border-top: 0; padding-top: 0; }
  .pontos { pointer-events: auto; background: var(--painel); border: 1px solid var(--borda-forte); border-radius: var(--raio); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4); padding: 2px 0; }
  .pontos:first-child { border-top: 1px solid var(--borda-forte); padding-top: 2px; }
  .rb { pointer-events: auto; display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 8px; font-size: 12px; white-space: nowrap; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--painel); color: var(--texto); cursor: pointer; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4); }
  .rb:hover { background: var(--hover); color: var(--texto-forte); }
  .rb.ativo { background: var(--sage); color: var(--sobre-sage); border-color: var(--sage); }
  .quadro { position: absolute; z-index: 5; width: 230px; max-height: calc(100% - 24px); overflow-y: auto; padding: 10px 12px 12px; box-sizing: border-box; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; gap: 7px; font-size: 12.5px; color: var(--texto); }
  h4 { margin: 0 18px 2px 0; font-size: 12.5px; font-weight: 600; }
  .fechar { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .fechar:hover { background: var(--hover); }
  .op { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .campo { display: flex; flex-direction: column; gap: 3px; color: var(--muted); font-size: 11.5px; }
  .campo input[type='text'], .campo input[type='number'], .campo select { padding: 5px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .cores { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
  .cor { width: 18px; height: 18px; padding: 0; border: 2px solid transparent; border-radius: 50%; cursor: pointer; }
  .cor.on { border-color: var(--texto-forte); }
  .cores input { width: 24px; height: 22px; padding: 0; border: 0; background: none; }
  .peq { align-self: flex-start; padding: 4px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .peq:hover { background: var(--hover); }
</style>
