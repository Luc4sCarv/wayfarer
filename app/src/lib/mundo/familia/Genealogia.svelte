<script lang="ts" module>
  import type { Camera } from './QuadroDaArvore.svelte';
  export interface VistaArvore {
    /** de quem é a família à vista (null = todas) */
    foco: string | null;
    soPerto: boolean;
    recolhidos: string[];
    camera: Camera | null;
    sel: string | null;
  }
</script>

<script lang="ts">
  // A árvore genealógica: desenhada a partir das relações de família; acrescentar e tirar aqui muda as relações da
  // Biblioteca (com desfazer). Só personagens.
  import { onDestroy, tick, untrack, type Snippet } from 'svelte';
  import { Download, Library, Lock, LockOpen, Maximize, Minus, Plus, X } from 'lucide-svelte';
  import { lerArquivoBiblioteca, mimeDeArquivo, urlBiblioteca } from '../../arquivos';
  import BuscarDaBiblioteca from '../BuscarDaBiblioteca.svelte';
  import { nomeDaImagem, type Achado } from '../coisas';
  import Escolher from '../Escolher.svelte';
  import { CARTAO, acrescentar, casaDe, corDaCasa, dispor, familias, visiveisDe, type Arvore, type Familias, type Lado, type TipoPar } from '../genealogia';
  import { CORES_ETIQUETA, novaEntrada, tipoPorId, type Entrada } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import { desligar, ehDeFamilia, ligarEntradas, opcoesDeRelacao, pedidoDaOpcao, type Ponta } from '../relacoes';
  import FotoDoEvento from '../tempo/FotoDoEvento.svelte';
  import { escreverAno, type DataMundo } from '../tempo';
  import CampoData from '../tempo/CampoData.svelte';
  import { desenharArvore, lerCores, type Cartao } from './desenho';
  import QuadroDaArvore from './QuadroDaArvore.svelte';

  let { oficina, vistas, onabrirentrada, onaviso }: {
    oficina: Oficina;
    /** o botão que troca para a árvore de relações */
    vistas?: Snippet;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  const guardada = untrack(() => (oficina.vistaArvore as VistaArvore | null) ?? { foco: null, soPerto: false, recolhidos: [], camera: null, sel: null });
  let escolhido = $state(guardada.foco);
  let soPerto = $state(guardada.soPerto);
  let recolhidos = $state.raw<ReadonlySet<string>>(new Set(guardada.recolhidos));
  let camera = $state.raw(guardada.camera);
  let marcado = $state(guardada.sel);
  const guardar = () => (oficina.vistaArvore = { foco: escolhido, soPerto, recolhidos: [...recolhidos], camera, sel: marcado } satisfies VistaArvore);

  const personagens = $derived(oficina.vivas.filter((e) => e.tipo === 'personagem'));
  const nomeDe = (id: string) => oficina.entradas.get(id)?.nome ?? '?';
  const tipoNome = (t: string) => tipoPorId(oficina.meta, t).nome;
  const f = $derived(familias(oficina.entradas));
  const foco = $derived(escolhido && f.pessoas.has(escolhido) ? escolhido : null);
  const vis = $derived(visiveisDe(f, { foco, soPerto, recolhidos }));
  const arvore = $derived(dispor(f, vis.visiveis, nomeDe));
  const sel = $derived(marcado && f.pessoas.has(marcado) ? oficina.entradas.get(marcado)! : null);

  // ---------- retratos ----------
  const imagens = new Map<string, ImageBitmap | null>();
  const pedidas = new Map<string, Promise<void>>();
  let chegaram = $state(0);
  let morreu = false;
  function carregar(caminho: string): Promise<void> {
    let p = pedidas.get(caminho);
    if (!p) {
      p = (async () => {
        try {
          const blob = new Blob([(await lerArquivoBiblioteca(caminho)) as BlobPart], { type: mimeDeArquivo(caminho) });
          // pequeno de propósito: 200 retratos inteiros não cabem num PC fraco
          const img = await createImageBitmap(blob, { resizeWidth: 128, resizeQuality: 'medium' });
          if (morreu) img.close();
          else imagens.set(caminho, img);
        } catch {
          imagens.set(caminho, null);
        }
        chegaram++;
      })();
      pedidas.set(caminho, p);
    }
    return p;
  }
  function imagensDe(a: Arvore, publica: boolean) {
    const r = new Set<string>();
    for (const id of a.pessoas.keys()) {
      const e = oficina.entradas.get(id);
      const casa = casaDe(oficina.entradas, id, publica);
      if (e?.imagem) r.add(e.imagem);
      if (casa?.imagem) r.add(casa.imagem);
    }
    return [...r];
  }
  $effect(() => {
    const l = imagensDe(arvore, false);
    untrack(() => l.forEach((c) => void carregar(c)));
  });
  onDestroy(() => {
    morreu = true;
    for (const i of imagens.values()) i?.close();
  });

  // ---------- cartões ----------
  function cartoesDe(a: Arvore, fam: Familias, publica: boolean, escondidos: ReadonlyMap<string, number>): Map<string, Cartao> {
    const comFilhos = new Set(fam.filiacoes.map((x) => x.pai));
    const ano = (d: DataMundo) => escreverAno(oficina.calendario, d.ano);
    return new Map([...a.pessoas.keys()].map((id) => {
      const e = oficina.entradas.get(id)!;
      const casa = casaDe(oficina.entradas, id, publica);
      const { nascimento: n, morte: m } = e.vida ?? {};
      return [id, {
        nome: e.nome,
        datas: n && m ? `${ano(n)} – ${ano(m)}` : n ? `n. ${ano(n)}` : m ? `† ${ano(m)}` : '',
        cor: casa ? corDaCasa(oficina.meta, casa) : null,
        retrato: (e.imagem && imagens.get(e.imagem)) || null,
        brasao: (casa?.imagem && imagens.get(casa.imagem)) || null,
        secreto: !publica && !!e.soMestre,
        temFilhos: comFilhos.has(id),
        escondidos: escondidos.get(id) ?? 0,
      }];
    }));
  }
  const cartoes = $derived.by(() => {
    void chegaram;
    return cartoesDe(arvore, f, false, vis.escondidos);
  });

  // ---------- navegar ----------
  let quadro = $state<ReturnType<typeof QuadroDaArvore>>();
  function selecionar(id: string | null) {
    marcado = id;
    menuMais = null;
    if (add && add.de !== id) add = null;
    if (id) nova = null;
    guardar();
  }
  async function verFamilia(id: string | null) {
    escolhido = id;
    if (!id) soPerto = false;
    recolhidos = new Set();
    if (id) marcado = id;
    add = nova = menuMais = null;
    guardar();
    await tick();
    quadro?.enquadrar();
  }
  async function alternarPerto(liga: boolean) {
    soPerto = liga;
    // perto de quem está marcado; sem ninguém marcado, de quem já era o centro
    if (liga && sel) escolhido = sel.id;
    guardar();
    await tick();
    quadro?.enquadrar();
  }
  async function recolher(id: string) {
    const volta = quadro?.segurar(id);
    const novo = new Set(recolhidos);
    if (!novo.delete(id)) novo.add(id);
    recolhidos = novo;
    guardar();
    await tick();
    volta?.();
  }

  // ---------- acrescentar ----------
  let menuMais = $state<{ id: string; x: number; y: number } | null>(null);
  let add = $state<{ lado: Lado | 'parente'; parente: string; de: string; adotivo: boolean; tipo: TipoPar; com: string; pais: string; casar: boolean; secreto: boolean; erro: string } | null>(null);
  let nova = $state<{ nome: string; imagem?: string } | null>(null);
  /** os outros parentes: tudo o que é de família e não tem um botão próprio */
  const PARENTESCOS = opcoesDeRelacao().filter((o) => o.familia && !['pai', 'criacao', 'casado', 'ex-casado', 'noivo', 'irmao'].includes(o.valor.replace('!', '')));
  const TITULO: Record<Lado | 'parente', string> = { parente: 'Outro parente de', pai: 'Pai ou mãe de', filho: 'Filho ou filha de', par: 'Par de', irmao: 'Irmão ou irmã de' };
  const paisDe = (id: string) => f.filiacoes.filter((x) => x.filho === id).map((x) => x.pai);
  const paresDe = (id: string) => {
    const peso = { casado: 0, noivo: 1, 'ex-casado': 2 };
    return f.pares.filter((p) => p.a === id || p.b === id).sort((a, b) => peso[a.tipo] - peso[b.tipo]).map((p) => ({ id: p.a === id ? p.b : p.a, tipo: p.tipo }));
  };
  /** com quem um filho pode ser: os pares, e quem já tem filho junto */
  const outrosPais = (id: string) => [...new Set([
    ...paresDe(id).map((p) => p.id),
    ...f.filiacoes.filter((x) => x.pai === id).flatMap((x) => paisDe(x.filho)).filter((p) => p !== id),
  ])];
  function iniciar(lado: Lado | 'parente', de: string) {
    menuMais = null;
    nova = null;
    marcado = de;
    const par = paresDe(de)[0];
    add = { lado, parente: 'avo', de, adotivo: false, tipo: 'casado', com: par && par.tipo !== 'ex-casado' ? par.id : '', pais: '', casar: true, secreto: false, erro: '' };
    guardar();
  }
  /** o outro pai que já existe, quando se acrescenta o segundo */
  const jaTem = $derived.by(() => {
    if (add?.lado !== 'pai') return null;
    const l = paisDe(add.de);
    return l.length === 1 ? l[0] : null;
  });
  const fora = $derived.by(() => {
    if (!add) return new Set<string>();
    const { lado, de } = add;
    const ja = lado === 'parente' ? [] : lado === 'pai' ? paisDe(de)
      : lado === 'filho' ? f.filiacoes.filter((x) => x.pai === de).map((x) => x.filho)
      : lado === 'par' ? paresDe(de).map((p) => p.id)
      : f.irmaos.flatMap((x) => (x.a === de ? [x.b] : x.b === de ? [x.a] : []));
    return new Set([de, ...ja]);
  });
  function aplicar(quem: string, criada?: Entrada) {
    const a = add;
    if (!a) return;
    const mapa = new Map(oficina.entradas);
    if (criada) mapa.set(criada.id, criada);
    const meus = paisDe(a.de);
    // escolhido na biblioteca, pode não ser personagem
    const naArvore = mapa.get(quem)?.tipo === 'personagem';
    const ligadas = a.lado === 'parente' && naArvore ? ligarEntradas(mapa, quem, a.de, { ...pedidoDaOpcao(a.parente), mestre: a.secreto }) : [];
    const r = a.lado === 'parente' ? { mudam: ligadas, erro: !naArvore ? 'A árvore de família é só de personagens. Para o resto, use a aba “Relações”.' : ligadas.length ? undefined : `${mapa.get(quem)!.nome} já estava ligado assim.` } : acrescentar(mapa, {
      lado: a.lado, de: a.de, quem, adotivo: a.adotivo, par: a.tipo, secreto: a.secreto,
      pais: a.lado === 'filho' ? (a.com && a.com !== quem ? [a.com] : []) : a.lado === 'irmao' && meus.length ? (a.pais ? [a.pais] : meus) : undefined,
    });
    if (r.erro) {
      a.erro = r.erro;
      return;
    }
    const mudam = new Map<string, Entrada>(criada ? [[criada.id, criada]] : []);
    for (const e of r.mudam) mudam.set(e.id, e);
    // o segundo pai entra já como par do primeiro, se a pessoa deixou marcado
    if (a.lado === 'pai' && a.casar && jaTem && !paresDe(jaTem).some((p) => p.id === quem)) {
      for (const [id, e] of mudam) mapa.set(id, e);
      for (const e of acrescentar(mapa, { lado: 'par', de: quem, quem: jaTem, secreto: a.secreto }).mudam) mudam.set(e.id, e);
    }
    const volta = quadro?.segurar(a.de);
    // ligar e criar são um passo de desfazer só
    oficina.fazer({ entradas: [...mudam.values()] });
    add = null;
    marcado = quem;
    // quem estava recolhido abre, para o novo aparecer
    if (recolhidos.has(a.de)) recolhidos = new Set([...recolhidos].filter((x) => x !== a.de));
    guardar();
    void tick().then(() => {
      volta?.();
      quadro?.centrar(quem, false);
    });
  }
  const criar = (nome: string, imagem?: string) => {
    const pasta = add ? (oficina.entradas.get(add.de)?.pasta ?? null) : null;
    const e = { ...novaEntrada(nome, 'personagem', pasta), ...(imagem ? { imagem } : {}) };
    aplicar(e.id, e);
  };
  let buscando = $state(false);
  const naoGente = $derived(new Set([...oficina.vivas.filter((e) => e.tipo !== 'personagem').map((e) => `entrada:${e.id}`), ...[...fora].map((id) => `entrada:${id}`)]));
  /** da biblioteca: um personagem, ou uma imagem que vira o retrato de alguém novo */
  function achou([c]: Achado[]) {
    buscando = false;
    if (add) return void (c.tipo === 'imagem' ? criar(nomeDaImagem(c.caminho), c.caminho) : c.tipo === 'entrada' && aplicar(c.id));
    if (c.tipo === 'imagem') return void (nova = { nome: nova?.nome.trim() || nomeDaImagem(c.caminho), imagem: c.caminho });
    if (c.tipo === 'entrada') void verFamilia(c.id);
  }
  function confirmarNova(ev: Event) {
    ev.preventDefault();
    if (!nova?.nome.trim()) return;
    const e = { ...novaEntrada(nova.nome, 'personagem'), ...(nova.imagem ? { imagem: nova.imagem } : {}) };
    oficina.fazer({ entradas: [e] });
    void verFamilia(e.id);
  }
  const focar = (el: HTMLInputElement) => el.focus();

  // ---------- o painel ----------
  /** pais, depois pares, irmãos, filhos e o resto */
  const ordemDoLaco = (p: Ponta) => (['pai', 'criacao'].includes(p.rel.tipo) ? (p.invertida ? 0 : 3) : ['casado', 'ex-casado', 'noivo'].includes(p.rel.tipo) ? 1 : ['irmao', 'meio-irmao'].includes(p.rel.tipo) ? 2 : 4);
  const lacos = $derived(sel ? (oficina.relacoes.get(sel.id) ?? []).filter((p) => ehDeFamilia(p.rel.tipo) && p.outro.tipo === 'personagem').sort((a, b) => ordemDoLaco(a) - ordemDoLaco(b) || a.outro.nome.localeCompare(b.outro.nome, 'pt')) : []);
  const casa = $derived(sel ? casaDe(oficina.entradas, sel.id) : null);
  function segredoDoLaco(p: Ponta, liga: boolean) {
    oficina.mudarEntrada(p.dono.id, { relacoes: p.dono.relacoes.map((r) => (r.id === p.rel.id ? { ...r, mestre: liga ? (true as const) : undefined } : r)) });
  }
  function tirarLaco(p: Ponta) {
    oficina.fazer({ entradas: desligar(oficina.entradas, p.dono.id, p.rel.id) });
  }
  function datar(id: string, qual: 'nascimento' | 'morte', d: DataMundo | undefined) {
    const vida = { ...oficina.entradas.get(id)!.vida, [qual]: d };
    if (!d) delete vida[qual];
    oficina.mudarEntrada(id, { vida: vida.nascimento || vida.morte ? vida : undefined }, 'vida');
  }
  const voltas = $derived(arvore.voltas.slice(0, 2).map((v) => v.map(nomeDe).join(', ')));

  // ---------- imagem ----------
  let menuImagem = $state(false);
  let tela: HTMLDivElement;
  async function baixarImagem(publica: boolean) {
    menuImagem = false;
    const fam = publica ? familias(oficina.entradas, true) : f;
    const v = visiveisDe(fam, { foco, soPerto, recolhidos });
    if (!v.visiveis.size) return onaviso('Não há ninguém para desenhar.', false);
    const a = dispor(fam, v.visiveis, nomeDe);
    await Promise.all(imagensDe(a, publica).map(carregar));
    const titulo = foco && fam.pessoas.has(foco) ? `Família de ${nomeDe(foco)}` : `Famílias de ${oficina.meta.nome}`;
    const [margem, topo] = [32, 58];
    const w = Math.max(a.largura + margem * 2, 420);
    const h = a.altura + margem + topo;
    // grande, mas sem passar do que um PC fraco aguenta
    const k = Math.min(2, 8000 / Math.max(w, h), Math.sqrt(32_000_000 / (w * h)));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const g = c.getContext('2d')!;
    const cores = lerCores(tela);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = cores.fundo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = cores.texto;
    g.font = `600 19px ${cores.fonte}`;
    g.textBaseline = 'middle';
    g.fillText(titulo, margem, 26);
    g.translate((w - a.largura) / 2, topo);
    desenharArvore(g, a, cartoesDe(a, fam, publica, v.escondidos), cores, { vista: null, k: 1, selecionado: null, botoes: false });
    c.toBlob((b) => {
      if (!b) return onaviso('Não deu para gerar a imagem.', false);
      const url = URL.createObjectURL(b);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${titulo.replace(/[<>:"/\\|?*]/g, ' ').trim()}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      onaviso('Imagem salva na pasta de downloads.', false);
    }, 'image/png');
  }

  function tecla(ev: KeyboardEvent) {
    if (ev.key !== 'Escape' || ev.defaultPrevented || !(menuMais || menuImagem || add || nova)) return;
    ev.preventDefault();
    if (menuMais || menuImagem) [menuMais, menuImagem] = [null, false];
    else add = nova = null;
  }
  function fora_(ev: PointerEvent) {
    const alvo = ev.target as Element;
    if (menuMais && !alvo.closest?.('.menu-mais')) menuMais = null;
    if (menuImagem && !alvo.closest?.('.baixar')) menuImagem = false;
  }
</script>

<svelte:window onkeydown={tecla} onpointerdowncapture={fora_} />

<div class="genealogia" bind:this={tela}>
  <div class="topo-gen">
    {@render vistas?.()}
    <Escolher entradas={personagens} rotulo="Ver a família de" dica="Ver a família de…" {tipoNome} onescolher={(id) => verFamilia(id)} />
    {#if foco}
      <span class="mu-chip"><span class="nome">{nomeDe(foco)}</span><button type="button" class="x" aria-label="Ver todas as famílias" title="Ver todas as famílias" onclick={() => verFamilia(null)}><X size={11} /></button></span>
    {/if}
    <label class="marca" title="Só quem está a até dois laços da pessoa marcada"><input type="checkbox" checked={soPerto} disabled={!foco && !sel} onchange={(e) => alternarPerto(e.currentTarget.checked)} /> Só o que está perto</label>
    <button type="button" class="mu-b ico" aria-label="Afastar" title="Afastar (-)" onclick={() => quadro?.aproximar(1 / 1.4)}><Minus size={15} /></button>
    <button type="button" class="mu-b ico" aria-label="Aproximar" title="Aproximar (+)" onclick={() => quadro?.aproximar(1.4)}><Plus size={15} /></button>
    <button type="button" class="mu-b" title="Enquadrar tudo (Home)" onclick={() => quadro?.enquadrar()}><Maximize size={14} /> Enquadrar tudo</button>
    <span class="folga"></span>
    <button type="button" class="mu-b pri" onclick={() => { nova = { nome: '' }; add = menuMais = null; marcado = null; }}><Plus size={14} /> Nova pessoa</button>
    <div class="baixar">
      <button type="button" class="mu-b" aria-haspopup="menu" aria-expanded={menuImagem} disabled={!arvore.pessoas.size} onclick={() => (menuImagem = !menuImagem)}><Download size={14} /> Baixar imagem</button>
      {#if menuImagem}
        <div class="menu" role="menu">
          <button type="button" role="menuitem" onclick={() => baixarImagem(true)}>Sem segredos (para mostrar aos jogadores)</button>
          <button type="button" role="menuitem" onclick={() => baixarImagem(false)}>Com tudo (é a sua cópia)</button>
        </div>
      {/if}
    </div>
  </div>

  {#if voltas.length}
    <p class="volta" role="alert">Há um laço impossível (alguém acima de si mesmo) entre: {voltas.join('; ')}. A linha vermelha mostra onde; tire uma das ligações.</p>
  {/if}

  <div class="meio">
    <div class="principal">
      <QuadroDaArvore bind:this={quadro} {arvore} {cartoes} selecionado={sel?.id ?? null} {camera}
        oncamera={(c) => { camera = c; menuMais = null; guardar(); }} onselecionar={selecionar} onabrir={onabrirentrada}
        onmais={(id, x, y) => { selecionar(id); menuMais = { id, x, y }; }} onrecolher={recolher} />
      {#if !arvore.pessoas.size && !nova}
        <div class="vazio">
          <p>{personagens.length ? 'Nenhum laço de família ainda. Escolha um personagem em “Ver a família de…” para começar, ou crie um.' : 'Nenhum personagem ainda. Crie o primeiro para começar a árvore.'}</p>
          <button type="button" class="mu-b pri" onclick={() => (nova = { nome: '' })}>Nova pessoa</button>
        </div>
      {/if}
      {#if menuMais}
        <div class="menu-mais menu" role="menu" aria-label={`Acrescentar a ${nomeDe(menuMais.id)}`} style:left={`${menuMais.x + 10}px`} style:top={`${menuMais.y}px`}>
          {#each [['pai', 'Pai ou mãe'], ['filho', 'Filho ou filha'], ['par', 'Par'], ['irmao', 'Irmão ou irmã'], ['parente', 'Outro parente']] as [lado, nome] (lado)}
            <button type="button" role="menuitem" onclick={() => iniciar(lado as Lado | 'parente', menuMais!.id)}>{nome}</button>
          {/each}
        </div>
      {/if}
    </div>

    <aside aria-label="Pessoa e família">
      {#if nova}
        <form class="bloco" aria-label="Nova pessoa" onsubmit={confirmarNova}>
          <h3>Nova pessoa</h3>
          <input type="text" maxlength="120" aria-label="Nome da pessoa" placeholder="Nome do personagem" use:focar bind:value={nova.nome} />
          <FotoDoEvento titulo="Retrato" imagem={nova.imagem} onmudar={(c) => (nova!.imagem = c)} />
          <button type="button" class="mu-b mini" onclick={() => (buscando = true)}><Library size={12} /> Buscar da biblioteca</button>
          <div class="botoes">
            <button type="button" class="mu-b mini" onclick={() => (nova = null)}>Cancelar</button>
            <button type="submit" class="mu-b mini pri" disabled={!nova.nome.trim()}>Criar</button>
          </div>
        </form>
      {:else if add}
        {@const meus = paisDe(add.de)}
        <div class="bloco" role="group" aria-label={`${TITULO[add.lado]} ${nomeDe(add.de)}`}>
          <h3>{TITULO[add.lado]} {nomeDe(add.de)}</h3>
          {#if add.lado === 'parente'}
            <label class="campo"><span class="mu-rotulo">Quem entra é</span>
              <select aria-label="Parentesco" bind:value={add.parente}>{#each PARENTESCOS as o (o.valor)}<option value={o.valor}>{o.rotulo} {nomeDe(add.de)}</option>{/each}</select>
            </label>
          {:else if add.lado === 'par'}
            <label class="campo"><span class="mu-rotulo">São</span>
              <select aria-label="Tipo de par" bind:value={add.tipo}>
                <option value="casado">casados</option>
                <option value="noivo">noivos</option>
                <option value="ex-casado">ex-casados</option>
              </select>
            </label>
          {:else if add.lado === 'filho'}
            <label class="campo"><span class="mu-rotulo">Com quem</span>
              <select aria-label="Com quem" bind:value={add.com}>
                <option value="">o outro não se sabe</option>
                {#each outrosPais(add.de) as p (p)}<option value={p}>{nomeDe(p)}</option>{/each}
              </select>
            </label>
          {:else if add.lado === 'irmao'}
            {#if meus.length > 1}
              <label class="campo"><span class="mu-rotulo">Filho de</span>
                <select aria-label="Filho de" bind:value={add.pais}>
                  <option value="">{meus.map(nomeDe).join(' e ')}</option>
                  {#each meus as p (p)}<option value={p}>só {nomeDe(p)}</option>{/each}
                </select>
              </label>
            {:else}
              <p class="mu-rotulo">{meus.length ? `Entra como filho de ${nomeDe(meus[0])} também.` : 'Os pais dos dois ficam sem saber.'}</p>
            {/if}
          {:else if jaTem && oficina.entradas.has(jaTem)}
            <label class="marca"><input type="checkbox" bind:checked={add.casar} /> Forma um casal com {nomeDe(jaTem)}</label>
          {/if}
          {#if add.lado === 'pai' || add.lado === 'filho' || (add.lado === 'irmao' && meus.length)}
            <label class="marca"><input type="checkbox" bind:checked={add.adotivo} /> Adotivo (de criação)</label>
          {/if}
          <label class="marca"><input type="checkbox" bind:checked={add.secreto} /> Só o mestre sabe</label>
          <div class="campo">
            <span class="mu-rotulo">Quem</span>
            <Escolher entradas={personagens} {fora} rotulo="Quem" dica="Nome do personagem" {tipoNome} onescolher={(id) => aplicar(id)} oncriar={(n) => criar(n)} />
            <button type="button" class="mu-b mini buscar" onclick={() => (buscando = true)}><Library size={12} /> Buscar da biblioteca</button>
          </div>
          {#if add.erro}<p class="falha" role="alert">{add.erro}</p>{/if}
          <div class="botoes"><button type="button" class="mu-b mini" onclick={() => (add = null)}>Cancelar</button></div>
        </div>
      {:else if sel}
        <div class="bloco" class:secreto={sel.soMestre} role="group" aria-label={`Pessoa ${sel.nome}`}>
          <div class="titulo">
            <h3>{#if sel.soMestre}<Lock size={13} aria-label="(secreto)" /> {/if}{sel.nome}</h3>
            <button type="button" class="mu-b ico mini solto" aria-label="Fechar o painel" onclick={() => selecionar(null)}><X size={13} /></button>
          </div>
          <FotoDoEvento titulo={`Retrato de ${sel.nome}`} imagem={sel.imagem} onmudar={(imagem) => oficina.mudarEntrada(sel.id, { imagem })} />
          <div class="botoes">
            <button type="button" class="mu-b mini pri" onclick={() => onabrirentrada(sel.id)}>Abrir a entrada</button>
            {#if foco !== sel.id}<button type="button" class="mu-b mini" onclick={() => verFamilia(sel.id)}>Ver a família</button>{/if}
            {#if f.filiacoes.some((x) => x.pai === sel.id)}<button type="button" class="mu-b mini" onclick={() => recolher(sel.id)}>{recolhidos.has(sel.id) ? 'Mostrar descendentes' : 'Recolher descendentes'}</button>{/if}
          </div>
          <span class="mu-rotulo">Acrescentar</span>
          <div class="botoes">
            <button type="button" class="mu-b mini" onclick={() => iniciar('pai', sel.id)}><Plus size={12} /> Pai ou mãe</button>
            <button type="button" class="mu-b mini" onclick={() => iniciar('filho', sel.id)}><Plus size={12} /> Filho</button>
            <button type="button" class="mu-b mini" onclick={() => iniciar('par', sel.id)}><Plus size={12} /> Par</button>
            <button type="button" class="mu-b mini" onclick={() => iniciar('irmao', sel.id)}><Plus size={12} /> Irmão</button>
            <button type="button" class="mu-b mini" onclick={() => iniciar('parente', sel.id)}><Plus size={12} /> Outro parente</button>
          </div>
        </div>
        {#if lacos.length}
          <section aria-label="Laços de família">
            <h4>Família</h4>
            <ul>
              {#each lacos as p (p.rel.id + p.dono.id)}
                <li class:secreto={p.rel.mestre}>
                  <span class="mu-rotulo">{p.rotulo}</span>
                  <button type="button" class="outro" onclick={() => { selecionar(p.outro.id); quadro?.centrar(p.outro.id, false); }}>{p.outro.nome}</button>
                  <button type="button" class="mu-b ico mini solto" aria-pressed={!!p.rel.mestre} aria-label={`Só o mestre sabe: ${p.rotulo} ${p.outro.nome}`} title={p.rel.mestre ? 'Só o mestre sabe (clique para mostrar)' : 'Marcar como segredo do mestre'} onclick={() => segredoDoLaco(p, !p.rel.mestre)}>{#if p.rel.mestre}<Lock size={12} />{:else}<LockOpen size={12} />{/if}</button>
                  <button type="button" class="mu-b ico mini solto" aria-label={`Desfazer a ligação: ${p.rotulo} ${p.outro.nome}`} title="Tirar a ligação" onclick={() => tirarLaco(p)}><X size={12} /></button>
                </li>
              {/each}
            </ul>
          </section>
        {/if}
        <section aria-label="Nascimento e morte">
          <h4>Nascimento e morte</h4>
          {#key sel.id}
            <CampoData cal={oficina.calendario} simples="Nascimento" quando={sel.vida?.nascimento ? { ini: sel.vida.nascimento } : undefined} onmudar={(q) => datar(sel.id, 'nascimento', q.ini)} onlimpar={() => datar(sel.id, 'nascimento', undefined)} />
            <CampoData cal={oficina.calendario} simples="Morte" quando={sel.vida?.morte ? { ini: sel.vida.morte } : undefined} onmudar={(q) => datar(sel.id, 'morte', q.ini)} onlimpar={() => datar(sel.id, 'morte', undefined)} />
          {/key}
        </section>
        <section aria-label="Casa">
          <h4>Casa{casa ? `: ${casa.nome}` : ''}</h4>
          {#if casa}
            <div class="cores">
              {#each CORES_ETIQUETA as cor, i (cor)}
                <button type="button" class="cor" style:background={cor} aria-label={`Cor ${i + 1} da casa`} aria-pressed={corDaCasa(oficina.meta, casa) === cor} onclick={() => oficina.mudarEntrada(casa.id, { campos: { ...casa.campos, corCasa: String(i) } })}></button>
              {/each}
            </div>
            <p class="mu-rotulo">O brasão é a imagem da organização.</p>
          {:else}
            <p class="mu-rotulo">Sem casa. Preencha “Facção” na entrada para dar cor e brasão.</p>
          {/if}
        </section>
        <label class="marca"><input type="checkbox" checked={!!sel.soMestre} onchange={(e) => oficina.mudarEntrada(sel.id, { soMestre: e.currentTarget.checked ? true : undefined })} /> Personagem secreto (não vai no mundo dado a um amigo)</label>
      {:else}
        <p class="mu-rotulo">Clique numa pessoa. O + dela acrescenta pais, filhos, pares e irmãos. Dois cliques abrem a entrada.</p>
        <ul class="legenda" aria-label="Legenda">
          <li><svg width="34" height="8" aria-hidden="true"><line x1="0" y1="4" x2="34" y2="4" /></svg> sangue ou casamento</li>
          <li><svg width="34" height="8" aria-hidden="true"><line x1="0" y1="4" x2="34" y2="4" stroke-dasharray="7 5" /></svg> adoção</li>
          <li><svg width="34" height="8" aria-hidden="true"><line x1="0" y1="4" x2="34" y2="4" stroke-dasharray="10 4 2 4" /></svg> ex-casados</li>
          <li><svg width="34" height="8" aria-hidden="true"><line x1="0" y1="4" x2="34" y2="4" stroke-dasharray="2 4" /></svg> noivos, irmãos, outros</li>
          <li><span class="interrogacao">?</span> o outro pai ou mãe não se sabe</li>
        </ul>
      {/if}
    </aside>
  </div>
</div>
{#if buscando}<BuscarDaBiblioteca {oficina} aceita={['entrada']} fora={naoGente} confirmar={add ? 'Pôr na árvore' : 'Ver a família'} onescolher={achou} onfechar={() => (buscando = false)} />{/if}

<style>
  .genealogia { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .topo-gen { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 10px; border-bottom: 1px solid var(--borda); }
  .topo-gen > :global(.esc) { flex: 0 1 210px; }
  .folga { flex: 1; }
  .marca { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .baixar { position: relative; }
  .menu { position: absolute; z-index: 30; display: flex; flex-direction: column; padding: 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  .menu button { padding: 7px 10px; border: 0; border-radius: var(--raio-xs); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; white-space: nowrap; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .baixar .menu { right: 0; top: calc(100% + 4px); }
  .volta { margin: 0; padding: 6px 12px; color: var(--erro); font-size: 13px; border-bottom: 1px solid var(--borda); }
  .meio { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 264px; }
  .principal { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .vazio { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 16px 20px; width: min(360px, 90%); text-align: center; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  .vazio p { margin: 0; }
  aside { display: flex; flex-direction: column; gap: 12px; min-height: 0; overflow-y: auto; padding: 10px; border-left: 1px solid var(--borda); background: var(--painel); }
  .bloco { display: flex; flex-direction: column; gap: 7px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); }
  .bloco.secreto { border: 1px dashed var(--aviso); background: color-mix(in srgb, var(--aviso) 9%, transparent); }
  h3 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; overflow-wrap: anywhere; }
  h4 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 13.5px; }
  p { margin: 0; }
  .titulo { display: flex; align-items: center; gap: 8px; }
  .titulo h3 { flex: 1; min-width: 0; }
  .buscar { margin-top: 5px; align-self: flex-start; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .campo { display: flex; flex-direction: column; gap: 2px; }
  .campo select { width: 100%; }
  .campo > :global(.esc) { flex: none; }
  .falha { font-size: 12.5px; color: var(--erro); }
  section { display: flex; flex-direction: column; gap: 6px; }
  section ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  section li { display: flex; align-items: center; gap: 4px; padding: 2px 4px; border: 1px solid transparent; border-radius: var(--raio-p); }
  section li.secreto { border: 1px dashed var(--aviso); }
  section li .mu-rotulo { flex: none; max-width: 92px; }
  .outro { flex: 1; min-width: 0; padding: 2px; border: 0; background: none; color: var(--texto); font: inherit; font-size: 13px; font-weight: 600; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .cores { display: flex; flex-wrap: wrap; gap: 6px; }
  .cor { width: 20px; height: 20px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-circ); cursor: pointer; }
  .cor[aria-pressed='true'] { outline: 2px solid var(--texto); outline-offset: 1px; }
  .legenda { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--muted); }
  .legenda li { display: flex; align-items: center; gap: 8px; }
  .legenda line { stroke: var(--borda-forte); stroke-width: 1.5; }
  .interrogacao { display: inline-flex; align-items: center; justify-content: center; width: 34px; font-weight: 700; }
</style>
