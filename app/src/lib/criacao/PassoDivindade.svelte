<script lang="ts">
  import { devotoObrigatorio, motivoDeusProibido, qtdConcedidos } from '../regras/criacao';
  import { alternar, usarAssist } from './contexto';
  import EscolhasDoPasso from './EscolhasDoPasso.svelte';

  import { passaNoFiltro } from '../livros/mostrar';
  import Sigla from '../ui/Sigla.svelte';
  import FiltroLivro from '../ui/FiltroLivro.svelte';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const deuses = $derived(Object.values(cat.deuses).filter((d) => !d.faltando && passaNoFiltro(d, filtroLivro)));
  const deus = $derived(cat.deuses[r.divindadeId]);
  const obrigatorio = $derived(devotoObrigatorio(r.classeId, cat));
  // Panteão e paladino do bem não dão poder concedido
  const n = $derived(qtdConcedidos(r.classeId, deus, cat));
  let foco = $state('');
  let filtroLivro = $state('');
  const curto = (t: string | undefined, n = 170) => (t ? (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t) : '');
  const resumoDeus = (d: (typeof deuses)[number]) => `${d.nome}: ${curto(d.crencas_objetivos) || curto(d.descricao)}`;
  const livro = $derived(r.livroARisca !== false);
  const proibido = (id: string) => cat.deuses[id] ? motivoDeusProibido(cat.deuses[id], r, cat) : null;
  /** só com o livro à risca o deus fica travado; sem ele, a restrição aparece como aviso */
  const motivo = (id: string) => (livro ? proibido(id) : null);
  const aviso = (id: string) => (livro ? null : proibido(id));
  const concedidos = $derived(deus ? deus.poderes_concedidos.map((id) => cat.poderes[id]).filter((p) => !!p) : []);
</script>

<section class="passo">
  <h2>Divindade <small class="mut">{obrigatorio ? '(obrigatória para esta classe)' : '(opcional)'}</small></h2>
  <p class="mut">
    Ser devoto é uma escolha: dá poderes em troca de obrigações e restrições. Só uma devoção, e ela não muda depois. Raça ou classe devem constar em "Devotos" do deus (humanos e clérigos podem qualquer um). Clérigos, druidas e paladinos são sempre devotos e recebem 2 poderes concedidos.
  </p>
  <FiltroLivro bind:valor={filtroLivro} rotulo="Filtrar divindades por livro" />
  <div class="chips" role="group" aria-label="Divindades">
    <button type="button" class="chip" class:on={!r.divindadeId} aria-pressed={!r.divindadeId} disabled={livro && obrigatorio} title={obrigatorio ? 'Esta classe é sempre devota' : undefined} onclick={() => c.alterar((q) => (q.divindadeId = ''))}>Sem divindade</button>
    {#each deuses.filter((d) => !d.status_divino) as d (d.id)}{@render botaoDeus(d)}{/each}
  </div>
  {#if deuses.some((d) => d.status_divino)}
    <h3>Deuses menores</h3>
    <div class="chips" role="group" aria-label="Deuses menores">
      {#each deuses.filter((d) => d.status_divino) as d (d.id)}{@render botaoDeus(d)}{/each}
    </div>
  {/if}
  {#if r.divindadeId && !deus}<p role="status">{r.divindadeId} (faltando)</p>{/if}
  <p class="dica-chip mut" aria-live="polite">{foco || (deus ? resumoDeus(deus) : '') || 'Clique numa opção (ou passe o mouse) para ver uma descrição curta.'}</p>
  {#if deuses.some((d) => motivo(d.id))}<p class="mut peq">Deuses riscados não aceitam esta combinação de raça e classe (passe o mouse para ver o motivo).</p>{/if}

  {#if deus && aviso(deus.id)}<p class="alerta" role="status">Fora do livro (liberado): {aviso(deus.id)}</p>{/if}

  {#if deus}
    <div class="detalhe">
      <p><b>{deus.nome}</b> · arma preferida: {cat.armas[deus.arma_preferida ?? '']?.nome ?? deus.arma_preferida ?? '—'} · energia: {deus.canalizar_energia ?? '—'}</p>
      {#if deus.status_divino}<p>Status divino {deus.status_divino}. Devotos de classes divinas recebem PM adicionais no lugar do segundo poder.</p>{/if}
      {#if deus.crencas_objetivos}<p><span class="mut">Crenças e objetivos:</span> {deus.crencas_objetivos}</p>{/if}
      <p><span class="mut">Devotos:</span> {deus.devotos?.texto}</p>
      <p><span class="mut">Obrigações e restrições:</span> {deus.obrigacoes_restricoes ?? '—'}</p>
    </div>
    {#if n}<h3>Poder concedido: escolha {n} ({r.poderesConcedidos.length}/{n})</h3>{:else}<p class="mut">{deus.nome} não dá poderes concedidos.</p>{/if}
    <ul class="sem-marcador">
      {#each concedidos as p (p.id)}
        {@const marcado = r.poderesConcedidos.includes(p.id)}
        <li>
          <label><input type="checkbox" checked={marcado} disabled={livro && !marcado && r.poderesConcedidos.length >= n} onchange={() => c.alterar((q) => alternar(q.poderesConcedidos, p.id))} /> <b>{p.nome}</b><Sigla de={p} /></label>
          <span class="mut"> — {p.descricao}</span>
        </li>
      {/each}
    </ul>
    <EscolhasDoPasso passo="divindade" titulo="Escolhas do poder concedido" />
  {/if}
</section>

{#snippet botaoDeus(d: (typeof deuses)[number])}
      {@const m = motivo(d.id)}
      <button type="button" class="chip" class:on={r.divindadeId === d.id} aria-pressed={r.divindadeId === d.id} disabled={!!m} title={m ?? aviso(d.id) ?? resumoDeus(d)} onmouseenter={() => (foco = m ? `${d.nome}: ${m}` : resumoDeus(d))} onfocus={() => (foco = m ? `${d.nome}: ${m}` : resumoDeus(d))} onmouseleave={() => (foco = '')} onblur={() => (foco = '')} onclick={() => c.alterar((q) => (q.divindadeId = d.id))}>{d.nome}<Sigla de={d} /></button>
{/snippet}
