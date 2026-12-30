<script lang="ts">
  // Modo mira: uma camada sobre o mapa destaca os alvos (o clique num token ataca; clicar no vazio sai). O jogador tem um
  // popup pequeno com o ataque e a lista de alvos; o mestre usa o menu lateral (MenuAtaque), e o mapa já aceita o clique
  // no alvo. Esc (ou botão direito) cancela. O zoom e o arrasto continuam.
  import { movel } from '../ui/mover';
  import { cantoLivre } from './combateTela';
  import { X, Dices } from 'lucide-svelte';
  import type { ControleCombate, Atacante } from './combateControle.svelte';
  import { tokenNoPonto, type Token } from './tokens';
  import type { VistaMapa } from './mapa';

  let { ctrl, vista, celulaPx, ehMestre, onrolar }: {
    ctrl: ControleCombate;
    vista: VistaMapa;
    celulaPx: number;
    ehMestre: boolean;
    /** a rolagem simples, sem alvo (a de sempre) */
    onrolar: (atacante: Atacante, opcao: string, oculto: boolean) => void;
  } = $props();

  const mira = $derived(ctrl.mira);
  const atacante = $derived(ctrl.atacanteDaMira());
  /** mestre sem atacante definido (ambíguo): só escolhe o alvo depois de dizer quem ataca */
  const falta = $derived(ehMestre && !atacante);
  const alvos = $derived(mira && !falta ? ctrl.alvos(mira.atacante) : []);
  const nomeDe = (t: Token, i: number) => (ehMestre || t.mostrarNome ? t.nome : '') || `Alvo sem nome ${i + 1}`;
  // inimigos antes; quem é do mesmo lado do atacante (personagem x ameaça, pelo dono do token) vai num grupo à parte
  const atacanteDeJogador = $derived(!ehMestre || !!ctrl.tokensNaTela().find((t) => t.id === mira?.atacante)?.dono);
  const grupos = $derived.by(() => {
    const itens = alvos.map((t, i) => ({ t, nome: nomeDe(t, i), aliado: !!t.dono === atacanteDeJogador }));
    return [
      { rotulo: '', itens: itens.filter((x) => !x.aliado) },
      { rotulo: 'Aliados', itens: itens.filter((x) => x.aliado) },
    ].filter((g) => g.itens.length);
  });

  /** onde o botão desceu: arrastar o mapa não pode contar como "clicou no vazio" */
  let desceu = { x: 0, y: 0 };
  let camada: HTMLDivElement | undefined = $state();

  // o popup vai para o canto que encobre menos tokens (alvos e atacante), para não tampar o que se quer clicar
  let larguraMapa = $state(0);
  let alturaMapa = $state(0);
  let alturaPopup = $state(0);
  const canto = $derived.by(() => {
    if (!mira) return '';
    return cantoLivre(ctrl.tokensNaTela().map((t) => ({ x: vista.x + t.x * vista.zoom, y: vista.y + t.y * vista.zoom, raio: (t.celulas * celulaPx * vista.zoom) / 2 })), larguraMapa, alturaMapa, 232, alturaPopup);
  });

  function tokenEm(e: MouseEvent): Token | null {
    const r = camada!.getBoundingClientRect();
    return tokenNoPonto(alvos, { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom }, celulaPx);
  }
  function escolher(t: Token) {
    if (mira) ctrl.atacar(t.id, mira.atacante, mira.opcao, mira.oculto);
  }

  $effect(() => {
    if (!mira) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      ctrl.cancelarMira();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  });
</script>

{#if mira}
  <!-- o teclado usa a lista do popup e o Esc; o mapa é só o caminho do mouse -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class="mira-camada armada"
    bind:this={camada}
    bind:clientWidth={larguraMapa}
    bind:clientHeight={alturaMapa}
    onpointerdown={(e) => (desceu = { x: e.clientX, y: e.clientY })}
    onclick={(e) => { const t = tokenEm(e); if (t) escolher(t); else if (Math.hypot(e.clientX - desceu.x, e.clientY - desceu.y) < 6) ctrl.cancelarMira(); }}
    onpointermove={(e) => (ctrl.sobre = tokenEm(e)?.id ?? null)}
    oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); ctrl.cancelarMira(); }}
  >
    {#each alvos as t (t.id)}
      {@const lado = t.celulas * celulaPx * vista.zoom}
      <div class="anel" class:sobre={ctrl.sobre === t.id} data-alvo={t.id} style="left:{vista.x + t.x * vista.zoom}px; top:{vista.y + t.y * vista.zoom}px; width:{lado + 8}px; height:{lado + 8}px"></div>
    {/each}
  </div>
  {#if !ehMestre}
  <div class="popup-mira flutua {canto}" bind:offsetHeight={alturaPopup} role="dialog" aria-label="Escolher o alvo" use:movel={{ id: 'mira', alca: 'header' }}>
    <header><strong>Escolha o alvo</strong><button type="button" class="fechar" aria-label="Cancelar o ataque (Esc)" title="Cancelar (Esc)" onclick={() => ctrl.cancelarMira()}><X size={13} /></button></header>
    {#if atacante}
      <div class="quem">{atacante.nome}</div>
    {/if}
    {#if atacante}
      <label>Ataque
        <select aria-label="Ataque" value={mira.opcao} onchange={(e) => (ctrl.mira = { ...mira, opcao: e.currentTarget.value })}>
          {#each atacante.opcoes as o (o.id)}<option value={o.id}>{o.rotulo}</option>{/each}
        </select>
      </label>
    {/if}
    <ul class="alvos">
      {#each grupos as g (g.rotulo)}
        {#if g.rotulo}<li class="grupo">{g.rotulo}</li>{/if}
        {#each g.itens as { t, nome } (t.id)}
          <li><button type="button" onclick={() => escolher(t)} onpointerenter={() => (ctrl.sobre = t.id)} onpointerleave={() => (ctrl.sobre = null)}>{nome}</button></li>
        {/each}
      {:else}
        <li class="vazio">Nenhum alvo que você veja nesta página.</li>
      {/each}
    </ul>
    {#if atacante}
      <button type="button" class="simples" onclick={() => { const a = atacante; const m = mira; ctrl.cancelarMira(); onrolar(a, m.opcao, m.oculto); }}><Dices size={13} /> Rolar sem alvo</button>
    {/if}
  </div>
  {/if}
{/if}

<style>
  .mira-camada { position: absolute; inset: 0; z-index: 2; overflow: hidden; cursor: crosshair; }
  .anel { position: absolute; transform: translate(-50%, -50%); box-sizing: border-box; border: 2px dashed var(--sage); border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55); pointer-events: none; }
  .anel.sobre { border-style: solid; border-width: 3px; background: color-mix(in srgb, var(--sage) 22%, transparent); }
  /* o .flutua do MesaJogador é de escopo dele: a moldura precisa estar aqui */
  .popup-mira { position: absolute; background: color-mix(in srgb, var(--painel) 95%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); cursor: default; z-index: 4; left: 10px; top: 52px; width: 232px; max-height: calc(100% - 120px); display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; font-size: 12.5px; color: var(--texto); }
  .popup-mira.direita { left: auto; right: 10px; }
  .popup-mira.baixo { top: auto; bottom: 62px; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  label { display: flex; flex-direction: column; gap: 3px; color: var(--muted); font-size: 11.5px; }
  select { min-width: 0; width: 100%; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  .quem { font-weight: 600; }
  .alvos { list-style: none; margin: 0; padding: 0; overflow-y: auto; min-height: 40px; max-height: 180px; display: flex; flex-direction: column; gap: 2px; }
  .alvos button { width: 100%; text-align: left; padding: 4px 8px; border: 1px solid transparent; border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .alvos button:hover { border-color: var(--sage); background: var(--sel); }
  .vazio { color: var(--muted); padding: 2px 4px; }
  .grupo { color: var(--muted); font-size: 11.5px; padding: 4px 4px 0; border-top: 1px solid var(--borda); }
  .fechar { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .fechar:hover { background: var(--hover); }
  .simples { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 5px 9px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .simples:hover { background: var(--hover); }
</style>
