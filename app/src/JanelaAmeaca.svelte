<script lang="ts">
  // A ficha de uma ameaça da mesa numa janela do Windows. Os dados e as rolagens são da mesa (mesa/ponteAmeaca.ts).
  import { onMount } from 'svelte';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import TitleBar from './lib/inicio/TitleBar.svelte';
  import AmeacasPainel from './lib/mesa/AmeacasPainel.svelte';
  import { noTauri } from './lib/janelas';
  import { CANAL_AMEACA, simples, type Acao, type EstadoAmeaca, type RecadoAmeaca } from './lib/mesa/ponteAmeaca';
  import type { MemoriaAmeacas } from './lib/mesa/ameacas';
  import type { Token } from './lib/mesa/tokens';

  let { id }: { id: string } = $props();
  let estado = $state.raw<EstadoAmeaca | null>(null);
  let demorou = $state(false);
  let memoria = $state<MemoriaAmeacas>({ id: null, aba: 'ataques', pedido: 0 });
  const canal = new BroadcastChannel(CANAL_AMEACA);
  const mandar = (r: RecadoAmeaca) => canal.postMessage(r);
  const acao = (nome: Acao, ...args: unknown[]) => mandar({ tipo: 'acao', id, acao: nome, args: simples(args) });

  const titulo = $derived(`${estado?.ameaca.dados.nome.trim() || 'Ameaça'} — Wayfarer`);
  $effect(() => {
    document.title = titulo;
    if (noTauri()) void getCurrentWindow().setTitle(titulo);
  });

  onMount(() => {
    canal.onmessage = (e: MessageEvent<RecadoAmeaca>) => {
      const r = e.data;
      if (r.tipo === 'mesa') return mandar({ tipo: 'ola', id });
      if (r.id !== id) return;
      if (r.tipo === 'estado') estado = r.estado;
      else if (r.tipo === 'fim') {
        if (noTauri()) void getCurrentWindow().close();
        else window.close();
      }
    };
    mandar({ tipo: 'ola', id });
    const t = setTimeout(() => (demorou = true), 3000);
    const sair = () => mandar({ tipo: 'tchau', id });
    window.addEventListener('pagehide', sair);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pagehide', sair);
      canal.close();
    };
  });
</script>

<div class="janela">
  <TitleBar {titulo} />
  <div class="area">
    {#if estado}
      {@const e = estado}
      <AmeacasPainel
        solta={id}
        mesaId={e.mesaId}
        ameacas={[e.ameaca]}
        {memoria}
        urlImagem={() => e.url}
        tokens={() => e.tokens as Token[]}
        tokenPadrao={() => e.padrao}
        onmudar={(l) => l[0] && acao('mudar', l[0])}
        oncolocar={() => acao('colocar')}
        onarrastar={() => {}}
        onrolarataque={(_, at, oculto, tokenId) => acao('ataque', at, oculto, tokenId)}
        onrolarteste={(_, nome, bonus, oculto, nota) => acao('teste', nome, bonus, oculto, nota)}
        onrolardano={(_, at, oculto) => acao('dano', at, oculto)}
        onimagem={() => acao('imagem')}
        onmensagem={(_, t, oculto) => acao('mensagem', t, oculto)}
        onlancar={(_, chave, tokenId, oculto) => acao('lancar', chave, tokenId, oculto)}
      />
    {:else if demorou}
      <p>Abra a mesa na janela principal para ver esta ameaça.</p>
    {/if}
  </div>
</div>

<style>
  .janela { display: flex; flex-direction: column; height: 100vh; background: var(--janela); }
  .area { flex: 1; min-height: 0; overflow: hidden; background: var(--painel-2); }
  p { padding: 24px; color: var(--muted); text-align: center; }
</style>
