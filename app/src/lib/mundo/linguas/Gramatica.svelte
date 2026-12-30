<script lang="ts">
  // Plural, passado, futuro e negação: como cada um se marca, com um exemplo ao lado.
  import { JEITOS, REGRAS, marcaDe, marcar, palavraAtual, type Jeito, type Lingua, type Marca, type Regra } from '../../lingua/modelo';

  let { l, mudar }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void } = $props();

  const EXEMPLO: Record<Regra, [string, string, 'substantivo' | 'verbo', string]> = {
    plural: ['pedra', 'pedra', 'substantivo', 'pedras'],
    passado: ['ver', 'vê', 'verbo', 'viu'],
    futuro: ['ver', 'vê', 'verbo', 'verá'],
    negacao: ['ver', 'vê', 'verbo', 'não vê'],
  };
  const gravar = (regra: Regra, m: Marca) => mudar({ ...l, gramatica: { ...l.gramatica, [regra]: m } }, `regra:${regra}`);
</script>

<div class="regras">
  {#each REGRAS as [regra, nome] (regra)}
    {@const m = marcaDe(l, regra)}
    {@const [sig, pt, classe, ptDepois] = EXEMPLO[regra]}
    {@const base = palavraAtual(l, sig, classe)}
    <div class="regra" role="group" aria-label={nome}>
      <strong>{nome}</strong>
      <select aria-label={`${nome}: como se marca`} value={m.jeito} onchange={(e) => gravar(regra, { ...m, jeito: e.currentTarget.value as Jeito })}>
        {#each JEITOS as [v, r] (v)}<option value={v}>{r}</option>{/each}
      </select>
      <input type="text" maxlength="12" aria-label={`${nome}: o som`} value={m.som} disabled={m.jeito === 'nada'} oninput={(e) => gravar(regra, { ...m, som: e.currentTarget.value.trim() })} />
      <span class="ex"><span>{pt} → {ptDepois}</span><b>{base} → {marcar(base, m)}</b></span>
    </div>
  {/each}
</div>

<style>
  .regras { display: flex; flex-direction: column; gap: 8px; }
  .regra { display: grid; grid-template-columns: 80px 190px 90px minmax(0, 1fr); align-items: center; gap: 10px; font-size: 13px; }
  input { width: 100%; }
  .ex { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
  .ex span { color: var(--muted); }
  .ex b { font-family: var(--serif); font-weight: 500; font-size: 17px; }
</style>
