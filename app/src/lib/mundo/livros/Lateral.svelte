<script lang="ts">
  // Ao lado do capítulo: quem da Biblioteca aparece nele, e os nomes que ainda não são de ninguém.
  import { Plus } from 'lucide-svelte';
  import IconeTipo from '../IconeTipo.svelte';
  import { PASTAS_PRONTAS, coisasDe } from '../coisas';
  import { nomesSoltos, quemAparece } from '../livro';
  import { novaEntrada } from '../modelo';
  import { dobrar } from '../nomes';
  import type { Oficina } from '../oficina.svelte';

  let { oficina, linhas, onabrirentrada, onaviso }: {
    oficina: Oficina;
    /** as linhas do capítulo, atualizadas nas pausas da digitação */
    linhas: string[];
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  let tipo = $state('personagem');
  const aparecem = $derived(
    [...quemAparece(linhas, oficina.reconhecedor)]
      .flatMap(([id, vezes]) => {
        const e = oficina.entradas.get(id);
        return e && !e.apagadaEm ? [{ e, vezes }] : [];
      })
      .sort((a, b) => b.vezes - a.vezes || a.e.nome.localeCompare(b.e.nome, 'pt')),
  );
  // um mapa, um mural ou um livro com esse nome já existe: não é gente que falta criar
  const deCoisas = $derived(new Set(PASTAS_PRONTAS.flatMap((p) => (p.tipo === 'visao' ? [] : coisasDe(oficina, p.tipo))).map((c) => dobrar(c.nome))));
  const soltos = $derived(nomesSoltos(linhas, oficina.reconhecedor).filter((s) => !deCoisas.has(dobrar(s.nome))));
  function criar(nome: string) {
    oficina.fazer({ entradas: [novaEntrada(nome, tipo)] });
    onaviso(`“${nome}” entrou na Biblioteca.`);
  }
</script>

<aside class="lateral" aria-label="Sobre o capítulo">
  <section aria-label="Quem aparece neste capítulo">
    <h3>Quem aparece neste capítulo</h3>
    <ul>
      {#each aparecem as a (a.e.id)}
        <li><button type="button" class="quem" title="Abrir na Biblioteca" onclick={() => onabrirentrada(a.e.id)}><IconeTipo tipo={a.e.tipo} tamanho={13} /><span>{a.e.nome}</span><small>{a.vezes}×</small></button></li>
      {:else}
        <li class="mu-vazio">Os nomes da Biblioteca aparecem aqui sozinhos.</li>
      {/each}
    </ul>
  </section>
  <section aria-label="Nomes ainda sem entrada">
    <h3>Nomes ainda sem entrada</h3>
    {#if soltos.length}
      <label class="como">Criar como
        <select aria-label="Criar como" bind:value={tipo}>
          <option value="personagem">Personagem</option>
          <option value="lugar">Lugar</option>
          <option value="organizacao">Organização</option>
          <option value="item">Item</option>
          <option value="outro">Outro</option>
        </select>
      </label>
    {/if}
    <ul>
      {#each soltos as s (s.nome)}
        <li class="solto"><span>{s.nome}</span><small>{s.vezes}×</small><button type="button" class="mu-b mini" aria-label={`Criar entrada ${s.nome}`} onclick={() => criar(s.nome)}><Plus size={12} /> Criar</button></li>
      {:else}
        <li class="mu-vazio">Nomes com maiúscula que você ainda não criou aparecem aqui.</li>
      {/each}
    </ul>
  </section>
</aside>

<style>
  .lateral { display: flex; flex-direction: column; gap: 16px; min-height: 0; overflow-y: auto; padding: 10px 12px; border-left: 1px solid var(--borda); background: var(--painel); font-size: 13px; }
  h3 { margin: 0 0 6px; font-family: var(--serif); font-weight: 500; font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .quem { display: flex; align-items: center; gap: 7px; width: 100%; padding: 4px 6px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .quem:hover { background: var(--hover); }
  li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { color: var(--muted); }
  .solto { display: flex; align-items: center; gap: 6px; padding-left: 6px; }
  .como { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; color: var(--muted); font-size: 12px; }
  .mu-vazio { font-size: 12px; }
</style>
