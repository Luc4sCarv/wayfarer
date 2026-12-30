<script lang="ts">
  import { onMount } from 'svelte';
  import { LogIn, Loader, X } from 'lucide-svelte';
  import type { ClienteRede } from '../rede/cliente';
  import { codigoValido, lerEndereco, limparCodigo } from '../rede/protocolo';
  import { carregarUltimaEntrada, salvarUltimaEntrada } from '../rede/porta';
  import { abrirConexao, falhaDeRede, mensagemFalhaReconexao } from '../rede/conexao';
  import { lerLinkConvite, type CampanhaDoJogador, type Perfil } from '../perfil';
  import PerfilAvatar from './PerfilAvatar.svelte';
  import { PASSOS_ENTRAR } from './textos';
  import { SISTEMAS } from '../sistemas';
  import { SISTEMA_ATIVO_ID } from '../sistemaAtivo';
  import type { FichaSalva } from '../fichas';

  let { fichas, perfil, urlArte = () => '', reconectar = null, onentrou, onfechar }: {
    fichas: FichaSalva[];
    perfil: Perfil;
    urlArte?: (rel: string) => string;
    /** "Reconectar": campanha salva; se tiver código, tenta entrar direto ao abrir */
    reconectar?: CampanhaDoJogador | null;
    onentrou: (cliente: ClienteRede, fichaId: string | undefined, info: { endereco: string; codigo: string }) => void;
    onfechar: () => void;
  } = $props();

  const ultima = carregarUltimaEntrada();
  // svelte-ignore state_referenced_locally
  let endereco = $state(reconectar?.endereco ?? ultima?.endereco ?? '');
  // svelte-ignore state_referenced_locally
  let codigo = $state(reconectar?.codigo ?? '');
  // svelte-ignore state_referenced_locally
  const fichaInicial = reconectar?.fichaId ?? ultima?.fichaId;
  // svelte-ignore state_referenced_locally
  let fichaId = $state(fichaInicial && fichas.some((x) => x.id === fichaInicial) ? fichaInicial : '');
  let conectando = $state(false);
  let erro = $state('');
  /** campo com problema (destaque vermelho + foco) */
  let campoErro = $state<'endereco' | 'codigo' | ''>('');
  let colado = $state(false);
  let elEndereco: HTMLInputElement | undefined = $state();
  let elCodigo: HTMLInputElement | undefined = $state();
  let caixa: HTMLDivElement | undefined = $state();
  let ajuda = $state(false);

  /** link wayfarer://entrar?... colado em qualquer campo preenche endereço e código */
  function tentarLink(txt: string): boolean {
    const c = lerLinkConvite(txt);
    if (!c) return false;
    if (c.sistema && c.sistema !== SISTEMA_ATIVO_ID) {
      const nome = SISTEMAS.find((s) => s.id === c.sistema)?.nome ?? c.sistema;
      erro = `Este convite é de uma mesa de ${nome}. Este Wayfarer ainda não joga esse sistema.`;
      campoErro = 'endereco';
      colado = false;
      return true;
    }
    endereco = c.porta ? `${c.ip}:${c.porta}` : c.ip;
    codigo = c.codigo;
    campoErro = '';
    erro = '';
    colado = true;
    return true;
  }
  function falhar(campo: 'endereco' | 'codigo', msg: string) {
    erro = msg;
    campoErro = campo;
    ({ endereco: elEndereco, codigo: elCodigo })[campo]?.focus();
  }

  const nomeFicha = (s: FichaSalva) => s.ficha.nome.trim() || 'Sem nome';

  async function entrar(e?: Event) {
    e?.preventDefault();
    if (conectando) return;
    erro = '';
    campoErro = '';
    const end = lerEndereco(endereco);
    if (!end.ok) return falhar('endereco', end.erro);
    if (!codigoValido(codigo)) return falhar('codigo', 'O código tem 6 dígitos.');
    conectando = true;
    ajuda = false;
    const salva = fichas.find((s) => s.id === fichaId);
    try {
      const cliente = await abrirConexao({ endereco, codigo, perfil, ficha: salva?.ficha });
      salvarUltimaEntrada({ endereco: endereco.trim(), nome: perfil.nome, ...(salva ? { fichaId: salva.id } : {}) });
      onentrou(cliente, salva?.id, { endereco: endereco.trim(), codigo: codigo.trim() });
    } catch (x) {
      const msg = x instanceof Error ? x.message : 'Não foi possível entrar.';
      // sem resposta (e não recusa pelo código): mostra a ajuda de rede
      ajuda = falhaDeRede(msg);
      erro = reconectar ? mensagemFalhaReconexao(reconectar.nome, msg) : ajuda ? `${msg} (${end.host}:${end.porta})` : msg;
      if (/código/i.test(msg)) campoErro = 'codigo';
      colado = false;
    } finally {
      conectando = false;
    }
  }

  function teclas(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (!conectando) onfechar();
    } else if (e.key === 'Tab' && caixa) {
      const els = [...caixa.querySelectorAll<HTMLElement>('button:not([disabled]), input, select')];
      if (!els.length) return;
      const i = els.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        els[els.length - 1].focus();
      } else if (!e.shiftKey && i === els.length - 1) {
        e.preventDefault();
        els[0].focus();
      }
    }
  }

  onMount(() => {
    if (reconectar?.codigo && codigoValido(reconectar.codigo)) void entrar();
    else (reconectar ? elCodigo : elEndereco)?.focus();
  });
</script>

<svelte:window onkeydowncapture={teclas} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="fundo" onmousedown={(e) => { if (e.target === e.currentTarget && !conectando) onfechar(); }}>
  <div class="caixa" bind:this={caixa} role="dialog" aria-modal="true" aria-labelledby="ent-t">
    <button type="button" class="fechar" aria-label="Fechar" title="Fechar (Esc)" onclick={() => onfechar()}><X size={16} /></button>
    <div class="esq">
      <h1 id="ent-t">{reconectar ? `Reconectar a ${reconectar.nome}` : 'Entrar numa campanha'}</h1>
      <p class="intro">
        {#if reconectar && conectando}Usando o código salvo...{:else if reconectar && !reconectar.codigo}Não há código salvo desta campanha. Cole o link novo do mestre ou digite o código.{:else}Cole o link do convite no campo de endereço, ou digite o endereço (IP) e o código de 6 dígitos que o mestre vê na aba Jogadores.{/if}
      </p>
      <form onsubmit={entrar}>
        <label>
          Endereço do mestre
          <input bind:this={elEndereco} bind:value={endereco} onpaste={(e) => { if (tentarLink(e.clipboardData?.getData('text') ?? '')) e.preventDefault(); }} class:invalido={campoErro === 'endereco'} aria-invalid={campoErro === 'endereco'} oninput={() => { if (campoErro === 'endereco') campoErro = ''; tentarLink(endereco); }} placeholder="192.168.0.5:47820 ou cole o link do convite" autocomplete="off" spellcheck="false" inputmode="decimal" />
        </label>
        <label>
          Código
          <input bind:this={elCodigo} class="cod" class:invalido={campoErro === 'codigo'} aria-invalid={campoErro === 'codigo'} value={codigo} oninput={(e) => { if (campoErro === 'codigo') campoErro = ''; codigo = limparCodigo(e.currentTarget.value); e.currentTarget.value = codigo; }} placeholder="000000" inputmode="numeric" maxlength="6" autocomplete="off" />
        </label>
        <div class="eu"><PerfilAvatar nome={perfil.nome} avatar={perfil.avatar} {urlArte} tamanho={32} /> <span>Entrando como <strong>{perfil.nome}</strong></span></div>
        <label>
          Ficha (opcional)
          <select bind:value={fichaId}>
            <option value="">Sem ficha</option>
            {#each fichas as s (s.id)}<option value={s.id}>{nomeFicha(s)}</option>{/each}
          </select>
        </label>
        {#if colado}<p class="ok" role="status">Link do convite reconhecido: endereço e código preenchidos.</p>{/if}
        {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
        <div class="botoes">
          <button class="pri" type="submit" disabled={conectando}>
            {#if conectando}<Loader size={14} class="gira" /> Conectando...{:else}<LogIn size={14} /> Entrar{/if}
          </button>
          <button class="sec" type="button" onclick={() => onfechar()} disabled={conectando}>Cancelar</button>
        </div>
      </form>

      {#if ajuda}
        <div class="ajuda">
          <strong>Não conectou?</strong>
          <ul>
            <li>Confira se o mestre usou Convidar jogadores e se o IP e a porta são os que aparecem para ele.</li>
            <li>Vocês precisam estar na mesma rede (ou na mesma VPN de rede local).</li>
            <li>No PC do mestre, o Firewall do Windows pode estar bloqueando o Wayfarer: ele precisa permitir o acesso em redes privadas.</li>
          </ul>
        </div>
      {/if}
    </div>
    <aside class="dir" aria-label="Como entrar">
      <h2>Como entrar</h2>
      <ol>
        {#each PASSOS_ENTRAR as p, i (i)}
          <li><span class="n" aria-hidden="true">{i + 1}</span><span><strong>{p.titulo}</strong> {p.texto}</span></li>
        {/each}
      </ol>
    </aside>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 9000; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, 0.55); animation: ent-fade 0.16s ease-out; }
  .caixa { position: relative; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); width: min(860px, 100%); max-height: calc(100vh - 32px); overflow: auto; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); box-shadow: var(--elev-3); animation: ent-sobe 0.18s ease-out; }
  .esq { padding: 24px 26px 22px; }
  .dir { padding: 24px 24px 22px; border-left: 1px solid var(--borda); background: var(--superf); }
  .fechar { position: absolute; top: 8px; right: 8px; z-index: 1; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--raio); background: none; color: var(--muted); cursor: pointer; }
  .fechar:hover { background: var(--hover); color: var(--texto); }
  h1 { font-family: var(--serif); font-weight: 400; font-size: 26px; margin: 0 0 6px; }
  h2 { font-family: var(--serif); font-weight: 500; font-size: 18px; margin: 0 0 14px; }
  .intro { color: var(--muted); margin: 0 0 18px; font-size: 13px; line-height: 1.5; }
  form { display: flex; flex-direction: column; gap: 14px; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--muted); }
  input, select { padding: 10px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; }
  input:focus, select:focus { outline: 1px solid var(--sage); }
  input.invalido { border-color: var(--erro); outline: 1px solid var(--erro); }
  .cod { font-family: 'JetBrains Mono', monospace; font-size: 20px; letter-spacing: 0.3em; max-width: 190px; }
  .eu { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--muted); }
  .eu strong { color: var(--texto); font-weight: 500; }
  .ok { margin: 0; color: var(--sage); font-size: 13px; }
  .erro { margin: 0; color: var(--erro); font-size: 13px; line-height: 1.5; }
  .botoes { display: flex; gap: 8px; }
  .pri { display: inline-flex; align-items: center; gap: 8px; padding: 9px 18px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 13.5px; font-weight: 600; cursor: pointer; }
  .pri:disabled { opacity: 0.7; cursor: wait; }
  .sec { padding: 9px 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: none; color: var(--texto); font-size: 13.5px; cursor: pointer; }
  .sec:hover:not(:disabled) { background: var(--hover); }
  .sec:disabled { opacity: 0.5; cursor: not-allowed; }
  .pri :global(.gira) { animation: gira 1s linear infinite; }
  @keyframes gira { to { transform: rotate(360deg); } }
  .ajuda { margin-top: 18px; padding: 12px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); font-size: 12.5px; color: var(--texto-2); line-height: 1.5; }
  .ajuda ul { margin: 6px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; font-size: 13px; line-height: 1.5; color: var(--texto-2); }
  ol li { display: flex; gap: 10px; align-items: flex-start; }
  ol strong { color: var(--texto); font-weight: 600; }
  .n { flex: none; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--sage); color: var(--sobre-sage); font-size: 12px; font-weight: 700; }
  @keyframes ent-fade { from { opacity: 0; } }
  @keyframes ent-sobe { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
  @media (max-width: 720px) {
    .caixa { grid-template-columns: 1fr; }
    .dir { border-left: 0; border-top: 1px solid var(--borda); }
  }
  @media (prefers-reduced-motion: reduce) {
    .fundo, .caixa { animation: none; }
    .pri :global(.gira) { animation: none; }
  }
</style>
