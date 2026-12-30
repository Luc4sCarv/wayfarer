<script lang="ts">
  // Bônus por perícia posto à mão, para a ficha clássica (nos outros temas a coluna fica na lista de perícias).
  import { definirBonusPericia } from '../../regras/ficha';
  import { usarFicha } from '../contexto';
  import { sa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const bonus = (id: string) => ficha.bonusPericia?.[id];
</script>

<ul class="bonus-lista">
  {#each d.pericias as p (p.id)}
    <li>
      <span class="n">{p.nome}</span>
      <input type="number" class="v" aria-label="Bônus em {p.nome}" placeholder="0" value={bonus(p.id)?.valor || ''} onchange={(e) => definirBonusPericia(ficha, p.id, Number(e.currentTarget.value || 0))} />
      <input type="text" maxlength="40" aria-label="Nome do bônus em {p.nome}" placeholder="de onde vem" disabled={!bonus(p.id)?.valor} value={bonus(p.id)?.nome ?? ''} onchange={(e) => definirBonusPericia(ficha, p.id, bonus(p.id)!.valor, e.currentTarget.value)} />
      <span class="t" data-conta={p.calculo.texto}>{sa(p.calculo.total)}</span>
    </li>
  {/each}
</ul>

<style>
  .bonus-lista { list-style: none; margin: 0; padding: 0 !important; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); gap: 2px 12px; }
  li { display: grid; grid-template-columns: minmax(0, 1fr) 52px minmax(0, 1fr) 32px; align-items: center; gap: 4px; margin: 0; }
  .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  input { width: 100%; min-width: 0; }
  .t { text-align: right; font-variant-numeric: tabular-nums; color: var(--f-acento); font-weight: 600; }
</style>
