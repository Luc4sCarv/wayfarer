<script lang="ts">
  import CarregandoMapa from './CarregandoMapa.svelte';
  import { avisar, confirmar } from '../ui/confirmar';
  import { registrarSaida, textoDaSaida } from '../sair';
  import { codigoDaCampanha, guardarCodigoDaCampanha } from '../rede/codigoMesa';
  import { carregarCampanhasJogo, registrarCampanhaJogo, salvarSnapshotJogo, type Perfil as PerfilApp } from '../perfil';
  import { esquecerIdentidadeGuardada } from '../rede/identidades';
  import { carregarPerfisMesa, marcarVisto, registrarPerfis, removerPerfilRegistrado, salvarPerfisMesa, type PerfilRegistrado } from './perfisMesa';
  import { montarSnapshot, semImagens, snapshotValido } from './snapshot';
  import { onMount, untrack } from 'svelte';
  import { emit, listen } from '@tauri-apps/api/event';
  import {
    CloudFog, Menu, MousePointer2, Hand, Paintbrush, Type, Ruler, Dices, WandSparkles, Sparkles, GripVertical, LogOut,
    Eye, EyeOff, Flame, Lightbulb, DoorOpen, DoorClosed, Blinds, Slash, Pencil, Eraser, RotateCcw, KeyRound, Plus, Minus, Crosshair, MessagesSquare, Image, BookOpen, Music, Blocks, Settings, Users, Swords, WifiOff, ChevronDown, Skull, ImagePlus, Scissors, CirclePlus, Lock, LockOpen, SquareDashedMousePointer, List, ArrowLeft, CircleQuestionMark, MapPlus, UserPlus,
    ScrollText,
  } from 'lucide-svelte';
  import ChatPainel from './ChatPainel.svelte';
  import Diario from './Diario.svelte';
  import FichaPublica from './FichaPublica.svelte';
  import { chaveNota } from './notasJogadores';
  import { ehMoldura } from '../regras/molduras';
  import SemFicha from './SemFicha.svelte';
  import Assistente from '../criacao/Assistente.svelte';
  import ConfigPainel from './ConfigPainel.svelte';
  import { configMesa, carregarPadroes, deveTocarSom, nomeNaMesa } from '../configMesa';
  import { atalhoAvancado } from './atalhos';
  import { tocarSomMensagem } from './somMensagem';
  import PlaylistPainel from './PlaylistPainel.svelte';
  import GaleriaArtes from './GaleriaArtes.svelte';
  import GaleriaJogador from './GaleriaJogador.svelte';
  import PlaylistJogador from './PlaylistJogador.svelte';
  import EnviarModal from './EnviarModal.svelte';
  import { salvarItem } from '../biblioteca';
  import DocumentoRecebido from './DocumentoRecebido.svelte';
  import type { Entrega } from './EntregarDocumento.svelte';
  import { ehDocumento, juntarPaginas, paginaDoNome, primeiroDaFila, marcarDocumento, novoIdDeDocumento, carregarVistos } from './documentos';
  import { carregarEnviados, carregarLiberados, cabeNoServidor, mimeDoEnvio, marcaDe, salvarEnviados, salvarLiberados, type Enviado } from './envios';
  import { MAX_BYTES_ENVIO, type ComandoPlaylist } from '../rede/protocolo';
  import GavetaArtes from './GavetaArtes.svelte';
  import MacrosPainel from './MacrosPainel.svelte';
  import { destinoDaArte, dentroDe, avisarMudancaGaleria, rotuloDaArte } from './galeria';
  import { carregarMacros, salvarMacros, mensagemDeMacro, resumoDaMensagem, type Macro } from './macros';
  import TocadorAudio, { type Situacao } from './TocadorAudio.svelte';
  import { infoDoVideo } from './youtube';
  import { carregarPlaylists, salvarPlaylists, extrairVideoYoutube, novaFaixa, estadoDeTocar, textoErroYoutube, limitarVolume, playlistsVazias, todasFaixas, listaAtual, listaDaFaixa, proximaFaixa, novoIdFaixaGlobal, adicionarFaixaNaLista, removerFaixaDaMesa, alternarRepetirFaixa, criarLista, renomearLista, apagarLista, escolherLista, definirModoLista, definirCapaLista, capaDaFaixa, miniaturaYoutube, reordenarFaixa, moverFaixaParaLista, type Playlists } from './playlist';
  import type { EstadoAudio, TokenCriado } from '../rede/protocolo';
  import CamadaAnotacoes from './CamadaAnotacoes.svelte';
  import { alinharPagina, desalinharPagina, moverDesenho, transformacao, transformacaoDeVolta, type Alinhamento } from './alinharPagina';
  import { entradasPresas, objetosRemovidos, restaurarObjetos } from './desfazerMesa';
  import PainelDesenho from './PainelDesenho.svelte';
  import PainelTexto from './PainelTexto.svelte';
  import PainelMedir from './PainelMedir.svelte';
  import PainelDados from './PainelDados.svelte';
  import PainelJogadores from './PainelJogadores.svelte';
  import PainelIniciativa from './PainelIniciativa.svelte';
  import CanvasMapa from './CanvasMapa.svelte';
  import { voltarMesa } from './voltarMesa';
  import { escolherImagem, arquivoDaBiblioteca } from "../seletorImagem";
  import BarraSuperior from './BarraSuperior.svelte';
  import JanelaFlutuante from './JanelaFlutuante.svelte';
  import MesaAberta from './MesaAberta.svelte';
  import { carregarJanela, salvarJanela } from './janelasMesa';
  import { CANAL_AMEACA, PEDE_A_MESA, simples, type RecadoAmeaca } from './ponteAmeaca';
  import PilulaMusica from './PilulaMusica.svelte';
  import BarraTurno from './BarraTurno.svelte';
  import { DADO_DAS_CHAMAS, EM_CHAMAS } from './emChamas';
  import { apagarIniciativa, lerIniciativa, maiorIdLocal, salvarIniciativa, temCombate } from './combateSalvo';
  import PedidoIniciativa from './PedidoIniciativa.svelte';
  import { CHAT_TRANSPARENTE_APOS_MS, combateComecou, situacaoDoChat } from './chatFlutuante';
  import { devoRolarIniciativa, faltamResponder, rolarAmeacasDosTokens, teclaProximoTurno } from './combate';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import BarraMapa from './BarraMapa.svelte';
  import Recolhivel from './Recolhivel.svelte';
  import CamadaTokens from './CamadaTokens.svelte';
  import CamadaAnimacoes from './CamadaAnimacoes.svelte';
  import CamadaFx from './CamadaFx.svelte';
  import MiraFx from './MiraFx.svelte';
  import PainelFx from './PainelFx.svelte';
  import { ControleFx } from './fxControle.svelte';
  import Mira from './Mira.svelte';
  import PainelCombate from './PainelCombate.svelte';
  import LancarMagia from './LancarMagia.svelte';
  import ResolverMagia from './ResolverMagia.svelte';
  import { movel } from '../ui/mover';
  import { ControleCombate, type Atacante } from './combateControle.svelte';
  import type { DadoNoTexto } from '../regras/magias/ameaca';
  import { ameacaDoToken, ataqueRolavelPorId, contaDaAmeaca, idAtaqueAmeaca, podeTrocarPainel } from './combateTela';
  import { tick } from 'svelte';
  import CamadaLuz, { type FerramentaLuz } from './CamadaLuz.svelte';
  import NevoaLuz from './NevoaLuz.svelte';
  import CanvasTokens from './CanvasTokens.svelte';
  import { ehRecorte } from './recortes';
  import RecorteVisao from './RecorteVisao.svelte';
  import NevoaManual from './NevoaManual.svelte';
  import PincelNevoa, { type FormaFerramenta as FormaNevoaUi } from './PincelNevoa.svelte';
  import { adicionarTraco, cobrirTudo, revelarTudo, temNevoaManual, type ModoNevoa, type NevoaManual as DadosNevoa, type TracoNevoa } from './nevoaManual';
  import { adicionarFonte, alternarPorta, assinaturaLuz, AMBIENTES, mudarFonte, mudarParede, portaAoAlcance, portaMaisProxima, redefinirNevoa, removerFonte, removerParede, segmentosDeMovimento, TIPOS_FONTE, type Ambiente, type ConfigLuz, type TipoFonte } from './luz';
  import { Explorado, lerGuardadoEm, type GuardadoEm, chaveNevoa, espectadorDoToken, fontesDaPagina, gravarNevoa, infoQualidade, lerNevoa, nivelNoPonto, paginaComoJogador, poligonosDaVisao, semTokensNaNevoa, poligonosDasFontes, semTelhadosOcupados, type CenaLuz } from './visaoMesa';
  import CamadasConteudo from './CamadasConteudo.svelte';
  import { CAMADAS } from './paginas';
  import { conteudoDaPagina, type ItemConteudo } from './camadasConteudo';
  import { ferramentasDaCamada } from './ferramentasCamada';
  import AmeacasPainel from './AmeacasPainel.svelte';
  import MenuAtaque from './MenuAtaque.svelte';
  import type { PingVisual } from './CanvasTokens.svelte';
  import { DURACAO_PING } from './CanvasTokens.svelte';
  import {
    CAMADAS_TOKEN, imagemDoObjeto, categoriaDeTexto, celulasDaCategoria, ehCategoria, encaixaNaGrade, ehToken, marcarCaidos, podeReordenar, tokenNoPonto, aplicarMovimentos, encaixarToken, escalaDaCategoria, ladoPx, novoIdToken, novoToken, reduzirTokens, sincronizarJogadores, migrarDonos, soltarDono, todosTokens, tokenDeJogador, tokensDaVez,
    type AcaoToken, type CamadaToken, type ComoOrdem, type Movimento, type Token, type TokenImagem,
  } from './tokens';
  import { ataquesRolaveis, celulasDaAmeaca, mensagemDoDano, mensagemDoTeste, mensagensDoAtaque, rolarIniciativaDaAmeacaCompleta, tokenDeAmeaca, type AmeacaMestre, type MemoriaAmeacas, editarAmeaca } from './ameacas';
  import { prepararImagemToken, nomeDoToken } from './tokenImagem';
  import { prepararImagemArte, tamanhoDaMidia } from './imagemArte';
  import { capturar, comoNaCamada, encaixarImagem, guardarComoColocar, imagemNoPonto, inserirImagem, instantaneoIgual, lerComoColocar, lugarDaImagem, moverImagemPara, ordemDaImagem, podeOrdenar, repor, tamanhoDeEntrada, type ComoColocar, type Instantaneo, type LugarImagem } from './imagens';
  import AlcasImagem from './AlcasImagem.svelte';
  import ColocarComo from './ColocarComo.svelte';
  import { ehAnimavel, ehNomeDeMidia, mimeDoArquivo } from './midia';
  import type { Pt } from './geometria';
  import { menusRecolhidos, idDoPainel } from './menus';
  import PaginasMenu from './PaginasMenu.svelte';
  import TokenPainel, { type AcaoRolar, type SecaoToken } from './TokenPainel.svelte';
  import type { Atalho } from './MenuToken.svelte';
  import { racasComVisao, visaoDaRaca } from './visao';
  import MenuContexto from './MenuContexto.svelte';
  import PvPmMini from './PvPmMini.svelte';
  import LuzMini from './LuzMini.svelte';
  import { aoContexto } from './contextoAcao';
  import { agruparItens, encurtarMenuToken, GRUPOS_IMAGEM, GRUPOS_TOKEN, itensDaImagem, itensDaSelecao, itensDoMapa, itensDoToken, ordenarItens } from './menuContexto';
  import SelecaoArea from './SelecaoArea.svelte';
  import PainelLote from './PainelLote.svelte';
  import { pecasEditaveis, removerDaLuz, totalSelecao, type SelecaoMista } from './selecaoArea';
  import PainelGrade from './PainelGrade.svelte';
  import PainelCanvas from './PainelCanvas.svelte';
  import PainelEscala from './PainelEscala.svelte';
  import PainelCor from './PainelCor.svelte';
  import PainelPagina from './PainelPagina.svelte';
  import AlinharGrade from './AlinharGrade.svelte';
  import SepararCamada, { type PecaRecortada } from './SepararCamada.svelte';
  import type { Recorte } from './recortes';
  import { adicionarRecortes, colocarNaPilha, gruposDaPagina, mudarRecorte, novoRecorte, objetoPorId, ocultarGrupo, passoNaPilha, removerObjetosPorId, todosObjetos, type PosicaoNaPilha } from './recortes';
  import './painelMapa.css';
  import { mensagemAtaque, comVisibilidade, mensagemDeEntrada, mensagemDeExpressao, mensagemParaAlvo, mensagemRolagem, mensagemTexto, mensagensDeResultadoFicha, limitarMensagens, juntarHistorico, type AlvoSussurro, type Mensagem, type Visibilidade } from './chat';
  import { alvosDeSussurro, chaveDaConversa, novosSussurros, somarNaoLida, textoDoAviso, totalNaoLidas, zerarNaoLidas, type NaoLidas } from './sussurros';
  import { aplicarOpDesenhos, ID_MESTRE, type Anotacao, type ConfigFerramentas, type EstiloTexto, type OpDesenho } from './anotacoes';
  import type { EventoMedicao } from './regua';
  import { mensagemDoChat } from '../textoChat';
  import { descricaoUtil, rolarAtaque, rolarPericia, rotuloTipoDano } from '../rolagens';
  import { escolhaRolagem, modoDaFicha } from '../escolhaRolagem.svelte';
  import type { ModoRolagem } from '../dados';
  import { catalogo } from '../conteudo';
  import {
    enquadrar, limitarPosicao, mover, posicaoPadraoZoom, posicaoPainel, percentual, vistaInicial, zoomDaRoda, zoomEmPonto,
    ZOOM_MAX, ZOOM_MIN, centralizarEm, ponteBarra, RECUO_PONTE, type PonteBarra, type Posicao, type VistaMapa,
  } from './mapa';
  import {
    ID_PAGINA_INICIAL, corFundoEfetiva, definirCorFundo, voltarCorFundoPadrao, abrirPagina, aplicarFundo, apagarPagina, arquivosEmUso, contextoDe, criarPagina, definirCamadaAtiva, duplicarPagina,
    estadoInicialPaginas, moverJogadores, mudarPagina, novaPagina, paginaAtual, paginaDosJogadores, paginaPublica, posicionarFundo,
    camadaTravada, travarCamada, redimensionarCelula, removerFundoPagina, novoIdImagem, renomearPagina, reordenarPagina, visibilidadeCamada, MAX_PAGINAS, type AcaoMapa, type CamadaId, type EstadoPaginas, type Pagina,
  } from './paginas';
  import { editarCanvas, type CampoCanvas } from './geometria';
  import { extensaoDoMime, miniaturaDeBytes, nomeDoFundo, prepararFundo } from './mapaImagem';
  import { arquivosDisponivel, urlBiblioteca, iniciarUrls, lerArquivoBiblioteca, listarCategorias, criarCategoria, salvarImagem, salvarImagemDeCaminho, type Imagem, lerArquivoMapa, mimeDeArquivo, removerArquivoMapa, salvarArquivoMapa, urlArquivoMapa, urlArquivoMapaLimpa } from '../arquivos';
  import { carregarChat, carregarConfigFerramentas, salvarConfigFerramentas, carregarLarguraPainel, salvarLarguraPainel, carregarPaginas, carregarFichas, carregarAmeacas, salvarAmeacas, carregarPosicaoZoom, salvarChat, salvarPaginas, salvarPosicaoZoom, carregarAnotacoes, salvarAnotacoes } from '../armazenamentoApp';
  import { PAINEL_PADRAO, limitarPainel, painelMax, PAINEL_MIN } from './painel';
  import { calcular } from '../regras/calculos';
  import { gastarNaRolagem, gastarNoTeste } from '../regras/usosAtaque';
  import { ClienteRede, destinoDaMensagem } from '../rede/cliente';
  import { estadoInicialRede, type EstadoRede } from '../rede/estado';
  import { aplicarIniciativaLocal } from '../rede/iniciativaLocal';
  import { iniciativaVazia, type EstadoIniciativa } from '../rede/protocolo';
  import { abrirServidor, anfitriaoDisponivel, clienteDoMestre, fecharServidor, type InfoMesa } from '../rede/anfitriao';
  import { aplicarPontos } from '../rede/pontos';
  import { fichaCaida, precisaEstabilizar, reconciliarQueda, testarEstabilizar, CD_ESTABILIZAR } from '../regras/queda';
  import { estadoPv } from '../regras/pontos';
  import { resumoDeFicha } from '../rede/resumo';
  import { chaveDecisao, decisoesAReenviar, decisoesGuardadas, fichaParaMesa, guardarDecisao, pendentesDaFicha, type Decisao, type Decisoes } from '../homebrew/aprovacao';
  import type { EntradaHb } from '../homebrew/modelo';
  import { fotoDoToken, miniaturaDoRetrato } from '../rede/miniatura';
  import { carregarPorta } from '../rede/porta';
  import { EVENTO_MIRANDO, EVENTO_ROLAGEM, RENOVA_MS, eventoRolagemValido, limparMesaAtiva, marcarMesaAtiva } from '../rede/ponte';
  import { abrirOuFocarJanelaAmeaca, noTauri } from '../janelas';
  import type { AcaoIniciativa, JogadorOnline, PatchPontos, PingRede } from '../rede/protocolo';
  import type { Campanha } from '../campanhas';
  import type { FichaSalva } from '../fichas';
  import ResumoRegras from '../ui/ResumoRegras.svelte';
  import { livrosParaRede } from '../livros/rede';
  import { livrosForaDaMesa, type LivroFora } from '../livros/mesaLivros';
  import { carregarRecusados, salvarRecusados } from '../livros/preferencias';
  import { LIVROS } from '../livros/instalados';
  import { NOME_ATRIBUTO, type AtaqueCalculado, type AtributoId, type Derivados, type Ficha, type PericiaCalculada } from '../regras/tipos';

  let { campanha, fichas, nomeUsuario, onsair, onvincular, onabrirficha, oncriarficha, onmedicao, onmensagem, papel = 'jogador', rede: redeInicial = null, onalterarficha, perfil = null, endereco = '', codigo = '', offline = null, onlivros }: {
    /** mestre: os livros da mesa mudaram por aqui (gravar na campanha) */
    onlivros?: (ids: string[]) => void;
    campanha: Campanha;
    fichas: FichaSalva[];
    nomeUsuario: string;
    onsair: () => void;
    onvincular: (fichaId: string | undefined) => void;
    onabrirficha?: (fichaId: string) => void;
    /** jogador sem ficha criou uma na mesa (assistente/Criar rápido): o app grava a ficha; a mesa a vincula em seguida */
    oncriarficha?: (s: FichaSalva) => void;
    /** gancho para a rede: medição feita com a régua (hoje ninguém assina) */
    onmedicao?: (e: EventoMedicao) => void;
    /** gancho para a rede: toda mensagem nova do chat (traz a visibilidade das rolagens) */
    onmensagem?: (m: Mensagem) => void;
    /** 'mestre': mesma interface, com abrir/fechar a mesa em rede, jogadores e iniciativa */
    papel?: 'mestre' | 'jogador';
    /** conexão já feita (jogador que entrou por IP + código); o mestre cria a sua ao abrir a mesa */
    rede?: ClienteRede | null;
    /** o mestre alterou PV/PM/condições: devolve a ficha atualizada para ser gravada */
    onalterarficha?: (fichaId: string, ficha: Ficha) => void;
    /** jogador: o perfil deste PC (id é o dono dos tokens) */
    perfil?: PerfilApp | null;
    /** jogador: endereço (ip:porta) e código usados para entrar, guardados em "Campanhas em que jogo" para reconectar */
    endereco?: string;
    codigo?: string;
    /** jogador: abre a campanha salva SEM mestre (sandbox): tudo o que mudar aqui é descartado; `snapshot` é o gravado no fim da última sessão */
    offline?: { campanhaId: string; snapshot: unknown; fichaId?: string } | null;
  } = $props();

  // ---------- painel direito ----------
  type Aba = 'chat' | 'jogadores' | 'ameacas' | 'token' | 'artes' | 'diario' | 'playlist' | 'macros' | 'config';
  const todasAbas: { id: Aba; nome: string; icone: typeof Menu }[] = [
    { id: 'chat', nome: 'Chat', icone: MessagesSquare },
    { id: 'jogadores', nome: 'Jogadores', icone: Users },
    { id: 'ameacas', nome: 'Ameaças', icone: Skull },
    { id: 'token', nome: 'Token', icone: Crosshair },
    { id: 'artes', nome: 'Artes', icone: Image },
    { id: 'diario', nome: 'Ficha', icone: BookOpen },
    { id: 'playlist', nome: 'Playlist', icone: Music },
    { id: 'macros', nome: 'Macros', icone: Blocks },
    { id: 'config', nome: 'Configurações', icone: Settings },
  ];
  // o mestre não tem a aba Ficha (vê as dos jogadores em Jogadores); o jogador vê o grupo dentro da aba Ficha, que existe
  // sempre (também sozinho ou desconectado)
  const abas = $derived(
    todasAbas.filter((a) => {
      if (a.id === 'diario') return papel !== 'mestre';
      if (a.id === 'ameacas') return papel === 'mestre';
      if (a.id === 'token') return !!tokenDoMenu || aba === 'token';
      if (a.id === 'jogadores') return papel === 'mestre';
      return true;
    }),
  );
  let aba = $state<Aba>('chat');
  // jogador: o que antes era a aba Jogadores agora mora na aba Ficha
  $effect(() => {
    if (papel !== 'mestre' && aba === 'jogadores') aba = 'diario';
  });
  /** jogador: de quem é a ficha resumida aberta na aba Ficha ('' = a dele) */
  let vendoId = $state('');
  // janelas flutuantes sobre o mapa (abrem pela barra superior): Combate (a iniciativa) e o Chat flutuante
  let iniciativaAberta = $state(false);
  let chatFlutuante = $state(false);
  // Y8b: minimizado (vira ícone na barra), uso (para a transparência e o fechamento por inatividade)
  let chatMin = $state(false);
  let chatEsmaecido = $state(false);
  let chatDentro = false;
  let chatUltimoUso = 0;
  let chatUltimaMsg = 0;
  function abrirChat() {
    chatFlutuante = true;
    chatMin = false;
    chatDentro = false;
    chatUltimoUso = Date.now();
    chatUltimaMsg = chatUltimoUso;
    chatEsmaecido = false;
  }
  function alternarChat() {
    if (chatFlutuante && chatMin) {
      abrirChat();
      return;
    }
    if (chatFlutuante) chatFlutuante = false;
    else abrirChat();
  }
  function usoDoChat(tipo: "dentro" | "fora" | "uso") {
    if (tipo === "dentro") chatDentro = true;
    else if (tipo === "fora") chatDentro = false;
    if (tipo !== "fora") chatUltimoUso = Date.now();
    chatEsmaecido = false;
  }

  // Y8b: mensagem nova, transparência, fechamento por inatividade e abertura sozinha no começo do combate
  $effect(() => {
    void mensagens.length;
    untrack(() => {
      chatUltimaMsg = Date.now();
      if (chatFlutuante && !chatMin) chatEsmaecido = false;
    });
  });
  $effect(() => {
    if (!chatFlutuante || chatMin) return;
    const t = setInterval(() => {
      const s = situacaoDoChat(Date.now(), { dentro: chatDentro, ultimoUso: chatUltimoUso, ultimaMensagem: chatUltimaMsg });
      if (s === "fechar") chatFlutuante = false;
      else chatEsmaecido = s === "transparente";
    }, Math.min(1000, CHAT_TRANSPARENTE_APOS_MS));
    return () => clearInterval(t);
  });
  let combateAntes: boolean | null = null;
  $effect(() => {
    const ativa = iniciativaAtual.ativa;
    untrack(() => {
      // começa minimizado (ícone na barra), para não cobrir o mapa; se já estava aberto, fica como está
      if (combateComecou(combateAntes, ativa) && (ehMestre || !!rede) && !chatFlutuante) {
        abrirChat();
        chatMin = true;
      }
      combateAntes = ativa;
    });
  });

  // ---------- largura do painel (redimensionável) ----------
  let janelaL = $state(typeof window === 'undefined' ? 1280 : window.innerWidth);
  let larguraBruta = $state(carregarLarguraPainel(janelaL));
  const larguraPainel = $derived(limitarPainel(larguraBruta, janelaL)); // acompanha o redimensionar da janela
  let redimensionando = $state(false);
  function iniciarRedimensao(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const direita = alvo.parentElement!.getBoundingClientRect().right;
    redimensionando = true;
    const mexer = (ev: PointerEvent) => (larguraBruta = limitarPainel(direita - ev.clientX, janelaL));
    const soltar = () => {
      redimensionando = false;
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      salvarLarguraPainel(larguraBruta);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }
  function larguraPadrao() {
    larguraBruta = limitarPainel(PAINEL_PADRAO, janelaL);
    salvarLarguraPainel(larguraBruta);
  }
  function tecladoPainel(e: KeyboardEvent) {
    const passo = e.key === 'ArrowLeft' ? 20 : e.key === 'ArrowRight' ? -20 : 0;
    if (!passo) return;
    e.preventDefault();
    larguraBruta = limitarPainel(larguraPainel + passo, janelaL);
    salvarLarguraPainel(larguraBruta);
  }

  // ---------- chat ----------
  // o pai remonta o componente (#key) ao trocar de mesa
  // svelte-ignore state_referenced_locally
  const mesaId = campanha.id;
  let localMsgs: Mensagem[] = $state(carregarChat(mesaId));
  const vinculada = $derived(fichas.find((s) => s.id === campanha.fichaId) ?? null);
  const nomePersonagem = $derived(vinculada?.ficha.nome.trim() || '');
  /** nome do usuário no chat desta mesa (Configurações → Nome de exibição) */
  const nomeMesa = $derived(nomeNaMesa($configMesa, nomeUsuario));
  const autores = $derived([nomeMesa, ...(nomePersonagem && nomePersonagem !== nomeMesa ? [nomePersonagem] : [])]);
  let comoEscolhido = $state('');
  const como = $derived(autores.includes(comoEscolhido) ? comoEscolhido : autores[autores.length - 1]);

  // ---------- rede ----------
  // svelte-ignore state_referenced_locally
  let rede: ClienteRede | null = $state(redeInicial);
  // svelte-ignore state_referenced_locally
  const ehOffline = !!offline && papel === 'jogador';
  /** jogador sem ficha: aviso "Agora não" e criação da ficha dentro da mesa (a conexão não se perde) */
  let semFichaOculto = $state(false);
  let criandoFicha: 'novo' | 'aleatoria' | null = $state(null);
  function fichaCriadaNaMesa(s: FichaSalva) {
    oncriarficha?.(s);
    onvincular(s.id);
    criandoFicha = null;
  }
  // svelte-ignore state_referenced_locally
  const snapOff = ehOffline ? snapshotValido(offline?.snapshot) : null;
  const estadoOffline = (): EstadoRede => ({ ...estadoInicialRede('jogador'), meuId: perfil?.id ?? '', mapa: snapOff?.pagina ?? null, imagens: snapOff?.imagens ?? {} });
  // svelte-ignore state_referenced_locally
  let redeSt: EstadoRede = $state(ehOffline ? estadoOffline() : estadoInicialRede(papel));
  $effect(() => {
    const r = rede;
    if (!r) {
      redeSt = ehOffline ? estadoOffline() : estadoInicialRede(papel);
      return;
    }
    r.onpontos = (p) => aoMestreAlterar(p);
    r.onhomebrew = papel === 'jogador' ? (d) => (decisoesHb = { ...decisoesHb, ...d }) : null;
    r.onfaltaimagem = papel === 'mestre' ? (id) => void enviarFundoAoServidor(r, id) : null;
    r.onping = (p) => receberPing(p);
    r.ontokensmovidos = papel === 'mestre' ? (pid, movs) => aoTokensMovidos(pid, movs) : null;
    r.ontokencriado = papel === 'mestre' ? (pid, t) => aoTokenCriado(pid, t) : null;
    r.onenviocheio = papel === 'mestre' ? envioRecusado : null;
    r.onplaylist = papel === 'mestre' ? (c, jid) => atenderPlaylist(c, jid) : null;
    r.ondesenhos = papel === 'mestre' ? (pid, op, deMim) => { if (!deMim) aplicar(mudarPagina(pg, pid, (p) => ({ ...p, desenhos: aplicarOpDesenhos(p.desenhos, op) }))); } : null;
    r.onportaalternada = papel === 'mestre' ? (pid, id, aberta) => aplicar(mudarPagina(pg, pid, (p) => ({ ...p, luz: alternarPorta(p.luz, id, aberta) }))) : null;
    const parar = r.assinar((e) => (redeSt = e));
    return () => {
      parar();
      r.onpontos = null;
      r.onhomebrew = null;
      r.onfaltaimagem = null;
      r.onping = null;
      r.ontokensmovidos = null;
      r.ontokencriado = null;
      r.onplaylist = null;
      r.onenviocheio = null;
      r.onportaalternada = null;
      r.ondesenhos = null;
    };
  });
  /** chat vindo do servidor (conectado ou reconectando); fora disso vale o chat local */
  const usandoRede = $derived(!!rede && (redeSt.status === 'conectado' || redeSt.status === 'reconectando' || redeSt.status === 'conectando'));
  const online = $derived(!!rede && redeSt.status === 'conectado');
  // avisos só deste computador (expressão inválida, sem conexão...), misturados ao chat da rede por horário
  let avisosLocais: Mensagem[] = $state([]);
  // o mestre guarda o histórico da mesa (o servidor esquece ao fechar o app): ao reabrir, o que ele viu volta
  const todasMensagens = $derived(usandoRede ? [...(papel === 'mestre' ? juntarHistorico(localMsgs, redeSt.mensagens) : redeSt.mensagens), ...avisosLocais].sort((a, b) => a.quando - b.quando) : localMsgs);
  $effect(() => {
    const rm = redeSt.mensagens;
    if (papel !== 'mestre' || !usandoRede) return;
    untrack(() => {
      const junto = juntarHistorico(localMsgs, rm);
      // compara mensagem a mensagem: o cartão de combate muda sem mudar de id
      if (junto.length === localMsgs.length && junto.every((m, i) => m === localMsgs[i])) return;
      localMsgs = junto;
      salvarChat(mesaId, junto);
    });
  });
  // "limpar o registro do chat" é local: esconde o que veio até o instante da limpeza (o servidor/os outros não mudam)
  const CH_CHAT_LIMPO = `wayfarer-chat-limpo-v1-${mesaId}`;
  let limpoEm = $state(Number((() => { try { return localStorage.getItem(CH_CHAT_LIMPO); } catch { return null; } })()) || 0);
  const mensagens = $derived(limpoEm ? todasMensagens.filter((m) => m.quando > limpoEm) : todasMensagens);
  function limparChat() {
    limpoEm = Date.now();
    try { localStorage.setItem(CH_CHAT_LIMPO, String(limpoEm)); } catch { /* ignora */ }
    localMsgs = [];
    salvarChat(mesaId, localMsgs);
    avisosLocais = [];
  }
  // som de nova mensagem (de outra pessoa); só depois da primeira leitura, para não tocar o histórico
  let ultimaMsg: string | null = null;
  let primeiraLeitura = true;
  $effect(() => {
    const ultima = todasMensagens[todasMensagens.length - 1];
    const id = ultima?.id ?? null;
    if (primeiraLeitura) {
      primeiraLeitura = false;
      ultimaMsg = id;
      return;
    }
    if (id === ultimaMsg) return;
    ultimaMsg = id;
    if (!ultima || ultima.tipo === 'sistema' || ultima.autor === nomeUsuario || autores.includes(ultima.autor)) return;
    if (deveTocarSom($configMesa, typeof document !== 'undefined' && document.hasFocus())) tocarSomMensagem();
  });
  function avisoLocal(texto: string) {
    avisosLocais = limitarMensagens([...avisosLocais, { id: `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, quando: Date.now(), autor: '', tipo: 'sistema', texto }]);
  }

  // aviso curto sobre o mapa (some sozinho); para o que é informação do sistema e não conversa
  let toast = $state('');
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function avisoDiscreto(texto: string) {
    toast = texto;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = ''), 6000);
  }

  function empurrar(m: Mensagem | null) {
    if (!m) return;
    if (usandoRede && m.tipo === 'sistema') return avisoLocal(m.texto); // erros de comando não vão à rede
    if (usandoRede) {
      const d = destinoDaMensagem(m);
      if (!rede?.enviarMensagem(m, d.destino, d.para)) avisoLocal('Sem conexão com a mesa: a mensagem não foi enviada.');
    } else {
      localMsgs = limitarMensagens([...localMsgs, m]);
      salvarChat(mesaId, localMsgs);
    }
    onmensagem?.(m);
  }
  // ---------- sussurros ----------
  /** quem pode receber sussurro agora (o mestre: os jogadores conectados; o jogador: o mestre); vazio fora da rede */
  const alvosSus = $derived(online ? alvosDeSussurro(papel, redeSt.jogadores, redeSt.meuId) : []);
  /** modo sussurro do chat (null = Todos); vale para a aba Chat e para o Chat flutuante */
  let destinoSus = $state<AlvoSussurro | null>(null);
  let naoLidas = $state<NaoLidas>({});
  let avisoSus = $state<{ chave: string; nome: string; texto: string; n: number } | null>(null);
  let avisoSusN = 0;
  /** o chat está na tela (aba Chat aberta ou janela do Chat flutuante) */
  const chatAVista = $derived(aba === 'chat' || (chatFlutuante && !chatMin));
  const naoLidasTotal = $derived(totalNaoLidas(naoLidas));
  function escolherDestino(a: AlvoSussurro | null) {
    destinoSus = a;
    if (a) naoLidas = zerarNaoLidas(naoLidas, a.id);
    if (avisoSus && a && avisoSus.chave === a.id) avisoSus = null;
  }
  const enviarTexto = (t: string, alvo: AlvoSussurro | null = null) => {
    if (alvo && t.trim()) {
      if (alvo.id && !redeSt.jogadores.some((j) => j.id === alvo.id)) return avisoLocal(`${alvo.nome} não está conectado(a): o sussurro não foi enviado.`);
      return empurrar(mensagemParaAlvo(como, t, alvo, { souMestre: ehMestre, meuId: redeSt.meuId }));
    }
    empurrar(mensagemDeEntrada(como, t, Math.random, Date.now(), usandoRede ? { souMestre: ehMestre, meuId: redeSt.meuId, alvos: alvosSus } : undefined));
  };
  // sussurros recebidos: contam como não lidos (aba/botão/menu) e mostram um aviso curto com Responder
  const susVistas = new Set<string>();
  let susPrimeira = true;
  let susTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    if (!online) return; // o histórico que chega no handshake é lido de uma vez, sem virar aviso
    const novos = novosSussurros(mensagens, susVistas, redeSt.meuId, susPrimeira);
    susPrimeira = false;
    untrack(() => {
      for (const m of novos) {
        const chave = chaveDaConversa(m, papel);
        if (chatAVista && destinoSus?.id === chave) continue; // já está conversando com essa pessoa
        const nome = (papel === 'mestre' ? redeSt.jogadores.find((j) => j.id === chave)?.nome : '') || m.autor || 'Alguém';
        naoLidas = somarNaoLida(naoLidas, chave, nome, m);
        avisoSus = { chave, nome, texto: textoDoAviso(nome, m.texto), n: ++avisoSusN };
        clearTimeout(susTimer);
        susTimer = setTimeout(() => (avisoSus = null), 9000);
      }
    });
  });
  // ao trazer o chat para a tela, o que estava pendente foi visto
  $effect(() => {
    if (chatAVista) untrack(() => (naoLidas = zerarNaoLidas(naoLidas)));
  });
  $effect(() => {
    if (chatAVista) untrack(() => { if (avisoSus && naoLidasTotal === 0) avisoSus = null; });
  });
  function responderSussurro() {
    const av = avisoSus;
    if (!av) return;
    const alvo = alvosSus.find((a) => a.id === av.chave) ?? { id: av.chave, nome: av.nome };
    avisoSus = null;
    escolherDestino(alvo);
    if (chatFlutuante) chatMin = false;
    else aba = 'chat';
    chatPreenchido = { texto: '', n: (chatPreenchido?.n ?? 0) + 1 };
  }
  /** perícia e atributo do Diário: com o modo (vantagem) e quem vê escolhidos ali */
  function rolarPericiaNoChat(p: PericiaCalculada) {
    empurrar(mensagemRolagem(como, p.nome, rolarPericia(p.calculo.total, Math.random, modoDaFicha()), Date.now(), escolhaRolagem.visibilidade));
    gastarNaFicha((f, d) => gastarNoTeste(f, d, p.id, p.nome));
    aba = 'chat';
  }
  function rolarAtributoNoChat(nome: string, total: number, atributo: AtributoId) {
    empurrar(mensagemRolagem(como, `Teste de ${nome}`, rolarPericia(total, Math.random, modoDaFicha()), Date.now(), escolhaRolagem.visibilidade));
    gastarNaFicha((f, d) => gastarNoTeste(f, d, `atributo:${atributo}`, nome));
    aba = 'chat';
  }
  /** poder, habilidade ou magia: vai como texto comum */
  function mandarAoChat(t: { titulo: string; texto: string }) {
    empurrar(mensagemTexto(como, mensagemDoChat(t)));
    aba = 'chat';
  }
  function rolarAtaqueNoChat(a: AtaqueCalculado) {
    if (a.indisponivel) return;
    const f = vinculada?.ficha;
    if (f && fichaCaida(f, calcular(f, catalogo).pvMax.total)) void confirmarCaido(f.nome.trim() || 'Seu personagem').then((ok) => ok && mandarAtaque(a));
    else mandarAtaque(a);
  }
  function mandarAtaque(a: AtaqueCalculado) {
    empurrar(
      mensagemAtaque(como, a.nome, rolarAtaque(a.teste.total, a.dano, a.critico, Math.random, a.extra, modoDaFicha()), Date.now(), {
        ...comVisibilidade(escolhaRolagem.visibilidade),
        tipoDano: rotuloTipoDano(a.tipoDano),
        descricao: descricaoUtil(catalogo.armas[a.armaId]?.descricao),
      }),
    );
    aba = 'chat';
    gastarPorAtaque(a);
  }
  /** rolar sem alvo também gasta o que vale para um ataque só */
  function gastarPorAtaque(a: AtaqueCalculado) {
    gastarNaFicha((f, d) => gastarNaRolagem(f, d, a));
  }
  function gastarNaFicha(gastar: (f: Ficha, d: Derivados) => unknown) {
    if (!vinculada) return;
    const copia = structuredClone($state.snapshot(vinculada.ficha)) as Ficha;
    if (gastar(copia, calcular(copia, catalogo))) onalterarficha?.(vinculada.id, copia);
  }

  // ---------- mestre: abrir/fechar a mesa em rede ----------
  let infoMesa: InfoMesa | null = $state(null);
  let abrindo = $state(false);
  let erroHost = $state('');
  const porta = carregarPorta();
  async function abrirMesa() {
    if (abrindo) return;
    abrindo = true;
    erroHost = '';
    try {
      const info = await abrirServidor(porta, codigoDaCampanha(mesaId));
      guardarCodigoDaCampanha(mesaId, info.codigo);
      const c = clienteDoMestre(info, nomeUsuario, undefined, { id: campanha.id, nome: campanha.nome }, livrosParaRede(campanha.livros ?? []));
      combateLigadoA = c;
      combate.ligar(c); // antes de abrir: nada do que chega no aperto de mão se perde
      await c.abrir();
      infoMesa = info;
      rede = c;
      // mesa nova no servidor: devolve o combate que está aqui (salvo de antes, ou conduzido sem rede)
      if (temCombate(iniLocal)) {
        c.iniciativa('restaurar', { estado: iniLocal });
        if (retomada === 'oferta') retomada = 'aberta';
      }
    } catch (e) {
      combateLigadoA = null;
      combate.ligar(null);
      await fecharServidor().catch(() => {});
      infoMesa = null;
      erroHost = e instanceof Error ? e.message : typeof e === 'string' ? e : 'Não foi possível abrir a mesa.';
    } finally {
      abrindo = false;
    }
  }
  async function fecharMesa() {
    const r = rede;
    rede = null;
    infoMesa = null;
    avisosLocais = [];
    r?.desconectar();
    await fecharServidor().catch(() => {});
  }
  const jogadoresOnline = $derived(redeSt.jogadores.filter((j) => j.papel === 'jogador').length);
  // fechar o app: a janela pergunta aqui (main.ts)
  onMount(() => registrarSaida(() => (papel === 'mestre' ? textoDaSaida({ mesaAberta: !!infoMesa, jogadores: jogadoresOnline, combate: iniciativaAtual.ativa }) : null)));
  async function pedirSaida() {
    const combateRolando = papel === 'mestre' && iniciativaAtual.ativa;
    const comJogadores = papel === 'mestre' && !!rede && jogadoresOnline > 0;
    const partes = [
      ...(comJogadores ? [`Sair fecha a mesa e desconecta ${jogadoresOnline} ${jogadoresOnline === 1 ? 'jogador' : 'jogadores'}.`] : []),
      ...(combateRolando ? ['O combate fica salvo e volta quando você reabrir a mesa.'] : []),
    ];
    if (partes.length && !(await confirmar({ titulo: 'Sair da mesa', texto: `${partes.join(' ')} Sair mesmo?`, confirmar: comJogadores ? 'Fechar a mesa e sair' : 'Sair', cancelar: 'Continuar jogando', perigo: true }))) return;
    onsair();
  }
  // o botão "← campanha" fica na barra de título da janela (TitleBar), no lugar do título
  $effect(() => {
    const nome = campanha.nome;
    voltarMesa.set({ rotulo: nome, acao: () => void pedirSaida() });
    return () => voltarMesa.set(null);
  });
  // o mestre fecha a mesa ao sair da tela; o jogador só desconecta
  onMount(() => () => {
    if (papel === 'mestre' && anfitriaoDisponivel()) void fecharServidor().catch(() => {});
    rede?.desconectar();
    limparMesaAtiva();
  });

  // ---------- homebrew: aprovação do mestre (Y12) ----------
  /** jogador: decisões que o mestre mandou (chave "hb-id@atualizadoEm") */
  let decisoesHb = $state<Decisoes>({});
  /** mestre: muda a cada decisão, para recalcular a fila */
  let hbVersao = $state(0);
  const homebrewPendente = $derived.by(() => {
    void hbVersao;
    if (papel !== 'mestre') return [];
    return redeSt.jogadores
      .filter((j) => j.papel === 'jogador')
      .flatMap((j) => pendentesDaFicha(redeSt.fichas[j.id], decisoesGuardadas(campanha.id, j.id)).map((entrada) => ({ jogadorId: j.id, jogador: j.resumo?.personagem || j.nome, entrada })));
  });
  function decidirHomebrew(jogadorId: string, e: EntradaHb, d: Decisao) {
    guardarDecisao(campanha.id, jogadorId, e, d);
    rede?.decidirHomebrew(jogadorId, { [chaveDecisao(e)]: d });
    hbVersao++;
  }
  // mestre: ficha de jogador com livro que a mesa não usa
  // svelte-ignore state_referenced_locally
  let recusadosLivros = $state(carregarRecusados(mesaId));
  const livrosFora = $derived(
    papel === 'mestre'
      ? livrosForaDaMesa(redeSt.jogadores.filter((j) => j.papel === 'jogador').map((j) => ({ id: j.id, nome: j.resumo?.personagem || j.nome })), redeSt.fichas, campanha.livros ?? [], recusadosLivros).map((x) => ({ ...x, instalado: LIVROS.some((l) => l.id === x.livro) }))
      : [],
  );
  function decidirLivro(x: LivroFora, usar: boolean) {
    if (usar) onlivros?.([...(campanha.livros ?? []), x.livro]);
    else {
      recusadosLivros = [...recusadosLivros, x.chave];
      salvarRecusados(mesaId, recusadosLivros);
    }
  }
  // os livros da campanha mudaram com a mesa aberta: o servidor passa aos jogadores
  $effect(() => {
    const livros = livrosParaRede(campanha.livros ?? []);
    if (papel === 'mestre') rede?.definirLivros(livros);
  });

  // mestre: o jogador reconectou ou mandou a ficha de novo e ela ainda traz entrada pendente que já decidi: reenvia a decisão
  $effect(() => {
    if (papel !== 'mestre' || !rede) return;
    for (const j of redeSt.jogadores) {
      if (j.papel !== 'jogador') continue;
      const d = decisoesAReenviar(redeSt.fichas[j.id], decisoesGuardadas(campanha.id, j.id));
      if (Object.keys(d).length) rede.decidirHomebrew(j.id, d);
    }
  });

  // ---------- jogador: ficha na mesa ----------
  // manda a ficha (e o resumo/retrato) ao servidor sempre que ela muda, com um pequeno atraso
  let miniCache: { de: string; mini: string | undefined; foto: string | undefined } | null = null;
  $effect(() => {
    const r = rede;
    const f = vinculada?.ficha;
    if (!r || papel !== 'jogador' || !f) return;
    // homebrew vai ao mestre como "pendente" até ele aprovar (Y12); sem homebrew a ficha segue igual
    const plana = fichaParaMesa(JSON.parse(JSON.stringify(f)) as Ficha, decisoesHb);
    const t = setTimeout(async () => {
      const de = plana.retrato ? JSON.stringify([plana.retrato, plana.tokenFoco]) : '';
      if (de && miniCache?.de !== de) miniCache = { de, mini: await miniaturaDoRetrato(plana.retrato, plana.tokenFoco), foto: await fotoDoToken(plana.retrato, plana.tokenFoco) };
      r.definirPerfil({ ficha: plana, resumo: resumoDeFicha(plana), retrato: de ? miniCache?.mini : undefined, foto: de ? miniCache?.foto : undefined });
    }, 400);
    return () => clearTimeout(t);
  });

  /** o mestre mexeu em PV/PM/condições da ficha vinculada: grava e avisa no chat */
  function aoMestreAlterar(p: PatchPontos) {
    const v = vinculada;
    if (!v) return;
    const d = calcular(v.ficha, catalogo);
    onalterarficha?.(v.id, aplicarPontos(v.ficha, p, d.pvMax.total, d.pmMax.total, (id) => !!catalogo.condicoes[id]));
    if (p.livroARisca !== undefined) {
      const texto = `O mestre ${p.livroARisca ? 'ligou' : 'desligou'} "Seguir o livro à risca" na sua ficha.`;
      avisoLocal(texto);
      avisoDiscreto(texto);
    } else avisoLocal('O mestre alterou os pontos ou as condições do seu personagem.');
  }

  // jogador: 0 PV ou menos marca inconsciente e sangrando na ficha, venha a mudança de onde vier (combate, mestre, token)
  $effect(() => {
    const v = vinculada;
    if (ehMestre || !v) return;
    const n = reconciliarQueda(v.ficha, calcular(v.ficha, catalogo).pvMax.total);
    if (n !== v.ficha) untrack(() => onalterarficha?.(v.id, n));
  });

  // ---------- ficha em janela separada: rolagens vão para este chat ----------
  onMount(() => {
    if (!noTauri()) return;
    const desligar = listen<unknown>(EVENTO_ROLAGEM, (e) => {
      const p = e.payload;
      if (!eventoRolagemValido(p) || p.fichaId !== vinculada?.id) return;
      const { ataque: chave, magia, item } = p.resultado as { ataque?: unknown; magia?: unknown; item?: unknown };
      // a escolha do alvo é aqui: a janela da mesa vem para a frente e a da ficha avisa
      const trazerMesa = () => {
        void import('@tauri-apps/api/window').then(async (w) => { const j = w.getCurrentWindow(); await j.unminimize(); await j.setFocus(); }).catch(() => {});
        void emit(EVENTO_MIRANDO, { fichaId: p.fichaId }).catch(() => {});
      };
      if (typeof magia === 'string') {
        if (typeof item === 'string') usarItem(item, magia);
        else lancarMagia(magia);
        if (combate.podeConjurar()) trazerMesa();
        return;
      }
      if (typeof chave === 'string' && !ehMestre && combate.podeAtacar()) {
        // o ataque é rolado aqui: vale o modo (vantagem) escolhido na janela da ficha, à vista no Diário
        const modo = (p.resultado as { modo?: unknown }).modo;
        escolhaRolagem.modo = modo === 'vantagem' || modo === 'desvantagem' ? modo : '';
        mirarComFicha(chave);
        trazerMesa();
        return;
      }
      for (const m of mensagensDeResultadoFicha(como, p.resultado as Parameters<typeof mensagensDeResultadoFicha>[1])) empurrar(m);
    });
    return () => void desligar.then((f) => f());
  });
  // marca "esta ficha está ligada ao chat" (a janela da ficha lê e deixa de mostrar o toast local)
  $effect(() => {
    const id = vinculada?.id;
    if (!id || !noTauri()) return;
    marcarMesaAtiva(id);
    const t = setInterval(() => marcarMesaAtiva(id), RENOVA_MS);
    return () => {
      clearInterval(t);
      limparMesaAtiva();
    };
  });

  // ---------- jogadores e iniciativa ----------
  function alterarPontosDe(jogadorId: string, p: PatchPontos): boolean {
    return !!rede?.alterarPontos(jogadorId, p);
  }
  const bonusIniciativa = $derived(vinculada ? (calcular(vinculada.ficha, catalogo).pericias.find((p) => p.id === 'iniciativa')?.calculo.total ?? null) : null);
  // mestre sozinho (sem convidar jogadores): a iniciativa roda aqui mesmo; com a rede aberta, vale a do servidor
  // o combate do mestre fica salvo por campanha: fechar o app não perde a ordem, a rodada nem a vez
  // svelte-ignore state_referenced_locally
  const iniSalva = papel === 'mestre' ? lerIniciativa(mesaId) : null;
  let iniLocal = $state.raw<EstadoIniciativa>(iniSalva ?? iniciativaVazia());
  let proxIdIni = iniSalva ? maiorIdLocal(iniSalva) : 0;
  /** combate retomado: oferece reabrir a mesa e chamar os jogadores de volta ('' = nada a oferecer) */
  let retomada = $state<'' | 'oferta' | 'aberta'>(iniSalva ? 'oferta' : '');
  const iniLocalAtiva = $derived(papel === 'mestre' && !online);
  const iniciativaAtual = $derived(iniLocalAtiva ? iniLocal : redeSt.iniciativa);
  let avisoIni = $state('');
  function acaoIniciativa(acao: AcaoIniciativa, extra?: { valor?: number; nome?: string; id?: string; token?: string; bonus?: number }) {
    if (iniLocalAtiva) {
      const r = aplicarIniciativaLocal(iniLocal, acao, extra, () => `n${++proxIdIni}`);
      iniLocal = r.estado;
      avisoIni = r.erro ?? '';
      return;
    }
    if (!rede?.iniciativa(acao, extra)) avisoLocal('Sem conexão com a mesa.');
  }
  /** pelos botões da janela Combate: encerrar um combate em andamento pede confirmação */
  async function acaoDaJanela(acao: AcaoIniciativa, extra?: Parameters<typeof acaoIniciativa>[1]) {
    if (acao === 'encerrar' && iniciativaAtual.ativa && !(await confirmar({ titulo: 'Encerrar combate', texto: 'A ordem, a rodada e a vez são apagadas. Encerrar o combate?', confirmar: 'Encerrar combate', cancelar: 'Continuar o combate', perigo: true }))) return;
    acaoIniciativa(acao, extra);
  }
  // salva o que vale agora. Lista vazia só apaga o salvo quando esvaziou na mesma origem (um servidor recém-aberto começa vazio)
  let origemSalva: 'local' | 'rede' | null = iniSalva ? 'local' : null;
  $effect(() => {
    const i = iniciativaAtual;
    const origem = iniLocalAtiva ? 'local' : 'rede';
    if (papel !== 'mestre') return;
    untrack(() => {
      if (temCombate(i)) {
        salvarIniciativa(mesaId, i);
        origemSalva = origem;
        if (origem === 'rede') iniLocal = i; // se a mesa fechar ou cair, o combate continua aqui
      } else if (origemSalva === origem) {
        apagarIniciativa(mesaId);
        origemSalva = null;
        retomada = '';
        if (origem === 'rede') iniLocal = i;
      }
    });
  });
  function rolarIniciativa() {
    const bonus = bonusIniciativa ?? 0; // sem ficha: 1d20 puro
    const r = rolarPericia(bonus);
    empurrar(mensagemRolagem(como, 'Iniciativa', r));
    acaoIniciativa('definir', { valor: r.total, bonus });
    gastarNaFicha((f, d) => gastarNoTeste(f, d, 'iniciativa', 'Iniciativa'));
  }
  const textoStatus = $derived(redeSt.status === 'reconectando' ? 'Reconectando à mesa...' : redeSt.status === 'desconectado' || redeSt.status === 'recusado' ? 'Desconectado da mesa.' : '');
  // o mestre encerrou a mesa: o jogador vê uma tela clara (e não um mapa congelado) até reconectar ou voltar ao início
  let mesaEncerrada = $state(false);
  let reconectando = $state(false);
  let erroReconectar = $state('');
  $effect(() => {
    if (redeSt.status === 'fechada') mesaEncerrada = true;
    else if (redeSt.status === 'conectado') {
      mesaEncerrada = false;
      erroReconectar = '';
    }
  });
  async function reconectar() {
    if (!rede || reconectando) return;
    reconectando = true;
    erroReconectar = '';
    try {
      await rede.abrir(); // mesma identidade e mesma ficha: o token e o chat continuam seus
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      erroReconectar = /código/i.test(msg) ? `${msg} O mestre pode ter aberto a mesa com outro código: volte ao início e entre de novo.` : 'O mestre ainda não reabriu a mesa. Tente de novo em instantes.';
    } finally {
      reconectando = false;
    }
  }

  // ---------- ferramentas ----------
  type Ferr = 'selecionar' | 'mao' | 'desenhar' | 'borracha' | 'texto' | 'regua' | 'dados' | 'fx';
  const ferramentas: { id: Ferr; nome: string; curto: string; icone: typeof Menu }[] = [
    { id: 'selecionar', nome: 'Selecionar', curto: 'Selecionar', icone: MousePointer2 },
    { id: 'mao', nome: 'Mão (arrastar o mapa)', curto: 'Mão', icone: Hand },
    { id: 'desenhar', nome: 'Desenhar', curto: 'Desenhar', icone: Paintbrush },
    { id: 'texto', nome: 'Texto', curto: 'Texto', icone: Type },
    { id: 'regua', nome: 'Régua', curto: 'Régua', icone: Ruler },
    { id: 'dados', nome: 'Dados', curto: 'Dados', icone: Dices },
    { id: 'fx', nome: 'FX (efeitos visuais)', curto: 'FX', icone: Sparkles },
  ];
  let ferr = $state<Ferr>('selecionar');
  let menuAberto = $state(false);
  let ajudaAberta = $state(false);

  // painéis flutuantes das ferramentas (um por vez); Dados funciona sozinho, sem trocar a ferramenta
  const COM_PAINEL: Ferr[] = ['desenhar', 'texto', 'regua', 'dados', 'fx'];
  let painel = $state<Ferr | null>(null);
  // o painel aberto por um botão da barra superior nasce logo abaixo da barra/faixa, alinhado à esquerda do botão
  function ancoraDoBotao(botao: HTMLElement | null | undefined): number {
    return botao && mapaEl ? Math.round(botao.getBoundingClientRect().left - mapaEl.getBoundingClientRect().left) : 0;
  }
  // painéis ancorados num botão da barra nascem 8 px antes dele (a ponte fica sob o botão, dentro das bordas do painel)
  function ancoraBarra(botao: HTMLElement | null | undefined): number {
    return Math.max(0, ancoraDoBotao(botao) - RECUO_PONTE);
  }
  function extensaoBotao(botao: HTMLElement | null | undefined): { l: number; r: number } {
    const l = ancoraDoBotao(botao);
    return { l, r: l + (botao?.getBoundingClientRect().width ?? 0) };
  }
  let ancoraFerr = $state(0);
  let botFerr = $state({ l: 0, r: 0 });
  let botCamada = $state({ l: 0, r: 0 });
  let botLista = $state({ l: 0, r: 0 });
  // o painel Medir sai da frente enquanto se mede (e fica apagado depois, se a medida fica)
  let medindo = $state(false);
  let mediu = $state(false);
  function comecouAMedir(e: PointerEvent) {
    if (ferr !== 'regua') return void (mediu = false);
    if (e.button !== 0 || (e.target as HTMLElement).closest('.flutua')) return;
    medindo = true;
    const fim = () => {
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      medindo = false;
      mediu = config.regua.exibicao === 'permanente';
    };
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }
  /** o painel recolhido (botão "−") volta pelo mesmo botão que o abriu */
  const reabrir = (titulo: string) => {
    const id = idDoPainel(titulo);
    if ($menusRecolhidos[id] !== true) return false;
    menusRecolhidos.alternar(id);
    return true;
  };
  function escolher(id: Ferr, botao?: HTMLElement) {
    if (botao) { ancoraFerr = ancoraBarra(botao); botFerr = extensaoBotao(botao); }
    menuAberto = false;
    // "Selecionar" na barra sai da camada Luz (e as marcas de edição dela somem)
    if (botao && id === 'selecionar' && ehMestre && pg.camadaAtiva === 'luz') aplicar(definirCamadaAtiva(pg, 'tokens'));
    fecharPainelCamada(); // um painel ancorado na barra por vez
    if (painel === id && reabrir(TITULO_FERR[id] ?? '')) return;
    if (id === 'dados') {
      painel = painel === 'dados' ? null : 'dados';
      return;
    }
    if (id === ferr && COM_PAINEL.includes(id)) {
      painel = painel === id ? null : id; // clicar de novo no mesmo botão fecha
      if (id === 'fx' && painel === null) ferr = 'selecionar'; // fechar o FX também desarma o efeito
      return;
    }
    ferr = id;
    painel = COM_PAINEL.includes(id) ? id : null;
    // uma ferramenta de clique por vez: escolher outra da barra desarma a da camada (Luz)
    if (id !== 'selecionar') ferramentaLuz = 'editar';
  }
  /** Regra única: escolher uma ferramenta de camada (Luz, Alinhar, Separar...) desliga Desenhar/Texto/Régua/Mão/Dados. */
  function ativarFerramentaDeCamada() {
    ferr = 'selecionar';
    painel = null;
  }
  const botaoAtivo = (id: Ferr) => (id === 'dados' ? painel === 'dados' : id === 'desenhar' ? ferr === 'desenhar' || ferr === 'borracha' : ferr === id);
  function alternarBorracha() {
    ferr = ferr === 'borracha' ? 'desenhar' : 'borracha';
    ferramentaLuz = 'editar';
  }
  const temPainel = (id: Ferr) => COM_PAINEL.includes(id);

  // configuração das ferramentas (persistida)
  let config: ConfigFerramentas = $state(carregarConfigFerramentas());
  const guardar = () => salvarConfigFerramentas(config);
  let camada: ReturnType<typeof CamadaAnotacoes> | undefined = $state();
  let selecao = $state<Anotacao | null>(null);
  const textoPainel = $derived<EstiloTexto>(
    selecao?.tipo === 'texto' ? { cor: selecao.cor, fundo: selecao.fundo, fonte: selecao.fonte, tamanho: selecao.tamanho, negrito: selecao.negrito, italico: selecao.italico } : config.texto,
  );
  function mudarTexto(patch: Partial<EstiloTexto>) {
    config.texto = { ...config.texto, ...patch };
    guardar();
    camada?.aplicarEstiloSelecionado(patch); // também vale para o texto selecionado
  }
  function rolarExpressao(expr: string, vis: Visibilidade, modo?: ModoRolagem) {
    empurrar(mensagemDeExpressao(como, expr, vis, Math.random, Date.now(), modo));
    aba = 'chat';
  }
  // macros de rolagem (por usuário)
  // svelte-ignore state_referenced_locally
  let macros = $state.raw<Macro[]>(carregarMacros(nomeUsuario));
  function mudarMacros(l: Macro[]) {
    macros = l;
    if (!salvarMacros(nomeUsuario, l)) avisoLocal('Não foi possível salvar as macros (armazenamento cheio).');
  }
  /** rola a macro para o chat (sem trocar de aba) e devolve o resumo para mostrar ao lado dela */
  function rolarMacro(m: Macro): string {
    const msg = mensagemDeMacro(como, m);
    empurrar(msg);
    return resumoDaMensagem(msg);
  }
  let painelL = $state(280);
  let painelA = $state(300);

  // ---------- mapa ----------
  let areaL = $state(800);
  let areaA = $state(600);
  let vista: VistaMapa = $state(vistaInicial());
  /** jogador: o olho dele esconde a grade só nesta tela (vale junto com a configuração da página) */
  let gradeLocal = $state(true);
  let mapaEl: HTMLDivElement | undefined = $state();

  // ---------- páginas: o mestre edita as dele; o jogador vê a página que o mestre mandou ----------
  // svelte-ignore state_referenced_locally
  const ehMestre = papel === 'mestre';
  // svelte-ignore state_referenced_locally
  let pg = $state.raw<EstadoPaginas>(ehMestre ? carregarPaginas(mesaId, carregarPadroes()) : estadoInicialPaginas());
  const paginaVazia = novaPagina('rede', 'Mesa');
  const paginaBase = $derived<Pagina>(ehMestre ? paginaAtual(pg) : (redeSt.mapa ?? paginaVazia));
  /** prévia do alinhamento (passo 3): só na tela, não é salva */
  let previa = $state.raw<{ x: number; y: number; escala: number } | null>(null);
  const pagina = $derived<Pagina>(previa ? posicionarFundo(paginaBase, previa) : paginaBase);
  const ctxGrade = $derived(contextoDe(pagina));
  // Mestre: olho, botão direito e menu Mapa > Grade são a mesma chave (a da página). Jogador: o olho continua só dele.
  const gradeVisivel = $derived(ehMestre ? pagina.grade.mostrar : gradeLocal && pagina.grade.mostrar);
  // grade desligada pelo mestre na página: o jogador não tem o que mostrar nem esconder
  const gradeTravada = $derived(!ehMestre && !pagina.grade.mostrar);
  function alternarGrade() {
    if (gradeTravada) return;
    if (ehMestre) editar((p) => ({ ...p, grade: { ...p.grade, mostrar: !p.grade.mostrar } }));
    else gradeLocal = !gradeLocal;
  }
  // as anotações (desenhos, textos) são por página; a primeira usa a chave antiga da mesa
  const chaveAnot = $derived(pagina.id === ID_PAGINA_INICIAL ? mesaId : `${mesaId}-${pagina.id}`);
  // desenhos compartilhados ("Para todos"): o dono é 'mestre' (o mestre) ou o id do perfil (jogador)
  const meuIdDesenho = $derived(ehMestre ? ID_MESTRE : (rede?.clienteId ?? ''));
  const podeCompartilhar = $derived(ehMestre || (!!rede && online && !ehOffline));
  /** sobe quando os desenhos guardados mudam por fora (alinhar o mapa): a camada de anotações é remontada */
  let versaoAnot = $state(0);
  /** os desenhos da página foram movidos pelo mestre: os dele (locais) e os compartilhados (no servidor) acompanham */
  function moverDesenhos(pid: string, chave: string, t: Alinhamento, compartilhados: Anotacao[]) {
    salvarAnotacoes(chave, carregarAnotacoes(chave).map((a) => moverDesenho(a, t)));
    versaoAnot++;
    if (rede && online && pid === pg.jogadoresId) {
      for (let i = 0; i < compartilhados.length; i += 50) rede.desenhos(pid, { tipo: 'mudar', desenhos: compartilhados.slice(i, i + 50) });
    }
  }
  function concluirAlinhamento(r: { x: number; y: number; escala: number }) {
    const antes = paginaAtual(pg);
    if (!antes.fundo) return;
    const pid = antes.id;
    const chave = chaveAnot;
    const t = transformacao(antes.fundo, Math.min(100, Math.max(0.01, r.escala)));
    const depois = alinharPagina(antes, r);
    aplicar(mudarPagina(pg, pid, () => depois));
    moverDesenhos(pid, chave, t, depois.desenhos);
    void tick().then(enquadrarPagina);
    empilharDesfazer('Mapa alinhado.', () => {
      const atual = pg.paginas.find((p) => p.id === pid);
      const volta = atual && transformacaoDeVolta(antes, atual);
      if (!atual || !volta) return avisoLocal('O fundo da página mudou: não há o que desfazer.');
      const velha = desalinharPagina(atual, antes);
      aplicar(mudarPagina(pg, pid, () => velha));
      moverDesenhos(pid, chave, volta, velha.desenhos);
      void tick().then(enquadrarPagina);
    });
  }
  /** mudança nos compartilhados: o mestre guarda na página (e avisa a mesa se for a dos jogadores); o jogador manda ao servidor, que guarda e repassa */
  function desenhosRede(op: OpDesenho) {
    const pid = pagina.id;
    if (ehMestre) {
      aplicar(mudarPagina(pg, pid, (p) => ({ ...p, desenhos: aplicarOpDesenhos(p.desenhos, op) })));
      if (rede && online && pid === pg.jogadoresId) rede.desenhos(pid, op);
    } else if (rede && online) {
      rede.desenhos(pid, op);
    }
  }
  async function apagarDesenhosDeTodos() {
    if (!ehMestre) return;
    if (!(await confirmar({ titulo: 'Apagar desenhos de todos', texto: 'Apagar todos os desenhos e textos compartilhados desta página, de todos os jogadores e seus? (Os seus voltam com Ctrl+Z.)', confirmar: 'Apagar', perigo: true }))) return;
    camada?.apagarCompartilhadosDeTodos();
  }
  function alternarParaTodos() {
    config.paraTodos = !config.paraTodos;
    guardar();
  }
  let baseOk = $state(false);
  onMount(() => {
    if (arquivosDisponivel()) void iniciarUrls().then(() => (baseOk = true)).catch(() => {});
    else baseOk = true;
  });
  /** sobe quando a URL (blob) de um fundo/peça animado fica pronta (Y7) */
  let versaoAnim = $state(0);
  const animadoPronto = () => versaoAnim++;
  const imagemUrl = $derived.by(() => {
    const fundo = pagina.fundo;
    if (!fundo) return null;
    if (ehMestre) {
      void baseOk;
      if (ehAnimavel(fundo.mime)) {
        void versaoAnim;
        return urlArquivoMapaLimpa(fundo.arquivo, fundo.mime, animadoPronto);
      }
      return urlArquivoMapa(fundo.arquivo) || null;
    }
    return redeSt.imagens[fundo.id] ?? null;
  });
  let imagemEl = $state.raw<HTMLImageElement | null>(null);
  let erroMapa = $state('');
  let carregandoFundo = $state(false);

  // salvar por mesa, no lado do mestre (com um pequeno atraso: sliders geram muitas mudanças)
  let tSalvar: ReturnType<typeof setTimeout> | undefined;
  function agendarSalvar() {
    if (!ehMestre) return;
    clearTimeout(tSalvar);
    tSalvar = setTimeout(guardarPaginas, 250);
  }
  function guardarPaginas() {
    clearTimeout(tSalvar);
    tSalvar = undefined;
    if (ehMestre && !salvarPaginas(mesaId, pg)) erroMapa = 'Não foi possível salvar as páginas (armazenamento cheio).';
  }
  onMount(() => () => {
    if (tSalvar) guardarPaginas();
  });
  function aplicar(novo: EstadoPaginas, semDesfazer = false) {
    const sumiram = ehMestre && !semDesfazer ? untrack(() => objetosRemovidos(pg, novo)) : [];
    pg = novo;
    agendarSalvar();
    if (sumiram.length) untrack(() => aposApagar(sumiram));
  }

  // "Desfazer" da mesa: peça apagada, imagem mexida e mapa alinhado (desenhos e névoa têm o próprio Ctrl+Z)
  type PassoDesfazer = { rotulo: string; voltar: () => void; refazer?: () => void; chave?: string; quando: number };
  let pilhaMesa = $state.raw<PassoDesfazer[]>([]);
  let refeitosMesa = $state.raw<PassoDesfazer[]>([]);
  let avisoDesfazer = $state('');
  let tDesfazer: ReturnType<typeof setTimeout> | undefined;
  /** `silencioso`: sem o aviso na tela (mover imagem não precisa de aviso). `chave`: apertos seguidos viram um passo só. */
  function empilharDesfazer(rotulo: string, voltar: () => void, refazer?: () => void, o: { silencioso?: boolean; chave?: string } = {}) {
    const agora = Date.now();
    const ultimo = pilhaMesa[pilhaMesa.length - 1];
    refeitosMesa = [];
    pilhaMesa = o.chave && ultimo?.chave === o.chave && agora - ultimo.quando < 900
      ? [...pilhaMesa.slice(0, -1), { ...ultimo, refazer, quando: agora }]
      : [...pilhaMesa.slice(-49), { rotulo, voltar, refazer, chave: o.chave, quando: agora }];
    avisoDesfazer = o.silencioso ? '' : rotulo;
    clearTimeout(tDesfazer);
    tDesfazer = setTimeout(() => (avisoDesfazer = ''), 9000);
  }
  function desfazerMesa() {
    const ultimo = pilhaMesa[pilhaMesa.length - 1];
    if (!ultimo) return;
    pilhaMesa = pilhaMesa.slice(0, -1);
    avisoDesfazer = '';
    ultimo.voltar();
    if (ultimo.refazer) refeitosMesa = [...refeitosMesa, ultimo];
  }
  function refazerMesa() {
    const ultimo = refeitosMesa[refeitosMesa.length - 1];
    if (!ultimo?.refazer) return;
    refeitosMesa = refeitosMesa.slice(0, -1);
    ultimo.refazer();
    pilhaMesa = [...pilhaMesa, { ...ultimo, chave: undefined }];
  }
  $effect(() => {
    if (!pilhaMesa.length && !refeitosMesa.length) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      const refaz = (k === 'y' && !e.shiftKey) || (k === 'z' && e.shiftKey);
      if (!refaz && !(k === 'z' && !e.shiftKey)) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (refaz ? !refeitosMesa.length : !pilhaMesa.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (refaz) refazerMesa();
      else desfazerMesa();
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  });
  /** roda `acao` e guarda como os objetos `ids` eram antes e ficaram depois (Ctrl+Z / Ctrl+Y) */
  function registrarImagens(rotulo: string, ids: string[], acao: () => void, chave?: string) {
    const paginaId = paginaAtual(pg).id;
    const achar = () => pg.paginas.find((x) => x.id === paginaId);
    const agora = (): Instantaneo => { const p = achar(); return p ? capturar(p, ids) : []; };
    const antes = agora();
    acao();
    const depois = agora();
    if (instantaneoIgual(antes, depois)) return;
    const ir = (s: Instantaneo) => () => aplicar(mudarPagina(pg, paginaId, (p) => repor(p, s)), true);
    empilharDesfazer(rotulo, ir(antes), ir(depois), { silencioso: true, chave });
  }
  const editarImagens = (rotulo: string, ids: string[], f: (p: Pagina) => Pagina) => registrarImagens(rotulo, ids, () => aplicar(mudarPagina(pg, pg.atualId, f), true));
  function aposApagar(sumiram: ReturnType<typeof objetosRemovidos>) {
    const lista = sumiram.flatMap((s) => s.removidos);
    empilharDesfazer(lista.length === 1 ? 'Item apagado.' : `${lista.length} itens apagados.`, () => {
      let novo = pg;
      for (const s of sumiram) novo = mudarPagina(novo, s.paginaId, (p) => restaurarObjetos(p, s.removidos));
      aplicar(novo);
    }, () => {
      let novo = pg;
      for (const s of sumiram) novo = mudarPagina(novo, s.paginaId, (p) => removerObjetosPorId(p, s.removidos.map((r) => r.objeto.id)));
      aplicar(novo, true);
    });
    perguntarIniciativa(lista);
  }
  /** apagar o token não tira da iniciativa sozinho: pergunta */
  function perguntarIniciativa(lista: Parameters<typeof entradasPresas>[1]) {
    const ini = iniciativaAtual;
    const restantes = pg.paginas.flatMap((p) => todosTokens(p).map((x) => x.token));
    const presas = entradasPresas(ini.entradas, lista, restantes);
    if (!presas.length) return;
    void confirmar({ titulo: 'Tirar da iniciativa?', texto: `${presas.map((e) => e.nome).join(', ')} ${presas.length === 1 ? 'continua' : 'continuam'} na ordem de iniciativa. Tirar também da iniciativa?`, confirmar: 'Tirar da iniciativa', cancelar: 'Manter' }).then((sim) => {
      if (sim) for (const e of presas) acaoIniciativa('remover', { id: e.id });
    });
  }
  const editar = (f: (p: Pagina) => Pagina) => aplicar(mudarPagina(pg, pg.atualId, f));

  // jogadores: o servidor guarda a página; o mestre manda quando ela (ou a escolha de página) muda
  let ultimoEnviado = '';
  $effect(() => {
    const r = rede;
    if (!ehMestre || !r || redeSt.status !== 'conectado') {
      ultimoEnviado = '';
      return;
    }
    // os desenhos compartilhados ficam fora da comparação: cada traço de um jogador não reenvia a página inteira a todos
    // (o servidor só aceita os desenhos da página quando a página dos jogadores muda; no resto ele é quem guarda)
    const pub = paginaPublica(paginaDosJogadores(pg));
    const json = JSON.stringify({ ...pub, desenhos: [] });
    if (json === ultimoEnviado) return;
    const t = setTimeout(() => {
      if (r.definirMapa({ ...JSON.parse(json), desenhos: pub.desenhos })) ultimoEnviado = json;
    }, 150);
    return () => clearTimeout(t);
  });
  /** o servidor pediu uma imagem (fundo ou token) que ainda não tem: lê do disco e envia em partes */
  async function enviarFundoAoServidor(r: ClienteRede, id: string) {
    let achada: { arquivo: string; mime: string } | null = null;
    for (const p of pg.paginas) {
      if (p.fundo?.id === id) achada = p.fundo;
      for (const c of CAMADAS_TOKEN) for (const o of p.objetos[c]) { const im = imagemDoObjeto(o); if (im?.id === id) achada = im; }
    }
    if (!achada) return;
    try {
      r.enviarImagem(id, achada.mime, await lerArquivoMapa(achada.arquivo));
    } catch {
      erroMapa = 'Não foi possível ler a imagem para enviar aos jogadores.';
    }
  }

  // enquadra o canvas ao abrir a mesa e ao trocar de página
  let paginaEnquadrada = '';
  $effect(() => {
    const id = pagina.id;
    if (areaL < 100 || areaA < 100 || id === paginaEnquadrada) return;
    paginaEnquadrada = id;
    enquadrarPagina();
  });
  // última vista calculada pelo enquadramento automático: se o usuário ainda não mexeu (zoom/arrasto), a janela
  // mudar de tamanho reenquadra a página (antes ela ficava presa ao tamanho que a área tinha na abertura)
  let vistaAuto: VistaMapa | null = null;
  function enquadrarPagina() {
    vista = enquadrar(areaL, areaA, pagina.colunas * pagina.celulaPx, pagina.linhas * pagina.celulaPx);
    vistaAuto = { ...vista };
  }
  $effect(() => {
    if (areaL < 100 || areaA < 100) return;
    untrack(() => {
      // o menu de ataque só estreita o mapa por um instante: o zoom não pode mudar sozinho por causa dele
      if (combate.mira?.ameacaId) return;
      if (vistaAuto && vista.zoom === vistaAuto.zoom && vista.x === vistaAuto.x && vista.y === vistaAuto.y) enquadrarPagina();
    });
  });

  // menu de páginas e painéis do mapa (só o mestre)
  let paginasAberto = $state(false);
  let painelMapa = $state<AcaoMapa | null>(null);
  // menu "Camadas e conteúdo" (abre pelo botão de lista da pílula de camadas)
  let conteudoAberto = $state(false);
  // gaveta flutuante com a galeria de artes (abre pela ferramenta de imagem das pílulas)
  let gavetaArtes = $state(false);
  let alinhando = $state(false);
  // Fase 8.1: "Separar camada" (varinha mágica etc.); `inicioSeparar` = ponto clicado (px da imagem) quando abre pelo botão direito
  let separando = $state(false);
  let inicioSeparar = $state<{ x: number; y: number } | null>(null);
  let soltando = $state(false);
  let ancoraMapa = $state(0);
  let painelMapaL = $state(300);
  let painelMapaA = $state(300);
  // a barra e a faixa ficam acima do mapa: os painéis nascem no topo dele, sob o botão que os abriu
  // painel das ferramentas da camada ativa: nasce sob o botão da camada (a Lista, os painéis de Cor/Grade etc. descem para baixo dele)
  let subAberta = $state(false);
  let ancoraCamada = $state(0);
  let camL = $state(300);
  let camA = $state(200);
  const temPainelCamada = $derived(ehMestre && (pg.camadaAtiva === 'mapa' || pg.camadaAtiva === 'luz' || CAMADAS_TOKEN.includes(pg.camadaAtiva as CamadaToken)));
  const painelCamadaVisivel = $derived(ehMestre && subAberta && !alinhando && !separando && temPainelCamada);
  const posCamada = $derived(posicaoPainel({ x: 0, y: -40 }, 0, 40, areaL, areaA, camL, camA, 6, ancoraCamada));
  const posPainelMapa = $derived(
    painelCamadaVisivel
      ? posicaoPainel(posCamada, 0, camA, areaL, areaA, painelMapaL, painelMapaA, 6, 0)
      : posicaoPainel({ x: 0, y: -40 }, 0, 40, areaL, areaA, painelMapaL, painelMapaA, 6, ancoraMapa),
  );
  // ponte entre o botão da barra e o painel aberto sob ele (um só: camada, depois ferramenta, depois Lista); some se o painel está recolhido
  const TITULO_FERR: Partial<Record<Ferr, string>> = { desenhar: 'Desenhar', texto: '', regua: 'Medir', dados: 'Rolo de dados', fx: 'Efeitos (FX)' };
  const ponteDaBarra = $derived.by<PonteBarra | null>(() => {
    const recolhido = (t: string) => $menusRecolhidos[idDoPainel(t)] === true;
    const nomeCamada = CAMADAS.find((c) => c.id === pg.camadaAtiva)?.nome ?? 'Camada';
    if (painelCamadaVisivel) return recolhido(nomeCamada) ? null : ponteBarra(botCamada.l, botCamada.r, posCamada, camL);
    if (painel && COM_PAINEL.includes(painel)) return recolhido(TITULO_FERR[painel] ?? '') ? null : ponteBarra(botFerr.l, botFerr.r, posPainel, painelL);
    if (conteudoAberto) return recolhido('Camadas e conteúdo') ? null : ponteBarra(botLista.l, botLista.r, posPainelMapa, painelMapaL);
    return null;
  });
  function fecharPainelCamada() {
    if (!subAberta) return;
    subAberta = false;
    painelMapa = null;
    gavetaArtes = false;
  }
  /** clicar na camada ativa abre/fecha o painel dela; clicar noutra ativa e abre o painel da nova (sem deixar dois abertos) */
  function clicarCamada(id: CamadaId, botao: HTMLElement) {
    if (id === pg.camadaAtiva) {
      if (!temPainelCamada) return;
      if (subAberta && reabrir(CAMADAS.find((c) => c.id === id)?.nome ?? 'Camada')) return;
      if (subAberta) return fecharPainelCamada();
    } else {
      aplicar(definirCamadaAtiva(pg, id));
    }
    painel = null;
    painelMapa = null;
    gavetaArtes = false;
    ancoraCamada = ancoraBarra(botao);
    botCamada = extensaoBotao(botao);
    subAberta = true;
  }

  function escolherMapa(a: AcaoMapa, botao?: HTMLElement) {
    if (botao) ancoraMapa = ancoraDoBotao(botao);
    paginasAberto = false;
    conteudoAberto = false;
    if (a === 'fundo') return alternarGaveta(botao);
    gavetaArtes = false;
    if (a === 'alinhar') {
      if (camadaTravada(pagina, 'mapa')) return avisoLocal('A camada Mapa está travada: destrave-a para alinhar o mapa.');
      if (pagina.fundo && imagemEl) {
        painelMapa = null;
        ativarFerramentaDeCamada();
        alinhando = true;
      }
      return;
    }
    painelMapa = painelMapa === a ? null : a;
  }
  /**
   * Cópia do fundo lida dos bytes do arquivo (blob URL, mesma origem): a imagem do mapa na tela vem do protocolo asset (outra origem
   * no .exe) e suja o canvas, e aí o getImageData da varinha falha com SecurityError.
   */
  async function imagemLimpaDoFundo(f: NonNullable<Pagina['fundo']>, reserva: HTMLImageElement): Promise<HTMLImageElement> {
    try {
      const blob = new Blob([(await lerArquivoMapa(f.arquivo)) as BlobPart], { type: f.mime || 'image/png' });
      const url = URL.createObjectURL(blob);
      const img = document.createElement('img');
      img.src = url;
      await img.decode();
      urlSeparar = url;
      return img;
    } catch {
      return reserva;
    }
  }
  let urlSeparar: string | null = null;
  let imagemSeparar = $state.raw<HTMLImageElement | null>(null);
  async function abrirSeparar(pontoMundo?: Pt) {
    if (!ehMestre) return;
    const f = pagina.fundo;
    if (!f || !imagemEl) return avisoLocal('Ponha uma imagem de fundo na camada Mapa para separar uma peça dela.');
    painelMapa = null; ativarFerramentaDeCamada(); paginasAberto = false; conteudoAberto = false; gavetaArtes = false;
    // do mundo para a imagem do fundo (considera posição e escala do alinhamento)
    inicioSeparar = pontoMundo ? { x: ((pontoMundo.x - f.x) / f.escala) * (imagemEl.naturalWidth / f.largura), y: ((pontoMundo.y - f.y) / f.escala) * (imagemEl.naturalHeight / f.altura) } : null;
    imagemSeparar = await imagemLimpaDoFundo(f, imagemEl);
    separando = true;
  }
  $effect(() => {
    if (!separando && urlSeparar) {
      URL.revokeObjectURL(urlSeparar);
      urlSeparar = null;
      imagemSeparar = null;
    }
  });
  /** a peça recortada: salva o PNG (pasta da mesa + biblioteca) e a põe na camada escolhida, alinhada sobre o fundo */
  async function receberRecorte(p: PecaRecortada) {
    const f = pagina.fundo;
    if (!f || !imagemEl) throw new Error('O mapa de fundo não está mais disponível.');
    if (todosObjetos(pagina).length >= 6000) throw new Error('Há objetos demais nesta página.');
    const bytes = new Uint8Array(await p.png.arrayBuffer());
    const idImg = novoIdImagem();
    const rel = await salvarArquivoMapa(mesaId, `rc-${idImg}.png`, bytes);
    // cópia na biblioteca (pasta Recortes) para reaproveitar em outros mapas; se falhar, a peça continua valendo
    try {
      await salvarImagem('Recortes', `${p.nome.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'recorte'}.png`, bytes);
      avisarMudancaGaleria();
    } catch { /* biblioteca indisponível */ }
    // caixa em px da imagem -> px do fundo -> mundo
    const kx = f.largura / imagemEl.naturalWidth;
    const ky = f.altura / imagemEl.naturalHeight;
    const mundo = (px: number, py: number) => ({ x: f.x + px * kx * f.escala, y: f.y + py * ky * f.escala });
    const c = mundo(p.x + p.largura / 2, p.y + p.altura / 2);
    const r = novoRecorte({
      id: novoIdToken(todosObjetos(pagina).map((x) => x.objeto.id)),
      x: c.x, y: c.y, largura: p.largura * kx * f.escala, altura: p.altura * ky * f.escala,
      nome: p.nome, grupo: p.grupo, imagem: { arquivo: rel, id: idImg, mime: 'image/png' },
    });
    editar((pg0) => adicionarRecortes(pg0, [r], p.camada));
  }
  function alternarGaveta(botao?: HTMLElement | null) {
    if (gavetaArtes) {
      gavetaArtes = false;
      return;
    }
    if (botao) ancoraMapa = ancoraDoBotao(botao);
    paginasAberto = false;
    conteudoAberto = false;
    painelMapa = null;
    gavetaArtes = true;
  }
  /** `paginaNova`: em vez de trocar o fundo da página aberta, cria uma página com este nome e a imagem de fundo */
  async function enviarFundo(arquivo: Blob, paginaNova?: string) {
    if (!ehMestre || carregandoFundo) return;
    if (paginaNova === undefined && camadaTravada(pagina, 'mapa')) return avisoLocal('A camada Mapa está travada: destrave-a para trocar a imagem de fundo.');
    if (paginaNova !== undefined && pg.paginas.length >= MAX_PAGINAS) return avisoLocal('Já há páginas demais: apague alguma para criar outra.');
    erroMapa = '';
    carregandoFundo = true;
    gavetaArtes = false; // o mapa novo aparece inteiro, sem a gaveta por cima
    try {
      const prep = await prepararFundo(arquivo);
      const rel = await salvarArquivoMapa(mesaId, nomeDoFundo(prep.id, prep.mime), prep.bytes);
      const base = paginaNova === undefined ? pg : criarPagina(pg, paginaNova, undefined, carregarPadroes());
      const antigo = paginaAtual(base).fundo?.arquivo;
      const novo = mudarPagina(base, base.atualId, (p) => aplicarFundo(p, { arquivo: rel, id: prep.id, mime: prep.mime, largura: prep.largura, altura: prep.altura, ...(prep.escala ? { escala: prep.escala } : {}) }, prep.miniatura, prep.cor));
      aplicar(novo);
      if (antigo && !arquivosEmUso(novo.paginas).has(antigo)) void removerArquivoMapa(antigo);
      painelMapa = null;
      const p = paginaAtual(novo);
      vista = enquadrar(areaL, areaA, p.colunas * p.celulaPx, p.linhas * p.celulaPx);
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível usar a imagem.';
    } finally {
      carregandoFundo = false;
    }
  }
  // arrastar e soltar: no navegador chega como evento HTML; no Tauri, como evento da janela (com caminhos)
  const ehImagem = ehNomeDeMidia;
  function soltouHtml(e: DragEvent) {
    e.preventDefault();
    soltando = false;
    if (!ehMestre) return;
    const a = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('image/') || x.type.startsWith('video/') || ehImagem(x.name));
    if (a) {
      const r = mapaEl!.getBoundingClientRect();
      void receberSolto(a, a.name, e.shiftKey, { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom });
    } else erroMapa = 'Solte uma imagem (PNG, JPG, WEBP, GIF) ou vídeo (WebM, MP4).';
  }
  async function soltouCaminhos(paths: string[], ponto?: Pt) {
    const caminho = paths.find(ehImagem);
    if (!caminho) {
      erroMapa = 'Solte uma imagem (PNG, JPG, WEBP, GIF) ou vídeo (WebM, MP4).';
      return;
    }
    try {
      const { readFile } = await import('@tauri-apps/plugin-fs');
      const blob = new Blob([(await readFile(caminho)) as BlobPart], { type: mimeDeArquivo(caminho) });
      await receberSolto(blob, caminho.split(/[\\/]/).pop() ?? 'Imagem', false, ponto);
    } catch {
      erroMapa = 'Não foi possível ler o arquivo solto.';
    }
  }
  onMount(() => {
    if (!ehMestre || !noTauri()) return;
    let vivo = true;
    let parar: (() => void) | undefined;
    void import('@tauri-apps/api/webview').then(async ({ getCurrentWebview }) => {
      const un = await getCurrentWebview().onDragDropEvent((ev) => {
        const p = ev.payload;
        if (p.type === 'enter' || p.type === 'over') soltando = true;
        else if (p.type === 'leave') soltando = false;
        else if (p.type === 'drop') {
          soltando = false;
          const dpr = window.devicePixelRatio || 1;
          if (document.elementFromPoint(p.position.x / dpr, p.position.y / dpr)?.closest('.gal')) void guardarNaBiblioteca(p.paths);
          else void soltouCaminhos(p.paths, pontoSolto(p.position.x / dpr, p.position.y / dpr) ?? undefined);
        }
      });
      if (vivo) parar = un;
      else un();
    });
    return () => {
      vivo = false;
      parar?.();
    };
  });

  // ---------- playlist (YouTube) ----------
  // O mestre decide o que toca (estado guardado aqui e enviado à rede); todos, inclusive ele, tocam pelo TocadorAudio.
  const CH_VOLUME_AUDIO = 'wayfarer-volume-audio-v1';
  const volumeSalvo = (): number => {
    try {
      const v = Number(localStorage.getItem(CH_VOLUME_AUDIO));
      return localStorage.getItem(CH_VOLUME_AUDIO) === null ? 80 : limitarVolume(v);
    } catch {
      return 80;
    }
  };
  let volumeLocal = $state(volumeSalvo());
  $effect(() => {
    const v = volumeLocal;
    try {
      localStorage.setItem(CH_VOLUME_AUDIO, String(v));
    } catch {
      /* ignora */
    }
  });
  // svelte-ignore state_referenced_locally
  let pls = $state.raw<Playlists>(ehMestre ? carregarPlaylists(mesaId) : playlistsVazias());
  const faixas = $derived(todasFaixas(pls));
  /** faixas já tocadas na rodada do modo aleatório (recomeça ao tocar a playlist) */
  let tocadasAleatorio = new Set<string>();
  let audioMestre = $state.raw<{ estado: EstadoAudio; recebidoEm: number } | null>(null);
  const audio = $derived(ehMestre ? audioMestre : redeSt.audio);
  let situacaoAudio = $state<Situacao>('vazio');
  let erroAudio = $state('');
  let avisoPlaylist = $state('');
  let tocador: ReturnType<typeof TocadorAudio> | undefined = $state();
  function mudarPls(p: Playlists) {
    pls = p;
    if (!salvarPlaylists(mesaId, p)) avisoPlaylist = 'Não foi possível salvar a playlist (armazenamento cheio).';
  }
  function definirAudio(e: EstadoAudio | null) {
    if (!ehMestre) return;
    audioMestre = e ? { estado: e, recebidoEm: Date.now() } : null;
    rede?.definirAudio(e);
  }
  /** o estado de agora, com a posição lida do player (se for a mesma faixa) */
  function instantaneo(): EstadoAudio | null {
    const a = audioMestre;
    if (!a) return null;
    const pos = a.estado.tocando || situacaoAudio === 'pausado' ? tocador?.posicao() : undefined;
    return { ...a.estado, pos: pos !== undefined && Number.isFinite(pos) ? pos : a.estado.tocando ? a.estado.pos + (Date.now() - a.recebidoEm) / 1000 : a.estado.pos };
  }
  const volumeGeral = () => audioMestre?.estado.volume ?? 100;
  function tocarFaixa(id: string) {
    const f = faixas.find((x) => x.id === id);
    if (!f) return;
    avisoPlaylist = '';
    erroAudio = '';
    tocadasAleatorio.add(f.id);
    definirAudio(estadoDeTocar(f, volumeGeral()));
  }
  /** capa da pílula: a da playlist (só o mestre a tem) ou a miniatura do vídeo no YouTube */
  function capaDaPilula(f: { id: string; video: string }): string {
    const c = ehMestre ? capaDaFaixa(pls, f.id) : undefined;
    return c ? urlBiblioteca(c) : miniaturaYoutube(f.video);
  }
  function mudarAudio(patch: Partial<EstadoAudio>) {
    const e = instantaneo();
    if (e) definirAudio({ ...e, ...patch });
  }
  function passoFaixa(p: 1 | -1) {
    const atual = audioMestre?.estado.faixa.id;
    const lista = atual ? listaDaFaixa(pls, atual) : null;
    const f = lista ? proximaFaixa(lista, atual!, p, tocadasAleatorio) : null;
    if (f) tocarFaixa(f.id);
  }
  function tocarPlaylist() {
    const lista = listaAtual(pls);
    tocadasAleatorio = new Set();
    const f = proximaFaixa(lista, null, 1, tocadasAleatorio);
    if (f) tocarFaixa(f.id);
  }
  async function adicionarFaixa(texto: string, listaId = listaAtual(pls).id): Promise<string | null> {
    const video = extrairVideoYoutube(texto);
    if (!video) return 'Não reconheci esse link do YouTube.';
    if (pls.listas.find((l) => l.id === listaId)?.faixas.some((f) => f.fonte === video)) return 'Esse vídeo já está na lista.';
    const info = await infoDoVideo(video);
    if (!info.existe) return 'O YouTube não achou esse vídeo (privado ou apagado).';
    avisoPlaylist = info.incorporavel === false ? 'Atenção: o dono desse vídeo não permite tocar fora do YouTube; ele provavelmente não vai tocar.' : '';
    mudarPls(adicionarFaixaNaLista(pls, listaId, novaFaixa(novoIdFaixaGlobal(pls), video, info.titulo ?? '')));
    return null;
  }
  function removerFaixa(id: string) {
    mudarPls(removerFaixaDaMesa(pls, id));
    if (audioMestre?.estado.faixa.id === id) definirAudio(null);
  }
  function alternarRepetir(id: string) {
    mudarPls(alternarRepetirFaixa(pls, id));
    if (audioMestre?.estado.faixa.id === id) mudarAudio({ repetir: !audioMestre.estado.repetir });
  }
  function faixaTerminou() {
    const a = audioMestre?.estado;
    if (!ehMestre || !a || !a.tocando) return;
    if (a.repetir) return definirAudio({ ...a, pos: 0 });
    const lista = listaDaFaixa(pls, a.faixa.id);
    const prox = lista ? proximaFaixa(lista, a.faixa.id, 1, tocadasAleatorio) : null;
    if (prox) tocarFaixa(prox.id);
    else definirAudio({ ...a, tocando: false, pos: 0 });
  }
  function erroDoPlayer(codigo: number) {
    erroAudio = textoErroYoutube(codigo);
    if (!ehMestre || !audioMestre) return;
    const lista = listaDaFaixa(pls, audioMestre.estado.faixa.id);
    const prox = lista ? proximaFaixa(lista, audioMestre.estado.faixa.id, 1, tocadasAleatorio) : null;
    if (prox) setTimeout(() => { if (audioMestre) tocarFaixa(prox.id); erroAudio = ''; }, 1800);
  }
  // o mestre repete a posição de tempos em tempos (corrige o atraso de quem entrou ou travou) e ao reconectar
  $effect(() => {
    if (!ehMestre || !audioMestre?.estado.tocando) return;
    const t = setInterval(() => {
      const e = instantaneo();
      if (e?.tocando) definirAudio(e);
    }, 5000);
    return () => clearInterval(t);
  });
  let statusAnterior = '';
  $effect(() => {
    const st = redeSt.status;
    if (ehMestre && st === 'conectado' && statusAnterior !== 'conectado') rede?.definirAudio(audioMestre?.estado ?? null);
    statusAnterior = st;
  });

  // playlist liberada a jogadores (v22): o servidor decide quem pode; aqui o mestre publica as listas e executa os pedidos
  // svelte-ignore state_referenced_locally
  let liberados = $state.raw(ehMestre ? carregarLiberados(mesaId) : []);
  function alternarLiberado(j: { id: string; nome: string }, pode: boolean) {
    liberados = pode ? [...liberados.filter((l) => l.id !== j.id), j] : liberados.filter((l) => l.id !== j.id);
    salvarLiberados(mesaId, liberados);
  }
  /** conectados e os já liberados que estão fora */
  const quemPodeListar = $derived.by(() => {
    const on = redeSt.jogadores.filter((j) => j.papel === 'jogador').map((j) => ({ id: j.id, nome: j.nome }));
    return [...on, ...liberados.filter((l) => !on.some((j) => j.id === l.id))];
  });
  $effect(() => {
    if (!ehMestre || redeSt.status !== 'conectado') return;
    rede?.liberarPlaylist(liberados.map((l) => l.id));
  });
  const listasParaRede = $derived(JSON.stringify(pls.listas.map((l) => ({ id: l.id, nome: l.nome, faixas: l.faixas.map((f) => ({ id: f.id, nome: f.nome, video: f.fonte })) }))));
  $effect(() => {
    if (!ehMestre || redeSt.status !== 'conectado') return;
    rede?.publicarPlaylists(JSON.parse(listasParaRede));
  });
  function atenderPlaylist(c: ComandoPlaylist, jogadorId: string) {
    // o servidor já barra; isto cobre um pedido que estava a caminho quando a permissão saiu
    if (!ehMestre || !liberados.some((l) => l.id === jogadorId)) return;
    if (c.acao === 'tocar') tocarFaixa(c.faixa);
    else if (c.acao === 'pausar') mudarAudio({ tocando: false });
    else if (c.acao === 'retomar') mudarAudio({ tocando: true });
    else if (c.acao === 'parar') definirAudio(null);
    else if (c.acao === 'proxima') passoFaixa(1);
    else if (c.acao === 'anterior') passoFaixa(-1);
    else if (c.acao === 'criarLista') mudarPls({ ...criarLista(pls, c.nome).estado, atual: pls.atual });
    else if (c.acao === 'adicionar') void adicionarFaixa(c.video, c.lista);
    else if (c.acao === 'tocarLista') {
      const l = pls.listas.find((x) => x.id === c.lista);
      tocadasAleatorio = new Set();
      const f = l ? proximaFaixa(l, null, 1, tocadasAleatorio) : null;
      if (f) tocarFaixa(f.id);
    }
  }

  // arquivos enviados aos jogadores (v22): a lista fica nesta mesa e vai de novo ao reabrir
  // svelte-ignore state_referenced_locally
  let enviados = $state.raw<Enviado[]>(ehMestre ? carregarEnviados(mesaId) : []);
  let enviando = $state<{ caminho: string; nome: string } | null>(null);
  let avisoEnvio = $state('');
  function guardarEnviados(l: Enviado[]) {
    enviados = l;
    salvarEnviados(mesaId, l);
  }
  /** `reenvio`: a mesa reabriu; só vai se o arquivo ainda for o mesmo que foi enviado. */
  async function mandarArquivo(e: Enviado, reenvio = false): Promise<boolean> {
    try {
      const bytes = await lerArquivoBiblioteca(e.caminho);
      if (reenvio && (await marcaDe(bytes)) !== e.marca) {
        avisoEnvio = `"${e.nome}" foi trocado na galeria: o arquivo novo não foi enviado a ninguém. Envie de novo se quiser.`;
        guardarEnviados(enviados.filter((x) => x.id !== e.id));
        rede?.apagarEnvio(e.id);
        return false;
      }
      if (bytes.length > MAX_BYTES_ENVIO) {
        avisoEnvio = `"${e.nome}" passa de 20 MB: não dá para enviar.`;
        return false;
      }
      return rede?.enviarArquivo(e.id, e.nome, e.mime, e.para.map((p) => p.id), bytes) ?? false;
    } catch {
      avisoEnvio = `Não achei o arquivo de "${e.nome}" na biblioteca.`;
      return false;
    }
  }
  async function enviarPara(para: { id: string; nome: string }[]) {
    const a = enviando;
    enviando = null;
    const mime = a && mimeDoEnvio(a.caminho);
    if (!a || !mime) return;
    avisoEnvio = '';
    let conteudo: Uint8Array;
    try {
      conteudo = await lerArquivoBiblioteca(a.caminho);
    } catch {
      avisoEnvio = `Não achei o arquivo de "${rotuloDaArte(a)}" na biblioteca.`;
      return;
    }
    const marca = await marcaDe(conteudo);
    // o mesmo arquivo (não só o mesmo nome) muda de destinatários; um arquivo diferente é um envio novo
    const antigo = enviados.find((e) => e.caminho === a.caminho && e.marca === marca);
    // quem estava fora e já tinha recebido continua recebendo
    const fora = (antigo?.para ?? []).filter((p) => !redeSt.jogadores.some((j) => j.id === p.id));
    const e: Enviado = { id: antigo?.id ?? `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, caminho: a.caminho, marca, bytes: conteudo.length, nome: rotuloDaArte(a), mime, para: [...fora, ...para], ...(antigo?.doc ? { doc: antigo.doc } : {}) };
    // recusa antes de mexer no que já está lá: o envio antigo de um arquivo trocado continua valendo
    if (conteudo.length > MAX_BYTES_ENVIO) return void (avisoEnvio = `"${e.nome}" passa de 20 MB: não dá para enviar.`);
    if (!cabeNoServidor(enviados, e)) return avisarCheio(e, enviados);
    // entra na lista antes de mandar: a recusa do servidor pode chegar no meio do envio
    const antes = enviados;
    guardarEnviados([...enviados.filter((x) => x.id !== e.id && x.caminho !== e.caminho), e]);
    for (const velho of antes) if (velho.caminho === e.caminho && velho.id !== e.id) rede?.apagarEnvio(velho.id);
    if (!(await mandarArquivo(e))) {
      guardarEnviados(antes);
      avisoEnvio ||= 'Não deu para enviar: a mesa precisa estar aberta em rede.';
    }
  }
  // documentos do Mundos: a imagem pronta vai como arquivo enviado e abre na tela de quem recebe
  let entregando = $state(false);
  async function porNoLugar(antigo: Enviado | undefined, novo: Enviado): Promise<string> {
    const resto = enviados.filter((x) => x.id !== antigo?.id);
    if (novo.bytes > MAX_BYTES_ENVIO) return `"${novo.nome}" passa de 20 MB: não dá para entregar.`;
    if (!cabeNoServidor(resto, novo)) return 'Os arquivos já enviados ocupam o espaço todo. Tire algum da lista "Enviados aos jogadores" e tente de novo.';
    if (!online) return 'A mesa precisa estar aberta em rede.';
    const antes = enviados;
    guardarEnviados([...resto, novo]);
    if (antigo && antigo.id !== novo.id) rede?.apagarEnvio(antigo.id);
    if (await mandarArquivo(novo)) return '';
    guardarEnviados(antes);
    return avisoEnvio || 'Não deu para entregar: a mesa precisa estar aberta em rede.';
  }
  async function entregar(d: Entrega): Promise<string> {
    avisoEnvio = '';
    const marca = await marcaDe(d.bytes);
    const antigo = enviados.find((e) => e.doc === d.doc);
    const igual = antigo?.marca === marca && antigo.nome === d.nome;
    let caminho = antigo?.caminho ?? '';
    if (!igual) {
      try {
        caminho = (await salvarItem('Documentos', `${d.nome}.webp`, d.bytes)).caminho;
        avisarMudancaGaleria();
      } catch (e) {
        return `Não deu para guardar o documento: ${e instanceof Error ? e.message : e}`;
      }
    }
    const fora = (antigo?.para ?? []).filter((p) => !redeSt.jogadores.some((j) => j.id === p.id));
    // só mais gente para o mesmo documento: não abre de novo na tela de quem já tem
    return porNoLugar(antigo, { id: igual ? antigo.id : novoIdDeDocumento(), caminho, marca, bytes: d.bytes.length, nome: d.nome, mime: 'image/webp', para: [...fora, ...d.para], doc: d.doc });
  }
  async function mostrarDeNovo(e: Enviado) {
    avisoEnvio = await porNoLugar(e, { ...e, id: novoIdDeDocumento() });
  }

  // jogador: o documento que chega abre uma vez e fica na galeria do computador dele
  let chegaram = $state.raw<{ id: string; nome: string }[]>([]);
  const naTela = $derived(chegaram.filter((e) => redeSt.arquivos[e.id]));
  $effect(() => {
    const { envios, arquivos, meuId } = redeSt;
    if (ehMestre || !meuId) return;
    untrack(() => {
      const vistos = carregarVistos(meuId).ids;
      for (const e of envios) {
        if (!ehDocumento(e.id) || vistos.includes(e.id)) continue;
        if (!arquivos[e.id]) rede?.pedirEnvio(e.id);
        else if (marcarDocumento(meuId, 'ids', e.id)) {
          chegaram = [...chegaram, { id: e.id, nome: e.nome }];
          void guardarDocumento(meuId, e.nome, arquivos[e.id]);
        }
      }
    });
  });
  async function guardarDocumento(perfilId: string, nome: string, url: string) {
    try {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      const marca = await marcaDe(bytes);
      if (carregarVistos(perfilId).marcas.includes(marca)) return;
      await salvarItem('Documentos', `${nome}.webp`, bytes);
      marcarDocumento(perfilId, 'marcas', marca);
      avisarMudancaGaleria();
    } catch {
      /* sem biblioteca: continua em "Do mestre" enquanto a mesa existir */
    }
  }
  // as duas seções recolhíveis (lembradas enquanto a mesa está aberta, mesmo trocando de aba)
  let enviadosAberto = $state(true);
  let liberadosAberto = $state(true);
  function envioRecusado(id: string) {
    const e = enviados.find((x) => x.id === id);
    if (!e) return;
    const resto = enviados.filter((x) => x.id !== id);
    guardarEnviados(resto);
    avisarCheio(e, resto);
  }
  function avisarCheio(e: Enviado, resto: readonly Enviado[]) {
    const lista = [...resto].sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((x) => `${x.nome} (${mb(x.bytes)})`).join(', ');
    avisoEnvio = `"${e.nome}" (${mb(e.bytes)}) não foi enviado: os arquivos já enviados ocupam ${mb(resto.reduce((s, x) => s + x.bytes, 0))} e não sobra espaço. Nada foi tirado. Para liberar, use "Tirar" na lista abaixo. Maiores: ${lista}.`;
    void avisar({ titulo: 'Arquivo não enviado', texto: avisoEnvio });
  }
  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  function tirarEnvio(id: string) {
    rede?.apagarEnvio(id);
    guardarEnviados(enviados.filter((e) => e.id !== id));
  }
  let envioStatus = '';
  $effect(() => {
    const st = redeSt.status;
    if (ehMestre && st === 'conectado' && envioStatus !== 'conectado') untrack(() => { for (const e of enviados) void mandarArquivo(e, true); });
    envioStatus = st;
  });

  // jogador: imagens que já apareceram no mapa (nunca as de página com névoa ou luz: a galeria mostraria o que está escondido)
  let noMapa = $state.raw<{ id: string; url: string; nome: string }[]>([]);
  $effect(() => {
    const m = redeSt.mapa;
    const imagens = redeSt.imagens;
    if (ehMestre || !m || m.luz?.ativa || m.luz?.nevoa?.cobertaTudo || m.luz?.nevoa?.tracos.length) return;
    untrack(() => {
      const novas = Object.entries(imagens).filter(([id]) => !noMapa.some((x) => x.id === id));
      const deImagem = new Set(CAMADAS_TOKEN.flatMap((c) => (m.objetos[c] ?? []).filter(ehRecorte).map((r) => r.imagem.id)));
      if (novas.length) noMapa = [...noMapa, ...novas.map(([id, url]) => ({ id, url, nome: id === m.fundo?.id ? m.nome || 'Mapa' : deImagem.has(id) ? 'Imagem' : 'Token' }))];
    });
  });

  // páginas
  function aoApagar(id: string) {
    const arq = pg.paginas.find((p) => p.id === id)?.fundo?.arquivo;
    const novo = apagarPagina(pg, id);
    aplicar(novo);
    if (arq && !arquivosEmUso(novo.paginas).has(arq)) void removerArquivoMapa(arq);
  }
  async function atualizarMiniatura() {
    const f = paginaAtual(pg).fundo;
    if (!f) return;
    try {
      const m = await miniaturaDeBytes(await lerArquivoMapa(f.arquivo), f.mime);
      if (m) editar((p) => ({ ...p, miniatura: m }));
    } catch {
      erroMapa = 'Não foi possível gerar a miniatura.';
    }
  }
  function mudarCanvas(campo: CampoCanvas, valor: number) {
    if (campo === 'tam') {
      if (valor >= 4 && valor <= 2000) editar((p) => redimensionarCelula(p, valor));
      return;
    }
    editar((p) => {
      const c = editarCanvas({ tam: p.celulaPx, colunas: p.colunas, linhas: p.linhas }, campo, valor);
      return { ...p, colunas: c.colunas, linhas: c.linhas };
    });
  }
  async function removerFundoAtual() {
    const f = paginaAtual(pg).fundo;
    if (!f || !(await confirmar({ titulo: 'Remover o fundo', texto: 'Remover a imagem de fundo desta página?', confirmar: 'Remover', perigo: true }))) return;
    const novo = mudarPagina(pg, pg.atualId, removerFundoPagina);
    aplicar(novo);
    if (!arquivosEmUso(novo.paginas).has(f.arquivo)) void removerArquivoMapa(f.arquivo);
    painelMapa = null;
  }
  let panning = $state(false);

  const centro = () => ({ x: areaL / 2, y: areaA / 2 });
  // barra do mapa arrastável
  function pontoLocal(e: { clientX: number; clientY: number }) {
    const r = mapaEl!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function iniciarPan(e: PointerEvent) {
    if (!(ferr === 'mao' && e.button === 0) && e.button !== 1) return;
    if ((e.target as HTMLElement).closest('.flutua')) return;
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    panning = true;
    let ux = e.clientX;
    let uy = e.clientY;
    const mexer = (ev: PointerEvent) => {
      vista = mover(vista, ev.clientX - ux, ev.clientY - uy);
      ux = ev.clientX;
      uy = ev.clientY;
    };
    const soltar = () => {
      panning = false;
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }
  // wheel precisa de listener não passivo para impedir a rolagem da página
  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.flutua')) return;
      e.preventDefault();
      const p = pontoLocal(e);
      vista = zoomDaRoda(vista, e.deltaY, p.x, p.y);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  });
  function zoomPara(pct: number) {
    const c = centro();
    vista = zoomEmPonto(vista, pct / 100, c.x, c.y);
  }
  const passoZoom = (dir: 1 | -1) => zoomPara(Math.round(percentual(vista) / 10) * 10 + dir * 10);

  // ---------- arrasto das barras flutuantes (zoom) ----------
  // arrasto genérico das barras flutuantes (prende dentro do mapa)
  function arrastar(e: PointerEvent, atual: () => Posicao, tam: () => [number, number], aplicar: (p: Posicao) => void, salvar: (p: Posicao) => void) {
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const dx = e.clientX - atual().x;
    const dy = e.clientY - atual().y;
    let ultima = atual();
    const mexer = (ev: PointerEvent) => {
      ultima = limitarPosicao({ x: ev.clientX - dx, y: ev.clientY - dy }, areaL, areaA, ...tam());
      aplicar(ultima);
    };
    const soltar = () => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      salvar(ultima);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }

  // ---------- barra de zoom arrastável (null = padrão: centralizada embaixo) ----------
  let posZoom: Posicao | null = $state(carregarPosicaoZoom());
  let zoomL = $state(330);
  let zoomA = $state(44);
  const posZoomVis = $derived(limitarPosicao(posZoom ?? posicaoPadraoZoom(areaL, areaA, zoomL, zoomA), areaL, areaA, zoomL, zoomA));
  const arrastarZoom = (e: PointerEvent) =>
    arrastar(e, () => posZoomVis, () => [zoomL, zoomA], (p) => (posZoom = p), salvarPosicaoZoom);

  const posPainel = $derived(posicaoPainel({ x: 0, y: -40 }, 0, 40, areaL, areaA, painelL, painelA, 6, ancoraFerr));


  // ---------- tokens ----------
  // svelte-ignore state_referenced_locally
  menusRecolhidos.usar(nomeUsuario);
  let selecionados = $state<string[]>([]);
  // svelte-ignore state_referenced_locally
  let ameacas = $state.raw<AmeacaMestre[]>(ehMestre ? carregarAmeacas(mesaId) : []);
  function mudarAmeacas(l: AmeacaMestre[]) {
    ameacas = l;
    if (!salvarAmeacas(mesaId, l)) erroMapa = 'Não foi possível salvar as ameaças (armazenamento cheio).';
  }
  let pings = $state.raw<PingVisual[]>([]);
  const camadaToken = $derived<CamadaToken>(CAMADAS_TOKEN.includes(pg.camadaAtiva as CamadaToken) ? (pg.camadaAtiva as CamadaToken) : 'tokens');
  const camadaDeTokens = $derived(CAMADAS_TOKEN.includes(pg.camadaAtiva as CamadaToken));
  function aplicarToken(a: AcaoToken) {
    if (a.t === 'camada' && camadaTravada(pagina, a.para)) return avisoLocal(`A camada ${CAMADAS.find((c) => c.id === a.para)?.nome ?? a.para} está travada: destrave-a para mover itens para ela.`);
    editar((p) => reduzirTokens(p, a));
  }
  const tokensTodos = $derived(todosTokens(pagina).map((x) => x.token));
  const versaoImagens = $derived((baseOk ? 1 : 0) + versaoAnim + Object.keys(redeSt.imagens).length);
  function urlDoToken(t: Token): string | null {
    if (!t.imagem) return retratoDoToken(t);
    if (ehMestre) {
      void baseOk;
      if (ehAnimavel(t.imagem.mime)) {
        void versaoAnim;
        return urlArquivoMapaLimpa(t.imagem.arquivo, t.imagem.mime, animadoPronto);
      }
      return urlArquivoMapa(t.imagem.arquivo) || null;
    }
    return redeSt.imagens[t.imagem.id] ?? null;
  }
  /** token de jogador sem arte própria: usa o retrato da ficha dele (o dono, ou, na tela do jogador, o `meu` / o nome do personagem) */
  function retratoDoToken(t: Token): string | null {
    const js = redeSt.jogadores;
    const j = (t.dono ? js.find((x) => x.id === t.dono) : null) ?? (t.meu ? js.find((x) => x.id === redeSt.meuId) : null) ?? (t.ligacao?.tipo === 'jogador' || t.meu ? null : js.find((x) => x.papel === 'jogador' && x.resumo?.personagem && x.resumo.personagem === t.nome && x.retrato));
    return (j && redeSt.fotos[j.id]) ?? j?.retrato ?? null;
  }
  /** a peça de um recorte (Separar camada): arquivo do mestre ou imagem recebida pela rede */
  function urlDoRecorte(r: Recorte): string | null {
    if (ehMestre) {
      void baseOk;
      if (ehAnimavel(r.imagem.mime)) {
        void versaoAnim;
        return urlArquivoMapaLimpa(r.imagem.arquivo, r.imagem.mime, animadoPronto);
      }
      return urlArquivoMapa(r.imagem.arquivo) || null;
    }
    return redeSt.imagens[r.imagem.id] ?? null;
  }
  function urlDaAmeaca(a: AmeacaMestre): string | null {
    void baseOk;
    return a.imagem ? urlArquivoMapa(a.imagem.arquivo) || null : null;
  }
  const condicoesCatalogo = Object.values(catalogo.condicoes).map((c) => ({ id: c.id, nome: c.nome }));
  const nomesJogadores = $derived(redeSt.jogadores.filter((j) => j.papel === 'jogador').map((j) => ({ id: j.id, nome: j.nome })));

  const centroDoMundo = () => ({ x: (areaL / 2 - vista.x) / vista.zoom, y: (areaA / 2 - vista.y) / vista.zoom });
  /** ponto livre perto do pedido (ou do centro da tela), encaixado na grade */
  function pontoLivre(celulas: number, ponto?: Pt): Pt {
    let p = encaixarToken(ponto ?? centroDoMundo(), celulas, ctxGrade);
    // cascata: o próximo token nasce duas células para a direita e uma para baixo (os nomes não se sobrepõem)
    for (let i = 0; i < 40 && tokensTodos.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < pagina.celulaPx * 1.5); i++) {
      p = encaixarToken({ x: p.x + pagina.celulaPx * 2, y: p.y + pagina.celulaPx }, celulas, ctxGrade);
    }
    return p;
  }
  const novoIdLivre = () => novoIdToken(tokensTodos.map((t) => t.id));
  function colocar(t: Token, numerar = false, camada: CamadaToken = camadaToken) {
    if (camadaTravada(pagina, camada)) return avisoLocal('Esta camada está travada: destrave-a para colocar tokens nela.');
    aplicarToken({ t: 'adicionar', token: t, camada, numerar });
    camadaTokens?.calarMenu(t.id); // o menu circular não abre ao soltar um token novo
    selecionados = [t.id];
  }
  /** ameaça no mapa: na camada ativa (Tokens, Mestre ou Frente; com a camada Mapa ativa, Tokens); Shift = camada do Mestre (oculta). Cada vez cria outra instância (Goblin, Goblin 2...) */
  function colocarAmeaca(a: AmeacaMestre, ponto?: Pt, shift = false) {
    const t = tokenDeAmeaca(a, novoIdLivre(), ponto ? destinoDoToken(ponto, celulasDaAmeaca(a)) : pontoLivre(celulasDaAmeaca(a)));
    colocar(t, true, shift ? 'mestre' : camadaToken);
  }
  /** visão no escuro/na penumbra pela raça da ficha, só no token que está nascendo (o que o mestre ajustou depois não muda) */
  const visaoDaFicha = (f: Ficha | null | undefined) => (f ? visaoDaRaca(catalogo.racas[f.racaId]) : {});
  /** tamanho do personagem em células (Médio = 1), pela raça da ficha */
  const categoriaDaFicha = (f: Ficha | null | undefined) => (f ? categoriaDeTexto(calcular(f, catalogo).tamanho) : 'medio');
  const celulasDaFicha = (f: Ficha | null | undefined) => celulasDaCategoria(categoriaDaFicha(f));
  /** ponto de soltar -> centro do token, encaixado na grade quando a página (e o token) encaixam, dentro do canvas */
  function destinoDoToken(ponto: Pt, celulas: number, livre = false): Pt {
    const p = encaixaNaGrade(pagina.grade.encaixar, { livre }) ? encaixarToken(ponto, celulas, ctxGrade) : ponto;
    return { x: Math.max(0, Math.min(pagina.colunas * pagina.celulaPx, p.x)), y: Math.max(0, Math.min(pagina.linhas * pagina.celulaPx, p.y)) };
  }
  const fichaDoJogador = (j: JogadorOnline) => (ehMestre ? (redeSt.fichas[j.id] as Ficha | undefined) : j.id === redeSt.meuId ? vinculada?.ficha : undefined);
  /** mestre: o token que já representa este jogador (dono = id do perfil; antigos: ligados pelo nome) */
  // por id do perfil; o nome só casa token sem dono (jogadores diferentes podem ter o mesmo nome)
  const tokenDoJogador = (j: JogadorOnline) => tokensTodos.find((t) => t.dono === j.id || (!t.dono && t.ligacao?.tipo === 'jogador' && t.ligacao.nome === j.nome));
  const jogadorDoToken = (t: Token) => redeSt.jogadores.find((x) => x.papel === 'jogador' && (t.dono ? x.id === t.dono : t.ligacao?.tipo === 'jogador' && x.nome === t.ligacao.nome));
  /** última moldura vista de cada dono: continua no token de quem desconectou (os jogadores já a recebem carimbada do servidor) */
  const moldurasVistas = new Map<string, string>();
  /** moldura do token: a que o mestre pôs; senão a do dono (vem no resumo dele). Recria quando a presença ou a ficha mudam */
  const molduraDe = $derived.by(() => {
    const online = redeSt.jogadores;
    const meu = redeSt.meuId;
    const minha = vinculada?.ficha.moldura;
    return (t: Token) => {
      if (t.moldura) return ehMoldura(t.moldura) ? t.moldura : undefined;
      const dono = online.find((x) => x.papel === 'jogador' && (t.dono ? x.id === t.dono : t.ligacao?.tipo === 'jogador' && x.nome === t.ligacao.nome));
      if (dono?.resumo) {
        if (dono.resumo.moldura) moldurasVistas.set(dono.id, dono.resumo.moldura);
        else moldurasVistas.delete(dono.id);
      }
      const v = dono?.resumo?.moldura ?? (t.meu === true || (!!t.dono && t.dono === meu) ? minha : t.dono && !dono ? moldurasVistas.get(t.dono) : undefined);
      return ehMoldura(v) ? v : undefined;
    };
  });
  function colocarJogador(j: JogadorOnline, ponto?: Pt) {
    const celulas = celulasDaFicha(fichaDoJogador(j));
    const ja = tokenDoJogador(j);
    if (ja) {
      selecionados = [ja.id];
      if (ponto) {
        // soltar de novo move o token que já existe (não duplica)
        const p = destinoDoToken(ponto, ja.celulas, ja.livre === true);
        return aplicarToken({ t: 'mover', movimentos: [{ id: ja.id, x: p.x, y: p.y }] });
      }
      vista = centralizarEm(vista, ja, areaL, areaA);
      return avisoLocal(`${j.nome} já tem um token neste mapa.`);
    }
    const p = ponto ? destinoDoToken(ponto, celulas) : pontoLivre(celulas);
    colocar({ ...tokenDeJogador(novoIdLivre(), j.nome, j.resumo, p, null, j.id), celulas, categoria: categoriaDaFicha(fichaDoJogador(j)), ...visaoDaFicha(fichaDoJogador(j)) });
  }
  /** jogador: o card do próprio personagem foi solto no mapa: cria o token (o servidor decide) ou move o que já existe */
  function colocarMeuPersonagem(j: JogadorOnline, ponto: Pt) {
    if (ehMestre || !redeSt.meuId || j.id !== redeSt.meuId) return;
    const celulas = celulasDaFicha(vinculada?.ficha);
    const meu = tokensTodos.find((t) => t.meu === true);
    if (meu) {
      const p = destinoDoToken(ponto, meu.celulas, meu.livre === true);
      selecionados = [meu.id];
      return moverTokens([{ id: meu.id, x: p.x, y: p.y }]);
    }
    const p = destinoDoToken(ponto, celulas);
    if (ehOffline) {
      // sandbox: o token nasce só aqui
      if (redeSt.mapa) {
        const t = { ...tokenDeJogador(novoIdLivre(), j.nome, j.resumo, p, null, j.id), celulas, categoria: categoriaDaFicha(vinculada?.ficha), ...visaoDaFicha(vinculada?.ficha), meu: true };
        redeSt = { ...redeSt, mapa: reduzirTokens(redeSt.mapa, { t: 'adicionar', token: t, camada: 'tokens' }) };
      }
      return;
    }
    if (!pagina.camadas.tokens.visivel) return avisoLocal('A camada de tokens está escondida: peça ao mestre para mostrá-la.');
    if (!rede?.colocarToken(pagina.id, p.x, p.y, celulas, categoriaDaFicha(vinculada?.ficha))) avisoLocal('Sem conexão com a mesa: o token não foi colocado.');
  }
  /** mestre: o servidor criou o token de um jogador (ele o arrastou para o mapa); entra na página como se o mestre o tivesse colocado */
  function aoTokenCriado(paginaId: string, t: TokenCriado) {
    if (papel !== 'mestre') return;
    const j = redeSt.jogadores.find((x) => x.id === t.dono);
    const base = tokenDeJogador(t.id, j?.nome ?? t.dono, j?.resumo ?? null, { x: t.x, y: t.y }, null, t.dono);
    aplicar(mudarPagina(pg, paginaId, (p) => (todosTokens(p).some((x) => x.token.id === t.id || x.token.dono === t.dono) ? p : reduzirTokens(p, { t: 'adicionar', token: { ...base, celulas: t.celulas, categoria: t.categoria && ehCategoria(t.categoria) ? t.categoria : 'medio', ...visaoDaFicha(j && fichaDoJogador(j)) }, camada: 'tokens' }))));
  }
  /** "Comece por aqui": a mesa do mestre sem mapa e sem nenhum token; some sozinho quando houver conteúdo (ou ao dispensar) */
  let comecoDispensado = $state(false);
  const mesaVazia = $derived(ehMestre && !comecoDispensado && !pagina.fundo && tokensTodos.length === 0 && !iniciativaAtual.ativa);
  function comecoMapa() {
    aplicar(definirCamadaAtiva(pg, 'mapa'));
    alternarGaveta(null);
  }
  function comecoConvidar() {
    aba = 'jogadores';
    if (anfitriaoDisponivel() && !rede) void abrirMesa();
  }

  function colocarEmBranco() {
    const id = novoIdLivre();
    colocar(novoToken({ id, ...pontoLivre(1), nome: 'Token' }), true);
    pedirNome(id);
  }
  // nome do token novo: campo de texto em cima dele, já selecionado (Enter confirma, Esc mantém o padrão)
  let nomeando = $state<{ id: string; nome: string } | null>(null);
  function pedirNome(id: string) {
    const t = tokensTodos.find((x) => x.id === id);
    if (t) nomeando = { id, nome: t.nome };
  }
  const posNomeando = $derived.by(() => {
    const t = nomeando ? tokensTodos.find((x) => x.id === nomeando!.id) : null;
    return t ? { x: t.x * vista.zoom + vista.x, y: t.y * vista.zoom + vista.y } : null;
  });
  function confirmarNome(ok: boolean) {
    const n = nomeando;
    nomeando = null;
    if (ok && n && n.nome.trim()) aplicarToken({ t: 'mudar', id: n.id, patch: { nome: n.nome.trim().slice(0, 60) } });
  }
  function focarSelecionar(el: HTMLInputElement) {
    el.focus();
    el.select();
  }

  // arrastar um cartão (ficha de jogador ou de ameaça) até o mapa; no Tauri o arrastar-e-soltar do HTML é do sistema de arquivos,
  // então o arrasto é feito com o ponteiro
  type Fantasma = { x: number; y: number; rotulo: string; celulas: number; alvo: { x: number; y: number; lado: number } | null };
  let fantasma = $state<Fantasma | null>(null);
  /**
   * Segura o cartão e arrasta até o mapa: só vira arrasto depois de 4 px (um clique simples continua sendo clique). Mostra o
   * rótulo no cursor e a célula de destino (já encaixada na grade); ao soltar sobre o mapa chama `soltar` com o ponto do mundo.
   */
  function arrastarCartao(e: PointerEvent, rotulo: string, soltar: (p: Pt, shift: boolean) => void, celulas = 1, livre = false, rotuloShift = '') {
    if (e.button !== 0) return;
    e.preventDefault();
    // ouve a janela (sem capturar o ponteiro): o clique que não virou arrasto continua indo para o botão em que começou
    const alvo = window;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let arrastando = false;
    const noMapa = (ev: PointerEvent): Pt | null => {
      if (!mapaEl) return null;
      const r = mapaEl.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return null;
      return { x: (ev.clientX - r.left - vista.x) / vista.zoom, y: (ev.clientY - r.top - vista.y) / vista.zoom };
    };
    const mexer = (ev: PointerEvent) => {
      if (!arrastando && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      arrastando = true;
      const w = noMapa(ev);
      let mira: Fantasma['alvo'] = null;
      if (w && mapaEl) {
        const d = destinoDoToken(w, celulas, livre);
        const r = mapaEl.getBoundingClientRect();
        mira = { x: r.left + d.x * vista.zoom + vista.x, y: r.top + d.y * vista.zoom + vista.y, lado: celulas * pagina.celulaPx * vista.zoom };
      }
      fantasma = { x: ev.clientX, y: ev.clientY, rotulo: ev.shiftKey && rotuloShift ? `${rotulo} ${rotuloShift}` : rotulo, celulas, alvo: mira };
    };
    const fim = (ev: PointerEvent) => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', fim);
      alvo.removeEventListener('pointercancel', fim);
      fantasma = null;
      if (!arrastando) return;
      // depois de arrastar, o clique que o navegador gera ao soltar não deve abrir a ficha
      const engolir = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', engolir, true);
      setTimeout(() => window.removeEventListener('click', engolir, true), 60);
      if (ev.type !== 'pointerup') return;
      const w = noMapa(ev);
      if (w) soltar(w, ev.shiftKey);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', fim);
    alvo.addEventListener('pointercancel', fim);
  }

  // mover: o mestre aplica direto; o jogador pede ao servidor (que valida dono e camada)
  function moverTokens(movs: Movimento[]) {
    if (ehMestre) return aplicarToken({ t: 'mover', movimentos: movs });
    if (ehOffline) {
      // sandbox: o token anda só aqui; nada vai a ninguém e tudo é descartado ao reconectar
      if (redeSt.mapa) redeSt = { ...redeSt, mapa: aplicarMovimentos(redeSt.mapa, movs) };
      return;
    }
    if (!rede?.moverTokens(pagina.id, movs)) avisoLocal('Sem conexão com a mesa: o token não foi movido.');
  }

  // ---------- luz dinâmica (Fase 9) ----------
  let ferramentaLuz = $state<FerramentaLuz>('editar');
  // seleção em área (Y1e): cada tipo tem a sua lista; os tokens ficam em `selecionados`
  let paredesSel = $state<string[]>([]);
  let fontesSel = $state<string[]>([]);
  let pecasSel = $state<string[]>([]);
  let desenhosSel = $state<string[]>([]);
  let selecaoArea: ReturnType<typeof SelecaoArea> | undefined = $state();
  let loteAberto = $state(false);
  let tipoFonte = $state<TipoFonte>('tocha');
  let luzTracando = $state(false);
  // névoa manual (Y10)
  let modoNevoa = $state<ModoNevoa>('cobrir');
  let formaNevoa = $state<FormaNevoaUi>('pincel');
  /** diâmetro do pincel em quadrados */
  let tamanhoNevoa = $state(1);
  let previaNevoa = $state<TracoNevoa | null>(null);
  /** as fontes selecionadas (o painel de fonte vale para todas de uma vez) */
  const fontesSelecionadas = $derived(pagina.luz.fontes.filter((f) => fontesSel.includes(f.id)));
  const fonteSelecionada = $derived(fontesSelecionadas.length === 1 ? fontesSelecionadas[0] : null);
  /** mestre: id do jogador cujo ponto de vista ele está vendo (null = vê tudo) */
  let verComo = $state<string | null>(null);
  const mudarLuz = (f: (l: ConfigLuz) => ConfigLuz) => editar((p) => ({ ...p, luz: f(p.luz) }));
  const paredesSelecionadas = $derived(pagina.luz.paredes.filter((w) => paredesSel.includes(w.id)));
  const luzSelParede = $derived(paredesSelecionadas.length === 1 ? paredesSelecionadas[0] : null);
  const selecaoAgora = $derived<SelecaoMista>({ tokens: selecionados, pecas: pecasSel, fontes: fontesSel, paredes: paredesSel, desenhos: desenhosSel });
  const totalSel = $derived(totalSelecao(selecaoAgora));
  /** a névoa vale para o jogador e para o mestre que escolheu "ver como" */
  const visaoJogador = $derived(pagina.luz.ativa && (!ehMestre || verComo !== null));
  const meuToken = (t: Token) => (ehMestre ? t.dono === verComo : t.meu === true);
  const quemOlha = $derived(ehMestre ? (verComo ?? '') : redeSt.meuId || perfil?.id || 'eu');
  const qualidadeLuz = $derived(infoQualidade($configMesa.luzQualidade));
  // o cálculo só roda quando algo que afeta a visão muda (posição das fontes, paredes, portas, tamanho da página, qualidade)
  let cacheVisao = { chave: '', poli: [] as Pt[][] };
  const fontesVisao = $derived(visaoJogador ? fontesDaPagina(pagina, meuToken) : []);
  const poligonosVisao = $derived.by(() => {
    if (!visaoJogador) return [] as Pt[][];
    const chave = [pagina.id, pagina.colunas, pagina.linhas, pagina.celulaPx, assinaturaLuz(pagina.luz), qualidadeLuz.id, fontesVisao.map((x) => `${x.id}:${x.x},${x.y},${x.celulas},${x.alcanceVisao ?? ''}`).join('|')].join('#');
    if (cacheVisao.chave === chave) return cacheVisao.poli;
    const poli = poligonosDaVisao(pagina, fontesVisao, qualidadeLuz.passos);
    cacheVisao = { chave, poli };
    return poli;
  });
  /** a página como esse jogador a enxerga: só os tokens dentro da visão (e os dele) ficam */
  // Parte B: luz ambiente, fontes de luz e visão no escuro/penumbra dos tokens de quem olha
  const posicaoDoToken = (id: string) => {
    const t = tokensTodos.find((x) => x.id === id);
    return t ? { x: t.x, y: t.y } : null;
  };
  let cacheFontes = { chave: '', r: { plena: [] as Pt[][], penumbra: [] as Pt[][] } };
  const luzDasFontes = $derived.by(() => {
    if (!visaoJogador || pagina.luz.ambiente === 'claro' || !pagina.luz.fontes.length) return { plena: [] as Pt[][], penumbra: [] as Pt[][] };
    const chave = [pagina.id, pagina.colunas, pagina.linhas, pagina.celulaPx, assinaturaLuz(pagina.luz), qualidadeLuz.id, pagina.luz.fontes.map((f) => (f.tokenId ? `${f.tokenId}=${posicaoDoToken(f.tokenId)?.x},${posicaoDoToken(f.tokenId)?.y}` : '')).join('|')].join('#');
    if (cacheFontes.chave === chave) return cacheFontes.r;
    const r = poligonosDasFontes(pagina, posicaoDoToken, Math.max(24, qualidadeLuz.passos / 2));
    cacheFontes = { chave, r };
    return r;
  });
  const espectadores = $derived(visaoJogador ? tokensTodos.filter(meuToken).map((t) => espectadorDoToken(t, pagina.celulaPx)) : []);
  const cenaLuz = $derived<CenaLuz | null>(visaoJogador && pagina.luz.ambiente !== 'claro' ? { ambiente: pagina.luz.ambiente, los: poligonosVisao, plena: luzDasFontes.plena, penumbra: luzDasFontes.penumbra, espectadores } : null);
  const paginaVista = $derived.by(() => {
    const base = visaoJogador ? paginaComoJogador(pagina, poligonosVisao, meuToken, cenaLuz ? (pt) => nivelNoPonto(pt, cenaLuz) : undefined) : pagina;
    // telhados (recortes do grupo "Telhado") somem para quem tem um token embaixo; o mestre sem "ver como" sempre os vê
    const comTelhado = !ehMestre || verComo !== null ? semTelhadosOcupados(base, meuToken) : base;
    // névoa manual: o jogador (ou o mestre em "ver como") não vê nem clica os tokens dos outros que estão sob a névoa
    return nevoaOpaca ? semTokensNaNevoa(comTelhado, meuToken) : comTelhado;
  });
  /** a névoa manual cobre de verdade (jogador e "ver como"); para o mestre sem "ver como" ela é translúcida */
  const nevoaOpaca = $derived(!ehMestre || verComo !== null);
  const paginaMeus = $derived.by((): Pagina | null => {
    if (!visaoJogador && !(nevoaOpaca && temNevoaManual(pagina.luz.nevoa))) return null;
    const meus = paginaVista.objetos.tokens.filter((o): o is Token => !ehRecorte(o) && meuToken(o as Token));
    return meus.length ? { ...paginaVista, objetos: { tokens: meus.map((t) => ({ ...t, mostrarNome: true })), mestre: [], frente: [] } } : null;
  });
  const noEscuro = $derived(!!cenaLuz && !!paginaMeus && paginaMeus.objetos.tokens.every((o) => nivelNoPonto(o, cenaLuz!) === 0));
  const pincelNevoaAtivo = $derived(ehMestre && pg.camadaAtiva === 'luz' && ferramentaLuz === 'nevoa' && ferr === 'selecionar');
  // quem passa a desenhar ou pintar quer o Ctrl+Z do desenho/da névoa, não o da mesa
  $effect(() => {
    if (ferr !== 'selecionar' || pincelNevoaAtivo || desenhosSel.length) untrack(() => { if (pilhaMesa.length) { pilhaMesa = []; avisoDesfazer = ''; } });
  });
  // Ctrl+Z / Ctrl+Y da névoa manual (a página não tem desfazer geral): vale com a ferramenta Névoa ativa e vem antes do desfazer dos desenhos
  let desfeitosNevoa = $state.raw<DadosNevoa[]>([]);
  let refeitosNevoa = $state.raw<DadosNevoa[]>([]);
  const mudarNevoa = (f: (n: DadosNevoa) => DadosNevoa) => {
    const antes = pagina.luz.nevoa;
    const depois = f(antes);
    if (depois === antes) return;
    desfeitosNevoa = [...desfeitosNevoa.slice(-39), antes];
    refeitosNevoa = [];
    mudarLuz((l) => ({ ...l, nevoa: depois }));
  };
  const paginaIdNevoa = $derived(pagina.id);
  $effect(() => {
    void paginaIdNevoa;
    desfeitosNevoa = [];
    refeitosNevoa = [];
  });
  $effect(() => {
    if (!pincelNevoaAtivo) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const refazer = k === 'y' || e.shiftKey;
      const pilha = refazer ? refeitosNevoa : desfeitosNevoa;
      if (!pilha.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const alvo = pilha[pilha.length - 1];
      const agora = pagina.luz.nevoa;
      if (refazer) { refeitosNevoa = pilha.slice(0, -1); desfeitosNevoa = [...desfeitosNevoa, agora]; }
      else { desfeitosNevoa = pilha.slice(0, -1); refeitosNevoa = [...refeitosNevoa, agora]; }
      mudarLuz((l) => ({ ...l, nevoa: alvo }));
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  });
  const cobrirTudoNevoa = async () => {
    if (temNevoaManual(pagina.luz.nevoa) && !(await confirmar({ titulo: 'Cobrir tudo', texto: 'A página inteira fica coberta e o que você pintou antes é descartado (Ctrl+Z desfaz). Cobrir tudo?', confirmar: 'Cobrir tudo' }))) return;
    mudarNevoa(() => cobrirTudo());
  };
  const revelarTudoNevoa = async () => {
    if (temNevoaManual(pagina.luz.nevoa) && !(await confirmar({ titulo: 'Revelar tudo', texto: 'Toda a névoa manual desta página some e o que você pintou antes é descartado (Ctrl+Z desfaz). Revelar tudo?', confirmar: 'Revelar tudo' }))) return;
    mudarNevoa(() => revelarTudo());
  };
  const bloqueiosMovimento = $derived(segmentosDeMovimento(pagina.luz));

  // explorado: um mapa pequeno do que já foi visto, guardado por mesa, página e quem olha; "redefinir a névoa" sobe a versão
  let explorado = $state.raw<Explorado | null>(null);
  let versaoExplorado = $state(0);
  let assinaturaExplorado = '';
  let tGravarNevoa: ReturnType<typeof setTimeout> | undefined;
  let donoExplorado: { chave: string; versao: number; em: GuardadoEm } | null = null;
  /** grava o que está em memória, se houver algo novo ainda não gravado */
  function gravarExplorado() {
    clearTimeout(tGravarNevoa);
    const ex = explorado;
    const d = donoExplorado;
    if (!ex || !d || !ex.mudou) return;
    ex.mudou = false;
    gravarNevoa(d.chave, d.versao, ex.paraUrl(), localStorage, d.em);
  }
  $effect(() => {
    // o mestre no "Ver como" não tem o que o jogador já explorou (fica no computador dele): só a visão atual
    if (!visaoJogador) {
      untrack(() => gravarExplorado());
      assinaturaExplorado = '';
      explorado = null;
      return;
    }
    const chave = chaveNevoa(mesaId, pagina.id, quemOlha);
    const versao = pagina.luz.nevoaVersao;
    const larg = pagina.colunas * pagina.celulaPx;
    const alt = pagina.linhas * pagina.celulaPx;
    const lado = qualidadeLuz.ladoExplorado;
    const f = pagina.fundo;
    const fundo = f ? { id: f.id, x: f.x, y: f.y, escala: f.escala } : null;
    const assinatura = `${chave}|${versao}|${larg}x${alt}|${lado}|${fundo ? `${fundo.id},${fundo.x},${fundo.y},${fundo.escala}` : ''}`;
    if (assinatura === assinaturaExplorado) return;
    assinaturaExplorado = assinatura;
    const ex = new Explorado(larg, alt, lado);
    // o que está na memória é guardado antes de trocar de mapa de exploração
    untrack(() => gravarExplorado());
    const url = lerNevoa(chave, versao);
    const antes = lerGuardadoEm(chave);
    explorado = ex;
    donoExplorado = { chave, versao, em: { largura: larg, altura: alt, fundo } };
    versaoExplorado++;
    if (url) void ex.carregar(url, antes, fundo).then(() => { if (explorado === ex) { versaoExplorado++; ex.mudou = true; gravarExplorado(); } });
  });
  $effect(() => {
    const ex = explorado;
    const poli = poligonosVisao;
    const cena = cenaLuz;
    if (!ex || !visaoJogador || !poli.length) return;
    untrack(() => {
      if (cena) ex.adicionarCena(cena);
      else ex.adicionar(poli);
      versaoExplorado++;
      clearTimeout(tGravarNevoa);
      tGravarNevoa = setTimeout(gravarExplorado, 1200);
    });
  });
  onMount(() => () => clearTimeout(tGravarNevoa));

  /** abrir/fechar porta: o mestre direto; o jogador pede ao servidor (que confere alcance, tranca e permissão) */
  function alternarPortaNaMesa(id: string) {
    const w = pagina.luz.paredes.find((x) => x.id === id);
    if (!w || w.tipo !== 'porta') return;
    if (ehMestre) return mudarLuz((l) => alternarPorta(l, id));
    if (w.trancada) return avisoLocal('A porta está trancada.');
    if (!pagina.luz.jogadoresAbremPortas) return avisoLocal('O mestre não deixa os jogadores abrirem portas.');
    if (!portaAoAlcance(w, todosTokens(pagina).map((x) => x.token).filter((t) => t.meu), pagina.celulaPx)) return avisoLocal('Chegue mais perto da porta com o seu token.');
    if (ehOffline) {
      if (redeSt.mapa) redeSt = { ...redeSt, mapa: { ...redeSt.mapa, luz: alternarPorta(redeSt.mapa.luz, id) } };
      return;
    }
    if (!rede?.alternarPorta(pagina.id, id)) avisoLocal('Sem conexão com a mesa: a porta não foi aberta.');
  }
  /** jogadores que têm token na página (para "Ver como") */
  const opcoesVerComo = $derived.by(() => {
    const m = new Map<string, string>();
    for (const t of tokensTodos) if (t.dono) m.set(t.dono, redeSt.jogadores.find((j) => j.id === t.dono)?.nome || t.nome || 'Jogador');
    return [...m].map(([id, nome]) => ({ id, nome }));
  });
  const nomeVerComo = $derived(opcoesVerComo.find((o) => o.id === verComo)?.nome ?? '');
  $effect(() => {
    if (verComo && !opcoesVerComo.some((o) => o.id === verComo)) verComo = null;
  });
  async function pedirRedefinirNevoa() {
    if (await confirmar({ titulo: 'Redefinir a névoa', texto: 'Todos os jogadores voltam a não ter explorado nada nesta página (o que já viram fica preto de novo). Redefinir?', confirmar: 'Redefinir', perigo: true })) mudarLuz(redefinirNevoa);
  }
  const FERRAMENTAS_LUZ: { id: FerramentaLuz; nome: string; dica: string; icone: typeof Menu }[] = [
    { id: 'editar', nome: 'Editar', dica: 'Editar: selecionar paredes, arrastar pontos (Alt apaga um ponto), duplo clique cria ponto ou abre porta', icone: Pencil },
    { id: 'parede', nome: 'Parede', dica: 'Desenhar parede: bloqueia visão e movimento', icone: Slash },
    { id: 'porta', nome: 'Porta', dica: 'Desenhar porta: dois cliques; abre e fecha', icone: DoorClosed },
    { id: 'fonte', nome: 'Fonte', dica: 'Fonte de luz: clique no mapa para colocar (tocha, lampião, magia Luz ou personalizada); arraste para mover', icone: Flame },
    { id: 'nevoa', nome: 'Névoa', dica: 'Névoa manual: pinte para cobrir ou revelar áreas do mapa (pincel, retângulo, polígono ou laço)', icone: CloudFog },
    { id: 'janela', nome: 'Janela', dica: 'Desenhar janela: bloqueia o movimento, mas deixa ver', icone: Blinds },
  ];

  // ---------- botão direito: menu de contexto próprio (o do WebView é bloqueado no app todo, em main.ts) ----------
  let camadaTokens: ReturnType<typeof CamadaTokens> | undefined = $state();
  type CtxAberto = { x: number; y: number; ponto: Pt; tokenId: string | null; ids: string[]; desenhoId?: string | null; selecao?: boolean; imagemId?: string; imagemTravada?: string };
  let ctxAberto = $state.raw<CtxAberto | null>(null);
  function abrirContexto(e: MouseEvent) {
    e.preventDefault();
    if ((e.target as HTMLElement).closest('.flutua, .mira-camada, .fx-camada') || !mapaEl) return;
    const r = mapaEl.getBoundingClientRect();
    const ponto = { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom };
    // seleção em área: botão direito num item de um grupo (ou numa fonte, parede ou peça) abre o menu da seleção
    const hit = tokenNoPonto(tokensTodos, ponto, pagina.celulaPx);
    let alvoSel = ferr === 'selecionar' ? (selecaoArea?.itemNoPonto(ponto) ?? null) : null;
    // Y4: botão direito num token abre SEMPRE o menu do token (com Luz ativa, uma fonte presa ou parede sob o ponteiro não rouba o menu);
    // só um grupo de tokens já selecionado continua abrindo o menu da seleção
    if (hit && alvoSel && alvoSel.tipo !== 'tokens') alvoSel = null;
    // imagem (só o mestre; sem token nem desenho por cima; com a camada Luz o botão direito continua sendo dela)
    let imagemTravada: string | undefined;
    if (ehMestre && !hit && ferr === 'selecionar' && pg.camadaAtiva !== 'luz' && (!alvoSel || alvoSel.tipo === 'pecas') && !camada?.idNoPonto(ponto)) {
      const im = imagemNoPonto(pagina, ponto);
      if (im && !(pecasSel.includes(im.imagem.id) && totalSel >= 2)) {
        if (im.imagem.travado === true) imagemTravada = im.imagem.id;
        else if (!camadaTravada(pagina, im.camada)) {
          selecionarImagem(im.imagem.id, im.camada);
          ctxAberto = { x: e.clientX, y: e.clientY, ponto, tokenId: null, ids: [], imagemId: im.imagem.id };
          return;
        }
        alvoSel = null;
      }
    }
    if (alvoSel && selecaoArea) {
      const jaEra = selecaoArea.estaSelecionado(alvoSel);
      if ((jaEra && totalSel >= 2) || alvoSel.tipo === 'fontes' || alvoSel.tipo === 'paredes' || alvoSel.tipo === 'pecas') {
        if (!jaEra) selecaoArea.selecionarSo(alvoSel);
        ctxAberto = { x: e.clientX, y: e.clientY, ponto, tokenId: null, ids: [], selecao: true };
        return;
      }
    }
    let ids: string[] = [];
    if (hit) {
      // Tokens e Mestre andam juntos: o token oculto continua editável com a camada Tokens ativa (e vice-versa)
      const grupo = (c: string) => c === 'tokens' || c === 'mestre';
      const editavel = ehMestre ? todosTokens(pagina).some((x) => x.token.id === hit.id && (x.camada === pg.camadaAtiva || (grupo(x.camada) && grupo(pg.camadaAtiva)) || pg.camadaAtiva === 'luz')) : false;
      // o travado não entra na seleção (não se arrasta), mas o menu dele continua abrindo (para destravar)
      const travado = tokenTravado(hit.id);
      ids = editavel ? (selecionados.includes(hit.id) ? [...selecionados] : [hit.id]) : [];
      if (editavel && !travado && !selecionados.includes(hit.id)) selecionados = [hit.id];
    }
    ctxAberto = { x: e.clientX, y: e.clientY, ponto, tokenId: hit?.id ?? null, ids, desenhoId: hit ? null : (camada?.idNoPonto(ponto) ?? null), imagemTravada };
  }
  const tokenTravadoPorId = (id: string) => todosTokens(pagina).some((x) => x.token.id === id && x.token.travado === true);
  /** o token (ou a camada dele) está travado */
  const tokenTravado = (id: string) => {
    const x = todosTokens(pagina).find((y) => y.token.id === id);
    return !!x && (x.token.travado === true || camadaTravada(pagina, x.camada));
  };
  const ctxItens = $derived.by(() => {
    const c = ctxAberto;
    if (!c) return [];
    if (c.selecao) {
      const ts = tokensTodos.filter((t) => selecionados.includes(t.id));
      const configuravel = selecionados.length > 0 || paredesSelecionadas.some((w) => w.tipo === 'porta') || desenhosSel.length > 0;
      return agruparItens(itensDaSelecao({ ehMestre, quantos: totalSel, temTokens: ts.length > 0, configuravel, podeColar: selecaoArea?.temCopia() ?? false, travados: ts.length > 0 && ts.every((t) => t.travado === true) }), [{ id: 'grupo:camada-sel', rotulo: 'Enviar os tokens para a camada', prefixo: 'sel:camada:' }]);
    }
    if (c.imagemId) {
      const x = imagemPorId(c.imagemId);
      if (!x) return [];
      const ordem = podeOrdenar(pagina, c.imagemId);
      return agruparItens(itensDaImagem({ ehMestre, lugar: lugarDaImagem(pagina, c.imagemId) ?? 'abaixo', oculta: x.imagem.oculto === true, opacidade: x.imagem.opacidade ?? 1, espelhada: x.imagem.espelho === true, encaixar: x.imagem.encaixar === true, podeFrente: ordem.frente, podeTras: ordem.tras, podeColar: selecaoArea?.temCopia() === true }), GRUPOS_IMAGEM);
    }
    if (!c.tokenId) {
      return itensDoMapa({ imagemTravada: !!c.imagemTravada, ehMestre, camadaAtiva: pg.camadaAtiva, camadaDeTokens, paginaEncaixa: pagina.grade.encaixar, gradeVisivel, camadaTravada: camadaTravada(pagina, pg.camadaAtiva), temFundo: !!pagina.fundo && !!imagemEl, desenho: !!c.desenhoId, desenhoCompartilhado: !!c.desenhoId && !!camada?.desenhoPorId(c.desenhoId)?.dono, desenhoMeu: !!c.desenhoId && camada?.desenhoPorId(c.desenhoId)?.dono === meuIdDesenho, podeCompartilhar, podeColar: selecaoArea?.temCopia() === true });
    }
    const achado = todosTokens(pagina).find((x) => x.token.id === c.tokenId);
    if (!achado) return [];
    const itens = itensDoToken({
      ehMestre, meu: achado.token.meu === true, camada: achado.camada, editavel: c.ids.length > 0, ligadoAJogador: achado.token.ligacao?.tipo === 'jogador',
      livre: achado.token.livre === true, paginaEncaixa: pagina.grade.encaixar, quantos: c.ids.length || 1, online,
      travado: c.ids.length > 0 && c.ids.every((id) => todosTokens(pagina).some((x) => x.token.id === id && x.token.travado === true)),
      camadaTravada: camadaTravada(pagina, achado.camada),
      temBarras: !!(achado.token.barras.pv || achado.token.barras.pm),
      temImagem: c.ids.some((id) => !!todosTokens(pagina).find((x) => x.token.id === id)?.token.imagem),
      ...ordemPossivel(achado.camada, c.ids),
    });
    // a ameaça lança do próprio token
    const magiasDela = ehMestre ? combate.magiasDoToken(c.tokenId) : [];
    const submenuDela = magiasDela.length ? [{ id: 'grupo:magiaam', rotulo: 'Magia', filhos: magiasDela.map((m) => ({ id: `magiaam:${m.chave}`, rotulo: m.nome })) }] : [];
    return [...itensDeAtaque(c.tokenId), ...submenuDela, ...encurtarMenuToken(agruparItens($configMesa.ordenarAcoes ? ordenarItens(itens) : itens, GRUPOS_TOKEN))];
  });
  /** na pilha da camada, os tokens dados podem subir / descer? */
  function ordemPossivel(camada: CamadaToken, ids: readonly string[]): { podeFrente: boolean; podeTras: boolean } {
    const p = podeReordenar(pagina.objetos[camada], ids);
    return { podeFrente: p.frente, podeTras: p.tras };
  }
  function executarContexto(item: string) {
    const c = ctxAberto;
    ctxAberto = null;
    if (!c) return;
    const ids = c.ids;
    const alvo = c.tokenId ? tokensTodos.find((t) => t.id === c.tokenId) : null;
    const centro = alvo ? { x: alvo.x, y: alvo.y } : c.ponto;
    if (item === 'atacarescolher') return void (combate.alvoEscolhido = c.tokenId);
    if (item.startsWith('magia:')) return lancarMagia(item.slice('magia:'.length), c.tokenId ?? undefined);
    if (item.startsWith('magiaam:')) return lancarComoAmeaca(c.tokenId, item.slice('magiaam:'.length));
    if (item.startsWith('atacar:')) {
      const [, i, ...id] = item.split(':');
      const a = c.tokenId ? atacantesContra(c.tokenId)[Number(i)] : undefined;
      if (a && c.tokenId) combate.atacar(c.tokenId, a.token, id.join(':'));
      return;
    }
    if (item.startsWith('img:') && c.imagemId) return acaoNaImagem(item, c.imagemId);
    if (item === 'mapa:destravarimagem' && c.imagemTravada) {
      const id = c.imagemTravada;
      return editarImagens('Imagem destravada.', [id], (p) => mudarRecorte(p, id, { travado: false }));
    }
    if (item === 'token:imagem') return void transformarEmImagem(ids);
    if (item.startsWith('sel:camada:')) return aplicarToken({ t: 'camada', ids: [...selecionados], para: item.slice('sel:camada:'.length) as CamadaToken });
    switch (item) {
      case 'sel:copiar': return void selecaoArea?.copiar();
      case 'sel:recortar': return selecaoArea?.recortar();
      case 'sel:colar': case 'mapa:colar': return selecaoArea?.colar(c.ponto);
      case 'sel:duplicar': return selecaoArea?.duplicar();
      case 'sel:apagar': return void selecaoArea?.apagar();
      case 'sel:configurar': loteAberto = true; return;
      case 'sel:iniciativa': return iniciativaDeTokens([...selecionados]);
      case 'sel:girar': return aplicarToken({ t: 'girar', ids: [...selecionados], graus: 45 });
      case 'sel:travar': return aplicarToken({ t: 'travar', ids: [...selecionados], travado: !selecionados.every((id) => tokenTravadoPorId(id)) });
      case 'mapa:apagardesenho': if (c.desenhoId) camada?.apagarPorId(c.desenhoId); return;
      case 'mapa:compartilhardesenho': case 'mapa:descompartilhardesenho': if (c.desenhoId) camada?.compartilharIds([c.desenhoId], item === 'mapa:compartilhardesenho'); return;
      case 'mapa:ping': case 'token:ping': return aoPing(c.ponto.x, c.ponto.y, false);
      case 'mapa:centralizar': case 'token:centralizar': vista = centralizarEm(vista, centro, areaL, areaA); return;
      case 'mapa:token': {
        const t = novoToken({ id: novoIdLivre(), ...pontoLivre(1, c.ponto), nome: 'Token' });
        colocar(t, true);
        return pedirNome(t.id);
      }
      case 'mapa:grade': return alternarGrade();
      case 'mapa:separar': return abrirSeparar(c.ponto);
      case 'mapa:encaixar': return editar((p) => ({ ...p, grade: { ...p.grade, encaixar: !p.grade.encaixar } }));
      case 'token:menu': selecionados = [...ids]; return;
      case 'token:ficha': if (alvo) fichaDoToken(alvo); return;
      case 'token:iniciativa': return iniciativaDeTokens(ids);
      case 'token:girar': return aplicarToken({ t: 'girar', ids, graus: 45 });
      case 'token:duplicar': return camadaTokens?.duplicar(ids);
      case 'token:excluir': return camadaTokens?.excluir(ids);
      case 'token:travar': return aplicarToken({ t: 'travar', ids, travado: !ids.every((id) => todosTokens(pagina).some((x) => x.token.id === id && x.token.travado === true)) });
      case 'token:destravarcamada': return editar((p) => travarCamada(p, pg.camadaAtiva, false));
      case 'mapa:travar': return editar((p) => travarCamada(p, pg.camadaAtiva, !camadaTravada(p, pg.camadaAtiva)));
      case 'token:ocultar': return aplicarToken({ t: 'camada', ids, para: 'mestre' });
      case 'token:mostrar': return aplicarToken({ t: 'camada', ids, para: 'tokens' });
      case 'token:livre': {
        const livre = !(alvo?.livre === true);
        for (const id of ids) aplicarToken({ t: 'mudar', id, patch: { livre } });
        return;
      }
    }
    if (item.startsWith('token:ordem:')) return aplicarToken({ t: 'ordem', ids, como: item.slice('token:ordem:'.length) as ComoOrdem });
    if (item.startsWith('mapa:camada:')) return aplicar(definirCamadaAtiva(pg, item.slice('mapa:camada:'.length) as CamadaId));
    if (item.startsWith('token:camada:')) return aplicarToken({ t: 'camada', ids, para: item.slice('token:camada:'.length) as CamadaToken });
  }

  // ---------- camadas: pílula de ferramentas e menu "Camadas e conteúdo" ----------
  const conteudo = $derived(conteudoDaPagina(pagina, ehMestre));
  const camadaAtivaTravada = $derived(camadaTravada(pagina, pg.camadaAtiva));
  const camadaAtivaVisivel = $derived(pg.camadaAtiva !== 'mestre' && pg.camadaAtiva !== 'luz' && pagina.camadas[pg.camadaAtiva].visivel);
  function selecionarTudoDaCamada() {
    if (!camadaDeTokens) return;
    if (camadaAtivaTravada) return avisoLocal('Esta camada está travada: destrave-a para selecionar.');
    if (ferr !== 'selecionar') escolher('selecionar');
    selecionados = pagina.objetos[camadaToken].filter((o) => ehToken(o) && o.travado !== true).map((o) => o.id);
  }
  // ---------- atalhos de teclado da mesa ----------
  /** Y4: Tab esconde/mostra as barras de PV/PM de todos os tokens (só com o foco no mapa/corpo da página; Tab em botões e campos segue navegando) */
  let barrasEscondidas = $state(false);
  /** Y5: porta ao alcance de um token meu (jogador): tecla E abre/fecha; dica visual enquanto estiver perto */
  const meusTokens = $derived(ehMestre ? [] : todosTokens(pagina).map((x) => x.token).filter((t) => t.meu));
  const portaPerto = $derived(!ehMestre && pagina.luz.ativa && meusTokens.length ? portaMaisProxima(pagina.luz, meusTokens, pagina.celulaPx) : null);
  function teclaGlobal(e: KeyboardEvent) {
    if (ehMestre && iniciativaAtual.ativa && !e.defaultPrevented) {
      const el = e.target as HTMLElement | null;
      if (teclaProximoTurno({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey, repeat: e.repeat, emCampo: !!el?.closest?.('input, textarea, select, [contenteditable="true"]') })) {
        e.preventDefault();
        acaoIniciativa('proximo');
        return;
      }
    }
    if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !e.repeat && !e.defaultPrevented && !ehMestre && portaPerto) {
      const el = e.target as HTMLElement | null;
      if (!el?.closest?.('input, textarea, select, [contenteditable="true"]')) {
        e.preventDefault();
        alternarPortaNaMesa(portaPerto.id);
        return;
      }
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !e.defaultPrevented) {
      const el = e.target as HTMLElement | null;
      if (!el || el === document.body || el === mapaEl) {
        e.preventDefault();
        barrasEscondidas = !barrasEscondidas;
        return;
      }
    }
    if (e.key === 'Escape') {
      if (separando || luzTracando) return; // o Esc é do "Separar camada" (cancela a prévia ou sai) e do traço de parede/porta da Luz
      menuAberto = false; painel = null; painelMapa = null; paginasAberto = false; conteudoAberto = false; gavetaArtes = false; subAberta = false;
      return;
    }
    if (!$configMesa.atalhosAvancados || e.defaultPrevented || alinhando || separando) return;
    const el = e.target as HTMLElement | null;
    const a = atalhoAvancado(
      { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey, emCampo: !!el?.closest?.('input, textarea, select, [contenteditable="true"]') },
      ehMestre,
    );
    if (!a) return;
    e.preventDefault();
    switch (a.t) {
      case 'camada': return aplicar(definirCamadaAtiva(pg, a.camada));
      case 'selecionarTudo': return selecionarTudoDaCamada();
      case 'enquadrar': return enquadrarPagina();
      case 'paginas': {
        paginasAberto = !paginasAberto;
        painelMapa = null; conteudoAberto = false; gavetaArtes = false;
      }
    }
  }
  function alternarLista(botao: HTMLElement) {
    ancoraMapa = ancoraBarra(botao);
    botLista = extensaoBotao(botao);
    paginasAberto = false;
    painelMapa = null;
    gavetaArtes = false;
    conteudoAberto = !conteudoAberto;
  }
  /** arrastou um item da lista: leva para a camada e a posição da pilha (objetos travados e camadas travadas não se mexem) */
  function moverNaPilha(id: string, para: CamadaId, pos: PosicaoNaPilha | null) {
    if (!CAMADAS_TOKEN.includes(para as CamadaToken)) return;
    const o = objetoPorId(pagina, id);
    if (!o) return;
    if (camadaTravada(pagina, o.camada) || camadaTravada(pagina, para)) return avisoLocal('A camada está travada: destrave-a para mover itens.');
    editar((p) => colocarNaPilha(p, id, para as CamadaToken, pos));
  }
  /** clique num item da lista: vai para a camada dele, centraliza e (se não estiver travado) seleciona */
  function irParaItem(i: ItemConteudo) {
    if (i.camada !== pg.camadaAtiva) aplicar(definirCamadaAtiva(pg, i.camada));
    if (i.tipo === 'fundo' && pagina.fundo) {
      const f = pagina.fundo;
      vista = centralizarEm(vista, { x: f.x + (f.largura * f.escala) / 2, y: f.y + (f.altura * f.escala) / 2 }, areaL, areaA);
      return;
    }
    const alvo = pagina.objetos[i.camada as CamadaToken]?.find((o) => o.id === i.id);
    if (alvo) vista = centralizarEm(vista, alvo, areaL, areaA);
    if (i.tipo === 'token' && !i.travado) {
      if (ferr !== 'selecionar') escolher('selecionar');
      selecionados = [i.id];
    } else selecionados = [];
  }

  // ping (clique longo): todos veem um círculo pulsante; com Shift o mestre leva a vista dos jogadores até o ponto
  function mostrarPing(x: number, y: number, cor: string) {
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const agora = Date.now();
    pings = [...pings.filter((p) => agora - p.t0 < DURACAO_PING), { id, x, y, t0: agora, cor }];
    setTimeout(() => (pings = pings.filter((p) => p.id !== id)), DURACAO_PING + 100);
  }
  function aoPing(x: number, y: number, puxar: boolean) {
    if (online && rede) rede.pingMapa(pagina.id, x, y, puxar && ehMestre);
    else mostrarPing(x, y, '#f0c24b');
  }
  function receberPing(p: PingRede) {
    if (p.pagina !== pagina.id) return;
    mostrarPing(p.x, p.y, p.papel === 'mestre' ? '#f0c24b' : '#4f8fe0');
    if (p.puxar && papel === 'jogador') vista = centralizarEm(vista, { x: p.x, y: p.y }, areaL, areaA);
  }

  // o mestre recebe os movimentos dos jogadores e os aplica na página dele
  function aoTokensMovidos(paginaId: string, movs: Movimento[]) {
    if (papel !== 'mestre') return;
    aplicar(mudarPagina(pg, paginaId, (p) => aplicarMovimentos(p, movs)));
  }

  // barras e condições dos tokens de jogadores seguem a ficha deles
  $effect(() => {
    if (!ehMestre) return;
    const resumos = new Map<string, NonNullable<JogadorOnline['resumo']>>();
    for (const j of redeSt.jogadores) {
      if (j.papel !== 'jogador' || !j.resumo) continue;
      // condição que o mestre acabou de marcar no token: vale até a ficha do jogador responder
      const pendente = condPendentes.get(j.id);
      const r = pendente && pendente.join() !== j.resumo.condicoes.join() ? { ...j.resumo, condicoes: pendente } : j.resumo;
      resumos.set(j.nome, r);
      resumos.set(`id:${j.id}`, r);
    }
    if (!resumos.size) return;
    const novas = pg.paginas.map((p) => sincronizarJogadores(p, resumos));
    if (novas.some((p, i) => p !== pg.paginas[i])) aplicar({ ...pg, paginas: novas });
  });

  // mestre: quem está com 0 PV ou menos fica marcado como caído no token (a marca vai à rede só com o token)
  $effect(() => {
    if (!ehMestre) return;
    const regra = (t: Token): boolean | undefined => {
      if (t.ligacao?.tipo === 'ameaca') return ameacaDoToken(t, ameacas)?.livroARisca !== false;
      if (t.ligacao?.tipo !== 'jogador') return true;
      const j = jogadorDoToken(t);
      const f = j && (redeSt.fichas[j.id] as Ficha | undefined);
      return f ? f.livroARisca !== false : undefined;
    };
    const novas = pg.paginas.map((p) => marcarCaidos(p, regra));
    if (novas.some((p, i) => p !== pg.paginas[i])) untrack(() => aplicar({ ...pg, paginas: novas }));
  });

  // A4: a ficha é a dona das condições do token de jogador; o painel do token altera a ficha
  let condPendentes = $state.raw(new Map<string, string[]>());
  function condicoesDoJogador(t: Token, condicoes: string[]) {
    const j = jogadorDoToken(t);
    if (!j || !alterarPontosDe(j.id, { condicoes })) {
      const texto = `${t.nome || 'O jogador'} não está conectado: a condição não foi marcada. A ficha é do jogador; marque quando ele voltar.`;
      avisoLocal(texto);
      avisoDiscreto(texto);
      return;
    }
    condPendentes = new Map(condPendentes).set(j.id, condicoes);
    // sem resposta, volta a valer o que a ficha diz
    setTimeout(() => {
      if (condPendentes.get(j.id) !== condicoes) return;
      const m = new Map(condPendentes);
      m.delete(j.id);
      condPendentes = m;
    }, 4000);
  }

  // tokens antigos têm o NOME do jogador como dono: quando o perfil entra, o dono passa a ser o id dele
  $effect(() => {
    if (!ehMestre) return;
    const js = redeSt.jogadores.filter((j) => j.papel === 'jogador').map((j) => ({ id: j.id, nome: j.nome }));
    if (!js.length) return;
    const novas = pg.paginas.map((p) => migrarDonos(p, js));
    if (novas.some((p, i) => p !== pg.paginas[i])) aplicar({ ...pg, paginas: novas });
  });

  // mestre: perfis que já entraram nesta campanha (guardados no PC do mestre) e remoção
  // svelte-ignore state_referenced_locally
  let perfisReg = $state.raw<PerfilRegistrado[]>(papel === 'mestre' ? carregarPerfisMesa(mesaId) : []);
  let onlineAntes: string[] = [];
  $effect(() => {
    if (!ehMestre) return;
    const online = redeSt.jogadores.filter((j) => j.papel === 'jogador');
    const ids = online.map((j) => j.id);
    const saiu = onlineAntes.filter((i) => !ids.includes(i));
    onlineAntes = ids;
    const antes = untrack(() => perfisReg);
    const depois = marcarVisto(registrarPerfis(antes, online), saiu);
    if (depois !== antes) {
      perfisReg = depois;
      salvarPerfisMesa(mesaId, depois);
    }
  });
  // quem trocou de computador volta a entrar; a próxima entrada liga o perfil ao novo
  function esquecerComputador(id: string) {
    if (rede) rede.esquecerIdentidade(id);
    else esquecerIdentidadeGuardada(mesaId, id);
  }
  function removerPerfil(id: string) {
    esquecerComputador(id);
    perfisReg = removerPerfilRegistrado(perfisReg, id);
    salvarPerfisMesa(mesaId, perfisReg);
    // os tokens dele ficam sem dono (só o mestre os move)
    const novas = pg.paginas.map((p) => soltarDono(p, id));
    if (novas.some((p, i) => p !== pg.paginas[i])) aplicar({ ...pg, paginas: novas });
  }

  // jogador: a campanha fica salva neste app ("Campanhas em que jogo") com o que ele via por último
  function guardarCampanhaDoJogador() {
    const c = redeSt.campanha;
    if (papel !== 'jogador' || ehOffline || !c) return;
    const antiga = carregarCampanhasJogo().find((x) => x.campanhaId === c.id);
    const fichaId = campanha.fichaId ?? antiga?.fichaId;
    const cod = codigo || antiga?.codigo;
    registrarCampanhaJogo({
      campanhaId: c.id,
      nome: c.nome,
      endereco: endereco || antiga?.endereco || '',
      ultimaSessao: new Date().toISOString(),
      temSnapshot: antiga?.temSnapshot ?? false,
      ...(c.mestre ? { mestre: c.mestre } : antiga?.mestre ? { mestre: antiga.mestre } : {}),
      ...(cod ? { codigo: cod } : {}),
      ...(fichaId ? { fichaId } : {}),
    });
  }
  function gravarSnapshot() {
    const c = redeSt.campanha;
    if (papel !== 'jogador' || ehOffline || !c) return;
    const s = montarSnapshot(c.nome, redeSt.mapa, redeSt.imagens, new Date(), redeSt.livros.map((l) => l.id));
    if (!s) return; // sem página carregada: mantém o snapshot da sessão anterior
    // sem espaço (imagens grandes): guarda ao menos o mapa sem as imagens
    if (!salvarSnapshotJogo(c.id, s)) salvarSnapshotJogo(c.id, semImagens(s));
    guardarCampanhaDoJogador();
  }
  $effect(() => {
    if (papel !== 'jogador' || ehOffline || !redeSt.campanha) return;
    if (redeSt.status === 'conectado') untrack(guardarCampanhaDoJogador);
    // lê o que entra no snapshot, para regravar (com atraso) quando a página, os tokens ou as imagens mudarem
    void redeSt.mapa;
    void redeSt.imagens;
    const t = setTimeout(gravarSnapshot, 3000);
    return () => clearTimeout(t);
  });
  // ao sair da mesa (ou fechar a janela), grava o que estava carregado nesse instante
  onMount(() => () => gravarSnapshot());

  // PV/PM de token ligado a jogador vão para a ficha dele
  function pontosDoToken(t: Token, alvo: 'pv' | 'pm', valor: number) {
    if (!ehMestre) return pontosDoMeuToken(t, alvo, valor);
    if (t.ligacao?.tipo !== 'jogador') return;
    const j = jogadorDoToken(t);
    if (!j || !alterarPontosDe(j.id, alvo === 'pv' ? { pv: valor } : { pm: valor })) avisoLocal('Não foi possível alterar: o jogador não está conectado.');
  }
  /** Y13: o jogador altera o PV/PM do token dele; o valor vai para a ficha (o resumo segue ao mestre, que atualiza a barra). Token de outro: nada. */
  function pontosDoMeuToken(t: Token, alvo: 'pv' | 'pm', valor: number) {
    if (t.meu !== true) return;
    const v = vinculada;
    if (!v) return avisoLocal('Vincule uma ficha ao seu personagem para alterar PV e PM.');
    const d = calcular(v.ficha, catalogo);
    onalterarficha?.(v.id, aplicarPontos(v.ficha, alvo === 'pv' ? { pv: valor } : { pm: valor }, d.pvMax.total, d.pmMax.total));
  }
  /** a barra do token do próprio jogador, lida da ficha local (o valor da página só volta depois de ir ao mestre e voltar) */
  function pontosLocaisDoToken(t: Token): Token {
    const v = vinculada;
    if (ehMestre || t.meu !== true || !v || (!t.barras.pv && !t.barras.pm)) return t;
    const d = calcular(v.ficha, catalogo);
    return {
      ...t,
      barras: {
        ...t.barras,
        ...(t.barras.pv ? { pv: { v: v.ficha.pvAtual ?? d.pvMax.total, max: d.pvMax.total } } : {}),
        ...(t.barras.pm ? { pm: { v: v.ficha.pmAtual ?? d.pmMax.total, max: d.pmMax.total } } : {}),
      },
    };
  }
  let abrirFicha = $state<{ jogadorId: string; n: number } | null>(null);
  function fichaDoToken(t: Token) {
    if (t.ligacao?.tipo !== 'jogador') return;
    const j = jogadorDoToken(t);
    if (!j) return avisoLocal('O jogador não está conectado.');
    abrirFicha = { jogadorId: j.id, n: (abrirFicha?.n ?? 0) + 1 };
    aba = 'jogadores';
  }

  // ---------- submenu do token: atalhos que abrem o painel lateral ----------
  /** token cujo submenu foi aberto por clique no mapa (qualquer camada ou ferramenta) */
  let menuTokenId = $state<string | null>(null);
  let focoToken = $state<{ secao: SecaoToken; n: number } | null>(null);
  let chatPreenchido = $state<{ texto: string; n: number } | null>(null);
  let focoAmeaca = $state<{ id: string; n: number } | null>(null);
  // a ameaça (e a aba dela) que estava aberta: rolar leva ao Chat e, voltando, ela continua lá
  let memoriaAmeacas = $state<MemoriaAmeacas>({ id: null, aba: 'ataques', pedido: 0 });
  // fichas de ameaça fora da lateral: em janelas sobre o mapa...
  let soltas = $state<{ id: string; vaga: number; z: number; memoria: MemoriaAmeacas }[]>([]);
  const soltasVivas = $derived(ehMestre ? soltas.filter((s) => ameacas.some((a) => a.id === s.id)) : []);
  function paraFrente(id: string): boolean {
    const s = soltas.find((x) => x.id === id);
    if (!s) return false;
    s.z = Math.max(...soltas.map((x) => x.z)) + 1;
    return true;
  }
  function soltarAmeaca(id: string, ponto?: { x: number; y: number }) {
    if (paraFrente(id)) return;
    let vaga = 1;
    while (soltas.some((s) => s.vaga === vaga)) vaga++;
    if (ponto && mapaEl) {
      const c = mapaEl.getBoundingClientRect();
      const antes = carregarJanela(nomeUsuario, `ameaca-${vaga}`);
      salvarJanela(nomeUsuario, `ameaca-${vaga}`, { l: antes?.l ?? 380, a: antes?.a ?? 560, x: ponto.x - c.left - 60, y: ponto.y - c.top - 14 });
    }
    soltas = [...soltas, { id, vaga, z: Math.max(0, ...soltas.map((x) => x.z)) + 1, memoria: { id, aba: 'ataques', pedido: 0 } }];
    if (memoriaAmeacas.id === id) memoriaAmeacas.id = null;
  }
  // ...e em janelas do Windows, que pedem os dados e devolvem os cliques por um canal
  let emJanela = $state<string[]>([]);
  let canalAmeaca: BroadcastChannel | null = null;
  const ultimoEstado = new Map<string, string>();
  async function janelaDaAmeaca(id: string) {
    const a = ameacas.find((x) => x.id === id);
    if (!a) return;
    try {
      await abrirOuFocarJanelaAmeaca(id, `${a.dados.nome} — Wayfarer`);
      soltas = soltas.filter((s) => s.id !== id);
      if (memoriaAmeacas.id === id) memoriaAmeacas.id = null;
    } catch (e) {
      avisoLocal(`Não foi possível abrir a janela: ${e instanceof Error ? e.message : e}`);
    }
  }
  function daJanelaDaAmeaca(r: RecadoAmeaca) {
    if (r.tipo === 'ola') {
      ultimoEstado.delete(r.id);
      emJanela = [...emJanela.filter((x) => x !== r.id), r.id];
    } else if (r.tipo === 'tchau') emJanela = emJanela.filter((x) => x !== r.id);
    else if (r.tipo === 'acao') {
      const a = ameacas.find((x) => x.id === r.id);
      if (!a) return;
      const x = r.args as never[];
      if (r.acao === 'mudar') mudarAmeacas(editarAmeaca(ameacas, x[0]));
      else if (r.acao === 'colocar') colocarAmeaca(a);
      else if (r.acao === 'ataque') atacarComoAmeaca(a, x[0], x[1], x[2] ?? undefined);
      else if (r.acao === 'teste') rolarTesteAmeaca(a, x[0], x[1], x[2], x[3] ?? undefined);
      else if (r.acao === 'dano') rolarDanoAmeaca(a, x[0], x[1]);
      else if (r.acao === 'imagem') void pedirImagemToken({ tipo: 'ameaca', id: a.id });
      else if (r.acao === 'mensagem') mensagemDaAmeaca(a, x[0], x[1]);
      else if (r.acao === 'lancar') abrirMagiaDaAmeaca(a.id, x[0], x[1] ?? tokenPadraoDaAmeaca(a.id), x[2]);
      if (PEDE_A_MESA.has(r.acao) && noTauri()) void import('@tauri-apps/api/window').then((w) => w.getCurrentWindow().setFocus()).catch(() => {});
    }
  }
  onMount(() => {
    if (!ehMestre || typeof BroadcastChannel === 'undefined') return;
    const canal = (canalAmeaca = new BroadcastChannel(CANAL_AMEACA));
    canal.onmessage = (e: MessageEvent<RecadoAmeaca>) => daJanelaDaAmeaca(e.data);
    // janelas que já estavam abertas se apresentam de novo
    canal.postMessage({ tipo: 'mesa', id: '' } satisfies RecadoAmeaca);
    const sair = () => {
      for (const id of emJanela) canal.postMessage({ tipo: 'fim', id } satisfies RecadoAmeaca);
    };
    window.addEventListener('pagehide', sair);
    return () => {
      window.removeEventListener('pagehide', sair);
      sair();
      canal.close();
      canalAmeaca = null;
    };
  });
  $effect(() => {
    for (const id of emJanela) {
      const a = ameacas.find((x) => x.id === id);
      if (!a) {
        canalAmeaca?.postMessage({ tipo: 'fim', id } satisfies RecadoAmeaca);
        continue;
      }
      const estado = simples({ mesaId, ameaca: a, url: urlDaAmeaca(a), tokens: tokensDaAmeaca(id).map((t) => ({ id: t.id, nome: t.nome, condicoes: t.condicoes })), padrao: tokenPadraoDaAmeaca(id) });
      const texto = JSON.stringify(estado);
      if (ultimoEstado.get(id) === texto) continue;
      ultimoEstado.set(id, texto);
      canalAmeaca?.postMessage({ tipo: 'estado', id, estado } satisfies RecadoAmeaca);
    }
  });
  function mensagemDaAmeaca(a: AmeacaMestre, t: { titulo: string; texto: string }, oculto: boolean) {
    const m = mensagemTexto(a.dados.nome, mensagemDoChat(t));
    empurrar(oculto ? ({ ...m, visibilidade: 'mestre' } as Mensagem) : m);
    aba = 'chat';
  }
  /** o token que a aba Token mostra: o do submenu aberto, ou o único selecionado do mestre */
  const tokenDoMenu = $derived(
    (menuTokenId ? tokensTodos.find((t) => t.id === menuTokenId) : ehMestre && selecionados.length === 1 ? tokensTodos.find((t) => t.id === selecionados[0]) : null) ?? null,
  );
  const racasVisao = racasComVisao(catalogo.racas);
  /** o que o submenu oferece a quem clicou: o jogador só tem ações de leitura e as do token dele */
  function atalhosDoToken(t: Token): Atalho[] {
    const l: Atalho[] = [];
    if (ehMestre ? t.ligacao?.tipo === 'jogador' || t.ligacao?.tipo === 'ameaca' : t.meu === true) l.push('ficha');
    if (ehMestre) l.push('iniciativa');
    l.push('condicoes', 'pv');
    if (ehMestre || t.meu) l.push('rolar');
    if (ehMestre ? !!t.dono && redeSt.jogadores.some((j) => j.id === t.dono && j.papel === 'jogador') : true) l.push('sussurrar');
    l.push('luz');
    if (ehMestre) l.push('notas');
    return l;
  }
  function aoAtalho(a: Atalho, t: Token) {
    menuTokenId = t.id;
    const n = (focoToken?.n ?? 0) + (chatPreenchido?.n ?? 0) + (focoAmeaca?.n ?? 0) + 1;
    if (a === 'ficha') {
      if (!ehMestre) aba = 'diario';
      else if (t.ligacao?.tipo === 'ameaca' && paraFrente(t.ligacao.id)) {
        /* a ficha já está solta sobre o mapa */
      } else if (t.ligacao?.tipo === 'ameaca') {
        focoAmeaca = { id: t.ligacao.id, n };
        aba = 'ameacas';
      } else fichaDoToken(t);
    } else if (a === 'iniciativa') iniciativaDeTokens([t.id]);
    else if (a === 'sussurrar') {
      // o jogador sussurra ao mestre; o mestre, ao dono do token
      const dono = ehMestre ? redeSt.jogadores.find((j) => j.id === t.dono && j.papel === 'jogador') : null;
      if (ehMestre && !dono) avisoLocal('O dono desse token não está conectado.');
      else escolherDestino(dono ? { id: dono.id, nome: dono.nome } : { id: '', nome: 'Mestre' });
      chatPreenchido = { texto: '', n };
      if (chatFlutuante) chatMin = false;
    else aba = 'chat';
    } else {
      focoToken = { secao: a, n };
      aba = 'token';
    }
  }
  function acoesDeRolar(t: Token | null): AcaoRolar[] {
    if (!t) return [];
    const lig = t.ligacao;
    const am = lig?.tipo === 'ameaca' ? ameacas.find((a) => a.id === lig.id) : null;
    const acoes: AcaoRolar[] = [];
    if (am) {
      // os números já com as condições deste token
      const conta = contaDaAmeaca(am, t.condicoes, catalogo);
      for (const at of ataquesRolaveis(am.dados)) acoes.push({ rotulo: `${at.nome} ${conta.ataque(at, at.alcance === 'distancia').ataque.bonus}`, fazer: () => atacarComoAmeaca(am, at, false, t.id) });
      const testes = [['Percepção', am.dados.percepcao], ['Fortitude', am.dados.fortitude], ['Reflexos', am.dados.reflexos], ['Vontade', am.dados.vontade], ...am.dados.pericias.map((p) => [p.nome, p.bonus] as const)] as const;
      for (const [titulo, base] of testes) {
        const r = conta.teste(titulo, base);
        acoes.push({ rotulo: `${titulo} ${r.bonus}`, fazer: () => rolarTesteAmeaca(am, titulo, r.bonus, false, r.nota) });
      }
      for (const at of am.dados.atributos) {
        const id = at.sigla.toLowerCase() as AtributoId;
        const r = conta.testeAtributo(id, at.valor);
        acoes.push({ rotulo: `${NOME_ATRIBUTO[id]} ${r.bonus}`, fazer: () => rolarTesteAmeaca(am, `Teste de ${NOME_ATRIBUTO[id]}`, r.bonus, false, r.nota) });
      }
    }
    acoes.push({
      rotulo: '1d20',
      fazer: () => {
        empurrar(mensagemDeExpressao(am ? am.dados.nome : ehMestre ? t.nome : como, '1d20'));
        aba = 'chat';
      },
    });
    return acoes;
  }
  const fontesDoTokenMenu = $derived(tokenDoMenu ? pagina.luz.fontes.filter((f) => f.tokenId === tokenDoMenu.id) : []);
  // a página mudou ou o token saiu: a aba Token se desfaz sozinha
  $effect(() => {
    if (aba === 'token' && !tokenDoMenu) aba = 'chat';
  });

  // iniciativa ligada aos tokens
  function iniciativaDeTokens(ids: string[]) {
    if (!iniLocalAtiva && (!online || !rede)) return avisoLocal('Sem conexão com a mesa.');
    let jogadores = 0;
    for (const id of ids) {
      const t = tokensTodos.find((x) => x.id === id);
      if (!t) continue;
      if (t.ligacao?.tipo === 'jogador') {
        jogadores++;
        continue;
      }
      const lig = t.ligacao;
      const am = lig?.tipo === 'ameaca' ? ameacas.find((a) => a.id === lig.id) : null;
      const r = am ? rolarIniciativaDaAmeacaCompleta(contaDaAmeaca(am, t.condicoes, catalogo).dados) : { valor: Math.floor(Math.random() * 20) + 1, bonus: 0 };
      acaoIniciativa('adicionar', { nome: t.nome, valor: r.valor, bonus: r.bonus, token: t.id });
    }
    if (jogadores) avisoDiscreto('Tokens de jogadores entram na iniciativa quando o próprio jogador rola ou informa a dele.');
    iniciativaAberta = true;
  }
  // Y9: pedido de iniciativa, rolar ameaças, barra de turno
  const aguardando = $derived(faltamResponder(iniciativaAtual, redeSt.jogadores));
  const ameacasPendentes = $derived(rolarAmeacasDosTokens(tokensTodos, ameacas, iniciativaAtual).length);
  function rolarAmeacasNoCombate() {
    const lista = rolarAmeacasDosTokens(tokensTodos, ameacas, iniciativaAtual, Math.random, catalogo);
    for (const r of lista) acaoIniciativa('adicionar', { nome: r.nome, valor: r.valor, bonus: r.bonus, token: r.token });
    if (lista.length) avisoDiscreto(`Iniciativa rolada para ${lista.length} ${lista.length === 1 ? 'ameaça' : 'ameaças'}.`);
  }
  let pedidoFechado = $state(false);
  const mostrarPedido = $derived(!ehMestre && !!rede && devoRolarIniciativa(iniciativaAtual, redeSt.meuId));
  $effect(() => {
    if (!iniciativaAtual.pedindo) pedidoFechado = false;
  });
  const entradaDaVez = $derived(iniciativaAtual.ativa ? (iniciativaAtual.entradas[iniciativaAtual.turno] ?? null) : null);
  /** há barra de turno (também quando a vez é de quem o jogador não vê) */
  const temTurno = $derived(iniciativaAtual.ativa && (!!entradaDaVez || iniciativaAtual.vezOculta === true) && (ehMestre || !!rede));
  const vezDesconectada = $derived(online && !!entradaDaVez?.dono && !redeSt.jogadores.some((j) => j.id === entradaDaVez.dono));
  const daVez = $derived(tokensDaVez(entradaDaVez, redeSt.jogadores, tokensTodos, redeSt.meuId));
  function centralizarNaVez() {
    const t = tokensTodos.find((x) => daVez.includes(x.id));
    if (t) vista = centralizarEm(vista, t, areaL, areaA);
  }
  let ultimaVez = '';
  $effect(() => {
    const chave = `${daVez.join(',')}:${iniciativaAtual.rodada}:${iniciativaAtual.turno}`;
    if (!ehMestre || !daVez.length || chave === ultimaVez) return;
    ultimaVez = chave;
    // o mapa só se mexe se o token da vez estiver fora da tela
    untrack(() => {
      const t = tokensTodos.find((x) => daVez.includes(x.id));
      if (!t) return;
      const x = t.x * vista.zoom + vista.x;
      const y = t.y * vista.zoom + vista.y;
      const m = (t.celulas * pagina.celulaPx * vista.zoom) / 2;
      if (x - m < 0 || y - m < 0 || x + m > areaL || y + m > areaA) centralizarNaVez();
    });
  });

  // ---------- Em Chamas: no início do turno, a mesa oferece ao mestre rolar e aplicar o 1d6 ----------
  /** quem começou este turno em chamas e ainda não teve resposta */
  let chamasDoTurno = $state.raw<{ turno: string; ids: string[] }>({ turno: '', ids: [] });
  $effect(() => {
    const ids = daVez.join(',');
    const turno = ehMestre && iniciativaAtual.ativa && entradaDaVez && ids ? `${iniciativaAtual.rodada}:${entradaDaVez.id}:${ids}` : '';
    untrack(() => {
      if (turno === chamasDoTurno.turno) return;
      chamasDoTurno = { turno, ids: turno ? tokensTodos.filter((t) => daVez.includes(t.id) && t.condicoes.includes(EM_CHAMAS)).map((t) => t.id) : [] };
    });
  });
  // apagaram o fogo antes de responder: o aviso some
  const queimando = $derived(chamasDoTurno.ids.flatMap((id) => tokensTodos.find((t) => t.id === id && t.condicoes.includes(EM_CHAMAS)) ?? []));
  function responderChamas(t: Token, aplicar: boolean) {
    if (aplicar && !combate.queimar(t.id, t.nome || 'Criatura')) return avisoLocal('Não foi possível ler a ficha deste token.');
    chamasDoTurno = { ...chamasDoTurno, ids: chamasDoTurno.ids.filter((id) => id !== t.id) };
  }

  // ---------- caídos (0 PV ou menos) ----------
  /** ataque de quem está caído: avisa e pergunta, sem proibir */
  const confirmarCaido = (nome: string) => confirmar({ titulo: 'Atacante caído', texto: `${nome} está com 0 PV ou menos. Atacar mesmo assim?`, confirmar: 'Atacar assim mesmo' });
  /** tokens desta tela marcados como caídos */
  const tokensDaTela = $derived(ehMestre && verComo === null ? tokensTodos : todosTokens(paginaVista).map((x) => x.token));
  // aviso no chat, uma vez por queda, só para quem vê o token nesta tela
  const caidosVistos = new Map<string, boolean>();
  $effect(() => {
    const lista = tokensDaTela;
    untrack(() => {
      for (const t of lista) {
        const caiu = t.caido === true;
        if (caidosVistos.get(t.id) === false && caiu) avisoLocal(`${t.nome && (ehMestre || t.mostrarNome) ? t.nome : 'Uma criatura'} caiu (0 PV ou menos).`);
        caidosVistos.set(t.id, caiu);
      }
    });
  });
  /** entradas da iniciativa cujo token (visto nesta tela) está caído */
  const entradasCaidas = $derived(
    new Set(
      iniciativaAtual.entradas
        .filter((e) => {
          const ids = tokensDaVez(e, redeSt.jogadores, tokensDaTela, redeSt.meuId);
          return ids.length > 0 && ids.every((id) => tokensDaTela.find((t) => t.id === id)?.caido === true);
        })
        .map((e) => e.id),
    ),
  );
  /** mestre: todo um lado da iniciativa caiu (ameaças = entradas sem dono; personagens = com dono) */
  const ladoCaido = $derived.by(() => {
    if (!ehMestre || !iniciativaAtual.ativa) return null;
    const cai = (l: typeof iniciativaAtual.entradas) => l.length > 0 && l.every((e) => entradasCaidas.has(e.id));
    if (cai(iniciativaAtual.entradas.filter((e) => !e.dono))) return 'ameacas';
    if (cai(iniciativaAtual.entradas.filter((e) => !!e.dono))) return 'jogadores';
    return null;
  });
  let ladoDispensado = $state<string | null>(null);
  $effect(() => {
    if (ladoCaido === null) ladoDispensado = null;
  });

  // jogador, na vez dele e sangrando: teste de Constituição (uma vez por turno)
  const minhaQueda = $derived.by(() => {
    if (ehMestre || !vinculada || !iniciativaAtual.ativa) return null;
    const f = vinculada.ficha;
    const max = calcular(f, catalogo).pvMax.total;
    if (!fichaCaida(f, max)) return null;
    return { morto: estadoPv(f.pvAtual ?? max, max) === 'morto', testar: precisaEstabilizar(f, max), pv: f.pvAtual ?? max };
  });
  let testeFeito = $state('');
  let testeTexto = $state('');
  const turnoAtual = $derived(entradaDaVez ? `${iniciativaAtual.rodada}:${entradaDaVez.id}` : '');
  function testarConstituicao() {
    const v = vinculada;
    if (!v) return;
    const r = testarEstabilizar(v.ficha, catalogo);
    testeFeito = turnoAtual;
    testeTexto = r.passou ? 'Passou: estabilizou. Continua inconsciente.' : `Falhou: perdeu ${r.perda!.total} PV.`;
    empurrar(mensagemRolagem(como, `Constituição (CD ${CD_ESTABILIZAR})`, r.teste));
    if (r.perda) empurrar(mensagemRolagem(como, 'Sangramento (PV perdidos)', r.perda));
    gastarNoTeste(r.ficha, calcular(v.ficha, catalogo), 'atributo:con', 'Constituição');
    onalterarficha?.(v.id, r.ficha);
  }
  $effect(() => {
    void turnoAtual;
    testeTexto = '';
  });

  // ---------- combate ----------
  let camadaAnimacoes: ReturnType<typeof CamadaAnimacoes> | undefined = $state();
  const combate = new ControleCombate({
    // svelte-ignore state_referenced_locally
    mesaId,
    ehMestre,
    paginas: () => pg,
    aplicarPaginas: (p) => aplicar(p),
    pagina: () => pagina,
    paginaVista: () => paginaVista,
    ameacas: () => ameacas,
    redeSt: () => redeSt,
    // lida do disco: a ficha pode ter mudado em janela separada
    ficha: () => (vinculada ? (carregarFichas().find((s) => s.id === vinculada!.id)?.ficha ?? vinculada.ficha) : null),
    salvarFicha: (f) => vinculada && onalterarficha?.(vinculada.id, f),
    jogadorDoToken: (t) => jogadorDoToken(t),
    daVez: () => daVez,
    selecionados: () => selecionados,
    emCombate: (paginaId, token) => {
      const p = pg.paginas.find((x) => x.id === paginaId);
      if (!p || !iniciativaAtual.ativa) return false;
      const tokens = todosTokens(p).map((x) => x.token);
      return iniciativaAtual.entradas.some((e) => tokensDaVez(e, redeSt.jogadores, tokens, redeSt.meuId).includes(token));
    },
    confirmarCaido,
    cartaoLocal: (m) => {
      localMsgs = limitarMensagens(localMsgs.some((x) => x.id === m.id) ? localMsgs.map((x) => (x.id === m.id ? m : x)) : [...localMsgs, m]);
      salvarChat(mesaId, localMsgs);
    },
    // espera a tela ter o que chegou junto (posição dos tokens)
    animar: (c) => void tick().then(() => camadaAnimacoes?.tocar(c)),
    aviso: (t) => avisoDiscreto(t),
  });
  /** a conexão para a qual os motores foram criados (undefined = ainda nenhum) */
  let combateLigadoA: ClienteRede | null | undefined;
  $effect(() => {
    const r = rede;
    if (r === combateLigadoA) return;
    combateLigadoA = r;
    untrack(() => combate.ligar(r));
  });
  onMount(() => () => combate.desligar());

  // ---------- menu FX (efeitos só visuais) ----------
  let camadaFx: ReturnType<typeof CamadaFx> | undefined = $state();
  const fx = new ControleFx({
    // svelte-ignore state_referenced_locally
    ehMestre,
    redeSt: () => redeSt,
    pagina: () => pagina,
    tocar: (f) => camadaFx?.tocar(f),
    aviso: (t) => avisoDiscreto(t),
  });
  let fxLigadoA: ClienteRede | null | undefined;
  $effect(() => {
    const r = rede;
    if (r === fxLigadoA) return;
    fxLigadoA = r;
    untrack(() => fx.ligar(r));
  });
  onMount(() => () => fx.desligar());
  const mirandoFx = $derived(ferr === 'fx' && painel === 'fx' && !combate.mira && !combate.lancando);
  const mirandoMagia = $derived(combate.lancando?.etapa === 'mirar');
  // o efeito só fica armado com o painel aberto; a mira do ataque fecha o painel
  $effect(() => {
    const solto = ferr === 'fx' && painel !== 'fx';
    const atacando = (!!combate.mira || !!combate.lancando) && painel === 'fx';
    untrack(() => {
      if (solto) ferr = 'selecionar';
      if (atacando) painel = null;
    });
  });
  // a opção do mestre vale no servidor (que começa liberado a cada mesa aberta)
  $effect(() => {
    if (ehMestre && rede && redeSt.status === 'conectado' && redeSt.fxJogadores !== $configMesa.fxJogadores) rede.permitirFx($configMesa.fxJogadores);
  });
  // sem rede, os contínuos somem ao trocar de página (com rede, quem apaga é o servidor)
  let paginaFx = '';
  $effect(() => {
    const id = pg.atualId;
    untrack(() => {
      if (paginaFx && id !== paginaFx) fx.limparLocais();
      paginaFx = id;
    });
  });
  const resolvendoAMao = $derived(ehMestre ? combate.acaoResolvendo() : null);
  const combateNoChat = ehMestre ? { podeDesfazer: (id: string) => combate.podeDesfazer(id), naFila: (id: string) => combate.naFila(id), desfazer: (id: string) => combate.desfazer(id), podeResolver: (id: string) => combate.podeResolver(id), resolver: (id: string, dado?: DadoNoTexto) => combate.resolver(id, dado), podeEncerrar: (id: string) => combate.podeEncerrar(id), encerrar: (id: string) => combate.encerrar(id) } : undefined;
  // mestre sem rede: o fim do combate é o da iniciativa local
  let iniLocalAntes = false;
  $effect(() => {
    const ativa = iniLocal.ativa;
    untrack(() => {
      if (iniLocalAntes && !ativa) combate.encerrarCombate();
      iniLocalAntes = ativa;
    });
  });
  // quem o mestre tinha selecionado continua sendo o atacante depois de clicar no alvo
  $effect(() => {
    const ids = selecionados;
    untrack(() => {
      if (!ehMestre || ids.length !== 1) return;
      const t = tokensTodos.find((x) => x.id === ids[0]);
      if (t && ameacaDoToken(t, ameacas) && combate.lembrados[0] !== t.id) combate.lembrados = [t.id, ...combate.lembrados.filter((x) => x !== t.id)].slice(0, 2);
    });
  });
  // mira: troca de página ou atacante apagado cancela
  // (pelo id: a página muda de objeto a cada PV ou token mexido, e isso não pode cancelar a mira)
  const idDaPagina = $derived(paginaVista.id);
  $effect(() => {
    void idDaPagina;
    untrack(() => combate.cancelarMira());
  });
  function entrarNaMira(atacante: string | null, opcao: string, oculto = false, ameacaId?: string) {
    menuTokenId = null;
    ctxAberto = null;
    combate.mirar(atacante, opcao, oculto, ameacaId);
  }
  function usarItem(item: string, magia: string) {
    if (!combate.podeConjurar()) return void avisoDiscreto('Conecte-se à mesa para usar itens nela.');
    menuTokenId = null;
    ctxAberto = null;
    ferr = 'selecionar';
    void combate.abrirItem(item, magia);
  }
  function lancarMagia(id: string, alvo?: string) {
    if (!combate.podeConjurar()) return void avisoDiscreto('Conecte-se à mesa para lançar magias.');
    menuTokenId = null;
    ctxAberto = null;
    ferr = 'selecionar';
    void combate.abrirMagia(id, alvo);
  }
  /** as magias da ficha que têm automação (botão direito, ficha resumida) */
  const magiasNaMesa = $derived(ehMestre ? [] : combate.magiasDaFicha());
  const idsLancaveis = $derived(new Set(magiasNaMesa.map((m) => m.id)));
  function lancarComoAmeaca(tokenId: string | null, chave: string) {
    const t = tokensTodos.find((x) => x.id === tokenId);
    const am = t && ameacaDoToken(t, ameacas);
    if (t && am) abrirMagiaDaAmeaca(am.id, chave, t.id);
  }
  function abrirMagiaDaAmeaca(ameacaId: string, chave: string, tokenId: string | null, oculto = false) {
    painel = null;
    menuTokenId = null;
    ctxAberto = null;
    ferr = 'selecionar';
    void combate.abrirMagiaDaAmeaca(ameacaId, chave, tokenId, oculto);
  }
  function mirarComFicha(chave: string) {
    entrarNaMira(tokensTodos.find((t) => t.meu === true)?.id ?? null, chave);
  }
  /** quem pode atacar este token (vazio = não é um alvo) */
  function atacantesContra(alvoId: string): Atacante[] {
    const l = combate.atacantes(alvoId);
    return l.length && combate.alvos(l[0].token).some((t) => t.id === alvoId) ? l : [];
  }
  function itensDeAtaque(alvoId: string) {
    const l = atacantesContra(alvoId);
    // jogador: as magias vão junto dos ataques no inimigo; em si mesmo e nos aliados, num menu próprio
    const alvo = tokensTodos.find((t) => t.id === alvoId);
    const inimigo = !!alvo && !alvo.meu && !alvo.aliado && !alvo.dono;
    const magias = magiasNaMesa.map((m) => ({ id: `magia:${m.id}`, rotulo: inimigo ? `Magia: ${m.nome}` : m.nome }));
    const submenuMagia = magias.length && (!inimigo || !l.length) ? [{ id: 'grupo:magia', rotulo: 'Magia', filhos: magias }] : [];
    if (!l.length) return submenuMagia;
    // muitos atacantes possíveis: escolhe no painel em vez de um submenu enorme
    if (l.length > 3) return [{ id: 'atacarescolher', rotulo: 'Atacar...' }];
    const ataques = l.flatMap((a, i) => a.opcoes.map((o) => ({ id: `atacar:${i}:${o.id}`, rotulo: l.length > 1 ? `${a.nome}: ${o.rotulo}` : o.rotulo })));
    return [{ id: 'grupo:atacar', rotulo: 'Atacar', filhos: inimigo ? [...ataques, ...magias] : ataques }, ...submenuMagia];
  }
  // duplo clique no alvo: o painel lateral mostra os ataques (porta sob um token: o clique é do token)
  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    const duplo = (e: MouseEvent) => {
      if (ferr !== 'selecionar' || combate.mira || mirandoMagia || (e.target as HTMLElement).closest('.flutua, .mira-camada, .fx-camada') || (ehMestre && pg.camadaAtiva === 'luz')) return;
      const r = el.getBoundingClientRect();
      const hit = tokenNoPonto(paginaVista === pagina ? tokensTodos : todosTokens(paginaVista).map((x) => x.token), { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom }, pagina.celulaPx);
      if (!hit || !atacantesContra(hit.id).length) return;
      menuTokenId = null;
      combate.alvoEscolhido = hit.id;
    };
    el.addEventListener('dblclick', duplo);
    return () => el.removeEventListener('dblclick', duplo);
  });
  const nomeAlvoEscolhido = $derived.by(() => {
    const t = tokensTodos.find((x) => x.id === combate.alvoEscolhido);
    return t && (ehMestre || t.mostrarNome) && t.nome ? t.nome : 'o alvo';
  });
  // na vez de quem joga, o painel abre a ficha dele (mestre: a da ameaça da vez)
  const minhaVez = $derived(!ehMestre && !!rede && !!entradaDaVez && entradaDaVez.dono === redeSt.meuId);
  let turnoVisto = '';
  $effect(() => {
    const e = entradaDaVez;
    const chave = e ? `${iniciativaAtual.rodada}:${e.id}` : '';
    if (chave === turnoVisto) return;
    turnoVisto = chave;
    untrack(() => {
      combate.lembrados = [];
      if (!e || !$configMesa.fichaNaVez || combate.mira || combate.lancando) return;
      const foco = typeof document === 'undefined' ? null : (document.activeElement as (HTMLElement & { value?: string }) | null);
      if (!podeTrocarPainel(foco && { tagName: foco.tagName, isContentEditable: foco.isContentEditable, value: foco.value, chat: !!foco.closest('.chat .entrada') })) return;
      if (!ehMestre) {
        if (e.dono && e.dono === redeSt.meuId) aba = 'diario';
        return;
      }
      const t = e.token ? tokensTodos.find((x) => x.id === e.token) : undefined;
      const am = t && ameacaDoToken(t, ameacas);
      if (am && !paraFrente(am.id) && !emJanela.includes(am.id)) {
        focoAmeaca = { id: am.id, n: (focoAmeaca?.n ?? 0) + 1 };
        aba = 'ameacas';
      }
    });
  });

  // ataques das ameaças: com a ameaça no mapa entram na mira; fora dele, a rolagem de sempre
  type AtaqueDeAmeaca = Parameters<typeof mensagensDoAtaque>[1];
  const tokensDaAmeaca = (id: string) => tokensTodos.filter((t) => ameacaDoToken(t, ameacas)?.id === id);
  /** com mais de um token da ameaça: o lembrado, o da vez ou o primeiro */
  function tokenPadraoDaAmeaca(ameacaId: string): string | null {
    const dela = tokensDaAmeaca(ameacaId);
    return [...combate.lembrados, ...daVez].find((x) => dela.some((t) => t.id === x)) ?? dela[0]?.id ?? null;
  }
  function atacarComoAmeaca(a: AmeacaMestre, at: AtaqueDeAmeaca, oculto: boolean, tokenId?: string) {
    // o menu do lado da lateral começa por esse token (dá para trocar nele)
    const id = tokenId ?? tokenPadraoDaAmeaca(a.id);
    entrarNaMira(id, idAtaqueAmeaca(at.nome, a.dados.aDistancia.some((x) => x.nome === at.nome && x.texto === at.texto)), oculto, a.id);
  }
  const ameacaAtacando = $derived(ehMestre && combate.mira?.ameacaId ? (ameacas.find((a) => a.id === combate.mira!.ameacaId) ?? null) : null);
  function rolarDoMenu(atacante: string | null, opcao: string, oculto: boolean) {
    if (atacante) return rolarSemAlvo({ token: atacante, nome: '', opcoes: [] }, opcao, oculto);
    const at = ameacaAtacando && ataqueRolavelPorId(ameacaAtacando, opcao);
    if (ameacaAtacando && at) rolarAtaqueAmeaca(ameacaAtacando, at, oculto);
  }
  function rolarSemAlvo(atacante: Atacante, opcao: string, oculto: boolean) {
    if (!ehMestre) {
      const p = vinculada && calcular(vinculada.ficha, catalogo).ataques.find((x) => x.chave === opcao);
      if (p) rolarAtaqueNoChat(p);
      return;
    }
    const t = tokensTodos.find((x) => x.id === atacante.token);
    const am = t && ameacaDoToken(t, ameacas);
    const at = am && ataqueRolavelPorId(am, opcao);
    if (!t || !am || !at) return;
    if (t.caido) void confirmarCaido(t.nome || am.dados.nome).then((ok) => ok && rolarAtaqueAmeaca(am, at, oculto, t));
    else rolarAtaqueAmeaca(am, at, oculto, t);
  }

  // rolagens das ameaças vão para o chat (abertas ou só para o mestre)
  function rolarAtaqueAmeaca(a: AmeacaMestre, at: AtaqueDeAmeaca, oculto: boolean, token?: Token) {
    const aDistancia = a.dados.aDistancia.some((x) => x.nome === at.nome && x.texto === at.texto);
    const r = contaDaAmeaca(a, token?.condicoes ?? [], catalogo).ataque(at, aDistancia);
    for (const m of mensagensDoAtaque(a.dados.nome, r.nota ? { ...r.ataque, nome: `${at.nome} (${r.nota})` } : at, oculto)) empurrar(m);
    aba = 'chat';
  }
  function rolarDanoAmeaca(a: AmeacaMestre, at: AtaqueDeAmeaca, oculto: boolean) {
    const m = mensagemDoDano(a.dados.nome, at, oculto);
    if (!m) return;
    empurrar(m);
    aba = 'chat';
  }
  /** `bonus` já vem com a condição do token; `nota` diz qual */
  function rolarTesteAmeaca(a: AmeacaMestre, titulo: string, bonus: string, oculto: boolean, nota?: string) {
    empurrar(mensagemDoTeste(a.dados.nome, nota ? `${titulo} (${nota})` : titulo, bonus, oculto));
    aba = 'chat';
  }

  // imagens de token (novo token, trocar a imagem, retrato da ameaça)
  type DestinoImagem = { tipo: 'novo'; ponto?: Pt } | { tipo: 'token'; id: string } | { tipo: 'ameaca'; id: string };
  let destinoImagem: DestinoImagem = { tipo: 'novo' };
  async function pedirImagemToken(d: DestinoImagem) {
    destinoImagem = d;
    try {
      const caminho = await escolherImagem({ titulo: d.tipo === "novo" ? "Imagem do novo token" : "Imagem do token", comVideo: d.tipo !== 'ameaca', recorte: 'quadrado' });
      if (!caminho) return;
      const arq = await arquivoDaBiblioteca(caminho);
      await receberImagemToken(arq, arq.name, d);
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : "Não foi possível usar a imagem.";
    }
  }
  async function receberImagemToken(arquivo: Blob, nomeArquivo: string, d: DestinoImagem) {
    if (!ehMestre || carregandoFundo) return;
    erroMapa = '';
    carregandoFundo = true;
    try {
      if (d.tipo === 'ameaca' && mimeDoArquivo(arquivo.type, nomeArquivo).startsWith('video/')) throw new Error('A imagem da ameaça aceita GIF, mas não vídeo (WebM/MP4). Use o vídeo direto no token no mapa.');
      const prep = await prepararImagemToken(arquivo);
      const rel = await salvarArquivoMapa(mesaId, nomeDoToken(prep.id, prep.mime), prep.bytes);
      const imagem: TokenImagem = { arquivo: rel, id: prep.id, mime: prep.mime };
      if (d.tipo === 'novo') {
        const nome = nomeArquivo.replace(/\.[^.]+$/, '').slice(0, 40) || 'Token';
        colocar(novoToken({ id: novoIdLivre(), ...pontoLivre(1, d.ponto), nome, imagem }), true);
      } else if (d.tipo === 'token') aplicarToken({ t: 'mudar', id: d.id, patch: { imagem } });
      else mudarAmeacas(ameacas.map((a) => (a.id === d.id ? { ...a, imagem } : a)));
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível usar a imagem.';
    } finally {
      carregandoFundo = false;
    }
  }
  // galeria de artes: clicar = centro da visão; arrastar = onde soltar; Shift = fundo. "Colocar como" decide o resto
  // (lembrada da última vez; na camada Mapa começa em Fundo)
  let comoPreferido = $state<ComoColocar>(lerComoColocar());
  let escolheuNaCamada = $state(false);
  const camadaAtivaAgora = $derived(pg.camadaAtiva);
  $effect(() => {
    void camadaAtivaAgora;
    escolheuNaCamada = false;
  });
  const comoColocar = $derived(comoNaCamada(comoPreferido, pg.camadaAtiva, escolheuNaCamada));
  function escolherComo(c: ComoColocar) {
    comoPreferido = c;
    escolheuNaCamada = true;
    guardarComoColocar(c);
  }
  const usarArte = (a: Imagem, ponto: Pt | undefined, shift: boolean) => arteComo(a, destinoDaArte(comoColocar, shift), ponto);
  function soltarArte(a: Imagem, x: number, y: number, shift: boolean) {
    const p = pontoSolto(x, y);
    if (p) void usarArte(a, p, shift);
  }
  /** imagem solta no mapa (não é token nem fundo): proporção original, no máximo 40% do que se vê, embaixo dos tokens */
  async function receberImagemMesa(arquivo: Blob, nomeArquivo: string, ponto?: Pt) {
    if (!ehMestre || carregandoFundo) return;
    const camadaDestino: CamadaToken = pg.camadaAtiva === 'mestre' || pg.camadaAtiva === 'frente' ? pg.camadaAtiva : 'tokens';
    if (camadaTravada(pagina, camadaDestino)) return avisoLocal('Esta camada está travada: destrave-a para colocar imagens nela.');
    erroMapa = '';
    carregandoFundo = true;
    const paginaId = pagina.id;
    try {
      const prep = await prepararImagemArte(arquivo);
      const rel = await salvarArquivoMapa(mesaId, `img-${prep.id}.${extensaoDoMime(prep.mime)}`, prep.bytes);
      if (pagina.id !== paginaId) return;
      const centro = ponto ?? centroDoMundo();
      const r = novoRecorte({
        id: novoIdToken(todosObjetos(pagina).map((x) => x.objeto.id)),
        x: centro.x, y: centro.y,
        ...tamanhoDeEntrada(prep.largura, prep.altura, areaL / vista.zoom, areaA / vista.zoom),
        nome: nomeArquivo.replace(/\.[^.]+$/, '') || 'Imagem',
        imagem: { arquivo: rel, id: prep.id, mime: prep.mime },
      });
      // fica selecionada, pronta para ajustar (a imagem só se mexe com uma camada de tokens ativa)
      selecionarImagem(r.id, camadaDestino, () => editarImagens('Imagem colocada.', [r.id], (p) => inserirImagem(p, r, camadaDestino)));
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível usar a imagem.';
    } finally {
      carregandoFundo = false;
    }
  }
  /** deixa só a imagem selecionada, trocando a camada ativa se for preciso para poder mexer nela */
  function selecionarImagem(id: string, camadaDela: CamadaToken, antes?: () => void) {
    const juntas = (c: string) => c === 'tokens' || c === 'mestre';
    if (pg.camadaAtiva !== camadaDela && !(juntas(pg.camadaAtiva) && juntas(camadaDela))) aplicar(definirCamadaAtiva(pg, camadaDela));
    antes?.();
    if (ferr !== 'selecionar') escolher('selecionar');
    selecionados = [];
    fontesSel = [];
    paredesSel = [];
    desenhosSel = [];
    pecasSel = [id];
  }
  // imagem sozinha na seleção: aparecem as alças; a prévia (alças ou arrasto) só mexe no desenho, a página muda ao soltar
  let previaDaImagem = $state.raw<Recorte | null>(null);
  let previaDoArrasto = $state.raw<{ id: string; x: number; y: number }[] | null>(null);
  const imagemSelecionada = $derived(ehMestre && ferr === 'selecionar' && pecasSel.length === 1 && totalSel === 1 ? (pecasEditaveis(paginaVista, true, pg.camadaAtiva).find((r) => r.id === pecasSel[0]) ?? null) : null);
  const paginaComPrevia = $derived.by(() => {
    const uma = previaDaImagem;
    const movs = previaDoArrasto;
    if (!uma && !movs) return paginaVista;
    const trocar = (o: Pagina['objetos']['tokens'][number]) => {
      if (uma && o.id === uma.id) return uma;
      const m = movs?.find((x) => x.id === o.id);
      return m ? { ...o, x: m.x, y: m.y } : o;
    };
    const ob = paginaVista.objetos;
    return { ...paginaVista, objetos: { tokens: ob.tokens.map(trocar), mestre: ob.mestre.map(trocar), frente: ob.frente.map(trocar) } };
  });
  function mudarImagemDasAlcas(r: Recorte, o: 'tamanho' | 'giro') {
    editarImagens(o === 'giro' ? 'Imagem girada.' : 'Tamanho da imagem mudado.', [r.id], (p) => mudarRecorte(p, r.id, o === 'giro' ? { rot: r.rot ?? 0 } : { x: r.x, y: r.y, largura: r.largura, altura: r.altura }));
  }

  const imagemPorId = (id: string) => {
    const x = objetoPorId(pagina, id);
    return x && ehRecorte(x.objeto) ? { imagem: x.objeto, camada: x.camada } : null;
  };
  async function blobDoMapa(i: { arquivo: string; mime: string }) {
    return new Blob([(await lerArquivoMapa(i.arquivo)) as BlobPart], { type: i.mime });
  }
  async function transformarEmToken(id: string) {
    const x = imagemPorId(id);
    if (!x) return;
    const r = x.imagem;
    const paginaId = pagina.id;
    try {
      const prep = await prepararImagemToken(await blobDoMapa(r.imagem));
      const rel = await salvarArquivoMapa(mesaId, nomeDoToken(prep.id, prep.mime), prep.bytes);
      if (pagina.id !== paginaId || !imagemPorId(id)) return;
      const celulas = Math.max(1, Math.min(12, Math.round(Math.min(r.largura, r.altura) / pagina.celulaPx)));
      const t = novoToken({ id: novoIdToken(todosObjetos(pagina).map((y) => y.objeto.id)), x: r.x, y: r.y, nome: r.nome.slice(0, 40), celulas, rot: r.rot ?? 0, imagem: { arquivo: rel, id: prep.id, mime: prep.mime } });
      pecasSel = [];
      camadaTokens?.calarMenu(t.id);
      registrarImagens('Imagem virou token.', [r.id, t.id], () => aplicar(mudarPagina(pg, paginaId, (p) => reduzirTokens(removerObjetosPorId(p, [r.id]), { t: 'adicionar', token: t, camada: x.camada, numerar: false })), true));
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível transformar a imagem em token.';
    }
  }
  async function transformarEmFundo(id: string) {
    const x = imagemPorId(id);
    if (!x) return;
    if (pagina.fundo && !(await confirmar({ titulo: 'Transformar em fundo', texto: 'Esta imagem passa a ser o mapa de fundo da página, no lugar do atual. Continuar?', confirmar: 'Trocar o fundo' }))) return;
    const paginaId = pagina.id;
    const antes = pagina.fundo?.id;
    try {
      const blob = await blobDoMapa(x.imagem.imagem);
      if (pagina.id !== paginaId) return;
      await enviarFundo(blob);
    } catch {
      erroMapa = 'Não foi possível ler a imagem.';
    }
    if (pagina.id !== paginaId || pagina.fundo?.id === antes) return;
    pecasSel = [];
    aplicar(mudarPagina(pg, paginaId, (p) => removerObjetosPorId(p, [id])), true);
  }
  /** tokens com arquivo de imagem viram imagens soltas, do mesmo tamanho e no mesmo lugar */
  async function transformarEmImagem(ids: string[]) {
    const paginaId = pagina.id;
    try {
      const novas: { token: Token; camada: CamadaToken; r: Recorte }[] = [];
      const usados = todosObjetos(pagina).map((y) => y.objeto.id);
      for (const { token, camada } of todosTokens(pagina).filter((y) => ids.includes(y.token.id))) {
        if (!token.imagem) continue;
        const lado = ladoPx(token, pagina.celulaPx) * escalaDaCategoria(token.categoria);
        let largura = lado;
        let altura = lado;
        if (ehAnimavel(token.imagem.mime)) {
          // peça animada não é recortada ao enviar: mantém a proporção do arquivo
          const t = await tamanhoDaMidia(await blobDoMapa(token.imagem), token.imagem.mime);
          const k = lado / Math.min(t.largura, t.altura);
          largura = t.largura * k;
          altura = t.altura * k;
        }
        const id = novoIdToken(usados);
        usados.push(id);
        novas.push({ token, camada, r: novoRecorte({ id, x: token.x, y: token.y, largura, altura, rot: token.rot, nome: token.nome || 'Imagem', imagem: token.imagem }) });
      }
      if (!novas.length || pagina.id !== paginaId) return;
      const tirar = novas.map((n) => n.token.id);
      const removidos = todosObjetos(pagina).filter((y) => tirar.includes(y.objeto.id)).map((y, indice) => ({ camada: y.camada, indice, objeto: y.objeto }));
      selecionados = [];
      menuTokenId = null;
      registrarImagens('Token virou imagem.', [...tirar, ...novas.map((n) => n.r.id)], () => aplicar(mudarPagina(pg, paginaId, (p) => novas.reduce((q, n) => inserirImagem(removerObjetosPorId(q, [n.token.id]), n.r, n.camada), p)), true));
      perguntarIniciativa(removidos);
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível transformar o token em imagem.';
    }
  }
  function acaoNaImagem(item: string, id: string) {
    const x = imagemPorId(id);
    if (!x) return;
    const r = x.imagem;
    const mudar = (rotulo: string, patch: Parameters<typeof mudarRecorte>[2]) => editarImagens(rotulo, [id], (p) => mudarRecorte(p, id, patch));
    if (item.startsWith('img:camada:')) {
      const lugar = item.slice('img:camada:'.length) as LugarImagem;
      const destino: CamadaToken = lugar === 'abaixo' ? 'tokens' : lugar;
      if (camadaTravada(pagina, destino)) return avisoLocal('A camada de destino está travada: destrave-a para mover a imagem para ela.');
      return editarImagens('Imagem mudou de camada.', [id], (p) => moverImagemPara(p, id, lugar));
    }
    if (item.startsWith('img:ordem:')) return editarImagens('Ordem das imagens mudada.', [id], (p) => ordemDaImagem(p, id, item === 'img:ordem:frente' ? 'frente' : 'tras'));
    if (item.startsWith('img:opacidade:')) return mudar('Opacidade mudada.', { opacidade: Number(item.slice('img:opacidade:'.length)) / 100 });
    switch (item) {
      case 'img:travar': pecasSel = []; return mudar('Imagem travada.', { travado: true });
      case 'img:ocultar': return mudar(r.oculto ? 'Imagem mostrada.' : 'Imagem ocultada.', { oculto: !r.oculto });
      case 'img:espelhar': return mudar('Imagem espelhada.', { espelho: !r.espelho });
      case 'img:encaixar': return mudar('Encaixe mudado.', r.encaixar ? { encaixar: false } : { encaixar: true, ...encaixarImagem(r, ctxGrade) });
      case 'img:token': return void transformarEmToken(id);
      case 'img:fundo': return void transformarEmFundo(id);
      case 'img:copiar': return void selecaoArea?.copiar();
      case 'img:recortar': return selecaoArea?.recortar();
      case 'img:duplicar': return selecaoArea?.duplicar();
      case 'img:apagar': pecasSel = []; return editar((p) => removerObjetosPorId(p, [id]));
    }
  }
  /** ponto do mapa onde a arte foi solta (null = fora do mapa ou em cima de um menu) */
  function pontoSolto(x: number, y: number): Pt | null {
    if (!mapaEl) return null;
    const r = mapaEl.getBoundingClientRect();
    if (!dentroDe(r, x, y) || document.elementFromPoint(x, y)?.closest('.flutua')) return null;
    return { x: (x - r.left - vista.x) / vista.zoom, y: (y - r.top - vista.y) / vista.zoom };
  }
  // ---------- aba Artes: clique = página nova; arrastar = token (Shift = fundo); botão direito = escolher ----------
  async function lerArte(a: Imagem): Promise<Blob | null> {
    erroMapa = '';
    try {
      return new Blob([(await lerArquivoBiblioteca(a.caminho)) as BlobPart], { type: mimeDeArquivo(a.nome) });
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível ler a imagem da biblioteca.';
      return null;
    }
  }
  async function arteComo(a: Imagem, destino: 'pagina' | ComoColocar, ponto?: Pt) {
    if (!ehMestre) return;
    const blob = await lerArte(a);
    if (!blob) return;
    if (destino === 'token') await receberImagemToken(blob, a.nome, { tipo: 'novo', ponto });
    else if (destino === 'imagem') await receberImagemMesa(blob, a.nome, ponto);
    else await enviarFundo(blob, destino === 'pagina' ? rotuloDaArte(a) : undefined);
  }
  let menuArte = $state<{ x: number; y: number; arte: Imagem; pdf: boolean; gaveta?: boolean } | null>(null);
  const ITENS_ARTE = [
    { id: 'imagem', rotulo: 'Colocar como imagem' },
    { id: 'token', rotulo: 'Colocar como token' },
    { id: 'fundo', rotulo: 'Trocar o mapa desta página' },
  ];
  /** arquivos do sistema soltos em cima da galeria (Tauri): vão para a biblioteca */
  async function guardarNaBiblioteca(caminhos: string[]) {
    try {
      const cats = await listarCategorias();
      const destino = cats.find((c) => c.nome === 'Tokens')?.nome ?? cats[0]?.nome ?? (await criarCategoria('Tokens'));
      for (const c of caminhos.filter(ehImagem)) await salvarImagemDeCaminho(destino, c);
      avisarMudancaGaleria();
    } catch (e) {
      erroMapa = e instanceof Error ? e.message : 'Não foi possível guardar a imagem na biblioteca.';
    }
  }
  /** o que dizer enquanto um arquivo é arrastado por cima do mapa */
  const AVISO_SOLTAR: Record<ComoColocar, string> = { imagem: 'Solte para colocar como imagem no mapa', token: 'Solte a imagem para criar um token', fundo: 'Solte a imagem para usá-la como fundo desta página' };
  async function receberSolto(arquivo: Blob, nome: string, shift: boolean, ponto?: Pt) {
    const destino = destinoDaArte(comoColocar, shift);
    if (destino === 'token') await receberImagemToken(arquivo, nome, { tipo: 'novo', ponto });
    else if (destino === 'imagem') await receberImagemMesa(arquivo, nome, ponto);
    else await enviarFundo(arquivo);
  }

  // a camada Mapa é a única com a barra do mapa e seus painéis
  $effect(() => {
    if (pg.camadaAtiva !== 'mapa' && painelMapa && painelMapa !== 'pagina') painelMapa = null; // 'pagina' também abre pelo menu de páginas, de qualquer camada
  });

</script>

<svelte:window bind:innerWidth={janelaL} onkeydown={teclaGlobal} onpagehide={() => tSalvar && guardarPaginas()} onclick={(e) => { if (!(e.target as HTMLElement).closest('.rel')) menuAberto = false; }} />

  {#snippet ferramentasMapa()}<BarraMapa aberta={painelMapa} temFundo={!!pagina.fundo && !!imagemEl} onescolher={escolherMapa} />{/snippet}
  {#snippet ferramentasTokens()}
    <div class="linha-c" role="toolbar" aria-label="Ferramentas da camada {CAMADAS.find((c) => c.id === pg.camadaAtiva)?.nome}">
      {#each ferramentasDaCamada(pg.camadaAtiva) as f (f.id)}
        {#if f.id === 'imagem'}
          <button class="bc" class:ativo={gavetaArtes} title={f.rotulo} aria-label={f.rotulo} aria-pressed={gavetaArtes} onclick={(e) => alternarGaveta(e.currentTarget)}><ImagePlus size={18} /><span class="nm">Imagem</span></button>
        {:else if f.id === 'separar'}
          <button class="bc" title={f.rotulo} aria-label={f.rotulo} onclick={() => abrirSeparar()}><Scissors size={18} /><span class="nm">Separar</span></button>
        {:else if f.id === 'branco'}
          <button class="bc" title={f.rotulo} aria-label={f.rotulo} onclick={colocarEmBranco}><CirclePlus size={18} /><span class="nm">Em branco</span></button>
        {:else if f.id === 'selecionar'}
          <button class="bc" title={f.rotulo} aria-label={f.rotulo} onclick={selecionarTudoDaCamada}><SquareDashedMousePointer size={18} /><span class="nm">Selec.</span></button>
        {:else if f.id === 'travar'}
          <button class="bc" class:ativo={camadaAtivaTravada} title={camadaAtivaTravada ? 'Destravar a camada' : f.rotulo} aria-label={camadaAtivaTravada ? 'Destravar a camada' : f.rotulo} aria-pressed={camadaAtivaTravada} onclick={() => editar((p) => travarCamada(p, pg.camadaAtiva, !camadaTravada(p, pg.camadaAtiva)))}>
            {#if camadaAtivaTravada}<Lock size={18} />{:else}<LockOpen size={18} />{/if}<span class="nm">{camadaAtivaTravada ? 'Travada' : 'Travar'}</span>
          </button>
        {:else if f.id === 'visivel'}
          <button class="bc" class:ativo={!camadaAtivaVisivel} title={camadaAtivaVisivel ? 'Esconder a camada dos jogadores' : f.rotulo} aria-label={camadaAtivaVisivel ? 'Esconder a camada dos jogadores' : f.rotulo} aria-pressed={camadaAtivaVisivel} onclick={() => editar((p) => visibilidadeCamada(p, pg.camadaAtiva, !camadaAtivaVisivel))}>
            {#if camadaAtivaVisivel}<Eye size={18} />{:else}<EyeOff size={18} />{/if}<span class="nm">{camadaAtivaVisivel ? 'Visível' : 'Oculta'}</span>
          </button>
        {/if}
      {/each}
    </div>
  {/snippet}
  {#snippet ferramentasLuz()}
    <div class="grupo-c" role="toolbar" aria-label="Ferramentas da camada Luz">
      <span class="rot-c">Iluminação</span>
      <div class="linha-c">
        <button class="bc" class:ativo={pagina.luz.ativa} title="Iluminação dinâmica desta página: ligada, o jogador só vê o que os tokens dele enxergam e as paredes barram visão e movimento" aria-label="Iluminação dinâmica" aria-pressed={pagina.luz.ativa} onclick={() => mudarLuz((l) => ({ ...l, ativa: !l.ativa }))}>
          <Lightbulb size={18} /><span class="nm">{pagina.luz.ativa ? 'Ligada' : 'Desligada'}</span>
        </button>
        <label class="sel-c" title="Luz ambiente da página: Claro (tudo iluminado), Penumbra (escuridão leve) ou Escuro (escuridão total fora das fontes de luz)">
          <span class="nm">Ambiente</span>
          <select aria-label="Luz ambiente" value={pagina.luz.ambiente} onchange={(e) => mudarLuz((l) => ({ ...l, ambiente: e.currentTarget.value as Ambiente }))}>
            {#each AMBIENTES as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
          </select>
        </label>
      </div>
    </div>
    <div class="grupo-c">
      <span class="rot-c">Desenhar</span>
      <div class="linha-c">
        {#each FERRAMENTAS_LUZ as t (t.id)}
          <button class="bc" class:ativo={ferramentaLuz === t.id} title={t.dica} aria-label={`Luz: ${t.nome}`} aria-pressed={ferramentaLuz === t.id} onclick={() => { ativarFerramentaDeCamada(); ferramentaLuz = t.id; }}><t.icone size={18} /><span class="nm">{t.nome}</span></button>
        {/each}
      </div>
    </div>
    {#if luzSelParede}
      <div class="grupo-c">
        <span class="rot-c">{luzSelParede.tipo === 'porta' ? 'Porta selecionada' : 'Parede selecionada'}</span>
        <div class="linha-c">
          {#if luzSelParede.tipo === 'porta'}
            <button class="bc" title={luzSelParede.aberta ? 'Fechar a porta selecionada' : 'Abrir a porta selecionada'} aria-label={luzSelParede.aberta ? 'Fechar a porta' : 'Abrir a porta'} onclick={() => alternarPortaNaMesa(luzSelParede.id)}>
              {#if luzSelParede.aberta}<DoorClosed size={18} />{:else}<DoorOpen size={18} />{/if}<span class="nm">{luzSelParede.aberta ? 'Fechar' : 'Abrir'}</span>
            </button>
            <button class="bc" class:ativo={luzSelParede.trancada === true} title="Trancada: o jogador não consegue abrir" aria-label="Trancar a porta" aria-pressed={luzSelParede.trancada === true} onclick={() => mudarLuz((l) => mudarParede(l, luzSelParede.id, { trancada: luzSelParede.trancada !== true }))}><KeyRound size={18} /><span class="nm">Trancar</span></button>
          {/if}
          <button class="bc" title="Apagar a parede selecionada (Delete)" aria-label="Apagar a parede selecionada" onclick={() => { mudarLuz((l) => removerParede(l, luzSelParede.id)); paredesSel = []; }}><Eraser size={18} /><span class="nm">Apagar</span></button>
        </div>
      </div>
    {/if}
    {#if paredesSelecionadas.length > 1}
      <div class="grupo-c">
        <span class="rot-c">{paredesSelecionadas.length} paredes selecionadas</span>
        <div class="linha-c">
          <button class="bc" title="Apagar as paredes selecionadas (Delete)" aria-label="Apagar as paredes selecionadas" onclick={() => { const ids = paredesSel; mudarLuz((l) => removerDaLuz(l, [], ids)); paredesSel = []; }}><Eraser size={18} /><span class="nm">Apagar</span></button>
        </div>
      </div>
    {/if}
    <div class="grupo-c">
      <span class="rot-c">Jogadores</span>
      <div class="linha-c">
        <button class="bc" class:ativo={pagina.luz.jogadoresAbremPortas} title="Os jogadores podem abrir e fechar a porta ao lado de um token deles" aria-label="Jogadores abrem portas" aria-pressed={pagina.luz.jogadoresAbremPortas} onclick={() => mudarLuz((l) => ({ ...l, jogadoresAbremPortas: !l.jogadoresAbremPortas }))}><DoorOpen size={18} /><span class="nm">Portas</span></button>
        <button class="bc" title="Redefinir a névoa: o que os jogadores já exploraram volta a ficar preto" aria-label="Redefinir a névoa" onclick={pedirRedefinirNevoa}><RotateCcw size={18} /><span class="nm">Nova névoa</span></button>
        <label class="sel-c" title="Ver o mapa como um jogador o vê (a névoa e a visão dele)">
          <span class="nm">Ver como</span>
          <select aria-label="Ver como jogador" value={verComo ?? ''} onchange={(e) => (verComo = e.currentTarget.value || null)}>
            <option value="">Todos (mestre)</option>
            {#each opcoesVerComo as o (o.id)}<option value={o.id}>{o.nome}</option>{/each}
          </select>
        </label>
      </div>
    </div>
  {/snippet}

{#snippet turnoNaBarra()}
  <BarraTurno caido={!!entradaDaVez && entradasCaidas.has(entradaDaVez.id)} rodada={iniciativaAtual.rodada} vez={entradaDaVez?.nome ?? ''} doMestre={!entradaDaVez} desconectado={vezDesconectada} {ehMestre} {minhaVez} onproximo={() => acaoIniciativa('proximo')} oncentralizar={daVez.length ? centralizarNaVez : undefined} />
{/snippet}

<div class="mesa">
  <div class="coluna">
  <BarraSuperior
    {ehMestre}
    ferramentas={ferramentas}
    botaoAtivo={(id) => botaoAtivo(id as Ferr)}
    temPainel={(id) => temPainel(id as Ferr)}
    painelAberto={painel}
    onferramenta={(id, botao) => escolher(id as Ferr, botao)}
    camadas={pagina.camadas}
    ativa={pg.camadaAtiva}
    oncamada={clicarCamada}
    onvisivel={(c, v) => editar((p) => visibilidadeCamada(p, c, v))}
    ontravar={(c, v) => editar((p) => travarCamada(p, c, v))}
    listaAberta={conteudoAberto}
    onlista={alternarLista}
    combateOk={papel === 'mestre' || !!rede}
    combateAberto={iniciativaAberta}
    oncombate={() => (iniciativaAberta = !iniciativaAberta)}
    chatAberto={chatFlutuante && !chatMin}
    chatMinimizado={chatFlutuante && chatMin}
    chatNaoLidas={chatAVista ? 0 : naoLidasTotal}
    onchat={alternarChat}
    bind:menuAberto
    onconfig={() => { aba = 'config'; }}
    onajuda={() => { ajudaAberta = true; }}
    onsair={pedirSaida}
    larguraMesa={areaL}
    {temPainelCamada}
    painelCamadaAberto={painelCamadaVisivel}
    compacta={$configMesa.barraCompacta}
    ponte={ponteDaBarra}
    turno={temTurno ? turnoNaBarra : undefined}
  />
  <!-- o menu do ataque fica ao lado só do mapa: a barra de cima não estreita (nem quebra em duas linhas) -->
  <div class="linha-mapa">
  <div
    class="mapa"
    class:mao={ferr === 'mao'}
    class:arrastando={panning}
    class:sem-barras={barrasEscondidas}
    class:medindo
    class:mediu
    onpointerdowncapture={comecouAMedir}
    bind:this={mapaEl}
    bind:clientWidth={areaL}
    bind:clientHeight={areaA}
    role="application"
    aria-label="Mapa da mesa"
    onpointerdown={iniciarPan}
    use:aoContexto={abrirContexto}
    ondragover={(e) => { if (ehMestre && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); soltando = true; } }}
    ondragleave={(e) => { if (e.target === e.currentTarget) soltando = false; }}
    ondrop={soltouHtml}
  >
    <CanvasMapa {pagina} {vista} largura={areaL} altura={areaA} {imagemUrl} imagemMime={pagina.fundo?.mime ?? ''} grade={ehMestre || gradeLocal} onimagem={(i) => (imagemEl = i)} />

    <SelecaoArea
      bind:this={selecaoArea}
      {mapaEl}
      pagina={paginaVista}
      {vista}
      largura={areaL}
      altura={areaA}
      {ehMestre}
      camadaAtiva={pg.camadaAtiva}
      {ferr}
      {ferramentaLuz}
      ocupado={!!combate.mira || mirandoMagia || mirandoFx || luzTracando || alinhando || separando || (ehMestre && pg.camadaAtiva === 'luz' && ferramentaLuz !== 'editar')}
      grade={ctxGrade}
      bloqueios={bloqueiosMovimento}
      atalhosAvancados={$configMesa.atalhosAvancados}
      bind:tokens={selecionados}
      bind:pecas={pecasSel}
      bind:fontes={fontesSel}
      bind:paredes={paredesSel}
      bind:desenhos={desenhosSel}
      desenhosApi={() => camada}
      posicaoFonte={(f) => (f.tokenId ? (posicaoDoToken(f.tokenId) ?? f) : f)}
      onmovertokens={moverTokens}
      aoEditar={editar}
      aoMudarLuz={mudarLuz}
      aoAcaoToken={aplicarToken}
      aviso={avisoLocal}
      aoPreverImagens={(m) => (previaDoArrasto = m)}
      aoRegistrar={registrarImagens}
    />

    <CamadaLuz
      {mapaEl}
      pagina={paginaVista}
      {vista}
      largura={areaL}
      altura={areaA}
      {ehMestre}
      camadaAtiva={pg.camadaAtiva}
      ferramenta={ferr}
      {ferramentaLuz}
      grade={ctxGrade}
      bind:paredesSel
      bind:fontesSel
      {tipoFonte}
      posicaoToken={posicaoDoToken}
      bind:tracando={luzTracando}
      onluz={mudarLuz}
      onporta={alternarPortaNaMesa}
    />

    <CamadaTokens
      {molduraDe}
      bind:menuId={menuTokenId}
      onaviso={avisoLocal}
      mirando={!!combate.mira || mirandoMagia || mirandoFx}
      {barrasEscondidas}
      {ferramentaLuz}
      tracando={luzTracando || (ehMestre && pg.camadaAtiva === 'luz' && ferramentaLuz !== 'editar')}
      atalhosDe={atalhosDoToken}
      onatalho={aoAtalho}
      recuarMenu={!!painelMapa || gavetaArtes || conteudoAberto || paginasAberto || ajudaAberta || menuAberto || !!painel || !!ctxAberto}
      {mapaEl}
      pagina={paginaComPrevia}
      {vista}
      largura={areaL}
      altura={areaA}
      grade={ctxGrade}
      {ehMestre}
      camadaAtiva={pg.camadaAtiva}
      ferramenta={ferr}
      bloqueios={bloqueiosMovimento}
      bind:this={camadaTokens}
      bind:selecionados
      urlDaImagem={urlDoToken}
      {urlDoRecorte}
      {daVez}
      {pings}
      versao={versaoImagens}
      condicoes={condicoesCatalogo}
      donos={nomesJogadores}
      onmover={moverTokens}
      onacao={aplicarToken}
      onping={aoPing}
      onpv={(t, alvo, valor) => pontosDoToken(t, alvo, valor)}
      pontosLocais={pontosLocaisDoToken}
      oniniciativa={iniciativaDeTokens}
      onficha={fichaDoToken}
      onimagem={(id) => pedirImagemToken({ tipo: 'token', id })}
      onconfigurar={() => (loteAberto = true)}
    />

    {#key `${chaveAnot}|${versaoAnot}`}
      <CamadaAnotacoes bind:this={camada} bind:selIds={desenhosSel} mesaId={chaveAnot} {vista} {ferr} {config} grade={ctxGrade} {onmedicao} onselecao={(a) => (selecao = a)} meuId={meuIdDesenho} {ehMestre} compartilhados={pagina.desenhos} autor={nomeMesa} {podeCompartilhar} onrede={desenhosRede} />
    {/key}

    <RecorteVisao {vista} largura={areaL} altura={areaA} poligonos={visaoJogador ? poligonosVisao : null} cena={cenaLuz} nevoa={nevoaOpaca ? pagina.luz.nevoa : null}>
      <CamadaAnimacoes bind:this={camadaAnimacoes} pagina={paginaVista} {vista} />
      <CamadaFx bind:this={camadaFx} pagina={paginaVista} {vista} ativos={fx.ativos} />
    </RecorteVisao>

    <NevoaManual {vista} largura={areaL} altura={areaA} nevoa={pagina.luz.nevoa} previa={previaNevoa} opaca={nevoaOpaca} forte={pincelNevoaAtivo} />
    <PincelNevoa {mapaEl} {vista} ativo={pincelNevoaAtivo} modo={modoNevoa} forma={formaNevoa} raio={(tamanhoNevoa * pagina.celulaPx) / 2} nevoa={pagina.luz.nevoa} bind:previa={previaNevoa} onadicionar={(t) => mudarNevoa((n) => adicionarTraco(n, t))} onaviso={avisoLocal} />
    {#if pincelNevoaAtivo}
      <div class="painel-fonte painel-nevoa flutua" role="group" aria-label="Névoa manual">
        <label>Modo
          <select aria-label="Modo da névoa" value={modoNevoa} onchange={(e) => (modoNevoa = e.currentTarget.value as ModoNevoa)}>
            <option value="cobrir">Cobrir</option>
            <option value="revelar">Revelar (apagar névoa)</option>
          </select>
        </label>
        <label>Forma
          <select aria-label="Forma do traço da névoa" value={formaNevoa} onchange={(e) => (formaNevoa = e.currentTarget.value as FormaNevoaUi)}>
            <option value="pincel">Pincel</option>
            <option value="retangulo">Retângulo</option>
            <option value="poligono">Polígono (clique a clique)</option>
            <option value="laco">Laço (à mão livre)</option>
          </select>
        </label>
        {#if formaNevoa === 'pincel'}
          <label title="Tamanho do pincel, em quadrados">Tamanho do pincel: {tamanhoNevoa}
            <input type="range" min="0.5" max="10" step="0.5" aria-label="Tamanho do pincel (quadrados)" value={tamanhoNevoa} oninput={(e) => (tamanhoNevoa = Number(e.currentTarget.value))} />
          </label>
        {/if}
        <button title="Cobre a página inteira de névoa" aria-label="Cobrir tudo" onclick={cobrirTudoNevoa}>Cobrir tudo</button>
        <button title="Tira toda a névoa manual da página" aria-label="Revelar tudo" onclick={revelarTudoNevoa}>Revelar tudo</button>
        <span class="dica-fonte" title="A névoa manual vale para os jogadores mesmo com a iluminação dinâmica desligada. Você a vê translúcida.">Os jogadores veem a névoa opaca.</span>
      </div>
    {/if}
    {#if visaoJogador}
      <NevoaLuz {vista} largura={areaL} altura={areaA} poligonos={poligonosVisao} cena={cenaLuz} {explorado} {versaoExplorado} />
      {#if !fontesVisao.length && pagina.camadas.tokens.visivel}
        <div class="pilula-luz flutua" role="status">{ehMestre ? `${nomeVerComo || 'Esse jogador'} não tem token nesta página: não enxerga nada.` : 'Você não tem token nesta página: sem ele, não dá para enxergar.'}</div>
      {/if}
    {/if}
    {#if !ehMestre && !pagina.camadas.tokens.visivel}
      <div class="pilula-luz sem-tokens flutua" role="status">O mestre escondeu os tokens.</div>
    {/if}
    {#if ehMestre && pg.camadaAtiva === 'luz' && (ferramentaLuz === 'fonte' || fontesSelecionadas.length)}
      <div class="painel-fonte flutua" role="group" aria-label="Fonte de luz">
        <label title="O tipo de fonte que a ferramenta cria (a tocha ilumina 9 m, o lampião 15 m e a magia Luz 6 m)">Nova fonte
          <select aria-label="Tipo de fonte de luz" value={tipoFonte} onchange={(e) => (tipoFonte = e.currentTarget.value as TipoFonte)}>
            {#each TIPOS_FONTE as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
          </select>
        </label>
        {#if fontesSelecionadas.length}
          {@const fl = fontesSelecionadas}
          {@const ids = fl.map((f) => f.id)}
          {@const plenaIgual = fl.every((f) => f.plena === fl[0].plena)}
          {@const penumbraIgual = fl.every((f) => f.penumbra === fl[0].penumbra)}
          {@const todasApagadas = fl.every((f) => f.apagada === true)}
          {#if fl.length > 1}<span class="dica-fonte" role="status">{fl.length} fontes selecionadas (campo com — tem valores diferentes)</span>{/if}
          <label title="Raio da luz plena, em quadrados">Luz plena
            <input type="number" min="0" max="100" step="0.5" aria-label="Raio da luz plena (quadrados)" placeholder={plenaIgual ? '' : '—'} value={plenaIgual ? fl[0].plena : ''} onchange={(e) => { const v = e.currentTarget.value; if (v !== '') mudarLuz((l) => ids.reduce((acc, id) => mudarFonte(acc, id, { plena: Number(v), tipo: 'personalizada' }), l)); }} />
          </label>
          <label title="Faixa de penumbra depois da luz plena, em quadrados">Penumbra
            <input type="number" min="0" max="100" step="0.5" aria-label="Faixa de penumbra (quadrados)" placeholder={penumbraIgual ? '' : '—'} value={penumbraIgual ? fl[0].penumbra : ''} onchange={(e) => { const v = e.currentTarget.value; if (v !== '') mudarLuz((l) => ids.reduce((acc, id) => mudarFonte(acc, id, { penumbra: Number(v), tipo: 'personalizada' }), l)); }} />
          </label>
          <button title={todasApagadas ? 'Acender a fonte' : 'Apagar a fonte (some a luz, a fonte continua aqui)'} aria-label={todasApagadas ? 'Acender a fonte' : 'Apagar a fonte'} onclick={() => mudarLuz((l) => ids.reduce((acc, id) => mudarFonte(acc, id, { apagada: todasApagadas ? undefined : true }), l))}>{todasApagadas ? 'Acender' : 'Apagar luz'}</button>
          {#if fonteSelecionada}
            {@const fs = fonteSelecionada}
            {#if fs.tokenId}
              <button title="Soltar a luz do token: ela fica onde o token está agora" aria-label="Soltar a fonte do token" onclick={() => { const p = posicaoDoToken(fs.tokenId!); mudarLuz((l) => mudarFonte(l, fs.id, { tokenId: undefined, x: p?.x ?? fs.x, y: p?.y ?? fs.y })); }}>Soltar do token</button>
            {:else if selecionados.length === 1}
              <button title="Prender a luz ao token selecionado: ela anda com ele" aria-label="Prender a fonte ao token selecionado" onclick={() => mudarLuz((l) => mudarFonte(l, fs.id, { tokenId: selecionados[0] }))}>Prender ao token</button>
            {/if}
          {/if}
          <button title="Remover a fonte de luz (Delete)" aria-label="Remover a fonte de luz" onclick={() => { mudarLuz((l) => ids.reduce((acc, id) => removerFonte(acc, id), l)); fontesSel = []; }}>{fl.length > 1 ? 'Remover as ' + fl.length : 'Remover'}</button>
        {:else}
          <span class="dica-fonte">Clique no mapa para colocar. Clique numa fonte para editar.</span>
        {/if}
      </div>
    {/if}
    <!-- o próprio token nunca fica sob o escuro ou a névoa: é desenhado de novo por cima, com o nome -->
    {#if paginaMeus}
      <div class="meus-tokens" data-meus={paginaMeus.objetos.tokens.length}>
        <CanvasTokens pagina={paginaMeus} {vista} largura={areaL} altura={areaA} selecionados={selecionados} ehMestre={false} urlDaImagem={urlDoToken} {urlDoRecorte} {daVez} versao={versaoImagens} {barrasEscondidas} />
      </div>
    {/if}
    {#if imagemSelecionada}
      <!-- depois da névoa e da luz (as alças ficam por cima delas) e abaixo dos painéis -->
      <AlcasImagem {mapaEl} {vista} imagem={previaDaImagem ?? imagemSelecionada} onprevia={(r) => (previaDaImagem = r)} onfim={mudarImagemDasAlcas} />
    {/if}
    {#if noEscuro}
      <div class="pilula-luz no-escuro flutua" role="status">{ehMestre ? `${nomeVerComo || 'Esse jogador'} está no escuro.` : 'Você está no escuro.'}</div>
    {/if}
    {#if ehMestre && pg.camadaAtiva === 'luz' && !pagina.luz.ativa}
      <div class="pilula-luz sem-luz flutua" role="status">Iluminação desligada: paredes, portas e janelas só valem (para a visão e o movimento) com ela ligada.</div>
    {/if}
    {#if ehMestre && verComo}
      <div class="pilula-luz ver-como flutua" role="status" title="O explorado do jogador fica no computador dele: aqui só aparece o que passou com esta visão ligada">Vendo como {nomeVerComo} (explorado: só o que passou com esta visão ligada) <button onclick={() => (verComo = null)}>Voltar a ver tudo</button></div>
    {/if}

    {#if loteAberto && totalSel > 0}
      <PainelLote
        usuario={nomeUsuario}
        {areaL}
        {areaA}
        tokens={tokensTodos.filter((t) => selecionados.includes(t.id))}
        portas={paredesSelecionadas.filter((w) => w.tipo === 'porta')}
        desenhos={(camada?.todas() ?? []).filter((a) => desenhosSel.includes(a.id))}
        aoMudarTokens={(ids, patch) => { for (const id of ids) aplicarToken({ t: 'mudar', id, patch }); }}
        aoMudarPortas={(ids, patch) => mudarLuz((l) => ids.reduce((acc, id) => mudarParede(acc, id, patch), l))}
        aoEstiloDesenhos={(patch) => camada?.aplicarEstiloSelecionado(patch)}
        onfechar={() => (loteAberto = false)}
      />
    {/if}

    {#if ctxAberto && ctxItens.length}
      {#snippet blocosToken(nome: string)}
        {@const tk = tokensTodos.find((t) => t.id === ctxAberto?.tokenId)}
        {#if tk && nome === 'pvpm'}
          <PvPmMini token={pontosLocaisDoToken(tk)} onpontos={(alvo, v, max) => (!ehMestre || tk.ligacao?.tipo === 'jogador' ? pontosDoToken(tk, alvo, v) : aplicarToken({ t: 'mudar', id: tk.id, patch: { barras: { ...tk.barras, [alvo]: { v, max } } } }))} />
        {:else if tk && nome === 'luz'}
          <LuzMini
            token={tk}
            fontes={pagina.luz.fontes.filter((f) => f.tokenId === tk.id)}
            onacender={(tipo) => mudarLuz((l) => adicionarFonte(l, { tipo, tokenId: tk.id, x: tk.x, y: tk.y }))}
            onmudarluz={(id, patch) => mudarLuz((l) => mudarFonte(l, id, patch))}
            onremoverluz={(id) => mudarLuz((l) => removerFonte(l, id))}
            onmudar={(patch) => aplicarToken({ t: 'mudar', id: tk.id, patch })}
          />
        {/if}
      {/snippet}
      <MenuContexto x={ctxAberto.x} y={ctxAberto.y} itens={ctxItens} blocos={blocosToken} rotulo={ctxAberto.selecao ? 'Menu da seleção' : ctxAberto.tokenId ? 'Menu do token' : 'Menu do mapa'} onescolher={executarContexto} onfechar={() => (ctxAberto = null)} />
    {/if}

    {#if alinhando && paginaBase.fundo && imagemEl}
      <AlinharGrade
        fundo={paginaBase.fundo}
        grade={{ tam: paginaBase.celulaPx, dx: paginaBase.grade.dx, dy: paginaBase.grade.dy }}
        img={imagemEl}
        {vista}
        largura={areaL}
        altura={areaA}
        onprevia={(r) => (previa = r)}
        oncancelar={() => { previa = null; alinhando = false; }}
        onconcluir={(r) => { previa = null; alinhando = false; concluirAlinhamento(r); }}
      />
    {/if}

    {#if separando && imagemEl && imagemSeparar && pagina.fundo}
      <SepararCamada img={imagemSeparar} inicio={inicioSeparar} grupos={gruposDaPagina(pagina).map((g) => g.nome)} onrecortar={receberRecorte} onfechar={() => { separando = false; inicioSeparar = null; }} />
    {/if}

    {#if avisoSus}
      <div class="aviso-sus" role="status" aria-live="polite">
        <span class="txt" title={avisoSus.texto}>{avisoSus.texto}</span>
        <button class="resp" onclick={responderSussurro}>Responder</button>
        <button class="fecha" aria-label="Dispensar o aviso" title="Dispensar" onclick={() => (avisoSus = null)}>×</button>
      </div>
    {/if}

    {#if ehMestre && !alinhando && !separando}
      <button class="btn-paginas flutua" aria-haspopup="true" aria-expanded={paginasAberto} title="Páginas da mesa" onclick={() => { paginasAberto = !paginasAberto; painelMapa = null; conteudoAberto = false; gavetaArtes = false; }}>
        <span class="mini-pag">{#if pagina.miniatura}<img src={pagina.miniatura} alt="" />{:else}<Image size={14} />{/if}</span>
        <span class="nome-pag">{paginaBase.nome}</span>
        {#if pg.paginas.length > 1 && pg.atualId !== pg.jogadoresId}<span class="so-eu" title="Os jogadores estão em outra página">fora dos jogadores</span>{/if}
        <ChevronDown size={14} />
      </button>
      {#if paginasAberto}
        <PaginasMenu
          estado={pg}
          nomeMesa={campanha.nome}
          aoAbrir={(id) => { aplicar(abrirPagina(pg, id)); paginasAberto = false; }}
          aoCriar={() => aplicar(criarPagina(pg, '', undefined, carregarPadroes()))}
          aoRenomear={(id, nome) => aplicar(renomearPagina(pg, id, nome))}
          aoDuplicar={(id) => aplicar(duplicarPagina(pg, id))}
          {aoApagar}
          aoReordenar={(id, para) => aplicar(reordenarPagina(pg, id, para))}
          aoMoverJogadores={(id) => aplicar(moverJogadores(pg, id))}
          aoConfigurar={() => { paginasAberto = false; painelMapa = 'pagina'; }}
          aoFechar={() => (paginasAberto = false)}
        />
      {/if}
      {#if conteudoAberto}
        <CamadasConteudo
          pos={posPainelMapa}
          conteudo={{ ...conteudo, audio: faixas }}
          tocandoId={audio?.estado.faixa.id ?? null}
          tocando={audio?.estado.tocando ?? false}
          ativa={pg.camadaAtiva}
          {selecionados}
          onfechar={() => (conteudoAberto = false)}
          onitem={(i) => { camadaTokens?.calarMenu(null); irParaItem(i); }}
          onativar={(c) => aplicar(definirCamadaAtiva(pg, c))}
          oncamadavisivel={(c, v) => editar((p) => visibilidadeCamada(p, c, v))}
          oncamadatravada={(c, v) => editar((p) => travarCamada(p, c, v))}
          onocultar={(i, ocultar) => aplicarToken({ t: 'camada', ids: [i.id], para: ocultar ? 'mestre' : 'tokens' })}
          ontravar={(i, v) => (i.tipo === 'recorte' ? editar((p) => mudarRecorte(p, i.id, { travado: v })) : aplicarToken({ t: 'travar', ids: [i.id], travado: v }))}
          onpasso={(i, sentido) => editar((p) => passoNaPilha(p, i.id, sentido))}
          onmover={moverNaPilha}
          onrecorte={(i, patch) => editar((p) => mudarRecorte(p, i.id, patch))}
          onexcluir={(i) => editar((p) => removerObjetosPorId(p, [i.id]))}
          ongrupo={(nome, ocultar) => editar((p) => ocultarGrupo(p, nome, ocultar))}
          bind:largReal={painelMapaL}
          bind:altReal={painelMapaA}
        />
      {/if}
      {#if gavetaArtes}
        <GavetaArtes pos={posPainelMapa} camada={CAMADAS.find((c) => c.id === pg.camadaAtiva)?.nome ?? ''} como={comoColocar} oncomo={escolherComo} onmenu={(a, x, y) => (menuArte = { x, y, arte: a, pdf: false, gaveta: true })} onadicionar={(a, sh) => void usarArte(a, undefined, sh)} onsoltar={soltarArte} onfechar={() => (gavetaArtes = false)} bind:largReal={painelMapaL} bind:altReal={painelMapaA} />
      {/if}
      {#if painelMapa === 'grade'}
        <PainelGrade pos={posPainelMapa} grade={pagina.grade} onmudar={(patch) => editar((p) => ({ ...p, grade: { ...p.grade, ...patch } }))} onfechar={() => (painelMapa = null)} bind:largReal={painelMapaL} bind:altReal={painelMapaA} />
      {:else if painelMapa === 'cor'}
        <PainelCor pos={posPainelMapa} cor={corFundoEfetiva(pagina)} manual={pagina.corFundoManual} onmudar={(c) => editar((p) => definirCorFundo(p, c))} onpadrao={() => editar(voltarCorFundoPadrao)} onfechar={() => (painelMapa = null)} bind:largReal={painelMapaL} bind:altReal={painelMapaA} />
      {:else if painelMapa === 'canvas'}
        <PainelCanvas pos={posPainelMapa} {pagina} onmudar={mudarCanvas} onfechar={() => (painelMapa = null)} bind:largReal={painelMapaL} bind:altReal={painelMapaA} />
      {:else if painelMapa === 'escala'}
        <PainelEscala pos={posPainelMapa} escala={pagina.escala} onmudar={(patch) => editar((p) => ({ ...p, escala: { ...p.escala, ...patch } }))} onfechar={() => (painelMapa = null)} bind:largReal={painelMapaL} bind:altReal={painelMapaA} />
      {:else if painelMapa === 'pagina'}
        <PainelPagina
          pos={posPainelMapa}
          pagina={paginaBase}
          jogadoresAqui={pg.atualId === pg.jogadoresId}
          temFundoCarregado={!!paginaBase.fundo}
          onnome={(n) => aplicar(renomearPagina(pg, pg.atualId, n))}
          onremoverfundo={removerFundoAtual}
          onmoverjogadores={() => aplicar(moverJogadores(pg, pg.atualId))}
          onminiatura={atualizarMiniatura}
          onfechar={() => (painelMapa = null)}
          bind:largReal={painelMapaL}
          bind:altReal={painelMapaA}
        />
      {/if}
      {#if carregandoFundo}<div class="aviso-mapa" role="status">Preparando a imagem do mapa...</div>{/if}
      {#if soltando}<div class="solte" aria-hidden="true">{AVISO_SOLTAR[comoColocar]}</div>{/if}
    {:else if !ehMestre}
      {#if ehOffline}<div class="pilula-offline" role="status">Modo offline: nada aqui é salvo na mesa</div>{/if}
      {#if redeSt.mapa}<div class="nome-pagina flutua" title="Página atual">{redeSt.mapa.nome}</div>{/if}
      {#if pagina.fundo && !imagemUrl}<CarregandoMapa progresso={redeSt.progresso?.[pagina.fundo.id] ?? null} nome={redeSt.mapa?.nome ?? ''} />{/if}
    {/if}
    {#if !ehMestre && !vinculada && !semFichaOculto && !criandoFicha}
      <SemFicha {fichas} onescolher={(id) => onvincular(id)} oncriar={oncriarficha ? (m) => (criandoFicha = m) : undefined} onfechar={() => (semFichaOculto = true)} />
    {/if}
    {#if portaPerto}
      <div class="dica-porta" role="status">Tecle <kbd>E</kbd> para {portaPerto.aberta ? 'fechar' : 'abrir'} a porta{portaPerto.trancada ? ' (trancada)' : ''}</div>
    {/if}
    {#if nomeando && posNomeando}
      <input
        class="nome-novo flutua"
        style="left:{posNomeando.x}px; top:{posNomeando.y + 22}px"
        aria-label="Nome do novo token"
        maxlength="60"
        bind:value={nomeando.nome}
        use:focarSelecionar
        onkeydown={(e) => { e.stopPropagation(); if (e.key === 'Enter') confirmarNome(true); else if (e.key === 'Escape') confirmarNome(false); }}
        onpointerdown={(e) => e.stopPropagation()}
        onblur={() => confirmarNome(true)}
      />
    {/if}
    {#if mesaVazia && !alinhando && !painelMapa && !gavetaArtes && !conteudoAberto && !paginasAberto && !ajudaAberta}
      <section class="comeco" aria-label="Comece por aqui">
        <h2>Comece por aqui</h2>
        <p>Esta mesa está vazia. Escolha um primeiro passo:</p>
        <div class="acoes-comeco">
          <button onclick={comecoMapa}><MapPlus size={18} /> Pôr um mapa</button>
          <button onclick={colocarEmBranco}><CirclePlus size={18} /> Criar um token</button>
          <button onclick={comecoConvidar}><UserPlus size={18} /> Convidar jogadores</button>
        </div>
        <p class="dica-comeco">Dica: você também pode arrastar uma imagem do computador para cima do mapa. Esta caixa some quando houver mapa ou token.</p>
        <button class="dispensar" onclick={() => (comecoDispensado = true)}>Agora não</button>
      </section>
    {/if}
    {#if ajudaAberta}
      <section class="ajuda-mesa flutua" role="dialog" aria-label="Ajuda da mesa" use:movel={{ id: 'ajuda', alca: 'h2' }}>
        <h2>Ajuda da mesa</h2>
        <ul>
          <li><strong>Botão direito</strong> no mapa ou num token abre o menu de ações.</li>
          <li><strong>Roda do mouse</strong> aproxima e afasta; arraste com a ferramenta Mão (ou com o botão do meio) para mover o mapa.</li>
          <li><strong>Camadas</strong> (barra do meio): Tokens, Mestre (só você vê), Mapa e Frente. O olho pequeno esconde a camada dos jogadores.</li>
          <li><strong>Chat:</strong> <code>/r 1d20+5</code> rola dados; <code>/gmroll</code> rola só para o mestre; <code>/w gm texto</code> sussurra ao mestre.</li>
          <li><strong>FX</strong> (barra de cima): efeitos só visuais, que todos veem. Escolha um e clique no mapa, ou arraste da origem ao alvo; Esc cancela.</li>
          <li><strong>Jogadores:</strong> abra para jogadores na aba Jogadores para eles entrarem com IP e código.</li>
        </ul>
        <ResumoRegras />
        <button onclick={() => (ajudaAberta = false)}>Fechar</button>
      </section>
    {/if}
    {#if toast}
      <div class="aviso-mapa" role="status">{toast}</div>
    {:else if avisoDesfazer}
      <div class="aviso-mapa desfazer" role="status">{avisoDesfazer} <button onclick={desfazerMesa}>Desfazer</button></div>
    {/if}
    {#if erroMapa}
      <div class="aviso-mapa erro" role="alert">{erroMapa} <button onclick={() => (erroMapa = '')}>Ok</button></div>
    {/if}


    {#if painelCamadaVisivel}
      <PainelFlutuante titulo={CAMADAS.find((c) => c.id === pg.camadaAtiva)?.nome ?? 'Camada'} pos={posCamada} largura={pg.camadaAtiva === 'luz' ? 330 : 270} onfechar={fecharPainelCamada} bind:largReal={camL} bind:altReal={camA}>
        {#if pg.camadaAtiva === 'mapa'}{@render ferramentasMapa()}{:else if pg.camadaAtiva === 'luz'}{@render ferramentasLuz()}{:else}{@render ferramentasTokens()}{/if}
      </PainelFlutuante>
    {/if}

    {#if iniciativaAberta && (papel === 'mestre' || !!rede)}
      <JanelaFlutuante id="combate" titulo="Combate" usuario={nomeUsuario} {areaL} {areaA} largPadrao={330} altPadrao={420} yPadrao={12} onfechar={() => (iniciativaAberta = false)}>
        <PainelIniciativa
          {papel}
          estado={iniciativaAtual}
          meuId={redeSt.meuId}
          bonus={bonusIniciativa}
          disponivel={online || ehMestre}
          aviso={iniLocalAtiva ? avisoIni : redeSt.aviso}
          onacao={acaoDaJanela}
          onrolar={rolarIniciativa}
          oncentralizar={daVez.length ? centralizarNaVez : undefined}
          caidos={entradasCaidas}
          {aguardando}
          {ameacasPendentes}
          onrolarameacas={rolarAmeacasNoCombate}
        />
      </JanelaFlutuante>
    {/if}
    {#if soltasVivas.length}
      <div class="soltas">
        {#each soltasVivas as s (s.id)}
          <JanelaFlutuante id="ameaca-{s.vaga}" titulo={ameacas.find((a) => a.id === s.id)?.dados.nome || 'Ameaça'} usuario={nomeUsuario} {areaL} {areaA} largPadrao={380} altPadrao={560} yPadrao={12 + (s.vaga - 1) * 28} z={s.z} onuso={(t) => t === 'uso' && s.z < Math.max(...soltas.map((x) => x.z)) && paraFrente(s.id)} onfechar={() => (soltas = soltas.filter((x) => x.id !== s.id))}>
            {@render painelAmeacas(s.id, s.memoria)}
          </JanelaFlutuante>
        {/each}
      </div>
    {/if}
    {#if minhaVez && minhaQueda && (minhaQueda.testar || testeTexto || minhaQueda.morto)}
      <div class="caixa-queda" role="dialog" aria-label="Seu personagem está caído" use:movel={{ id: 'caido' }}>
        <strong>Seu personagem está caído ({minhaQueda.pv} PV)</strong>
        {#if minhaQueda.morto}
          <p>Morreu: os PV chegaram ao limite de morte.</p>
        {:else}
          {#if testeTexto}<p role="status">{testeTexto}</p>{:else}<p>Inconsciente e sangrando. Faça o teste no início do seu turno.</p>{/if}
          {#if minhaQueda.testar && testeFeito !== turnoAtual}<button type="button" class="pri" onclick={testarConstituicao}>Teste de Constituição (CD {CD_ESTABILIZAR})</button>{/if}
        {/if}
      </div>
    {/if}
    {#if queimando.length}
      <div class="caixa-queda chamas" class:abaixo={!!ladoCaido && ladoDispensado !== ladoCaido} role="group" aria-label="Em chamas" use:movel={{ id: 'chamas' }}>
        {#each queimando as t (t.id)}
          <strong>{t.nome || 'Criatura'} está em chamas</strong>
          {#if combate.podeQueimar(t.id)}
            <p>No início do turno, sofre {DADO_DAS_CHAMAS} de dano de fogo.</p>
            <div class="linha">
              <button type="button" class="pri" onclick={() => responderChamas(t, true)}>Rolar e aplicar {DADO_DAS_CHAMAS}</button>
              <button type="button" onclick={() => responderChamas(t, false)}>Agora não</button>
            </div>
          {:else}
            <p>No início do turno, sofre {DADO_DAS_CHAMAS} de dano de fogo. Este token não tem ficha: aplique à mão.</p>
            <div class="linha"><button type="button" onclick={() => responderChamas(t, false)}>Ok</button></div>
          {/if}
        {/each}
      </div>
    {/if}
    {#if ladoCaido && ladoDispensado !== ladoCaido}
      <div class="caixa-queda" role="alertdialog" aria-label="Fim do combate?" use:movel={{ id: 'fim-combate' }}>
        <strong>{ladoCaido === 'ameacas' ? 'Todas as ameaças estão caídas.' : 'Todos os personagens estão caídos.'}</strong>
        <div class="linha">
          <button type="button" class="pri" onclick={() => acaoIniciativa('encerrar')}>Encerrar combate</button>
          <button type="button" onclick={() => (ladoDispensado = ladoCaido)}>Continuar</button>
        </div>
      </div>
    {/if}
    {#if retomada && ehMestre && anfitriaoDisponivel() && temCombate(iniciativaAtual)}
      <section class="retomada" aria-label="Combate retomado">
        {#if retomada === 'oferta' && !infoMesa}
          <strong>Combate retomado{iniciativaAtual.ativa ? ` na rodada ${iniciativaAtual.rodada}` : ''}.</strong>
          <p>Para os jogadores voltarem, abra a mesa de novo{codigoDaCampanha(mesaId) ? ` (o código continua ${codigoDaCampanha(mesaId)})` : ''}.</p>
          <div class="linha">
            <button type="button" class="pri" disabled={abrindo} onclick={abrirMesa}>{abrindo ? 'Abrindo...' : 'Abrir a mesa e chamar os jogadores'}</button>
            <button type="button" onclick={() => (retomada = '')}>Agora não</button>
          </div>
          {#if erroHost}<p class="erro" role="alert">{erroHost}</p>{/if}
        {:else if infoMesa}
          <strong>Mesa aberta, código {infoMesa.codigo}.</strong>
          <p>Peça aos jogadores para entrar. Quem ficou com a tela aberta volta sozinho (ou pelo botão Reconectar).</p>
          <div class="linha">
            <button type="button" class="pri" onclick={() => { aba = 'jogadores'; retomada = ''; }}>Ver o convite</button>
            <button type="button" onclick={() => (retomada = '')}>Ok</button>
          </div>
        {/if}
      </section>
    {/if}
    {#if mirandoFx}
      <MiraFx ctrl={fx} {vista} celulaPx={pagina.celulaPx} tokens={() => todosTokens(paginaVista).filter((x) => ehMestre || x.camada !== 'mestre').map((x) => x.token)} oncancelar={() => (painel = null)} />
    {/if}
    <Mira ctrl={combate} {vista} celulaPx={pagina.celulaPx} {ehMestre} onrolar={rolarSemAlvo} />
    {#if resolvendoAMao}
      <JanelaFlutuante id="resolver" titulo="Resolver: {resolvendoAMao.magiaNome}" usuario={nomeUsuario} {areaL} {areaA} largPadrao={330} altPadrao={470} yPadrao={52} z={6} onfechar={() => (combate.resolvendo = null)}>
        {#key resolvendoAMao.id}<ResolverMagia ctrl={combate} acao={resolvendoAMao} />{/key}
      </JanelaFlutuante>
    {/if}
    {#if combate.lancando}<LancarMagia ctrl={combate} {vista} pagina={ehMestre ? pagina : paginaVista} />{/if}
    {#if mostrarPedido && !pedidoFechado}
      <JanelaFlutuante id="pedido-iniciativa" titulo="Rolar iniciativa" usuario={nomeUsuario} {areaL} {areaA} largPadrao={300} altPadrao={170} yPadrao={110} redimensionavel={false} onfechar={() => (pedidoFechado = true)}>
        <PedidoIniciativa bonus={bonusIniciativa} onrolar={rolarIniciativa} onfechar={() => (pedidoFechado = true)} />
      </JanelaFlutuante>
    {/if}
    {#if chatFlutuante && !chatMin}
      <JanelaFlutuante id="chat" titulo="Chat flutuante" usuario={nomeUsuario} {areaL} {areaA} largPadrao={340} altPadrao={400} yPadrao={12} canto="esquerda" esmaecida={chatEsmaecido} onuso={usoDoChat} onminimizar={() => (chatMin = true)} onfechar={() => (chatFlutuante = false)}>
        <ChatPainel preencher={chatPreenchido} {mensagens} {autores} bind:como={() => como, (v) => (comoEscolhido = v)} onenviar={enviarTexto} meuId={redeSt.meuId} alvos={alvosSus} destino={destinoSus} {naoLidas} ondestino={escolherDestino} combate={combateNoChat} />
      </JanelaFlutuante>
    {/if}
    {#if audio}
      <PilulaMusica
        estreita={areaL < 800}
        audio={audio.estado}
        situacao={situacaoAudio}
        erro={erroAudio}
        {ehMestre}
        capa={capaDaPilula(audio.estado.faixa)}
        bind:volumeLocal
        onalternar={() => mudarAudio({ tocando: !audio?.estado.tocando })}
        onproxima={() => passoFaixa(1)}
        onabrir={() => { aba = 'playlist'; }}
        onativar={() => tocador?.destravar()}
      />
    {/if}

    {#if painel === 'desenhar'}
      <PainelDesenho pos={posPainel} forma={config.forma} estilo={config.estilo} onforma={(f) => { config.forma = f; guardar(); }} onestilo={(p) => { config.estilo = { ...config.estilo, ...p }; guardar(); }} borracha={ferr === 'borracha'} onborracha={alternarBorracha} onlimpar={() => camada?.apagarTudo()} {podeCompartilhar} paraTodos={config.paraTodos} onparatodos={alternarParaTodos} {ehMestre} onlimpartodos={apagarDesenhosDeTodos} onfechar={() => (painel = null)} bind:largReal={painelL} bind:altReal={painelA} />
    {:else if painel === 'texto'}
      <PainelTexto pos={posPainel} estilo={textoPainel} onestilo={mudarTexto} {podeCompartilhar} paraTodos={config.paraTodos} onparatodos={alternarParaTodos} onfechar={() => (painel = null)} bind:largReal={painelL} bind:altReal={painelA} />
    {:else if painel === 'regua'}
      <PainelMedir pos={posPainel} config={config.regua} escala={pagina.escala} onmudar={(p) => { config.regua = { ...config.regua, ...p }; guardar(); }} onfechar={() => (painel = null)} bind:largReal={painelL} bind:altReal={painelA} />
    {:else if painel === 'fx'}
      <PainelFx ctrl={fx} {ehMestre} minhas={ehMestre ? null : (vinculada?.ficha.magiasIds ?? [])} liberado={redeSt.fxJogadores} alturaMax={Math.max(120, areaA - 180)} pos={posPainel} onfechar={() => (painel = null)} bind:largReal={painelL} bind:altReal={painelA} />
    {:else if painel === 'dados'}
      <PainelDados pos={posPainel} onrolar={rolarExpressao} onfechar={() => (painel = null)} bind:largReal={painelL} bind:altReal={painelA} />
    {/if}

    {#if $configMesa.zoomVisivel}
    <Recolhivel id="zoom" rotulo="Zoom" estilo="left:{posZoomVis.x}px; top:{posZoomVis.y}px" papel="group" onarrastar={arrastarZoom} bind:largReal={zoomL} bind:altReal={zoomA}>
    <div class="zoom">
      <div class="alca" role="separator" aria-label="Mover a barra de zoom" title="Arraste para mover" onpointerdown={arrastarZoom}><GripVertical size={16} /></div>
      <button class="ic" title={gradeTravada ? 'O mestre desligou a grade desta página' : gradeVisivel ? 'Ocultar grade' : 'Mostrar grade'} aria-label={gradeVisivel ? 'Ocultar grade' : 'Mostrar grade'} aria-pressed={gradeVisivel} disabled={gradeTravada} onclick={alternarGrade}>
        {#if gradeVisivel}<Eye size={16} />{:else}<EyeOff size={16} />{/if}
      </button>
      <span class="pct" title="Nível de zoom">{percentual(vista)}%</span>
      <button class="ic" title="Diminuir zoom" aria-label="Diminuir zoom" onclick={() => passoZoom(-1)}><Minus size={16} /></button>
      {#if $configMesa.tipoZoom === 'deslizante'}
        <input type="range" min={ZOOM_MIN * 100} max={ZOOM_MAX * 100} step="5" value={percentual(vista)} aria-label="Zoom" oninput={(e) => zoomPara(Number(e.currentTarget.value))} />
      {:else}
        <input class="zoom-pct" type="number" min={ZOOM_MIN * 100} max={ZOOM_MAX * 100} step="5" value={percentual(vista)} aria-label="Zoom em porcentagem" onchange={(e) => { const v = Number(e.currentTarget.value); if (Number.isFinite(v)) zoomPara(Math.min(ZOOM_MAX * 100, Math.max(ZOOM_MIN * 100, v))); e.currentTarget.value = String(percentual(vista)); }} onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      {/if}
      <button class="ic" title="Aumentar zoom" aria-label="Aumentar zoom" onclick={() => passoZoom(1)}><Plus size={16} /></button>
      <button class="ic" title="Enquadrar a página" aria-label="Enquadrar a página" onclick={enquadrarPagina}><Crosshair size={16} /></button>
    </div>
    </Recolhivel>
    {/if}
  </div>
  {#if ameacaAtacando}
    <MenuAtaque ctrl={combate} ameaca={ameacaAtacando} quem={tokensDaAmeaca(ameacaAtacando.id)} onrolar={rolarDoMenu} />
  {/if}
  </div>
  </div>

  <aside class="direita" style="width:{larguraPainel}px">
    <div
      class="alca-painel"
      class:ativa={redimensionando}
      role="separator"
      aria-orientation="vertical"
      aria-label="Redimensionar o painel (duplo clique restaura o padrão)"
      aria-valuenow={larguraPainel}
      aria-valuemin={PAINEL_MIN}
      aria-valuemax={painelMax(janelaL)}
      tabindex="0"
      onpointerdown={iniciarRedimensao}
      ondblclick={larguraPadrao}
      onkeydown={tecladoPainel}
    ></div>
    <div class="abas" role="tablist" aria-label="Painel da mesa" data-corpo=".conteudo-aba">
      {#each abas as a (a.id)}
        <button role="tab" class="aba" class:ativa={aba === a.id} aria-selected={aba === a.id} title={a.nome} aria-label={a.nome} onclick={() => (aba = a.id)}><a.icone size={18} />{#if a.id === 'chat' && !chatAVista && naoLidasTotal > 0}<span class="selo-aba" role="status" aria-label="{naoLidasTotal} sussurro(s) não lido(s)">{naoLidasTotal}</span>{/if}</button>
      {/each}
    </div>
    {#if ehOffline}
      <div class="status offline" role="status"><WifiOff size={13} /> Modo offline: nada aqui é salvo na mesa. Você pode mover tokens, rolar dados e usar macros e a ficha; ao reconectar, só a ficha vai para a mesa.{#if !snapOff} (Esta campanha ainda não tem mapa salvo.){/if}<button onclick={onsair}>Sair</button></div>
    {/if}
    {#if textoStatus && rede && !mesaEncerrada}
      <div class="status" class:erro={redeSt.status !== 'reconectando'} role="status"><WifiOff size={13} /> {textoStatus}{#if redeSt.motivo && redeSt.status !== 'reconectando' && redeSt.status !== 'recusado'} {redeSt.motivo}{/if}
        {#if papel === 'jogador' && redeSt.status !== 'reconectando'}<button onclick={reconectar} disabled={reconectando}>{reconectando ? 'Reconectando...' : 'Reconectar'}</button><button onclick={onsair}>Sair</button>{/if}
      </div>
    {/if}
    <TocadorAudio bind:this={tocador} estado={audio?.estado ?? null} recebidoEm={audio?.recebidoEm ?? 0} {volumeLocal} bind:situacao={situacaoAudio} bind:erro={erroAudio} onfim={faixaTerminou} onerro={erroDoPlayer} />
    <PainelCombate ctrl={combate} {ehMestre} ficha={vinculada?.ficha} nomeAlvo={nomeAlvoEscolhido} onabrirficha={!ehMestre && vinculada ? () => (onabrirficha ? onabrirficha(vinculada!.id) : (aba = 'diario')) : undefined} />
    <div class="conteudo-aba">
      {#if aba === 'chat'}
        <ChatPainel preencher={chatPreenchido} {mensagens} {autores} bind:como={() => como, (v) => (comoEscolhido = v)} onenviar={enviarTexto} meuId={redeSt.meuId} alvos={alvosSus} destino={destinoSus} {naoLidas} ondestino={escolherDestino} combate={combateNoChat} />
      {:else if aba === 'jogadores'}
        <PainelJogadores
          {papel}
          estado={redeSt}
          anfitriao={papel === 'mestre' ? { info: infoMesa, ocupado: abrindo, erro: erroHost, disponivel: anfitriaoDisponivel(), porta, onabrir: abrirMesa, onfechar: fecharMesa } : undefined}
          onalterar={alterarPontosDe}
          homebrewPendente={papel === 'mestre' ? homebrewPendente : []}
          ondecidirhb={papel === 'mestre' ? decidirHomebrew : undefined}
          {livrosFora}
          onlivrofora={decidirLivro}
          registrados={papel === 'mestre' ? perfisReg : []}
          onremoverperfil={papel === 'mestre' ? removerPerfil : undefined}
          onesquecer={papel === 'mestre' ? esquecerComputador : undefined}
          oncolocar={papel === 'mestre' ? colocarJogador : undefined}
          meuId={redeSt.meuId}
          noMapa={(j) => (papel === 'mestre' ? !!tokenDoJogador(j) : tokensTodos.some((t) => t.meu === true))}
          onarrastar={(e, j) => {
            if (papel === 'mestre') arrastarCartao(e, j.resumo?.personagem || j.nome, (p) => colocarJogador(j, p), celulasDaFicha(fichaDoJogador(j)), tokenDoJogador(j)?.livre === true);
            else arrastarCartao(e, j.resumo?.personagem || j.nome, (p) => colocarMeuPersonagem(j, p), celulasDaFicha(vinculada?.ficha), tokensTodos.find((t) => t.meu === true)?.livre === true);
          }}
          abrir={abrirFicha}
          chaveNota={(id) => chaveNota(campanha.id, id)}
        />
      {:else if aba === 'ameacas'}
        {@render painelAmeacas()}
      {:else if aba === 'token'}
        <TokenPainel
          token={tokenDoMenu}
          editavel={ehMestre}
          {ehMestre}
          foco={focoToken}
          condicoes={condicoesCatalogo}
          racas={racasVisao}
          fontes={fontesDoTokenMenu}
          origens={ehMestre && tokenDoMenu ? combate.origens(tokenDoMenu.id) : []}
          onencerrar={ehMestre ? (id) => combate.encerrar(id) : undefined}
          acoesRolar={acoesDeRolar(tokenDoMenu)}
          onmudar={(patch) => tokenDoMenu && (patch.condicoes && tokenDoMenu.ligacao?.tipo === 'jogador' ? condicoesDoJogador(tokenDoMenu, patch.condicoes) : aplicarToken({ t: 'mudar', id: tokenDoMenu.id, patch }))}
          onpv={(alvo, valor) => tokenDoMenu && pontosDoToken(tokenDoMenu, alvo, valor)}
          onacenderluz={(tipo) => tokenDoMenu && mudarLuz((l) => adicionarFonte(l, { tipo, tokenId: tokenDoMenu.id, x: tokenDoMenu.x, y: tokenDoMenu.y }))}
          onmudarluz={(id, patch) => mudarLuz((l) => mudarFonte(l, id, patch))}
          onremoverluz={(id) => mudarLuz((l) => removerFonte(l, id))}
          onfechar={() => { menuTokenId = null; selecionados = []; aba = 'chat'; }}
        />
      {:else if aba === 'diario'}
        {@const grupo = redeSt.jogadores.filter((j) => j.papel === 'jogador')}
        {@const outro = grupo.find((j) => j.id === vendoId && j.id !== redeSt.meuId)}
        <div class="aba-ficha">
          {#if rede && grupo.length}
            <section class="grupo" aria-label="Quem está na mesa">
              <MesaAberta conectado={redeSt.status === 'conectado'} codigo={codigo} mestre={redeSt.jogadores.find((j) => j.papel === 'mestre') ?? null} nomeMestre={redeSt.campanha?.mestre ?? ''} jogadores={grupo.length}>
              <PainelJogadores
                compacto
                {papel}
                estado={redeSt}
                onalterar={alterarPontosDe}
                meuId={redeSt.meuId}
                noMapa={() => tokensTodos.some((t) => t.meu === true)}
                escolhido={outro?.id ?? redeSt.meuId}
                onescolher={(j) => (vendoId = j.id === redeSt.meuId ? '' : j.id)}
                onduplo={(j) => j.id === redeSt.meuId && vinculada && onabrirficha?.(vinculada.id)}
                onarrastar={(e, j) => arrastarCartao(e, j.resumo?.personagem || j.nome, (p) => colocarMeuPersonagem(j, p), celulasDaFicha(vinculada?.ficha), tokensTodos.find((t) => t.meu === true)?.livre === true)}
              />
              </MesaAberta>
            </section>
          {/if}
          {#if outro}
            <FichaPublica jogador={outro} chave={chaveNota(redeSt.campanha?.id ?? campanha.id, outro.id)} onvoltar={() => (vendoId = '')} />
          {:else}
            <Diario {fichas} {vinculada} {onvincular} comVisibilidade onpericia={rolarPericiaNoChat} onataque={rolarAtaqueNoChat} onatacar={!ehMestre && online ? (a) => mirarComFicha(a.chave) : undefined} lancaveis={idsLancaveis} onlancar={!ehMestre && online ? (id) => lancarMagia(id) : undefined} onusar={!ehMestre && online ? usarItem : undefined} onabrir={onabrirficha} onatributo={rolarAtributoNoChat} onalterar={(fi) => vinculada && onalterarficha?.(vinculada.id, fi)} onmensagem={mandarAoChat} />
          {/if}
        </div>
      {:else if aba === 'artes'}
        <div class="aba-artes">
          <h3>Artes</h3>
          {#if ehMestre}
            <p class="dica-artes">Clique numa imagem para colocá-la no centro do mapa, ou arraste até o ponto. Botão direito para mais opções (inclusive criar uma página nova com ela).</p>
            <button type="button" class="entregar" disabled={!usandoRede} title={usandoRede ? 'Carta, cartaz, mapa: abre na tela dos jogadores' : 'Abra a mesa aos jogadores para entregar'} onclick={() => (entregando = true)}><ScrollText size={15} /> Entregar um documento do Mundos</button>
            <ColocarComo valor={comoColocar} onescolher={escolherComo} />
            <GaleriaArtes onadicionar={(a, sh) => void usarArte(a, undefined, sh)} onenviada={(a) => void usarArte(a, undefined, false)} onsoltar={soltarArte} onmenu={(a, x, y) => (menuArte = { x, y, arte: a, pdf: false })} onmenupdf={(a, x, y) => (menuArte = { x, y, arte: a, pdf: true })} envio={(a) => (mimeDoEnvio(a.caminho) ? (usandoRede ? 'sim' : 'sem-mesa') : null)} onenviarjogadores={(a) => (enviando = a)} dica="Clique: no centro do mapa. Arraste: onde soltar. Shift = fundo. Botão direito: opções." />
            {#if avisoEnvio}<p class="dica-artes envio-erro" role="alert">{avisoEnvio}</p>{/if}
            {#if enviados.length}
              <details class="enviados" aria-label="Enviados aos jogadores" bind:open={enviadosAberto}>
                <summary>Enviados aos jogadores <small>{juntarPaginas(enviados).length} · {mb(enviados.reduce((s, x) => s + x.bytes, 0))}</small></summary>
                <ul>
                  {#each juntarPaginas(enviados) as g (g.itens[0].id)}
                    {@const e = g.itens[0]}
                    <li>
                      <span class="env-txt" title={`${g.nome}: ${e.para.map((p) => p.nome).join(', ')}`}><strong>{g.nome}</strong><small>{g.itens.length > 1 ? `${g.itens.length} páginas · ` : ''}{mb(g.itens.reduce((s, x) => s + x.bytes, 0))} · {e.para.map((p) => p.nome).join(', ')}</small></span>
                      {#if e.doc && usandoRede}<button title="Abrir de novo na tela de quem recebeu" aria-label={`Mostrar ${g.nome} de novo`} onclick={async () => { for (const x of g.itens) await mostrarDeNovo(x); }}>Mostrar</button>{/if}
                      <button title="Tirar dos jogadores" aria-label={`Tirar ${g.nome} dos jogadores`} onclick={() => g.itens.forEach((x) => tirarEnvio(x.id))}>Tirar</button>
                    </li>
                  {/each}
                </ul>
              </details>
            {/if}
            {#if enviando}
              <EnviarModal arquivo={rotuloDaArte(enviando)} jogadores={redeSt.jogadores.filter((j) => j.papel === 'jogador')} marcados={enviados.find((e) => e.caminho === enviando?.caminho)?.para.map((p) => p.id) ?? []} onenviar={(p) => void enviarPara(p)} onfechar={() => (enviando = null)} />
            {/if}
          {:else}
            <GaleriaJogador envios={redeSt.envios} arquivos={redeSt.arquivos} {noMapa} onpedir={(id) => rede?.pedirEnvio(id)} />
          {/if}
        </div>
      {:else if aba === 'playlist'}
        <PlaylistPainel
          extra={extraPlaylist}
          mestre={ehMestre}
          playlists={pls}
          audio={audio?.estado ?? null}
          situacao={situacaoAudio}
          erro={erroAudio}
          aviso={avisoPlaylist}
          bind:volumeLocal
          posicao={() => tocador?.posicao() ?? 0}
          duracao={() => tocador?.duracao() ?? 0}
          onadicionar={adicionarFaixa}
          onescolherlista={(id) => mudarPls(escolherLista(pls, id))}
          oncriarlista={() => mudarPls(criarLista(pls).estado)}
          oncapalista={(id, c) => mudarPls(definirCapaLista(pls, id, c))}
          onrenomearlista={(id, nome) => mudarPls(renomearLista(pls, id, nome))}
          onapagarlista={(id) => { const tocando = audioMestre ? listaDaFaixa(pls, audioMestre.estado.faixa.id)?.id : null; mudarPls(apagarLista(pls, id)); if (tocando === id) definirAudio(null); }}
          onmodo={(patch) => mudarPls(definirModoLista(pls, listaAtual(pls).id, patch))}
          ontocarlista={tocarPlaylist}
          onordem={(id, d) => mudarPls(reordenarFaixa(pls, id, d))}
          onmoverlista={(id, para) => mudarPls(moverFaixaParaLista(pls, id, para))}
          onremover={removerFaixa}
          onrepetir={alternarRepetir}
          ontocar={tocarFaixa}
          onpausar={() => mudarAudio({ tocando: false })}
          onretomar={() => mudarAudio({ tocando: true })}
          onparar={() => definirAudio(null)}
          onpasso={passoFaixa}
          onbuscar={(s) => mudarAudio({ pos: s })}
          onvolume={(v) => mudarAudio({ volume: limitarVolume(v) })}
        />
      {:else if aba === 'macros'}
        <MacrosPainel {macros} onmudar={mudarMacros} onrolar={rolarMacro} />
      {:else}
        <ConfigPainel {ehMestre} nomeApp={nomeUsuario} bind:volumeLocal onlimparchat={limparChat} combate={ehMestre ? { tudoAutomatico: combate.livro.tudoAutomatico, mostrarAlvo: combate.livro.mostrarAlvo, mudar: (c) => combate.configurar(c) } : undefined} />
      {/if}
    </div>
  </aside>
</div>

{#snippet painelAmeacas(solta = '', memoria = memoriaAmeacas)}
  <AmeacasPainel
    {mesaId}
    abrirId={solta ? null : focoAmeaca}
    {ameacas}
    urlImagem={urlDaAmeaca}
    onmudar={mudarAmeacas}
    oncolocar={(a) => colocarAmeaca(a)}
    onarrastar={(e, a) => arrastarCartao(e, a.dados.nome, (p, shift) => colocarAmeaca(a, p, shift), celulasDaAmeaca(a), false, '(oculta, camada do Mestre)')}
    onrolarataque={atacarComoAmeaca}
    onrolarteste={rolarTesteAmeaca}
    tokens={tokensDaAmeaca}
    tokenPadrao={tokenPadraoDaAmeaca}
    onrolardano={rolarDanoAmeaca}
    {memoria}
    {solta}
    onsoltar={solta ? undefined : soltarAmeaca}
    onjanela={noTauri() ? (id) => void janelaDaAmeaca(id) : undefined}
    onlancar={(a, chave, tokenId, oculto) => abrirMagiaDaAmeaca(a.id, chave, tokenId ?? tokenPadraoDaAmeaca(a.id), oculto)}
    onmensagem={mensagemDaAmeaca}
    onimagem={(a) => pedirImagemToken({ tipo: 'ameaca', id: a.id })}
  />
{/snippet}

{#snippet extraPlaylist()}
  {#if ehMestre && usandoRede}
    <details class="pl-liberados" aria-label="Quem pode controlar a playlist" bind:open={liberadosAberto}>
      <summary>Quem pode controlar <small>{quemPodeListar.filter((j) => liberados.some((l) => l.id === j.id)).length} de {quemPodeListar.length}</small></summary>
      {#each quemPodeListar as j (j.id)}
        <label title={j.nome}><input type="checkbox" checked={liberados.some((l) => l.id === j.id)} onchange={(e) => alternarLiberado(j, e.currentTarget.checked)} /> <span>{j.nome}</span></label>
      {:else}
        <p>Os jogadores aparecem aqui quando entram na mesa.</p>
      {/each}
    </details>
  {:else if !ehMestre && redeSt.playlistPode}
    <PlaylistJogador listas={redeSt.playlistListas} audio={audio?.estado ?? null} oncomando={(c) => rede?.comandoPlaylist(c)} />
  {/if}
{/snippet}

{#if entregando}
  {#await import('./EntregarDocumento.svelte') then m}
    <m.default jogadores={redeSt.jogadores.filter((j) => j.papel === 'jogador')} entregues={enviados} onentregar={entregar} onfechar={() => (entregando = false)} />
  {/await}
{/if}
{#if naTela.length}
  {@const lote = primeiroDaFila(naTela)}
  {@const p = paginaDoNome(lote[0].nome)}
  {#key `${p.base}|${p.de}|${p.de > 1 ? '' : lote[0].id}`}<DocumentoRecebido paginas={lote.map((e) => ({ id: e.id, url: redeSt.arquivos[e.id] }))} titulo={p.base} total={p.de} mais={naTela.length - lote.length} onfechar={() => (chegaram = chegaram.filter((x) => !lote.some((y) => y.id === x.id)))} />{/key}
{/if}

{#if menuArte}
  <!-- botão direito numa arte (aba Artes ou gaveta); na aba há também "Criar página nova" -->
  <MenuContexto x={menuArte.x} y={menuArte.y} rotulo="Menu da arte"
    itens={[...(menuArte.pdf ? [] : [...(menuArte.gaveta ? [] : [{ id: 'pagina', rotulo: 'Criar página nova' }]), ...ITENS_ARTE]), ...(!menuArte.gaveta && usandoRede && mimeDoEnvio(menuArte.arte.caminho) ? [{ id: 'enviar', rotulo: 'Enviar aos jogadores...' }]
      // PDF só tem a ação de enviar: sem a mesa aberta, o menu diz por quê (nunca vazio)
      : menuArte.pdf ? [{ id: 'sem-mesa', rotulo: 'Abra a mesa aos jogadores para enviar', desabilitado: true }] : [])]}
    onescolher={(id) => { const a = menuArte?.arte; menuArte = null; if (!a) return; if (id === 'enviar') enviando = a; else void arteComo(a, id as 'pagina' | ComoColocar); }} onfechar={() => (menuArte = null)} />
{/if}

{#if papel === 'jogador' && mesaEncerrada && redeSt.status !== 'conectado'}
  <div class="encerrada" role="alertdialog" aria-modal="true" aria-labelledby="enc-t">
    <div class="enc-caixa">
      <h2 id="enc-t">A mesa foi encerrada pelo mestre</h2>
      <p>Se o mestre abrir a mesa de novo, use Reconectar: você volta com a mesma ficha e o mesmo token.</p>
      {#if erroReconectar}<p class="enc-erro" role="alert">{erroReconectar}</p>{/if}
      <div class="enc-botoes">
        <button class="enc-sec" onclick={onsair}>Voltar ao início</button>
        <button class="enc-pri" onclick={reconectar} disabled={reconectando}>{reconectando ? 'Reconectando...' : 'Reconectar'}</button>
      </div>
    </div>
  </div>
{/if}

{#if criandoFicha}
  <div class="criar-ficha" role="dialog" aria-modal="true" aria-label="Criar ficha">
    {#key criandoFicha}
      <Assistente modo={criandoFicha} sistema={campanha.sistema} onconcluir={fichaCriadaNaMesa} oncancelar={() => (criandoFicha = null)} />
    {/key}
  </div>
{/if}

{#if fantasma}
  {#if fantasma.alvo}<div class="alvo-solta" style="left:{fantasma.alvo.x}px; top:{fantasma.alvo.y}px; width:{fantasma.alvo.lado}px; height:{fantasma.alvo.lado}px" aria-hidden="true"></div>{/if}
  <div class="fantasma" style="left:{fantasma.x + 12}px; top:{fantasma.y + 12}px" aria-hidden="true">{fantasma.rotulo}</div>
{/if}

<style>
  .caixa-queda { position: absolute; z-index: 4; top: 12px; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; max-width: min(340px, 80%); padding: 10px 14px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--painel); color: var(--texto); font-size: 13px; text-align: center; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35); }
  .caixa-queda p { margin: 0; color: var(--muted); font-size: 12px; }
  .caixa-queda.chamas { max-height: 60%; overflow-y: auto; }
  .caixa-queda.abaixo { top: 112px; }
  .caixa-queda .linha { display: flex; gap: 6px; }
  .caixa-queda button { padding: 5px 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 12.5px; cursor: pointer; }
  .caixa-queda button.pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .retomada { position: absolute; z-index: 5; left: 50%; bottom: 84px; transform: translateX(-50%); width: min(380px, calc(100% - 24px)); box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; padding: 10px 14px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--painel); color: var(--texto); font-size: 13px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35); }
  .retomada p { margin: 0; color: var(--muted); font-size: 12px; }
  .retomada .erro { color: var(--erro); }
  .retomada .linha { display: flex; flex-wrap: wrap; gap: 6px; }
  .retomada button { padding: 5px 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 12.5px; cursor: pointer; }
  .retomada button.pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .criar-ficha { position: fixed; inset: 0; z-index: 60; overflow: auto; background: var(--painel); }
  .encerrada { position: fixed; inset: 0; z-index: 9000; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .enc-caixa { width: min(420px, calc(100vw - 32px)); padding: 20px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); }
  .enc-caixa h2 { margin: 0 0 8px; font-family: var(--serif); font-weight: 400; font-size: 21px; }
  .enc-caixa p { margin: 0 0 12px; font-size: 13.5px; line-height: 1.5; }
  .enc-caixa .enc-erro { color: var(--erro); }
  .enc-botoes { display: flex; justify-content: flex-end; gap: 8px; }
  .enc-botoes button { padding: 7px 14px; border-radius: var(--raio); border: 1px solid var(--borda); background: none; color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  .enc-botoes .enc-pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .enc-botoes button:disabled { opacity: 0.6; cursor: wait; }
  .mesa { display: flex; flex-direction: row; flex: 1; min-height: 0; background: var(--janela); }
  .coluna { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; }
  .grupo-c { display: flex; flex-direction: column; gap: 6px; }
  .rot-c { font-size: 12px; font-weight: 600; color: var(--texto-2); }
  .linha-c { display: flex; flex-wrap: wrap; gap: 4px; }
  .bc { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 56px; height: 46px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf-2); color: var(--texto-2); cursor: pointer; }
  .bc:hover { background: var(--hover); color: var(--texto-forte); }
  .bc.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .bc .nm { font-size: 9.5px; line-height: 1; font-weight: 600; white-space: nowrap; }
  .sel-c { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 3px; min-height: 46px; color: var(--texto-2); }
  .sel-c .nm { font-size: 11.5px; font-weight: 600; }
  .sel-c select { max-width: 130px; padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 11.5px; }
  .linha-mapa { display: flex; flex: 1; min-height: 0; }
  .mapa { position: relative; flex: 1; min-width: 0; overflow: hidden; background: var(--mapa); cursor: default; touch-action: none; }
  .mapa.mao { cursor: grab; }
  .mapa.mao.arrastando { cursor: grabbing; }
  .btn-paginas { right: 12px; top: 12px; display: flex; align-items: center; gap: 8px; max-width: 280px; height: 40px; padding: 4px 10px 4px 4px; color: var(--texto); font-size: 13px; cursor: pointer; }
  .btn-paginas:hover { background: var(--hover); }
  .mini-pag { display: grid; place-items: center; flex: none; width: 48px; height: 30px; overflow: hidden; border-radius: var(--raio-p); background: var(--superf-2); color: var(--muted); }
  .mini-pag img { width: 100%; height: 100%; object-fit: cover; }
  .nome-pag { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .so-eu { flex: none; font-size: 10.5px; color: var(--aviso); }
  .nome-pagina { right: 12px; top: 12px; padding: 6px 12px; font-size: 13px; font-weight: 600; }
  .aviso-mapa { position: absolute; z-index: 6; left: 50%; top: 14px; transform: translateX(-50%); padding: 8px 14px; background: var(--painel); border: 1px solid var(--borda-forte); border-radius: var(--raio); font-size: 13px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); }
  .dica-porta { position: absolute; z-index: 6; left: 50%; bottom: 84px; transform: translateX(-50%); padding: 6px 12px; background: var(--painel); border: 1px solid var(--borda-forte); border-radius: var(--raio); font-size: 13px; pointer-events: none; }
  .dica-porta kbd { border: 1px solid currentColor; border-radius: 3px; padding: 0 5px; font-size: 12px; }
  .aviso-sus { position: absolute; z-index: 7; left: 14px; top: 14px; display: flex; align-items: center; gap: 8px; max-width: min(420px, 42%); padding: 8px 10px; background: var(--painel); border: 1px solid var(--aviso); border-radius: var(--raio); font-size: 13px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); }
  .aviso-sus .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .aviso-sus button { flex: none; border: 1px solid currentColor; border-radius: var(--raio-p); background: none; color: var(--aviso); font-size: 12px; cursor: pointer; padding: 2px 8px; }
  .aviso-sus .fecha { border: 0; padding: 0 4px; font-size: 16px; color: var(--muted); }
  .selo-aba { position: absolute; top: 2px; right: 6px; min-width: 15px; height: 15px; padding: 0 3px; box-sizing: border-box; border-radius: 999px; background: var(--aviso); color: var(--janela); font-size: 10px; font-weight: 700; line-height: 15px; text-align: center; }
  .aba { position: relative; }
  .aviso-mapa.erro { color: var(--erro); border-color: var(--erro); }
  .aviso-mapa button { margin-left: 8px; border: 1px solid currentColor; border-radius: var(--raio-p); background: none; color: inherit; font-size: 12px; cursor: pointer; }
  .solte { position: absolute; inset: 8px; z-index: 6; display: grid; place-items: center; border: 2px dashed var(--sage); border-radius: var(--raio); background: color-mix(in srgb, var(--painel) 70%, transparent); color: var(--texto-forte); font-size: 15px; pointer-events: none; }
  .alvo-solta { position: fixed; z-index: 49; pointer-events: none; transform: translate(-50%, -50%); box-sizing: border-box; border: 2px dashed var(--sage); border-radius: 50%; background: color-mix(in srgb, var(--sage) 22%, transparent); }
  .fantasma { position: fixed; z-index: 50; pointer-events: none; padding: 5px 10px; background: var(--painel); border: 1px solid var(--sage); border-radius: var(--raio); font-size: 12.5px; color: var(--texto); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); }
  .painel-fonte { position: absolute; z-index: 4; right: 12px; bottom: 76px; justify-content: flex-end; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; max-width: calc(100% - 24px); padding: 8px 10px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); font-size: 12px; color: var(--texto); }
  .painel-fonte label { display: flex; flex-direction: column; gap: 3px; color: var(--muted); font-size: 11.5px; }
  .painel-fonte select, .painel-fonte input { padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  .painel-fonte input { width: 64px; }
  .painel-nevoa input[type="range"] { width: 130px; padding: 0; }
  .painel-fonte button { padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .painel-fonte button:hover { background: var(--hover); }
  .dica-fonte { color: var(--muted); align-self: center; }
  .pilula-luz:not(.ver-como) { pointer-events: none; }
  .pilula-luz.ver-como { top: 12px; }
  .mapa.medindo :global([role='dialog'][aria-label='Medir']) { visibility: hidden; }
  .mapa.mediu :global([role='dialog'][aria-label='Medir']:not(:hover):not(:focus-within)) { opacity: 0.3; }
  .meus-tokens { position: absolute; inset: 0; pointer-events: none; }
  .pilula-luz.no-escuro { top: auto; bottom: 62px; }
  .pilula-luz.sem-luz { top: auto; bottom: 62px; max-width: 70%; text-align: center; }
  .pilula-luz { top: 44px; left: 50%; transform: translateX(-50%); padding: 5px 12px; font-size: 12.5px; z-index: 5; }
  .pilula-luz button { margin-left: 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .nome-novo { z-index: 8; transform: translateX(-50%); width: 130px; padding: 4px 8px; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  .comeco { position: absolute; z-index: 1; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(440px, calc(100% - 40px)); box-sizing: border-box; padding: 18px 20px; background: color-mix(in srgb, var(--painel) 96%, transparent); border: 1px solid var(--borda-forte); border-radius: var(--raio); box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5); text-align: center; }
  .comeco h2, .ajuda-mesa h2 { margin: 0 0 6px; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  .comeco p { margin: 0 0 12px; color: var(--texto-2); font-size: 13px; }
  .acoes-comeco { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 12px; }
  .acoes-comeco button { display: inline-flex; align-items: center; gap: 8px; padding: 9px 14px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage-escuro); color: var(--sage); font-size: 13.5px; font-weight: 600; cursor: pointer; }
  .acoes-comeco button:hover { background: var(--sage); color: var(--sobre-sage); }
  .comeco .dica-comeco { font-size: 12px; color: var(--muted); margin-bottom: 8px; }
  .dispensar, .ajuda-mesa > button { border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); padding: 4px 12px; font-size: 12px; cursor: pointer; }
  .ajuda-mesa { z-index: 7; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(460px, calc(100% - 40px)); max-height: calc(100% - 40px); overflow-y: auto; box-sizing: border-box; padding: 16px 20px; font-size: 13px; line-height: 1.5; }
  .ajuda-mesa :global(details) { margin: 0 0 12px; }
  .ajuda-mesa ul { margin: 0 0 12px; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }
  .pl-liberados { flex: none; padding-bottom: 8px; border-bottom: 1px solid var(--borda); }
  .pl-liberados[open] summary { margin-bottom: 4px; }
  .pl-liberados summary, .enviados summary { font-family: var(--serif); font-size: 15px; cursor: pointer; }
  .pl-liberados summary small, .enviados summary small { font-family: var(--sans); font-size: 11px; color: var(--muted); }
  .pl-liberados label { margin-top: 4px; display: flex; align-items: center; gap: 8px; min-width: 0; }
  .pl-liberados span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl-liberados p { margin: 0; color: var(--muted); font-size: 11.5px; }
  .enviados { max-height: 34%; overflow-y: auto; flex: none; font-size: 12px; }
  .enviados ul { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  .enviados li { display: flex; align-items: center; gap: 6px; }
  .env-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .env-txt strong, .env-txt small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .env-txt small { color: var(--muted); }
  .enviados button { padding: 3px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; font-size: 12px; }
  .envio-erro { color: var(--erro); }
  .entregar { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 7px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; font: inherit; font-size: 12.5px; }
  .entregar:hover:not(:disabled) { background: var(--hover); border-color: var(--sage); }
  .entregar:disabled { opacity: 0.5; cursor: default; }
  .aba-artes { height: 100%; box-sizing: border-box; padding: 12px; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
  .aba-artes h3 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .dica-artes { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.5; }

  .flutua { position: absolute; z-index: 2; background: color-mix(in srgb, var(--painel) 95%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); cursor: default; }
  .zoom { background: color-mix(in srgb, var(--painel) 95%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); }
  .alca { display: grid; place-items: center; width: 18px; height: 34px; color: var(--muted); cursor: grab; touch-action: none; }
  .alca:hover { color: var(--texto); }
  .ic { display: grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: var(--raio); background: none; color: var(--texto-2); cursor: pointer; padding: 0; }
  .ic:hover { background: var(--hover); color: var(--texto-forte); }
  .ic:disabled { opacity: 0.4; cursor: default; background: none; }
  /* triângulo de canto: o botão abre um painel de opções */
  @keyframes surge { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

  .zoom { display: flex; align-items: center; gap: 4px; padding: 4px 8px; }
  .zoom-pct { width: 64px; padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  .pct { min-width: 42px; text-align: center; font-size: 12px; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  input[type='range'] { width: 150px; accent-color: var(--sage); }

  .direita { position: relative; flex: none; display: flex; flex-direction: column; background: var(--painel-2); border-left: 1px solid var(--borda); }
  .alca-painel { position: absolute; top: 0; bottom: 0; left: -3px; width: 6px; cursor: col-resize; z-index: 5; touch-action: none; }
  .alca-painel::after { content: ''; position: absolute; top: 0; bottom: 0; left: 2px; width: 1px; background: transparent; transition: background-color 0.15s ease; }
  .alca-painel:hover::after, .alca-painel.ativa::after, .alca-painel:focus-visible::after { background: var(--alca); }
  .alca-painel:focus { outline: none; }
  .abas { display: flex; flex: none; gap: 4px; padding: 6px; border-bottom: 1px solid var(--borda); background: var(--superf); }
  .aba { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 34px; font-size: 12.5px; font-weight: 600; border: 0; border-radius: var(--raio); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .aba:hover { color: var(--texto-forte); background: var(--hover); }
  .aba.ativa { color: var(--sobre-sage); background: var(--sage); }
  .pilula-offline { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 5; pointer-events: none; padding: 4px 12px; border-radius: 999px; background: var(--aviso); color: var(--janela); font-size: 12px; font-weight: 600; }
  .status.offline button { margin-left: auto; }
  .status { display: flex; align-items: center; gap: 6px; flex: none; padding: 6px 12px; background: color-mix(in srgb, var(--aviso) 18%, transparent); color: var(--aviso); font-size: 12px; }
  .status.erro { background: color-mix(in srgb, var(--erro) 18%, transparent); color: var(--erro); }
  .status button { margin-left: auto; padding: 2px 10px; border: 1px solid currentColor; border-radius: var(--raio-p); background: none; color: inherit; font-size: 11.5px; cursor: pointer; }
  .conteudo-aba { flex: 1; min-height: 0; overflow: hidden; }
  .soltas { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
  .soltas > :global(.janela) { pointer-events: auto; }
  .aba-ficha { height: 100%; overflow-y: auto; }
  .aba-ficha .grupo { border-bottom: 1px solid var(--borda); }
</style>
