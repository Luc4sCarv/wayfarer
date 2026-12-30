// Recortes do mapa (Fase 8.1, "Separar camada"): peças recortadas da imagem de fundo (uma ponte, um telhado) que ficam
// como objetos nas camadas de token, alinhadas exatamente sobre o mapa. TS puro, sem UI.
//
// Um recorte é um objeto da página (`objetos.tokens`, `objetos.mestre` ou `objetos.frente`) com `tipo: 'recorte'`.
// (x, y) é o CENTRO da peça em px do mundo e `largura` x `altura` o tamanho dela no mundo: assim ela cai no mesmo
// lugar do pedaço de onde saiu, qualquer que seja a escala/posição do fundo. A ordem na lista da camada manda: o último
// desenha por cima, e recortes e tokens da mesma camada se misturam na mesma pilha (a ponte pode ficar por cima ou por
// baixo de um token só mudando a posição na pilha, ou de camada).
//
// Imagem (30/12, pedido do Lucas): o mesmo objeto serve de imagem solta no mapa (arte da galeria que não é token nem
// fundo). Os campos `rot`, `opacidade`, `espelho` e `encaixar` só existem quando fogem do padrão, então peças antigas
// são lidas e salvas como antes. Geometria (cantos, giro, tamanho) e histórico ficam em imagens.ts.
//
// Grupos (avaliação da Fase 8.1): `grupo` é só um nome ("Ponte", "Telhado"). Mostrar/ocultar por grupo é ligar/desligar
// `oculto` em todas as peças do grupo, sem estrutura nova na página; a Fase 9 (telhados somem ao entrar) usa o mesmo
// `grupo` para achar as peças. Peça oculta não vai aos jogadores.
import type { ObjetoMapa, Pagina } from './paginas';
import { ehCamadaToken, CAMADAS_TOKEN, MAX_TOKENS_CAMADA, normalizarGraus, type CamadaToken, type TokenImagem } from './tokens';

export interface Recorte extends ObjetoMapa {
  tipo: 'recorte';
  nome: string;
  /** tamanho da peça no mundo, em px */
  largura: number;
  altura: number;
  /** a peça PNG (arquivo no disco do mestre, id e tipo na rede) */
  imagem: TokenImagem;
  /** nome do grupo ("" = sem grupo) */
  grupo: string;
  /** escondida (a peça e o grupo): os jogadores não recebem */
  oculto?: boolean;
  /** travada: não se mexe nem se seleciona no mapa (o clique passa por ela); só no computador do mestre */
  travado?: boolean;
  /** graus, no sentido horário, em torno do centro (ausente = 0) */
  rot?: number;
  /** 0,1 a 1 (ausente = 1) */
  opacidade?: number;
  /** espelhada na horizontal */
  espelho?: boolean;
  /** encaixa na grade ao mover (desligado por padrão; só no computador do mestre) */
  encaixar?: boolean;
}

export const MAX_NOME_GRUPO = 40;
export const MAX_NOME_RECORTE = 60;
export const MAX_LADO_RECORTE = 100_000;
export const OPACIDADE_MIN = 0.1;

export const normalizarOpacidade = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(OPACIDADE_MIN, Math.round(v * 100) / 100)) : 1);

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ehNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const idRede = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const limpo = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '');

export const ehRecorte = (o: unknown): o is Recorte => ehObj(o) && o.tipo === 'recorte' && typeof o.id === 'string';

export interface DadosRecorte {
  id: string;
  imagem: TokenImagem;
  x?: number;
  y?: number;
  nome?: string;
  largura?: number;
  altura?: number;
  grupo?: string;
  oculto?: boolean;
  travado?: boolean;
  rot?: number;
  opacidade?: number;
  espelho?: boolean;
  encaixar?: boolean;
}
export function novoRecorte(base: DadosRecorte): Recorte {
  const rot = ehNum(base.rot) ? normalizarGraus(base.rot) : 0;
  const opacidade = normalizarOpacidade(base.opacidade);
  return {
    tipo: 'recorte',
    id: base.id,
    x: base.x ?? 0,
    y: base.y ?? 0,
    nome: limpo(base.nome, MAX_NOME_RECORTE) || 'Recorte',
    largura: Math.min(MAX_LADO_RECORTE, Math.max(1, base.largura ?? 1)),
    altura: Math.min(MAX_LADO_RECORTE, Math.max(1, base.altura ?? 1)),
    imagem: base.imagem,
    grupo: limpo(base.grupo, MAX_NOME_GRUPO),
    ...(base.oculto === true ? { oculto: true } : {}),
    ...(base.travado === true ? { travado: true } : {}),
    ...(rot ? { rot } : {}),
    ...(opacidade < 1 ? { opacidade } : {}),
    ...(base.espelho === true ? { espelho: true } : {}),
    ...(base.encaixar === true ? { encaixar: true } : {}),
  };
}

/** Lê um recorte (do disco ou da rede). Fora do formato => null. */
export function recorteDeJson(v: unknown): Recorte | null {
  if (!ehObj(v) || v.tipo !== 'recorte' || !idRede(v.id)) return null;
  const { x, y, largura, altura, imagem } = v;
  if (!ehNum(x) || !ehNum(y) || !ehNum(largura) || !ehNum(altura) || largura <= 0 || altura <= 0 || !ehObj(imagem) || !idRede(imagem.id)) return null;
  const mime = typeof imagem.mime === 'string' && /^(image\/[A-Za-z0-9+.-]{1,30}|video\/(webm|mp4))$/.test(imagem.mime) ? imagem.mime : 'image/png';
  return novoRecorte({
    id: v.id as string,
    x: Math.min(1e7, Math.max(-1e7, x)),
    y: Math.min(1e7, Math.max(-1e7, y)),
    nome: limpo(v.nome, MAX_NOME_RECORTE),
    largura,
    altura,
    imagem: { arquivo: typeof imagem.arquivo === 'string' ? imagem.arquivo : 'rede', id: imagem.id as string, mime },
    grupo: limpo(v.grupo, MAX_NOME_GRUPO),
    oculto: v.oculto === true,
    travado: v.travado === true,
    rot: ehNum(v.rot) ? v.rot : 0,
    opacidade: ehNum(v.opacidade) ? v.opacidade : 1,
    espelho: v.espelho === true,
    encaixar: v.encaixar === true,
  });
}

/** O que os jogadores recebem (sem o caminho e o nome do arquivo, sem a trava nem o encaixe: nada disso aparece para eles). */
export const recorteParaRede = (r: Recorte): Record<string, unknown> => ({
  tipo: 'recorte', id: r.id, x: r.x, y: r.y, largura: r.largura, altura: r.altura, imagem: { id: r.imagem.id, mime: r.imagem.mime }, grupo: r.grupo,
  ...(r.rot ? { rot: r.rot } : {}),
  ...(r.opacidade !== undefined ? { opacidade: r.opacidade } : {}),
  ...(r.espelho ? { espelho: true } : {}),
});

// ---------- consultas ----------
export const todosObjetos = (p: Pick<Pagina, 'objetos'>): { objeto: ObjetoMapa; camada: CamadaToken }[] =>
  CAMADAS_TOKEN.flatMap((camada) => p.objetos[camada].map((objeto) => ({ objeto, camada })));
export const recortesDaPagina = (p: Pick<Pagina, 'objetos'>): { recorte: Recorte; camada: CamadaToken }[] =>
  todosObjetos(p).flatMap((x) => (ehRecorte(x.objeto) ? [{ recorte: x.objeto, camada: x.camada }] : []));
export const objetoPorId = (p: Pick<Pagina, 'objetos'>, id: string) => todosObjetos(p).find((x) => x.objeto.id === id) ?? null;

export interface InfoGrupo {
  nome: string;
  total: number;
  /** quantas peças estão ocultas */
  ocultas: number;
}
/** Grupos da página, pela ordem em que aparecem (do primeiro ao último recorte). */
export function gruposDaPagina(p: Pick<Pagina, 'objetos'>): InfoGrupo[] {
  const mapa = new Map<string, InfoGrupo>();
  for (const { recorte } of recortesDaPagina(p)) {
    if (!recorte.grupo) continue;
    const g = mapa.get(recorte.grupo) ?? { nome: recorte.grupo, total: 0, ocultas: 0 };
    g.total++;
    if (recorte.oculto) g.ocultas++;
    mapa.set(recorte.grupo, g);
  }
  return [...mapa.values()];
}

// ---------- ações sobre a página ----------
const trocarObjetos = (p: Pagina, f: (o: ObjetoMapa, camada: CamadaToken) => ObjetoMapa | null): Pagina => {
  let mudou = false;
  const objetos = { ...p.objetos };
  for (const c of CAMADAS_TOKEN) {
    const nova = p.objetos[c].flatMap((o) => {
      const r = f(o, c);
      if (r !== o) mudou = true;
      return r ? [r] : [];
    });
    if (nova.length !== p.objetos[c].length || nova.some((o, i) => o !== p.objetos[c][i])) objetos[c] = nova;
  }
  return mudou ? { ...p, objetos } : p;
};

/** Põe recortes novos no topo da pilha da camada (cada um com id novo). Sem espaço na camada => a mesma página. */
export function adicionarRecortes(p: Pagina, recortes: readonly Recorte[], camada: CamadaToken): Pagina {
  const ja = new Set(todosObjetos(p).map((x) => x.objeto.id));
  const novos = recortes.filter((r) => !ja.has(r.id));
  if (!novos.length || p.objetos[camada].length + novos.length > MAX_TOKENS_CAMADA) return p;
  return { ...p, objetos: { ...p.objetos, [camada]: [...p.objetos[camada], ...novos] } };
}

export type PatchRecorte = Partial<Pick<Recorte, 'nome' | 'grupo' | 'oculto' | 'travado' | 'x' | 'y' | 'largura' | 'altura' | 'rot' | 'opacidade' | 'espelho' | 'encaixar'>>;
export function mudarRecorte(p: Pagina, id: string, patch: PatchRecorte): Pagina {
  return trocarObjetos(p, (o) => {
    if (o.id !== id || !ehRecorte(o)) return o;
    const prox = novoRecorte({ ...o, ...patch, id: o.id, imagem: o.imagem });
    return JSON.stringify(prox) === JSON.stringify(novoRecorte(o)) ? o : prox;
  });
}

export const removerObjetosPorId = (p: Pagina, ids: readonly string[]): Pagina => {
  const alvo = new Set(ids);
  return trocarObjetos(p, (o) => (alvo.has(o.id) ? null : o));
};

/** Mostra/oculta todas as peças de um grupo de uma vez. */
export function ocultarGrupo(p: Pagina, grupo: string, ocultar: boolean): Pagina {
  if (!grupo) return p;
  return trocarObjetos(p, (o) => {
    if (!ehRecorte(o) || o.grupo !== grupo || (o.oculto === true) === ocultar) return o;
    return novoRecorte({ ...o, oculto: ocultar, imagem: o.imagem });
  });
}

/** Renomeia um grupo (e junta com outro se o nome já existir). */
export function renomearGrupo(p: Pagina, de: string, para: string): Pagina {
  const nome = limpo(para, MAX_NOME_GRUPO);
  if (!de || nome === de) return p;
  return trocarObjetos(p, (o) => (ehRecorte(o) && o.grupo === de ? novoRecorte({ ...o, grupo: nome, imagem: o.imagem }) : o));
}

export interface PosicaoNaPilha {
  /** o objeto de referência (na camada de destino) */
  ref: string;
  /** coloca o item logo acima (mais para a frente) ou logo abaixo da referência */
  lado: 'acima' | 'abaixo';
}

/**
 * Leva um objeto (token ou recorte) para uma camada e uma posição da pilha: logo acima/abaixo de `ref`, ou no topo da
 * camada se `ref` for null. Funciona dentro da mesma camada (só reordena) e entre camadas. A camada Mapa não guarda objetos.
 * Sem mudança => a MESMA página.
 */
export function colocarNaPilha(p: Pagina, id: string, para: CamadaToken, pos: PosicaoNaPilha | null): Pagina {
  if (!ehCamadaToken(para)) return p;
  const origem = objetoPorId(p, id);
  if (!origem) return p;
  if (pos && pos.ref === id) return p;
  const saiDe = p.objetos[origem.camada].filter((o) => o.id !== id);
  const base = origem.camada === para ? saiDe : p.objetos[para];
  if (origem.camada !== para && base.length >= MAX_TOKENS_CAMADA) return p;
  let i = base.length;
  if (pos) {
    const k = base.findIndex((o) => o.id === pos.ref);
    if (k < 0) return p;
    i = pos.lado === 'acima' ? k + 1 : k;
  }
  const nova = [...base.slice(0, i), origem.objeto, ...base.slice(i)];
  if (origem.camada === para && nova.every((o, k) => o === p.objetos[para][k])) return p;
  const objetos = { ...p.objetos, [para]: nova };
  if (origem.camada !== para) objetos[origem.camada] = saiDe;
  return { ...p, objetos };
}

/**
 * Sobe/desce um passo na pilha de TODAS as camadas (Frente > Tokens): quando já está no topo da camada, "subir" leva
 * para a base da camada de cima, e "descer" no fundo da camada leva para o topo da de baixo. Nunca entra na camada do
 * Mestre sem querer (isso esconde da mesa; é pelo botão de ocultar). Devolve a mesma página se não há para onde ir.
 */
export function passoNaPilha(p: Pagina, id: string, sentido: 'subir' | 'descer'): Pagina {
  const o = objetoPorId(p, id);
  if (!o) return p;
  const lista = p.objetos[o.camada];
  const i = lista.findIndex((x) => x.id === id);
  if (sentido === 'subir') {
    if (i < lista.length - 1) return colocarNaPilha(p, id, o.camada, { ref: lista[i + 1].id, lado: 'acima' });
    if (o.camada === 'tokens') return colocarNaPilha(p, id, 'frente', p.objetos.frente.length ? { ref: p.objetos.frente[0].id, lado: 'abaixo' } : null);
    return p;
  }
  if (i > 0) return colocarNaPilha(p, id, o.camada, { ref: lista[i - 1].id, lado: 'abaixo' });
  if (o.camada === 'frente') {
    const t = p.objetos.tokens;
    return colocarNaPilha(p, id, 'tokens', t.length ? { ref: t[t.length - 1].id, lado: 'acima' } : null);
  }
  return p;
}
