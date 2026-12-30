<script lang="ts" module>
  import type { Quando } from '../tempo';
  /** aparece dentro dos dias: começa (e termina, se for período) num dia certo */
  export const temDia = (q: Quando) => q.ini.dia !== undefined && (!q.fim || q.fim.dia !== undefined);
</script>

<script lang="ts">
  // Um mês do calendário do mundo: os dias na grade da semana, com luas, feriados, estações e eventos.
  import { Lock } from 'lucide-svelte';
  import { diaDaSemana, diasNoMes, escreverData, inicioDoMes, intervaloDoQuando, marcaDaLua, type Calendario } from '../tempo';
  import type { Evento } from './LinhaDoTempo.svelte';

  let { cal, eventos, ano, mes, dia, ondia, onevento }: {
    cal: Calendario;
    eventos: Evento[];
    ano: number;
    /** índice do mês */
    mes: number;
    /** o dia escolhido (número absoluto) */
    dia: number | null;
    ondia: (abs: number) => void;
    onevento: (id: string) => void;
  } = $props();

  const inicio = $derived(inicioDoMes(cal, ano, mes));
  const total = $derived(diasNoMes(cal, mes, ano));
  const vazios = $derived(diaDaSemana(cal, inicio));
  const linhas = $derived(Math.ceil((vazios + total) / cal.semana.length));
  const porDia = $derived.by(() => {
    const r: Evento[][] = Array.from({ length: total }, () => []);
    for (const e of eventos) {
      if (!temDia(e.quando)) continue;
      const [a, b] = intervaloDoQuando(cal, e.quando);
      for (let d = Math.max(a, inicio); d < Math.min(b, inicio + total); d++) r[d - inicio].push(e);
    }
    return r;
  });
  const marcos = $derived.by(() => {
    const id = cal.meses[mes].id;
    const r: string[][] = Array.from({ length: total }, () => []);
    for (const e of cal.estacoes) if (e.mes === id) r[Math.min(e.dia, total) - 1].push(`Começa: ${e.nome}`);
    for (const f of cal.feriados) if (f.mes === id) r[Math.min(f.dia, total) - 1].push(f.nome);
    return r;
  });
  const NOMES = { cheia: 'cheia', nova: 'nova', minguante: 'quarto minguante', crescente: 'quarto crescente' } as const;
</script>

<div class="grade" style:--colunas={cal.semana.length} style:--linhas={linhas}>
  {#each cal.semana as s, i (i)}<div class="semana" title={s}>{s}</div>{/each}
  {#each Array(vazios) as _, i (i)}<div></div>{/each}
  {#each Array(total) as _, i (i)}
    {@const abs = inicio + i}
    {@const evs = porDia[i]}
    <div class="dia" class:sel={dia === abs} data-dia={abs}>
      <button type="button" class="escolher" aria-label={escreverData(cal, { ano, mes: cal.meses[mes].id, dia: i + 1 })} aria-pressed={dia === abs} onclick={() => ondia(abs)}></button>
      <span class="numero">{i + 1}</span>
      <span class="luas">
        {#each cal.luas as l (l.id)}
          {@const f = marcaDaLua(l, abs)}
          {#if f}
            <svg viewBox="0 0 12 12" width="11" height="11" role="img" aria-label={`${l.nome}: ${NOMES[f]}`} data-fase={f}>
              <title>{l.nome}: {NOMES[f]}</title>
              <circle cx="6" cy="6" r="5" fill={f === 'cheia' ? 'currentColor' : 'none'} stroke="currentColor" />
              {#if f === 'crescente'}<path d="M6 1a5 5 0 0 1 0 10z" fill="currentColor" />{:else if f === 'minguante'}<path d="M6 1a5 5 0 0 0 0 10z" fill="currentColor" />{/if}
            </svg>
          {/if}
        {/each}
      </span>
      {#each marcos[i] as m (m)}<span class="marco" title={m}>{m}</span>{/each}
      {#each evs.slice(0, 2) as e (e.id)}
        <button type="button" class="ev" class:secreto={e.secreto} title={e.nome} onclick={() => { ondia(abs); onevento(e.id); }}>{#if e.secreto}<Lock size={9} aria-label="(só do mestre)" /> {/if}{e.nome}</button>
      {/each}
      {#if evs.length > 2}<span class="mais">+{evs.length - 2}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .grade { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: repeat(var(--colunas), minmax(54px, 1fr)); grid-template-rows: auto repeat(var(--linhas), minmax(56px, 1fr)); gap: 3px; padding: 8px 10px; }
  .semana { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; font-weight: 600; color: var(--muted); text-align: center; }
  .dia { position: relative; display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 3px 5px; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .dia.sel { border-color: var(--sage); background: var(--sel); }
  .escolher { position: absolute; inset: 0; border: 0; border-radius: inherit; background: none; cursor: pointer; }
  .escolher:hover { background: var(--hover); }
  .numero { font-size: 12px; font-weight: 600; pointer-events: none; }
  .luas { position: absolute; top: 4px; right: 5px; display: flex; gap: 2px; color: var(--muted); }
  .marco { position: relative; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; color: var(--muted); pointer-events: none; }
  .ev { position: relative; display: block; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 4px; border: 0; border-radius: var(--raio-xs); background: color-mix(in srgb, var(--sage) 20%, transparent); color: var(--texto); font: inherit; font-size: 11px; text-align: left; cursor: pointer; }
  .ev.secreto { background: color-mix(in srgb, var(--aviso) 18%, transparent); outline: 1px dashed var(--aviso); }
  .mais { font-size: 10.5px; color: var(--muted); pointer-events: none; }
</style>
