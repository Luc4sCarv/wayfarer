<script lang="ts">
  // Mini-controle de PV e PM dentro dos menus do token (clique e botão direito): −/+ e um campo "dano/cura" com Enter,
  // sem trocar a aba do painel lateral. "-5" = dano, "+5" = cura, "5" = valor novo. Quem usa decide para onde vai (ficha do jogador ou barra do token).
  import { Minus, Plus } from 'lucide-svelte';
  import { ajustarPontos, aplicarCampoPontos } from './menuTokenAjuda';
  import type { Token } from './tokens';

  let { token, onpontos }: {
    token: Token;
    onpontos: (alvo: 'pv' | 'pm', valor: number, max: number) => void;
  } = $props();

  const alvos = $derived((['pv', 'pm'] as const).filter((k) => !!token.barras[k]));
  let texto = $state<Record<'pv' | 'pm', string>>({ pv: '', pm: '' });
  let erro = $state<'pv' | 'pm' | null>(null);

  function aplicar(k: 'pv' | 'pm') {
    const b = token.barras[k];
    if (!b) return;
    const v = aplicarCampoPontos(texto[k], b.v, b.max);
    if (v === null) {
      erro = texto[k].trim() === '' ? null : k;
      return;
    }
    erro = null;
    texto[k] = '';
    onpontos(k, v, b.max);
  }
  function passo(k: 'pv' | 'pm', delta: number) {
    const b = token.barras[k];
    if (b) onpontos(k, ajustarPontos(b.v, delta, b.max), b.max);
  }
</script>

<div class="pvpm" role="group" aria-label="PV e PM de {token.nome}">
  {#each alvos as k (k)}
    {@const b = token.barras[k]!}
    <div class="linha" data-alvo={k}>
      <span class="rot">{k.toUpperCase()}</span>
      <button class="mini" title="Tirar 1 de {k.toUpperCase()}" aria-label="Tirar 1 de {k.toUpperCase()}" onclick={() => passo(k, -1)}><Minus size={12} /></button>
      <span class="valor" aria-label="{k.toUpperCase()} atual e máximo">{b.v}/{b.max}</span>
      <button class="mini" title="Somar 1 a {k.toUpperCase()}" aria-label="Somar 1 a {k.toUpperCase()}" onclick={() => passo(k, 1)}><Plus size={12} /></button>
      <input
        type="text"
        inputmode="numeric"
        class:erro={erro === k}
        placeholder="-dano +cura"
        title="-5 = dano de 5; +5 = cura de 5; 5 = valor novo. Enter aplica."
        aria-label="Dano ou cura de {k.toUpperCase()} (Enter aplica)"
        bind:value={texto[k]}
        onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); aplicar(k); } }}
      />
    </div>
  {:else}
    <p class="dica">Sem barras de PV/PM neste token.</p>
  {/each}
</div>

<style>
  .pvpm { display: flex; flex-direction: column; gap: 4px; padding: 4px 6px; pointer-events: auto; color: var(--texto); font-size: 12px; }
  .linha { display: flex; align-items: center; gap: 4px; }
  .rot { width: 22px; font-weight: 600; }
  .valor { min-width: 44px; text-align: center; font-variant-numeric: tabular-nums; }
  .mini { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); cursor: pointer; }
  .mini:hover { background: var(--hover); }
  input { width: 76px; padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  input.erro { border-color: var(--erro); }
  .dica { margin: 0; color: var(--muted); font-size: 11.5px; }
</style>
