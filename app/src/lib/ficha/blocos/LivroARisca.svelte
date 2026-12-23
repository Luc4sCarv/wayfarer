<script lang="ts">
  // "Seguir o livro à risca": uma opção por ficha (ligada por padrão). Na ficha do jogador e, para o mestre, na ficha vista pela rede.
  let { ligado, onmudar }: { ligado: boolean; onmudar: (v: boolean) => void } = $props();
  // a caixa só muda quando o estado muda de verdade (o mestre espera a ficha do jogador responder)
  function mudar(e: Event) {
    const caixa = e.currentTarget as HTMLInputElement;
    const v = caixa.checked;
    caixa.checked = ligado;
    onmudar(v);
  }
</script>

<label class="livro-a-risca" title="Ligado: armadura pesada, poderes de arma sempre ativos e 0 PV ou menos são aplicados sozinhos. Na criação e no subir de nível, barra o que o livro não permite (limites de escolhas, pré-requisitos, divindade da classe). Desligado: valem os valores e escolhas manuais, e as travas viram avisos.">
  <input type="checkbox" checked={ligado} onchange={mudar} />
  Seguir o livro à risca
</label>

<style>
  .livro-a-risca { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin: 0 0 4px; font-size: 12px; color: var(--f-muted, var(--muted)); cursor: pointer; }
  input { margin: 0; cursor: pointer; }
</style>
