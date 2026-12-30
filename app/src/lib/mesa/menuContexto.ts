// Menu de contexto (botão direito) da mesa: quais itens aparecem em cada lugar e para quem, e onde o menu fica na tela.
// TS puro, sem UI. A execução de cada item (pelo `id`) fica no MesaJogador; aqui só se decide a lista.
//
// Para estender (ex.: o "Separar camada" da Fase 8.1 está em `DEFS_MAPA`): acrescente uma definição em `DEFS_MAPA`
// (ou `DEFS_TOKEN`) com `soMestre` e, se precisar, `quando`. Nada mais muda na lista nem no componente.
import type { CamadaId } from './paginas';
import type { CamadaToken } from './tokens';

export interface ItemContexto {
  /** identificador da ação (ex.: 'token:duplicar'); itens `separador` não têm ação */
  id: string;
  rotulo: string;
  /** linha divisória (o rótulo é ignorado) */
  separador?: boolean;
  desabilitado?: boolean;
  perigo?: boolean;
  /** item de liga/desliga ou de escolha atual: mostra a marca */
  marcado?: boolean;
  /** submenu: o item só abre/fecha a lista (não executa nada) */
  filhos?: ItemContexto[];
  /** bloco de controles próprios (não é botão de ação): 'pvpm' = mini-controle de PV/PM; 'luz' = grupo Luz (abre/fecha). Quem desenha o menu entrega o conteúdo. */
  bloco?: 'pvpm' | 'luz';
}

export type AlvoContexto = 'token' | 'mapa' | 'pagina';

export interface ContextoToken {
  ehMestre: boolean;
  /** camada em que o token está */
  camada: CamadaToken;
  /** o usuário pode mexer neste token (mestre: camada ativa editável; jogador: token dele) */
  editavel: boolean;
  ligadoAJogador: boolean;
  /** token em posição livre */
  livre: boolean;
  /** a página encaixa tokens na grade */
  paginaEncaixa: boolean;
  /** quantos tokens a ação vai atingir (seleção) */
  quantos: number;
  /** a mesa está online (iniciativa em rede) */
  online: boolean;
  /** o token (ou todos os da seleção) está travado */
  travado: boolean;
  /** a camada do token está travada (destravar é pela camada) */
  camadaTravada: boolean;
  /** na pilha da camada: dá para subir / descer (com vários, algum deles) */
  podeFrente: boolean;
  podeTras: boolean;
  /** o token tem barra de PV e/ou PM (aparece o mini-controle no menu) */
  temBarras?: boolean;
  /** o token é do próprio jogador (ele altera o PV/PM dele pelo menu) */
  meu?: boolean;
  /** tem arquivo de imagem (dá para transformar em imagem solta) */
  temImagem?: boolean;
}

export interface ContextoMapa {
  ehMestre: boolean;
  camadaAtiva: CamadaId;
  /** a camada ativa aceita novos tokens */
  camadaDeTokens: boolean;
  paginaEncaixa: boolean;
  gradeVisivel: boolean;
  /** a camada ativa está travada */
  camadaTravada: boolean;
  /** a página tem imagem de fundo (dá para separar uma peça dela) */
  temFundo: boolean;
  /** há um desenho/texto/medida do usuário sob o ponto clicado */
  desenho?: boolean;
  /** o desenho clicado está compartilhado com a mesa */
  desenhoCompartilhado?: boolean;
  /** o desenho clicado é meu (só o dono tira o compartilhamento) */
  desenhoMeu?: boolean;
  /** dá para compartilhar agora (mestre, ou jogador conectado) */
  podeCompartilhar?: boolean;
  /** há algo copiado para colar (Ctrl+C na seleção em área) */
  podeColar?: boolean;
  /** há uma imagem travada sob o ponto (o clique passa por ela; o menu oferece destravar) */
  imagemTravada?: boolean;
}

/** Menu do botão direito numa imagem (ou peça recortada). */
export interface ContextoImagem {
  ehMestre: boolean;
  lugar: 'abaixo' | 'tokens' | 'mestre' | 'frente';
  oculta: boolean;
  opacidade: number;
  espelhada: boolean;
  encaixar: boolean;
  podeFrente: boolean;
  podeTras: boolean;
  podeColar: boolean;
}

/** Menu da seleção em área (botão direito sobre um item selecionado). */
export interface ContextoSelecao {
  ehMestre: boolean;
  /** quantos itens estão selecionados */
  quantos: number;
  /** há tokens na seleção */
  temTokens: boolean;
  /** a seleção tem o que configurar em lote (tokens, portas, desenhos) */
  configuravel: boolean;
  /** há algo copiado para colar */
  podeColar: boolean;
  /** todos os tokens da seleção estão travados */
  travados: boolean;
}

export interface ContextoPagina {
  ehMestre: boolean;
  ehAtual: boolean;
  ehDosJogadores: boolean;
  primeira: boolean;
  ultima: boolean;
  total: number;
  /** a lista está filtrada pela busca (não dá para reordenar) */
  filtrada: boolean;
}

const SEP = (id: string): ItemContexto => ({ id, rotulo: '', separador: true });

export interface DefItem<C> {
  id: string;
  rotulo: string | ((c: C) => string);
  soMestre?: boolean;
  quando?: (c: C) => boolean;
  desabilitado?: (c: C) => boolean;
  perigo?: boolean;
  bloco?: 'pvpm' | 'luz';
  marcado?: (c: C) => boolean;
  /** linha divisória antes deste item (só aparece se houver algo antes) */
  separadorAntes?: boolean;
}

/** Monta a lista: tira o que o papel não pode, aplica `quando` e não deixa separador solto no começo, fim ou duplicado. */
export function montarItens<C extends { ehMestre: boolean }>(defs: DefItem<C>[], c: C): ItemContexto[] {
  const saida: ItemContexto[] = [];
  for (const d of defs) {
    if (d.soMestre && !c.ehMestre) continue;
    if (d.quando && !d.quando(c)) continue;
    if (d.separadorAntes && saida.length && !saida[saida.length - 1].separador) saida.push(SEP(`sep-${d.id}`));
    saida.push({
      id: d.id,
      rotulo: typeof d.rotulo === 'function' ? d.rotulo(c) : d.rotulo,
      ...(d.desabilitado?.(c) ? { desabilitado: true } : {}),
      ...(d.perigo ? { perigo: true } : {}),
      ...(d.bloco ? { bloco: d.bloco } : {}),
      ...(d.marcado?.(c) ? { marcado: true } : {}),
    });
  }
  while (saida.length && saida[saida.length - 1].separador) saida.pop();
  return saida;
}

const NOME_CAMADA_TOKEN: Record<CamadaToken, string> = { tokens: 'Tokens', mestre: 'Mestre', frente: 'Frente' };
const outras = (c: ContextoToken) => (['tokens', 'mestre', 'frente'] as CamadaToken[]).filter((x) => x !== c.camada);
/** o mestre pode alterar o token agora: a camada é a ativa, e nem o token nem a camada estão travados */
const edita = (c: ContextoToken) => c.editavel && !c.travado && !c.camadaTravada;
const plural = (c: { quantos: number }, um: string, varios: string) => (c.quantos > 1 ? varios.replace('{n}', String(c.quantos)) : um);

/** Itens ao clicar com o botão direito num token. */
export const DEFS_TOKEN: DefItem<ContextoToken>[] = [
  { id: 'token:pvpm', rotulo: 'PV e PM', bloco: 'pvpm', quando: (c) => c.quantos === 1 && c.temBarras === true && (c.ehMestre || c.meu === true) },
  { id: 'token:luz', rotulo: 'Luz', bloco: 'luz', soMestre: true, quando: (c) => c.quantos === 1 },
  { id: 'token:menu', rotulo: 'Editar o token (barras, PV, condições...)', soMestre: true, quando: (c) => edita(c) && c.quantos === 1, separadorAntes: true },
  { id: 'token:ficha', rotulo: 'Abrir a ficha', soMestre: true, quando: (c) => c.ligadoAJogador && c.quantos === 1 },
  { id: 'token:imagem', rotulo: (c) => plural(c, 'Transformar em imagem', 'Transformar {n} em imagens'), soMestre: true, quando: (c) => edita(c) && c.temImagem === true },
  { id: 'token:iniciativa', rotulo: (c) => plural(c, 'Adicionar à iniciativa', 'Adicionar {n} à iniciativa'), soMestre: true, quando: (c) => edita(c) },
  { id: 'token:girar', rotulo: (c) => plural(c, 'Girar 45 graus', 'Girar {n} tokens 45 graus'), soMestre: true, quando: (c) => edita(c) },
  { id: 'token:duplicar', rotulo: (c) => plural(c, 'Duplicar', 'Duplicar {n} tokens'), soMestre: true, quando: (c) => edita(c) },
  { id: 'token:livre', rotulo: (c) => (c.livre ? 'Encaixar na grade' : 'Mover livre (sem grade)'), soMestre: true, quando: (c) => edita(c), separadorAntes: true, desabilitado: (c) => !c.livre && !c.paginaEncaixa },
  { id: 'token:ocultar', rotulo: (c) => plural(c, 'Ocultar dos jogadores', 'Ocultar {n} dos jogadores'), soMestre: true, quando: (c) => edita(c) && c.camada !== 'mestre' },
  { id: 'token:mostrar', rotulo: (c) => plural(c, 'Mostrar aos jogadores', 'Mostrar {n} aos jogadores'), soMestre: true, quando: (c) => edita(c) && c.camada === 'mestre' },
  ...(['tokens', 'mestre', 'frente'] as CamadaToken[]).map((alvo): DefItem<ContextoToken> => ({
    id: `token:camada:${alvo}`, rotulo: `Enviar para a camada ${NOME_CAMADA_TOKEN[alvo]}`, soMestre: true, quando: (c) => edita(c) && outras(c).includes(alvo) && !(alvo === 'tokens' && c.camada === 'mestre') && !(alvo === 'mestre' && c.camada === 'tokens'),
  })),
  { id: 'token:travar', rotulo: (c) => plural(c, c.travado ? 'Destravar' : 'Travar', c.travado ? 'Destravar {n} tokens' : 'Travar {n} tokens'), soMestre: true, quando: (c) => c.editavel && !c.camadaTravada },
  { id: 'token:destravarcamada', rotulo: 'Destravar a camada', soMestre: true, quando: (c) => c.editavel && c.camadaTravada },
  { id: 'token:ordem:topo', rotulo: 'Trazer para o topo', soMestre: true, quando: edita, desabilitado: (c) => !c.podeFrente, separadorAntes: true },
  { id: 'token:ordem:frente', rotulo: 'Trazer para a frente', soMestre: true, quando: edita, desabilitado: (c) => !c.podeFrente },
  { id: 'token:ordem:tras', rotulo: 'Mandar para trás', soMestre: true, quando: edita, desabilitado: (c) => !c.podeTras },
  { id: 'token:ordem:fundo', rotulo: 'Mandar para o fundo', soMestre: true, quando: edita, desabilitado: (c) => !c.podeTras },
  { id: 'token:centralizar', rotulo: 'Centralizar a visão aqui', separadorAntes: true },
  { id: 'token:ping', rotulo: 'Ping aqui' },
  { id: 'token:excluir', rotulo: (c) => plural(c, 'Excluir', 'Excluir {n} tokens'), soMestre: true, quando: (c) => edita(c), perigo: true, separadorAntes: true },
];

/** Itens ao clicar com o botão direito no mapa vazio. */
export const DEFS_MAPA: DefItem<ContextoMapa>[] = [
  { id: 'mapa:apagardesenho', rotulo: (c) => (c.desenhoCompartilhado ? 'Apagar este desenho (compartilhado)' : 'Apagar este desenho'), quando: (c) => c.desenho === true, perigo: true },
  { id: 'mapa:compartilhardesenho', rotulo: 'Compartilhar com a mesa', quando: (c) => c.desenho === true && !c.desenhoCompartilhado && c.podeCompartilhar === true },
  { id: 'mapa:descompartilhardesenho', rotulo: 'Deixar só para mim', quando: (c) => c.desenho === true && c.desenhoCompartilhado === true && c.desenhoMeu === true },
  { id: 'mapa:colar', rotulo: 'Colar aqui', quando: (c) => c.podeColar === true },
  { id: 'mapa:destravarimagem', rotulo: 'Destravar a imagem', soMestre: true, quando: (c) => c.imagemTravada === true },
  { id: 'mapa:ping', rotulo: 'Ping aqui' },
  { id: 'mapa:centralizar', rotulo: 'Centralizar a visão aqui' },
  { id: 'mapa:token', rotulo: 'Adicionar token aqui', soMestre: true, quando: (c) => c.camadaDeTokens, separadorAntes: true },
  { id: 'mapa:camada:tokens', rotulo: 'Camada ativa: Tokens', soMestre: true, marcado: (c) => c.camadaAtiva === 'tokens', separadorAntes: true },
  { id: 'mapa:camada:mestre', rotulo: 'Camada ativa: Mestre', soMestre: true, marcado: (c) => c.camadaAtiva === 'mestre' },
  { id: 'mapa:camada:mapa', rotulo: 'Camada ativa: Mapa', soMestre: true, marcado: (c) => c.camadaAtiva === 'mapa' },
  { id: 'mapa:camada:frente', rotulo: 'Camada ativa: Frente', soMestre: true, marcado: (c) => c.camadaAtiva === 'frente' },
  { id: 'mapa:travar', rotulo: (c) => (c.camadaTravada ? 'Destravar a camada ativa' : 'Travar a camada ativa'), soMestre: true, quando: (c) => c.camadaAtiva !== 'luz' },
  { id: 'mapa:grade', rotulo: 'Mostrar a grade', marcado: (c) => c.gradeVisivel, separadorAntes: true },
  { id: 'mapa:encaixar', rotulo: 'Encaixar tokens na grade', soMestre: true, marcado: (c) => c.paginaEncaixa },
  { id: 'mapa:separar', rotulo: 'Separar camada aqui...', soMestre: true, quando: (c) => c.temFundo, separadorAntes: true },
];

export const OPACIDADES = [100, 75, 50, 25];
const NOME_LUGAR: Record<ContextoImagem['lugar'], string> = { abaixo: 'Abaixo dos tokens', tokens: 'Tokens', mestre: 'Mestre', frente: 'Frente' };
/** Itens ao clicar com o botão direito numa imagem. */
export const DEFS_IMAGEM: DefItem<ContextoImagem>[] = [
  { id: 'img:ordem:frente', rotulo: 'Trazer para a frente', soMestre: true, desabilitado: (c) => !c.podeFrente },
  { id: 'img:ordem:tras', rotulo: 'Mandar para trás', soMestre: true, desabilitado: (c) => !c.podeTras },
  ...(['abaixo', 'tokens', 'mestre', 'frente'] as const).map((alvo): DefItem<ContextoImagem> => ({ id: `img:camada:${alvo}`, rotulo: NOME_LUGAR[alvo], soMestre: true, marcado: (c) => c.lugar === alvo })),
  ...OPACIDADES.map((n): DefItem<ContextoImagem> => ({ id: `img:opacidade:${n}`, rotulo: `${n}%`, soMestre: true, marcado: (c) => Math.round(c.opacidade * 100) === n })),
  { id: 'img:travar', rotulo: 'Travar', soMestre: true, separadorAntes: true },
  { id: 'img:ocultar', rotulo: (c) => (c.oculta ? 'Mostrar aos jogadores' : 'Ocultar dos jogadores'), soMestre: true },
  { id: 'img:espelhar', rotulo: 'Espelhar', soMestre: true, marcado: (c) => c.espelhada },
  { id: 'img:encaixar', rotulo: 'Encaixar na grade', soMestre: true, marcado: (c) => c.encaixar },
  { id: 'img:token', rotulo: 'Transformar em token', soMestre: true, separadorAntes: true },
  { id: 'img:fundo', rotulo: 'Transformar em fundo', soMestre: true },
  { id: 'img:copiar', rotulo: 'Copiar', soMestre: true, separadorAntes: true },
  { id: 'img:recortar', rotulo: 'Recortar', soMestre: true },
  { id: 'sel:colar', rotulo: 'Colar aqui', soMestre: true, desabilitado: (c) => !c.podeColar },
  { id: 'img:duplicar', rotulo: 'Duplicar', soMestre: true },
  { id: 'img:apagar', rotulo: 'Apagar', soMestre: true, perigo: true, separadorAntes: true },
];
export const itensDaImagem = (c: ContextoImagem) => montarItens(DEFS_IMAGEM, c);
export const GRUPOS_IMAGEM = [
  { id: 'grupo:imgcamada', rotulo: 'Mudar de camada', prefixo: 'img:camada:' },
  { id: 'grupo:imgopacidade', rotulo: 'Opacidade', prefixo: 'img:opacidade:' },
];

const itensN = (c: { quantos: number }, um: string, varios: string) => (c.quantos > 1 ? varios.replace('{n}', String(c.quantos)) : um);
/** Itens ao clicar com o botão direito num item selecionado (a seleção em área). */
export const DEFS_SELECAO: DefItem<ContextoSelecao>[] = [
  { id: 'sel:copiar', rotulo: (c) => itensN(c, 'Copiar', 'Copiar {n} itens') },
  { id: 'sel:recortar', rotulo: (c) => itensN(c, 'Recortar', 'Recortar {n} itens') },
  { id: 'sel:colar', rotulo: 'Colar aqui', desabilitado: (c) => !c.podeColar },
  { id: 'sel:duplicar', rotulo: (c) => itensN(c, 'Duplicar', 'Duplicar {n} itens') },
  { id: 'sel:configurar', rotulo: 'Configurar em lote...', quando: (c) => c.configuravel, separadorAntes: true },
  { id: 'sel:iniciativa', rotulo: 'Adicionar tokens à iniciativa', soMestre: true, quando: (c) => c.temTokens },
  { id: 'sel:girar', rotulo: 'Girar os tokens 45 graus', soMestre: true, quando: (c) => c.temTokens },
  ...(['tokens', 'mestre', 'frente'] as CamadaToken[]).map((alvo): DefItem<ContextoSelecao> => ({ id: `sel:camada:${alvo}`, rotulo: `Enviar os tokens para a camada ${NOME_CAMADA_TOKEN[alvo]}`, soMestre: true, quando: (c) => c.temTokens })),
  { id: 'sel:travar', rotulo: (c) => (c.travados ? 'Destravar os tokens' : 'Travar os tokens'), soMestre: true, quando: (c) => c.temTokens },
  { id: 'sel:apagar', rotulo: (c) => itensN(c, 'Apagar', 'Apagar {n} itens'), perigo: true, separadorAntes: true },
];

/** Itens ao clicar com o botão direito no card de uma página (só o mestre tem o menu de páginas). */
export const DEFS_PAGINA: DefItem<ContextoPagina>[] = [
  { id: 'pagina:abrir', rotulo: 'Abrir para editar', soMestre: true, desabilitado: (c) => c.ehAtual },
  { id: 'pagina:jogadores', rotulo: 'Levar os jogadores para cá', soMestre: true, desabilitado: (c) => c.ehDosJogadores },
  { id: 'pagina:renomear', rotulo: 'Renomear', soMestre: true, separadorAntes: true },
  { id: 'pagina:duplicar', rotulo: 'Duplicar', soMestre: true },
  { id: 'pagina:antes', rotulo: 'Mover para antes', soMestre: true, quando: (c) => !c.filtrada, desabilitado: (c) => c.primeira, separadorAntes: true },
  { id: 'pagina:depois', rotulo: 'Mover para depois', soMestre: true, quando: (c) => !c.filtrada, desabilitado: (c) => c.ultima },
  { id: 'pagina:apagar', rotulo: 'Apagar', soMestre: true, perigo: true, desabilitado: (c) => c.total <= 1, separadorAntes: true },
];

export const itensDoToken = (c: ContextoToken) => montarItens(DEFS_TOKEN, c);
export const itensDaSelecao = (c: ContextoSelecao) => montarItens(DEFS_SELECAO, c);

/**
 * Junta itens do mesmo assunto num submenu (a lista do token passa de 15 itens): a camada de destino e a ordem de
 * empilhamento. O submenu fica no lugar do primeiro item do grupo; as ações continuam as mesmas (pelo id dos filhos).
 */
export function agruparItens(itens: ItemContexto[], grupos: { id: string; rotulo: string; prefixo: string }[]): ItemContexto[] {
  const saida: ItemContexto[] = [];
  for (const it of itens) {
    const g = grupos.find((x) => it.id.startsWith(x.prefixo));
    if (!g) {
      saida.push(it);
      continue;
    }
    let pai = saida.find((x) => x.id === g.id);
    if (!pai) {
      pai = { id: g.id, rotulo: g.rotulo, filhos: [] };
      saida.push(pai);
    }
    pai.filhos!.push(it);
  }
  for (const it of saida) if (it.filhos && it.filhos.every((f) => f.desabilitado)) it.desabilitado = true;
  return saida;
}
export const GRUPOS_TOKEN = [
  { id: 'grupo:camada', rotulo: 'Enviar para a camada', prefixo: 'token:camada:' },
  { id: 'grupo:ordem', rotulo: 'Ordem de empilhamento', prefixo: 'token:ordem:' },
];
/** O que se usa pouco no token vai para "Mais opções", para o menu ficar curto. */
const MAIS_DO_TOKEN = new Set(['token:imagem', 'token:girar', 'token:duplicar', 'token:livre', 'token:travar', 'token:destravarcamada', 'token:centralizar', 'token:ping']);
export function encurtarMenuToken(itens: ItemContexto[]): ItemContexto[] {
  const resto = itens.filter((i) => MAIS_DO_TOKEN.has(i.id));
  if (resto.length < 3) return itens;
  const saida: ItemContexto[] = [];
  for (const i of itens) {
    if (MAIS_DO_TOKEN.has(i.id)) continue;
    if (i.id === 'token:excluir') saida.push({ id: 'grupo:mais', rotulo: 'Mais opções', filhos: resto });
    saida.push(i);
  }
  if (!saida.some((i) => i.id === 'grupo:mais')) saida.push({ id: 'grupo:mais', rotulo: 'Mais opções', filhos: resto });
  // sem divisórias sobrando (no começo, no fim ou em dobro)
  return saida.filter((i, n) => !i.separador || (n > 0 && n < saida.length - 1 && !saida[n - 1].separador));
}

export const itensDoMapa = (c: ContextoMapa) => montarItens(DEFS_MAPA, c);
export const itensDaPagina = (c: ContextoPagina) => montarItens(DEFS_PAGINA, c);

/** Posição (px da janela) do menu de tamanho l x a aberto em (x, y): vira para cima/esquerda se não couber, e nunca sai da tela. */
export function posicaoMenu(x: number, y: number, l: number, a: number, janelaL: number, janelaA: number, margem = 6): { x: number; y: number } {
  const lim = (v: number, tam: number, janela: number) => Math.max(margem, Math.min(v, janela - tam - margem));
  const px = x + l + margem > janelaL ? x - l : x;
  const py = y + a + margem > janelaA ? y - a : y;
  return { x: lim(px, l, janelaL), y: lim(py, a, janelaA) };
}

/**
 * Onde fica o menu na vertical: abaixo do cursor se couber, senão acima; se não couber em nenhum lado, no lado com
 * mais espaço, com a altura limitada (`altMax`) e rolagem, em vez de colar no topo da tela longe do cursor.
 */
export function posicaoVertical(y: number, a: number, janelaA: number, margem = 6, topo = 0): { y: number; altMax: number | null } {
  // `topo`: até onde o menu pode subir (a barra de turno fica acima disso)
  const alto = Math.max(margem, topo);
  const abaixo = janelaA - y - margem;
  const acima = y - alto;
  if (a <= abaixo) return { y, altMax: null };
  if (a <= acima) return { y: y - a, altMax: null };
  if (abaixo >= acima) return { y, altMax: Math.max(80, abaixo) };
  const h = Math.max(80, acima);
  return { y: Math.max(alto, y - h), altMax: h };
}

/**
 * O menu nativo do WebView (Voltar, Atualizar, Salvar como...) só é útil em campos de texto (copiar/colar).
 * `el` é o alvo do evento; aceita qualquer coisa com `closest`, para testar sem DOM.
 */
export function permiteMenuNativo(el: { closest?: (s: string) => unknown } | null | undefined): boolean {
  return !!el?.closest?.('input:not([type="range"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="color"]), textarea, [contenteditable="true"], [contenteditable=""]');
}

/**
 * Clique num item do menu: executa a ação ANTES de fechar. Quem abriu o menu guarda o contexto (o token, o ponto, a
 * página) num estado que o fechamento zera; fechar primeiro fazia a ação ler um contexto vazio e não acontecer nada
 * (bug da 8.0.4: o menu abria, mas nenhum item funcionava).
 */
export function acionarItem(id: string, onescolher: (id: string) => void, onfechar: () => void): void {
  try {
    onescolher(id);
  } finally {
    onfechar();
  }
}

/**
 * Configurações → "Ordenar as ações do token em ordem alfabética": ordena os itens dentro de cada grupo (entre
 * separadores), sem misturar os grupos; "perigo" (Excluir) continua no fim do grupo dele.
 */
export function ordenarItens(itens: ItemContexto[]): ItemContexto[] {
  const saida: ItemContexto[] = [];
  let grupo: ItemContexto[] = [];
  const fecha = () => {
    grupo.sort((a, b) => Number(a.perigo === true) - Number(b.perigo === true) || a.rotulo.localeCompare(b.rotulo, 'pt-BR', { sensitivity: 'base' }));
    saida.push(...grupo);
    grupo = [];
  };
  for (const i of itens) {
    if (i.separador) {
      fecha();
      saida.push(i);
    } else grupo.push(i);
  }
  fecha();
  return saida;
}
