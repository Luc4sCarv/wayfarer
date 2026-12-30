<script lang="ts">
  import { condicaoDoAtaque } from './emChamas';
  // Faixa do combate no alto do painel lateral (nunca cobre o mapa): a confirmação do mestre, o dano que o jogador
  // revisa e a escolha do ataque depois do duplo clique num alvo. Um item por vez; o resto fica na fila.
  import { Check, X, Crosshair, Wand2, EyeOff } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { NOME_RESISTENCIA } from '../regras/magias/lancamento';
  import { danoNoAlvo } from '../regras/magias/resolver';
  import { NOME_TIPO_DANO } from '../regras/defesas';
  import type { ContaDano } from '../regras/combate';
  import type { ControleCombate } from './combateControle.svelte';
  import type { AtaqueDeclarado } from './combateAtaque';

  let { ctrl, ehMestre, ficha, nomeAlvo, onabrirficha }: {
    ctrl: ControleCombate;
    ehMestre: boolean;
    /** jogador: a ficha vinculada (a conta é refeita quando ela muda) */
    ficha: unknown;
    /** nome do token alvo do duplo clique, como esta tela o mostra */
    nomeAlvo: string;
    onabrirficha?: () => void;
  } = $props();

  const acao = $derived(ehMestre ? (ctrl.fila[0] ?? null) : null);
  // magia: uma por vez, depois dos ataques
  const fila = $derived(ehMestre ? ctrl.filaMagia : []);
  const magia = $derived(!acao ? (fila[0] ?? null) : null);
  const nomeCondicao = (id: string) => catalogo.condicoes[id]?.nome ?? id;
  let automaticoMagia = $state(false);
  /** o alvo com a conta aberta */
  let aberto = $state<string | null>(null);
  /** o que está sendo digitado no ajuste (o campo vazio volta ao automático só ao sair) */
  let rascunho = $state<{ chave: string; texto: string } | null>(null);
  function ajustarTeste(id: string, i: number, chave: string, campo: HTMLInputElement) {
    // "-" sozinho ainda não é número: não mexer no campo
    if (campo.validity.badInput) return;
    rascunho = { chave, texto: campo.value };
    ctrl.ajustarMagia(id, i, { ajuste: campo.value.trim() === '' ? null : Number(campo.value) });
  }
  type AlvoDaPrevia = ControleCombate['filaMagia'][number]['alvos'][number];
  const marcas = (x: AlvoDaPrevia) => [x.diagonal ? 'na diagonal' : x.papel === 'secundario' ? 'em volta' : '', x.setas > 1 ? `×${x.setas}` : ''].filter(Boolean).join(' · ');
  function efeitoDe(p: AlvoDaPrevia['previa']): string {
    const l: string[] = [];
    if (p.golpes.length) l.push(`Dano: ${p.dano}${p.imune ? ' (imune)' : ''}`);
    if (p.cura) l.push(`Cura: ${p.cura}`);
    if (p.pvTemp) l.push(`PV temporários: ${p.pvTemp}`);
    if (p.condicoes.length) l.push(p.condicoes.map(nomeCondicao).join(', '));
    if (p.remove.length) l.push(`Remove: ${p.remove.map(nomeCondicao).join(', ')}`);
    return l.join(' · ');
  }
  /** magia que o mestre resolve à mão: nada é atingido sozinho, mas ele precisa saber em quem ela pega */
  function alvosDaManual(a: ControleCombate['filaMagia'][number]['acao']): string {
    const nomes = ctrl.alvosDoResolver(a).filter((x) => x.sugerido).map((x) => `${x.nome}${x.oculto ? ' (oculto)' : ''}`);
    if (!nomes.length) return 'Você escolhe em quem aplicar depois de confirmar.';
    return `${a.efeito.area ? 'Na área' : 'Na mira'} (${nomes.length}): ${nomes.join(', ')}. Você aplica o efeito depois de confirmar.`;
  }
  function confirmarMagia() {
    if (!magia) return;
    ctrl.confirmar(magia.acao.id, automaticoMagia);
    automaticoMagia = false;
  }
  const proposta = $derived(ehMestre ? null : (ctrl.pendentes[0] ?? null));
  const dano = $derived.by(() => {
    void ficha;
    return proposta ? ctrl.conta(proposta.id) : null;
  });
  const atacantes = $derived(ctrl.alvoEscolhido ? ctrl.atacantes(ctrl.alvoEscolhido) : []);

  let automatico = $state(false);
  let corrigido = $state<{ id: string; valor: string } | null>(null);
  const valor = $derived(corrigido && corrigido.id === proposta?.id ? corrigido.valor : String(dano?.conta.final ?? 0));

  const sinal = (n: number) => (n < 0 ? `- ${-n}` : `+ ${n}`);
  /** " de Corte" ou, com dados extras de outro tipo, ": 12 de Corte + 7 de Fogo" */
  function doTipo(rolado: number, a: AtaqueDeclarado): string {
    const nome = a.tipos.map((t) => NOME_TIPO_DANO[t]).join(' ou ');
    const parte = a.rolagem.parte;
    if (!parte) return nome ? ` de ${nome}` : '';
    const dela = Math.min(rolado, parte.valor);
    return `: ${rolado - dela}${nome ? ` de ${nome}` : ''} + ${dela} ${parte.tipo ? `de ${NOME_TIPO_DANO[parte.tipo]}` : 'sem tipo'}`;
  }
  function reducoes(c: ContaDano): string[] {
    const l: string[] = [];
    if (c.critico) l.push('acerto crítico (dados multiplicados)');
    if (c.imuneCritico) l.push('imune a acerto crítico: dano normal');
    if (c.imune) l.push(`imune a ${c.tipo ? NOME_TIPO_DANO[c.tipo] : 'este dano'}: nada passa`);
    if (c.imuneA) l.push(`imune a ${c.imuneA.tipos.map((t) => NOME_TIPO_DANO[t]).join(' e ')}: - ${c.imuneA.valor}`);
    if (c.vulnerabilidade) l.push(`vulnerabilidade: + ${c.vulnerabilidade}`);
    if (c.rd) l.push(`redução de dano: - ${c.rd}`);
    return l;
  }

  function confirmar() {
    if (!acao) return;
    ctrl.confirmar(acao.id, automatico);
    automatico = false;
  }
  function aceitar() {
    if (!proposta) return;
    const n = valor.trim() === '' ? undefined : Number(valor);
    ctrl.aceitar(proposta.id, n !== undefined && Number.isFinite(n) ? n : undefined);
    corrigido = null;
  }
</script>

{#if acao}
  {@const r = acao.ataque.rolagem}
  {@const c = acao.conta}
  <section class="combate confirmar" aria-label="Confirmar ataque">
    <header><strong>{acao.acerto ? 'Confirmar ataque' : 'Errou'}</strong>{#if ctrl.fila.length > 1}<span class="n">1 de {ctrl.fila.length}</span>{/if}</header>
    <div>{acao.nome} ataca <strong>{acao.alvoNome}</strong> com {acao.ataque.arma}</div>
    <div class="conta">
      <div>Ataque <strong>{r.total}</strong> (d20 {r.d20} {sinal(r.bonus)}) × Defesa <strong>{acao.defesa}</strong>: <strong class:sim={acao.acerto} class:nao={!acao.acerto}>{acao.acerto ? (c?.critico ? 'acerto crítico' : 'acerta') : 'erra'}</strong></div>
      {#if acao.ataque.nota}<div class="red">no ataque: {acao.ataque.nota}</div>{/if}
      {#if acao.notaDefesa}<div class="red">na Defesa: {acao.notaDefesa}</div>{/if}
      {#if c}
        <div>Dano {c.rolado}{doTipo(c.rolado, acao.ataque)}{r.detalhe && (c.critico || !r.ameaca) ? ` ${r.detalhe}` : ''}</div>
        {#each reducoes(c) as l (l)}<div class="red">{l}</div>{/each}
        <div>Dano final: <strong>{c.final}</strong>{acao.acerto ? '' : ' (não entra: errou)'}</div>
      {/if}
    </div>
    <label class="auto"><input type="checkbox" bind:checked={automatico} /> Automático para este ataque</label>
    {#if !acao.acerto}<p class="errou">Nada a aplicar: o ataque não alcançou a Defesa.</p>{/if}
    <div class="botoes">
      <button type="button" class="pri" onclick={confirmar}><Check size={13} /> {acao.acerto ? 'Confirmar' : 'Ok'}</button>
      <button type="button" class="sec" onclick={() => ctrl.recusar(acao.id)}><X size={13} /> Recusar</button>
    </div>
  </section>
{/if}

{#if magia}
  {@const a = magia.acao}
  <section class="combate confirmar magia" aria-label="Confirmar magia">
    <header><strong><Wand2 size={13} /> Confirmar magia</strong>{#if fila.length > 1}<span class="n">1 de {fila.length}</span>{/if}</header>
    <div>{a.pedido.nome} lança <strong>{a.magiaNome}</strong> ({a.pm} PM){a.efeito.resistencia ? ` — ${NOME_RESISTENCIA[a.efeito.resistencia.pericia]} CD ${a.cd}` : ''}</div>
    <!-- uma linha por alvo; o nome abre a conta inteira -->
    <ul class="alvos-magia">
      {#each magia.alvos as x, i (i)}
        {@const k = `${a.id}:${i}`}
        <li class:fora={!x.incluido}>
          <div class="linha">
            <input type="checkbox" checked={x.incluido} aria-label={`Atingir ${x.nome}`} onchange={(e) => ctrl.ajustarMagia(a.id, i, { incluido: e.currentTarget.checked })} />
            <button type="button" class="quem-alvo" aria-expanded={aberto === k} title={`${x.nome}${x.oculto ? ' (oculto dos jogadores)' : ''}: ver a conta`} onclick={() => (aberto = aberto === k ? null : k)}>
              <strong>{x.nome}</strong>
              {#if x.oculto}<span class="olho" role="img" aria-label="oculto"><EyeOff size={11} /></span>{/if}
              {#if marcas(x)}<span class="marcas">{marcas(x)}</span>{/if}
            </button>
            {#if x.incluido}
              {#each x.previa.testes as teste, n (n)}
                <button type="button" class="virar" class:sim={teste.passou} class:nao={!teste.passou} title="Clique para virar o resultado" onclick={() => ctrl.ajustarMagia(a.id, i, { virar: n })}>{teste.total} {teste.passou ? 'passou' : 'falhou'}</button>
              {/each}
              {#if efeitoDe(x.previa)}<span class="efeito-linha" title={efeitoDe(x.previa)}>{efeitoDe(x.previa)}</span>{/if}
              {#if x.previa.testes.length}
                <label class="ajuste-campo" title="Ajuste somado ao teste deste alvo">Ajuste
                  <input type="number" class="ajuste" min="-50" max="50" aria-label={`Ajuste de resistência de ${x.nome}`}
                    value={rascunho?.chave === k ? rascunho.texto : String(x.ajuste ?? x.auto.valor)}
                    oninput={(e) => ajustarTeste(a.id, i, k, e.currentTarget)} onblur={() => (rascunho = null)} />
                </label>
              {/if}
            {/if}
          </div>
          {#if x.incluido}
            {#if x.auto.motivos.length && x.ajuste === undefined}<div class="efeito">ajuste: {x.auto.motivos.join(', ')}</div>{/if}
            {#each x.auto.lembretes as l (l)}<div class="lembrete">Ajuste? {l}</div>{/each}
            {#if x.info && !x.info.temFicha && x.previa.testes.length}<div class="lembrete">Sem ficha: teste com bônus 0.</div>{/if}
            {#if a.efeito.alternativa}
              <label class="auto"><input type="checkbox" checked={x.alternativa} onchange={(e) => ctrl.ajustarMagia(a.id, i, { alternativa: e.currentTarget.checked })} /> Aplicar: {a.efeito.alternativa.rotulo}</label>
            {/if}
            {#if aberto === k}
              <div class="conta detalhe">
                {#each x.previa.testes as teste, n (n)}
                  <div>{a.efeito.resistencia ? NOME_RESISTENCIA[a.efeito.resistencia.pericia] : 'Teste'} {teste.total} = d20 {teste.d20} {sinal(teste.bonus)}{teste.ajuste ? ` ${sinal(teste.ajuste)} (ajuste)` : ''} contra CD {a.cd}{teste.falhaAutomatica ? ' (falha automática)' : ''}</div>
                {/each}
                {#if efeitoDe(x.previa)}<div>{efeitoDe(x.previa)}</div>{/if}
                {#if x.previa.golpes.length && x.previa.rolado}<div>Dano rolado {x.previa.rolado}, final {x.previa.dano}{x.previa.imune ? ' (imune)' : ''}{x.previa.rd ? ` (RD -${x.previa.rd})` : ''}{x.previa.vulnerabilidade ? ` (vulnerável +${x.previa.vulnerabilidade})` : ''}</div>{/if}
                {#if x.info?.pv !== null && x.info?.pv !== undefined}<div>PV agora: {x.info.pv} de {x.info.pvMax}</div>{/if}
              </div>
            {/if}
          {/if}
        </li>
      {:else}
        <li class="vazio">{a.automacao === 'manual' ? alvosDaManual(a) : 'Ninguém é atingido.'}</li>
      {/each}
    </ul>
    {#each a.manuais as m, k (k)}<div class="aviso">Resolva à mão: {m.vezes > 1 ? `${m.vezes}× ` : ''}{m.texto}</div>{/each}
    {#each a.notas as n, k (k)}<div class="red">{n}</div>{/each}
    {#each magia.bloqueios as b, k (k)}<div class="aviso">{b}</div>{/each}
    <div class="rodape">
      <label class="auto"><input type="checkbox" bind:checked={automaticoMagia} /> Automático para esta magia</label>
      <div class="botoes">
        <button type="button" class="pri" onclick={confirmarMagia} disabled={!!magia.bloqueios.length}><Check size={13} /> Confirmar</button>
        <button type="button" class="sec" onclick={() => ctrl.recusar(a.id)}><X size={13} /> Recusar</button>
      </div>
    </div>
  </section>
{/if}


{#if proposta?.magia}
  <section class="combate dano magia" aria-label="Revisar dano">
    <header><strong>Uma magia atingiu você</strong>{#if ctrl.pendentes.length > 1}<span class="n">1 de {ctrl.pendentes.length}</span>{/if}</header>
    <div>{proposta.atacante} — {proposta.magia.nome}</div>
    {#if dano}
      <div class="conta">
        {#each proposta.magia.golpes as g, k (k)}
          <div>Dano {g.partes.map((p) => `${p.valor} de ${NOME_TIPO_DANO[p.tipo].toLowerCase()}`).join(' + ')}</div>
          {#if g.teste}<div class="red">{NOME_RESISTENCIA[g.teste.pericia]} {g.teste.total} contra CD {g.teste.cd}: {g.teste.passou ? 'passou' : 'falhou'}{g.dano === 'metade' ? ' (metade)' : g.dano === 'anula' ? ' (anula o dano)' : ''}</div>{/if}
        {/each}
        {#each reducoes(dano.conta) as l (l)}<div class="red">{l}</div>{/each}
        {#if dano.condicoes?.length}<div>Condições: {dano.condicoes.map(nomeCondicao).join(', ')}</div>{/if}
        <div>Pela sua ficha: <strong>{dano.conta.final}</strong></div>
        {#if dano.naoInterpretado.length}<div class="aviso">Não entrou na conta (confira): {dano.naoInterpretado.join('; ')}</div>{/if}
      </div>
      <label class="valor">Dano que entra <input type="number" min="0" aria-label="Dano que entra" value={valor} oninput={(e) => (corrigido = { id: proposta.id, valor: e.currentTarget.value })} /></label>
      <div class="botoes">
        <button type="button" class="pri" onclick={aceitar}><Check size={13} /> Aceitar</button>
        {#if onabrirficha}<button type="button" class="sec" onclick={onabrirficha}>Abrir ficha</button>{/if}
      </div>
    {:else}
      <div class="aviso">Vincule uma ficha ao seu personagem para receber o dano.</div>
    {/if}
  </section>
{:else if proposta?.ataque}
  <section class="combate dano" aria-label="Revisar dano">
    <header><strong>{condicaoDoAtaque(proposta.ataque.chave) ? 'Você está em chamas' : 'Você sofreu um ataque'}</strong>{#if ctrl.pendentes.length > 1}<span class="n">1 de {ctrl.pendentes.length}</span>{/if}</header>
    <div>{condicaoDoAtaque(proposta.ataque.chave) ? `${proposta.ataque.arma}: ${proposta.ataque.dano} de fogo no início do turno` : `${proposta.atacante} — ${proposta.ataque.arma}`}</div>
    {#if dano}
      <div class="conta">
        <div>Dano {dano.conta.rolado}{doTipo(dano.conta.rolado, proposta.ataque)}</div>
        {#if proposta.ataque.rolagem.extra}
          {@const x = proposta.ataque.rolagem.extra}
          <div class="red parte-extra">{dano.conta.rolado - x >= 0 ? `${dano.conta.rolado - x} ${x < 0 ? '−' : '+'} ${Math.abs(x)}` : x} de extra (não multiplica no crítico)</div>
        {/if}
        {#each reducoes(dano.conta) as l (l)}<div class="red">{l}</div>{/each}
        <div>Pela sua ficha: <strong>{dano.conta.final}</strong></div>
        {#if dano.naoInterpretado.length}<div class="aviso">Não entrou na conta (confira): {dano.naoInterpretado.join('; ')}</div>{/if}
      </div>
      <label class="valor">Dano que entra <input type="number" min="0" aria-label="Dano que entra" value={valor} oninput={(e) => (corrigido = { id: proposta.id, valor: e.currentTarget.value })} /></label>
      <div class="botoes">
        <button type="button" class="pri" onclick={aceitar}><Check size={13} /> Aceitar</button>
        {#if onabrirficha}<button type="button" class="sec" onclick={onabrirficha}>Abrir ficha</button>{/if}
      </div>
    {:else}
      <div class="aviso">Vincule uma ficha ao seu personagem para receber o dano.</div>
    {/if}
  </section>
{/if}

{#if ctrl.alvoEscolhido}
  <section class="combate escolha" aria-label="Escolher ataque">
    <header><strong>Atacar {nomeAlvo}</strong><button type="button" class="fechar" aria-label="Fechar a escolha de ataque" onclick={() => (ctrl.alvoEscolhido = null)}><X size={13} /></button></header>
    {#each atacantes as a (a.token)}
      {#if atacantes.length > 1}<div class="quem">{a.nome}</div>{/if}
      {#each a.opcoes as o (o.id)}
        <button type="button" class="ataque" onclick={() => ctrl.alvoEscolhido && ctrl.atacar(ctrl.alvoEscolhido, a.token, o.id)}><Crosshair size={12} /> {o.rotulo}</button>
      {/each}
    {:else}
      <div class="aviso">Nenhum ataque disponível contra este alvo.</div>
    {/each}
  </section>
{/if}

<style>
  .combate { flex: none; max-height: 46vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 9px 12px; border-bottom: 1px solid var(--borda-forte); background: var(--superf); color: var(--texto); font-size: 12.5px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
  .n { color: var(--muted); font-size: 11.5px; }
  .conta { display: flex; flex-direction: column; gap: 2px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  .sim { color: var(--sage); }
  .nao, .aviso { color: var(--aviso); }
  .red { padding-left: 8px; }
  .errou { margin: 0; font-size: 12px; color: var(--muted); }
  .auto, .valor { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .valor input { width: 76px; padding: 5px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; }
  .botoes { display: flex; gap: 8px; }
  button { cursor: pointer; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .sec { background: none; border: 1px solid var(--borda-forte); color: var(--texto); }
  .sec:hover { background: var(--hover); }
  .fechar { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); }
  .fechar:hover { background: var(--hover); }
  .alvos-magia { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
  .alvos-magia li { padding: 2px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .alvos-magia li.fora { opacity: 0.55; }
  /* com muitos alvos a lista rola: Confirmar e Recusar ficam sempre à vista */
  .rodape { position: sticky; bottom: -9px; margin-bottom: -9px; padding: 6px 0 9px; display: flex; flex-direction: column; gap: 6px; background: var(--superf); }
  .linha { display: flex; align-items: center; gap: 5px; }
  .linha > input[type='checkbox'] { flex: none; margin: 0; }
  .quem-alvo { flex: 1 1 auto; min-width: 0; display: flex; align-items: baseline; gap: 5px; overflow: hidden; white-space: nowrap; padding: 0; border: 0; background: none; color: var(--texto); font: inherit; text-align: left; }
  .quem-alvo strong { min-width: 3ch; overflow: hidden; text-overflow: ellipsis; }
  .marcas { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--muted); font-size: 11px; }
  .virar { flex: none; padding: 1px 6px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; font-size: 11.5px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .virar:hover { background: var(--hover); }
  .olho { flex: none; display: inline-flex; align-self: center; color: var(--muted); }
  /* o rótulo vai em cima: ao lado, o nome do alvo seria cortado em telas estreitas */
  .ajuste-campo { flex: none; display: inline-flex; flex-direction: column; align-items: center; color: var(--muted); font-size: 9px; line-height: 1; }
  .ajuste { flex: none; width: 44px; height: 17px; box-sizing: border-box; padding: 0 3px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 11.5px; }
  .efeito-linha { flex: 0 4 auto; min-width: 0; max-width: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  .efeito, .lembrete { padding-left: 19px; font-size: 11.5px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  .lembrete { color: var(--aviso); }
  .detalhe { padding: 2px 0 0 19px; font-size: 11.5px; }
  .magia header strong { display: inline-flex; align-items: center; gap: 6px; }
  .pri:disabled { opacity: 0.45; cursor: default; }
  .quem { color: var(--muted); font-size: 11.5px; font-weight: 600; }
  .ataque { display: flex; align-items: center; gap: 7px; padding: 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); text-align: left; font-size: 12.5px; }
  .ataque:hover { border-color: var(--sage); background: var(--sel); }
</style>
