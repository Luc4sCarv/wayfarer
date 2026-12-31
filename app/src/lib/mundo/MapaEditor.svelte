<script lang="ts">
  // Um mapa do mundo: ver, desenhar (terreno, rios, estradas, símbolos, nomes), marcar lugares ligados às entradas, medir
  // e mandar para a mesa sem o que é só do mestre. Cada traço ou arrasto é um passo do desfazer do mundo.
  import { onMount, untrack } from 'svelte';
  import { ArrowLeft, ArrowLeftRight, BrickWall, Building2, Circle, CornerDownRight, Mountain as Gruta, Square, SquareSplitHorizontal, Waypoints, Castle, CloudFog, CloudLightning, Copy, Ellipsis, Footprints, Grid3x3, Hand, Hexagon, Layers, Library, Lock, MapPin, Maximize, Minus, Mountain, Pause, Play, Plus, Route, Ruler, Send, Shuffle, Trash2, Type, Waves, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { salvarItem } from '../biblioteca';
  import { urlBiblioteca } from '../arquivos';
  import { escolherImagem } from '../seletorImagem';
  import { marcarDensidade } from '../densidade';
  import { LADO_MAX_DENSO } from '../mesa/mapaImagem';
  import { observarApp } from '../temaApp';
  import { confirmar } from '../ui/confirmar';
  import { cenaDe, desenharQuadro, flutua, type Cena } from './arte/animar';
  import { PEDEM_RIO, riosVisiveis, tracadoDe } from './arte/rios';
  import { tampasSobreAgua } from './arte/muralha';
  import { CATALOGO, CATEGORIAS, CIVILIZACOES, ehDeCidade, ehDeMasmorra, iconeDoCatalogo } from './arte/catalogo';
  import { pecaPorId } from './arte/pecas';
  import { EH_PORTA, MATERIAIS_DE_PAREDE, PISOS_DE_MASMORRA, PORTA_SECRETA, QUADRADO, beiraMaisPerto, beirasEmLinha, dentroDoChao, encaixarPeca, encaixarPorta, gerarLabirinto, itensDoLabirinto, mesmaBeira, naGrade, noCorredor, salaDe, seguirCorredor, vaoDoLabirinto, type FormaDeChao, type Labirinto, type MaterialDeParede, type PisoDeMasmorra } from './masmorra';
  import { predioPorId } from './arte/predios';
  import { DENSIDADES, POVOS, RIQUEZAS, SOLTOS, alinharNaGrade, duplicar, gerarBairro, moverItem, naArea, ordemDe, sorteio, trazer, variarCarimbo, ehMuroDeCidade, type Caixa, type Densidade, type NovoSimbolo, type Riqueza } from './cidade';
  import type { Civilizacao } from './arte/catalogo';
  import { DESTAQUES, DESTAQUE_PADRAO, ESTILOS, type Estilo } from './arte/cores';
  import { PinturaDoTerreno, paleta } from './arte/terreno';
  import { caixaDoItem, centroDaRegiao, desenharGrade, desenharItens, desenharMoldura, ruasVisiveis, type MarcadorVisto, type TerraPintada, type Traco } from './desenhoMapa';
  import { ESCOLHA_INICIAL, guardarRecente, lerRecentes, tamanhoDoIcone, type EscolhaDeIcone } from './escolhaDeIcone';
  import PainelIcones from './PainelIcones.svelte';
  import PainelTerreno from './PainelTerreno.svelte';
  import OpcoesDoRio from './OpcoesDoRio.svelte';
  import TamanhoDoMapa from './TamanhoDoMapa.svelte';
  import GerarContinente from './GerarContinente.svelte';
  import type { Continente } from './gerador';
  import BuscarDaBiblioteca from './BuscarDaBiblioteca.svelte';
  import { PASTAS_PRONTAS, chaveDaCoisa, ehSecreta, nomeDaCoisa, type Achado } from './coisas';
  import Escolher from './Escolher.svelte';
  import Previa from './Previa.svelte';
  import { visualDoTipo } from './icones';
  import IconeTipo from './IconeTipo.svelte';
  import { abrirImagem, fecharImagem, medidasDaImagem, nivelPara, type Niveis } from './imagemMapa';
  import { CAMINHOS, CLIMAS, ESTILOS_DE_NOME, MUROS, PISOS, camadaDe, distanciaALinha, ehAgua, ehLinha, formatarDistancia, paraBase64, pintarTerreno, preencher, redimensionar, semSegredos, simplificar, type CamadaMapa, type Chao, type Enfeites, type Parede, type EstiloNome, type ItemMapa, type JeitoDoRio, type Linha, type Mapa, type Muro, type Pincel, type Piso, type Redimensao, type Simbolo, type TipoCaminho, type TipoDeClima } from './mapa';
  import { comDados, lerNevoa, novaNevoa, pintarNevoa, type Nevoa } from './nevoa';
  import { desenharNevoa } from './arte/nevoa';
  import { RAIO_DE_CLIMA } from './arte/clima';
  import { MEIOS, comprimento, emKm, malhaDeEstradas, porDia, textoDeDias, tracarRota, type Meio } from './viagem';
  import { amostrar, cruzamentos, inserirPonto, inverter, maisPerto, moverPonto, rioQueDesce, tirarPonto } from './rio';
  import { LIMITE_MEUS_ICONES, agoraIso, novaEntrada, novoId, tipoPorId, type Entrada } from './modelo';
  import type { Oficina } from './oficina.svelte';
  import { textoPlano } from './texto';

  let { oficina, id, foco = null, onfocado, onvoltar, onabrirentrada, onaviso }: {
    oficina: Oficina;
    id: string;
    /** marcador a mostrar ao abrir */
    foco?: string | null;
    onfocado?: () => void;
    onvoltar: () => void;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  type Ferramenta = 'mover' | 'terreno' | 'rio' | 'estrada' | 'rua' | 'muralha' | 'bairro' | 'regiao' | 'sala' | 'corredor' | 'caverna' | 'parede' | 'labirinto' | 'icone' | 'nome' | 'marcador' | 'viagem' | 'clima' | 'nevoa' | 'medir';
  interface Camera { x: number; y: number; z: number }

  const m = $derived(oficina.estado.mapas.get(id)!);
  const desenhado = $derived(!!m.terreno);
  const cidade = $derived(m.tipo === 'cidade');
  const civ = $derived(CIVILIZACOES.find((c) => c.id === m.civilizacao)?.id ?? CIVILIZACOES[0].id);
  const masmorra = $derived(m.tipo === 'masmorra');
  /** a masmorra desenhada (sem imagem de fundo): rocha, piso e paredes */
  const cavada = $derived(masmorra && !m.imagem);

  // ---------- masmorra ----------
  let formaSala = $state<'sala' | 'redonda'>('sala');
  let pisoSala = $state<PisoDeMasmorra>('pedra');
  let pisoCorredor = $state<PisoDeMasmorra>('pedra');
  let pisoCaverna = $state<PisoDeMasmorra>('caverna');
  let larguraCorredor = $state(QUADRADO);
  // ---------- labirinto ----------
  let materialLab = $state<MaterialDeParede>('pedra');
  let passoLab = $state(QUADRADO);
  /** o labirinto que acabou de ser desenhado: dá para sortear de novo */
  let labirinto = $state.raw<{ area: [number, number, number, number]; semente: number; ids: Set<string>; segredo: boolean; desenho: Labirinto } | null>(null);

  // ---------- cidade ----------
  let piso = $state<Piso>('calcada');
  let muro = $state<Muro>('pedra');
  let carimbo = $state(false);
  let densidade = $state<Densidade>('media');
  let riqueza = $state<Riqueza>('media');
  /** o bairro que acabou de ser desenhado: dá para sortear de novo */
  let bairro = $state.raw<{ area: number[]; semente: number; ids: Set<string>; segredo: boolean; quantas: number } | null>(null);
  /** altura da barra de opções: o mapa enquadrado começa abaixo dela */
  let barra = $state(0);
  let enquadrada: Camera | null = null;
  /** vários itens escolhidos (Shift) */
  let varios = $state.raw<ReadonlySet<string>>(new Set());

  let ferramenta = $state<Ferramenta>('mover');
  let terreno = $state(1);
  let relevo = $state<1 | -1 | null>(null);
  let pincel = $state(56);
  let modo = $state<'pincel' | 'balde' | 'conta'>('pincel');
  let forca = $state(1);
  let irregular = $state(false);
  let escolha = $state.raw<EscolhaDeIcone>({ ...ESCOLHA_INICIAL });
  let recentes = $state.raw<string[]>(lerRecentes());
  let caminho = $state<'estrada' | 'trilha' | 'muralha' | 'invasao'>('estrada');
  let climaNovo = $state<TipoDeClima>('tempestade');
  /** a cor do lado que invade */
  let corInvasao = $state<string>(DESTAQUE_PADRAO);
  let larguras = $state<Record<string, number>>({ ...Object.fromEntries(CAMINHOS.map((c) => [c.id, c.largura])), muroDeCidade: MUROS[0].largura });
  let modoRegiao = $state<'area' | 'fronteira'>('area');
  let corRegiao = $state('#8c3b4a');
  let nomeEstilo = $state<EstiloNome>('cidade');
  let nomeTamanho = $state(34);
  let nomeCor = $state('');
  let nomeCurva = $state(0);
  let animar = $state(localStorage.getItem('mapa-animar') !== '0');
  /** como o próximo rio nasce */
  let jeitoRio = $state.raw<JeitoDoRio>({});
  let descer = $state(false);
  /** o ponto da linha escolhida que se pegou por último (Delete o tira) */
  let pontoEscolhido = $state<number | null>(null);
  /** a estrada que acabou de cruzar um rio */
  let oferta = $state.raw<{ x: number; y: number; camada: string; pontes: { x: number; y: number }[] } | null>(null);
  let tamanhoAberto = $state(false);
  /** quanto já se desenhou do terreno de um mapa grande, de 0 a 100 */
  let progresso = $state<number | null>(null);
  const estilo = $derived<Estilo>(m.estilo ?? 'colorido');
  const meusIcones = $derived(oficina.meta.icones ?? []);
  const TAMANHO_DO_NOME: Record<EstiloNome, number> = { cidade: 34, reino: 64, agua: 36 };
  const CORES_DE_REGIAO = [{ id: '#8c3b4a', nome: 'Vinho' }, { id: '#3f68a8', nome: 'Azul' }, { id: '#4f7d4a', nome: 'Verde' }, { id: '#7b4f96', nome: 'Roxo' }, { id: '#c2792f', nome: 'Laranja' }, { id: '#c2a52f', nome: 'Ouro' }, { id: '#3b8a86', nome: 'Turquesa' }];
  let segredo = $state(false);
  let escolhido = $state<string | null>(null);
  let painel = $state<'camadas' | 'mais' | null>(null);
  /** caixa que abre no ponto clicado: nome, marcador ou escala */
  let caixa = $state.raw<{ tipo: 'nome' | 'marcador' | 'escala'; x: number; y: number; mx: number; my: number } | null>(null);
  let textoNovo = $state('');
  let medida = $state.raw<[number, number, number, number] | null>(null);
  let valorEscala = $state('');
  let unidade = $state('km');
  let novaCamada = $state('');
  let novaDoMestre = $state(false);
  let situacaoFundo = $state<'ok' | 'abrindo' | 'falta'>('ok');
  let enviando = $state(false);

  const item = $derived(m.itens.find((i) => i.id === escolhido) ?? null);
  const nCamadasEscondidas = $derived(m.camadas.filter((c) => !c.visivel).length);
  const marcadores = $derived(
    m.itens
      .filter((i): i is ItemMapa & { tipo: 'marcador' } => i.tipo === 'marcador')
      .map((i) => ({ i, nome: nomeDoMarcador(i).nome || 'Sem nome' }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt')),
  );
  const tipoNome = (t: string) => tipoPorId(oficina.meta, t).nome;

  function entradaDe(i: ItemMapa & { tipo: 'marcador' }): Entrada | null {
    const e = i.entrada ? oficina.entradas.get(i.entrada) : undefined;
    return e && !e.apagadaEm ? e : null;
  }
  function nomeDoMarcador(i: ItemMapa & { tipo: 'marcador' }): MarcadorVisto {
    if (i.coisa) {
      const v = visualDoTipo(`@${i.coisa.tipo}`);
      const nome = nomeDaCoisa(oficina, i.coisa);
      return { nome: nome ?? `${i.texto ?? 'Marcador'} (na lixeira)`, cor: v.cor, icone: v.d, sumida: nome === null };
    }
    const e = entradaDe(i);
    if (e) {
      const v = visualDoTipo(e.tipo);
      return { nome: e.nome, cor: v.cor, icone: v.d, sumida: false };
    }
    const lixo = i.entrada ? oficina.entradas.get(i.entrada) : undefined;
    const v = visualDoTipo(lixo?.tipo ?? 'outro');
    return { nome: lixo ? `${lixo.nome} (na lixeira)` : (i.texto ?? ''), cor: v.cor, icone: v.d, sumida: true };
  }

  // ---------- tela ----------
  let tela = $state<HTMLCanvasElement>();
  let ctx: CanvasRenderingContext2D | null = null;
  let L = 0;
  let A = 0;
  let dpr = 1;
  let camera: Camera = { x: 0, y: 0, z: 1 };
  let ajustada = false;
  let quadro = 0;
  let desenhos = 0;
  let pintura: PinturaDoTerreno | null = null;
  /** muda a cada pintura no terreno: a foz dos rios é recalculada */
  let geracao = 1;
  let terrenoVisto: Mapa['terreno'];
  let pintando: ReturnType<typeof setTimeout> | undefined;
  // a camada do que se mexe
  let telaAnim = $state<HTMLCanvasElement>();
  let ctxA: CanvasRenderingContext2D | null = null;
  let relogio = 0;
  let ultimoQuadro = 0;
  let quadros = 0;
  /** quanto um quadro da animação leva, em ms (média móvel) */
  let custo = 0;
  let cena: Cena | null = null;
  let cenaDaVersao = -1;
  let tampas: number[][] = [];
  let tampasDaVersao = -1;
  let fundo: Niveis | null = null;
  let fundoDe: string | undefined;
  /** imagens soltas nas camadas */
  const soltas = new Map<string, Niveis | null>();
  let cores = { janela: '#111', borda: '#555', texto: '#eee' };

  /** as coisas do mapa já desenhadas: andar, aproximar e pintar só reposicionam essa imagem (leve em PC fraco) */
  let folha: HTMLCanvasElement | null = null;
  let folhaDe = { chave: '', x: 0, y: 0, z: 1 };
  /** sobe quando o que há no mapa muda */
  let versao = 0;
  let andou = 0;
  let depois: ReturnType<typeof setTimeout> | undefined;
  const SOBRA = 0.25;

  const imagemSolta = (c: string) => {
    const n = soltas.get(c);
    if (n !== undefined) return n;
    soltas.set(c, null);
    void abrirImagem(c, 2048).then(
      (x) => {
        soltas.set(c, x);
        versao++;
        pedir();
      },
      () => {},
    );
    return null;
  };

  function pedir() {
    if (!quadro && !document.hidden) quadro = requestAnimationFrame(() => {
      quadro = 0;
      desenhar();
    });
  }
  const paraTela = (x: number, y: number): [number, number] => [(x - camera.x) * camera.z + L / 2, (y - camera.y) * camera.z + A / 2];
  const paraMapa = (sx: number, sy: number): [number, number] => [(sx - L / 2) / camera.z + camera.x, (sy - A / 2) / camera.z + camera.y];
  const pino = () => 13;
  /** a terra pintada, para o rio parar na costa */
  const naAgua = (x: number, y: number) => !!pintura && !!m.terreno && pintura.naAgua(x, y, m.terreno.celula);
  /** com o terreno ainda pela metade, os rios esperam para ser recortados (o contorno do mapa todo pesa) */
  const terraDe = (p: PinturaDoTerreno | null = pintura): TerraPintada | undefined => {
    const celula = m.terreno?.celula;
    return p?.pronta && celula ? { caminho: p.contornos().terra, unidade: celula, soNaAgua: (pontos) => p.soNaAgua(pontos, celula), naAgua: (x, y) => p.naAgua(x, y, celula), geracao } : undefined;
  };
  const tracadoDoRio = (i: Linha) => tracadoDe(i, pintura ? naAgua : undefined, geracao);
  const traco = (z: number, dx: number, dy: number, tamanhoDoPino: number): Traco => ({ z, dx, dy, pino: tamanhoDoPino, marcador: nomeDoMarcador, imagem: () => null, estilo, densidade: dpr, limite: [m.largura, m.altura], rios: riosVisiveis(comArrasto()), ruas: ruasVisiveis(comArrasto()), get terra() { return m.itens.some((i) => i.tipo === 'rio') || (gesto?.tipo === 'linha' && gesto.de === 'rio') ? terraDe() : undefined; } });

  /** o mapa como está agora, com o que está sendo arrastado no lugar novo */
  let arrasto: { de: Mapa; chave: string; mapa: Mapa } | null = null;
  function comArrasto(): Mapa {
    const g = gesto;
    if (!((g?.tipo === 'item' || g?.tipo === 'varios') && g.andou) && g?.tipo !== 'ponto') return m;
    // o mesmo objeto enquanto nada muda, para o traçado do rio arrastado não ser refeito à toa
    const chave = g.tipo === 'ponto' ? g.pontos.join() : `${g.dx},${g.dy}`;
    if (arrasto?.de !== m || arrasto.chave !== chave) {
      const novo = (i: ItemMapa): ItemMapa => (g.tipo === 'item' ? soltoEm(moverItem(i, g.dx, g.dy)) : g.tipo === 'varios' ? moverItem(i, g.dx, g.dy) : { ...(i as Linha), pontos: g.pontos });
      const muda = (i: ItemMapa) => (g.tipo === 'varios' ? varios.has(i.id) : i.id === g.id);
      arrasto = { de: m, chave, mapa: { ...m, itens: m.itens.map((i) => (muda(i) ? novo(i) : i)) } };
    }
    return arrasto.mapa;
  }

  function desenhar() {
    if (!ctx || !L) return;
    repintar();
    desenhos++;
    const c = ctx;
    const z = camera.z;
    const [ox, oy] = paraTela(0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, L, A);
    c.save();
    c.beginPath();
    c.rect(ox, oy, m.largura * z, m.altura * z);
    c.fillStyle = desenhado ? `rgb(${paleta(estilo).fundo.join()})` : cores.janela;
    c.fill();
    c.clip();
    if (pintura) {
      const t = m.terreno!;
      c.drawImage(pintura.canvas, ox, oy, t.colunas * t.celula * z, t.linhas * t.celula * z);
      // de perto, num mapa grande, os pedaços nítidos vão por cima
      pintura.detalhe(c, ox, oy, t.celula * z, L, A, dpr);
      if (pintura.faltando || !pintura.pronta) agendarPintura();
    } else if (fundo) {
      const f = m.fundo ?? { x: 0, y: 0, largura: m.largura, altura: m.altura };
      // a área em volta da imagem, num mapa que foi aumentado
      if (m.fundo) {
        c.fillStyle = papel();
        c.fillRect(ox, oy, m.largura * z, m.altura * z);
      }
      c.drawImage(nivelPara(fundo, f.largura * z * dpr), ox + f.x * z, oy + f.y * z, f.largura * z, f.altura * z);
    }
    c.restore();
    c.strokeStyle = cores.borda;
    c.lineWidth = 1;
    c.strokeRect(ox - 0.5, oy - 0.5, m.largura * z + 1, m.altura * z + 1);

    coisas(c);

    // prévias do que se está fazendo
    const previa = (i: ItemMapa) => desenharItens(c, { camadas: [{ id: 'p', nome: '', visivel: true }], itens: [i] }, tracoDaTela(z, ox, oy));
    if (gesto?.tipo === 'linha' && gesto.pontos.length >= 4) {
      const de = gesto.de;
      if (de === 'regiao' && gesto.pontos.length >= 6) previa({ id: 'p', camada: 'p', tipo: 'regiao', pontos: gesto.pontos, cor: corRegiao });
      else if (de === 'bairro' || de === 'caverna') contornoDaArea(c, gesto.pontos, z, ox, oy);
      else previa({ id: 'p', camada: 'p', tipo: de === 'regiao' ? 'fronteira' : de, pontos: gesto.pontos, largura: larguras[de] ?? 4, ...jeitoDaLinha(de === 'regiao' ? 'fronteira' : de) });
    }
    if (gesto) previaDoChao(c, gesto, z, ox, oy);
    if (ferramenta === 'labirinto' && labirinto) marcasDoLabirinto(c, labirinto.desenho, z, ox, oy);
    if (gesto?.tipo === 'carimbo') {
      c.save();
      c.globalAlpha = 0.85;
      desenharItens(c, { camadas: [{ id: 'p', nome: '', visivel: true }], itens: gesto.itens.map((i, k) => ({ ...i, id: `p${k}`, camada: 'p' })) }, tracoDaTela(z, ox, oy));
      c.restore();
    }
    if (ferramenta === 'bairro' && bairro) {
      contornoDaArea(c, bairro.area, z, ox, oy);
      avisoDeAjuste(c, bairro.area, z, ox, oy);
    }
    if (gesto?.tipo === 'area') {
      const [ax, ay] = paraTela(gesto.x0, gesto.y0), [bx, by] = paraTela(gesto.x1, gesto.y1);
      c.save();
      c.fillStyle = 'rgba(31, 111, 74, 0.14)';
      c.fillRect(ax, ay, bx - ax, by - ay);
      c.strokeStyle = '#fff';
      c.lineWidth = 3;
      c.strokeRect(ax, ay, bx - ax, by - ay);
      c.strokeStyle = '#1f6f4a';
      c.lineWidth = 1.5;
      c.setLineDash([6, 4]);
      c.strokeRect(ax, ay, bx - ax, by - ay);
      c.restore();
    }
    desenharPontos(c, ox, oy, z);
    // o ícone na ponta do mouse, antes de pôr
    if (ferramenta === 'icone' && ponteiro && !gesto && !carimbo) {
      const [mx, my] = paraMapa(...ponteiro);
      if (dentro(mx, my)) {
        c.save();
        c.globalAlpha = 0.6;
        previa({ id: 'p', camada: 'p', ...iconeEm(mx, my) });
        c.restore();
      }
    }
    if (medida) {
      const [x0, y0] = paraTela(medida[0], medida[1]);
      const [x1, y1] = paraTela(medida[2], medida[3]);
      c.save();
      c.lineCap = 'round';
      for (const [cor, w] of [['#fff', 4.5], ['#1f6f4a', 2]] as const) {
        c.strokeStyle = cor;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        for (const [x, y] of [[x0, y0], [x1, y1]]) {
          c.beginPath();
          c.arc(x, y, 3.5, 0, Math.PI * 2);
          c.stroke();
        }
      }
      if (m.escala) {
        const t = formatarDistancia(Math.hypot(medida[2] - medida[0], medida[3] - medida[1]), m.escala);
        c.font = '600 13px sans-serif';
        const w = c.measureText(t).width + 16;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        c.fillStyle = '#fff';
        c.strokeStyle = '#1f6f4a';
        c.lineWidth = 1.5;
        c.beginPath();
        c.roundRect(mx - w / 2, my - 13, w, 26, 13);
        c.fill();
        c.stroke();
        c.fillStyle = '#14291f';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(t, mx, my + 0.5);
      }
      c.restore();
    }
    if (ferramenta === 'viagem' && paradas.length) previaDaViagem(c, z, ox, oy);
    if (gesto?.tipo === 'clima' && gesto.raio * z > 4) {
      previa({ id: 'p', camada: 'p', tipo: 'clima', x: gesto.x0, y: gesto.y0, raio: Math.max(40, gesto.raio), clima: climaNovo });
    }
    if (ponteiro && (ferramenta === 'nevoa' || (ferramenta === 'terreno' && (modo === 'pincel' || relevo)))) {
      c.save();
      for (const [cor, w] of [['#000', 3], ['#fff', 1.5]] as const) {
        c.strokeStyle = cor;
        c.lineWidth = w;
        c.beginPath();
        c.arc(ponteiro[0], ponteiro[1], (ferramenta === 'nevoa' ? raioNevoa : pincel) * z, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
    if (!relogio) quadroDaAnimacao(0, false);
  }

  // ---------- animação ----------
  const podeAnimar = () => animar && dur(1) > 0 && !document.hidden;
  /** o que vai na camada de cima: parado, só bandeiras e afins; animando, também água, nuvens, neve, aves */
  function quadroDaAnimacao(t: number, ambiente: boolean) {
    if (!ctxA || !L) return;
    if (cenaDaVersao !== versao) {
      cenaDaVersao = versao;
      cena = cenaDe(pintura, m);
    }
    const [dx, dy] = paraTela(0, 0);
    const p = pintura, celula = m.terreno?.celula;
    if (tampasDaVersao !== versao) {
      tampasDaVersao = versao;
      const visiveis = new Set(m.camadas.filter((c) => c.visivel).map((c) => c.id));
      const muros = m.itens.filter((i): i is Linha => ehMuroDeCidade(i) && visiveis.has(i.camada));
      const ruas = ruasVisiveis(m);
      const rios = ruas.length || muros.length ? riosVisiveis(m).filter((r) => r.comportamento !== 'subterraneo').map((r) => tracadoDe(r, p && celula ? naAgua : undefined, geracao)) : [];
      tampas = rios.length ? tampasSobreAgua(ruas, muros, rios) : [];
    }
    desenharQuadro(ctxA, {
      tampas,
      m: comArrasto(),
      cena: cena!,
      beira: ambiente && pintura?.pronta && camera.z > 0.18 ? pintura.beira() : null,
      naAgua: p && celula ? naAgua : undefined,
      soNaAgua: p && celula ? (pontos) => p.soNaAgua(pontos, celula) : undefined,
      geracao,
      unidade: celula ?? 1,
      estilo,
      z: camera.z,
      dx,
      dy,
      L,
      A,
      dpr,
      t,
      ambiente,
      boiando: !!relogio,
      escolhido,
    });
  }
  function passo(agora: number) {
    relogio = requestAnimationFrame(passo);
    // no máximo 30 quadros por segundo; se desenhar pesar, menos, para sobrar tempo para o resto
    if (agora - ultimoQuadro < Math.max(31, Math.min(200, custo * 4))) return;
    ultimoQuadro = agora;
    if (!podeAnimar() || !tela?.offsetParent) return;
    quadros++;
    // enquanto se desenha, a água e as nuvens ficam quietas
    const antes = performance.now();
    quadroDaAnimacao(agora / 1000, !gesto || gesto.tipo === 'tela');
    custo = custo * 0.8 + (performance.now() - antes) * 0.2;
  }
  function ligarAnimacao() {
    if (podeAnimar() && ctxA) {
      if (relogio) return;
      relogio = requestAnimationFrame(passo);
    } else {
      if (relogio) cancelAnimationFrame(relogio);
      relogio = 0;
    }
    // o que boia muda de camada quando a animação liga ou desliga
    pedir();
  }
  function trocarAnimar() {
    animar = !animar;
    try {
      localStorage.setItem('mapa-animar', animar ? '1' : '0');
    } catch {
      /* só não lembra */
    }
    ligarAnimacao();
  }

  const tracoDaTela = (z: number, dx: number, dy: number): Traco => Object.assign(traco(z, dx, dy, pino()), { imagem: (x: string) => { const n = imagemSolta(x); return n ? nivelPara(n, 1024) : null; }, selecionado: escolhido, selecionados: varios, marcarMestre: true });

  /** fora da folha (com folga para nomes e pinos) não precisa desenhar */
  /** o que faz o chão e a alvenaria da masmorra: fica sempre no desenho, mesmo fora da vista */
  const ehDoChao = (i: ItemMapa) => cavada && (i.tipo === 'chao' || (i.tipo === 'parede' && !i.material) || (i.tipo === 'simbolo' && i.simbolo === PORTA_SECRETA));
  const doMapa = () => ({ largura: m.largura, altura: m.altura, grade: !!m.enfeites?.grade });
  function cabe(i: ItemMapa, z: number, dx: number, dy: number, w: number, h: number): boolean {
    let x0: number, y0: number, x1: number, y1: number;
    if ('pontos' in i) {
      x0 = y0 = Infinity;
      x1 = y1 = -Infinity;
      for (let k = 0; k < i.pontos.length; k += 2) {
        x0 = Math.min(x0, i.pontos[k]);
        x1 = Math.max(x1, i.pontos[k]);
        y0 = Math.min(y0, i.pontos[k + 1]);
        y1 = Math.max(y1, i.pontos[k + 1]);
      }
    } else if (i.tipo === 'imagem') [x0, y0, x1, y1] = [i.x, i.y, i.x + i.largura, i.y + i.altura];
    else {
      const r = i.tipo === 'nome' ? i.tamanho * (i.texto.length * (i.estilo === 'reino' ? 0.8 : 0.5) + 1) : i.tipo === 'simbolo' ? i.tamanho : i.tipo === 'clima' ? i.raio * 1.6 : 0;
      [x0, y0, x1, y1] = [i.x - r, i.y - r, i.x + r, i.y + r];
    }
    return x1 * z + dx > -200 && x0 * z + dx < w + 200 && y1 * z + dy > -60 && y0 * z + dy < h + 80;
  }

  function coisas(c: CanvasRenderingContext2D) {
    const arrastado = (gesto?.tipo === 'item' && gesto.andou) || gesto?.tipo === 'ponto' ? gesto.id : null;
    const juntos = gesto?.tipo === 'varios' && gesto.andou ? varios : null;
    const sai = (i: ItemMapa) => (i.id === arrastado || !!juntos?.has(i.id)) && !(chaoArrastado && ehDoChao(i));
    const chaoArrastado = cavada && !!(arrastado || juntos) && m.itens.some((i) => (i.id === arrastado || !!juntos?.has(i.id)) && ehDoChao(i));
    const g = gesto;
    const mexido = !chaoArrastado ? '' : g?.tipo === 'ponto' ? g.pontos.join() : g?.tipo === 'item' || g?.tipo === 'varios' ? `${g.dx},${g.dy}` : '';
    // com névoa, a moldura sai da folha: vai por cima dela
    const comNevoa = gesto?.tipo === 'nevoa' || !!m.nevoa;
    const chave = `${versao}|${arrastado}|${mexido}|${juntos?.size ?? 0}|${!!relogio}|${comNevoa}|${L}x${A}x${dpr}`;
    const parada = folhaDe.x === camera.x && folhaDe.y === camera.y && folhaDe.z === camera.z;
    const w = L * (1 + 2 * SOBRA), h = A * (1 + 2 * SOBRA);
    if (!folha || folhaDe.chave !== chave || (!parada && performance.now() - andou > 140)) {
      folha ??= document.createElement('canvas');
      const lw = Math.round(w * dpr), lh = Math.round(h * dpr);
      if (folha.width !== lw || folha.height !== lh) {
        folha.width = lw;
        folha.height = lh;
      }
      const f = folha.getContext('2d')!;
      f.setTransform(dpr, 0, 0, dpr, 0, 0);
      f.clearRect(0, 0, w, h);
      const z = camera.z, dx = w / 2 - camera.x * z, dy = h / 2 - camera.y * z;
      // o que muda o chão da masmorra arrasta-se refazendo a folha, para o piso se juntar na hora
      const de = chaoArrastado ? comArrasto() : m;
      const tr = { ...tracoDaTela(z, dx, dy), rios: riosVisiveis(m), ruas: ruasVisiveis(m), terra: m.itens.some((i) => i.tipo === 'rio') ? terraDe() : undefined, ...(cavada ? { masmorra: doMapa() } : {}) };
      if (!cavada) desenharGrade(f, m, tr, [-dx / z, -dy / z, (w - dx) / z, (h - dy) / z]);
      desenharItens(f, { camadas: de.camadas, itens: de.itens.filter((i) => ehDoChao(i) || (!sai(i) && !(relogio && flutua(i, m, escolhido)) && cabe(i, z, dx, dy, w, h))) }, tr);
      if (!comNevoa) desenharMoldura(f, m, tr);
      folhaDe = { chave, ...camera };
    }
    const k = camera.z / folhaDe.z;
    const [px, py] = paraTela(folhaDe.x - w / 2 / folhaDe.z, folhaDe.y - h / 2 / folhaDe.z);
    c.drawImage(folha, px, py, w * k, h * k);
    // o que está sendo arrastado vai por cima, sem refazer o resto
    if (arrastado || juntos) {
      const mapa = comArrasto();
      desenharItens(c, { camadas: mapa.camadas, itens: mapa.itens.filter(sai) }, tracoDaTela(camera.z, ...paraTela(0, 0)));
    }
    const [nx, ny] = paraTela(0, 0);
    if (pintarANevoa(c, nx, ny)) desenharMoldura(c, m, tracoDaTela(camera.z, nx, ny));
    // parou de andar: desenha de novo, nítido
    if (folhaDe.x !== camera.x || folhaDe.y !== camera.y || folhaDe.z !== camera.z) {
      clearTimeout(depois);
      depois = setTimeout(() => {
        depois = undefined;
        pedir();
      }, 160);
    }
  }

  /** a faixa do alto que a barra de opções ocupa: o mapa enquadrado fica todo abaixo, para se desenhar até a beira */
  const folgaDoAlto = () => Math.max(56, barra + 16);
  /** o mesmo para os painéis do canto esquerdo (Ícones e Terreno) */
  const folgaDaEsquerda = () => (ferramenta === 'icone' ? 268 : ferramenta === 'terreno' ? 288 : 0);
  function enquadrar() {
    if (!L) return;
    const alto = folgaDoAlto(), lado = folgaDaEsquerda();
    const z = Math.max(0.01, Math.min((L - 40 - lado) / m.largura, (A - 40 - alto) / m.altura));
    camera = enquadrada = { x: m.largura / 2 - lado / 2 / z, y: m.altura / 2 - alto / 2 / z, z };
    ajustada = true;
    pedir();
  }
  // a barra mudou de altura ou um painel abriu, e a pessoa ainda não mexeu no mapa: enquadra de novo
  $effect(() => {
    void barra;
    void ferramenta;
    untrack(() => camera === enquadrada && enquadrar());
  });
  function zoom(fator: number, sx = L / 2, sy = A / 2) {
    const [wx, wy] = paraMapa(sx, sy);
    const minimo = Math.min((L - 40) / m.largura, (A - 40) / m.altura) * 0.5;
    const z = Math.max(minimo, Math.min(8, camera.z * fator));
    camera = { z, x: wx - (sx - L / 2) / z, y: wy - (sy - A / 2) / z };
    andou = performance.now();
    pedir();
  }
  function centrar(x: number, y: number) {
    camera = { x, y, z: Math.max(camera.z, Math.min(1, Math.max(L / m.largura, A / m.altura) * 2)) };
    pedir();
  }

  // ---------- mudanças ----------
  const salvar = (novo: Mapa, chave?: string) => oficina.mudarMapa(novo, chave);
  const trocarItem = (i: ItemMapa, chave?: string) => salvar({ ...m, itens: m.itens.map((x) => (x.id === i.id ? i : x)) }, chave);
  /** a camada em que a coisa nova entra; escondida, ela reaparece */
  function destino(tipo: ItemMapa['tipo'], camadas: CamadaMapa[], secreto = segredo): { camada: string; camadas: CamadaMapa[] } {
    let c = secreto ? camadas.find((x) => x.mestre) : (camadas.find((x) => x.id === camadaDe(tipo) && !x.mestre) ?? camadas.find((x) => !x.mestre));
    let lista = camadas;
    if (!c) {
      c = secreto ? { id: novoId(), nome: 'Só do mestre', visivel: true, mestre: true } : { id: novoId(), nome: 'Camada', visivel: true };
      lista = [...camadas, c];
    } else if (!c.visivel) lista = camadas.map((x) => (x.id === c!.id ? { ...x, visivel: true } : x));
    return { camada: c.id, camadas: lista };
  }
  function acrescentar(novo: ItemMapa extends infer T ? (T extends ItemMapa ? Omit<T, 'id' | 'camada'> : never) : never, entradas?: Entrada[], secreto = segredo) {
    // a muralha de cidade fica junto dos prédios, para uns cobrirem os outros
    const d = destino(novo.tipo === 'muralha' && novo.muro ? 'simbolo' : novo.tipo, m.camadas, secreto);
    const i = { ...novo, id: novoId(), camada: d.camada } as ItemMapa;
    const mapa = { ...m, camadas: d.camadas, itens: [...m.itens, i], editadoEm: agoraIso() };
    oficina.fazer({ mapas: [mapa], ...(entradas ? { entradas } : {}) });
    return i;
  }
  function excluirItem(alvo: string) {
    salvar({ ...m, itens: m.itens.filter((i) => i.id !== alvo) });
    escolhido = null;
  }
  /** vários ícones de uma vez, num passo só; devolve os ids */
  function acrescentarVarios(novos: NovoSimbolo[], fora?: ReadonlySet<string>, secreto = segredo): string[] {
    const d = destino('simbolo', m.camadas, secreto || novos.some((n) => NASCE_DO_MESTRE.has(n.simbolo)));
    const itens = novos.map((n): ItemMapa => ({ ...n, id: novoId(), camada: d.camada }));
    salvar({ ...m, camadas: d.camadas, itens: [...(fora ? m.itens.filter((i) => !fora.has(i.id)) : m.itens), ...itens] });
    return itens.map((i) => i.id);
  }

  // ---------- vários de uma vez ----------
  const limparVarios = () => (varios = new Set());
  function alternar(alvo: string) {
    const s = new Set(varios);
    if (escolhido) s.add(escolhido);
    if (s.has(alvo) && alvo !== escolhido) s.delete(alvo);
    else s.add(alvo);
    escolhido = null;
    varios = s;
    if (s.size === 1) {
      escolhido = [...s][0];
      limparVarios();
    }
  }
  function excluirVarios() {
    salvar({ ...m, itens: m.itens.filter((i) => !varios.has(i.id)) });
    limparVarios();
  }
  function duplicarVarios() {
    const r = duplicar(m.itens, varios, novoId);
    salvar({ ...m, itens: r.itens });
    varios = new Set(r.novos);
  }

  // ---------- parede e labirinto ----------
  /** um clique na beira de um quadrado põe a parede; no mesmo lugar, tira */
  function porOuTirar(x: number, y: number) {
    const b = beiraMaisPerto(x, y);
    if (!dentro((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)) return;
    const visiveis = new Set(m.camadas.filter((c) => c.visivel).map((c) => c.id));
    const ja = m.itens.find((i) => i.tipo === 'parede' && visiveis.has(i.camada) && mesmaBeira(i.pontos, b));
    if (ja) excluirItem(ja.id);
    else acrescentar(novaParede(b));
  }
  const novaParede = (b: number[]): Omit<Parede, 'id' | 'camada'> => ({ tipo: 'parede', pontos: [...b], ...(cavada && materialLab === 'pedra' ? {} : { material: materialLab }) });
  function paredesEmLinha(x0: number, y0: number, x1: number, y1: number) {
    const novas = beirasEmLinha(x0, y0, x1, y1).filter((b) => !m.itens.some((i) => i.tipo === 'parede' && mesmaBeira(i.pontos, b)));
    if (!novas.length) return;
    const d = destino('parede', m.camadas);
    salvar({ ...m, camadas: d.camadas, itens: [...m.itens, ...novas.map((b): ItemMapa => ({ ...novaParede(b), id: novoId(), camada: d.camada }))] });
  }
  /** monta o labirinto na área, no lugar do que ele tinha posto antes */
  function construirLabirinto(area: [number, number, number, number], semente: number, antes: ReadonlySet<string>, secreto: boolean) {
    const l = gerarLabirinto(area, passoLab, semente, materialLab === 'ruina' ? 0.12 : 0);
    if (!l) return onaviso('Desenhe uma área maior (ou menor) para o labirinto.', false);
    let camadas = m.camadas;
    const novos = itensDoLabirinto(l, materialLab, cavada, m.largura, m.altura).map((n): ItemMapa => {
      const d = destino(n.tipo, camadas, secreto);
      camadas = d.camadas;
      return { ...n, id: novoId(), camada: d.camada } as ItemMapa;
    });
    salvar({ ...m, camadas, itens: [...m.itens.filter((i) => !antes.has(i.id)), ...novos] });
    labirinto = { area, semente, ids: new Set(novos.map((i) => i.id)), segredo: secreto, desenho: l };
  }
  const refazerLabirinto = (semente = labirinto?.semente ?? 1) => labirinto && construirLabirinto(labirinto.area, semente, labirinto.ids, labirinto.segredo);
  /** em cima do labirinto em ajuste: por onde se entra e por onde se sai */
  function marcasDoLabirinto(c: CanvasRenderingContext2D, l: Labirinto, z: number, ox: number, oy: number) {
    const fio = [l.x, l.y, l.x + l.colunas * l.passo, l.y, l.x + l.colunas * l.passo, l.y + l.linhas * l.passo, l.x, l.y + l.linhas * l.passo];
    c.save();
    c.strokeStyle = '#d99a1e';
    c.lineWidth = 2;
    c.setLineDash([8, 6]);
    c.strokeRect(fio[0] * z + ox, fio[1] * z + oy, (fio[4] - fio[0]) * z, (fio[5] - fio[1]) * z);
    c.setLineDash([]);
    c.font = '700 12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [qual, texto] of [['entrada', 'Entrada'], ['saida', 'Saída']] as const) {
      const v = vaoDoLabirinto(l, qual);
      const x = ((v.dentro[0] + v.fora[0]) / 2) * z + ox, y = ((v.dentro[1] + v.fora[1]) / 2) * z + oy;
      const w = c.measureText(texto).width + 16;
      c.fillStyle = '#fff6da';
      c.strokeStyle = '#8a5a00';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(x - w / 2, y - 11, w, 22, 11);
      c.fill();
      c.stroke();
      c.fillStyle = '#3b2a00';
      c.fillText(texto, x, y + 0.5);
    }
    c.restore();
  }
  /** a sala, o corredor ou a parede que está sendo arrastada */
  function previaDoChao(c: CanvasRenderingContext2D, g: Gesto, z: number, ox: number, oy: number) {
    if (g.tipo !== 'sala' && g.tipo !== 'corredor' && g.tipo !== 'parede') return;
    c.save();
    c.translate(ox, oy);
    c.scale(z, z);
    c.fillStyle = 'rgba(120, 190, 140, 0.34)';
    c.lineJoin = 'round';
    const risco = (caminho: Path2D) => {
      c.strokeStyle = '#fff';
      c.lineWidth = 3.5 / z;
      c.stroke(caminho);
      c.strokeStyle = '#1f6f4a';
      c.lineWidth = 1.8 / z;
      c.stroke(caminho);
    };
    let medida = '';
    let onde: [number, number] = [0, 0];
    if (g.tipo === 'sala') {
      const [x0, y0, x1, y1] = salaDe(g.x0, g.y0, g.x1, g.y1);
      const p = new Path2D();
      if (ferramenta === 'sala' && formaSala === 'redonda') p.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, Math.PI * 2);
      else p.rect(x0, y0, x1 - x0, y1 - y0);
      c.fill(p);
      risco(p);
      medida = `${(x1 - x0) / QUADRADO} × ${(y1 - y0) / QUADRADO}`;
      onde = [(x0 + x1) / 2, (y0 + y1) / 2];
    } else if (g.tipo === 'corredor') {
      const h = larguraCorredor / 2, p = new Path2D();
      for (let k = 0; k < Math.max(2, g.pontos.length - 2); k += 2) {
        const [ax, ay] = [g.pontos[k], g.pontos[k + 1]], [bx, by] = [g.pontos[k + 2] ?? ax, g.pontos[k + 3] ?? ay];
        p.rect(Math.min(ax, bx) - h, Math.min(ay, by) - h, Math.abs(bx - ax) + h * 2, Math.abs(by - ay) + h * 2);
      }
      c.fill(p);
      risco(p);
    } else {
      const p = new Path2D();
      for (const b of beirasEmLinha(g.x0, g.y0, g.x1, g.y1)) {
        p.moveTo(b[0], b[1]);
        p.lineTo(b[2], b[3]);
      }
      c.strokeStyle = '#fff';
      c.lineWidth = 9 / z;
      c.stroke(p);
      c.strokeStyle = '#1f6f4a';
      c.lineWidth = 5 / z;
      c.stroke(p);
    }
    c.restore();
    if (medida) {
      const x = onde[0] * z + ox, y = onde[1] * z + oy;
      c.save();
      c.font = '700 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const w = c.measureText(medida).width + 16;
      c.fillStyle = '#fff';
      c.strokeStyle = '#1f6f4a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(x - w / 2, y - 12, w, 24, 12);
      c.fill();
      c.stroke();
      c.fillStyle = '#14291f';
      c.fillText(medida, x, y + 0.5);
      c.restore();
    }
  }

  // ---------- bairro ----------
  function contornoDaArea(c: CanvasRenderingContext2D, p: number[], z: number, ox: number, oy: number) {
    const fio = new Path2D();
    for (let k = 0; k < p.length; k += 2) {
      if (k) fio.lineTo(p[k] * z + ox, p[k + 1] * z + oy);
      else fio.moveTo(p[k] * z + ox, p[k + 1] * z + oy);
    }
    fio.closePath();
    c.save();
    c.fillStyle = 'rgba(217, 154, 30, 0.12)';
    c.fill(fio);
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    c.stroke(fio);
    c.strokeStyle = '#b4503a';
    c.lineWidth = 1.5;
    c.setLineDash([7, 5]);
    c.stroke(fio);
    c.restore();
  }
  /** em cima da área, enquanto o bairro ainda muda com as opções */
  function avisoDeAjuste(c: CanvasRenderingContext2D, p: number[], z: number, ox: number, oy: number) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
    for (let k = 0; k < p.length; k += 2) {
      x0 = Math.min(x0, p[k]);
      x1 = Math.max(x1, p[k]);
      y0 = Math.min(y0, p[k + 1]);
    }
    const texto = 'Bairro em ajuste: Pronto (Enter) para fixar';
    c.save();
    c.font = '600 12px system-ui, sans-serif';
    const w = c.measureText(texto).width + 20;
    const x = Math.max(6, Math.min(L - w - 6, ((x0 + x1) / 2) * z + ox - w / 2));
    const y = Math.max(folgaDoAlto(), Math.min(A - 30, y0 * z + oy - 26));
    c.fillStyle = '#fff6da';
    c.strokeStyle = '#8a5a00';
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(x, y, w, 22, 11);
    c.fill();
    c.stroke();
    c.fillStyle = '#3b2a00';
    c.textBaseline = 'middle';
    c.fillText(texto, x + 10, y + 11.5);
    c.restore();
  }
  /** monta o bairro na área, no lugar do que ele tinha posto antes */
  function construirBairro(area: number[], semente: number, antes: ReadonlySet<string>, secreto: boolean) {
    const resto = m.itens.filter((i) => !antes.has(i.id));
    const visiveis = new Set(m.camadas.filter((c) => c.visivel).map((c) => c.id));
    const daTela = resto.filter((i) => visiveis.has(i.camada));
    const linhas = daTela.filter(ehLinha);
    const rios = linhas.filter((i) => i.tipo === 'rio').flatMap((i) => {
      const t = tracadoDoRio(i);
      // em pedaços, cada um com a largura que o rio tem ali
      const r: { pontos: number[]; meia: number }[] = [];
      for (let k = 0; k + 1 < t.m.length; k += 12) r.push({ pontos: t.p.slice(k * 2, (k + 13) * 2), meia: Math.max(...t.m.slice(k, k + 13)) });
      return r;
    });
    const novos = gerarBairro({
      area,
      ruas: linhas.filter((i) => i.tipo === 'rua' || i.tipo === 'estrada' || i.tipo === 'trilha'),
      rios,
      muros: linhas.filter((i) => i.tipo === 'muralha'),
      ocupados: daTela.filter((i): i is Simbolo => i.tipo === 'simbolo'),
      naAgua: pintura ? naAgua : undefined,
      limite: [m.largura, m.altura],
    }, { densidade, riqueza, semente, civ });
    if (!novos.length) {
      if (antes.size) salvar({ ...m, itens: resto });
      onaviso('Não coube nenhuma casa nessa área.', false);
    }
    const ids = novos.length ? acrescentarVarios(novos, antes, secreto) : [];
    bairro = { area, semente, ids: new Set([...antes, ...ids]), segredo: secreto, quantas: ids.length };
  }
  const refazerBairro = (semente = bairro?.semente ?? 1) => bairro && construirBairro(bairro.area, semente, bairro.ids, bairro.segredo);

  /** as opções que a linha nova leva, além dos pontos e da largura */
  const jeitoDaLinha = (de: TipoCaminho) => (de === 'rio' ? jeitoRio : de === 'rua' ? (piso === 'calcada' ? {} : { piso }) : de === 'muralha' && ferramenta === 'muralha' ? { muro, largura: larguras.muroDeCidade, ...(civ === 'humana' ? {} : { civ }) } : de === 'invasao' ? { cor: corInvasao } : {});
  function escolherPiso(p: Piso) {
    piso = p;
    larguras.rua = PISOS.find((x) => x.id === p)!.largura;
  }
  function escolherMuro(x: Muro) {
    muro = x;
    larguras.muroDeCidade = MUROS.find((y) => y.id === x)!.largura;
  }
  /** a civilização do mapa: o que se vai pôr daqui em diante é dela */
  function escolherCiv(v: Civilizacao) {
    oficina.anotar({ mapas: [{ ...m, civilizacao: v }] });
    levarCiv(v);
    // o bairro que ainda está em ajuste é refeito com as casas novas
    refazerBairro();
  }
  /** a casa da mão e o muro que combinam com a civilização */
  function levarCiv(v: Civilizacao) {
    const p = escolha.imagem ? undefined : predioPorId.get(escolha.simbolo);
    if (p?.civ && p.civ !== v) escolha = { ...escolha, simbolo: POVOS[v].casa, variante: 0, tamanho: tamanhoDoIcone(POVOS[v].casa) };
    escolherMuro(v === 'orc' || v === 'nordica' ? 'palicada' : 'pedra');
  }

  // ---------- o que vai sobre o rio ----------
  /** ponte e cachoeira grudam no rio mais perto e se alinham a ele */
  function sobreRio(x: number, y: number, tamanho: number): { x: number; y: number } | null {
    let melhor: { x: number; y: number; d: number } | null = null;
    for (const r of riosVisiveis(m)) {
      const p = maisPerto(tracadoDoRio(r), x, y);
      if (p.d <= p.meia + Math.max(tamanho * 0.4, 20 / camera.z) && (!melhor || p.d < melhor.d)) melhor = p;
    }
    return melhor && { x: Math.round(melhor.x * 10) / 10, y: Math.round(melhor.y * 10) / 10 };
  }
  /** onde a ponte ou a cachoeira arrastada vai ficar */
  function soltoEm(i: ItemMapa): ItemMapa {
    if (i.tipo === 'simbolo' && !i.imagem && masmorra && pecaPorId(i.simbolo)) return { ...i, ...encaixada(i.simbolo, i.x, i.y) };
    if (i.tipo !== 'simbolo' || i.imagem || !PEDEM_RIO.has(i.simbolo)) return i;
    const p = sobreRio(i.x, i.y, i.tamanho);
    return p ? { ...i, ...p, noRio: true } : { ...i, noRio: undefined };
  }
  /** porta secreta e armadilha não nascem à vista dos jogadores */
  const NASCE_DO_MESTRE = new Set([PORTA_SECRETA, 'm-armadilha']);
  /** na masmorra a peça encaixa na grade; a porta, na beira do quadrado, já virada */
  function encaixada(simbolo: string, x: number, y: number): { x: number; y: number; giro?: number } {
    if (!masmorra || !pecaPorId(simbolo)) return { x: Math.round(x), y: Math.round(y) };
    return EH_PORTA.has(simbolo) ? encaixarPorta(x, y) : encaixarPeca(x, y);
  }
  const iconeEm = (x: number, y: number): Omit<Simbolo, 'id' | 'camada'> => ({
    tipo: 'simbolo' as const,
    ...(PEDEM_RIO.has(escolha.simbolo) && !escolha.imagem ? { x: Math.round(x), y: Math.round(y), ...sobreRioOuNada(x, y) } : {}),
    simbolo: escolha.simbolo,
    tamanho: escolha.tamanho,
    ...(escolha.variante ? { variante: escolha.variante } : {}),
    ...(escolha.giro ? { giro: escolha.giro } : {}),
    ...(escolha.espelho ? { espelho: true } : {}),
    ...(escolha.cor ? { cor: escolha.cor } : {}),
    ...(escolha.imagem ? { imagem: escolha.imagem } : {}),
    ...(PEDEM_RIO.has(escolha.simbolo) && !escolha.imagem ? {} : encaixada(escolha.simbolo, x, y)),
  }) as Omit<Simbolo, 'id' | 'camada'>;
  /** um carimbo: o ícone da mão com desenho e tamanho sorteados */
  const carimbar = (x: number, y: number, acaso: () => number): NovoSimbolo => variarCarimbo(iconeEm(x, y), escolha.imagem ? 1 : (predioPorId.get(escolha.simbolo)?.viradas?.frente.length ?? iconeDoCatalogo(escolha.simbolo)?.n ?? 1), acaso);
  /** de quanto em quanto o carimbo põe o próximo: prédios não se amontoam */
  const passoDoCarimbo = () => {
    if (masmorra && !escolha.imagem && pecaPorId(escolha.simbolo)) return QUADRADO;
    const p = escolha.imagem ? undefined : predioPorId.get(escolha.simbolo);
    return p ? Math.max(14, (p.pe[0] * escolha.tamanho) / p.lado) : Math.max(12, escolha.tamanho * 0.6);
  };
  function sobreRioOuNada(x: number, y: number) {
    const p = sobreRio(x, y, escolha.tamanho);
    return p ? { ...p, noRio: true } : {};
  }
  /** a estrada nova cruzou um rio: oferece a ponte */
  function oferecerPonte(estrada: Linha) {
    const caminho = amostrar(estrada.pontos, 8);
    const pontes: { x: number; y: number }[] = [];
    for (const r of riosVisiveis(m)) if (r.comportamento !== 'subterraneo') pontes.push(...cruzamentos(caminho, tracadoDoRio(r).p));
    if (!pontes.length) return;
    const [sx, sy] = paraTela(pontes[0].x, pontes[0].y);
    oferta = { x: Math.max(8, Math.min(sx + 16, L - 290)), y: Math.max(60, Math.min(sy + 16, A - 130)), camada: estrada.camada, pontes };
  }
  function porPontes() {
    const o = oferta;
    oferta = null;
    if (!o) return;
    const novas = o.pontes.map((p): ItemMapa => ({ id: novoId(), camada: o.camada, tipo: 'simbolo', x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, simbolo: 'ponte', tamanho: 56, noRio: true }));
    salvar({ ...m, itens: [...m.itens, ...novas] });
    tela?.focus();
  }
  function descerRio(x: number, y: number) {
    if (!pintura || !m.terreno) return;
    const c = m.terreno.celula;
    const pontos = rioQueDesce(pintura.tipos, pintura.altura, pintura.colunas, pintura.linhas, c, x, y, ehAgua);
    if (pontos) acrescentar({ tipo: 'rio', pontos, largura: larguras.rio, ...jeitoRio });
    else onaviso(naAgua(x, y) ? 'Clique em terra, onde o rio nasce.' : 'Não há água para o rio chegar: pinte mar ou um lago.', false);
  }

  // ---------- pontos de uma linha ----------
  /** a linha ou região escolhida, quando dá para mexer nos pontos dela */
  const editavel = () => (ferramenta === 'mover' && item && 'pontos' in item && m.camadas.find((c) => c.id === item.camada)?.visivel ? item : null);
  /** o meio do trecho que começa no ponto `k` */
  function meio(p: number[], k: number): [number, number] {
    const j = ((k + 1) * 2) % p.length;
    return [(p[k * 2] + p[j]) / 2, (p[k * 2 + 1] + p[j + 1]) / 2];
  }
  const fechada = (i: ItemMapa) => i.tipo === 'regiao' || (i.tipo === 'chao' && i.forma === 'caverna');
  /** sala, redonda, corredor e parede não ganham pontos no meio */
  const trechos = (i: ItemMapa & { pontos: number[] }) => (fechada(i) ? i.pontos.length / 2 : i.tipo === 'chao' || i.tipo === 'parede' ? 0 : i.pontos.length / 2 - 1);
  /** o ponto arrastado de uma sala, corredor ou parede fica na grade */
  function naGradeDe(i: ItemMapa, x: number, y: number): [number, number] {
    if (i.tipo === 'parede') return [naGrade(x), naGrade(y)];
    if (i.tipo !== 'chao' || i.forma === 'caverna') return [x, y];
    if (i.forma === 'corredor') return [noCorredor(x, i.largura ?? QUADRADO), noCorredor(y, i.largura ?? QUADRADO)];
    return [naGrade(x), naGrade(y)];
  }
  function pontoEm(sx: number, sy: number): { k: number; novo?: [number, number] } | null {
    const i = editavel();
    if (!i) return null;
    const p = i.pontos;
    const perto = (x: number, y: number, r: number) => {
      const [a, b] = paraTela(x, y);
      return Math.hypot(a - sx, b - sy) <= r;
    };
    for (let k = p.length / 2 - 1; k >= 0; k--) if (perto(p[k * 2], p[k * 2 + 1], 9)) return { k };
    for (let k = 0; k < trechos(i); k++) {
      const [x, y] = meio(p, k);
      const j = ((k + 1) * 2) % p.length;
      if (Math.hypot(p[j] - p[k * 2], p[j + 1] - p[k * 2 + 1]) * camera.z > 34 && perto(x, y, 8)) return { k, novo: [x, y] };
    }
    return null;
  }
  function removerPonto(k: number) {
    const i = editavel();
    if (!i) return false;
    if (i.tipo === 'chao' && (i.forma === 'sala' || i.forma === 'redonda')) return false;
    const pontos = tirarPonto(i.pontos, k, fechada(i) ? 3 : 2);
    if (!pontos) return false;
    trocarItem({ ...i, pontos });
    pontoEscolhido = null;
    return true;
  }
  /** o fio da linha escolhida, os pontos (arraste), os meios (clique põe um) e, no rio, a seta da correnteza */
  function desenharPontos(c: CanvasRenderingContext2D, ox: number, oy: number, z: number) {
    if (!editavel()) return;
    const i = comArrasto().itens.find((a) => a.id === escolhido);
    if (!i || !('pontos' in i)) return;
    const p = i.pontos;
    c.save();
    c.lineJoin = 'round';
    // o fio liga os pontos que se arrastam (a linha desenhada passa suave entre eles)
    const fio = new Path2D();
    if (i.tipo === 'chao' && (i.forma === 'sala' || i.forma === 'redonda')) fio.rect(p[0] * z + ox, p[1] * z + oy, (p[2] - p[0]) * z, (p[3] - p[1]) * z);
    else {
      for (let k = 0; k < p.length; k += 2) {
        if (k) fio.lineTo(p[k] * z + ox, p[k + 1] * z + oy);
        else fio.moveTo(p[k] * z + ox, p[k + 1] * z + oy);
      }
      if (fechada(i)) fio.closePath();
    }
    for (const [cor, w, traco] of [['rgba(255, 255, 255, 0.85)', 3, []], ['#1f6f4a', 1.5, [6, 4]]] as const) {
      c.strokeStyle = cor;
      c.lineWidth = w;
      c.setLineDash([...traco]);
      c.stroke(fio);
    }
    c.setLineDash([]);
    const bola = (x: number, y: number, r: number, dentro: string) => {
      c.beginPath();
      c.arc(x * z + ox, y * z + oy, r, 0, Math.PI * 2);
      c.fillStyle = dentro;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#1f6f4a';
      c.stroke();
    };
    for (let k = 0; k < trechos(i); k++) {
      const j = ((k + 1) * 2) % p.length;
      if (Math.hypot(p[j] - p[k * 2], p[j + 1] - p[k * 2 + 1]) * z <= 34) continue;
      const [x, y] = meio(p, k);
      bola(x, y, 4, '#ffffff');
      c.beginPath();
      c.moveTo(x * z + ox - 2.5, y * z + oy);
      c.lineTo(x * z + ox + 2.5, y * z + oy);
      c.moveTo(x * z + ox, y * z + oy - 2.5);
      c.lineTo(x * z + ox, y * z + oy + 2.5);
      c.lineWidth = 1.2;
      c.stroke();
    }
    for (let k = 0; k * 2 < p.length; k++) bola(p[k * 2], p[k * 2 + 1], 6, k === pontoEscolhido ? '#1f6f4a' : '#ffffff');
    if (i.tipo === 'rio') {
      // para onde a água vai
      const t = tracadoDoRio(i);
      const meioDoRio = Math.floor(t.s.length / 2);
      const a = maisPerto(t, t.p[meioDoRio * 2], t.p[meioDoRio * 2 + 1]);
      c.translate(a.x * z + ox, a.y * z + oy);
      c.rotate(a.angulo);
      c.beginPath();
      c.moveTo(11, 0);
      c.lineTo(-7, -9);
      c.lineTo(-3, 0);
      c.lineTo(-7, 9);
      c.closePath();
      c.fillStyle = '#ffffff';
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = '#1f6f4a';
      c.stroke();
    }
    c.restore();
  }

  const nomeEm = (x: number, y: number, texto: string) => ({
    tipo: 'nome' as const,
    x,
    y,
    texto,
    tamanho: nomeTamanho,
    ...(nomeEstilo !== 'cidade' ? { estilo: nomeEstilo } : {}),
    ...(nomeCor ? { cor: nomeCor } : {}),
    ...(nomeCurva ? { curva: nomeCurva } : {}),
  });

  async function adicionarMeuIcone() {
    const caminhoDaImagem = await escolherImagem({ titulo: 'Imagem para os meus ícones' });
    if (!caminhoDaImagem) return;
    const atuais = oficina.meta.icones ?? [];
    if (!atuais.some((i) => i.imagem === caminhoDaImagem)) {
      if (atuais.length >= LIMITE_MEUS_ICONES) return onaviso(`São no máximo ${LIMITE_MEUS_ICONES} ícones seus.`, false);
      const nome = caminhoDaImagem.slice(caminhoDaImagem.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '').slice(0, 60) || 'Ícone';
      oficina.mudarMeta({ icones: [...atuais, { id: novoId(), nome, imagem: caminhoDaImagem }] });
    }
    escolha = { ...escolha, simbolo: 'meu', imagem: caminhoDaImagem, variante: 0, tamanho: 72 };
  }
  function removerMeuIcone(alvo: string) {
    const fora = meusIcones.find((i) => i.id === alvo);
    oficina.mudarMeta({ icones: meusIcones.filter((i) => i.id !== alvo) });
    if (fora && escolha.imagem === fora.imagem) escolha = { ...ESCOLHA_INICIAL };
  }

  // ---------- mouse ----------
  type Gesto =
    | { tipo: 'varios'; sx: number; sy: number; dx: number; dy: number; andou: boolean }
    | { tipo: 'area'; x0: number; y0: number; x1: number; y1: number; sobre?: string }
    | { tipo: 'carimbo'; itens: NovoSimbolo[]; x: number; y: number; acaso: () => number }
    | { tipo: 'tela'; sx: number; sy: number; cx: number; cy: number; andou: boolean; escolher?: string }
    | { tipo: 'item'; id: string; sx: number; sy: number; dx: number; dy: number; andou: boolean }
    | { tipo: 'pincel'; x: number; y: number; mexeu: boolean }
    | { tipo: 'linha'; de: TipoCaminho | 'regiao' | 'bairro' | 'caverna'; pontos: number[] }
    | { tipo: 'sala'; x0: number; y0: number; x1: number; y1: number; sx: number; sy: number }
    | { tipo: 'parede'; x0: number; y0: number; x1: number; y1: number; sx: number; sy: number }
    | { tipo: 'corredor'; pontos: number[] }
    | { tipo: 'ponto'; id: string; k: number; pontos: number[]; sx: number; sy: number; andou: boolean }
    | { tipo: 'clima'; x0: number; y0: number; raio: number; sx: number; sy: number }
    | { tipo: 'nevoa'; nevoa: Nevoa; d: Uint8Array; x: number; y: number; cobrir: boolean; serie: number; passo: number }
    | { tipo: 'medida' };
  let gesto: Gesto | null = null;
  let ponteiro: [number, number] | null = null;
  let espaco = false;
  let cursor = $state('default');
  const local = (ev: { clientX: number; clientY: number }): [number, number] => {
    const r = tela!.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  };
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x <= m.largura && y <= m.altura;
  const preso = (x: number, y: number): [number, number] => [Math.max(0, Math.min(m.largura - 1, x)), Math.max(0, Math.min(m.altura - 1, y))];

  function itemEm(sx: number, sy: number): ItemMapa | null {
    if (!ctx) return null;
    const [ox, oy] = paraTela(0, 0);
    const t = traco(camera.z, ox, oy, pino());
    const [mx, my] = paraMapa(sx, sy);
    // de cima para baixo: a última camada e, nela, os pinos antes das linhas
    const peso: Record<string, number> = { marcador: 9, nome: 8, simbolo: 7, parede: 6.5, muralha: 6, invasao: 5.5, estrada: 5, trilha: 4, fronteira: 3, rua: 2.5, rio: 2, imagem: 1, regiao: 0 };
    // áreas grandes (tempo e região) só se pegam quando não há outra coisa ali
    let area: ItemMapa | null = null;
    for (let k = m.camadas.length - 1; k >= 0; k--) {
      const c = m.camadas[k];
      if (!c.visivel) continue;
      const daqui = m.itens.filter((i) => i.camada === c.id).sort((a, b) => (peso[b.tipo] ?? 0) - (peso[a.tipo] ?? 0) || (a.tipo === 'simbolo' && b.tipo === 'simbolo' ? ordemDe(b) - ordemDe(a) : 0));
      for (const i of daqui) {
        if (i.tipo === 'rio') {
          // o rio pega-se por onde ele é desenhado, que com "Mais curvas" não é a linha dos pontos
          const p = maisPerto(tracadoDoRio(i), mx, my);
          if (p.d <= Math.max(7 / camera.z, p.meia + 3)) return i;
          continue;
        }
        if (ehLinha(i)) {
          const perto = Math.max(7 / camera.z, i.largura * (i.tipo === 'rua' ? 0.5 : 1));
          // a muralha de cidade está em pé: pega-se também pelo alto dela
          if (distanciaALinha(i.pontos, mx, my) <= perto || (i.muro && (distanciaALinha(i.pontos, mx, my + 24) <= perto || distanciaALinha(i.pontos, mx + 10, my) <= perto))) return i;
          continue;
        }
        if (i.tipo === 'parede') {
          if (distanciaALinha(i.pontos, mx, my) <= Math.max(7 / camera.z, 12)) return i;
          continue;
        }
        if (i.tipo === 'chao') {
          if (cavada && dentroDoChao(i, mx, my)) return i;
          continue;
        }
        if (i.tipo === 'clima') {
          if (Math.hypot(mx - i.x, my - i.y) <= i.raio * 0.7 && area?.tipo !== 'clima') area = i;
          continue;
        }
        if (i.tipo === 'regiao') {
          // a região é grande: pega-se pela borda ou pelo nome, para o miolo continuar servindo para andar
          if (distanciaALinha([...i.pontos, i.pontos[0], i.pontos[1]], mx, my) <= 10 / camera.z) return i;
          const c0 = centroDaRegiao(i.pontos);
          if (i.texto && Math.abs(mx - c0.x) < i.texto.length * 16 && Math.abs(my - c0.y) < 30) return i;
          continue;
        }
        const b = caixaDoItem(ctx, i, t);
        if (b && sx >= b[0] - 3 && sx <= b[0] + b[2] + 3 && sy >= b[1] - 3 && sy <= b[1] + b[3] + 3) return i;
      }
    }
    return area;
  }

  /** arrastando isto (ou vários numa masmorra), o passo é de um quadrado */
  function naGradeSeArrasta(id: string | null) {
    const i = id ? m.itens.find((a) => a.id === id) : null;
    return i ? i.tipo === 'parede' || i.tipo === 'chao' : masmorra;
  }

  function pincelada(x: number, y: number) {
    if (!pintura || !m.terreno) return false;
    const c = m.terreno.celula;
    const p: Pincel = relevo ? { relevo } : { terreno };
    const r = pintarTerreno(pintura.tipos, pintura.altura, pintura.colunas, pintura.linhas, x / c, y / c, pincel / c, p, { forca, irregular });
    if (r) sujo = sujo ? [Math.min(sujo[0], r[0]), Math.min(sujo[1], r[1]), Math.max(sujo[2], r[2]), Math.max(sujo[3], r[3])] : r;
    return !!r;
  }
  let sujo: [number, number, number, number] | null = null;
  function repintar() {
    if (sujo && pintura) {
      pintura.pintar(sujo);
      geracao++;
    }
    sujo = null;
  }

  const guardarTerreno = () => salvar({ ...m, terreno: { ...m.terreno!, tipos: paraBase64(pintura!.tipos), altura: paraBase64(pintura!.altura) } });
  /** balde e conta-gotas: um clique só */
  function noTerreno(x: number, y: number) {
    if (!pintura || !m.terreno || !dentro(x, y)) return;
    const cx = Math.min(pintura.colunas - 1, Math.floor(x / m.terreno.celula)), cy = Math.min(pintura.linhas - 1, Math.floor(y / m.terreno.celula));
    if (modo === 'conta') {
      terreno = pintura.tipos[cy * pintura.colunas + cx];
      relevo = null;
      modo = 'pincel';
      return;
    }
    const r = preencher(pintura.tipos, pintura.altura, pintura.colunas, pintura.linhas, cx, cy, terreno);
    if (!r) return;
    pintura.pintar(r);
    geracao++;
    guardarTerreno();
  }

  function apertou(ev: PointerEvent) {
    if (ev.button > 1) return;
    ev.preventDefault();
    tela!.focus({ preventScroll: true });
    painel = null;
    oferta = null;
    if (caixa?.tipo === 'nome') nomear();
    caixa = null;
    const [sx, sy] = local(ev);
    const [x, y] = paraMapa(sx, sy);
    try {
      tela!.setPointerCapture(ev.pointerId);
    } catch {
      /* ponteiro sintético */
    }
    const arrastarTela = () => (gesto = { tipo: 'tela', sx, sy, cx: camera.x, cy: camera.y, andou: false });
    if (ev.button === 1 || espaco) return void arrastarTela();
    switch (ferramenta) {
      case 'mover': {
        if (ev.shiftKey) {
          // arrastar escolhe a área, mesmo começando em cima de uma rua ou muralha; só o clique põe ou tira o item
          gesto = { tipo: 'area', x0: x, y0: y, x1: x, y1: y, sobre: itemEm(sx, sy)?.id };
          break;
        }
        if (varios.size) {
          const i = itemEm(sx, sy);
          if (i && varios.has(i.id)) {
            gesto = { tipo: 'varios', sx, sy, dx: 0, dy: 0, andou: false };
            break;
          }
          limparVarios();
        }
        // os pontos da linha escolhida têm a vez
        const q = pontoEm(sx, sy);
        const linha = editavel();
        if (q && linha) {
          const k = q.novo ? q.k + 1 : q.k;
          pontoEscolhido = k;
          gesto = { tipo: 'ponto', id: linha.id, k, pontos: q.novo ? inserirPonto(linha.pontos, q.k, ...q.novo) : linha.pontos, sx, sy, andou: !!q.novo };
          break;
        }
        const i = itemEm(sx, sy);
        pontoEscolhido = null;
        // o piso é grande: arrastar em cima dele anda pelo mapa; só a sala já escolhida é que se arrasta
        if (i?.tipo === 'chao' && i.id !== escolhido) gesto = { tipo: 'tela', sx, sy, cx: camera.x, cy: camera.y, andou: false, escolher: i.id };
        else if (i) {
          escolhido = i.id;
          gesto = { tipo: 'item', id: i.id, sx, sy, dx: 0, dy: 0, andou: false };
        } else arrastarTela();
        break;
      }
      case 'terreno':
        if (modo !== 'pincel' && !relevo) noTerreno(x, y);
        else gesto = { tipo: 'pincel', x, y, mexeu: pincelada(x, y) };
        break;
      case 'rio':
      case 'estrada':
      case 'rua':
      case 'muralha':
      case 'bairro':
      case 'regiao':
        if (ferramenta === 'rio' && descer) {
          arrastarTela();
          break;
        }
        gesto = { tipo: 'linha', de: ferramenta === 'estrada' ? caminho : ferramenta === 'regiao' ? (modoRegiao === 'area' ? 'regiao' : 'fronteira') : ferramenta, pontos: [x, y] };
        break;
      case 'icone':
        if (carimbo && dentro(x, y)) {
          const acaso = sorteio(Date.now() % 1e9);
          gesto = { tipo: 'carimbo', itens: [carimbar(x, y, acaso)], x, y, acaso };
        } else arrastarTela();
        break;
      case 'sala':
      case 'labirinto':
      case 'parede':
        if (!dentro(x, y)) arrastarTela();
        else if (ferramenta === 'parede') gesto = { tipo: 'parede', x0: x, y0: y, x1: x, y1: y, sx, sy };
        else gesto = { tipo: 'sala', x0: x, y0: y, x1: x, y1: y, sx, sy };
        break;
      case 'corredor':
        if (!dentro(x, y)) arrastarTela();
        else gesto = { tipo: 'corredor', pontos: seguirCorredor([], x, y, larguraCorredor) };
        break;
      case 'caverna':
        gesto = { tipo: 'linha', de: 'caverna', pontos: [x, y] };
        break;
      case 'clima':
        if (!dentro(x, y)) arrastarTela();
        else gesto = { tipo: 'clima', x0: x, y0: y, raio: 0, sx, sy };
        break;
      case 'nevoa': {
        const base = m.nevoa ?? (modoNevoa === 'cobrir' ? novaNevoa(m.largura, m.altura, false) : null);
        if (!base) arrastarTela();
        else {
          const g = (gesto = { tipo: 'nevoa', nevoa: base, d: lerNevoa(base), x, y, cobrir: modoNevoa === 'cobrir', serie: ++tracos, passo: 0 });
          passarNevoa(g, x, y);
        }
        break;
      }
      case 'medir':
        gesto = { tipo: 'medida' };
        medida = [x, y, x, y];
        break;
      // símbolo, nome e marcador: ao soltar, para o arrasto da tela continuar valendo
      default:
        arrastarTela();
    }
    pedir();
  }

  function moveu(ev: PointerEvent) {
    const [sx, sy] = local(ev);
    ponteiro = [sx, sy];
    const g = gesto;
    if (g && ev.buttons === 0) return soltou(ev);
    if (!g) {
      cursor = espaco ? 'grab' : ferramenta === 'mover' ? (pontoEm(sx, sy) ? 'pointer' : itemEm(sx, sy) ? 'move' : 'grab') : 'crosshair';
      if (ferramenta === 'terreno' || ferramenta === 'icone' || ferramenta === 'nevoa') pedir();
      return;
    }
    const [x, y] = paraMapa(sx, sy);
    switch (g.tipo) {
      case 'tela':
        if (!g.andou && Math.hypot(sx - g.sx, sy - g.sy) < 4) return;
        g.andou = true;
        cursor = 'grabbing';
        camera = { z: camera.z, x: g.cx - (sx - g.sx) / camera.z, y: g.cy - (sy - g.sy) / camera.z };
        andou = performance.now();
        break;
      case 'item':
      case 'varios':
        if (!g.andou && Math.hypot(sx - g.sx, sy - g.sy) < 4) return;
        g.andou = true;
        g.dx = (sx - g.sx) / camera.z;
        g.dy = (sy - g.sy) / camera.z;
        // o que é da grade anda de quadrado em quadrado
        if (naGradeSeArrasta(g.tipo === 'item' ? g.id : null)) {
          g.dx = naGrade(g.dx);
          g.dy = naGrade(g.dy);
        }
        break;
      case 'sala':
      case 'parede':
        [g.x1, g.y1] = preso(x, y);
        break;
      case 'corredor':
        g.pontos = seguirCorredor(g.pontos, ...preso(x, y), larguraCorredor);
        break;
      case 'area':
        g.x1 = x;
        g.y1 = y;
        break;
      case 'carimbo': {
        // um a cada tanto, um pouco fora da linha, para não sair em fila
        const passo = passoDoCarimbo();
        while (Math.hypot(x - g.x, y - g.y) >= passo && g.itens.length < 300) {
          const a = Math.atan2(y - g.y, x - g.x);
          g.x += Math.cos(a) * passo;
          g.y += Math.sin(a) * passo;
          // árvores e matas se espalham; casas e barracas seguem a mão
          const solto = SOLTOS.has(escolha.simbolo) || iconeDoCatalogo(escolha.simbolo)?.cat === 'natureza';
          if (dentro(g.x, g.y)) g.itens.push(carimbar(g.x + (g.acaso() - 0.5) * passo * (solto ? 0.8 : 0.3), g.y + (g.acaso() - 0.5) * passo * (solto ? 1.8 : 0.5), g.acaso));
        }
        break;
      }
      case 'pincel': {
        // o traço é contínuo mesmo com o mouse rápido
        const passos = Math.max(1, Math.ceil(Math.hypot(x - g.x, y - g.y) / Math.max(4, pincel / 3)));
        for (let i = 1; i <= passos; i++) if (pincelada(g.x + ((x - g.x) * i) / passos, g.y + ((y - g.y) * i) / passos)) g.mexeu = true;
        g.x = x;
        g.y = y;
        break;
      }
      case 'linha': {
        const p = g.pontos;
        if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) * camera.z >= 4) p.push(x, y);
        break;
      }
      case 'medida':
        medida = [medida![0], medida![1], x, y];
        break;
      case 'clima':
        g.raio = Math.hypot(x - g.x0, y - g.y0);
        break;
      case 'nevoa':
        passarNevoa(g, x, y);
        break;
      case 'ponto':
        if (!g.andou && Math.hypot(sx - g.sx, sy - g.sy) < 3) return;
        g.andou = true;
        g.pontos = moverPonto(g.pontos, g.k, ...naGradeDe(m.itens.find((i) => i.id === g.id)!, x, y));
        break;
    }
    pedir();
  }

  function soltou(ev: PointerEvent) {
    const g = gesto;
    gesto = null;
    if (!g) return;
    const [sx, sy] = local(ev);
    const [x, y] = paraMapa(sx, sy);
    cursor = ferramenta === 'mover' ? 'grab' : 'crosshair';
    if (g.tipo === 'pincel') {
      repintar();
      if (g.mexeu && pintura) guardarTerreno();
    } else if (g.tipo === 'item') {
      const i = m.itens.find((a) => a.id === g.id);
      // um arrasto, um passo de desfazer
      if (g.andou && i) trocarItem(soltoEm(moverItem(i, g.dx, g.dy)));
    } else if (g.tipo === 'varios') {
      if (g.andou) salvar({ ...m, itens: m.itens.map((i) => (varios.has(i.id) ? moverItem(i, g.dx, g.dy) : i)) });
    } else if (g.tipo === 'area' && g.sobre && Math.hypot(g.x1 - g.x0, g.y1 - g.y0) * camera.z < 4) {
      alternar(g.sobre);
    } else if (g.tipo === 'area') {
      const c: Caixa = { x0: Math.min(g.x0, g.x1), y0: Math.min(g.y0, g.y1), x1: Math.max(g.x0, g.x1), y1: Math.max(g.y0, g.y1) };
      const visiveis = new Set(m.camadas.filter((x) => x.visivel).map((x) => x.id));
      const s = new Set([...varios, ...(escolhido ? [escolhido] : []), ...naArea(m.itens.filter((i) => visiveis.has(i.camada)), c).map((i) => i.id)]);
      escolhido = s.size === 1 ? [...s][0] : null;
      varios = s.size > 1 ? s : new Set();
    } else if (g.tipo === 'carimbo') {
      acrescentarVarios(g.itens);
      if (!escolha.imagem) recentes = guardarRecente(recentes, escolha.simbolo);
    } else if (g.tipo === 'ponto') {
      const i = m.itens.find((a) => a.id === g.id);
      if (g.andou && i && 'pontos' in i) trocarItem({ ...i, pontos: g.pontos });
    } else if (g.tipo === 'sala' || g.tipo === 'parede') {
      const arrastou = Math.hypot(sx - g.sx, sy - g.sy) >= 5;
      if (g.tipo === 'parede') {
        if (arrastou) paredesEmLinha(g.x0, g.y0, g.x1, g.y1);
        else porOuTirar(g.x0, g.y0);
      } else if (ferramenta === 'labirinto') {
        // um clique, sem arrasto, põe ou tira uma parede
        if (arrastou) construirLabirinto(salaDe(g.x0, g.y0, g.x1, g.y1), (Date.now() % 1e9) | 1, new Set(), segredo);
        else {
          labirinto = null;
          porOuTirar(g.x0, g.y0);
        }
      } else acrescentar({ tipo: 'chao', forma: formaSala, pontos: salaDe(g.x0, g.y0, g.x1, g.y1), piso: pisoSala });
    } else if (g.tipo === 'corredor') {
      acrescentar({ tipo: 'chao', forma: 'corredor', pontos: g.pontos, largura: larguraCorredor, piso: pisoCorredor });
    } else if (g.tipo === 'linha') {
      // menos pontos, para sobrar o que se pegue depois
      let pontos = simplificar(g.pontos, (g.de === 'regiao' || g.de === 'bairro' || g.de === 'caverna' ? 2 : 3.5) / camera.z);
      // rio desenhado do mar para a terra: a foz é a ponta que está na água
      if (g.de === 'rio' && pontos.length >= 4 && naAgua(pontos[0], pontos[1]) && !naAgua(pontos[pontos.length - 2], pontos[pontos.length - 1])) pontos = inverter(pontos);
      if (g.de === 'caverna') {
        if (pontos.length >= 6 && centroDaRegiao(pontos).area > 1500) acrescentar({ tipo: 'chao', forma: 'caverna', pontos, piso: pisoCaverna, semente: (Date.now() % 1e9) | 1 });
      } else if (g.de === 'regiao') {
        // fica escolhida, para pôr o nome ao lado
        if (pontos.length >= 6 && centroDaRegiao(pontos).area * camera.z * camera.z > 200) escolhido = acrescentar({ tipo: 'regiao', pontos, cor: corRegiao }).id;
      } else if (g.de === 'bairro') {
        if (pontos.length >= 6 && centroDaRegiao(pontos).area > 3000) construirBairro(pontos, (Date.now() % 1e9) | 1, new Set(), segredo);
      } else if (pontos.length >= 4) {
        const nova = acrescentar({ tipo: g.de, pontos, largura: larguras[g.de], ...jeitoDaLinha(g.de) }) as Linha;
        if (g.de === 'estrada' || g.de === 'trilha') oferecerPonte(nova);
      }
    } else if (g.tipo === 'clima') {
      // um clique só põe uma área do tamanho de costume
      const arrastou = Math.hypot(sx - g.sx, sy - g.sy) >= 8;
      const raio = Math.round(arrastou ? Math.max(40, g.raio) : RAIO_DE_CLIMA[climaNovo]);
      escolhido = acrescentar({ tipo: 'clima', x: Math.round(g.x0), y: Math.round(g.y0), raio, clima: climaNovo }).id;
    } else if (g.tipo === 'nevoa') {
      // um traço, um passo de desfazer
      if (g.passo) guardarNevoa(g.d.includes(1) ? comDados(g.nevoa, g.d) : undefined);
    } else if (g.tipo === 'medida') {
      if (medida && Math.hypot(medida[2] - medida[0], medida[3] - medida[1]) * camera.z < 6) medida = null;
      else if (!m.escala) abrirCaixa('escala', sx, sy, x, y);
    } else if (!g.andou && ev.button === 0 && !espaco) {
      if (ferramenta === 'mover') {
        escolhido = g.tipo === 'tela' ? (g.escolher ?? null) : null;
        limparVarios();
      }
      else if (dentro(x, y)) {
        if (ferramenta === 'rio') descerRio(x, y);
        else if (ferramenta === 'icone') {
          acrescentar(iconeEm(x, y), undefined, segredo || NASCE_DO_MESTRE.has(escolha.simbolo));
          if (!escolha.imagem) recentes = guardarRecente(recentes, escolha.simbolo);
        } else if (ferramenta === 'nome' || ferramenta === 'marcador') abrirCaixa(ferramenta, sx, sy, x, y);
        else if (ferramenta === 'viagem') porParada(x, y);
      }
    }
    pedir();
  }

  // ---------- gerar continente ----------
  let gerarAberto = $state(false);
  /** terreno novo e os rios e nomes do sorteio; o que o mestre pôs continua. Um passo do desfazer. */
  function usarContinente(c: Continente, medidas: { largura: number; altura: number }) {
    gerarAberto = false;
    const base = medidas.largura === m.largura && medidas.altura === m.altura ? m : redimensionar(m, medidas.largura, medidas.altura, [0.5, 0.5]).mapa;
    const rios = destino('rio', base.camadas, false), lugares = destino('simbolo', rios.camadas, false);
    const meus = base.itens.filter((i) => !(i as { gerado?: boolean }).gerado);
    salvar({ ...base, camadas: lugares.camadas, terreno: c.terreno, itens: [...meus, ...c.itens.map((i) => ({ ...i, camada: i.tipo === 'rio' ? rios.camada : lugares.camada }))] });
    escolhido = null;
    limparVarios();
    ajustada = false;
    void Promise.resolve().then(enquadrar);
  }

  // ---------- névoa de "não explorado" ----------
  let modoNevoa = $state<'revelar' | 'cobrir'>('revelar');
  let raioNevoa = $state(90);
  let tracos = 0;
  function passarNevoa(g: Extract<Gesto, { tipo: 'nevoa' }>, x: number, y: number) {
    const passos = Math.max(1, Math.ceil(Math.hypot(x - g.x, y - g.y) / Math.max(4, raioNevoa / 3)));
    for (let i = 1; i <= passos; i++) if (pintarNevoa(g.d, g.nevoa, g.x + ((x - g.x) * i) / passos, g.y + ((y - g.y) * i) / passos, raioNevoa, g.cobrir)) g.passo++;
    g.x = x;
    g.y = y;
  }
  const guardarNevoa = (nevoa: Nevoa | undefined) => salvar({ ...m, nevoa });
  function cobrirTudo() {
    guardarNevoa(novaNevoa(m.largura, m.altura));
    modoNevoa = 'revelar';
  }
  let nevoaLida: { dados: string; d: Uint8Array } | null = null;
  /** a névoa por cima de tudo o que já se desenhou; o mestre vê através dela */
  function pintarANevoa(c: CanvasRenderingContext2D, ox: number, oy: number) {
    const g = gesto?.tipo === 'nevoa' ? gesto : null;
    const n = g?.nevoa ?? m.nevoa;
    if (!n) return false;
    if (!g && nevoaLida?.dados !== n.dados) nevoaLida = { dados: n.dados, d: lerNevoa(n) };
    desenharNevoa(c, n, g ? g.d : nevoaLida!.d, g ? `traço ${g.serie}.${g.passo}` : n.dados, { estilo, largura: m.largura, altura: m.altura, z: camera.z, dx: ox, dy: oy }, !!n.opaca);
    return true;
  }

  // ---------- rota de viagem ----------
  let seguirEstradas = $state(true);
  let paradas = $state.raw<number[]>([]);
  /** quão perto (no mapa) uma parada tem de estar da estrada para ir por ela */
  const ALCANCE = 32;
  const rotaDaVez = $derived(paradas.length >= 4 ? tracarRota(paradas, seguirEstradas ? malhaDeEstradas(m) : null, ALCANCE) : []);
  const distanciaDe = (pontos: number[]) => (m.escala ? formatarDistancia(comprimento(pontos), m.escala) : '');
  const diasDe = (pontos: number[], meio: Meio) => textoDeDias(emKm(comprimento(pontos), m.escala!) / porDia(m, meio));
  function porParada(x: number, y: number) {
    const k = paradas.length;
    // o segundo clique de um clique duplo cai no mesmo lugar
    if (k && Math.hypot(x - paradas[k - 2], y - paradas[k - 1]) * camera.z < 6) return;
    paradas = [...paradas, Math.round(x), Math.round(y)];
  }
  function tirarParada() {
    paradas = paradas.slice(0, -2);
    pedir();
  }
  function terminarRota() {
    if (rotaDaVez.length < 4) return;
    const i = acrescentar({ tipo: 'rota', pontos: rotaDaVez, largura: larguras.rota });
    paradas = [];
    // fica escolhida, mostrando a distância e os dias
    ferramenta = 'mover';
    escolhido = i.id;
    pedir();
  }
  function mudarPorDia(meio: Meio, v: number) {
    if (v >= 1 && v <= 100000) salvar({ ...m, viagem: { ...m.viagem, [meio]: v } }, 'viagem');
  }
  function previaDaViagem(c: CanvasRenderingContext2D, z: number, ox: number, oy: number) {
    if (rotaDaVez.length >= 4) desenharItens(c, { camadas: [{ id: 'p', nome: '', visivel: true }], itens: [{ id: 'p', camada: 'p', tipo: 'rota', pontos: rotaDaVez, largura: larguras.rota }] }, tracoDaTela(z, ox, oy));
    c.save();
    c.fillStyle = '#fff';
    c.strokeStyle = '#000';
    c.lineWidth = 1.5;
    for (let k = 0; k < paradas.length; k += 2) {
      c.beginPath();
      c.arc(paradas[k] * z + ox, paradas[k + 1] * z + oy, 4, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  function abrirCaixa(tipo: 'nome' | 'marcador' | 'escala', sx: number, sy: number, x: number, y: number) {
    textoNovo = '';
    valorEscala = '';
    caixa = { tipo, mx: Math.round(x), my: Math.round(y), x: Math.max(8, Math.min(sx + 10, L - 290)), y: Math.max(8, Math.min(sy + 10, A - (tipo === 'marcador' ? 300 : 130))) };
  }
  function nomear() {
    const c = caixa;
    const t = textoNovo.trim();
    caixa = null;
    textoNovo = '';
    if (c?.tipo === 'nome' && t) acrescentar(nomeEm(c.mx, c.my, t.slice(0, 120)));
  }
  /** o que o marcador aponta, a partir do que saiu da janela (`undefined` tira o que havia) */
  const alvoDo = (a: Exclude<Achado, { tipo: 'imagem' }>) => (a.tipo === 'entrada' ? { entrada: a.id, coisa: undefined, texto: undefined } : { entrada: undefined, coisa: { tipo: a.tipo, id: a.id }, texto: a.nome.slice(0, 120) });
  /** a janela "Buscar da biblioteca": para um marcador novo ou para trocar o do escolhido */
  let buscando = $state<'novo' | 'troca' | null>(null);
  function achou(l: Achado[]) {
    const para = buscando;
    buscando = null;
    const a = l[0];
    if (!a || a.tipo === 'imagem') return;
    if (para === 'novo') marcar(alvoDo(a));
    else if (item?.tipo === 'marcador') trocarItem({ ...item, ...alvoDo(a) });
  }
  function marcar(alvo: ReturnType<typeof alvoDo> | { entrada: string }, nova?: Entrada) {
    const c = caixa;
    caixa = null;
    if (!c) return;
    const i = acrescentar({ tipo: 'marcador', x: c.mx, y: c.my, ...alvo }, nova ? [nova] : undefined);
    escolhido = i.id;
    ferramenta = 'mover';
    pedir();
  }
  function guardarEscala(ev: Event) {
    ev.preventDefault();
    const v = Number(valorEscala.replace(',', '.'));
    if (!medida || !(v > 0)) return;
    salvar({ ...m, escala: { porPonto: v / Math.hypot(medida[2] - medida[0], medida[3] - medida[1]), unidade } });
    caixa = null;
    pedir();
  }

  function duploClique(ev: MouseEvent) {
    if (ferramenta === 'viagem') return terminarRota();
    if (ferramenta !== 'mover') return;
    const q = pontoEm(...local(ev));
    if (q && !q.novo) return void removerPonto(q.k);
    const i = itemEm(...local(ev));
    if (i?.tipo === 'marcador') {
      const e = entradaDe(i);
      if (i.coisa) onabrirentrada(chaveDaCoisa(i.coisa));
      else if (e) onabrirentrada(e.id);
    }
  }
  /** botão direito num ponto: tira */
  function menuDoMapa(ev: MouseEvent) {
    const q = pontoEm(...local(ev));
    if (!q || q.novo) return;
    ev.preventDefault();
    removerPonto(q.k);
  }
  function roda(el: HTMLCanvasElement) {
    const f = (ev: WheelEvent) => {
      ev.preventDefault();
      const [sx, sy] = local(ev);
      zoom(Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : ev.ctrlKey ? 0.01 : 0.0015)), sx, sy);
    };
    el.addEventListener('wheel', f, { passive: false });
    return { destroy: () => el.removeEventListener('wheel', f) };
  }

  // ---------- teclado ----------
  const emCampo = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, [role="dialog"]');
  function tecla(ev: KeyboardEvent) {
    if (emCampo(ev.target) || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
    if (ev.code === 'Space' && !(ev.target instanceof HTMLButtonElement)) {
      ev.preventDefault();
      espaco = true;
      cursor = 'grab';
    } else if (ev.key === 'Escape') {
      if (caixa) caixa = null;
      else if (painel) painel = null;
      else if (medida) medida = null;
      else if (oferta) oferta = null;
      else if (pontoEscolhido !== null) pontoEscolhido = null;
      else if (varios.size) limparVarios();
      else if (escolhido) escolhido = null;
      else if (bairro) bairro = null;
      else if (labirinto) labirinto = null;
      else if (paradas.length) paradas = [];
      else ferramenta = 'mover';
      pedir();
    } else if (ferramenta === 'viagem' && paradas.length && ev.key === 'Enter' && !(ev.target instanceof HTMLButtonElement)) {
      ev.preventDefault();
      terminarRota();
    } else if (ferramenta === 'viagem' && paradas.length && (ev.key === 'Backspace' || ev.key === 'Delete')) {
      ev.preventDefault();
      tirarParada();
    } else if (ev.key === 'Enter' && (bairro || labirinto) && !(ev.target instanceof HTMLButtonElement)) {
      ev.preventDefault();
      bairro = null;
      labirinto = null;
      pedir();
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && varios.size) {
      ev.preventDefault();
      excluirVarios();
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && item) {
      ev.preventDefault();
      // com um ponto pego, sai o ponto; sem ele (ou no mínimo de pontos), sai a coisa toda
      if (pontoEscolhido === null || !removerPonto(pontoEscolhido)) excluirItem(item.id);
    } else if (ev.key === '+' || ev.key === '=') zoom(1.25);
    else if (ev.key === '-') zoom(0.8);
    else if (ev.key === '0') enquadrar();
    else if (ev.key.startsWith('Arrow') && ev.target === tela) {
      ev.preventDefault();
      const p = 60 / camera.z;
      camera = { z: camera.z, x: camera.x + (ev.key === 'ArrowLeft' ? -p : ev.key === 'ArrowRight' ? p : 0), y: camera.y + (ev.key === 'ArrowUp' ? -p : ev.key === 'ArrowDown' ? p : 0) };
      pedir();
    }
  }
  const soltouTecla = (ev: KeyboardEvent) => {
    if (ev.code === 'Space') espaco = false;
  };

  // ---------- fundo ----------
  async function abrirFundo(caminho: string | undefined) {
    fundoDe = caminho;
    if (fundo) fecharImagem(fundo);
    fundo = null;
    if (!caminho) {
      situacaoFundo = desenhado || masmorra ? 'ok' : 'falta';
      return;
    }
    situacaoFundo = 'abrindo';
    try {
      const n = await abrirImagem(caminho);
      if (fundoDe !== caminho || !ctx) return fecharImagem(n);
      fundo = n;
      situacaoFundo = 'ok';
    } catch {
      if (fundoDe === caminho) situacaoFundo = 'falta';
    }
    pedir();
  }
  async function trocarFundo() {
    painel = null;
    const caminho = await escolherImagem({ titulo: 'Imagem do mapa', atual: m.imagem });
    if (!caminho) return;
    try {
      const n = await medidasDaImagem(urlBiblioteca(caminho));
      // o que já estava no mapa acompanha o tamanho novo
      const kx = n.largura / m.largura, ky = n.altura / m.altura;
      const itens = m.itens.map((i): ItemMapa => ('pontos' in i ? { ...i, pontos: i.pontos.map((v, k) => v * (k % 2 ? ky : kx)) } : { ...i, x: i.x * kx, y: i.y * ky }));
      salvar({ ...m, imagem: caminho, fundo: undefined, largura: n.largura, altura: n.altura, itens });
      ajustada = false;
    } catch (e) {
      onaviso(`Não deu para usar a imagem: ${e instanceof Error ? e.message : e}`, false);
    }
  }
  async function imagemNaCamada() {
    painel = null;
    const caminho = await escolherImagem({ titulo: 'Imagem para pôr no mapa' });
    if (!caminho) return;
    try {
      const n = await medidasDaImagem(urlBiblioteca(caminho));
      // metade do que se está vendo
      const k = Math.min(1, (L / camera.z / 2) / n.largura, (A / camera.z / 2) / n.altura);
      const largura = Math.max(16, Math.round(n.largura * k)), altura = Math.max(16, Math.round(n.altura * k));
      const i = acrescentar({ tipo: 'imagem', x: Math.round(camera.x - largura / 2), y: Math.round(camera.y - altura / 2), largura, altura, imagem: caminho });
      ferramenta = 'mover';
      escolhido = i.id;
    } catch (e) {
      onaviso(`Não deu para usar a imagem: ${e instanceof Error ? e.message : e}`, false);
    }
  }

  function redimensionado(r: Redimensao) {
    tamanhoAberto = false;
    escolhido = null;
    medida = null;
    salvar(r.mapa);
    ajustada = false;
    // o mapa novo já está no lugar: enquadra
    void Promise.resolve().then(enquadrar);
  }

  // ---------- camadas ----------
  /** esconder e mostrar não entra no desfazer */
  const verCamada = (c: CamadaMapa) => oficina.anotar({ mapas: [{ ...m, camadas: m.camadas.map((x) => (x.id === c.id ? { ...x, visivel: !x.visivel } : x)) }] });
  function criarCamada(ev: Event) {
    ev.preventDefault();
    const nome = novaCamada.trim();
    if (!nome) return;
    salvar({ ...m, camadas: [...m.camadas, { id: novoId(), nome: nome.slice(0, 60), visivel: true, ...(novaDoMestre ? { mestre: true as const } : {}) }] });
    novaCamada = '';
    novaDoMestre = false;
  }
  async function excluirCamada(c: CamadaMapa) {
    const n = m.itens.filter((i) => i.camada === c.id).length;
    if (n && !(await confirmar({ titulo: 'Excluir a camada', texto: `A camada “${c.nome}” tem ${n} ${n === 1 ? 'coisa' : 'coisas'}, que saem junto. Dá para desfazer.`, confirmar: 'Excluir', perigo: true }))) return;
    salvar({ ...m, camadas: m.camadas.filter((x) => x.id !== c.id), itens: m.itens.filter((i) => i.camada !== c.id) });
  }

  // ---------- mapa inteiro ----------
  function renomear(nome: string) {
    if (nome.trim()) salvar({ ...m, nome: nome.slice(0, 120) }, 'nome-do-mapa');
  }
  function paraLixeira() {
    const nome = m.nome;
    oficina.fazer({ mapas: [{ ...m, apagadoEm: agoraIso() }] });
    onaviso(`O mapa “${nome}” foi para a lixeira.`);
    onvoltar();
  }
  /** A imagem para a mesa: o que se vê, menos o que é só do mestre (mesmo que a camada dele esteja ligada). */
  async function enviar() {
    if (enviando) return;
    enviando = true;
    try {
      // nada do que está sob a névoa vai: nem item, nem nome, nem terreno (ver nevoa.ts)
      const inteiro = semSegredos(m, 'imagem');
      // nem o marcador do que é só do mestre, mesmo numa camada comum
      const publico = { ...inteiro, itens: inteiro.itens.filter((i) => !(i.tipo === 'marcador' && (i.coisa ? ehSecreta(oficina, i.coisa) : i.entrada && oficina.entradas.get(i.entrada)?.soMestre))) };
      // sai com até o dobro de pontos do tamanho na página da mesa, para aguentar o zoom: `densidade` diz à mesa quanto encolher
      const maior = Math.max(m.largura, m.altura);
      // na masmorra, um número inteiro de pontos por quadrado; na página cada um tem 50, a grade de uma página nova (menos, se não couber)
      const porQuadrado = Math.min(100, Math.floor(LADO_MAX_DENSO / (maior / QUADRADO)));
      const naPagina = Math.min(50, porQuadrado);
      // no terreno, um número inteiro de pontos por célula: um pedaço encosta no outro sem fio
      const passo = m.terreno?.celula ?? 1;
      const k = cavada ? porQuadrado / QUADRADO : m.terreno ? Math.max(1, Math.min(2 * passo, Math.floor((LADO_MAX_DENSO / maior) * passo))) / passo : Math.min(2, 4096 / maior);
      const densidade = cavada ? porQuadrado / naPagina : Math.max(1, k);
      const c = document.createElement('canvas');
      c.width = Math.round(m.largura * k);
      c.height = Math.round(m.altura * k);
      const x = c.getContext('2d')!;
      // com névoa, o terreno que vai é pintado de novo, já sem o que está escondido
      const nevoa = publico.nevoa;
      const paraFora = nevoa && publico.terreno ? new PinturaDoTerreno(publico.terreno, estilo) : pintura;
      if (nevoa) geracao++;
      if (paraFora && m.terreno) {
        paraFora.continuar(Infinity);
        const celula = m.terreno.celula * k;
        // a imagem guardada é pouca para o tamanho que vai: pinta de novo, direto na saída, aos pedaços (a tela não trava)
        if (celula > paraFora.k * 1.1) {
          const P = 32;
          for (let j = 0; j < paraFora.linhas; j += P) {
            for (let i = 0; i < paraFora.colunas; i += P) paraFora.pintarEm(x, celula, i, j, Math.min(paraFora.colunas, i + P), Math.min(paraFora.linhas, j + P), 0, 0);
            await new Promise((ok) => setTimeout(ok));
          }
        } else x.drawImage(paraFora.canvas, 0, 0, paraFora.colunas * celula, paraFora.linhas * celula);
      } else if (m.imagem) {
        if (!fundo) throw new Error('a imagem do mapa não foi encontrada');
        const f = m.fundo ?? { x: 0, y: 0, largura: m.largura, altura: m.altura };
        if (m.fundo) {
          x.fillStyle = papel();
          x.fillRect(0, 0, c.width, c.height);
        }
        x.drawImage(fundo.mapas[0], f.x * k, f.y * k, f.largura * k, f.altura * k);
      }
      const extras = new Map<string, Niveis>();
      const daImagem = (i: ItemMapa) => (i.tipo === 'imagem' || i.tipo === 'simbolo' ? i.imagem : undefined);
      for (const i of publico.itens) {
        const c0 = daImagem(i);
        if (c0 && !extras.has(c0)) await abrirImagem(c0, 2048).then((n) => extras.set(c0, n), () => {});
      }
      const tr: Traco = {
        ...traco(k, 0, 0, Math.max(9, Math.max(c.width, c.height) / 130)),
        densidade: 1,
        // a rua que é só do mestre não pode abrir portão na imagem dos outros
        ruas: ruasVisiveis(publico),
        // na imagem parada, bandeiras e afins vão junto
        partes: true,
        terra: terraDe(paraFora),
        rios: riosVisiveis(publico),
        imagem: (p) => extras.get(p)?.mapas[0] ?? null,
        // o nome de quem está na lixeira não vai
        marcador: (i) => {
          const v = nomeDoMarcador(i);
          return v.sumida ? { ...v, nome: i.coisa ? '' : (i.texto ?? '') } : v;
        },
      };
      if (cavada) tr.masmorra = doMapa();
      else desenharGrade(x, publico, tr, [0, 0, m.largura, m.altura]);
      desenharItens(x, publico, tr);
      if (nevoa) {
        desenharNevoa(x, nevoa, lerNevoa(nevoa), nevoa.dados, { estilo, largura: m.largura, altura: m.altura, z: k, dx: 0, dy: 0 }, true);
        // os traçados de rio calculados sobre o terreno recortado não servem na tela
        geracao++;
      }
      desenharMoldura(x, publico, tr);
      extras.forEach(fecharImagem);
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
      if (!blob) throw new Error('não deu para gerar a imagem');
      await salvarItem('Mapas', `${m.nome}.png`, marcarDensidade(new Uint8Array(await blob.arrayBuffer()), densidade));
      onaviso(cavada ? `Mapa salvo na Galeria, pasta Mapas, sem o que é só do mestre. Na mesa, use como fundo da página com grade de ${naPagina} (cada quadrado tem ${naPagina} pontos).` : 'Mapa salvo na Galeria, pasta Mapas, sem o que é só do mestre. Na mesa, use essa imagem como fundo da página.', false);
    } catch (e) {
      onaviso(`Não deu para enviar o mapa: ${e instanceof Error ? e.message : e}`, false);
    } finally {
      enviando = false;
    }
  }

  function escolherFerramenta(f: Ferramenta) {
    ferramenta = f;
    caixa = null;
    painel = null;
    medida = null;
    oferta = null;
    modo = 'pincel';
    if (f !== 'mover') escolhido = null;
    limparVarios();
    bairro = null;
    labirinto = null;
    paradas = [];
    cursor = f === 'mover' ? 'grab' : 'crosshair';
    pedir();
  }
  function mostrarMarcador(i: ItemMapa & { tipo: 'marcador' }) {
    escolherFerramenta('mover');
    escolhido = i.id;
    centrar(i.x, i.y);
  }

  // ---------- pintura aos poucos ----------
  const papel = () => (estilo === 'noite' ? '#141c36' : '#e9dfc4');
  function agendarPintura(espera = 0) {
    if (pintando === undefined) pintando = setTimeout(trabalhar, espera);
  }
  /** um pouco por vez: primeiro o mapa todo (se é grande), depois os pedaços nítidos do que está à vista */
  function trabalhar() {
    pintando = undefined;
    const p = pintura;
    if (!p || !ctx) return;
    if (!p.pronta) {
      const acabou = p.continuar(30);
      progresso = acabou ? null : Math.round(p.progresso * 100);
      if (acabou) {
        geracao++;
        versao++;
      }
    } else if (p.faltando) {
      // enquanto se mexe, espera
      if (gesto || performance.now() - andou < 180) return agendarPintura(120);
      p.pintarPedaco();
    } else return;
    pedir();
    if (!p.pronta || p.faltando) agendarPintura();
  }

  // o que muda o desenho (inclusive desfazer e refazer)
  $effect(() => {
    const mapa = m;
    void oficina.entradas;
    void escolhido;
    void varios;
    untrack(() => {
      if (mapa.terreno) {
        const e = mapa.estilo ?? 'colorido';
        if (!pintura || pintura.colunas !== mapa.terreno.colunas || pintura.linhas !== mapa.terreno.linhas || pintura.estilo !== e) {
          // mapa que não é pequeno se desenha aos poucos, com o app respondendo
          pintura = new PinturaDoTerreno(mapa.terreno, e, mapa.terreno.colunas * mapa.terreno.linhas > 5000);
          geracao++;
          if (!pintura.pronta) {
            progresso = 0;
            agendarPintura();
          } else progresso = null;
        } else if (gesto?.tipo !== 'pincel') {
          // no meio de um traço, o que vale é o que está sendo pintado
          pintura.trocar(mapa.terreno);
          if (mapa.terreno !== terrenoVisto) geracao++;
        }
      } else pintura = null;
      terrenoVisto = mapa.terreno;
      if (mapa.imagem !== fundoDe && ctx) void abrirFundo(mapa.imagem);
      versao++;
      pedir();
    });
  });
  $effect(() => {
    if (escolhido && !m.itens.some((i) => i.id === escolhido)) escolhido = null;
    if (varios.size && [...varios].some((id) => !m.itens.some((i) => i.id === id))) untrack(() => (varios = new Set([...varios].filter((id) => m.itens.some((i) => i.id === id)))));
  });
  // num mapa de cidade, o primeiro ícone da mão é uma casa
  onMount(() => {
    if (masmorra) escolha = { ...escolha, simbolo: 'm-porta', tamanho: QUADRADO };
    if (!cidade) return;
    escolha = { ...escolha, simbolo: POVOS[civ].casa, tamanho: tamanhoDoIcone(POVOS[civ].casa) };
    levarCiv(civ);
  });
  $effect(() => {
    void escolhido;
    untrack(() => (pontoEscolhido = null));
  });
  $effect(() => {
    const f = foco;
    if (!f || !tela) return;
    untrack(() => {
      const i = m.itens.find((x) => x.id === f);
      if (i?.tipo === 'marcador') mostrarMarcador(i);
      onfocado?.();
    });
  });

  onMount(() => {
    const visivel = () => {
      if (!document.hidden) pedir();
      ligarAnimacao();
    };
    // Configurações → Animações
    const mo = new MutationObserver(ligarAnimacao);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-animacoes'] });
    const menos = matchMedia('(prefers-reduced-motion: reduce)');
    menos.addEventListener('change', ligarAnimacao);
    document.addEventListener('visibilitychange', visivel);
    const parar = observarApp(() => {
      lerTema();
      pedir();
    });
    return () => {
      document.removeEventListener('visibilitychange', visivel);
      mo.disconnect();
      menos.removeEventListener('change', ligarAnimacao);
      parar();
    };
  });
  function lerTema() {
    if (!tela) return;
    const s = getComputedStyle(tela);
    cores = { janela: s.getPropertyValue('--campo').trim() || '#111', borda: s.getPropertyValue('--borda-forte').trim() || '#555', texto: s.getPropertyValue('--texto').trim() || '#eee' };
  }
  function montarAnim(el: HTMLCanvasElement) {
    ctxA = el.getContext('2d')!;
    if (L) {
      el.width = Math.round(L * dpr);
      el.height = Math.round(A * dpr);
      ligarAnimacao();
    }
    return { destroy: () => void (ctxA = null) };
  }

  function montar(el: HTMLCanvasElement) {
    ctx = el.getContext('2d')!;
    const guardada = oficina.vistas.get(id);
    if (guardada) {
      camera = guardada;
      ajustada = true;
    }
    const medir = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      L = r.width;
      A = r.height;
      dpr = window.devicePixelRatio || 1;
      el.width = Math.round(L * dpr);
      el.height = Math.round(A * dpr);
      if (telaAnim) {
        telaAnim.width = el.width;
        telaAnim.height = el.height;
      }
      if (!ajustada) enquadrar();
      desenhar();
      ligarAnimacao();
    };
    lerTema();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    untrack(() => {
      if (m.imagem !== fundoDe) void abrirFundo(m.imagem);
      else if (!m.imagem && !desenhado && !masmorra) situacaoFundo = 'falta';
    });
    // para os testes
    (el as HTMLCanvasElement & { mapa?: unknown }).mapa = {
      tela: (x: number, y: number) => {
        const r = el.getBoundingClientRect();
        const [sx, sy] = paraTela(x, y);
        return [r.left + sx, r.top + sy];
      },
      camera: () => ({ ...camera }),
      desenhos: () => desenhos,
      quadros: () => quadros,
      animando: () => !!relogio,
      custo: () => +custo.toFixed(2),
      pronto: () => situacaoFundo !== 'abrindo' && !quadro && !depois && (!pintura || (pintura.pronta && !pintura.faltando)),
      pintura: () => (pintura ? { k: pintura.k, pronta: pintura.pronta, faltando: pintura.faltando, largura: pintura.canvas.width } : null),
      celula: (x: number, y: number) => (pintura ? [pintura.tipos[Math.floor(y / m.terreno!.celula) * pintura.colunas + Math.floor(x / m.terreno!.celula)], pintura.altura[Math.floor(y / m.terreno!.celula) * pintura.colunas + Math.floor(x / m.terreno!.celula)]] : null),
      memoria: () => (fundo ? fundo.mapas.map((b) => [b.width, b.height]) : null),
    };
    return {
      destroy() {
        ro.disconnect();
        if (quadro) cancelAnimationFrame(quadro);
        quadro = 0;
        clearTimeout(depois);
        clearTimeout(pintando);
        pintando = undefined;
        folha = null;
        oficina.vistas.set(id, camera);
        ctx = null;
        if (relogio) cancelAnimationFrame(relogio);
        relogio = 0;
        if (fundo) fecharImagem(fundo);
        fundo = null;
        fundoDe = undefined;
        for (const n of soltas.values()) if (n) fecharImagem(n);
        soltas.clear();
      },
    };
  }

  type TipoDeFerramenta = 'mundo' | 'cidade' | 'masmorra';
  const FERRAMENTAS: { id: Ferramenta; nome: string; icone: typeof Hand; soDesenho?: boolean; em?: TipoDeFerramenta[] }[] = [
    { id: 'mover', nome: 'Mover', icone: Hand },
    { id: 'terreno', nome: 'Terreno', icone: Mountain, soDesenho: true },
    { id: 'rio', nome: 'Rio', icone: Waves, em: ['mundo', 'cidade'] },
    { id: 'estrada', nome: 'Estrada', icone: Route, em: ['mundo'] },
    { id: 'rua', nome: 'Rua', icone: Route, em: ['cidade'] },
    { id: 'muralha', nome: 'Muralha', icone: BrickWall, em: ['cidade'] },
    { id: 'bairro', nome: 'Bairro', icone: Building2, em: ['cidade'] },
    { id: 'regiao', nome: 'Região', icone: Hexagon, em: ['mundo', 'cidade'] },
    { id: 'sala', nome: 'Sala', icone: Square, em: ['masmorra'] },
    { id: 'corredor', nome: 'Corredor', icone: CornerDownRight, em: ['masmorra'] },
    { id: 'caverna', nome: 'Caverna', icone: Gruta, em: ['masmorra'] },
    { id: 'parede', nome: 'Parede', icone: SquareSplitHorizontal, em: ['masmorra'] },
    { id: 'labirinto', nome: 'Labirinto', icone: Waypoints },
    { id: 'icone', nome: 'Ícones', icone: Castle },
    { id: 'nome', nome: 'Nome', icone: Type },
    { id: 'marcador', nome: 'Marcador', icone: MapPin },
    { id: 'viagem', nome: 'Viagem', icone: Footprints, em: ['mundo', 'cidade'] },
    { id: 'clima', nome: 'Clima', icone: CloudLightning, em: ['mundo', 'cidade'] },
    { id: 'nevoa', nome: 'Névoa', icone: CloudFog },
    { id: 'medir', nome: 'Medir', icone: Ruler },
  ];
  const DICAS: Record<Ferramenta, string> = {
    mover: '',
    terreno: '',
    rio: 'Arraste da nascente até a foz.',
    estrada: 'Arraste para desenhar.',
    rua: 'Arraste para desenhar.',
    muralha: 'Arraste em volta. As ruas abrem portões.',
    bairro: 'Arraste em volta da área a construir.',
    regiao: 'Arraste em volta.',
    sala: 'Arraste de um canto ao outro. Salas que se tocam se juntam.',
    corredor: 'Arraste por onde ele passa.',
    caverna: 'Arraste em volta: a borda sai irregular.',
    parede: 'Arraste ao longo da grade. Um clique põe ou tira uma.',
    labirinto: 'Arraste a área. Um clique na beira de um quadrado põe ou tira uma parede.',
    icone: '',
    nome: 'Clique onde o nome vai ficar.',
    marcador: 'Clique no lugar para marcar: um lugar, uma pessoa, outro mapa, um texto...',
    viagem: 'Clique nos lugares por onde a viagem passa.',
    clima: 'Arraste do meio para fora.',
    nevoa: '',
    medir: 'Arraste de um ponto a outro.',
  };
  const focar = (el: HTMLInputElement) => el.focus();
  const tipoDoMapa = $derived<TipoDeFerramenta>(m.tipo ?? 'mundo');
  const tamanhoDe = (i: ItemMapa) => (i.tipo === 'simbolo' || i.tipo === 'nome' ? i.tamanho : i.tipo === 'imagem' ? i.largura : ehLinha(i) ? i.largura : i.tipo === 'clima' ? i.raio : 0);
  /** o que o rio tem de diferente do normal; o resto sai do arquivo */
  function mudarRio(i: Linha, v: JeitoDoRio) {
    const { comportamento: _c, nascente: _n, curvas: _m, velocidade: _v, cor: _k, delta: _d, ilhas: _i, ...resto } = i;
    trocarItem({ ...resto, ...v }, 'rio');
  }
  function mudarTamanho(i: ItemMapa, v: number) {
    if (i.tipo === 'simbolo' || i.tipo === 'nome') trocarItem({ ...i, tamanho: v }, 'tamanho');
    else if (i.tipo === 'imagem') trocarItem({ ...i, largura: v, altura: Math.round((v * i.altura) / i.largura) }, 'tamanho');
    else if (ehLinha(i)) trocarItem({ ...i, largura: v }, 'tamanho');
    else if (i.tipo === 'clima') trocarItem({ ...i, raio: v }, 'tamanho');
  }
  const NOMES = { chao: 'Piso', parede: 'Parede', rio: 'Rio', estrada: 'Estrada', trilha: 'Trilha', muralha: 'Muralha', fronteira: 'Fronteira', rua: 'Rua', invasao: 'Seta de invasão', rota: 'Rota de viagem', clima: 'Clima', regiao: 'Região', simbolo: 'Ícone', nome: 'Nome', marcador: 'Marcador', imagem: 'Imagem' } as const;
  /** o que se escolhe no "Desenho" de um ícone: as categorias do tipo do mapa e a do próprio ícone */
  const categoriasDoItem = (simbolo: string) => CATEGORIAS.filter((c) => c.id !== 'meus' && ((masmorra ? ehDeMasmorra(c.id) : !ehDeMasmorra(c.id) && ehDeCidade(c.id) === cidade) || iconeDoCatalogo(simbolo)?.cat === c.id));
  const definirEnfeite = (parte: Partial<Enfeites>) => {
    const enfeites = Object.fromEntries(Object.entries({ ...m.enfeites, ...parte }).filter(([, v]) => v)) as Enfeites;
    salvar({ ...m, enfeites: Object.keys(enfeites).length ? enfeites : undefined });
  };
</script>

<svelte:window onkeydown={tecla} onkeyup={soltouTecla} />

<div class="ed">
  <header>
    <button type="button" class="mu-b" onclick={onvoltar}><ArrowLeft size={14} /> Mapas</button>
    <input class="titulo" type="text" maxlength="120" aria-label="Nome do mapa" value={m.nome} oninput={(e) => renomear(e.currentTarget.value)} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    <span class="folga"></span>
    <select class="estilo" aria-label="Estilo do mapa" title="Estilo do mapa" value={estilo} onchange={(e) => salvar({ ...m, estilo: e.currentTarget.value === 'colorido' ? undefined : (e.currentTarget.value as Estilo) })}>
      {#each ESTILOS as e (e.id)}<option value={e.id}>{e.nome}</option>{/each}
    </select>
    <button type="button" class="mu-b" class:ligada={animar} aria-pressed={animar} title={animar ? 'Parar a animação' : 'Animar o mapa'} onclick={trocarAnimar}>{#if animar}<Pause size={14} />{:else}<Play size={14} />{/if} Animar</button>
    <button type="button" class="mu-b" aria-expanded={painel === 'camadas'} onclick={() => (painel = painel === 'camadas' ? null : 'camadas')}><Layers size={14} /> Camadas{nCamadasEscondidas ? ` (${nCamadasEscondidas} escondida${nCamadasEscondidas > 1 ? 's' : ''})` : ''}</button>
    <button type="button" class="mu-b" disabled={enviando || situacaoFundo !== 'ok'} title="Salva uma imagem na Galeria, sem o que é só do mestre" onclick={enviar}><Send size={14} /> {enviando ? 'Enviando…' : 'Enviar para a mesa'}</button>
    <button type="button" class="mu-b ico" aria-label="Mais opções do mapa" title="Mais opções" aria-expanded={painel === 'mais'} onclick={() => (painel = painel === 'mais' ? null : 'mais')}><Ellipsis size={16} /></button>
  </header>

  <div class="meio">
    <div class="ferramentas" role="toolbar" aria-label="Ferramentas do mapa" aria-orientation="vertical">
      {#each FERRAMENTAS as f (f.id)}
        {#if (!f.soDesenho || desenhado) && (!f.em || f.em.includes(tipoDoMapa)) && (desenhado || cavada || !['sala', 'corredor', 'caverna', 'parede', 'labirinto'].includes(f.id))}
          <button type="button" class:ativa={ferramenta === f.id} aria-pressed={ferramenta === f.id} onclick={() => escolherFerramenta(f.id)}><f.icone size={17} /><span>{masmorra && f.id === 'icone' ? 'Peças' : f.nome}</span></button>
        {/if}
      {/each}
    </div>

    <div class="palco">
      <canvas
        bind:this={tela}
        use:montar
        use:roda
        tabindex="0"
        aria-label={`Mapa ${m.nome}. Setas movem, mais e menos aproximam; os marcadores estão listados em Camadas.`}
        style:cursor={cursor}
        onpointerdown={apertou}
        onpointermove={moveu}
        onpointerup={soltou}
        onpointercancel={soltou}
        onpointerleave={() => { ponteiro = null; if ((ferramenta === 'terreno' || ferramenta === 'icone') && !gesto) pedir(); }}
        ondblclick={duploClique}
        oncontextmenu={menuDoMapa}
        onmousedown={(e) => e.button === 1 && e.preventDefault()}
      ></canvas>
      <!-- o que se mexe fica por cima, sem pegar o mouse -->
      <canvas class="anim" aria-hidden="true" bind:this={telaAnim} use:montarAnim></canvas>

      {#if ferramenta === 'terreno'}
        <PainelTerreno bind:terreno bind:modo bind:relevo bind:pincel bind:forca bind:irregular {estilo} {cidade} />
      {:else if ferramenta === 'icone'}
        <PainelIcones bind:escolha={() => escolha, (v) => { escolha = v; pedir(); }} bind:segredo bind:carimbo {estilo} tipo={tipoDoMapa} {civ} onciv={escolherCiv} meus={meusIcones} {recentes} onadicionar={adicionarMeuIcone} onremover={removerMeuIcone} />
      {:else if ferramenta === 'viagem'}
        <div class="opcoes" role="group" aria-label="Opções da ferramenta" bind:clientHeight={barra}>
          <label class="segredo"><input type="checkbox" bind:checked={seguirEstradas} onchange={() => pedir()} /> Seguir estradas</label>
          {#if rotaDaVez.length >= 4}
            <strong class="dica-ferr" role="status">{m.escala ? `${distanciaDe(rotaDaVez)}: a pé ${diasDe(rotaDaVez, 'pe')}, a cavalo ${diasDe(rotaDaVez, 'cavalo')}` : 'Sem escala: use Medir para ver os dias.'}</strong>
          {:else}<span class="dica-ferr">{DICAS.viagem}</span>{/if}
          {#if paradas.length}
            <button type="button" class="op" title="Tirar o último ponto (Backspace)" onclick={tirarParada}>Voltar um ponto</button>
            <button type="button" class="mu-b pri mini" title="Guardar a rota (Enter)" disabled={rotaDaVez.length < 4} onclick={terminarRota}>Pronto</button>
          {/if}
          <label class="segredo" class:ligado={segredo}><input type="checkbox" bind:checked={segredo} /> <Lock size={13} /> Só do mestre</label>
        </div>
      {:else if ferramenta === 'nevoa'}
        <div class="opcoes" role="group" aria-label="Opções da ferramenta" bind:clientHeight={barra}>
          {#if m.nevoa}
            <button type="button" class="op" class:ativa={modoNevoa === 'revelar'} aria-pressed={modoNevoa === 'revelar'} onclick={() => (modoNevoa = 'revelar')}>Revelar</button>
            <button type="button" class="op" class:ativa={modoNevoa === 'cobrir'} aria-pressed={modoNevoa === 'cobrir'} onclick={() => (modoNevoa = 'cobrir')}>Cobrir</button>
            <label class="larg">Pincel <input type="range" min="20" max="400" step="5" aria-label="Tamanho do pincel da névoa" bind:value={raioNevoa} oninput={() => pedir()} /></label>
            <button type="button" class="op" onclick={cobrirTudo}>Cobrir tudo</button>
            <button type="button" class="op" onclick={() => guardarNevoa(undefined)}>Tirar a névoa</button>
          {:else}
            <span class="dica-ferr">O mapa todo está à vista.</span>
            <button type="button" class="mu-b pri mini" onclick={cobrirTudo}>Cobrir tudo</button>
            <span class="dica-ferr">Depois vá revelando com o pincel.</span>
          {/if}
        </div>
      {:else if ferramenta !== 'mover' && ferramenta !== 'medir'}
        <div class="opcoes" class:ajustando={(ferramenta === 'bairro' && !!bairro) || (ferramenta === 'labirinto' && !!labirinto)} role="group" aria-label="Opções da ferramenta" bind:clientHeight={barra}>
          {#if ferramenta === 'muralha' || ferramenta === 'bairro'}
            <select aria-label="Civilização" title="Civilização" value={civ} onchange={(e) => escolherCiv(e.currentTarget.value as Civilizacao)}>{#each CIVILIZACOES as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}</select>
          {/if}
          {#if ferramenta === 'sala' || ferramenta === 'corredor' || ferramenta === 'caverna'}
            {#if ferramenta === 'sala'}
              <button type="button" class="op" class:ativa={formaSala === 'sala'} aria-pressed={formaSala === 'sala'} onclick={() => (formaSala = 'sala')}><Square size={13} /> Retângulo</button>
              <button type="button" class="op" class:ativa={formaSala === 'redonda'} aria-pressed={formaSala === 'redonda'} onclick={() => (formaSala = 'redonda')}><Circle size={13} /> Redonda</button>
              <label class="larg">Piso <select aria-label="Piso da sala" bind:value={pisoSala}>{#each PISOS_DE_MASMORRA as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}</select></label>
            {:else if ferramenta === 'corredor'}
              <label class="larg">Largura <select aria-label="Largura do corredor" bind:value={larguraCorredor}><option value={QUADRADO}>1 quadrado</option><option value={QUADRADO * 2}>2 quadrados</option></select></label>
              <label class="larg">Piso <select aria-label="Piso do corredor" bind:value={pisoCorredor}>{#each PISOS_DE_MASMORRA as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}</select></label>
            {:else}
              <label class="larg">Piso <select aria-label="Piso da caverna" bind:value={pisoCaverna}>{#each PISOS_DE_MASMORRA as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}</select></label>
            {/if}
            <span class="dica-ferr">{DICAS[ferramenta]}</span>
          {:else if ferramenta === 'parede' || ferramenta === 'labirinto'}
            {#if ferramenta === 'labirinto' && labirinto}<strong class="dica-ferr ajuste" role="status">Ajustando este labirinto</strong>{/if}
            <label class="larg">{ferramenta === 'parede' ? 'Parede' : 'Paredes'} <select aria-label="Material das paredes" bind:value={materialLab} onchange={() => refazerLabirinto()}>{#each MATERIAIS_DE_PAREDE as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
            {#if ferramenta === 'labirinto'}
              <label class="larg">Passagem <select aria-label="Largura da passagem" bind:value={passoLab} onchange={() => refazerLabirinto()}><option value={QUADRADO}>1 quadrado</option><option value={QUADRADO * 2}>2 quadrados</option></select></label>
              {#if labirinto}
                <button type="button" class="op" onclick={() => refazerLabirinto(((labirinto!.semente * 48271) % 2147483647) | 1)}><Shuffle size={13} /> Sortear de novo</button>
                <button type="button" class="mu-b pri mini" title="Fixar o labirinto (Enter)" onclick={() => { labirinto = null; pedir(); }}>Pronto</button>
              {:else}<span class="dica-ferr">{DICAS.labirinto}</span>{/if}
            {:else}<span class="dica-ferr">{DICAS.parede}</span>{/if}
          {:else if ferramenta === 'rua'}
            {#each PISOS as p (p.id)}
              <button type="button" class="op" class:ativa={piso === p.id} aria-pressed={piso === p.id} onclick={() => escolherPiso(p.id)}>{p.nome}</button>
            {/each}
            <label class="larg">Largura <input type="range" min="12" max="80" aria-label="Largura da rua" bind:value={larguras.rua} /></label>
          {:else if ferramenta === 'muralha'}
            {#each MUROS as x (x.id)}
              <button type="button" class="op" class:ativa={muro === x.id} aria-pressed={muro === x.id} onclick={() => escolherMuro(x.id)}>{x.nome}</button>
            {/each}
            <label class="larg">Grossura <input type="range" min="8" max="32" aria-label="Grossura da muralha" bind:value={larguras.muroDeCidade} /></label>
            <span class="dica-ferr">{DICAS.muralha}</span>
          {:else if ferramenta === 'bairro'}
            {#if bairro}<strong class="dica-ferr ajuste" role="status">Ajustando este bairro: {bairro.quantas} construções</strong>
            {:else}<span class="dica-ferr">{DICAS.bairro}</span>{/if}
            <label class="larg">Densidade <select aria-label="Densidade do bairro" bind:value={densidade} onchange={() => refazerBairro()}>{#each DENSIDADES as d (d.id)}<option value={d.id}>{d.nome}</option>{/each}</select></label>
            <label class="larg">Riqueza <select aria-label="Riqueza do bairro" bind:value={riqueza} onchange={() => refazerBairro()}>{#each RIQUEZAS as d (d.id)}<option value={d.id}>{d.nome}</option>{/each}</select></label>
            {#if bairro}
              <button type="button" class="op" onclick={() => refazerBairro(((bairro!.semente * 48271) % 2147483647) | 1)}><Shuffle size={13} /> Sortear de novo</button>
              <button type="button" class="mu-b pri mini" title="Fixar o bairro (Enter)" onclick={() => { bairro = null; pedir(); }}>Pronto</button>
            {/if}
          {:else if ferramenta === 'estrada'}
            {#each [['estrada', 'Estrada'], ['trilha', 'Trilha'], ['muralha', 'Muralha'], ['invasao', 'Seta de invasão']] as const as [v, n] (v)}
              <button type="button" class="op" class:ativa={caminho === v} aria-pressed={caminho === v} onclick={() => (caminho = v)}>{n}</button>
            {/each}
            <label class="larg">Largura <input type="range" min="2" max="30" aria-label="Largura do caminho" bind:value={larguras[caminho]} /></label>
            {#if caminho === 'invasao'}
              <div class="cores" role="group" aria-label="Cor da seta">
                {#each DESTAQUES as d (d.id)}<button type="button" class:ativa={corInvasao === d.id} aria-pressed={corInvasao === d.id} aria-label={d.nome} title={d.nome} style:background={d.id} onclick={() => (corInvasao = d.id)}></button>{/each}
              </div>
            {/if}
          {:else if ferramenta === 'rio'}
            <span class="dica-ferr">{descer ? 'Clique onde o rio nasce.' : DICAS.rio}</span>
            <label class="larg">Largura <input type="range" min="4" max="50" aria-label="Largura do rio" bind:value={larguras.rio} /></label>
            <OpcoesDoRio jeito={jeitoRio} largura={larguras.rio} onmudar={(v) => (jeitoRio = v)} flutuante />
            {#if desenhado}<button type="button" class="op" class:ativa={descer} aria-pressed={descer} title="Clique na nascente e o rio procura o caminho até a água" onclick={() => (descer = !descer)}>Descer sozinho</button>{/if}
          {:else if ferramenta === 'regiao'}
            <button type="button" class="op" class:ativa={modoRegiao === 'area'} aria-pressed={modoRegiao === 'area'} onclick={() => (modoRegiao = 'area')}>Área colorida</button>
            <button type="button" class="op" class:ativa={modoRegiao === 'fronteira'} aria-pressed={modoRegiao === 'fronteira'} onclick={() => (modoRegiao = 'fronteira')}>Fronteira</button>
            {#if modoRegiao === 'area'}
              <span class="risco"></span>
              {#each CORES_DE_REGIAO as c (c.id)}
                <button type="button" class="cor" class:ativa={corRegiao === c.id} aria-pressed={corRegiao === c.id} aria-label={c.nome} title={c.nome} style:background={c.id} onclick={() => (corRegiao = c.id)}></button>
              {/each}
            {/if}
          {:else if ferramenta === 'nome'}
            <select aria-label="Estilo do nome" value={nomeEstilo} onchange={(e) => { nomeEstilo = e.currentTarget.value as EstiloNome; nomeTamanho = TAMANHO_DO_NOME[nomeEstilo]; }}>{#each ESTILOS_DE_NOME as e (e.id)}<option value={e.id}>{e.nome}</option>{/each}</select>
            <label class="larg">Tamanho <input type="range" min="14" max="160" aria-label="Tamanho do nome" bind:value={nomeTamanho} /></label>
            <label class="larg">Curva <input type="range" min="-1" max="1" step="0.1" aria-label="Curva do nome" bind:value={nomeCurva} /></label>
            <input type="color" aria-label="Cor do nome" title="Cor do nome" value={nomeCor || '#2b2118'} oninput={(e) => (nomeCor = e.currentTarget.value)} />
            {#if nomeCor}<button type="button" class="op" onclick={() => (nomeCor = '')}>Cor padrão</button>{/if}
          {:else if ferramenta === 'clima'}
            {#each CLIMAS as x (x.id)}
              <button type="button" class="op" class:ativa={climaNovo === x.id} aria-pressed={climaNovo === x.id} onclick={() => (climaNovo = x.id)}>{x.nome}</button>
            {/each}
            <span class="dica-ferr">{DICAS.clima}</span>
          {:else}
            <span class="dica-ferr">{DICAS[ferramenta]}</span>
          {/if}
          <label class="segredo" class:ligado={segredo}><input type="checkbox" bind:checked={segredo} /> <Lock size={13} /> Só do mestre</label>
        </div>
      {:else if ferramenta === 'medir'}
        <div class="opcoes" bind:clientHeight={barra}>
          <span class="dica-ferr">{DICAS.medir}</span>
          {#if m.escala}<button type="button" class="mu-b mini" onclick={() => { salvar({ ...m, escala: undefined }); medida = null; pedir(); }}>Refazer a escala</button>{/if}
        </div>
      {/if}

      {#if oferta}
        <div class="painel oferta" role="group" aria-label="Ponte" style:left={`${oferta.x}px`} style:top={`${oferta.y}px`}>
          <span>A estrada cruza {oferta.pontes.length > 1 ? `o rio em ${oferta.pontes.length} lugares` : 'o rio'}.</span>
          <div class="linha">
            <button type="button" class="mu-b pri mini" onclick={porPontes}>Pôr {oferta.pontes.length > 1 ? 'pontes' : 'ponte'}</button>
            <button type="button" class="mu-b mini" onclick={() => (oferta = null)}>Agora não</button>
          </div>
        </div>
      {/if}
      {#if progresso !== null}<p class="dica pintando" role="status">Desenhando o mapa… {progresso}%</p>{/if}
      {#if situacaoFundo === 'abrindo'}<p class="estado" role="status">Abrindo a imagem…</p>{/if}
      {#if situacaoFundo === 'falta'}
        <div class="estado falta" role="alert">
          <span>A imagem deste mapa não foi encontrada. Os marcadores e desenhos continuam guardados.</span>
          <button type="button" class="mu-b pri" onclick={trocarFundo}>Escolher outra imagem</button>
        </div>
      {:else if !m.itens.length && ferramenta === 'mover' && cavada}
        <p class="dica">Comece pela <b>Sala</b>; o <b>Corredor</b> liga umas às outras.</p>
      {:else if !m.itens.length && ferramenta === 'mover' && cidade}
        <p class="dica">Comece pela <b>Rua</b>; depois <b>Bairro</b> enche de casas.</p>
      {:else if !m.itens.length && ferramenta === 'mover' && desenhado && m.terreno && m.terreno.tipos.replace(/[A=]/g, '') === ''}
        <p class="dica">Comece por <b>Terreno</b>: pinte a terra sobre o mar.</p>
      {:else if !m.itens.length && ferramenta === 'mover' && !desenhado && situacaoFundo === 'ok'}
        <p class="dica">Use <b>Marcador</b> para ligar lugares do seu mundo ao mapa.</p>
      {/if}

      <div class="zoom" role="group" aria-label="Aproximar">
        <button type="button" class="mu-b ico" aria-label="Aproximar mais" title="Aproximar (+)" onclick={() => zoom(1.25)}><Plus size={15} /></button>
        <button type="button" class="mu-b ico" aria-label="Afastar" title="Afastar (-)" onclick={() => zoom(0.8)}><Minus size={15} /></button>
        <button type="button" class="mu-b ico" aria-label="Enquadrar o mapa" title="Enquadrar (0)" onclick={enquadrar}><Maximize size={15} /></button>
      </div>

      {#if painel === 'camadas'}
        <div class="painel lado-d" role="group" aria-label="Camadas">
          <strong>Camadas</strong>
          {#each [...m.camadas].reverse() as c (c.id)}
            <div class="camada">
              <label><input type="checkbox" checked={c.visivel} onchange={() => verCamada(c)} /> {#if c.mestre}<Lock size={12} />{/if} <span>{c.nome}</span> <small>{m.itens.filter((i) => i.camada === c.id).length}</small></label>
              <button type="button" class="mu-b ico mini solto" aria-label={`Excluir a camada ${c.nome}`} title="Excluir a camada" onclick={() => excluirCamada(c)}><Trash2 size={13} /></button>
            </div>
          {/each}
          <form class="nova" onsubmit={criarCamada}>
            <input type="text" maxlength="60" aria-label="Nome da camada nova" placeholder="Camada nova" bind:value={novaCamada} />
            <button type="submit" class="mu-b mini" disabled={!novaCamada.trim()}>Criar</button>
            <label><input type="checkbox" bind:checked={novaDoMestre} /> Só do mestre</label>
          </form>
          {#if marcadores.length}
            <strong>Marcadores</strong>
            <ul>{#each marcadores as x (x.i.id)}<li><button type="button" class="link" onclick={() => mostrarMarcador(x.i)}>{x.nome}</button></li>{/each}</ul>
          {/if}
        </div>
      {:else if painel === 'mais'}
        <div class="painel lado-d menu" role="group" aria-label="Mais opções">
          <button type="button" onclick={() => { painel = null; tamanhoAberto = true; }}>Tamanho do mapa…</button>
          {#if desenhado && tipoDoMapa === 'mundo'}<button type="button" onclick={() => { painel = null; gerarAberto = true; }}>Gerar continente…</button>{/if}
          <button type="button" onclick={imagemNaCamada}>Pôr uma imagem no mapa</button>
          {#if !desenhado}<button type="button" onclick={trocarFundo}>Trocar a imagem de fundo</button>{/if}
          {#if m.escala}<button type="button" onclick={() => { salvar({ ...m, escala: undefined }); painel = null; }}>Apagar a escala</button>{/if}
          <label><input type="checkbox" checked={!!m.enfeites?.moldura} onchange={(e) => definirEnfeite({ moldura: e.currentTarget.checked })} /> Moldura</label>
          <label><input type="checkbox" checked={!!m.enfeites?.rosa} onchange={(e) => definirEnfeite({ rosa: e.currentTarget.checked })} /> Rosa dos ventos</label>
          <label title={m.escala ? '' : 'Precisa de uma escala: use Medir'}><input type="checkbox" checked={!!m.enfeites?.barra} disabled={!m.escala} onchange={(e) => definirEnfeite({ barra: e.currentTarget.checked })} /> Barra de escala{m.escala ? '' : ' (use Medir antes)'}</label>
          <label>Grade
            <select aria-label="Grade" value={m.enfeites?.grade ?? ''} onchange={(e) => definirEnfeite({ grade: (e.currentTarget.value || undefined) as Enfeites['grade'] })}>
              <option value="">Nenhuma</option><option value="quadrada">Quadrada</option>{#if !cavada}<option value="hex">Hexagonal</option>{/if}
            </select>
          </label>
          <button type="button" class="perigo" onclick={paraLixeira}>Mandar o mapa para a lixeira</button>
        </div>
      {:else if item}
        <aside class="painel lado-d" aria-label={`${NOMES[item.tipo] ?? 'Item'} escolhido`}>
          <header>
            <strong>{NOMES[item.tipo] ?? 'Item'}</strong>
            <button type="button" class="mu-b ico mini solto" aria-label="Fechar" onclick={() => { escolhido = null; }}><X size={14} /></button>
          </header>
          {#if item.tipo === 'marcador'}
            {@const e = entradaDe(item)}
            {#if e}
              <div class="quem"><IconeTipo tipo={e.tipo} tamanho={20} /> <div><b>{e.nome}</b><small>{tipoNome(e.tipo)}</small></div></div>
              {#if e.texto}<p class="trecho">{textoPlano(e.texto).slice(0, 180)}{textoPlano(e.texto).length > 180 ? '…' : ''}</p>{/if}
              <button type="button" class="mu-b pri" onclick={() => onabrirentrada(e.id)}>Abrir</button>
            {:else if item.coisa}
              {@const c = item.coisa}
              {@const nome = nomeDaCoisa(oficina, c)}
              {#if nome === null}<p class="mu-vazio">“{item.texto}” foi para a lixeira ou não existe mais.</p>
              {:else}
                <div class="quem"><IconeTipo tipo={`@${c.tipo}`} tamanho={20} /> <div><b>{nome}</b><small>{PASTAS_PRONTAS.find((p) => p.tipo === c.tipo)?.um}</small></div></div>
                <div class="previa"><Previa {oficina} coisa={c} l={212} a={110} /></div>
                {#if ehSecreta(oficina, c)}<p class="mu-vazio">É só do mestre: este marcador não vai na imagem da mesa.</p>{/if}
                <button type="button" class="mu-b pri" onclick={() => onabrirentrada(chaveDaCoisa(c))}>Abrir</button>
              {/if}
            {:else}
              <p class="mu-vazio">{item.entrada && oficina.entradas.has(item.entrada) ? 'A entrada deste marcador está na lixeira.' : 'Este marcador não tem entrada.'}</p>
            {/if}
            <span class="mu-rotulo">{e || item.coisa ? 'Ligar a outra' : 'Ligar a uma entrada'}</span>
            <Escolher entradas={oficina.vivas} fora={new Set(e ? [e.id] : [])} rotulo="Entrada do marcador" {tipoNome}
              onescolher={(x) => trocarItem({ ...item, entrada: x, coisa: undefined, texto: undefined })}
              oncriar={(nome) => { const n = novaEntrada(nome, 'lugar'); oficina.fazer({ entradas: [n], mapas: [{ ...m, itens: m.itens.map((i) => (i.id === item.id ? { ...item, entrada: n.id, coisa: undefined, texto: undefined } : i)) }] }); }} />
            <button type="button" class="mu-b mini" onclick={() => (buscando = 'troca')}><Library size={13} /> Buscar da biblioteca</button>
          {:else}
            {#if item.tipo === 'rio'}
              <OpcoesDoRio jeito={item} largura={item.largura} onmudar={(v) => mudarRio(item, v)} />
              <button type="button" class="mu-b" title="A nascente vira foz" onclick={() => trocarItem({ ...item, pontos: inverter(item.pontos) })}><ArrowLeftRight size={13} /> Inverter a correnteza</button>
            {/if}
            {#if item.tipo === 'chao'}
              <small class="mu-vazio">{item.forma === 'caverna' ? 'Arraste os pontos para mudar a forma; o “+” cria um, e o botão direito tira.' : 'Arraste os pontos para mudar o tamanho; arraste o piso para mover.'}</small>
              <label class="campo">Piso<select aria-label="Piso" value={item.piso} onchange={(e) => trocarItem({ ...item, piso: e.currentTarget.value as PisoDeMasmorra })}>{#each PISOS_DE_MASMORRA as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}</select></label>
            {:else if item.tipo === 'parede'}
              <label class="campo">Feita de<select aria-label="Material da parede" value={item.material ?? 'pedra'} onchange={(e) => { const v = e.currentTarget.value as MaterialDeParede; trocarItem({ ...item, material: cavada && v === 'pedra' ? undefined : v }); }}>{#each MATERIAIS_DE_PAREDE as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
            {:else if 'pontos' in item}<small class="mu-vazio">Arraste os pontos para mudar a forma; o “+” cria um, e o botão direito tira.</small>{/if}
            {#if item.tipo === 'invasao'}
              <div class="cores" role="group" aria-label="Cor da seta">
                {#each DESTAQUES as d (d.id)}<button type="button" class:ativa={(item.cor ?? DESTAQUE_PADRAO) === d.id} aria-pressed={(item.cor ?? DESTAQUE_PADRAO) === d.id} aria-label={d.nome} title={d.nome} style:background={d.id} onclick={() => trocarItem({ ...item, cor: d.id })}></button>{/each}
              </div>
              <button type="button" class="mu-b" title="A ponta passa para o outro lado" onclick={() => trocarItem({ ...item, pontos: inverter(item.pontos) })}><ArrowLeftRight size={13} /> Inverter a seta</button>
            {/if}
            {#if item.tipo === 'clima'}
              <label class="campo">Tempo<select aria-label="Tempo da área" value={item.clima} onchange={(e) => trocarItem({ ...item, clima: e.currentTarget.value as TipoDeClima })}>{#each CLIMAS as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
            {/if}
            {#if item.tipo === 'rota'}
              {#if m.escala}
                <div class="viagem" role="group" aria-label="Viagem">
                  <b>{distanciaDe(item.pontos)}</b>
                  <table>
                    <thead><tr><th></th><th>km por dia</th><th>Leva</th></tr></thead>
                    <tbody>
                      {#each MEIOS as x (x.id)}
                        <tr><th scope="row">{x.nome}</th><td><input type="number" min="1" max="100000" aria-label={`km por dia ${x.nome.toLowerCase()}`} value={porDia(m, x.id)} onchange={(e) => mudarPorDia(x.id, Number(e.currentTarget.value))} /></td><td>{diasDe(item.pontos, x.id)}</td></tr>
                      {/each}
                    </tbody>
                  </table>
                  <small class="mu-vazio">Terreno difícil ou clima ruim dobram os dias (Livro Básico, p. 276).</small>
                </div>
              {:else}
                <small class="mu-vazio">Para saber os dias, diga a escala do mapa com a ferramenta Medir.</small>
              {/if}
            {/if}
            {#if item.tipo === 'simbolo' && item.noRio}
              <small class="mu-vazio">Alinhada ao rio. Arraste para fora dele para voltar ao desenho normal.</small>
              {#if item.simbolo === 'ponte'}
                <div class="linha">
                  {#each [['Pedra', 0], ['Madeira', 1]] as const as [n, v] (v)}
                    <button type="button" class="mu-b mini" class:ligada={(item.variante ?? 0) % 2 === v} aria-pressed={(item.variante ?? 0) % 2 === v} onclick={() => trocarItem({ ...item, variante: v || undefined })}>{n}</button>
                  {/each}
                </div>
              {/if}
            {/if}
            {#if item.tipo === 'nome'}
              <label class="campo">Texto<input type="text" maxlength="120" value={item.texto} oninput={(e) => trocarItem({ ...item, texto: e.currentTarget.value }, 'texto')} /></label>
              <label class="campo">Estilo<select value={item.estilo ?? 'cidade'} onchange={(e) => trocarItem({ ...item, estilo: e.currentTarget.value as EstiloNome })}>{#each ESTILOS_DE_NOME as e (e.id)}<option value={e.id}>{e.nome}</option>{/each}</select></label>
              <label class="campo">Curva<input type="range" min="-1" max="1" step="0.1" value={item.curva ?? 0} oninput={(e) => trocarItem({ ...item, curva: Number(e.currentTarget.value) || undefined }, 'curva')} /></label>
              <div class="linha"><label class="campo">Cor<input type="color" value={item.cor ?? '#2b2118'} oninput={(e) => trocarItem({ ...item, cor: e.currentTarget.value }, 'cor')} /></label>
                {#if item.cor}<button type="button" class="mu-b mini" onclick={() => trocarItem({ ...item, cor: undefined })}>Cor padrão</button>{/if}</div>
            {:else if item.tipo === 'regiao'}
              <label class="campo">Nome<input type="text" maxlength="120" placeholder="Ex.: Deheon" value={item.texto ?? ''} oninput={(e) => trocarItem({ ...item, texto: e.currentTarget.value || undefined }, 'texto')} /></label>
              <div class="cores" role="group" aria-label="Cor da região">
                {#each CORES_DE_REGIAO as c (c.id)}<button type="button" class:ativa={item.cor === c.id} aria-pressed={item.cor === c.id} aria-label={c.nome} title={c.nome} style:background={c.id} onclick={() => trocarItem({ ...item, cor: c.id })}></button>{/each}
              </div>
            {:else if item.tipo === 'simbolo' && !item.imagem}
              {@const c = iconeDoCatalogo(item.simbolo)}
              <label class="campo">Desenho<select value={item.simbolo} onchange={(e) => { const novo = e.currentTarget.value; trocarItem({ ...item, simbolo: novo, variante: undefined, ...(predioPorId.has(novo) || predioPorId.has(item.simbolo) ? { tamanho: tamanhoDoIcone(novo) } : {}) }); }}>
                {#each categoriasDoItem(item.simbolo) as g (g.id)}<optgroup label={g.nome}>{#each CATALOGO.filter((x) => x.cat === g.id) as s (s.id)}<option value={s.id}>{s.nome}</option>{/each}</optgroup>{/each}
              </select></label>
              {#if c && c.n > 1}<button type="button" class="mu-b" onclick={() => trocarItem({ ...item, variante: ((item.variante ?? 0) + 1) % c.n || undefined })}><Shuffle size={13} /> Variar ({((item.variante ?? 0) % c.n) + 1}/{c.n})</button>{/if}
              {#if c?.cor}
                <div class="cores" role="group" aria-label="Cor de destaque">
                  {#each DESTAQUES as d (d.id)}<button type="button" class:ativa={(item.cor ?? DESTAQUE_PADRAO) === d.id} aria-pressed={(item.cor ?? DESTAQUE_PADRAO) === d.id} aria-label={d.nome} title={d.nome} style:background={d.id} onclick={() => trocarItem({ ...item, cor: d.id === DESTAQUE_PADRAO ? undefined : d.id })}></button>{/each}
                </div>
              {/if}
            {/if}
            {#if item.tipo === 'rua'}
              <label class="campo">Piso<select aria-label="Piso da rua" value={item.piso ?? 'calcada'} onchange={(e) => trocarItem({ ...item, piso: e.currentTarget.value === 'calcada' ? undefined : (e.currentTarget.value as Piso) })}>{#each PISOS as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}</select></label>
            {:else if item.tipo === 'muralha' && item.muro}
              <label class="campo">Feita de<select aria-label="Material da muralha" value={item.muro} onchange={(e) => trocarItem({ ...item, muro: e.currentTarget.value as Muro })}>{#each MUROS as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
              <label class="campo">Civilização<select aria-label="Civilização da muralha" value={item.civ ?? 'humana'} onchange={(e) => trocarItem({ ...item, civ: e.currentTarget.value === 'humana' ? undefined : (e.currentTarget.value as Civilizacao) })}>{#each CIVILIZACOES as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}</select></label>
            {/if}
            {#if item.tipo !== 'regiao' && item.tipo !== 'chao' && item.tipo !== 'parede'}
              <label class="campo">{ehLinha(item) ? 'Largura' : 'Tamanho'}
                <input type="range" min={item.tipo === 'imagem' ? 16 : item.tipo === 'clima' ? 40 : ehLinha(item) ? 2 : 12} max={item.tipo === 'imagem' ? m.largura : item.tipo === 'clima' ? Math.max(320, Math.round(Math.max(m.largura, m.altura) / 2)) : item.tipo === 'rua' ? 80 : ehLinha(item) ? 60 : 320} value={tamanhoDe(item)} oninput={(e) => mudarTamanho(item, Number(e.currentTarget.value))} />
              </label>
            {/if}
            {#if item.tipo === 'simbolo' && !item.noRio}
              <label class="campo">Girar<input type="range" min="-180" max="180" step="5" value={item.giro ?? 0} oninput={(e) => trocarItem({ ...item, giro: Number(e.currentTarget.value) || undefined }, 'giro')} /></label>
              <label class="check"><input type="checkbox" checked={!!item.espelho} onchange={(e) => trocarItem({ ...item, espelho: e.currentTarget.checked || undefined })} /> Espelhar</label>
            {/if}
            {#if item.tipo === 'simbolo'}
              <div class="linha">
                <button type="button" class="mu-b mini" class:ligada={item.frente === 1} aria-pressed={item.frente === 1} onclick={() => salvar({ ...m, itens: trazer(m.itens, new Set([item.id]), 1) })}>À frente</button>
                <button type="button" class="mu-b mini" class:ligada={item.frente === -1} aria-pressed={item.frente === -1} onclick={() => salvar({ ...m, itens: trazer(m.itens, new Set([item.id]), -1) })}>Atrás</button>
              </div>
            {/if}
          {/if}
          <label class="campo">Camada
            <select value={item.camada} onchange={(e) => trocarItem({ ...item, camada: e.currentTarget.value })}>
              {#each m.camadas as c (c.id)}<option value={c.id}>{c.nome}{c.mestre && c.nome !== 'Só do mestre' ? ' (só do mestre)' : ''}</option>{/each}
            </select>
          </label>
          <button type="button" class="mu-b perigo" onclick={() => excluirItem(item.id)}><Trash2 size={13} /> Excluir</button>
        </aside>
      {:else if varios.size && ferramenta === 'mover'}
        <aside class="painel lado-d" aria-label="Itens escolhidos">
          <header>
            <strong>{varios.size} escolhidos</strong>
            <button type="button" class="mu-b ico mini solto" aria-label="Fechar" onclick={limparVarios}><X size={14} /></button>
          </header>
          <small class="mu-vazio">Arraste um deles para mover todos. Shift tira ou põe mais.</small>
          <button type="button" class="mu-b" onclick={duplicarVarios}><Copy size={13} /> Duplicar</button>
          <button type="button" class="mu-b" onclick={() => salvar({ ...m, itens: alinharNaGrade(m.itens, varios) })}><Grid3x3 size={13} /> Alinhar à grade</button>
          <div class="linha">
            <button type="button" class="mu-b mini" onclick={() => salvar({ ...m, itens: trazer(m.itens, varios, 1) })}>À frente</button>
            <button type="button" class="mu-b mini" onclick={() => salvar({ ...m, itens: trazer(m.itens, varios, -1) })}>Atrás</button>
          </div>
          <button type="button" class="mu-b perigo" onclick={excluirVarios}><Trash2 size={13} /> Excluir</button>
        </aside>
      {/if}

      {#if caixa}
        <div class="painel caixa" role="dialog" aria-label={caixa.tipo === 'nome' ? 'Nome no mapa' : caixa.tipo === 'marcador' ? 'Novo marcador' : 'Escala do mapa'} tabindex="-1" style:left={`${caixa.x}px`} style:top={`${caixa.y}px`} onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); caixa = null; medida = null; pedir(); tela?.focus(); } }}>
          {#if caixa.tipo === 'nome'}
            <form onsubmit={(e) => { e.preventDefault(); nomear(); tela?.focus(); }}>
              <input type="text" maxlength="120" aria-label="Texto do nome" placeholder="Ex.: Mar Negro" bind:value={textoNovo} use:focar />
              <button type="submit" class="mu-b pri mini">Pôr</button>
            </form>
          {:else if caixa.tipo === 'marcador'}
            <strong>O que fica aqui?</strong>
            <Escolher entradas={oficina.vivas} rotulo="O que fica aqui" dica="Digite um nome" {tipoNome}
              onescolher={(x) => marcar({ entrada: x })} oncriar={(nome) => { const n = novaEntrada(nome, 'lugar'); marcar({ entrada: n.id }, n); }} />
            <small class="mu-vazio">Se não existir, dá para criar aqui mesmo.</small>
            <button type="button" class="mu-b mini" title="Gente, lugares, outros mapas, murais, textos..." onclick={() => (buscando = 'novo')}><Library size={13} /> Buscar da biblioteca</button>
            <button type="button" class="mu-b mini" onclick={() => (caixa = null)}>Cancelar</button>
          {:else}
            <form class="escala" onsubmit={guardarEscala}>
              <strong>Quanto mede essa linha?</strong>
              <input type="text" inputmode="decimal" aria-label="Quanto mede" placeholder="Ex.: 100" bind:value={valorEscala} use:focar />
              <select aria-label="Unidade" bind:value={unidade}><option>km</option><option>milhas</option><option>m</option><option>dias de viagem</option></select>
              <button type="submit" class="mu-b pri mini">Guardar escala</button>
            </form>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>

{#if tamanhoAberto}<TamanhoDoMapa mapa={m} onaplicar={redimensionado} onfechar={() => (tamanhoAberto = false)} />{/if}
{#if gerarAberto}<GerarContinente mapa={m} onusar={usarContinente} onfechar={() => (gerarAberto = false)} />{/if}

{#if buscando}<BuscarDaBiblioteca {oficina} imagens={false} titulo="O que fica aqui?" confirmar="Marcar no mapa" fora={new Set([`mapa:${m.id}`])} onescolher={achou} onfechar={() => (buscando = null)} />{/if}

<style>
  .previa { border: 1px solid var(--borda); border-radius: var(--raio-p); overflow: hidden; }
  .ed { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .ed > header { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-bottom: 1px solid var(--borda); min-width: 0; }
  .titulo { flex: 0 1 280px; font-family: var(--serif) !important; font-size: 15px !important; font-weight: 600; }
  .folga { flex: 1; }
  .meio { flex: 1; min-height: 0; display: flex; }
  .ferramentas { flex: none; width: 70px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 6px 5px; border-right: 1px solid var(--borda); background: var(--painel); }
  .ferramentas button { flex: none; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 2px; border: 1px solid transparent; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 11px; cursor: pointer; }
  /* na janela mais baixa, os 13 botões cabem sem rolar */
  @media (max-height: 860px) { .ferramentas button { gap: 2px; padding: 4px 2px; font-size: 10.5px; } .ferramentas { gap: 1px; } }
  .ferramentas button:hover { background: var(--hover); }
  .ferramentas .ativa { background: var(--sel); color: var(--sage); border-color: var(--sage); }
  .palco { position: relative; flex: 1; min-width: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; user-select: none; }
  canvas:focus-visible { outline-offset: -3px; }
  .opcoes { position: absolute; z-index: 3; top: 8px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; flex-wrap: wrap; justify-content: center; gap: 4px; width: max-content; max-width: calc(100% - 16px); padding: 5px 8px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2); font-size: 12px; }
  .opcoes button.op { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; cursor: pointer; }
  .opcoes button.op:hover { background: var(--hover); }
  .opcoes button.op.ativa { border-color: var(--sage); background: var(--sel); color: var(--sage); }
  .opcoes button.cor, .cores button { width: 22px; height: 22px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.45); border-radius: 50%; cursor: pointer; }
  .opcoes button.cor.ativa, .cores button.ativa { outline: 2px solid var(--sage); outline-offset: 1px; }
  .opcoes select { height: 28px !important; }
  .opcoes input[type='color'], .campo input[type='color'] { width: 34px; height: 26px; padding: 1px; border: 1px solid var(--borda); border-radius: var(--raio-xs); background: none; }
  .opcoes.ajustando { border: 2px solid #d99a1e; }
  .ajuste { font-weight: 600; }
  .larg { display: inline-flex; align-items: center; gap: 6px; }
  .larg input { width: 90px; }
  .anim { pointer-events: none; }
  .estilo { height: 30px; }
  .viagem { display: flex; flex-direction: column; gap: 6px; }
  .viagem table { border-collapse: collapse; font-size: 12px; }
  .viagem th, .viagem td { padding: 2px 4px 2px 0; text-align: left; font-weight: normal; white-space: nowrap; }
  .viagem input { width: 62px; }
  .ligada { border-color: var(--sage); color: var(--sage); }
  .cores { display: flex; flex-wrap: wrap; gap: 6px; }
  .linha { display: flex; align-items: flex-end; gap: 8px; }
  .check, .menu label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
  .menu label { padding: 6px 10px; }
  .menu select { margin-left: auto; }
  .risco { width: 1px; align-self: stretch; background: var(--borda); margin: 0 3px; }
  .dica-ferr { padding: 0 6px; }
  .segredo { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 8px; border: 1px solid transparent; border-radius: var(--raio-p); cursor: pointer; white-space: nowrap; }
  .segredo.ligado { border: 1px dashed #d99a1e; }
  .estado { position: absolute; z-index: 2; top: 45%; left: 50%; transform: translate(-50%, -50%); margin: 0; padding: 10px 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); font-size: 13px; text-align: center; }
  /* embaixo: no meio ficaria em cima dos marcadores */
  .falta { top: auto; bottom: 56px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 10px; width: min(360px, 90%); box-sizing: border-box; border-color: var(--erro); }
  .dica { position: absolute; z-index: 1; left: 50%; bottom: 14px; transform: translateX(-50%); margin: 0; padding: 7px 14px; border: 1px solid var(--borda); border-radius: var(--raio-pilula); background: var(--painel); font-size: 12.5px; white-space: nowrap; pointer-events: none; }
  .zoom { position: absolute; z-index: 2; right: 12px; bottom: 12px; display: flex; gap: 4px; }
  .zoom button { background: var(--painel); }
  .painel { position: absolute; z-index: 4; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2), 0 10px 30px rgba(0, 0, 0, 0.25); font-size: 13px; }
  .lado-d { top: 8px; right: 8px; width: 260px; max-height: calc(100% - 62px); overflow-y: auto; }
  aside header { display: flex; align-items: center; justify-content: space-between; }
  .camada { display: flex; align-items: center; gap: 4px; }
  .camada label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .camada span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .camada small { color: var(--muted); }
  .nova { display: grid; grid-template-columns: 1fr auto; gap: 5px; align-items: center; padding-top: 6px; border-top: 1px solid var(--borda); }
  .nova label { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .link { padding: 0; border: 0; background: none; color: var(--sage); font: inherit; font-weight: 600; cursor: pointer; text-align: left; overflow-wrap: anywhere; }
  .menu button { padding: 8px 10px; border: 0; border-radius: var(--raio-xs); background: none; color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .menu .perigo { color: var(--erro); }
  .menu { gap: 2px; padding: 4px; }
  .quem { display: flex; align-items: center; gap: 8px; }
  .quem div { display: flex; flex-direction: column; min-width: 0; }
  .quem b { font-family: var(--serif); font-size: 16px; overflow-wrap: anywhere; }
  .quem small { color: var(--muted); }
  .trecho { margin: 0; line-height: 1.45; color: var(--muted); overflow-wrap: anywhere; }
  .painel p { margin: 0; }
  /* o campo de entrada não estica nas colunas dos painéis */
  .painel :global(.esc) { flex: none; }
  .campo { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .campo input[type='range'] { width: 100%; }
  .caixa { width: 280px; }
  .oferta { width: 270px; }
  .pintando { bottom: 14px; }
  .caixa form { display: flex; gap: 6px; }
  .caixa form input { flex: 1; min-width: 0; }
  .caixa .escala { flex-direction: column; }

  @container (max-width: 940px) {
    .ed > header :global(.mu-b) { padding: 0 8px; }
  }
</style>
