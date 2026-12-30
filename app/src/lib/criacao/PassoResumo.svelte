<script lang="ts">
  import { nomeTamanho } from '../fichaUi';
  import { textoExtra } from '../dados';
  import { historicoDoRascunho, rotuloPasso } from '../regras/criacao';
  import { ATRIBUTOS, NOME_ATRIBUTO } from '../regras/tipos';
  import { sa } from '../ficha/util';
  import { dinheiro } from './formato';
  import { usarAssist } from './contexto';

  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const d = $derived(c.an.d);
  const f = $derived(c.an.ficha);
  const hist = $derived(historicoDoRascunho(r, cat, f));
  const treinadas = $derived(d.pericias.filter((p) => p.treinada));
  const todosAvisos = $derived(Object.entries(c.total.porPasso).flatMap(([passo, v]) => (v?.avisos ?? []).map((t) => ({ passo: passo as keyof typeof c.total.porPasso, t }))));
</script>

<section class="passo">
  <h2>Resumo</h2>
  <p class="mut">Revise tudo. Para mudar algo, clique no passo na barra (ou em "ir") e volte aqui.</p>

  {#if c.total.motivos.length}
    <div class="banner" role="alert">
      <div>
        <b>Falta resolver antes de criar a ficha:</b>
        <ul>
          {#each c.total.motivos as m, i (i)}
            <li>{rotuloPasso(m.passo)}: {m.texto} <button type="button" class="mini" onclick={() => c.ir(m.passo)}>ir</button></li>
          {/each}
        </ul>
      </div>
    </div>
  {:else}
    <p><b>Tudo certo.</b> Use "Criar ficha" para salvar e abrir a ficha no modo Jogar.</p>
  {/if}
  {#if todosAvisos.length}
    <div class="falta-pontos" role="status">
      <b>Atenção (não impede de criar a ficha):</b>
      <ul>{#each todosAvisos as a, i (i)}<li>{a.t} <button type="button" class="mini" onclick={() => c.ir(a.passo)}>ir</button></li>{/each}</ul>
    </div>
  {/if}

  <div class="grade-resumo">
    <div class="resumo-bloco">
      <h3>{f.nome || 'Sem nome'}</h3>
      <p>{cat.racas[r.racaId]?.nome ?? '—'} · {cat.classes[r.classeId]?.nome ?? '—'} · nível 1<br />Origem: {cat.origens[r.origemId]?.nome ?? '—'} · Divindade: {cat.deuses[r.divindadeId]?.nome ?? 'nenhuma'}</p>
      <p>
        <b>PV</b> {d.pvMax.total} · <b>PM</b> {d.pmMax.total} · <b>Defesa</b> {d.defesa.total} · <b>Desl.</b> {d.deslocamento.total} m · {nomeTamanho(d.tamanho)}
        {#if d.cdMagia}· <b>CD</b> {d.cdMagia.total}{/if}
      </p>
      <p class="mut peq">{d.pvMax.texto}<br />{d.pmMax.texto}<br />{d.defesa.texto}</p>
    </div>
    <div class="resumo-bloco">
      <h3>Atributos</h3>
      <p>{#each ATRIBUTOS as a, i (a)}{i ? ' · ' : ''}{NOME_ATRIBUTO[a].slice(0, 3)} <b>{sa(d.atributos[a].total)}</b>{/each}</p>
      <h3>Perícias treinadas ({treinadas.length})</h3>
      <p>{#each treinadas as p, i (p.id)}{i ? ', ' : ''}{p.nome} <b>{sa(p.calculo.total)}</b>{:else}nenhuma{/each}</p>
    </div>
    <div class="resumo-bloco">
      <h3>Habilidades e poderes ({d.habilidades.length})</h3>
      <ul>{#each d.habilidades as h, i (i)}<li>{h.nome} <small class="mut">({h.origem})</small></li>{/each}</ul>
    </div>
    <div class="resumo-bloco">
      <h3>Equipamento</h3>
      <ul>{#each d.inventario as i, k (k)}<li>{i.qtd > 1 ? `${i.qtd}× ` : ''}{i.nome}</li>{/each}</ul>
      <p>Dinheiro: <b>{dinheiro(f.dinheiro)}</b> · carga {d.carga.usados} / {d.carga.limite}</p>
      <p class="mut peq">Ataques: {d.ataques.filter((a) => a.armaId !== 'desarmado').map((a) => `${a.nome} ${sa(a.teste.total)} (${a.dano}${a.extra ? `, extra ${textoExtra(a.extra)}` : ''})`).join('; ') || '—'}</p>
    </div>
    {#if d.magias.length}
      <div class="resumo-bloco">
        <h3>Magias ({d.magias.length})</h3>
        <ul>{#each d.magias as m, i (i)}<li>{m.nome} <small class="mut">({m.circulo}º, {m.pm} PM)</small></li>{/each}</ul>
      </div>
    {/if}
    <div class="resumo-bloco">
      <h3>Histórico de origem (gravado na ficha)</h3>
      <ul class="hist">{#each hist as h, i (i)}<li><b>{h.fonte}</b> → {h.escolha}</li>{/each}</ul>
    </div>
  </div>
</section>
