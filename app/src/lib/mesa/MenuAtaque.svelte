<script lang="ts">
  // Ataque de ameaça (mestre): menu colado à esquerda da barra lateral, sem nada por cima do mapa. Alvos da página
  // (ou clique direto no token), "Rolar sem alvo" e rolagem oculta. Sai com Esc, clicando fora, no × ou em Cancelar.
  import { X, Dices } from 'lucide-svelte';
  import { onMount } from 'svelte';
  import type { ControleCombate } from './combateControle.svelte';
  import { catalogo } from '../conteudo';
  import type { AmeacaMestre } from './ameacas';
  import { opcoesDaAmeaca } from './combateTela';
  import type { Token } from './tokens';

  let { ctrl, ameaca, quem, onrolar }: {
    ctrl: ControleCombate;
    ameaca: AmeacaMestre;
    /** tokens desta ameaça na página */
    quem: Token[];
    /** a rolagem sem alvo */
    onrolar: (atacante: string | null, opcao: string, oculto: boolean) => void;
  } = $props();

  const mira = $derived(ctrl.mira!);
  const atacante = $derived(quem.find((t) => t.id === mira.atacante) ?? null);
  // o bônus já com as condições do token que ataca
  const opcoes = $derived(opcoesDaAmeaca(ameaca, { condicoes: atacante?.condicoes ?? [], cat: catalogo }));
  const rotulo = $derived(opcoes.find((o) => o.id === mira.opcao)?.rotulo ?? '');
  const alvos = $derived(atacante ? ctrl.alvos(atacante.id) : []);
  // inimigos primeiro; quem não é de jogador (outra ameaça) vai no grupo de baixo
  const grupos = $derived.by(() => {
    const itens = alvos.map((t, i) => ({ t, nome: t.nome || `Alvo sem nome ${i + 1}`, aliado: !t.dono }));
    return [
      { rotulo: '', itens: itens.filter((x) => !x.aliado) },
      { rotulo: 'Aliados', itens: itens.filter((x) => x.aliado) },
    ].filter((g) => g.itens.length);
  });
  const mudar = (p: Partial<typeof mira>) => (ctrl.mira = { ...mira, ...p });

  onMount(() => {
    // clicar fora fecha (sem engolir o clique); o botão do meio continua arrastando o mapa
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (e.button === 1 || alvo.closest('.menu-ataque, .mira-camada, .zoom, [role="alertdialog"], .fundo')) return;
      ctrl.cancelarMira();
    };
    window.addEventListener('pointerdown', fora, true);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      ctrl.sobre = null;
    };
  });
</script>

<aside class="menu-ataque" aria-label="Atacar com a ameaça">
  <header>
    <div class="tit"><strong>{rotulo || 'Ataque'}</strong><span>{atacante?.nome || ameaca.dados.nome}</span></div>
    <button type="button" class="fechar" aria-label="Cancelar o ataque (Esc)" title="Cancelar (Esc)" onclick={() => ctrl.cancelarMira()}><X size={15} /></button>
  </header>

  {#if quem.length > 1}
    <label>Quem ataca
      <select aria-label="Quem ataca" value={mira.atacante ?? ''} onchange={(e) => mudar({ atacante: e.currentTarget.value })}>
        {#each quem as t (t.id)}<option value={t.id}>{t.nome || ameaca.dados.nome}</option>{/each}
      </select>
    </label>
  {/if}
  {#if opcoes.length > 1}
    <label>Ataque
      <select aria-label="Ataque" value={mira.opcao} onchange={(e) => mudar({ opcao: e.currentTarget.value })}>
        {#each opcoes as o (o.id)}<option value={o.id}>{o.rotulo}</option>{/each}
      </select>
    </label>
  {/if}
  <label class="caixa"><input type="checkbox" checked={mira.oculto} onchange={(e) => mudar({ oculto: e.currentTarget.checked })} /> Rolagem oculta (só o mestre vê)</label>

  {#if atacante}
    <h4>Alvos nesta página</h4>
    <ul class="alvos">
      {#each grupos as g (g.rotulo)}
        {#if g.rotulo}<li class="grupo">{g.rotulo}</li>{/if}
        {#each g.itens as { t, nome } (t.id)}
          <li><button type="button" class:sobre={ctrl.sobre === t.id} onclick={() => ctrl.atacar(t.id, atacante.id, mira.opcao, mira.oculto)} onpointerenter={() => (ctrl.sobre = t.id)} onpointerleave={() => (ctrl.sobre = null)}>{nome}</button></li>
        {/each}
      {:else}
        <li class="vazio">Nenhum alvo com ficha nesta página.</li>
      {/each}
    </ul>
    <p class="dica" role="status">Clique num alvo aqui ou direto no mapa. Clicar no vazio ou apertar Esc sai.</p>
  {:else}
    <p class="dica">{ameaca.dados.nome} não tem token no mapa desta página: só dá para rolar sem alvo.</p>
  {/if}
  <button type="button" class="acao" onclick={() => { const m = mira; const quemId = atacante?.id ?? null; ctrl.cancelarMira(); onrolar(quemId, m.opcao, m.oculto); }}><Dices size={14} /> Rolar sem alvo</button>
  <button type="button" class="acao discreto" onclick={() => ctrl.cancelarMira()}>Cancelar</button>
</aside>

<style>
  .menu-ataque { flex: none; width: 232px; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: 10px; overflow-y: auto; background: var(--painel); border-left: 1px solid var(--borda); color: var(--texto); font-size: 12.5px; }
  .menu-ataque > * { flex: none; }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
  .tit { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
  .tit strong { font-size: 14px; }
  .tit span { color: var(--muted); font-size: 11.5px; }
  .fechar { flex: none; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .fechar:hover { background: var(--hover); }
  label { display: flex; flex-direction: column; gap: 3px; color: var(--muted); font-size: 11.5px; }
  .caixa { flex-direction: row; align-items: center; gap: 6px; color: var(--texto); font-size: 12px; cursor: pointer; }
  select { min-width: 0; width: 100%; padding: 5px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  h4 { margin: 4px 0 0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
  .alvos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; max-height: 40vh; overflow-y: auto; }
  .alvos button { width: 100%; text-align: left; padding: 6px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .alvos button:hover, .alvos button.sobre { border-color: var(--sage); background: var(--sel); }
  .grupo { color: var(--muted); font-size: 11.5px; padding: 4px 2px 0; border-top: 1px solid var(--borda); }
  .vazio, .dica { margin: 0; color: var(--muted); line-height: 1.45; }
  .acao { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 9px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .acao:hover { background: var(--hover); }
  .discreto { border-color: var(--borda); color: var(--muted); }
</style>
