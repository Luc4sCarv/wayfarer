<script lang="ts">
  import { classeBaseId } from '../regras/classes';
  import { sufixoLivro } from '../livros/mostrar';
  import type { Catalogo, Derivados, EscolhaComplicacao } from '../regras/tipos';

  let { cat, escolha, classe, d, livro, mudar }: {
    cat: Catalogo;
    escolha?: EscolhaComplicacao;
    classe: string;
    d: Derivados;
    livro: boolean;
    mudar: (valor: EscolhaComplicacao) => void;
  } = $props();
  const lista = $derived(Object.values(cat.complicacoes ?? {}).filter((c) => !c.faltando || c.id === escolha?.id));
  const atual = $derived(lista.find((c) => c.id === escolha?.id));
  const poderes = $derived(Object.values(cat.poderes).filter((p) => p.categoria !== 'concedido' && (!p.faltando || p.id === escolha?.poder)));
  const atualizar = (parcial: Partial<EscolhaComplicacao>) => mudar({ ativa: true, ...escolha, ...parcial });
</script>

{#if lista.length || escolha}
  <label><input type="checkbox" checked={!!escolha?.ativa} onchange={(e) => atualizar({ ativa: e.currentTarget.checked })} /> Complicações</label>
  {#if escolha?.ativa}
    <p>Escolha uma complicação para ganhar um poder geral extra.</p>
    <label>Complicação
      <select aria-label="Complicação" value={escolha.id ?? ''} onchange={(e) => atualizar({ id: e.currentTarget.value })}>
        <option value="">(escolher)</option>
        {#if escolha.id && !atual}<option value={escolha.id}>{escolha.id} (faltando)</option>{/if}
        {#each lista as c (c.id)}
          <option value={c.id} disabled={livro && c.id !== escolha.id && !!c.classe && classeBaseId(c.classe, cat) !== classeBaseId(classe, cat)}>{c.nome}{sufixoLivro(c)}</option>
        {/each}
      </select>
    </label>
    {#if atual}
      <p>{atual.descricao}</p>
      {#if atual.comportamental}<p>Se violar esta complicação, perde todos os PM até o próximo dia.</p>{/if}
      {#if atual.classe}<p>O poder só vale enquanto pelo menos metade dos níveis for da classe da complicação.</p>{/if}
    {/if}
    {#if escolha.id}
      <label>Poder geral da complicação
        <select aria-label="Poder geral da complicação" value={escolha.poder ?? ''} onchange={(e) => atualizar({ poder: e.currentTarget.value })}>
          <option value="">(escolher)</option>
          {#if escolha.poder && !poderes.some((p) => p.id === escolha?.poder)}<option value={escolha.poder}>{escolha.poder} (faltando)</option>{/if}
          {#each poderes as p (p.id)}
            {@const falta = d.faltaPrereq(p.id)}
            {@const repetido = p.id !== escolha.poder && d.habilidades.some((h) => h.id === p.id)}
            <option value={p.id} disabled={livro && p.id !== escolha.poder && (!!falta.length || repetido)}>{p.nome}{sufixoLivro(p)}{falta.length ? ' (' + falta.join('; ') + ')' : repetido ? ' (já possui)' : ''}</option>
          {/each}
        </select>
      </label>
    {/if}
  {/if}
{/if}
