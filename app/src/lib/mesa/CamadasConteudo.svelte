<script lang="ts">
  // Menu "Camadas e conteúdo" (só o mestre): todas as camadas da página e o que há em cada uma (tokens, imagens, objetos),
  // mais a seção Áudio. Clicar num item seleciona e centraliza; cada linha tem ocultar/mostrar, travar e subir/descer (a
  // ordem de empilhamento dentro da camada). A lista vai do que está por cima para o que está embaixo, como no mapa.
  import { ArrowUp, ArrowDown, Eye, EyeOff, Lock, LockOpen, Music, CircleUser, Image as ImagemIcone, Box, Scissors, GripVertical, Pencil, Trash2, Layers } from 'lucide-svelte';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import { podeSubirDescer, type Conteudo, type GrupoConteudo, type ItemConteudo } from './camadasConteudo';
  import type { CamadaId } from './paginas';
  import type { Posicao } from './mapa';
  import type { PosicaoNaPilha } from './recortes';

  let {
    pos, conteudo, ativa, selecionados, tocandoId = null, tocando = false, onfechar, onitem, oncamadavisivel, oncamadatravada, onocultar, ontravar, onpasso, onmover, onrecorte, onexcluir, ongrupo, onativar, largReal = $bindable(0), altReal = $bindable(0),
  }: {
    pos: Posicao;
    conteudo: Conteudo;
    /** faixa da playlist que está carregada e se está tocando (aparece marcada na seção Áudio) */
    tocandoId?: string | null;
    tocando?: boolean;
    ativa: CamadaId;
    selecionados: readonly string[];
    onfechar: () => void;
    /** clicou no item: seleciona e centraliza */
    onitem: (i: ItemConteudo) => void;
    oncamadavisivel: (c: CamadaId, v: boolean) => void;
    oncamadatravada: (c: CamadaId, v: boolean) => void;
    /** ocultar (true) ou mostrar (false) o item para os jogadores */
    onocultar: (i: ItemConteudo, ocultar: boolean) => void;
    ontravar: (i: ItemConteudo, v: boolean) => void;
    /** subir/descer um passo na pilha (no topo da camada Tokens, subir leva à Frente; ver passoNaPilha) */
    onpasso: (i: ItemConteudo, sentido: 'subir' | 'descer') => void;
    /** arrastou o item: para qual camada e onde na pilha (null = topo da camada) */
    onmover: (id: string, para: CamadaId, pos: PosicaoNaPilha | null) => void;
    /** recorte: renomear, mudar de grupo, ocultar */
    onrecorte: (i: ItemConteudo, patch: { nome?: string; grupo?: string; oculto?: boolean }) => void;
    onexcluir: (i: ItemConteudo) => void;
    /** mostrar/ocultar um grupo inteiro de recortes */
    ongrupo: (nome: string, ocultar: boolean) => void;
    /** clicar no nome da camada passa a editá-la */
    onativar: (c: CamadaId) => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const iconeDe = (i: ItemConteudo) => (i.tipo === 'token' ? CircleUser : i.tipo === 'fundo' ? ImagemIcone : i.tipo === 'recorte' ? Scissors : Box);

  // ---------- arrastar para outra camada ou posição ----------
  // com o ponteiro (no Tauri o arrastar-e-soltar do HTML é do sistema de arquivos): segura a alça, anda 4 px e solta sobre
  // outro item (fica logo acima ou abaixo dele, pela metade da linha) ou sobre o título de uma camada (vai para o topo dela)
  type Alvo = { camada: CamadaId; pos: PosicaoNaPilha | null; id: string | null };
  let arrasto = $state<{ id: string; nome: string; x: number; y: number; alvo: Alvo | null } | null>(null);
  const nomeDaCamada = (c: CamadaId) => conteudo.camadas.find((g) => g.camada === c)?.nome ?? c;

  function alvoEm(x: number, y: number, idArrastado: string): Alvo | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-item], [data-camada]');
    if (!el) return null;
    const camada = el.dataset.camada as CamadaId;
    if (el.dataset.item) {
      const r = el.getBoundingClientRect();
      if (el.dataset.item === idArrastado) return null;
      // a lista vai do topo da pilha para baixo: a metade de cima da linha é "logo acima" do item
      return { camada, id: el.dataset.item, pos: { ref: el.dataset.item, lado: y < r.top + r.height / 2 ? 'acima' : 'abaixo' } };
    }
    return { camada, pos: null, id: null };
  }
  const aceita = (g: GrupoConteudo | undefined) => !!g && g.reordenavel && !g.travada;

  function iniciarArrasto(e: PointerEvent, it: ItemConteudo) {
    if (e.button !== 0 || it.travado) return;
    e.preventDefault();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let ativo = false;
    const mexer = (ev: PointerEvent) => {
      if (!ativo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      ativo = true;
      let alvo = alvoEm(ev.clientX, ev.clientY, it.id);
      if (alvo && !aceita(conteudo.camadas.find((g) => g.camada === alvo!.camada))) alvo = null;
      arrasto = { id: it.id, nome: it.nome, x: ev.clientX, y: ev.clientY, alvo };
    };
    const limpar = () => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('keydown', tecla, true);
    };
    const fim = () => {
      limpar();
      const a = arrasto;
      arrasto = null;
      if (!ativo || !a?.alvo) return;
      // depois de arrastar, o clique que o navegador gera ao soltar não deve selecionar o item
      const engolir = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', engolir, true);
      setTimeout(() => window.removeEventListener('click', engolir, true), 60);
      onmover(it.id, a.alvo.camada, a.alvo.pos);
    };
    const cancelar = () => { limpar(); arrasto = null; };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); cancelar(); } };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', cancelar);
    window.addEventListener('keydown', tecla, true);
  }

  // edição do recorte (nome e grupo)
  let editando = $state<string | null>(null);
  const lerCampo = (e: Event) => (e.currentTarget as HTMLInputElement).value;
</script>

<PainelFlutuante titulo="Camadas e conteúdo" {pos} largura={380} {onfechar} bind:largReal bind:altReal>
  <div class="lista">
    {#each conteudo.camadas as g (g.camada)}
      <section class="camada" class:ativa={g.camada === ativa} class:alvo={arrasto?.alvo?.camada === g.camada && !arrasto.alvo.id} data-camada={g.camada} aria-label={`Camada ${g.nome}`}>
        <header>
          <h4><button type="button" class="nome-camada" title="{g.dica} Clique para editar esta camada." aria-pressed={g.camada === ativa} onclick={() => onativar(g.camada)}>{g.nome} <span class="n">({g.itens.length})</span></button></h4>
          <span class="acoes">
            {#if g.secreta}
              <span class="selo" title="Nunca é enviada aos jogadores" aria-label="Nunca é enviada aos jogadores"><EyeOff size={13} /></span>
            {:else}
              <button
                class="ib"
                class:desligado={!g.visivel}
                title={g.visivel ? 'Os jogadores veem (clique para esconder)' : 'Escondida dos jogadores (clique para mostrar)'}
                aria-label={g.visivel ? `Esconder a camada ${g.nome} dos jogadores` : `Mostrar a camada ${g.nome} aos jogadores`}
                aria-pressed={g.visivel}
                onclick={() => oncamadavisivel(g.camada, !g.visivel)}
              >{#if g.visivel}<Eye size={14} />{:else}<EyeOff size={14} />{/if}</button>
            {/if}
            <button
              class="ib"
              class:ligado={g.travada}
              title={g.travada ? 'Camada travada (clique para destravar)' : 'Travar a camada'}
              aria-label={g.travada ? `Destravar a camada ${g.nome}` : `Travar a camada ${g.nome}`}
              aria-pressed={g.travada}
              onclick={() => oncamadatravada(g.camada, !g.travada)}
            >{#if g.travada}<Lock size={14} />{:else}<LockOpen size={14} />{/if}</button>
          </span>
        </header>
        {#if g.itens.length}
          <ul>
            {#each g.itens as it (it.id)}
              {@const Icone = iconeDe(it)}
              {@const mov = podeSubirDescer(g, it.id)}
              <li class:sel={selecionados.includes(it.id)} class:oculto={it.oculto} class:arrastado={arrasto?.id === it.id} class:acima={arrasto?.alvo?.id === it.id && arrasto.alvo.pos?.lado === 'acima'} class:abaixo={arrasto?.alvo?.id === it.id && arrasto.alvo.pos?.lado === 'abaixo'} data-item={it.id} data-camada={g.camada}>
                {#if g.reordenavel && !it.travado}
                  <span class="alca" role="button" tabindex="-1" title="Arraste para outra camada ou posição" aria-label={`Arrastar ${it.nome} para outra camada ou posição`} onpointerdown={(e) => iniciarArrasto(e, it)}><GripVertical size={13} /></span>
                {/if}
                <button class="nome" title={`Selecionar e centralizar: ${it.nome}`} onclick={() => onitem(it)}>
                  <Icone size={14} />
                  <span class="txt">{it.nome}</span>
                  {#if it.ligadoAJogador}<span class="tag">jogador</span>{/if}
                  {#if it.grupo}<span class="tag" title="Grupo">{it.grupo}</span>{/if}
                  {#if it.oculto}<span class="tag">oculto</span>{/if}
                </button>
                {#if it.tipo === 'token'}
                  <button
                    class="ib"
                    title={g.camada === 'mestre' ? 'Mostrar aos jogadores' : 'Ocultar dos jogadores (vai para a camada Mestre)'}
                    aria-label={g.camada === 'mestre' ? `Mostrar ${it.nome} aos jogadores` : `Ocultar ${it.nome} dos jogadores`}
                    onclick={() => onocultar(it, g.camada !== 'mestre')}
                  >{#if g.camada === 'mestre'}<EyeOff size={14} />{:else}<Eye size={14} />{/if}</button>
                  <button
                    class="ib"
                    class:ligado={it.travadoProprio}
                    title={it.travadoProprio ? 'Travado (clique para destravar)' : 'Travar o item'}
                    aria-label={it.travadoProprio ? `Destravar ${it.nome}` : `Travar ${it.nome}`}
                    aria-pressed={it.travadoProprio}
                    onclick={() => ontravar(it, !it.travadoProprio)}
                  >{#if it.travadoProprio}<Lock size={14} />{:else}<LockOpen size={14} />{/if}</button>
                {:else if it.tipo === 'recorte'}
                  <button
                    class="ib"
                    class:desligado={it.ocultoProprio}
                    title={it.ocultoProprio ? 'Peça escondida (clique para mostrar)' : 'Esconder a peça (some do mapa e dos jogadores)'}
                    aria-label={it.ocultoProprio ? `Mostrar ${it.nome}` : `Esconder ${it.nome}`}
                    aria-pressed={!it.ocultoProprio}
                    onclick={() => onrecorte(it, { oculto: !it.ocultoProprio })}
                  >{#if it.ocultoProprio}<EyeOff size={14} />{:else}<Eye size={14} />{/if}</button>
                  <button class="ib" title="Nome e grupo da peça" aria-label={`Editar nome e grupo de ${it.nome}`} aria-expanded={editando === it.id} onclick={() => (editando = editando === it.id ? null : it.id)}><Pencil size={13} /></button>
                  <button
                    class="ib"
                    class:ligado={it.travadoProprio}
                    title={it.travadoProprio ? 'Travada (clique para destravar)' : 'Travar a peça'}
                    aria-label={it.travadoProprio ? `Destravar ${it.nome}` : `Travar ${it.nome}`}
                    aria-pressed={it.travadoProprio}
                    onclick={() => ontravar(it, !it.travadoProprio)}
                  >{#if it.travadoProprio}<Lock size={14} />{:else}<LockOpen size={14} />{/if}</button>
                {/if}
                {#if g.reordenavel}
                  <button class="ib" title={g.camada === 'tokens' && mov.sobe && g.itens[0].id === it.id ? 'Subir (vai para a camada Frente)' : 'Subir (para cima dos outros)'} aria-label={`Subir ${it.nome}`} disabled={!mov.sobe || it.travado} onclick={() => onpasso(it, 'subir')}><ArrowUp size={14} /></button>
                  <button class="ib" title={g.camada === 'frente' && mov.desce && g.itens[g.itens.length - 1].id === it.id ? 'Descer (vai para a camada Tokens)' : 'Descer (para baixo dos outros)'} aria-label={`Descer ${it.nome}`} disabled={!mov.desce || it.travado} onclick={() => onpasso(it, 'descer')}><ArrowDown size={14} /></button>
                {/if}
                {#if it.tipo === 'recorte'}
                  <button class="ib" title="Excluir a peça (o fundo continua intacto)" aria-label={`Excluir ${it.nome}`} disabled={it.travado} onclick={() => onexcluir(it)}><Trash2 size={14} /></button>
                {/if}
              </li>
              {#if editando === it.id && it.tipo === 'recorte'}
                <li class="editor">
                  <label>Nome <input type="text" maxlength="60" value={it.nome} aria-label={`Nome da peça ${it.nome}`} onchange={(e) => onrecorte(it, { nome: lerCampo(e) })} /></label>
                  <label>Grupo <input type="text" maxlength="40" value={it.grupo} placeholder="Ponte, Telhado..." list="grupos-recortes" aria-label={`Grupo da peça ${it.nome}`} onchange={(e) => onrecorte(it, { grupo: lerCampo(e) })} /></label>
                </li>
              {/if}
            {/each}
          </ul>
        {:else}
          <p class="vazio">Nada nesta camada.</p>
        {/if}
      </section>
    {/each}

    {#if conteudo.grupos.length}
      <section class="camada grupos" aria-label="Grupos de recortes">
        <header><h4 title="Mostrar ou esconder todas as peças de um grupo de uma vez"><Layers size={13} /> Grupos <span class="n">({conteudo.grupos.length})</span></h4></header>
        <ul>
          {#each conteudo.grupos as gr (gr.nome)}
            {@const todas = gr.ocultas === gr.total}
            <li>
              <span class="nome sem-clique"><Scissors size={14} /><span class="txt">{gr.nome}</span><span class="tag">{gr.total} {gr.total === 1 ? 'peça' : 'peças'}</span>{#if gr.ocultas && !todas}<span class="tag">{gr.ocultas} escondida(s)</span>{/if}</span>
              <button
                class="ib"
                class:desligado={todas}
                title={todas ? 'Mostrar o grupo' : 'Esconder o grupo'}
                aria-label={todas ? `Mostrar o grupo ${gr.nome}` : `Esconder o grupo ${gr.nome}`}
                aria-pressed={!todas}
                onclick={() => ongrupo(gr.nome, !todas)}
              >{#if todas}<EyeOff size={14} />{:else}<Eye size={14} />{/if}</button>
            </li>
          {/each}
        </ul>
        <datalist id="grupos-recortes">{#each conteudo.grupos as gr (gr.nome)}<option value={gr.nome}></option>{/each}</datalist>
      </section>
    {/if}

    <section class="camada audio" aria-label="Áudio">
      <header>
        <h4><Music size={13} /> Áudio <span class="n">({conteudo.audio.length})</span></h4>
      </header>
      {#if conteudo.audio.length}
        <ul>
          {#each conteudo.audio as a (a.id)}
            <li><span class="nome sem-clique"><Music size={14} /><span class="txt">{a.nome}</span><span class="tag">{a.tipo === 'youtube' ? 'YouTube' : 'arquivo'}</span>{#if a.id === tocandoId}<span class="tag tocando">{tocando ? 'tocando' : 'pausada'}</span>{/if}</span></li>
          {/each}
        </ul>
      {:else}
        <p class="vazio">Nenhum áudio na playlist.</p>
      {/if}
    </section>
  </div>
</PainelFlutuante>
{#if arrasto}
  <div class="fantasma" style="left:{arrasto.x + 12}px; top:{arrasto.y + 12}px" aria-hidden="true">{arrasto.nome}{#if arrasto.alvo} → {nomeDaCamada(arrasto.alvo.camada)}{:else} (solte sobre uma camada ou item){/if}</div>
{/if}

<style>
  .lista { display: flex; flex-direction: column; gap: 10px; max-height: min(62vh, 560px); overflow-y: auto; margin: -2px; padding: 2px; }
  .camada { border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); }
  .camada.ativa { border-color: var(--sage); }
  header { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 4px 10px; }
  h4 { margin: 0; flex: 1; min-width: 0; display: flex; font-size: 12.5px; font-weight: 600; color: var(--texto-forte); }
  .nome-camada { flex: 1; min-width: 0; display: flex; align-items: center; gap: 5px; margin-left: -6px; padding: 3px 6px; border: 0; border-radius: var(--raio-p); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .nome-camada:hover { background: var(--hover); }
  .nome-camada:active:not(:disabled) { transform: none; }
  .n { color: var(--muted); font-weight: 400; }
  .acoes { display: inline-flex; gap: 2px; align-items: center; }
  ul { list-style: none; margin: 0; padding: 0 4px 4px; display: flex; flex-direction: column; gap: 1px; }
  li { display: flex; align-items: center; gap: 1px; border-radius: var(--raio-p); }
  li:hover { background: var(--hover); }
  li.sel { background: var(--sage-escuro); }
  li.oculto .txt { opacity: 0.65; }
  .nome { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 5px 6px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  .nome.sem-clique { cursor: default; }
  .txt { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { flex: none; padding: 0 5px; border-radius: var(--raio-xs); background: var(--superf-2); color: var(--muted); font-size: 10.5px; }
  .ib, .selo { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); padding: 0; }
  .ib { cursor: pointer; }
  .alca { flex: none; display: grid; place-items: center; width: 14px; height: 24px; color: var(--muted); cursor: grab; touch-action: none; }
  li.arrastado { opacity: 0.45; }
  li.acima { box-shadow: 0 -2px 0 0 var(--sage); }
  li.abaixo { box-shadow: 0 2px 0 0 var(--sage); }
  .camada.alvo { outline: 2px solid var(--sage); outline-offset: -2px; }
  .fantasma { position: fixed; z-index: 60; pointer-events: none; max-width: 280px; padding: 4px 8px; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--painel); color: var(--texto-forte); font-size: 12px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  li.editor { display: flex; flex-direction: column; gap: 4px; padding: 4px 8px 6px 22px; background: var(--superf-2); }
  li.editor:hover { background: var(--superf-2); }
  li.editor label { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--muted); }
  li.editor input { flex: 1; min-width: 0; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  .ib:hover:not(:disabled) { background: var(--menu-hover); color: var(--texto-forte); }
  .ib:disabled { opacity: 0.3; cursor: not-allowed; }
  .ib.ligado { color: var(--aviso); }
  .ib.desligado { color: var(--aviso); }
  .vazio { margin: 0; padding: 2px 10px 8px; font-size: 12px; color: var(--muted); }
</style>
