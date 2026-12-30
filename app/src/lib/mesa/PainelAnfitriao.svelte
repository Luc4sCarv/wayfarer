<script lang="ts">
  import { Copy, Check, Radio, Power, ChevronDown, ChevronRight } from 'lucide-svelte';
  import { enderecoCompleto, type InfoMesa } from '../rede/anfitriao';
  import { montarLinkConvite } from '../perfil';
  import { SISTEMA_ATIVO_ID } from '../sistemaAtivo';
  import { copiarTexto } from '../copiar';
  import { estaRecolhido, guardarRecolhido } from './recolhidos';

  let { info, ocupado, erro, disponivel, porta, conectados, onabrir, onfechar }: {
    info: InfoMesa | null;
    ocupado: boolean;
    erro: string;
    /** false no navegador (sem Tauri): a mesa em rede só funciona no aplicativo */
    disponivel: boolean;
    porta: number;
    conectados: number;
    onabrir: () => void;
    onfechar: () => void;
  } = $props();

  let copiado = $state('');
  let ajuda = $state(false);
  let recolhido = $state(estaRecolhido('mesa-mestre'));
  const fechado = $derived(!!info && recolhido);
  function alternar() {
    recolhido = !recolhido;
    guardarRecolhido('mesa-mestre', recolhido);
  }
  async function copiar(texto: string, chave: string) {
    await copiarTexto(texto);
    copiado = chave;
    setTimeout(() => copiado === chave && (copiado = ''), 1500);
  }
</script>

<section class="anf">
  {#if !info}
    <h3><Radio size={15} /> Só você na mesa</h3>
    <p class="txt">Convide jogadores para que eles entrem pelo seu IP e um código. Este computador vira o servidor. Sozinho, você já pode montar o mapa, usar a iniciativa e rolar dados.</p>
    {#if !disponivel}
      <p class="aviso">Convidar jogadores só funciona no aplicativo instalado, não no navegador.</p>
    {:else}
      <button class="pri" disabled={ocupado} onclick={onabrir}><Power size={14} /> {ocupado ? 'Abrindo...' : 'Convidar jogadores'}</button>
      <p class="dica">Porta {porta} (mude em Configurações).</p>
    {/if}
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
  {:else}
    <h3 class="aberta"><button type="button" class="topo" aria-expanded={!recolhido} title={recolhido ? 'Mostrar código e endereço' : 'Recolher'} onclick={alternar}><span class="ponto"></span> Aberta para jogadores <span class="cont">{conectados} {conectados === 1 ? 'jogador' : 'jogadores'}</span><span class="dobra" class:recolhido><ChevronDown size={15} /></span></button></h3>
    {#if !recolhido}
    <div class="bloco">
      <span class="rot">Código</span>
      <div class="linha">
        <code class="codigo" aria-label="Código para entrar">{info.codigo}</code>
        <button class="copiar" onclick={() => copiar(info.codigo, 'codigo')}>{#if copiado === 'codigo'}<Check size={13} /> Copiado{:else}<Copy size={13} /> Copiar{/if}</button>
      </div>
    </div>
    <div class="bloco">
      <span class="rot">Endereço (IP:porta)</span>
      {#each info.ips as i (i.ip)}
        <div class="linha">
          <code class="end">{enderecoCompleto(i.ip, info.porta)}</code>
          <span class="iface" title="Placa de rede">{i.interface}</span>
          <button class="copiar" onclick={() => copiar(enderecoCompleto(i.ip, info.porta), i.ip)}>{#if copiado === i.ip}<Check size={13} /> Copiado{:else}<Copy size={13} /> Copiar{/if}</button>
          <button class="copiar" title="Copia um link que o jogador cola em Entrar para preencher IP e código" onclick={() => copiar(montarLinkConvite({ ip: i.ip, porta: info.porta, codigo: info.codigo, sistema: SISTEMA_ATIVO_ID }), 'link' + i.ip)}>{#if copiado === 'link' + i.ip}<Check size={13} /> Copiado{:else}<Copy size={13} /> Link{/if}</button>
        </div>
      {:else}
        <p class="aviso">Nenhuma rede encontrada. Conecte-se a uma rede (Wi-Fi, cabo ou VPN) e abra para jogadores de novo.</p>
      {/each}
      <p class="dica">Use o IP da mesma rede dos jogadores. Pela internet, use uma VPN de rede local (Radmin, ZeroTier, Hamachi) e o IP dela.</p>
    </div>
    <button class="sec" onclick={onfechar}><Power size={14} /> Fechar para jogadores</button>
    {/if}
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
  {/if}

  {#if !fechado}
  <button class="ajuda-bt" aria-expanded={ajuda} onclick={() => (ajuda = !ajuda)}>
    <span class="seta" class:aberta={ajuda}><ChevronRight size={13} /></span> Ninguém consegue entrar?
  </button>
  {#if ajuda}
    <div class="ajuda">
      <ul>
        <li><strong>Firewall do Windows:</strong> na primeira vez, o Windows pergunta se o Wayfarer pode usar a rede. Marque <em>Redes privadas</em> (e públicas, se for o caso) e clique em <em>Permitir acesso</em>. Se você já negou, abra "Permitir um aplicativo pelo Firewall do Windows" e marque o Wayfarer.</li>
        <li><strong>Mesma rede:</strong> mestre e jogadores precisam estar no mesmo Wi-Fi/cabo, ou na mesma VPN de rede local.</li>
        <li><strong>IP certo:</strong> se aparecem vários endereços, teste o que começa com 192.168 (rede doméstica) ou o da VPN.</li>
        <li><strong>Código:</strong> muda a cada vez que você abre para jogadores. Depois de 5 erros seguidos, espere um minuto.</li>
      </ul>
    </div>
  {/if}
  {/if}
</section>

<style>
  .anf { padding: 12px; border-bottom: 1px solid var(--borda); display: flex; flex-direction: column; gap: 10px; background: var(--superf); }
  h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 17px; }
  .topo { display: flex; align-items: center; gap: 8px; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .dobra { display: inline-flex; color: var(--muted); transition: transform 0.15s ease; }
  .dobra.recolhido { transform: rotate(-90deg); }
  .ponto { width: 9px; height: 9px; border-radius: var(--raio-circ); background: var(--sage); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sage) 25%, transparent); }
  .cont { margin-left: auto; font-family: var(--sans); font-size: 11.5px; color: var(--muted); }
  .txt, .dica { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.5; }
  .aviso { margin: 0; font-size: 12px; color: var(--aviso); line-height: 1.5; }
  .erro { margin: 0; font-size: 12px; color: var(--erro); line-height: 1.5; }
  .bloco { display: flex; flex-direction: column; gap: 6px; }
  .rot { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
  .codigo { font-family: var(--mono, 'JetBrains Mono', monospace); font-size: 24px; letter-spacing: 0.18em; color: var(--sage); }
  .end { font-family: var(--mono, 'JetBrains Mono', monospace); font-size: 13px; color: var(--texto); overflow-wrap: anywhere; user-select: all; }
  .iface { font-size: 10.5px; color: var(--muted); min-width: 0; overflow-wrap: anywhere; order: 1; flex: 1 0 100%; }
  .copiar { margin-left: auto; flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 11.5px; cursor: pointer; }
  .copiar:hover { background: var(--hover); color: var(--texto-forte); }
  .pri, .sec { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .pri:disabled { opacity: 0.6; cursor: wait; }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); font-weight: 500; }
  .sec:hover { background: var(--menu); }
  .ajuda-bt { display: flex; align-items: center; gap: 6px; padding: 2px 0; border: 0; background: none; color: var(--texto-2); font-size: 12px; cursor: pointer; text-align: left; }
  .seta { display: inline-flex; transition: transform 0.15s ease; }
  .seta.aberta { transform: rotate(90deg); }
  .ajuda { font-size: 12px; color: var(--texto-2); line-height: 1.5; }
  .ajuda ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }
  .ajuda em { font-style: normal; color: var(--texto); }
</style>
