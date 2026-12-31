<script lang="ts">
  // "Anotações e história": o resumo (os outros jogadores leem na mesa), a história completa (dono e mestre) e as anotações.
  import { inicialDe } from '../../fichaUi';
  import { MAX_HISTORIA_RESUMO } from '../../regras/molduras';
  import type { Ficha } from '../../regras/tipos';

  let { ficha, retrato, onmudar, semQuem = false }: {
    ficha: Ficha;
    retrato: string;
    /** sem isto, o texto é escrito direto na ficha (a ficha aberta para editar) */
    onmudar?: (p: Partial<Pick<Ficha, 'historia' | 'historiaResumo' | 'anotacoes'>>) => void;
    /** sem a foto e o nome (já estão na tela) */
    semQuem?: boolean;
  } = $props();
  const gravar = (p: Partial<Pick<Ficha, 'historia' | 'historiaResumo' | 'anotacoes'>>) => (onmudar ? onmudar(p) : void Object.assign(ficha, p));
  type Aba = 'resumo' | 'completa' | 'anotacoes';
  const ABAS: { id: Aba; rotulo: string }[] = [
    { id: 'resumo', rotulo: 'Resumo público' },
    { id: 'completa', rotulo: 'História completa' },
    { id: 'anotacoes', rotulo: 'Anotações' },
  ];
  let aba = $state<Aba>('resumo');
  const texto = (e: Event) => (e.currentTarget as HTMLTextAreaElement).value;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="hist" onkeydown={(e) => e.key !== 'Escape' && e.stopPropagation()}>
  {#if !semQuem}<div class="quem">
    <div class="foto">{#if retrato}<img src={retrato} alt="" />{:else}{inicialDe(ficha.nome.trim() || 'Sem nome')}{/if}</div>
    <strong>{ficha.nome.trim() || 'Sem nome'}</strong>
  </div>{/if}
  <div class="abas" role="tablist" aria-label="História e anotações">
    {#each ABAS as a (a.id)}
      <button type="button" role="tab" aria-selected={aba === a.id} class:ativa={aba === a.id} onclick={() => (aba = a.id)}>{a.rotulo}</button>
    {/each}
  </div>
  {#if aba === 'resumo'}
    <p class="quem-le">Os outros jogadores da mesa leem este texto.</p>
    <textarea rows="10" maxlength={MAX_HISTORIA_RESUMO} aria-label="Resumo público da história" placeholder="O que o grupo sabe sobre o seu personagem" value={ficha.historiaResumo ?? ''} oninput={(e) => gravar({ historiaResumo: texto(e) })}></textarea>
    <small>{(ficha.historiaResumo ?? '').length} / {MAX_HISTORIA_RESUMO}</small>
  {:else if aba === 'completa'}
    <p class="quem-le">Só você e o mestre leem.</p>
    <textarea rows="14" aria-label="História completa" placeholder="A história inteira do personagem" value={ficha.historia ?? ''} oninput={(e) => gravar({ historia: texto(e) })}></textarea>
  {:else}
    <p class="quem-le">Só você lê: não vão pela rede, nem para o mestre. São as mesmas do quadro "Anotações" da ficha.</p>
    <textarea rows="14" aria-label="Suas anotações" placeholder="Pistas, nomes, dívidas..." value={ficha.anotacoes} oninput={(e) => gravar({ anotacoes: texto(e) })}></textarea>
  {/if}
</div>

<style>
  .hist { display: flex; flex-direction: column; gap: 8px; padding: 12px; }
  .quem { display: flex; align-items: center; gap: 12px; }
  .quem strong { min-width: 0; overflow-wrap: anywhere; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  .foto { flex: none; width: 72px; height: 72px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); display: grid; place-items: center; font-family: var(--serif); font-size: 30px; overflow: hidden; }
  .foto img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .abas { display: flex; border-bottom: 1px solid var(--borda); }
  .abas button { flex: 1; padding: 8px 4px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 13.5px; cursor: pointer; }
  .abas button.ativa { color: var(--texto); border-bottom-color: var(--sage); font-weight: 600; }
  .quem-le { margin: 0; color: var(--muted); font-size: 12.5px; }
  textarea { width: 100%; box-sizing: border-box; resize: vertical; min-height: 120px; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 14px; line-height: 1.5; }
  textarea:focus { outline: 1px solid var(--sage); }
  small { color: var(--muted); font-size: 11.5px; text-align: right; }
</style>
