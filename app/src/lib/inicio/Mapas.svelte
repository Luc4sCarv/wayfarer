<script lang="ts">
  import { daParaFiltrar, filtrarImagem } from '../filtro/filtro';
  // "Mapas e recursos": a galeria do app, com várias pastas principais (a Biblioteca em %APPDATA%\app.wayfarer.vtt\biblioteca\ e as
  // criadas pelo usuário em ...\galerias\<nome>\), cada uma com subpastas reais. Árvore estilo VS Code, botão direito completo e atalhos
  // (F2, Del, Ctrl+X/C/V).
  // Árvore lateral recolhível + trilha + busca em todas as pastas; seleção múltipla; mover por arrasto (pointer events);
  // imagens e PDFs. O disco é a fonte da verdade: a tela relê ao abrir, ao voltar o foco para a janela e em "Atualizar".
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { ChevronDown, ChevronLeft, ChevronRight, ClipboardPaste, Copy, Ellipsis, FileText, Folder, FolderInput, FolderOpen, FolderPlus, ImagePlus, Link2, PanelLeftClose, PanelLeftOpen, Pencil, RefreshCw, Scissors, Search, Trash2, Upload, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { arquivosDisponivel, extensaoDaBiblioteca, formatarTamanho, tamanhoArquivo, urlBiblioteca } from '../arquivos';
  import {
    abrirNoExplorer, acharNo, atualizarReferencias, buscarItens, caminhoParaCopiar, colar, contarDentro, criarPasta, criarPrincipal, ehPrincipal, estaDentro,
    excluirItem, excluirPasta, lerTudo, moverItem, moverPasta, nomeDaPasta, pastaPai, pastasPlanas, podeColar, podeMoverPara, raizDe, referenciasDe, relPasta,
    renomearItem, renomearPasta, revelarNoExplorer, salvarItem, salvarItemDeCaminho, separarCaminho, trilha, usosDe, type AreaTransferencia, type Item, type NoPasta,
  } from '../biblioteca';
  import { acaoDaTecla, entradasDoMenu, type AcaoMenu, type AlvoMenu } from '../galeriaMenu';
  import { separarExtensao } from '../arquivos';
  import type { Campanha } from '../campanhas';
  import VisorPdf from './VisorPdf.svelte';

  import { carregarDiarios, salvarDiarios, seguirImagem } from '../diario/modelo';
  import { seguirImagemNosMundos } from '../mundo/galeria';
  import { seguirArquivoNasMesas } from '../mesa/envios';

  let { campanhas = [], avatar = '', onrefs }: {
    /** capas das campanhas e foto do perfil apontam para a biblioteca: ao mover/renomear/apagar, o app as acompanha */
    campanhas?: Campanha[];
    avatar?: string;
    onrefs?: (campanhas: Campanha[], avatar: string | undefined) => void;
    urlArte?: (rel: string) => string;
  } = $props();

  // No app é o disco; num navegador (desenvolvimento/testes) a biblioteca vive na memória da sessão. Sem janela (SSR): aviso.
  const disponivel = typeof window !== 'undefined';
  const noApp = arquivosDisponivel();

  let raiz: NoPasta = $state.raw({ nome: 'Biblioteca', pasta: '', filhos: [], itens: 0, total: 0 });
  let todos: Item[] = $state.raw([]);
  let atual = $state('');
  let expandidas = $state<Record<string, boolean>>({ '': true });
  let arvoreAberta = $state(true);
  let busca = $state('');
  let carregando = $state(true);
  let erro = $state('');
  let aviso = $state('');
  let arrastandoSO = $state(false);
  let entrada: HTMLInputElement | undefined = $state();

  let selecao = $state.raw(new Set<string>());
  let criando = $state(false);
  let nomeNova = $state('');
  let renomeando: string | null = $state(null);
  let nomeEdit = $state('');
  let menu: string | null = $state(null);
  let mover: { pastas: string[]; itens: string[] } | null = $state(null);
  let excluir: { pastas: string[]; itens: string[] } | null = $state(null);
  let visor: string | null = $state(null);
  let pdf: Item | null = $state(null);
  let focoChave: string | null = $state(null);
  let focoOnde: 'arvore' | 'grade' = $state('grade');
  let ctx: { x: number; y: number; alvo: AlvoMenu; chave?: string; pasta: string } | null = $state(null);
  let area: AreaTransferencia | null = $state.raw(null);
  let criandoPrincipal = $state(false);
  let nomePrincipal = $state('');
  let dims = $state('');
  let tamanho = $state('');

  const chaveP = (p: string) => `p:${p}`;
  const chaveI = (c: string) => `i:${c}`;

  async function agir(fn: () => Promise<void>) {
    erro = '';
    try {
      await fn();
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
    }
  }

  async function recarregar() {
    await agir(async () => {
      const t = await lerTudo();
      raiz = t.arvore;
      todos = t.itens;
      while (atual && !acharNo(raiz, atual)) atual = pastaPai(atual);
      const vivas = new Set<string>([...t.itens.map((i) => chaveI(i.caminho)), ...pastasPlanas(raiz).map((p) => chaveP(p.pasta))]);
      const mantidas = [...selecao].filter((k) => vivas.has(k));
      if (mantidas.length !== selecao.size) selecao = new Set(mantidas);
    });
    carregando = false;
  }

  const no = $derived(acharNo(raiz, atual) ?? raiz);
  const emBusca = $derived(busca.trim() !== '');
  const itensAqui = $derived(todos.filter((i) => i.pasta === atual));
  const achados = $derived(emBusca ? buscarItens(todos, busca) : []);
  const pastasAchadas = $derived(emBusca ? pastasPlanas(raiz).filter((p) => buscarItens([{ nome: p.nome, pasta: p.pasta, caminho: p.pasta, tipo: 'imagem' }], busca).length) : []);
  const itensVista = $derived(emBusca ? achados : itensAqui);
  const pastasVista = $derived(emBusca ? pastasAchadas.map((p) => acharNo(raiz, p.pasta)!).filter(Boolean) : no.filhos);
  const imagensVista = $derived(itensVista.filter((i) => i.tipo === 'imagem' || i.tipo === 'video'));
  const caminhoTrilha = $derived(trilha(atual));
  const totalSel = $derived(selecao.size);

  function irPara(pasta: string) {
    atual = pasta;
    focoChave = chaveP(pasta);
    focoOnde = 'arvore';
    busca = '';
    menu = null;
    ctx = null;
    for (let p = pastaPai(pasta); p; p = pastaPai(p)) expandidas[p] = true;
  }

  // ---- seleção ----
  function alternarSel(chave: string) {
    const n = new Set(selecao);
    if (n.has(chave)) n.delete(chave);
    else n.add(chave);
    selecao = n;
  }
  const limparSel = () => (selecao = new Set());
  function selecionados() {
    const ps = [...selecao].filter((k) => k.startsWith('p:')).map((k) => k.slice(2));
    const is = [...selecao].filter((k) => k.startsWith('i:')).map((k) => k.slice(2));
    return { pastas: ps, itens: is };
  }

  // ---- referências (capas, foto do perfil) ----
  type Dono = { campanhas: Campanha[]; avatar?: string };
  let dono: Dono = { campanhas: [], avatar: undefined };
  let mudouRefs = false;
  const iniciarRefs = () => { dono = { campanhas: [...campanhas], avatar: avatar || undefined }; mudouRefs = false; };
  function acompanhar(de: string, para: string | null) {
    seguirArquivoNasMesas(de, para);
    const dj = seguirImagem(carregarDiarios(), de, para);
    if (dj.mudou) salvarDiarios(dj.diarios);
    void seguirImagemNosMundos(de, para).catch((e) => (aviso = `A imagem mudou, mas não deu para atualizar os mundos: ${e instanceof Error ? e.message : e}`));
    const r = atualizarReferencias(dono, de, para);
    dono = { campanhas: r.campanhas, avatar: r.avatar };
    if (r.mudou) mudouRefs = true;
  }
  const fecharRefs = () => { if (mudouRefs) onrefs?.(dono.campanhas, dono.avatar); mudouRefs = false; };
  const referencias = $derived(referenciasDe(campanhas, avatar || undefined));

  // ---- envio ----
  async function enviarArquivos(arquivos: File[]) {
    const validos = arquivos.filter((f) => extensaoDaBiblioteca(f.name));
    await agir(async () => {
      for (const f of validos) await salvarItem(atual, f.name, new Uint8Array(await f.arrayBuffer()));
    });
    resumoEnvio(validos.length, arquivos.length - validos.length);
    await recarregar();
  }
  async function enviarCaminhos(caminhos: string[]) {
    const validos = caminhos.filter((p) => extensaoDaBiblioteca(p));
    await agir(async () => {
      for (const p of validos) await salvarItemDeCaminho(atual, p);
    });
    resumoEnvio(validos.length, caminhos.length - validos.length);
    await recarregar();
  }
  function resumoEnvio(ok: number, ignorados: number) {
    aviso = `${ok} ${ok === 1 ? 'arquivo enviado' : 'arquivos enviados'}${ignorados ? `; ${ignorados} ignorado(s) (formato não suportado)` : ''}.`;
  }
  function aoEscolher(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const lista = [...(el.files ?? [])];
    el.value = '';
    if (lista.length) void enviarArquivos(lista);
  }

  onMount(() => {
    if (!disponivel) return;
    void recarregar();
    const aoFocar = () => void recarregar();
    window.addEventListener('focus', aoFocar);
    let parar: (() => void) | undefined;
    let vivo = true;
    if (noApp) {
      // No Tauri, o drop de arquivos do SO chega como evento da janela (com caminhos), não como evento HTML.
      void import('@tauri-apps/api/webview').then(async ({ getCurrentWebview }) => {
        const un = await getCurrentWebview().onDragDropEvent((ev) => {
          const p = ev.payload;
          if (p.type === 'enter' || p.type === 'over') arrastandoSO = true;
          else if (p.type === 'leave') arrastandoSO = false;
          else if (p.type === 'drop') {
            arrastandoSO = false;
            if (p.paths.length) void enviarCaminhos(p.paths);
          }
        });
        if (vivo) parar = un;
        else un();
      });
    }
    return () => {
      vivo = false;
      window.removeEventListener('focus', aoFocar);
      parar?.();
    };
  });

  // ---- pastas ----
  async function confirmarNovaPasta(e: Event) {
    e.preventDefault();
    if (!nomeNova.trim()) {
      criando = false;
      return;
    }
    await agir(async () => {
      const nova = await criarPasta(atual, nomeNova);
      criando = false;
      nomeNova = '';
      expandidas[atual] = true;
      aviso = `Pasta "${nomeDaPasta(nova)}" criada.`;
    });
    await recarregar();
  }
  async function confirmarRenomear(e: Event) {
    e.preventDefault();
    const chave = renomeando;
    if (!chave) return;
    iniciarRefs();
    await agir(async () => {
      if (chave.startsWith('p:')) {
        const de = chave.slice(2);
        const nova = await renomearPasta(de, nomeEdit);
        acompanhar(relPasta(de), relPasta(nova));
        if (estaDentro(atual, de)) atual = nova + atual.slice(de.length);
        const exp: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(expandidas)) exp[estaDentro(k, de) ? nova + k.slice(de.length) : k] = v;
        expandidas = exp;
      } else {
        const de = chave.slice(2);
        const it = await renomearItem(de, nomeEdit);
        acompanhar(de, it.caminho);
      }
      renomeando = null;
    });
    fecharRefs();
    await recarregar();
  }

  // ---- mover ----
  async function executarMover(alvos: { pastas: string[]; itens: string[] }, destino: string) {
    const pastas = alvos.pastas.filter((p) => !alvos.pastas.some((o) => o !== p && estaDentro(p, o)));
    const itens = alvos.itens.filter((c) => !pastas.some((p) => estaDentro(separarCaminho(c).pasta, p)));
    const origens = [...pastas.map((p) => ({ tipo: 'pasta' as const, pasta: p })), ...itens.map((c) => ({ tipo: 'item' as const, pasta: separarCaminho(c).pasta }))];
    if (!origens.length || !podeMoverPara(origens, destino)) return;
    iniciarRefs();
    await agir(async () => {
      for (const p of pastas) {
        const nova = await moverPasta(p, destino);
        acompanhar(relPasta(p), relPasta(nova));
        if (estaDentro(atual, p)) atual = nova + atual.slice(p.length);
      }
      for (const c of itens) {
        const it = await moverItem(c, destino);
        acompanhar(c, it.caminho);
      }
      expandidas[destino] = true;
      aviso = `${origens.length} ${origens.length === 1 ? 'item movido' : 'itens movidos'} para "${destino ? nomeDaPasta(destino) : 'Biblioteca'}".`;
      limparSel();
    });
    fecharRefs();
    await recarregar();
  }
  async function moverEscolhido(destino: string) {
    const a = mover;
    mover = null;
    if (a) await executarMover(a, destino);
  }

  // ---- excluir ----
  const resumoExcluir = $derived.by(() => {
    if (!excluir) return null;
    let itens = excluir.itens.length;
    let subpastas = 0;
    for (const p of excluir.pastas) {
      const c = contarDentro(raiz, p);
      itens += c.itens;
      subpastas += c.pastas;
    }
    const caminhos = [...excluir.pastas.map((p) => relPasta(p)), ...excluir.itens];
    const usos = caminhos.flatMap((c) => usosDe(c, referencias));
    return { itens, subpastas, usos };
  });
  async function confirmarExcluir() {
    const a = excluir;
    excluir = null;
    if (!a) return;
    iniciarRefs();
    await agir(async () => {
      for (const c of a.itens) {
        await excluirItem(c);
        acompanhar(c, null);
      }
      for (const p of a.pastas) {
        await excluirPasta(p);
        acompanhar(relPasta(p), null);
        if (estaDentro(atual, p)) atual = pastaPai(p);
      }
      limparSel();
    });
    fecharRefs();
    await recarregar();
  }

  // ---- arrastar (pointer events, não o arrastar do HTML) ----
  let arrasto = $state<{ x: number; y: number; rotulo: string } | null>(null);
  let alvoSobre = $state<string | null>(null);
  let acabouDeArrastar = false;
  const LIMIAR = 6;

  function alvoDoPonto(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-alvo]');
    return el ? (el.dataset.alvo ?? '') : null;
  }
  function apertou(e: PointerEvent, chave: string) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.mais, input, .caixa')) return;
    focoChave = chave;
    focoOnde = 'grade';
    const x0 = e.clientX;
    const y0 = e.clientY;
    let movendo = false;
    const alvos = selecao.has(chave) ? selecionados() : chave.startsWith('p:') ? { pastas: [chave.slice(2)], itens: [] } : { pastas: [], itens: [chave.slice(2)] };
    const qtd = alvos.pastas.length + alvos.itens.length;
    const rotulo = qtd > 1 ? `${qtd} itens` : chave.startsWith('p:') ? nomeDaPasta(chave.slice(2)) : separarCaminho(chave.slice(2)).nome;
    const origens = [...alvos.pastas.map((p) => ({ tipo: 'pasta' as const, pasta: p })), ...alvos.itens.map((c) => ({ tipo: 'item' as const, pasta: separarCaminho(c).pasta }))];
    const mexer = (ev: PointerEvent) => {
      if (!movendo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < LIMIAR) return;
      movendo = true;
      acabouDeArrastar = true;
      menu = null;
      arrasto = { x: ev.clientX, y: ev.clientY, rotulo };
      const alvo = alvoDoPonto(ev.clientX, ev.clientY);
      alvoSobre = alvo !== null && podeMoverPara(origens, alvo) ? alvo : null;
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      const destino = movendo && ev.type === 'pointerup' ? alvoDoPonto(ev.clientX, ev.clientY) : null;
      arrasto = null;
      alvoSobre = null;
      if (movendo) setTimeout(() => (acabouDeArrastar = false), 0);
      if (destino !== null && podeMoverPara(origens, destino)) void executarMover(alvos, destino);
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }

  // ---- pastas principais ----
  async function confirmarPrincipal(e: Event) {
    e.preventDefault();
    if (!nomePrincipal.trim()) {
      criandoPrincipal = false;
      return;
    }
    let nova = '';
    await agir(async () => {
      nova = await criarPrincipal(nomePrincipal);
      criandoPrincipal = false;
      nomePrincipal = '';
      aviso = `Pasta principal "${nomeDaPasta(nova)}" criada.`;
    });
    await recarregar();
    if (nova) irPara(nova);
  }

  // ---- botão direito, atalhos e área de transferência ----
  function alvosDe(chave: string | null): { pastas: string[]; itens: string[] } | null {
    if (chave === null || selecao.has(chave)) return selecao.size ? selecionados() : null;
    return chave.startsWith('p:') ? { pastas: [chave.slice(2)], itens: [] } : { pastas: [], itens: [chave.slice(2)] };
  }
  const destinoDe = (chave: string | null) => (chave === null ? atual : chave.startsWith('p:') ? chave.slice(2) : separarCaminho(chave.slice(2)).pasta);

  function abrirMenu(e: MouseEvent, alvo: AlvoMenu, chave: string | null, pasta: string, onde: 'arvore' | 'grade') {
    e.preventDefault();
    e.stopPropagation();
    menu = null;
    if (chave) {
      focoChave = chave;
      focoOnde = onde;
    }
    ctx = { x: e.clientX, y: e.clientY, alvo, chave: chave ?? undefined, pasta };
  }
  const entradasCtx = $derived.by(() => {
    const c = ctx as { x: number; y: number; alvo: AlvoMenu; chave?: string; pasta: string } | null;
    if (!c) return [];
    return entradasDoMenu({
      alvo: c.alvo,
      biblioteca: c.chave === 'p:',
      principal: !!c.chave?.startsWith('p:') && c.chave !== 'p:' && ehPrincipal(c.chave.slice(2)),
      varios: !!c.chave && selecao.has(c.chave) && selecao.size > 1,
      podeColar: podeColar(area, c.pasta),
      noApp,
    });
  });
  const iconeDe: Partial<Record<AcaoMenu, typeof Folder>> = {
    abrir: FolderOpen, 'nova-pasta': FolderPlus, 'nova-principal': FolderPlus, enviar: Upload, revelar: FolderOpen, recortar: Scissors, copiar: Copy,
    colar: ClipboardPaste, renomear: Pencil, excluir: Trash2, 'copiar-caminho': Link2, atualizar: RefreshCw,
  };

  function pegarArea(modo: 'copiar' | 'recortar', alvos: { pastas: string[]; itens: string[] } | null) {
    if (!alvos) return;
    const pastas = alvos.pastas.filter((p) => !ehPrincipal(p));
    if (!pastas.length && !alvos.itens.length) {
      erro = 'As pastas principais não podem ser copiadas nem recortadas.';
      return;
    }
    erro = '';
    area = { modo, pastas, itens: alvos.itens };
    const n = pastas.length + alvos.itens.length;
    aviso = `${n} ${n === 1 ? 'item' : 'itens'} ${modo === 'copiar' ? 'copiado' + (n === 1 ? '' : 's') : 'recortado' + (n === 1 ? '' : 's')}. Escolha a pasta de destino e use Colar (Ctrl+V).`;
  }
  async function colarEm(destino: string) {
    const a = area;
    if (!a) return;
    if (!podeColar(a, destino)) {
      erro = a.modo === 'recortar' ? 'Esses itens já estão aqui (ou o destino fica dentro deles).' : 'Não dá para colar aqui.';
      return;
    }
    iniciarRefs();
    await agir(async () => {
      const mov = await colar(a, destino);
      for (const m of mov) if (!m.copia) acompanhar(m.de, m.para);
      expandidas[destino] = true;
      aviso = `${mov.length} ${mov.length === 1 ? 'item colado' : 'itens colados'} em "${destino ? nomeDaPasta(destino) : 'Biblioteca'}".`;
      if (a.modo === 'recortar') area = null;
      limparSel();
    });
    fecharRefs();
    await recarregar();
  }
  function iniciarRenomear(chave: string | null) {
    const k = chave ?? (selecao.size === 1 ? [...selecao][0] : null);
    if (!k) return;
    if (k === 'p:') {
      erro = 'A Biblioteca não pode ser renomeada.';
      return;
    }
    erro = '';
    renomeando = k;
    nomeEdit = k.startsWith('p:') ? nomeDaPasta(k.slice(2)) : separarExtensao(separarCaminho(k.slice(2)).nome).base;
  }
  function pedirExcluir(alvos: { pastas: string[]; itens: string[] } | null) {
    if (!alvos) return;
    const pastas = alvos.pastas.filter((p) => p !== '');
    if (!pastas.length && !alvos.itens.length) {
      erro = 'A Biblioteca não pode ser excluída.';
      return;
    }
    erro = '';
    excluir = { pastas, itens: alvos.itens };
  }
  async function executarAcao(acao: AcaoMenu, chave: string | null, pasta: string) {
    ctx = null;
    switch (acao) {
      case 'abrir':
        if (chave?.startsWith('p:')) irPara(chave.slice(2));
        else if (chave) {
          const it = todos.find((i) => i.caminho === chave.slice(2));
          if (it) abrirItem(it);
        }
        break;
      case 'nova-pasta':
        irPara(pasta);
        criando = true;
        nomeNova = '';
        break;
      case 'nova-principal':
        arvoreAberta = true;
        criandoPrincipal = true;
        nomePrincipal = '';
        break;
      case 'enviar':
        irPara(pasta);
        entrada?.click();
        break;
      case 'revelar':
        if (chave?.startsWith('i:')) await agir(() => revelarNoExplorer(chave.slice(2)));
        else await agir(() => abrirNoExplorer(pasta));
        break;
      case 'recortar':
      case 'copiar':
        pegarArea(acao, alvosDe(chave));
        break;
      case 'colar':
        await colarEm(pasta);
        break;
      case 'renomear':
        iniciarRenomear(chave);
        break;
      case 'excluir':
        pedirExcluir(alvosDe(chave));
        break;
      case 'copiar-caminho': {
        const rel = chave?.startsWith('i:') ? chave.slice(2) : relPasta(pasta);
        const txt = caminhoParaCopiar(rel);
        try {
          await navigator.clipboard.writeText(txt);
          aviso = 'Caminho copiado.';
        } catch {
          erro = `Não consegui copiar. Caminho: ${txt}`;
        }
        break;
      }
      case 'atualizar':
        await recarregar();
        break;
    }
  }
  function teclaDaGaleria(e: KeyboardEvent): boolean {
    if (!disponivel || pdf || visor || mover || excluir || criando || criandoPrincipal || renomeando) return false;
    if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
    const acao = acaoDaTecla(e);
    if (!acao) return false;
    if ((acao === 'copiar' || acao === 'recortar') && window.getSelection()?.toString()) return false;
    const chave = selecao.size ? null : focoChave;
    if (chave === null && !selecao.size && acao !== 'colar') return false;
    e.preventDefault();
    void executarAcao(acao, chave, destinoDe(chave));
    return true;
  }

  /** a cópia filtrada vai para a pasta Filtros; o original fica */
  async function filtrar(caminho: string) {
    const nova = await filtrarImagem(caminho);
    if (!nova) return;
    await recarregar();
    irPara(separarCaminho(nova).pasta);
    aviso = `"${separarCaminho(nova).nome}" guardada na pasta Filtros. O original não mudou.`;
  }

  // ---- abrir ----
  function abrirItem(it: Item) {
    if (it.tipo === 'pdf') pdf = it;
    else visor = it.caminho;
  }
  function clicouPasta(e: MouseEvent, pasta: string) {
    if (acabouDeArrastar) return;
    focoChave = chaveP(pasta);
    focoOnde = 'grade';
    if (e.ctrlKey || e.shiftKey || e.metaKey || totalSel > 0) alternarSel(chaveP(pasta));
    else irPara(pasta);
  }
  function clicouItem(e: MouseEvent, it: Item) {
    if (acabouDeArrastar) return;
    if (e.ctrlKey || e.shiftKey || e.metaKey || totalSel > 0) alternarSel(chaveI(it.caminho));
    else abrirItem(it);
  }

  // ---- visualização ampliada de imagens ----
  const imagemVisor = $derived(visor ? (imagensVista.find((i) => i.caminho === visor) ?? null) : null);
  $effect(() => {
    const im = imagemVisor;
    dims = '';
    tamanho = '';
    if (!im) return;
    let vivo = true;
    void tamanhoArquivo(im.caminho).then((b) => vivo && (tamanho = formatarTamanho(b))).catch(() => {});
    return () => (vivo = false);
  });
  function navegar(d: number) {
    if (!visor || imagensVista.length === 0) return;
    const i = imagensVista.findIndex((x) => x.caminho === visor);
    visor = imagensVista[(i + d + imagensVista.length) % imagensVista.length].caminho;
  }
  function teclas(e: KeyboardEvent) {
    if (e.key === 'Escape' && ctx) {
      ctx = null;
      return;
    }
    if (teclaDaGaleria(e)) return;
    if (e.key === 'Escape' && !pdf && !visor && !mover && !excluir && totalSel > 0 && !(e.target as HTMLElement)?.closest?.('input')) limparSel();
    if (!visor) return;
    if (e.key === 'Escape') visor = null;
    else if (e.key === 'ArrowLeft') navegar(-1);
    else if (e.key === 'ArrowRight') navegar(1);
  }
</script>

<svelte:window onclick={() => { menu = null; ctx = null; }} oncontextmenu={() => (ctx = null)} onkeydown={teclas} />

<h1>Mapas e recursos</h1>
<p class="sub">Sua biblioteca de imagens e PDFs: mapas, tokens, retratos, livros. Organize em pastas e subpastas, arrastando.</p>

{#snippet arvoreNo(n: NoPasta, nivel: number, principal = false)}
  <li role="none" class:principal>
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div class="linha" class:ativa={n.pasta === atual && !emBusca} class:alvo={alvoSobre === n.pasta} class:foco={focoChave === chaveP(n.pasta)} data-alvo={n.pasta} data-no={n.nome} style="padding-left:{6 + nivel * 14}px" role="treeitem" aria-selected={n.pasta === atual} aria-expanded={n.filhos.length ? !!expandidas[n.pasta] : undefined} oncontextmenu={(e) => abrirMenu(e, 'pasta', chaveP(n.pasta), n.pasta, 'arvore')}>
      {#if n.filhos.length}
        <button type="button" class="seta-no" aria-label="{expandidas[n.pasta] ? 'Recolher' : 'Expandir'} {n.nome}" onclick={() => (expandidas[n.pasta] = !expandidas[n.pasta])}>
          {#if expandidas[n.pasta]}<ChevronDown size={14} />{:else}<ChevronRight size={14} />{/if}
        </button>
      {:else}<span class="seta-no vazia"></span>{/if}
      {#if renomeando === chaveP(n.pasta) && focoOnde === 'arvore'}
        <form class="inline" onsubmit={confirmarRenomear}>
          <!-- svelte-ignore a11y_autofocus -->
          <input bind:value={nomeEdit} maxlength="60" aria-label="Novo nome" autofocus onfocus={(e) => e.currentTarget.select()} onblur={() => (renomeando = null)} onkeydown={(e) => e.key === 'Escape' && (renomeando = null)} />
        </form>
      {:else}
        <button type="button" class="no-nome" onclick={() => irPara(n.pasta)} title={n.nome}>
          {#if n.pasta === atual && !emBusca}<FolderOpen size={14} />{:else}<Folder size={14} />{/if}
          <span class="nome">{n.nome}</span><span class="qtd">{n.total}</span>
        </button>
      {/if}
    </div>
    {#if n.filhos.length && expandidas[n.pasta]}
      <ul role="group">{#each n.filhos as f (f.pasta)}{@render arvoreNo(f, nivel + 1)}{/each}</ul>
    {/if}
  </li>
{/snippet}

{#snippet opcoes(chave: string, rotuloMenu: string)}
  <span class="menu-wrap" role="presentation" onclick={(e) => e.stopPropagation()}>
    <button type="button" class="mais" aria-label="Opções de {rotuloMenu}" onclick={() => (menu = menu === chave ? null : chave)}><Ellipsis size={15} /></button>
    {#if menu === chave}
      <div class="menu" role="menu" tabindex="-1" onkeydown={() => {}} transition:fade={{ duration: dur(120) }}>
        <button type="button" onclick={() => { focoOnde = 'grade'; renomeando = chave; nomeEdit = chave.startsWith('p:') ? nomeDaPasta(chave.slice(2)) : separarExtensao(separarCaminho(chave.slice(2)).nome).base; menu = null; }}>Renomear</button>
        {#if chave.startsWith('i:') && daParaFiltrar(chave.slice(2))}<button type="button" onclick={() => { const c = chave.slice(2); menu = null; void filtrar(c); }}>Filtros…</button>{/if}
        <button type="button" onclick={() => { mover = chave.startsWith('p:') ? { pastas: [chave.slice(2)], itens: [] } : { pastas: [], itens: [chave.slice(2)] }; menu = null; }}>Mover para…</button>
        {#if chave.startsWith('p:')}
          <button type="button" onclick={() => { const p = chave.slice(2); menu = null; void agir(() => abrirNoExplorer(p)); }}>Abrir no Explorer</button>
        {/if}
        <button type="button" class="perigo" onclick={() => { excluir = chave.startsWith('p:') ? { pastas: [chave.slice(2)], itens: [] } : { pastas: [], itens: [chave.slice(2)] }; menu = null; }}>Excluir</button>
      </div>
    {/if}
  </span>
{/snippet}

{#if !disponivel}
  <div class="indisp">Disponível só no aplicativo</div>
{:else}
  <input bind:this={entrada} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/webm,video/mp4,.webm,.mp4,application/pdf,.pdf" hidden aria-label="Escolher arquivos para a biblioteca" onchange={aoEscolher} />
  {#if !noApp}<p class="aviso-nav">Modo navegador: a biblioteca vive só na memória desta sessão.</p>{/if}
  {#if erro}<p class="erro" role="alert">{erro}</p>{/if}

  <div class="layout" class:sem-arvore={!arvoreAberta}>
    {#if arvoreAberta}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <aside class="arvore" aria-label="Pastas" oncontextmenu={(e) => abrirMenu(e, 'arvore-vazia', null, '', 'arvore')}>
        <div class="arv-topo">
          <span>Pastas</span>
          <button type="button" class="icone mini" aria-label="Nova pasta principal" title="Nova pasta principal" onclick={() => { criandoPrincipal = true; nomePrincipal = ''; }}><FolderPlus size={14} /></button>
        </div>
        {#if criandoPrincipal}
          <form class="inline pri-form" onsubmit={confirmarPrincipal}>
            <!-- svelte-ignore a11y_autofocus -->
            <input bind:value={nomePrincipal} maxlength="60" placeholder="Nome da pasta principal" aria-label="Nome da nova pasta principal" autofocus onblur={() => !nomePrincipal.trim() && (criandoPrincipal = false)} onkeydown={(e) => e.key === 'Escape' && (criandoPrincipal = false)} />
          </form>
        {/if}
        <ul role="tree" class="arv">
          {@render arvoreNo(raiz, 0)}
          {#each raiz.extras ?? [] as ex (ex.pasta)}{@render arvoreNo(ex, 0, true)}{/each}
        </ul>
      </aside>
    {/if}

    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <section class="galeria" class:arrastando={arrastandoSO} aria-label="Conteúdo da pasta" oncontextmenu={(e) => abrirMenu(e, 'vazio', null, atual, 'grade')}>
      <div class="barra">
        <button type="button" class="icone" aria-label={arvoreAberta ? 'Recolher árvore de pastas' : 'Mostrar árvore de pastas'} aria-pressed={arvoreAberta} onclick={() => (arvoreAberta = !arvoreAberta)}>
          {#if arvoreAberta}<PanelLeftClose size={16} />{:else}<PanelLeftOpen size={16} />{/if}
        </button>
        <nav class="trilha" aria-label="Caminho">
          {#if raizDe(atual) === ''}<button type="button" class="mig" class:alvo={alvoSobre === ''} data-alvo="" onclick={() => irPara('')}>Biblioteca</button>{/if}
          {#each caminhoTrilha as t, i (t.pasta)}
            {#if i > 0 || raizDe(atual) === ''}<ChevronRight size={13} />{/if}
            <button type="button" class="mig" class:alvo={alvoSobre === t.pasta} data-alvo={t.pasta} aria-current={t.pasta === atual ? 'page' : undefined} onclick={() => irPara(t.pasta)}>{t.nome}</button>
          {/each}
        </nav>
        <label class="busca"><Search size={14} /><input type="search" placeholder="Buscar em todas as pastas..." aria-label="Buscar na biblioteca" bind:value={busca} /></label>
      </div>
      <div class="barra acoes">
        {#if criando}
          <form class="inline" onsubmit={confirmarNovaPasta}>
            <!-- svelte-ignore a11y_autofocus -->
            <input bind:value={nomeNova} maxlength="60" placeholder="Nome da pasta" aria-label="Nome da nova pasta" autofocus onblur={() => !nomeNova.trim() && (criando = false)} onkeydown={(e) => e.key === 'Escape' && (criando = false)} />
          </form>
        {:else}
          <button type="button" class="sec" onclick={() => { criando = true; nomeNova = ''; }}><FolderPlus size={14} /> Nova pasta</button>
        {/if}
        <button type="button" class="pri" onclick={() => entrada?.click()}><Upload size={14} /> Enviar arquivos</button>
        {#if noApp}<button type="button" class="sec" onclick={() => agir(() => abrirNoExplorer(atual))} title="Abrir esta pasta no Explorer do Windows"><FolderOpen size={14} /> Abrir no Explorer</button>{/if}
        <button type="button" class="sec" onclick={recarregar} title="Reler as pastas do disco"><RefreshCw size={14} /> Atualizar</button>
        <span class="contagem">{emBusca ? `${itensVista.length + pastasVista.length} resultado(s)` : `${pastasVista.length} ${pastasVista.length === 1 ? 'pasta' : 'pastas'} · ${itensVista.length} ${itensVista.length === 1 ? 'arquivo' : 'arquivos'}`}</span>
      </div>

      {#if totalSel > 0}
        <div class="selecao" role="toolbar" aria-label="Itens selecionados">
          <strong>{totalSel} {totalSel === 1 ? 'selecionado' : 'selecionados'}</strong>
          <button type="button" class="sec" onclick={() => (mover = selecionados())}><FolderInput size={14} /> Mover para…</button>
          <button type="button" class="sec perigo-txt" onclick={() => (excluir = selecionados())}>Excluir</button>
          <button type="button" class="sec" onclick={limparSel}>Limpar</button>
          <span class="dica-sel">Arraste qualquer um deles para uma pasta (aqui, na árvore ou na trilha).</span>
        </div>
      {/if}
      {#if aviso}<p class="aviso">{aviso}</p>{/if}

      {#if carregando}
        <p class="vazio-txt">Carregando…</p>
      {:else if pastasVista.length === 0 && itensVista.length === 0}
        <div class="vazio">
          <ImagePlus size={28} />
          {#if emBusca}
            <p>Nada encontrado para "{busca}".</p>
          {:else}
            <p>{atual ? `A pasta "${nomeDaPasta(atual)}" está vazia.` : 'A biblioteca está vazia.'}</p>
            <p class="dica">Crie uma pasta, arraste arquivos do computador para cá ou use o botão. Formatos: png, jpg, webp, gif e pdf.</p>
            <button type="button" class="pri" onclick={() => entrada?.click()}><Upload size={14} /> Enviar arquivos</button>
          {/if}
        </div>
      {:else}
        <div class="grade">
          {#each pastasVista as p (p.pasta)}
            {@const chave = chaveP(p.pasta)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="card pasta" class:sel={selecao.has(chave)} class:foco={focoChave === chave} class:alvo={alvoSobre === p.pasta} data-alvo={p.pasta} data-tipo="pasta" data-nome={p.nome} oncontextmenu={(e) => abrirMenu(e, 'pasta', chave, p.pasta, 'grade')}>
              <button type="button" class="corpo" aria-label="Abrir pasta {p.nome}" onpointerdown={(e) => apertou(e, chave)} onclick={(e) => clicouPasta(e, p.pasta)}>
                <span class="icone-grande"><Folder size={44} strokeWidth={1.4} /></span>
              </button>
              <button type="button" class="caixa" class:vis={totalSel > 0} aria-label="Selecionar {p.nome}" aria-pressed={selecao.has(chave)} onclick={() => alternarSel(chave)}>{selecao.has(chave) ? '✓' : ''}</button>
              <span class="img-menu">{@render opcoes(chave, p.nome)}</span>
              {#if renomeando === chave && focoOnde === 'grade'}
                <form class="inline" onsubmit={confirmarRenomear}>
                  <!-- svelte-ignore a11y_autofocus -->
                  <input bind:value={nomeEdit} maxlength="60" aria-label="Novo nome" autofocus onblur={() => (renomeando = null)} onkeydown={(e) => e.key === 'Escape' && (renomeando = null)} />
                </form>
              {:else}
                <div class="legenda"><span class="n" title={p.nome}>{p.nome}</span><span class="q">{p.total} {p.total === 1 ? 'item' : 'itens'}{emBusca && p.pasta !== p.nome ? ` · ${pastaPai(p.pasta)}` : ''}</span></div>
              {/if}
            </div>
          {/each}
          {#each itensVista as it (it.caminho)}
            {@const chave = chaveI(it.caminho)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="card item" class:sel={selecao.has(chave)} class:foco={focoChave === chave} data-tipo={it.tipo} data-nome={it.nome} oncontextmenu={(e) => abrirMenu(e, 'item', chave, it.pasta, 'grade')}>
              <button type="button" class="corpo" aria-label="{it.tipo === 'pdf' ? 'Abrir PDF' : 'Ampliar'} {it.nome}" onpointerdown={(e) => apertou(e, chave)} onclick={(e) => clicouItem(e, it)}>
                {#if it.tipo === 'pdf'}
                  <span class="icone-grande pdf"><FileText size={42} strokeWidth={1.4} /><b>PDF</b></span>
                {:else if it.tipo === 'video'}
                  <video src={urlBiblioteca(it.caminho)} muted preload="metadata" playsinline aria-hidden="true" draggable="false"></video>
                {:else}
                  <img src={urlBiblioteca(it.caminho)} alt="" loading="lazy" decoding="async" draggable="false" />
                {/if}
              </button>
              <button type="button" class="caixa" class:vis={totalSel > 0} aria-label="Selecionar {it.nome}" aria-pressed={selecao.has(chave)} onclick={() => alternarSel(chave)}>{selecao.has(chave) ? '✓' : ''}</button>
              <span class="img-menu">{@render opcoes(chave, it.nome)}</span>
              {#if renomeando === chave && focoOnde === 'grade'}
                <form class="inline" onsubmit={confirmarRenomear}>
                  <!-- svelte-ignore a11y_autofocus -->
                  <input bind:value={nomeEdit} maxlength="80" aria-label="Novo nome" autofocus onblur={() => (renomeando = null)} onkeydown={(e) => e.key === 'Escape' && (renomeando = null)} />
                </form>
              {:else}
                <div class="legenda"><span class="n" title={it.nome}>{it.nome}</span>{#if emBusca}<span class="q">{it.pasta ? it.pasta.replace(/^@/, '') : 'Biblioteca'}</span>{/if}</div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
      {#if arrastandoSO}<div class="soltar">Solte para enviar para "{atual ? nomeDaPasta(atual) : 'Biblioteca'}"</div>{/if}
    </section>
  </div>
{/if}

{#if ctx}
  <div class="menu-ctx" role="menu" tabindex="-1" aria-label="Ações" style="left:{Math.max(4, Math.min(ctx.x, (typeof window === 'undefined' ? 9999 : window.innerWidth) - 232))}px; top:{Math.max(4, Math.min(ctx.y, (typeof window === 'undefined' ? 9999 : window.innerHeight) - (entradasCtx.length * 32 + 16)))}px" onclick={(e) => e.stopPropagation()} onkeydown={() => {}} oncontextmenu={(e) => e.preventDefault()} transition:fade={{ duration: dur(100) }}>
    {#each entradasCtx as en, i (i)}
      {#if en.acao}
        {@const Icone = iconeDe[en.acao]}
        <button type="button" role="menuitem" class:perigo={en.perigo} disabled={en.desabilitado} data-acao={en.acao} onclick={() => ctx && executarAcao(en.acao!, ctx.chave ?? null, ctx.pasta)}>
          {#if Icone}<Icone size={14} />{/if}<span class="rot">{en.rotulo}</span>{#if en.atalho}<kbd>{en.atalho}</kbd>{/if}
        </button>
      {:else}<hr />{/if}
    {/each}
  </div>
{/if}

{#if arrasto}
  <div class="fantasma" style="left:{arrasto.x + 12}px; top:{arrasto.y + 12}px" aria-hidden="true">{arrasto.rotulo}</div>
{/if}

{#if mover}
  {@const alvos = mover}
  {@const origens = [...alvos.pastas.map((p) => ({ tipo: 'pasta' as const, pasta: p })), ...alvos.itens.map((c) => ({ tipo: 'item' as const, pasta: separarCaminho(c).pasta }))]}
  <div class="fundo" transition:fade|global={{ duration: dur(140) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && (mover = null)}>
    <div class="dialogo" transition:scale|global={{ duration: dur(160), start: 0.97 }} role="dialog" aria-modal="true" aria-label="Mover para uma pasta">
      <h3>Mover para…</h3>
      <div class="destinos">
        <button type="button" disabled={!podeMoverPara(origens, '')} onclick={() => moverEscolhido('')}><Folder size={14} /> Biblioteca</button>
        {#each pastasPlanas(raiz) as p (p.pasta)}
          <button type="button" class:sep-principal={p.principal} style="padding-left:{12 + (p.principal ? 0 : p.grupo === 'Biblioteca' ? p.nivel + 1 : p.nivel) * 16}px" disabled={!podeMoverPara(origens, p.pasta)} onclick={() => moverEscolhido(p.pasta)}><Folder size={14} /> {p.nome}</button>
        {/each}
      </div>
      <div class="dlg-acoes"><button type="button" class="sec" onclick={() => (mover = null)}>Cancelar</button></div>
    </div>
  </div>
{/if}

{#if excluir && resumoExcluir}
  <div class="fundo" transition:fade|global={{ duration: dur(140) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && (excluir = null)}>
    <div class="dialogo" transition:scale|global={{ duration: dur(160), start: 0.97 }} role="alertdialog" aria-modal="true" aria-label="Confirmar exclusão">
      <h3>Excluir {excluir.pastas.length + excluir.itens.length === 1 ? (excluir.pastas[0] ? `"${nomeDaPasta(excluir.pastas[0])}"` : `"${separarCaminho(excluir.itens[0]).nome}"`) : `${excluir.pastas.length + excluir.itens.length} itens`}?</h3>
      <p>
        {#if resumoExcluir.itens > 0 || resumoExcluir.subpastas > 0}
          Serão apagados do disco {resumoExcluir.itens} {resumoExcluir.itens === 1 ? 'arquivo' : 'arquivos'}{resumoExcluir.subpastas ? ` e ${resumoExcluir.subpastas} ${resumoExcluir.subpastas === 1 ? 'subpasta' : 'subpastas'}` : ''}. Não dá para desfazer.
        {:else}
          A pasta está vazia e será removida.
        {/if}
      </p>
      {#if resumoExcluir.usos.length}
        <p class="uso" role="note">Em uso: {resumoExcluir.usos.map((u) => u.rotulo).join('; ')}. Essas imagens voltarão ao padrão.</p>
      {/if}
      <div class="dlg-acoes">
        <button type="button" class="sec" onclick={() => (excluir = null)}>Cancelar</button>
        <button type="button" class="pri perigo-bg" onclick={confirmarExcluir}>Excluir</button>
      </div>
    </div>
  </div>
{/if}

{#if pdf}
  <VisorPdf caminho={pdf.caminho} titulo={pdf.nome} onfechar={() => (pdf = null)} />
{/if}

{#if imagemVisor}
  <div class="fundo visor" transition:fade|global={{ duration: dur(140) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && (visor = null)}>
    <button type="button" class="x" aria-label="Fechar" onclick={() => (visor = null)}><X size={18} /></button>
    {#if imagensVista.length > 1}
      <button type="button" class="seta esq" aria-label="Anterior" onclick={() => navegar(-1)}><ChevronLeft size={26} /></button>
      <button type="button" class="seta dir" aria-label="Próxima" onclick={() => navegar(1)}><ChevronRight size={26} /></button>
    {/if}
    <div class="quadro">
      {#key imagemVisor.caminho}
        {#if imagemVisor.tipo === 'video'}
          <video src={urlBiblioteca(imagemVisor.caminho)} controls loop muted autoplay playsinline aria-label={imagemVisor.nome} onloadedmetadata={(e) => { const v = e.currentTarget as HTMLVideoElement; dims = `${v.videoWidth} × ${v.videoHeight}`; }}></video>
        {:else}
        <img src={urlBiblioteca(imagemVisor.caminho)} alt={imagemVisor.nome} onload={(e) => { const i = e.currentTarget as HTMLImageElement; dims = `${i.naturalWidth} × ${i.naturalHeight}`; }} />
        {/if}
      {/key}
      <div class="info"><strong>{imagemVisor.nome}</strong><span>{[dims, tamanho].filter(Boolean).join(' · ')}</span><span class="pos">{imagensVista.findIndex((i) => i.caminho === visor) + 1} / {imagensVista.length}</span></div>
    </div>
  </div>
{/if}

<style>
  h1 { font-family: var(--serif); font-weight: 400; font-size: 40px; margin: 0 0 8px; letter-spacing: -0.01em; }
  .sub { color: var(--muted); margin: 0 0 24px; }
  .indisp { padding: 40px; border: 1px dashed var(--borda); border-radius: var(--raio-m); text-align: center; color: var(--muted); }
  .erro { color: var(--erro); font-size: 13px; margin: 0 0 12px; }
  .aviso { color: var(--sage); font-size: 12.5px; margin: 0 0 12px; }
  .aviso-nav { color: var(--muted); font-size: 12px; margin: 0 0 10px; }

  .layout { display: grid; grid-template-columns: 240px 1fr; gap: 22px; align-items: start; }
  .layout.sem-arvore { grid-template-columns: 1fr; }
  .arvore { position: sticky; top: 0; max-height: 70vh; overflow: auto; padding-right: 4px; }
  .arv, .arv ul { list-style: none; margin: 0; padding: 0; }
  .linha { display: flex; align-items: center; border-radius: var(--raio); }
  .linha:hover { background: var(--painel); }
  .linha.ativa { background: var(--sel); }
  .linha.alvo, .mig.alvo, .card.alvo { outline: 2px solid var(--sage); outline-offset: -2px; background: color-mix(in srgb, var(--sage) 18%, transparent); }
  .seta-no { width: 20px; height: 26px; display: grid; place-items: center; border: 0; background: none; color: var(--muted); cursor: pointer; padding: 0; flex: none; }
  .seta-no.vazia { cursor: default; }
  .no-nome { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 7px 8px 7px 2px; border: 0; background: none; color: var(--texto-2); font-size: 13px; text-align: left; cursor: pointer; }
  .linha.ativa .no-nome { color: var(--sage); }
  .nome { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .qtd { font-size: 11px; color: var(--muted); }

  .arv-topo { display: flex; align-items: center; justify-content: space-between; padding: 0 4px 6px 8px; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .icone.mini { width: 26px; height: 26px; }
  .pri-form { margin: 0 4px 8px; }
  .arv > li.principal { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--borda); }
  .linha.foco { box-shadow: inset 0 0 0 1px var(--borda-forte); }
  .linha .inline { padding: 2px 4px; }
  .card.foco { border-color: var(--borda-forte); }
  .destinos button.sep-principal { margin-top: 6px; border-top: 1px solid var(--borda); border-radius: 0 0 var(--raio-p) var(--raio-p); }
  .menu-ctx { position: fixed; z-index: 80; width: 228px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); padding: 4px; display: flex; flex-direction: column; box-shadow: var(--elev-2); }
  .menu-ctx button { display: flex; align-items: center; gap: 9px; background: none; border: 0; color: var(--texto); text-align: left; padding: 7px 10px; border-radius: var(--raio-p); font-size: 12.5px; cursor: pointer; }
  .menu-ctx button:hover:not(:disabled), .menu-ctx button:focus-visible { background: var(--menu-hover); }
  .menu-ctx button:disabled { color: var(--muted); opacity: 0.5; cursor: default; }
  .menu-ctx .perigo { color: var(--erro); }
  .menu-ctx .rot { flex: 1; }
  .menu-ctx kbd { font: inherit; font-size: 11px; color: var(--muted); }
  .menu-ctx hr { border: 0; border-top: 1px solid var(--borda); margin: 4px 2px; }

  .menu-wrap { position: relative; }
  .mais { display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--raio-p); background: rgba(0, 0, 0, 0.6); color: #fff; cursor: pointer; padding: 0; }
  .mais:hover { background: rgba(0, 0, 0, 0.8); }
  .menu { position: absolute; right: 0; top: 30px; min-width: 170px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); padding: 4px; z-index: 6; display: flex; flex-direction: column; box-shadow: var(--elev-2); }
  .menu button { background: none; border: 0; color: var(--texto); text-align: left; padding: 8px 10px; border-radius: var(--raio-p); font-size: 12.5px; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .menu .perigo { color: var(--erro); }

  .galeria { position: relative; min-height: 320px; min-width: 0; }
  .galeria.arrastando { outline: 2px dashed var(--sage); outline-offset: 6px; border-radius: var(--raio-m); }
  .soltar { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--janela) 80%, transparent); color: var(--sage); font-size: 15px; border-radius: var(--raio-m); pointer-events: none; }
  .barra { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
  .barra.acoes { gap: 8px; }
  .icone { display: grid; place-items: center; width: 32px; height: 32px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto-2); cursor: pointer; }
  .icone:hover { background: var(--hover); }
  .trilha { flex: 1; min-width: 160px; display: flex; align-items: center; gap: 2px; flex-wrap: wrap; color: var(--muted); }
  .mig { border: 0; background: none; color: var(--texto-2); font-family: var(--serif); font-size: 18px; padding: 3px 6px; border-radius: var(--raio-p); cursor: pointer; }
  .mig:hover { background: var(--hover); }
  .mig[aria-current='page'] { color: var(--texto); }
  .busca { display: flex; align-items: center; gap: 6px; padding: 0 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--muted); min-width: 220px; }
  .busca input { flex: 1; min-width: 0; height: 32px; border: 0; outline: 0; background: none; color: var(--texto); font: inherit; font-size: 12.5px; }
  .contagem { margin-left: auto; font-size: 12px; color: var(--muted); }
  .inline { margin: 0; flex: 1; }
  .inline input { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .barra.acoes .inline { flex: 0 1 240px; }
  .sec, .pri { display: inline-flex; align-items: center; gap: 7px; padding: 8px 13px; border-radius: var(--raio); font-size: 12.5px; font-weight: 500; cursor: pointer; }
  .sec { background: var(--superf); border: 1px solid var(--borda); color: var(--texto); }
  .sec:hover { background: var(--hover); }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .pri:hover { filter: brightness(1.08); }
  .perigo-bg { background: var(--perigo-bg); border-color: var(--perigo-bg); color: var(--sobre-perigo); }
  .perigo-txt { color: var(--erro); }
  .selecao { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 12px; margin-bottom: 12px; border: 1px solid var(--sage); border-radius: var(--raio); background: color-mix(in srgb, var(--sage) 10%, var(--painel)); font-size: 12.5px; }
  .dica-sel { color: var(--muted); font-size: 11.5px; margin-left: auto; }

  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
  .card { position: relative; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-m); user-select: none; }
  .card:hover { border-color: var(--borda-forte); }
  .card.sel { border-color: var(--sage); box-shadow: 0 0 0 1px var(--sage); }
  .corpo { display: block; width: 100%; height: 120px; padding: 0; border: 0; background: var(--campo); cursor: pointer; border-radius: var(--raio-m) var(--raio-m) 0 0; overflow: hidden; touch-action: none; }
  .corpo video { width: 100%; height: 120px; object-fit: cover; display: block; pointer-events: none; }
  .corpo img { width: 100%; height: 120px; object-fit: cover; display: block; pointer-events: none; }
  .icone-grande { display: grid; place-items: center; height: 100%; color: var(--sage); }
  .icone-grande.pdf { color: var(--texto-2); gap: 0; align-content: center; }
  .icone-grande b { font-size: 11px; letter-spacing: 0.12em; color: var(--erro); }
  .caixa { position: absolute; top: 6px; left: 6px; width: 22px; height: 22px; display: grid; place-items: center; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 13px; cursor: pointer; opacity: 0; }
  .card:hover .caixa, .caixa.vis, .caixa:focus-visible, .card.sel .caixa { opacity: 1; }
  .card.sel .caixa { background: var(--sage); color: var(--sobre-sage); border-color: var(--sage); }
  .img-menu { position: absolute; top: 6px; right: 6px; opacity: 0; }
  .card:hover .img-menu, .img-menu:focus-within { opacity: 1; }
  .legenda { padding: 8px 10px; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .legenda .n { font-size: 12.5px; color: var(--texto-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .legenda .q { font-size: 11px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card .inline { padding: 5px; }

  .vazio { border: 1px dashed var(--borda); border-radius: var(--raio-m); padding: 40px 24px; text-align: center; color: var(--muted); display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .vazio p { margin: 4px 0; }
  .dica { font-size: 12.5px; margin-bottom: 12px !important; }
  .vazio-txt { color: var(--muted); }

  .fantasma { position: fixed; z-index: 90; pointer-events: none; padding: 6px 12px; background: var(--painel); border: 1px solid var(--sage); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); font-size: 12.5px; }

  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.65); display: grid; place-items: center; z-index: 30; }
  .dialogo { width: 420px; max-width: 92vw; max-height: 86vh; overflow: auto; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); padding: 22px; }
  .dialogo h3 { font-family: var(--serif); font-weight: 400; font-size: 22px; margin: 0 0 10px; }
  .dialogo p { color: var(--texto-2); font-size: 13px; margin: 0 0 14px; }
  .dialogo .uso { color: var(--erro); }
  .dlg-acoes { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
  .destinos { display: flex; flex-direction: column; gap: 2px; max-height: 50vh; overflow: auto; margin-bottom: 12px; }
  .destinos button { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 13px; text-align: left; cursor: pointer; }
  .destinos button:hover:not(:disabled) { background: var(--hover); }
  .destinos button:disabled { color: var(--muted); opacity: 0.5; cursor: not-allowed; }

  .visor { background: rgba(0, 0, 0, 0.88); }
  .quadro { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 86vw; }
  .quadro video { max-width: 86vw; max-height: 76vh; object-fit: contain; border-radius: var(--raio-p); }
  .quadro img { max-width: 86vw; max-height: 76vh; object-fit: contain; border-radius: var(--raio-p); }
  .info { display: flex; gap: 14px; align-items: baseline; font-size: 13px; color: var(--muted); }
  .info strong { color: var(--texto); font-weight: 500; }
  .pos { font-size: 11.5px; }
  .x { position: absolute; top: 18px; right: 18px; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: var(--raio); background: rgba(255, 255, 255, 0.08); color: #fff; cursor: pointer; }
  .seta { position: absolute; top: 50%; transform: translateY(-50%); display: grid; place-items: center; width: 44px; height: 56px; border: 0; border-radius: var(--raio-m); background: rgba(255, 255, 255, 0.08); color: #fff; cursor: pointer; }
  .seta:hover, .x:hover { background: rgba(255, 255, 255, 0.16); }
  .esq { left: 22px; }
  .dir { right: 22px; }
</style>
