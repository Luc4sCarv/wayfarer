<script lang="ts">
  // "Em uso": o que está nas mãos, a armadura, o escudo e os itens vestidos, separados da mochila. Um clique equipa ou
  // guarda; cada item mostra o que dá e se está valendo; o que não cabe diz por quê.
  // Vale na ficha (contexto) e, compacto, no painel da ficha dentro da mesa (`fonte`).
  import { tick } from 'svelte';
  import { catalogo } from '../../conteudo';
  import { descreverEfeitos } from '../../regras/antesDepois';
  import { equipar, guardar, pecasDaFicha, regrasDeVestir, resumoUso, usarConsumivel, type Modo, type Peca } from '../../regras/emUso';
  import { MELHORIAS_POR_ITEM } from '../../regras/limites';
  import { melhoriasDoItem, notaDaMelhoria } from '../../regras/melhorias';
  import type { Derivados, Ficha } from '../../regras/tipos';
  import { atributoDoManual, encantosParaItem, lerManual, magicosNaConta, recusaNoItem } from '../../regras/magicos';
  import { magiaDoCatalogo } from '../../regras/magias/lancamento';
  import { aplicarMagiaNaFicha } from '../../regras/magiaFicha';
  import { prepararUsoDeItem, usarNaFicha, usosDeItem, type LancamentoDeItem, type UsoDeItem } from '../../regras/usoItem';
  import { gastarNoTeste } from '../../regras/usosAtaque';
  import { desfazerUso, fotoDoUso, podeDesfazerUso, type FotoDoUso } from '../../regras/desfazerUso';
  import { usarFicha } from '../contexto';
  import LigarEfeitos from './LigarEfeitos.svelte';
  import Sigla from '../../ui/Sigla.svelte';

  interface Fonte {
    ficha: Ficha;
    d: Derivados;
    /** muda a ficha e grava */
    mudar: <T>(fn: (f: Ficha) => T) => T;
  }
  let { fonte, compacto = false, onusar, rolou }: {
    fonte?: Fonte;
    compacto?: boolean;
    /** na mesa: o item segue o caminho das magias (alvo, mestre, Desfazer) */
    onusar?: (item: string, magia: string) => void;
    /** na mesa sem conexão: o que rolou vai ao chat */
    rolou?: (titulo: string, texto: string) => void;
  } = $props();
  const c = usarFicha();
  const ficha = $derived(fonte?.ficha ?? c.ficha);
  const d = $derived(fonte?.d ?? c.d);
  const mudar = <T,>(fn: (f: Ficha) => T): T => (fonte ? fonte.mudar(fn) : fn(c.ficha));
  let raiz = $state<HTMLElement>();
  const livro = $derived(ficha.livroARisca !== false);
  const naConta = $derived(ficha.itensNaConta === true);
  const pecas = $derived(pecasDaFicha(ficha, catalogo));
  const uso = $derived(resumoUso(pecas));
  const vestir = $derived(regrasDeVestir(ficha, catalogo));
  // a armadura do golem é o chassi: não conta nos vestidos
  const vestidos = $derived(uso.vestidas.filter((p) => p.tipo !== 'armadura' || vestir.armaduraConta));
  const equipaveis = $derived(pecas.filter((p) => p.equipavel && p.quantidade > 0));
  // o que se bebe ou aplica (Bálsamo, Essência) fica na lista "Usar", com os dados rolados
  const consumiveis = $derived(pecas.filter((p) => p.tipo === 'item' && catalogo.itens[p.id].uso === 'consumivel' && p.quantidade > 0 && !catalogo.itens[p.id].efeitos?.some((e) => e.tipo === 'usar')));

  // ----- "Usar": poções, pergaminhos, magias de itens e alquímicos que curam -----
  const usos = $derived(usosDeItem(ficha, catalogo));
  const temMagicos = $derived(ficha.itens.some((x) => x?.magico) || [...ficha.armas, ficha.armadura, ficha.escudo].some((x) => x?.mods?.some((m) => catalogo.itensMagicos[m])));
  const manuais = $derived((ficha.itensNaConta === true && ficha.magicosNaConta !== false ? ficha.itens : []).flatMap((x, indice) =>
    x?.magico && x.quantidade > 0 && atributoDoManual(catalogo, x.id) ? [{ indice, id: x.id, quantidade: x.quantidade, nome: catalogo.itensMagicos[x.id].nome }] : []));
  const chaveUso = (u: UsoDeItem) => `${u.item}|${u.indice}|${u.magia}`;
  const nomeDaMagia = (u: UsoDeItem) => (u.tipo === 'alquimico' ? '' : magiaDoCatalogo(catalogo, u.magia)?.nome ?? '');
  // o nome da poção é o da magia: o rótulo diz que é a poção (óleo e granada já trazem no nome)
  const rotuloUso = (u: UsoDeItem) =>
    u.tipo === 'acessorio' ? `${u.nome}: ${nomeDaMagia(u)}` : u.tipo === 'pocao' && catalogo.itensMagicos[u.item]?.forma === 'pocao' ? `Poção: ${u.nome}` : u.nome;
  /** o que o uso faria agora: custo, bloqueio e se dá para escolher em quem cai a cura */
  const previas = $derived(new Map(usos.map((u): [string, LancamentoDeItem | null] => [chaveUso(u), prepararUsoDeItem(ficha, catalogo, u.item, u.magia, {}, 0, d)])));
  const escolheQuem = (l: LancamentoDeItem) => !!(l.preparo.efeito.cura || l.preparo.efeito.pv_temp) && l.preparo.efeito.alvos?.tipo !== 'voce';
  /** em quem cai, quando dá para escolher: sem marcar nada, em mim */
  let noOutro = $state<Record<string, boolean>>({});
  let resultado = $state<{ chave: string; linhas: string[] } | null>(null);
  /** a ficha na janela própria, com a mesa ouvindo: vai pelo mesmo caminho das magias */
  const vaiAMesa = $derived(!!onusar || (!fonte && !!c?.temChat));
  function usarItem(u: UsoDeItem) {
    const chave = chaveUso(u);
    if (vaiAMesa && previas.get(chave)) {
      if (onusar) return onusar(u.item, u.magia);
      return c.emitir({ titulo: rotuloUso(u), linhas: [], magia: u.magia, item: u.item });
    }
    const l = previas.get(chave);
    if (!l) return;
    if (l.bloqueios.length) return void (recusa = { chave, texto: l.bloqueios.join(' ') });
    recusa = null;
    const r = usarNaFicha(l, !noOutro[chave]);
    resultado = { chave, linhas: r.linhas };
    const efeito = r.efeito;
    const pv = d.pvMax.total;
    const pm = d.pmMax.total;
    const semCura = !!d.semCuraMagica;
    comDesfazer(rotuloUso(u), (f) => {
      // o Misticismo do pergaminho é um teste: gasta o que vale para um só, passando ou não
      if (l.teste) gastarNoTeste(f, d, 'misticismo', 'Misticismo');
      if (efeito) Object.assign(f, aplicarMagiaNaFicha(f, `uso-${Date.now().toString(36)}`, efeito, 0, false, pv, pm, catalogo, semCura).ficha);
    });
    rolou?.(rotuloUso(u), r.linhas.join(' '));
  }
  function ler(indice: number, id: string) {
    const nome = catalogo.itensMagicos[id].nome;
    const motivo = comDesfazer(nome, (f) => lerManual(f, catalogo, indice));
    recusa = motivo ? { chave: `manual|${indice}`, texto: motivo } : null;
    if (!motivo) resultado = { chave: 'manual', linhas: [`${nome} lido: bônus permanente de atributo.`] };
  }
  /** o último "Usar" ou "Ler" feito aqui, para desfazer */
  let ultimo = $state<{ nome: string; foto: FotoDoUso } | null>(null);
  const podeVoltar = $derived(!!ultimo && podeDesfazerUso(ficha, ultimo.foto));
  function comDesfazer<T>(nome: string, fazer: (f: Ficha) => T): T {
    const { r, foto } = mudar((f) => {
      const antes = JSON.parse(JSON.stringify(f)) as Ficha;
      const r = fazer(f);
      return { r, foto: fotoDoUso(antes, f) };
    });
    if (foto) ultimo = { nome, foto };
    return r;
  }
  function voltar() {
    const u = ultimo;
    if (!u) return;
    mudar((f) => desfazerUso(f, u.foto));
    ultimo = null;
    resultado = null;
    acabou = '';
  }
  let recusa = $state<{ chave: string; texto: string } | null>(null);

  const BOTAO: Record<Modo, string> = { mao: 'Empunhar', duas: 'Duas mãos', vestido: 'Vestir' };
  const COMO: Record<Modo, string> = { mao: 'na mão', duas: 'nas duas mãos', vestido: 'vestido' };

  // o botão clicado some ou muda: o foco do teclado fica na mesma linha, em vez de ir parar no topo da página
  async function focar(chave: string) {
    await tick();
    if (!raiz || (document.activeElement !== document.body && raiz.contains(document.activeElement))) return;
    const linha = raiz.querySelector<HTMLElement>(`li[data-peca="${CSS.escape(chave)}"] .botoes button:not(:disabled)`);
    (linha ?? raiz.querySelector<HTMLElement>('button:not(:disabled), input, summary'))?.focus();
  }
  function por(p: Peca, modo: Modo) {
    const motivo = mudar((f) => equipar(f, catalogo, p.chave, modo));
    recusa = motivo ? { chave: p.chave, texto: motivo } : null;
    void focar(p.chave);
  }
  function tirar(p: Peca) {
    mudar((f) => guardar(f, catalogo, p.chave));
    recusa = null;
    void focar(p.chave);
  }
  /** a última unidade usada: a linha some, então o foco precisa de outro lugar */
  let acabou = $state('');
  let avisoAcabou = $state<HTMLElement>();
  async function usar(p: Peca) {
    const posicao = consumiveis.findIndex((x) => x.chave === p.chave && x.indice === p.indice);
    const ultima = p.quantidade <= 1;
    acabou = ultima ? `Você usou a última unidade de ${p.nome}.` : '';
    comDesfazer(p.nome, (f) => usarConsumivel(f, catalogo, p.indice));
    if (!ultima) return void focar(p.chave);
    await tick();
    // o consumível seguinte (ou o anterior) recebe o foco; sem nenhum, o aviso de que acabou
    const botoes = raiz?.querySelectorAll<HTMLElement>('ul.consumiveis button:not(:disabled)');
    (botoes?.[Math.min(posicao, botoes.length - 1)] ?? avisoAcabou)?.focus();
  }
  /** a lança montada numa mão só: montado (36533-36535) */
  const botao = (p: Peca, m: Modo) => (p.id === 'lanca-montada' && m === 'mao' ? 'Uma mão (montado)' : BOTAO[m]);
  const estado = (p: Peca) => (p.id === 'lanca-montada' && comoEsta(p) === 'mao' ? 'na mão (montado)' : COMO[comoEsta(p)]);
  const comoEsta = (p: Peca): Modo => (p.tipo === 'armadura' ? 'vestido' : p.vestida ? 'vestido' : p.maos === 2 ? 'duas' : 'mao');

  const nomeMod = (m: string) => catalogo.melhorias[m]?.nome ?? catalogo.itensMagicos[m]?.nome ?? m;
  /** o que a peça dá, em palavras: o do item e o das melhorias */
  function oQueDa(p: Peca): string {
    const partes: string[] = [];
    if (p.tipo === 'armadura' || p.tipo === 'escudo') {
      const a = catalogo.armaduras[p.id];
      partes.push(`+${a.defesa} na Defesa${a.penalidade ? `, penalidade ${a.penalidade}` : ''}`);
      partes.push(descreverEfeitos(catalogo, a.efeitos));
    } else if (p.tipo === 'arma') {
      const a = catalogo.armas[p.id];
      partes.push(`dano ${a.dano}`, descreverEfeitos(catalogo, a.efeitos));
    } else if (p.tipo === 'magico') partes.push(descreverEfeitos(catalogo, catalogo.itensMagicos[p.id]?.efeitos) || (catalogo.itensMagicos[p.id]?.descricao ?? ''));
    else partes.push(descreverEfeitos(catalogo, catalogo.itens[p.id].efeitos));
    const r = melhoriasDoItem(catalogo, p.mods, alvoDe(p), livro);
    for (const m of p.mods) {
      const t = descreverEfeitos(catalogo, (catalogo.melhorias[m] ?? catalogo.itensMagicos[m])?.efeitos?.filter((e) => !Array.isArray(e.somente) || e.somente.some((x) => p.categorias.includes(String(x)))));
      if (livro && r.problemas[m]) partes.push(`${nomeMod(m)}: não conta (${r.problemas[m]})`);
      else if (r.substituidas[m]) partes.push(`${nomeMod(m)}: ${nomeMod(r.substituidas[m])} entra no lugar`);
      else partes.push(`${nomeMod(m)}${t ? `: ${t}` : ''}${r.problemas[m] ? ` (o livro: ${r.problemas[m]})` : ''}`);
    }
    return partes.filter(Boolean).join('; ') || 'nada que some na ficha';
  }

  const alvoDe = (p: Peca) => ({ categorias: p.categorias, itemId: p.id });
  // melhorias dos itens da mochila (as de arma, armadura e escudo ficam em Editar › Equipamento)
  /** a entrada do catálogo da peça (para a sigla do livro) */
  const doLivro = (p: Peca) => (p.tipo === 'arma' ? catalogo.armas : p.tipo === 'item' ? catalogo.itens : p.tipo === 'magico' ? catalogo.itensMagicos : catalogo.armaduras)[p.id];
  const melhoriasDe = (p: Peca) => Object.values(catalogo.melhorias).filter((m) => (m.efeitos?.length && m.aplica_a.some((x) => p.categorias.includes(x))) || p.mods.includes(m.id));
  function marcarMelhoria(p: Peca, id: string, marcar: boolean) {
    mudar((f) => {
      const linha = f.itens[p.indice];
      const mods = (linha.mods ?? []).filter((m) => m !== id);
      if (marcar) mods.push(id);
      if (mods.length) linha.mods = mods;
      else delete linha.mods;
    });
  }
  const PEDRAS = [['acido', 'esmeralda (ácido)'], ['eletricidade', 'topázio (eletricidade)'], ['fogo', 'rubi (fogo)'], ['frio', 'safira (frio)']];
  function harmonizar(p: Peca, magia: string) {
    mudar((f) => {
      if (magia) f.itens[p.indice].magia = magia;
      else delete f.itens[p.indice].magia;
    });
  }
  function escolher(p: Peca, pericia: string) {
    mudar((f) => {
      if (pericia) f.itens[p.indice].escolha = pericia;
      else delete f.itens[p.indice].escolha;
    });
  }
  // encantos e maldições dos itens da mochila (os de arma, armadura e escudo ficam em Editar › Equipamento)
  function magicosDe(p: Peca) {
    if (p.tipo !== 'item' || !magicosNaConta(ficha)) return [];
    const cabem = encantosParaItem(catalogo, catalogo.itens[p.id]).filter((i) => !i.faltando || p.mods.includes(i.id));
    const marcados = p.mods.map((m) => catalogo.itensMagicos[m]).filter((i) => i && !cabem.includes(i));
    return [...cabem, ...marcados];
  }
  const personalizavel = (p: Peca) => p.tipo === 'item' && ['vestuario', 'ferramenta', 'esoterico'].some((x) => p.categorias.includes(x));
  // ferramentas que contam só de estar na mochila (maleta, gazua...): sem botões, mas recebem melhorias
  const levados = $derived(pecas.filter((p) => !p.equipavel && p.quantidade > 0 && personalizavel(p)));
  const naLista = $derived([...equipaveis, ...levados]);
  const faltam = $derived(d.interruptores.filter((b) => b.peca.startsWith('falta:')));
  // no painel da mesa os botões dos poderes ficam na aba Habilidades, como na ficha
  const demais = $derived(d.interruptores.filter((b) => !b.peca.startsWith('falta:') && !(compacto && b.peca.startsWith('poder:'))));
</script>

<div class="em-uso" class:compacto data-testid="em-uso" bind:this={raiz}>
  {#if !compacto}<h3>Em uso</h3>{/if}
  {#if ficha.itensNaConta === false}
    <p class="fora">Os itens não estão somando nesta ficha. <button type="button" class="mini" onclick={() => mudar((f) => (f.itensNaConta = true))}>Somar os itens</button></p>
  {/if}
  {#if ficha.magicosNaConta === false && temMagicos}
    <p class="fora">Os itens mágicos não estão somando nesta ficha. <button type="button" class="mini" onclick={() => mudar((f) => (f.magicosNaConta = true))}>Somar os mágicos</button></p>
  {/if}
  <dl class="resumo-uso">
    <dt>Mãos</dt>
    <dd data-testid="maos">{uso.nasMaos.length ? uso.nasMaos.map((p) => `${p.nome}${p.maos === 2 ? ' (duas mãos)' : ''}`).join(' · ') : 'livres'}</dd>
    <dt>Armadura</dt>
    <dd>{pecas.find((p) => p.tipo === 'armadura' && p.emUso)?.nome ?? 'nenhuma'}</dd>
    <dt>Escudo</dt>
    <dd>{pecas.find((p) => p.tipo === 'escudo' && p.emUso)?.nome ?? 'nenhum'}</dd>
    <dt>Vestidos</dt>
    <dd data-testid="vestidos" class:alerta={livro && vestidos.length > vestir.limite}>{vestidos.length}{livro ? ` de ${vestir.limite}` : ''}{vestidos.length ? `: ${vestidos.map((p) => p.nome).join(', ')}` : ''}</dd>
  </dl>
  {#if naLista.length}
    <ul class="pecas">
      {#each naLista as p (p.chave + ':' + p.indice)}
        <li class:usando={p.equipavel && p.emUso} class:recolhida={p.recolhida} data-peca={p.chave}>
          <div class="linha">
            <span class="peca-nome">{p.nome} <Sigla de={doLivro(p)} /></span>
            {#if !p.equipavel}<span class="mut peq">na mochila</span>{:else if p.emUso}<span class="estado-uso" class:alerta={!p.vale}>{p.vale ? estado(p) : `não vale: ${p.motivo}`}</span>{/if}
            <span class="botoes">
              {#each p.modos.filter((m) => !p.emUso || m !== comoEsta(p)) as m}
                <button type="button" class="mini" aria-label="{botao(p, m)} {p.nome}" onclick={() => por(p, m)}>{botao(p, m)}</button>
              {/each}
              {#if p.equipavel && p.emUso}<button type="button" class="mini" aria-label="Guardar {p.nome}" onclick={() => tirar(p)}>Guardar</button>{/if}
            </span>
          </div>
          <p class="da">{oQueDa(p)}</p>
          {#if recusa?.chave === p.chave}<p class="recusa" role="alert">{recusa.texto}</p>{/if}
          {#if p.tipo === 'item' && catalogo.itens[p.id].escolha}
            <label class="escolha">Perícia do item
              <select value={ficha.itens[p.indice].escolha ?? ''} onchange={(e) => escolher(p, e.currentTarget.value)}>
                <option value="">(escolher)</option>
                {#each catalogo.itens[p.id].escolha!.pericia as id}<option value={id}>{catalogo.pericias.find((x) => x.id === id)?.nome ?? id}</option>{/each}
              </select>
            </label>
          {/if}
          {#if p.tipo === 'item' && p.id === 'cetro-elemental'}
            <label class="escolha">Pedra
              <select aria-label="Pedra do cetro" value={ficha.itens[p.indice].escolha ?? ''} onchange={(e) => escolher(p, e.currentTarget.value)}>
                <option value="">(escolher)</option>
                {#each PEDRAS as [tipo, pedra] (tipo)}<option value={tipo}>{pedra}</option>{/each}
              </select>
            </label>
          {/if}
          {#if p.tipo === 'item' && p.mods.includes('harmonizado-esoterico')}
            <label class="escolha">Magia harmonizada
              <select aria-label="Magia harmonizada" value={ficha.itens[p.indice].magia ?? ''} onchange={(e) => harmonizar(p, e.currentTarget.value)}>
                <option value="">(escolher)</option>
                {#each d.magias as m (m.id)}<option value={m.id}>{m.nome}</option>{/each}
              </select>
            </label>
          {/if}
          {#if personalizavel(p)}
            <details class="melh">
              <summary>Melhorias{p.mods.some((x) => !catalogo.itensMagicos[x]) ? ` (${p.mods.filter((x) => !catalogo.itensMagicos[x]).length})` : ''}</summary>
              <div class="checks">
                {#each melhoriasDe(p) as m (m.id)}
                  {@const n = notaDaMelhoria(catalogo, m.id, p.mods, alvoDe(p), livro)}
                  <label title={m.descricao}><input type="checkbox" checked={p.mods.includes(m.id)} disabled={livro && !p.mods.includes(m.id) && (n.trava || p.mods.filter((x) => !catalogo.itensMagicos[x]).length >= MELHORIAS_POR_ITEM)} onchange={(e) => marcarMelhoria(p, m.id, e.currentTarget.checked)} /> {m.nome}{#if n.nota}<small class="mut">&nbsp;({n.nota})</small>{/if}</label>
                {/each}
              </div>
            </details>
          {/if}
          {#if magicosDe(p).length}
            <details class="melh" data-testid="encantos-do-item">
              <summary>Encantos e maldições{p.mods.some((x) => catalogo.itensMagicos[x]) ? ` (${p.mods.filter((x) => catalogo.itensMagicos[x]).length})` : ''}</summary>
              <div class="checks">
                {#each magicosDe(p) as m (m.id)}
                  {@const motivo = !livro || p.mods.includes(m.id) ? '' : recusaNoItem(catalogo, catalogo.itens[p.id], p.mods, m.id)}
                  <label title={motivo || m.descricao}><input type="checkbox" checked={p.mods.includes(m.id)} disabled={!!motivo} onchange={(e) => marcarMelhoria(p, m.id, e.currentTarget.checked)} /> {m.nome}{m.categoria === 'maldicao' ? ' (maldição)' : ''}{#if motivo}<small class="mut">&nbsp;({motivo})</small>{/if}</label>
                {/each}
              </div>
            </details>
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="vazio">Nada para empunhar ou vestir.{compacto ? '' : ' Adicione itens abaixo ou em Editar › Equipamento.'}</p>
  {/if}
  {#if consumiveis.length}
    <ul class="pecas consumiveis">
      {#each consumiveis as p (p.chave + ':' + p.indice)}
        <li data-peca={p.chave}>
          <div class="linha">
            <span class="peca-nome">{p.nome} <Sigla de={doLivro(p)} /> <span class="mut">x{p.quantidade}</span></span>
            <span class="botoes"><button type="button" class="mini" aria-label="Usar {p.nome}" disabled={!naConta} onclick={() => usar(p)}>Usar</button></span>
          </div>
          <p class="da">{descreverEfeitos(catalogo, catalogo.itens[p.id].efeitos)}</p>
        </li>
      {/each}
    </ul>
  {/if}
  {#if usos.length || manuais.length}
    <ul class="pecas usos" data-testid="usos">
      {#each usos as u (chaveUso(u))}
        {@const chave = chaveUso(u)}
        {@const l = previas.get(chave)}
        <li data-uso={chave}>
          <div class="linha">
            <span class="peca-nome">{rotuloUso(u)}{#if u.gasta}<span class="mut">&nbsp;x{u.quantidade}</span>{/if}</span>
            <span class="botoes"><button type="button" class="mini" aria-label="Usar {rotuloUso(u)}" disabled={!naConta || !l} onclick={() => usarItem(u)}>Usar{l?.custo ? ` (${l.custo} PM)` : ''}</button></span>
          </div>
          {#if l}<p class="da">{u.tipo === 'alquimico' ? catalogo.itens[u.item].descricao : `${l.magia.circulo}º círculo · ${l.magia.alcance}${l.preparo.efeito.cura ? ` · cura ${l.preparo.efeito.cura.dados}` : ''}`}{#if l.teste} · Misticismo contra CD {l.teste.cd}{/if}</p>{/if}
          {#if l && !vaiAMesa && escolheQuem(l)}
            <label class="escolha"><input type="checkbox" checked={!noOutro[chave]} onchange={(e) => (noOutro[chave] = !e.currentTarget.checked)} /> em mim</label>
          {/if}
          {#if recusa?.chave === chave}<p class="recusa" role="alert">{recusa.texto}</p>{/if}
          {#if resultado?.chave === chave}<p class="rolou" role="status">{resultado.linhas.join(' ')}</p>{/if}
        </li>
      {/each}
      {#each manuais as m (m.indice)}
        <li>
          <div class="linha">
            <span class="peca-nome">{m.nome} <span class="mut">x{m.quantidade}</span></span>
            <span class="botoes"><button type="button" class="mini" aria-label="Ler {m.nome}" onclick={() => ler(m.indice, m.id)}>Ler</button></span>
          </div>
          <p class="da">{catalogo.itensMagicos[m.id].descricao}</p>
          {#if recusa?.chave === `manual|${m.indice}`}<p class="recusa" role="alert">{recusa.texto}</p>{/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if resultado && !usos.some((u) => chaveUso(u) === resultado?.chave)}<p class="rolou" role="status">{resultado.linhas.join(' ')}</p>{/if}
  <p class="acabou" role="status" tabindex="-1" bind:this={avisoAcabou}>{acabou}</p>
  {#if ultimo && podeVoltar}
    <p class="desfazer" data-testid="desfazer-uso"><span class="mut">Usou: {ultimo.nome}</span> <button type="button" class="mini" aria-label="Desfazer o uso de {ultimo.nome}" onclick={voltar}>Desfazer</button></p>
  {/if}
  {#if demais.length || faltam.length}
    <fieldset class="liga" data-testid="interruptores">
      <legend>Ligar quando valer</legend>
      <LigarEfeitos lista={demais} pmMax={d.pmMax.total} {mudar} {ficha} />
      {#if faltam.length}
        <details class="melh" data-testid="faltam" open={faltam.some((b) => b.ligado)}>
          <summary>Itens que faltam ({faltam.length})</summary>
          <LigarEfeitos lista={faltam} pmMax={d.pmMax.total} {mudar} {ficha} />
        </details>
      {/if}
    </fieldset>
  {/if}
</div>

<style>
  .desfazer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0; font-size: 12.5px; }
  .em-uso { display: flex; flex-direction: column; gap: 6px; min-width: 0; margin-bottom: 8px; }
  h3 { margin: 0; }
  .resumo-uso { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1px 8px; margin: 0; font-size: 12.5px; }
  dt { color: var(--f-muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
  .pecas { list-style: none; margin: 0; padding: 0 !important; display: flex; flex-direction: column; }
  li { padding: 3px 0; border-top: 1px solid var(--f-linha-suave); min-width: 0; }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; }
  .peca-nome { flex: 1 1 110px; min-width: 0; overflow-wrap: anywhere; }
  li.usando .peca-nome { font-weight: 600; }
  li.recolhida .peca-nome, li.recolhida .da { opacity: 0.55; }
  /* neutro: no tema clássico o destaque é vermelho e parecia erro */
  .estado-uso { font-size: 11px; padding: 0 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); color: var(--f-muted); }
  .estado-uso.alerta { border-color: var(--f-aviso); color: var(--f-aviso); }
  .botoes { display: inline-flex; flex-wrap: wrap; gap: 3px; margin-left: auto; }
  .da { margin: 0 !important; font-size: 11.5px; color: var(--f-muted); overflow-wrap: anywhere; }
  .recusa { margin: 2px 0 0 !important; font-size: 12px; color: var(--f-aviso); }
  .rolou { margin: 2px 0 0 !important; font-size: 12px; overflow-wrap: anywhere; }
  .escolha { display: flex; gap: 6px; font-size: 12px; }
  .melh summary { cursor: pointer; font-size: 12px; color: var(--f-muted); }
  .checks { display: flex; flex-wrap: wrap; gap: 0 4px; font-size: 12px; }
  .liga { display: flex; flex-direction: column; gap: 1px; margin: 0; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; }
  .liga legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  .fora { font-size: 12.5px; color: var(--f-aviso); margin: 0; }
  .vazio { font-size: 12.5px; }
  .peq { font-size: 11px; }
  .acabou { margin: 0 !important; font-size: 12px; color: var(--f-muted); }
  .acabou:empty { position: absolute; width: 1px; height: 1px; overflow: hidden; }
  /* no painel da mesa não há os estilos da ficha */
  .compacto { margin: 0; }
  .compacto .mut { color: var(--f-muted); }
  .compacto button.mini { padding: 2px 8px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); background: none; color: var(--f-texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .compacto button.mini:hover:not(:disabled) { border-color: var(--f-acento); }
  .compacto button.mini:disabled { opacity: 0.4; }
  .compacto button:focus-visible, .compacto input:focus-visible, .compacto summary:focus-visible { outline: 2px solid var(--f-acento); outline-offset: 1px; }
  .compacto .escolha select { padding: 1px 4px; font-size: 12px; }
  .compacto .checks label { flex-direction: row; align-items: center; gap: 3px; color: var(--f-texto); }
  .compacto .escolha { flex-direction: row; }
</style>
