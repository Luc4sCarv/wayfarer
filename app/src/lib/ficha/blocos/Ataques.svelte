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
  import { ligarPagando } from '../../regras/emUso';
  import { avisoDoBotao, gastarNaRolagem, marcarNaFicha } from '../../regras/usosAtaque';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtaqueCalculado, type AtaqueOpcoes, type AtributoId } from '../../regras/tipos';
  import { rotuloTipoDano } from '../../rolagens';
  import { dadosExtra, textoExtra } from '../../dados';
  import { rolarAtaqueFicha, rolarSoAtaque, rolarSoDano } from '../../rolagensFicha';
  import { usarFicha } from '../contexto';
  import Sigla from '../../ui/Sigla.svelte';
  import { casa, sa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  const emitir = c.emitir;
  /** ataque e dano (ou só o dano): o que vale para um ataque desliga. O teste sozinho não gasta. */
  function rolarGastando(a: AtaqueCalculado, rolar: typeof rolarAtaqueFicha | typeof rolarSoDano) {
    const r = rolar(a);
    gastarNaRolagem(ficha, d, a);
    if (r) emitir(r);
  }
  const podeRolarDano = (dano: string) => /\d*d\d+/i.test(dano);
  let buscaAtaque = $state('');
  let abertos = $state<string[]>([]);
  /** "PM insuficiente", de um botão de poder que custa PM */
  let recusa = $state('');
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
  const opc = (a: AtaqueCalculado, parcial: Partial<Record<keyof AtaqueOpcoes, string | undefined>>) => definirOpcaoAtaque(ficha, a.chave, parcial, { tipoDano: a.padrao.tipoDano, alcance: a.padrao.alcance, critico: a.padrao.critico, pericia: a.periciaPadrao, nome: a.padrao.nome, dano: a.padrao.dano, ...padraoExtra(a) });
  /** o que a arma (homebrew) já traz de extra: apagar o campo volta a isto; 0 digitado fica 0 (tira o da arma) */
  const armaDe = (a: AtaqueCalculado) => c.ficha.homebrew?.find((x) => x.id === a.armaId)?.dados as { dano_extra?: number; dados_extra?: string } | undefined;
  // só o que a arma traz é "padrão": sem extra na arma, o 0 digitado é guardado e continua à vista
  const padraoExtra = (a: AtaqueCalculado) => {
    const x = armaDe(a);
    return { ...(x?.dano_extra ? { danoExtra: String(x.dano_extra) } : {}), ...(x?.dados_extra ? { dadosExtra: x.dados_extra } : {}) };
  };
  const fixoNoCampo = (a: AtaqueCalculado) => {
    const t = opcoes(a).danoExtra;
    return t === undefined ? (armaDe(a)?.dano_extra ?? '') : Number(t);
  };
  const dadosNoCampo = (a: AtaqueCalculado) => opcoes(a).dadosExtra ?? armaDe(a)?.dados_extra ?? '';
  function mudarFixo(a: AtaqueCalculado, campo: HTMLInputElement) {
    const t = campo.value.trim();
    opc(a, { danoExtra: t });
    // apagado: o campo mostra de novo o que a arma traz (se nada mudou na ficha, a tela não redesenharia)
    if (!t) campo.value = String(armaDe(a)?.dano_extra ?? '');
  }
  let dadosRuins = $state<string | null>(null);
  function mudarDados(a: AtaqueCalculado, campo: HTMLInputElement) {
    const t = campo.value.trim();
    const d = dadosExtra(t);
    if (t && t !== '0' && !d) {
      dadosRuins = a.chave;
      campo.value = dadosNoCampo(a);
      return;
    }
    dadosRuins = null;
    opc(a, { dadosExtra: t === '0' ? '0' : d });
    if (!t) campo.value = armaDe(a)?.dados_extra ?? '';
  }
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
    {#if recusa}<p class="aviso" role="alert">{recusa}</p>{/if}
    <div class="tab-rol"><table class="atq">
      <thead><tr><th>Ataque</th><th>Teste</th><th>Dano</th><th>Crítico</th><th></th></tr></thead>
      <tbody>
        {#each ataquesVis as a (a.chave)}
          {@const aberto = abertos.includes(a.chave)}
          <tr class="atq-l" class:aberto class:fora={!!a.indisponivel}>
            <td class="an">
              <button type="button" class="exp" aria-expanded={aberto} aria-controls="opc-{a.chave}" aria-label="Opções de {a.nome}" title="Opções do ataque" onclick={() => alternar(a.chave)}><ChevronRight size={14} /></button>
              <span class="an-t">{a.nome} <Sigla de={catalogo.armas[a.armaId]} />{#if a.indisponivel}<em class="aviso" title={a.indisponivel}>{a.indisponivel.startsWith('Falta') ? 'sem o livro' : 'recolhida na forma'}</em>{/if}{#if !a.proficiente}<em class="aviso">sem proficiência</em>{/if}{#if mudou(a)}<em class="aviso alt">editado</em>{/if}
                <small class="mut tp">{rotuloTipoDano(a.tipoDano)} · {a.alcance && a.alcance !== '—' ? a.alcance : '—'}{#if a.pericia !== a.periciaPadrao || !['luta', 'pontaria'].includes(a.pericia)} · {d.pericias.find((p) => p.id === a.pericia)?.nome}{/if}</small>
                {#if a.interruptores?.length}
                  <span class="ligas">
                    {#each a.interruptores as b (b.chave)}
                      <button type="button" class="liga" class:on={b.ligado} aria-pressed={b.ligado} title="{b.fonte}: {b.resumo}{b.bloqueio ? ` (${b.bloqueio})` : ''}" disabled={!!b.bloqueio && !b.ligado} onclick={() => (recusa = ligarPagando(ficha, b, !b.ligado, d.pmMax.total))}>{b.condicao}{b.pm ? ` (${b.porAtaque ? (b.pericias.length ? 'próximo teste, ' : 'próximo ataque, ') : ''}${b.pm} PM)` : ''}{b.ligado ? ' (ligado)' : ''}</button>
                    {/each}
                  </span>
                  {#each a.interruptores as b (b.chave)}
                    {@const uso = b.porAtaque ? avisoDoBotao(ficha, b.chave) : null}
                    {#if uso && uso.texto.includes(a.nome)}
                      <small class="mut peq atq-uso" role="status">{b.condicao}: {uso.texto}{#if uso.devolver}{@const dv = uso.devolver} <button type="button" class="mini" onclick={() => marcarNaFicha(ficha, dv.id, dv.acertou, d.pmMax.total)}>{dv.rotulo}</button>{/if}</small>
                    {/if}
                  {/each}
                {/if}
                {#if a.ligados?.length}<small class="mut peq atq-ligados">{a.ligados.join('; ')}</small>{/if}
                {#if contas}<small class="conta">{a.teste.texto}; {a.danoCalculo.texto}</small>{/if}
              </span>
            </td>
            <td><button type="button" class="num" data-conta={a.teste.texto} aria-label="Rolar ataque de {a.nome}" disabled={!!a.indisponivel} onclick={() => emitir(rolarSoAtaque(a))}>{sa(a.teste.total)}</button></td>
            <td><button type="button" class="num dano" data-conta={a.danoCalculo.texto} aria-label="Rolar dano de {a.nome}" aria-disabled={!podeRolarDano(a.dano)} disabled={!!a.indisponivel} onclick={() => podeRolarDano(a.dano) && rolarGastando(a, rolarSoDano)}>{a.dano}</button>{#if a.extra}<small class="mut peq atq-extra" title="Dano extra: não multiplica no crítico">extra {textoExtra(a.extra)}</small>{/if}</td>
            <td class="mut">{a.critico}</td>
            <td><button type="button" class="icone" aria-label="Rolar ataque e dano de {a.nome}" title="Rolar ataque e dano" disabled={!!a.indisponivel} onclick={() => rolarGastando(a, rolarAtaqueFicha)}><Swords size={14} /></button></td>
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
                  <label class="campo"><span class="rot">Bônus no teste</span><input type="number" step="1" value={opcoes(a).bonusTeste ?? ''} onchange={(e) => opc(a, { bonusTeste: e.currentTarget.value })} /></label>
                  <label class="campo"><span class="rot">Bônus no dano</span><input type="number" step="1" value={opcoes(a).bonusDano ?? ''} onchange={(e) => opc(a, { bonusDano: e.currentTarget.value })} /></label>
                  <label class="campo" title="Soma ao dano e não multiplica no crítico"><span class="rot">Dano extra</span><input type="number" step="1" placeholder="0" value={fixoNoCampo(a)} onchange={(e) => mudarFixo(a, e.currentTarget)} /></label>
                  <label class="campo" title="Soma ao dano e não multiplica no crítico"><span class="rot">Dados extra</span><input type="text" placeholder="2d6" value={dadosNoCampo(a)} onchange={(e) => mudarDados(a, e.currentTarget)} />{#if dadosRuins === a.chave}<small class="aviso" role="alert">Só dados somados: 2d6 ou 1d6+1d4.</small>{/if}</label>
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
