<script lang="ts">
  // Os livros instalados e quais valem (Configurações, campanha e mesa). O Livro Básico vale sempre.
  import { conflitosDosLivros, livrosProntos } from '../conteudo';
  import { LIVROS } from '../livros/instalados';
  import { ID_BASICO } from '../livros/juntar';

  let { escolhidos, onmudar }: { escolhidos: readonly string[]; onmudar: (ids: string[]) => void } = $props();
  const outros = LIVROS.filter((l) => l.id !== ID_BASICO);
  // o que se chocou só se sabe com os livros carregados
  const conflitos = $derived(livrosProntos(escolhidos) ? conflitosDosLivros() : []);
  const marcar = (id: string, on: boolean) => onmudar(LIVROS.filter((l) => l.id !== ID_BASICO && (l.id === id ? on : escolhidos.includes(l.id))).map((l) => l.id));
</script>

<ul class="livros" aria-label="Livros instalados">
  {#each LIVROS as l (l.id)}
    {@const fixo = l.id === ID_BASICO}
    <li>
      <label>
        <input type="checkbox" checked={fixo || escolhidos.includes(l.id)} disabled={fixo} onchange={(e) => marcar(l.id, e.currentTarget.checked)} />
        <span class="nome">{l.nome}</span>
        <span class="sigla">{l.sigla}</span>
        {#if fixo}<span class="nota">sempre ligado</span>{/if}
      </label>
    </li>
  {/each}
</ul>
{#if !outros.length}<p class="nota">Outros livros aparecem aqui quando forem instalados.</p>{/if}
{#if conflitos.length}
  <details class="conflitos">
    <summary>{conflitos.length} {conflitos.length === 1 ? 'conflito entre os livros ligados' : 'conflitos entre os livros ligados'}</summary>
    <ul>
      {#each conflitos as c, i (i)}<li>{c.texto}</li>{/each}
    </ul>
  </details>
{/if}

<style>
  .livros { list-style: none; margin: 0; padding: 0; }
  .livros li { border-bottom: 1px solid var(--borda); }
  .livros label { display: flex; flex-direction: row; align-items: center; gap: 10px; max-width: none; padding: 9px 0; font-size: 13.5px; color: var(--texto); cursor: pointer; }
  .livros input { flex: none; width: auto; margin: 0; padding: 0; accent-color: var(--sage); }
  .nome { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .sigla { flex: none; font-size: 11px; font-weight: 600; color: var(--muted); }
  .nota { margin: 0; font-size: 12px; color: var(--muted); }
  p.nota { padding-top: 8px; }
  .conflitos { margin-top: 10px; font-size: 12.5px; color: var(--aviso); }
  .conflitos ul { margin: 6px 0 0; padding-left: 18px; color: var(--texto-2); }
</style>
