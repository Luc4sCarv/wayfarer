<script lang="ts">
  // "A <qual relação> B": a pergunta que vem depois de puxar uma linha no grafo.
  import { PROPRIA, opcoesDeRelacao, type Pedido } from './relacoes';

  let { de, para, onligar, oncancelar, confirmar = 'Ligar', cancelar = 'Cancelar' }: { de: string; para: string; onligar: (p: Pedido) => void; oncancelar: () => void; confirmar?: string; cancelar?: string } = $props();

  const opcoes = opcoesDeRelacao();
  let escolha = $state('');
  let rotulo = $state('');
  let inverso = $state('');
  const pronto = $derived(!!escolha && (escolha !== PROPRIA || !!rotulo.trim()));
  const frase = $derived(escolha === PROPRIA ? rotulo.trim() || '…' : (opcoes.find((o) => o.valor === escolha)?.rotulo ?? '…'));

  function enviar(ev: Event) {
    ev.preventDefault();
    if (!pronto) return;
    const invertida = escolha.startsWith('!');
    onligar({ tipo: invertida ? escolha.slice(1) : escolha, invertida, rotulo, inverso });
  }
  const foco = (el: HTMLSelectElement) => el.focus();
</script>

<form onsubmit={enviar}>
  <p class="frase"><strong>{de}</strong> <span>{frase}</span> <strong>{para}</strong></p>
  <select aria-label="Qual relação" bind:value={escolha} use:foco>
    <option value="" disabled>Escolha a relação…</option>
    <optgroup label="Família">
      {#each opcoes.filter((o) => o.familia) as o (o.valor)}<option value={o.valor}>{o.rotulo}</option>{/each}
    </optgroup>
    <optgroup label="Outras">
      {#each opcoes.filter((o) => !o.familia) as o (o.valor)}<option value={o.valor}>{o.rotulo}</option>{/each}
    </optgroup>
    <option value={PROPRIA}>Escrever a minha…</option>
  </select>
  {#if escolha === PROPRIA}
    <input type="text" maxlength="60" aria-label="Nome da relação" placeholder="Ex.: deve dinheiro a" bind:value={rotulo} />
    <input type="text" maxlength="60" aria-label="Nome visto do outro lado" placeholder="Visto do outro lado (ex.: cobra)" bind:value={inverso} />
  {/if}
  <div class="mu-botoes">
    <button type="button" class="mu-b mini" onclick={oncancelar}>{cancelar}</button>
    <button type="submit" class="mu-b pri mini" disabled={!pronto}>{confirmar}</button>
  </div>
</form>

<style>
  form { display: flex; flex-direction: column; gap: 8px; }
  .frase { margin: 0; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
  .frase span { color: var(--sage); }
  select, input { width: 100%; }
</style>
