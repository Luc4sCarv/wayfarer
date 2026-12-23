<script lang="ts">
  // Campo numérico com sufixo ("px", "células"). Aceita vírgula; confirma ao sair do campo ou com Enter.
  let { valor, onmudar, sufixo = '', min = -Infinity, max = Infinity, casas = 4, rotulo, largura = 0, desabilitado = false }: {
    valor: number;
    onmudar: (n: number) => void;
    sufixo?: string;
    min?: number;
    max?: number;
    casas?: number;
    rotulo: string;
    largura?: number;
    desabilitado?: boolean;
  } = $props();

  const fmt = (n: number) => String(Math.round(n * 10 ** casas) / 10 ** casas).replace('.', ',');
  let texto = $state('');
  let foco = false;
  $effect(() => {
    const v = valor;
    if (!foco) texto = fmt(v);
  });
  function confirmar() {
    foco = false;
    const n = Number(texto.trim().replace(',', '.'));
    if (texto.trim() === '' || !Number.isFinite(n)) {
      texto = fmt(valor);
      return;
    }
    const c = Math.min(max, Math.max(min, n));
    texto = fmt(c);
    if (c !== valor) onmudar(c);
  }
</script>

<span class="campo" style={largura ? `width:${largura}px` : ''}>
  <input
    type="text"
    inputmode="decimal"
    aria-label={rotulo}
    disabled={desabilitado}
    bind:value={texto}
    onfocus={() => (foco = true)}
    onblur={confirmar}
    onkeydown={(e) => {
      if (e.key === 'Enter') e.currentTarget.blur();
      else if (e.key === 'Escape') {
        texto = fmt(valor);
        e.currentTarget.blur();
      }
    }}
  />
  {#if sufixo}<span class="suf">{sufixo}</span>{/if}
</span>

<style>
  .campo { display: inline-flex; align-items: stretch; min-width: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--campo); overflow: hidden; }
  .campo:focus-within { border-color: var(--sage); }
  input { flex: 1; min-width: 0; width: 100%; height: 32px; padding: 0 8px; border: 0; background: none; color: var(--texto); font-size: 13px; font-variant-numeric: tabular-nums; }
  input:focus { outline: none; }
  .suf { display: grid; place-items: center; padding: 0 8px; background: var(--superf-2); color: var(--muted); font-size: 12px; border-left: 1px solid var(--borda); white-space: nowrap; }
</style>
