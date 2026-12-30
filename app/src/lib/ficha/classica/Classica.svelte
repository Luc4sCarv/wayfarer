<script lang="ts">
  // Ficha clássica (6.11): renderiza a própria marcação e o próprio CSS da ficha de referência (Ribaldo III) dentro de um Shadow DOM
  // (o CSS não vaza para o app, nem o do app para ela) e liga os campos `attr_*` ao nosso modelo (ver mapa.ts).
  // Imperativo de propósito: a marcação é uma string extraída por scripts/extrair-classica.mjs, não um componente.
  import { casa } from '../util';
  import { onMount } from 'svelte';
  import { catalogo } from '../../conteudo';
  import { usarFicha } from '../contexto';
  import './fontes/fontes.css';
  import ambiente from './ambiente.css?raw';
  import ajustes from './ajustes.css?raw';
  import css from './charsheet.css?raw';
  import marcacao from './marcacao.html?raw';
  import modelosJson from './modelos.json';
  import { adicionarClassica, AVISO_ABILITIES, camposClassica, gravarClassica, gravarItemClassica, listasClassica, opcoesAdicionar, podeAdicionar, removerClassica, rolagemClassica, SECOES, TITULO_SECAO, type Campos, type ItemLista, type OpcaoAdd, type Secao, type Valor } from './mapa';
  import { gastarNaRolagem, gastarNoTeste } from '../../regras/usosAtaque';

  const c = usarFicha();
  const modelos = modelosJson as Record<string, string>;
  let host: HTMLElement | undefined = $state();
  let raiz: ShadowRoot | undefined = $state();
  let atuais: Record<Secao, ItemLista[]> | null = null;
  /** sobe a cada edição: refaz os valores mostrados (inclusive reverte o que não pôde ser gravado) */
  let tick = $state(0);
  let forcado: Element | null = null;
  let aviso = $state('');
  // seletor do "+Add" (janela comum, fora da ficha)
  let dialogo: HTMLDialogElement | undefined = $state();
  let pedido = $state<{ secao: Secao; opcoes: OpcaoAdd[] } | null>(null);
  let busca = $state('');
  let nomeLivre = $state('');
  const filtradas = $derived((pedido?.opcoes ?? []).filter((o) => casa(o.rotulo, busca)).slice(0, 200));

  // campos numéricos só gravam ao confirmar (change); o resto grava a cada tecla
  const NUMERICO = /^attr_(for|des|con|int|sab|car|vida|vidatemp|mana|manatemp|xp|ts|defesaoutros|trace|torigin|tlevel|divindade|armadura1|armadura2|equipquantity|equipslot|margemcriticoataque|multiplicadorcriticoataque|danoextraataque|dadoextraataque)$/;

  onMount(() => {
    if (!host) return;
    const sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = `<style>${ambiente}</style><style>${css}</style><style>${ajustes}</style><div class="charsheet"><div class="sheet-main">${marcacao}</div></div>${datalists()}`;
    montarControles(sr);
    marcarDesab(sr);
    sr.addEventListener('input', aoEditar as EventListener);
    sr.addEventListener('change', aoEditar as EventListener);
    sr.addEventListener('click', aoClicar as EventListener);
    iconizar(sr);
    ligarSugestoes(sr);
    raiz = sr;
    return () => {
      sr.removeEventListener('input', aoEditar as EventListener);
      sr.removeEventListener('change', aoEditar as EventListener);
      sr.removeEventListener('click', aoClicar as EventListener);
    };
  });

  // ícones: a ficha original usa fontes do Roll20 (Pictos, dicefont) que não existem aqui; troca por símbolos do sistema
  const ICONES: [string, string][] = [
    ['.sheet-dado-simples, .sheet-buttonspell, .sheet-buttondicefont', '⬢'],
    ['.sheet-buttonshowinfo', 'ⓘ'],
    ['.sheet-hiddencheckboxcover', '\u270E\uFE0E'],
    ['.repcontrol_del', '✕'],
  ];
  function iconizar(escopo: ParentNode) {
    for (const [seletor, simbolo] of ICONES) {
      for (const el of Array.from(escopo.querySelectorAll<HTMLElement>(seletor))) {
        if (el.dataset.icone) continue;
        el.dataset.icone = '1';
        el.textContent = simbolo;
        el.style.setProperty('font-family', "'Segoe UI Symbol', 'Segoe UI', sans-serif", 'important');
      }
    }
  }

  // sugestões (datalist) das escolhas com regras: digitar o nome de uma opção do livro faz a mesma troca do modo Editar
  const opcoesNome = (v: { nome: string }[]) => v.map((x) => `<option value="${x.nome.replace(/"/g, '&quot;')}"></option>`).join('');
  function datalists(): string {
    const arm = Object.values(catalogo.armaduras).filter((a) => !a.faltando);
    const oferecer = <T extends { faltando?: unknown }>(r: Record<string, T>) => Object.values(r).filter((x) => !x.faltando);
    return [
      ['cl-racas', oferecer(catalogo.racas)],
      ['cl-origens', oferecer(catalogo.origens)],
      ['cl-classes', oferecer(catalogo.classes)],
      ['cl-deuses', oferecer(catalogo.deuses)],
      ['cl-armaduras', arm.filter((a) => a.tipo !== 'escudo')],
      ['cl-escudos', arm.filter((a) => a.tipo === 'escudo')],
    ].map(([id, v]) => `<datalist id="${id as string}">${opcoesNome(v as { nome: string }[])}</datalist>`).join('');
  }
  function ligarSugestoes(sr: ParentNode) {
    const liga: Record<string, string> = { attr_trace: 'cl-racas', attr_torigin: 'cl-origens', attr_tlevel: 'cl-classes', attr_divindade: 'cl-deuses', attr_armadura1: 'cl-armaduras', attr_armadura2: 'cl-escudos' };
    for (const [nome, id] of Object.entries(liga)) sr.querySelector(`[name="${nome}"]`)?.setAttribute('list', id);
  }
  /** os botões "Modify" e "+Add" da ficha original (no Roll20 eles são injetados pelo site) */
  function montarControles(sr: ShadowRoot) {
    for (const alvo of Array.from(sr.querySelectorAll<HTMLElement>('.classica-rep'))) {
      alvo.innerHTML = `<div class="repcontrol" data-groupname="repeating_${alvo.dataset.rep}"><button class="btn repcontrol_edit">Modify</button><button class="btn repcontrol_add">+Add</button></div>`;
    }
  }

  /** campos que a ficha original já traz desabilitados (calculados): continuam desabilitados, com o visual original */
  function marcarDesab(escopo: ParentNode) {
    for (const el of Array.from(escopo.querySelectorAll('[disabled]'))) el.setAttribute('data-desab', '1');
  }

  const ehCampo = (el: Element): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

  function aplicar(escopo: ParentNode, dados: Campos, topo: boolean) {
    for (const el of Array.from(escopo.querySelectorAll('[name^="attr_"]'))) {
      if (!ehCampo(el) || el.type === 'hidden') continue;
      if (topo && el.closest('.classica-rep')) continue;
      const nome = el.getAttribute('name')!;
      const v = dados.campos[nome];
      const dica = dados.dicas?.[nome];
      if (dica) el.title = dica;
      else if (el.dataset.dica) el.removeAttribute('title');
      if (dica) el.dataset.dica = '1';
      else delete el.dataset.dica;
      if (v === undefined) {
        // sem equivalente na nossa ficha: campos de texto ficam só de leitura (a aparência não muda); caixas e listas, desabilitadas
        if (el instanceof HTMLInputElement && el.type === 'checkbox') el.disabled = true;
        else if (el instanceof HTMLSelectElement) el.disabled = true;
        else {
          (el as HTMLInputElement).readOnly = true;
          el.disabled = el.hasAttribute('data-desab');
          el.classList.add('classica-ro');
        }
        continue;
      }
      const leitura = dados.leitura.has(nome);
      if (el instanceof HTMLInputElement && el.type === 'checkbox') {
        el.checked = v === true;
        el.disabled = leitura && el.hasAttribute('data-desab');
        el.classList.toggle('classica-ro', leitura);
      } else if (el instanceof HTMLSelectElement) {
        const op = Array.from(el.options).find((o) => (o.textContent ?? '').trim() === v);
        if (op && el.value !== op.value) el.value = op.value;
        el.disabled = leitura && el.hasAttribute('data-desab');
        el.classList.toggle('classica-ro', leitura);
      } else {
        const t = String(v);
        if ((raiz?.activeElement !== el || forcado === el) && el.value !== t) el.value = t;
        (el as HTMLInputElement).readOnly = leitura;
        el.classList.toggle('classica-ro', leitura);
        el.disabled = leitura && el.hasAttribute('data-desab');
      }
    }
  }

  /** a ficha original só oferece Atuação, Luta e Pontaria no ataque: aqui entram todas as perícias */
  function todasAsPericias(escopo: ParentNode) {
    for (const s of Array.from(escopo.querySelectorAll<HTMLSelectElement>('select[name="attr_ataquepericia"]'))) {
      s.replaceChildren(...[...catalogo.pericias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((p) => new Option(p.nome, p.id)));
    }
  }

  function montarLista(secao: Secao, itens: ItemLista[]) {
    const alvo = raiz?.querySelector<HTMLElement>(`.classica-rep[data-rep="${secao}"]`);
    if (!alvo) return;
    const sig = itens.map((i) => i.chave).join('\u0001');
    if (alvo.dataset.sig === sig) return;
    alvo.dataset.sig = sig;
    const cont = document.createElement('div');
    cont.className = 'repcontainer';
    cont.dataset.groupname = `repeating_${secao}`;
    cont.innerHTML = itens.map((_, i) => `<div class="repitem" data-i="${i}"><div class="itemcontrol"><button class="btn btn-danger pictos repcontrol_del">#</button></div>${modelos[secao] ?? ''}</div>`).join('');
    alvo.querySelector('.repcontainer')?.remove();
    alvo.insertBefore(cont, alvo.querySelector('.repcontrol'));
    todasAsPericias(cont);
    marcarDesab(cont);
    iconizar(alvo);
    ligarSugestoes(cont);
  }

  $effect(() => {
    void tick;
    if (!raiz) return;
    const dados = camposClassica(c.ficha, c.d, catalogo);
    const listas = listasClassica(c.ficha, c.d, catalogo);
    atuais = listas;
    for (const s of SECOES) montarLista(s, listas[s]);
    aplicar(raiz, dados, true);
    for (const s of SECOES) {
      const itens = raiz.querySelectorAll<HTMLElement>(`.classica-rep[data-rep="${s}"] .repitem`);
      itens.forEach((el, i) => {
        if (listas[s][i]) aplicar(el, listas[s][i], false);
      });
    }
  });

  /** contexto de um campo/botão: seção e chave do item (ou nada, nos campos fixos) */
  function contexto(el: Element): { secao?: Secao; chave?: string } {
    const item = el.closest<HTMLElement>('.repitem');
    const secao = item?.closest<HTMLElement>('.classica-rep')?.dataset.rep as Secao | undefined;
    if (!item || !secao) return {};
    return { secao, chave: atuais?.[secao][Number(item.dataset.i)]?.chave };
  }

  function aoEditar(ev: Event) {
    const el = ev.target;
    if (!(el instanceof Element) || !ehCampo(el)) return;
    const nome = el.getAttribute('name');
    if (!nome || el.disabled || (el as HTMLInputElement).readOnly) return;
    const ehTexto = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text');
    // texto livre: a cada tecla; numéricos, selects e checkboxes: ao confirmar
    if (ev.type === 'input' && (!ehTexto || NUMERICO.test(nome))) return;
    let valor: Valor;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') valor = el.checked;
    else if (el instanceof HTMLSelectElement) valor = (el.selectedOptions[0]?.textContent ?? '').trim();
    else valor = el.value;
    const { secao, chave } = contexto(el);
    let ok = false;
    if (secao) {
      if (chave !== undefined) ok = gravarItemClassica(c.ficha, c.d, secao, chave, nome, valor, catalogo);
    } else ok = gravarClassica(c.ficha, c.d, catalogo, nome, valor);
    // o que não pôde ser gravado (nome desconhecido, treino que vem de classe...) volta ao valor real
    if (!ok && ev.type === 'change') {
      forcado = el;
      aviso = 'Esse valor não pôde ser aplicado (opção desconhecida ou calculada pelas regras).';
    } else if (ok) aviso = '';
    if (ev.type === 'change') tick++;
  }

  function abrirAdicionar(secao: Secao) {
    if (!podeAdicionar(secao)) {
      aviso = AVISO_ABILITIES;
      return;
    }
    aviso = '';
    busca = '';
    nomeLivre = '';
    pedido = { secao, opcoes: opcoesAdicionar(c.ficha, c.d, catalogo, secao) };
    dialogo?.showModal();
  }
  function escolher(o: OpcaoAdd) {
    if (!pedido) return;
    if (o.id === 'livre:' && !nomeLivre.trim()) return;
    adicionarClassica(c.ficha, pedido.secao, o.id, nomeLivre);
    fechar();
  }
  function fechar() {
    pedido = null;
    dialogo?.close();
  }

  function aoClicar(ev: Event) {
    const alvo = ev.target instanceof Element ? ev.target : null;
    const ctl = alvo?.closest<HTMLButtonElement>('.repcontrol_add, .repcontrol_edit, .repcontrol_del');
    if (ctl) {
      ev.preventDefault();
      const area = ctl.closest<HTMLElement>('.classica-rep');
      const secao = area?.dataset.rep as Secao | undefined;
      if (!area || !secao) return;
      if (ctl.classList.contains('repcontrol_add')) return abrirAdicionar(secao);
      if (ctl.classList.contains('repcontrol_edit')) {
        area.classList.toggle('modificando');
        return;
      }
      const { chave } = contexto(ctl);
      if (chave === undefined) return;
      const r = removerClassica(c.ficha, c.d, secao, chave);
      aviso = r.ok ? '' : (r.motivo ?? 'Não foi possível remover este item.');
      return;
    }
    const bt = alvo?.closest<HTMLButtonElement>('button[type="roll"]') ?? null;
    if (!bt) return;
    ev.preventDefault();
    const nome = bt.getAttribute('name') ?? '';
    const { secao, chave } = contexto(bt);
    const r = rolagemClassica(c.d, nome, secao, chave);
    if (r) {
      const a = secao === 'attacks' ? c.d.ataques.find((x) => x.chave === chave) : undefined;
      if (a?.indisponivel) return void (aviso = a.indisponivel);
      if (a) gastarNaRolagem(c.ficha, c.d, a);
      else if (!secao) {
        const id = nome === 'roll_oficio1' ? 'oficio' : nome.replace(/^roll_/, '');
        gastarNoTeste(c.ficha, c.d, /^(for|des|con|int|sab|car)$/.test(id) ? `atributo:${id}` : id, r.titulo);
      }
      return c.emitir(r);
    }
    // botões de "informação" (habilidade, poder, magia, equipamento): abrem e fecham os detalhes do item
    const caixa = bt.closest('.repitem')?.querySelector<HTMLInputElement>('.sheet-hiddencheckbox');
    if (caixa) caixa.checked = !caixa.checked;
  }
</script>

{#if aviso}<p class="classica-aviso" role="status">{aviso}</p>{/if}
<div class="classica-host" bind:this={host} aria-label="Ficha clássica" role="group"></div>

<dialog bind:this={dialogo} onclose={() => (pedido = null)} aria-label="Adicionar à ficha">
  {#if pedido}
    <h3>{TITULO_SECAO[pedido.secao]}</h3>
    <p><input type="search" placeholder="Buscar" bind:value={busca} aria-label="Buscar" /></p>
    {#if pedido.secao === 'equipment'}
      <p><label>Nome do item livre <input type="text" bind:value={nomeLivre} /></label></p>
    {/if}
    <div class="classica-lista-add">
      {#each filtradas as o (o.id)}
        <div><button type="button" onclick={() => escolher(o)}>{o.rotulo}</button> <small>{o.detalhe ?? ''}</small></div>
      {:else}
        <p>Nada para adicionar.</p>
      {/each}
    </div>
    <p><button type="button" onclick={fechar}>Cancelar</button></p>
  {/if}
</dialog>

<style>
  .classica-host { display: block; width: 100%; overflow-x: auto; }
  .classica-aviso { margin: 4px 0; font-size: 13px; }
  .classica-lista-add { max-height: 50vh; overflow-y: auto; }
</style>
