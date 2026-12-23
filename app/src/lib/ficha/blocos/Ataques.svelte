<script lang="ts">
  // Ataques: cada linha expande e mostra as opções do ataque (perícia, atributo no dano, tipo de dano, alcance, crítico, descrição).
  import ChevronRight from 'lucide-svelte/icons/chevron-right';
  import Swords from 'lucide-svelte/icons/swords';
  import Cartao from '../Cartao.svelte';
  import BotaoHomebrew from '../../ui/BotaoHomebrew.svelte';
  import EditorLinhaHb from './EditorLinhaHb.svelte';
  import { ehIdHomebrew } from '../../homebrew/modelo';
  import { catalogo } from '../../conteudo';
  import { definirOpcaoAtaque } from '../../regras/ficha';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtaqueCalculado, type AtaqueOpcoes, type AtributoId } from '../../regras/tipos';
  import { rotuloTipoDano } from '../../rolagens';
  import { rolarAtaqueFicha, rolarSoAtaque, rolarSoDano } from '../../rolagensFicha';
  import { usarFicha } from '../contexto';
  import { casa, sa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  const emitir = c.emitir;
  const podeRolarDano = (dano: string) => /\d*d\d+/i.test(dano);
  let buscaAtaque = $state('');
  let abertos = $state<string[]>([]);
  const ataquesVis = $derived(d.ataques.filter((a) => casa(a.nome, buscaAtaque)));
  const poderesCombate = $derived(d.habilidades.filter((h) => catalogo.poderes[h.id]?.categoria === 'combate'));
  const COMUNS = ['luta', 'pontaria', 'atuacao'];
  const periciasComuns = $derived(d.pericias.filter((p) => COMUNS.includes(p.id)));
  const periciasOutras = $derived(d.pericias.filter((p) => !COMUNS.includes(p.id)));
  // linha criada pelo "+": abre expandida e limpa a busca
  $effect(() => {
    const n = c.novoHb;
    if (n && n.tipo === 'arma') {
      buscaAtaque = '';
      if (!abertos.includes(n.chaveAtaque)) abertos = [...abertos, n.chaveAtaque];
    }
  });
  const alternar = (chave: string) => (abertos = abertos.includes(chave) ? abertos.filter((k) => k !== chave) : [...abertos, chave]);
  const opcoes = (a: AtaqueCalculado): AtaqueOpcoes => ficha.ataqueOpcoes?.[a.chave] ?? {};
  const mudou = (a: AtaqueCalculado) => !!ficha.ataqueOpcoes?.[a.chave];
  const opc = (a: AtaqueCalculado, parcial: Partial<Record<keyof AtaqueOpcoes, string | undefined>>) => definirOpcaoAtaque(ficha, a.chave, parcial, { tipoDano: a.padrao.tipoDano, alcance: a.padrao.alcance, critico: a.padrao.critico, pericia: a.periciaPadrao, nome: a.padrao.nome, dano: a.padrao.dano });
  const restaurar = (a: AtaqueCalculado) => {
    if (!ficha.ataqueOpcoes) return;
    delete ficha.ataqueOpcoes[a.chave];
    if (!Object.keys(ficha.ataqueOpcoes).length) delete ficha.ataqueOpcoes;
  };
</script>

<section class="bloco ataques-w" aria-label="Ataques">
  <h2>Ataques</h2>
  <div class="filtros"><input type="search" placeholder="Buscar ataque" aria-label="Buscar ataque" bind:value={buscaAtaque} /><BotaoHomebrew tipo="arma" rotulo="Adicionar ataque novo" aoCriar={c.criarHomebrew} aoUsar={c.adicionarHomebrew} /></div>
  {#if d.ataques.length === 0}
    <p class="vazio">Nenhuma arma. Adicione em Editar › Equipamento.</p>
  {:else}
    <div class="tab-rol"><table class="atq">
      <thead><tr><th>Ataque</th><th>Teste</th><th>Dano</th><th>Crítico</th><th></th></tr></thead>
      <tbody>
        {#each ataquesVis as a (a.chave)}
          {@const aberto = abertos.includes(a.chave)}
          <tr class="atq-l" class:aberto>
            <td class="an">
              <button type="button" class="exp" aria-expanded={aberto} aria-controls="opc-{a.chave}" aria-label="Opções de {a.nome}" title="Opções do ataque" onclick={() => alternar(a.chave)}><ChevronRight size={14} /></button>
              <span class="an-t">{a.nome}{#if !a.proficiente}<em class="aviso">sem proficiência</em>{/if}{#if mudou(a)}<em class="aviso alt">editado</em>{/if}
                <small class="mut tp">{rotuloTipoDano(a.tipoDano)} · {a.alcance && a.alcance !== '—' ? a.alcance : '—'}{#if a.pericia !== a.periciaPadrao} · {d.pericias.find((p) => p.id === a.pericia)?.nome}{/if}</small>
                {#if contas}<small class="conta">{a.teste.texto}; {a.danoCalculo.texto}</small>{/if}
              </span>
            </td>
            <td><button type="button" class="num" data-conta={a.teste.texto} aria-label="Rolar ataque de {a.nome}" onclick={() => emitir(rolarSoAtaque(a))}>{sa(a.teste.total)}</button></td>
            <td><button type="button" class="num dano" data-conta={a.danoCalculo.texto} aria-label="Rolar dano de {a.nome}" aria-disabled={!podeRolarDano(a.dano)} onclick={() => podeRolarDano(a.dano) && emitir(rolarSoDano(a))}>{a.dano}</button></td>
            <td class="mut">{a.critico}</td>
            <td><button type="button" class="icone" aria-label="Rolar ataque e dano de {a.nome}" title="Rolar ataque e dano" onclick={() => emitir(rolarAtaqueFicha(a))}><Swords size={14} /></button></td>
          </tr>
          {#if aberto}
            {@const hb = ehIdHomebrew(a.armaId)}
            <tr class="atq-opc-l">
              <td colspan="5">
                {#if hb}<div class="atq-hb" style="margin-bottom:6px"><EditorLinhaHb id={a.armaId} /></div>{/if}
                <div class="atq-opc" id="opc-{a.chave}" role="group" aria-label="Opções de {a.nome}">
                  {#if !hb}
                    <label class="campo"><span class="rot">Nome</span><input type="text" value={a.nome} onchange={(e) => opc(a, { nome: e.currentTarget.value })} /></label>
                    <label class="campo"><span class="rot">Dano (dado)</span><input type="text" placeholder="1d8" value={opcoes(a).dano ?? a.padrao.dano ?? ''} onchange={(e) => opc(a, { dano: e.currentTarget.value })} /></label>
                  {/if}
                  <label class="campo"><span class="rot">Perícia utilizada</span>
                    <select value={a.pericia} onchange={(e) => opc(a, { pericia: e.currentTarget.value })}>
                      <optgroup label="Mais usadas">{#each periciasComuns as p}<option value={p.id}>{p.nome}</option>{/each}</optgroup>
                      <optgroup label="Outras">{#each periciasOutras as p}<option value={p.id}>{p.nome}</option>{/each}</optgroup>
                    </select>
                  </label>
                  <label class="campo"><span class="rot">Atributo no dano</span>
                    <select value={opcoes(a).atributoDano ?? ''} onchange={(e) => opc(a, { atributoDano: e.currentTarget.value || undefined })}>
                      <option value="">Padrão do livro</option>
                      <option value="nenhum">Nenhum</option>
                      {#each ATRIBUTOS as x}<option value={x}>{x.toUpperCase()} ({NOME_ATRIBUTO[x as AtributoId]})</option>{/each}
                    </select>
                  </label>
                  <label class="campo"><span class="rot">Bônus no teste</span><input type="number" step="1" value={opcoes(a).bonusTeste ?? ''} onchange={(e) => opc(a, { bonusTeste: e.currentTarget.value === '0' ? '' : e.currentTarget.value })} /></label>
                  <label class="campo"><span class="rot">Bônus no dano</span><input type="number" step="1" value={opcoes(a).bonusDano ?? ''} onchange={(e) => opc(a, { bonusDano: e.currentTarget.value === '0' ? '' : e.currentTarget.value })} /></label>
                  {#if !hb}
                    <label class="campo"><span class="rot">Tipo de dano</span><input type="text" value={a.tipoDano} onchange={(e) => opc(a, { tipoDano: e.currentTarget.value })} /></label>
                    <label class="campo"><span class="rot">Alcance</span><input type="text" value={a.alcance} onchange={(e) => opc(a, { alcance: e.currentTarget.value })} /></label>
                    <label class="campo"><span class="rot">Crítico</span><input type="text" value={a.critico} onchange={(e) => opc(a, { critico: e.currentTarget.value })} /></label>
                    <label class="campo larga"><span class="rot">Descrição / observações</span><textarea rows="2" value={opcoes(a).descricao ?? ''} onchange={(e) => opc(a, { descricao: e.currentTarget.value })}></textarea></label>
                    <div class="atq-opc-bt"><button type="button" class="mini" disabled={!mudou(a)} onclick={() => restaurar(a)}>Restaurar padrão do livro</button></div>
                  {/if}
                </div>
              </td>
            </tr>
          {:else if a.descricao}
            <tr class="atq-desc-l"><td colspan="5" class="mut peq">{a.descricao}</td></tr>
          {/if}
        {:else}
          <tr><td colspan="5" class="vazio">Nenhum ataque encontrado.</td></tr>
        {/each}
      </tbody>
    </table></div>
  {/if}
  <div class="cartoes sep">
    <Cartao titulo="Poderes de combate" resumo={String(poderesCombate.length)}>
      {#each poderesCombate as h}
        <details class="mini-det"><summary>{h.nome} <span class="mut">· {h.origem}</span></summary><p>{h.descricao}</p></details>
      {:else}
        <p class="vazio">Nenhum poder de combate.</p>
      {/each}
    </Cartao>
  </div>
</section>
