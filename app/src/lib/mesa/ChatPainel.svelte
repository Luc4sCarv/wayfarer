<script lang="ts">
  import { tick } from 'svelte';
  import { Send, ChevronRight, X } from 'lucide-svelte';
  import SussurroMenu from './SussurroMenu.svelte';
  import type { NaoLidas } from './sussurros';
  import CardSimples from './CardSimples.svelte';
  import CardAtaque from './CardAtaque.svelte';
  import LinhaRolagem from './LinhaRolagem.svelte';
  import { estadoDoD20 } from './chat';
  import CartaoCombate from './CartaoCombate.svelte';
  import type { DadoNoTexto } from '../regras/magias/ameaca';
  import { corDoAutor, horaDaMensagem, inicialDoAutor, rotuloVisibilidade, type AlvoSussurro, type Mensagem } from './chat';
  import { configMesa } from '../configMesa';

  let { mensagens, autores, como = $bindable(), onenviar, preencher = null, meuId = '', alvos = [], destino = null, naoLidas = {}, ondestino, combate }: {
    mensagens: Mensagem[];
    autores: string[];
    como: string;
    /** `alvo`: o texto vai sussurrado a essa pessoa (modo sussurro do mini-menu) */
    onenviar: (texto: string, alvo?: AlvoSussurro | null) => void;
    /** meu id na mesa (distingue sussurro enviado de recebido) */
    meuId?: string;
    /** quem pode receber sussurro (vazio = sem mini-menu, como no chat local) */
    alvos?: AlvoSussurro[];
    /** modo sussurro atual (null = Todos); vive na mesa para a aba e o chat flutuante andarem juntos */
    destino?: AlvoSussurro | null;
    naoLidas?: NaoLidas;
    ondestino?: (a: AlvoSussurro | null) => void;
    /** só o mestre: desfazer e o aviso de dano esperando o jogador */
    combate?: {
      podeDesfazer: (id: string) => boolean; naFila: (id: string) => boolean; desfazer: (id: string) => void;
      podeResolver: (id: string) => boolean; resolver: (id: string, dado?: DadoNoTexto) => void;
      podeEncerrar: (id: string) => boolean; encerrar: (id: string) => void;
    };
    /** pedido de texto no campo (ex.: "/w gm " vindo do submenu do token); `n` muda a cada pedido */
    preencher?: { texto: string; n: number } | null;
  } = $props();

  let campo: HTMLTextAreaElement | undefined = $state();
  let ultimoPedido = 0;
  $effect(() => {
    const p = preencher;
    if (!p || p.n === ultimoPedido) return;
    ultimoPedido = p.n;
    texto = p.texto;
    void tick().then(() => {
      campo?.focus();
      campo?.setSelectionRange(campo.value.length, campo.value.length);
    });
  });

  let texto = $state('');
  let lista: HTMLDivElement | undefined = $state();
  // com o chat vazio, a ajuda dos comandos já vem aberta
  let dicas = $state(mensagens.length === 0);

  $effect(() => {
    mensagens.length;
    void tick().then(() => lista && (lista.scrollTop = lista.scrollHeight));
  });

  function enviar() {
    if (!texto.trim()) return;
    // comandos (/r, /w...) valem como sempre; texto comum segue o modo sussurro
    onenviar(texto, texto.trim().startsWith('/') ? null : destino);
    texto = '';
  }
  /** "Sussurro para Ana" / "Sussurro de Ana" (o "Para o mestre" do jogador segue o rótulo antigo) */
  function rotuloSussurro(m: Mensagem): string {
    if (m.tipo !== 'texto' || !m.sussurro?.paraId) return rotuloVisibilidade(m.tipo === 'texto' ? m.visibilidade : undefined);
    return m.sussurro.deId === meuId ? `Sussurro para ${m.sussurro.paraNome || 'jogador'}` : `Sussurro de ${m.autor}`;
  }
  const hora = (q: number) => horaDaMensagem(q, $configMesa.dataNasMensagens);
</script>

<div class="chat">
  <div class="lista" bind:this={lista} role="log" aria-live="polite">
    <div class="espaco" aria-hidden="true"></div>
    {#if mensagens.length === 0}
      <p class="vazio">Nenhuma mensagem ainda. Escreva algo ou role dados com /r 1d20.</p>
    {/if}
    {#each mensagens as m (m.id)}
      {#if m.tipo === 'sistema'}
        <div class="sis">{m.texto}</div>
      {:else}
      <div class="item">
        {#if $configMesa.avatares}<span class="avatar" style="background:{corDoAutor(m.autor)}" title={m.autor} aria-hidden="true">{inicialDoAutor(m.autor)}</span>{/if}
        <div class="conteudo">
      {#if m.tipo === 'texto'}
        <div class="msg" class:sussurro={!!m.sussurro || m.visibilidade === 'mestre'}><span class="meta"><strong>{m.autor}</strong> · {hora(m.quando)}{#if rotuloSussurro(m)} · <em class="priv">{rotuloSussurro(m)}</em>{/if}</span><span class="corpo">{m.texto}</span></div>
      {:else if m.tipo === 'rolagem'}
        {#if estadoDoD20(m.rolagem) === 'normal'}
          <LinhaRolagem autor={m.autor} rolagem={m.rolagem} rotulo={m.titulo || m.rolagem.expressao} etiqueta={rotuloVisibilidade(m.visibilidade)} />
        {:else}
          <CardSimples autor={m.autor} rolagem={m.rolagem} rotulo={m.titulo || m.rolagem.expressao} etiqueta={rotuloVisibilidade(m.visibilidade)} />
        {/if}
      {:else if m.tipo === 'acao'}
        {@const id = m.acao.id}
        <CartaoCombate cartao={m.acao} naFila={combate?.naFila(id) ?? false} ondesfazer={combate?.podeDesfazer(id) ? () => combate.desfazer(id) : undefined}
          onresolver={m.acao.magia && combate?.podeResolver(id) ? (dado) => combate.resolver(id, dado) : undefined}
          onencerrar={m.acao.magia && combate?.podeEncerrar(id) ? () => combate.encerrar(id) : undefined} />
      {:else if m.ataque.critico || m.ataque.d20 === 1 || m.descricao}
        <CardAtaque autor={m.autor} arma={m.titulo} ataque={m.ataque} tipoDano={m.tipoDano} descricao={m.descricao} etiqueta={rotuloVisibilidade(m.visibilidade)} />
      {:else}
        <LinhaRolagem autor={m.autor} rotulo="{m.titulo} · ataque" rolagem={m.ataque.teste} dano={m.ataque.dano} tipoDano={m.tipoDano} etiqueta={rotuloVisibilidade(m.visibilidade)} />
      {/if}
        </div>
      </div>
      {/if}
    {/each}
  </div>

  <div class="dicas">
    <button class="dicas-bt" aria-expanded={dicas} onclick={() => (dicas = !dicas)}>
      <span class="seta" class:aberta={dicas}><ChevronRight size={13} /></span> Comandos do chat (/r, /gmroll, /w)
    </button>
    {#if dicas}
      <div class="dicas-corpo">
        <p>Escreva estes comandos na caixa de texto e aperte Enter.</p>
        <ul>
          <li>Lançamento de dados<br /><code>/r 1d20</code> ou <code>/roll 2d6+1d4+3</code></li>
          <li>Com legenda<br /><code>/r 1d20+3 ataque</code> ou <code>/r 1d20+3 # ataque</code></li>
          <li>Rolagem só para o mestre<br /><code>/gmroll 1d20+5</code></li>
          <li>Sussurro para o mestre<br /><code>/w gm mensagem</code></li>
          <li>O mestre sussurra a um jogador<br /><code>/w Nome mensagem</code></li>
        </ul>
      </div>
    {/if}
  </div>

  <div class="entrada">
    {#if destino}
      <div class="modo" role="status"><span>Sussurrando para <strong>{destino.nome}</strong></span><button class="sair-modo" title="Voltar a falar com todos" aria-label="Voltar a falar com todos" onclick={() => ondestino?.(null)}><X size={13} /></button></div>
    {/if}
    <textarea bind:this={campo} rows="2" placeholder={destino ? `Sussurro para ${destino.nome}` : 'Mensagem, ou /r 1d20 para rolar dados'} bind:value={texto} onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }}></textarea>
    <div class="linha">
      {#if alvos.length || destino}<SussurroMenu {alvos} {destino} {naoLidas} onescolher={(a) => ondestino?.(a)} />{/if}
      <label>Como:
        <select bind:value={como} title={como}>
          <!-- botão próprio: só assim o nome longo ganha reticências sem empurrar a seta para fora -->
          <button type="button"><selectedcontent></selectedcontent></button>
          {#each autores as a (a)}<option value={a}>{a}</option>{/each}
        </select>
      </label>
      <button class="env" onclick={enviar}><Send size={13} /> Enviar</button>
    </div>
  </div>
</div>

<style>
  .chat { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .lista { container-type: inline-size; flex: 1; min-height: 0; min-width: 0; overflow-x: hidden; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
  .espaco { flex: 1 0 0; } /* empurra as mensagens para baixo; o espaço vazio fica em cima */
  .vazio { color: var(--muted); font-size: 12.5px; margin: 8px 4px; }
  .item { display: flex; gap: 6px; align-items: flex-start; }
  .conteudo { flex: 1; min-width: 0; }
  .avatar { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--raio-circ); color: #fff; font-size: 12px; font-weight: 700; }
  .msg { display: flex; flex-direction: column; gap: 2px; font-size: 13px; padding: 2px 2px; }
  .meta { font-size: 11px; color: var(--muted); }
  .meta strong { color: var(--texto-2); font-weight: 600; }
  .priv { color: var(--aviso); font-style: normal; }
  .corpo { white-space: pre-wrap; overflow-wrap: anywhere; }
  .sis { font-size: 12px; color: var(--aviso); padding: 2px; }

  .dicas { border-top: 1px solid var(--borda); background: var(--superf); }
  .dicas-bt { display: flex; align-items: center; gap: 6px; width: 100%; padding: 8px 12px; border: 0; background: none; color: var(--texto-2); font-size: 12px; cursor: pointer; text-align: left; }
  .seta { display: inline-flex; transition: transform 0.15s ease; }
  .seta.aberta { transform: rotate(90deg); }
  .dicas-corpo { padding: 0 14px 10px; font-size: 12px; color: var(--texto-2); }
  .dicas-corpo p { margin: 0 0 6px; }
  .dicas-corpo ul { margin: 0; padding-left: 18px; }
  code { color: var(--sage); font-size: 11.5px; }

  .entrada { border-top: 1px solid var(--borda); padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  textarea { resize: none; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  textarea:focus, select:focus { outline: 1px solid var(--sage); }
  .linha { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .modo { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 8px; border: 1px solid var(--aviso); border-radius: var(--raio-p); color: var(--aviso); font-size: 12px; }
  .sair-modo { display: grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: inherit; cursor: pointer; }
  .sair-modo:hover { background: var(--hover); }
  /* o "Sussurro para…" está no cabeçalho; a moldura inteira separa do resto */
  .msg.sussurro { padding: 4px 6px; border: 1px dashed color-mix(in srgb, var(--aviso) 60%, transparent); border-radius: var(--raio-p); font-style: italic; }
  label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); min-width: 0; }
  select { min-width: 0; max-width: 170px; padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  select button { flex: 1; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  selectedcontent { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .env { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 0; border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .env:hover { filter: brightness(1.08); }
</style>
