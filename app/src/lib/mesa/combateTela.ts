// O que as telas do combate precisam decidir (TS puro): o que o mestre sabe do alvo, quem pode atacar quem,
// quando o ataque é escondido e quando o painel pode trocar sozinho para a ficha da vez.
import { textoExtraComTipo, type DanoExtra } from '../dados';
import { calcular } from '../regras/calculos';
import { juntarDefesas } from '../regras/defesas';
import { defesasDaAmeaca, defesasDaFicha, defesasDasCondicoes } from '../regras/defesasFicha';
import { ameacaComCondicoes } from '../regras/condicoesAmeaca';
import type { Catalogo, Ficha } from '../regras/tipos';
import { ataquesRolaveis, type AmeacaMestre } from './ameacas';
import type { AlvoCombate } from './combateMestre';
import type { Pagina } from './paginas';
import { todosTokens, type Token } from './tokens';
import type { CenaMagia, InfoAlvoMagia } from './combateMagia';
import { paraCelulas } from './combateMagia';
import { metrosPorCelula } from '../regras/magias/area';
import { ARMADURAS_DE_METAL, resistenciaContraMagia } from '../regras/magias/resolver';
import { espectadorDoToken, fontesDaPagina, nivelNoPonto, paginaComoJogador, poligonosDasFontes, poligonosDaVisao, semTokensNaNevoa, type CenaLuz } from './visaoMesa';

/** Um ataque que o atacante pode escolher. */
export interface OpcaoAtaque {
  /** ficha: a chave do ataque; ameaça: "nome do ataque" com a lista (c = corpo a corpo, d = à distância) */
  id: string;
  rotulo: string;
}

const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const danoDaOpcao = (x: { dano: string; extra?: DanoExtra }) => (x.extra ? `${x.dano}, extra ${textoExtraComTipo(x.extra)}` : x.dano);

export function opcoesDaFicha(f: Ficha, cat: Catalogo): OpcaoAtaque[] {
  return calcular(f, cat).ataques.filter((a) => !a.indisponivel).map((a) => ({ id: a.chave, rotulo: `${a.nome} ${sinal(a.teste.total)} (${danoDaOpcao(a)})` }));
}

export const idAtaqueAmeaca = (nome: string, aDistancia: boolean) => `${aDistancia ? 'd' : 'c'}:${nome}`;

/** Os números da ameaça com as condições de um token dela (a opção "à risca" é a da ameaça). */
export const contaDaAmeaca = (a: AmeacaMestre, condicoes: readonly string[], cat: Pick<Catalogo, 'condicoes' | 'pericias'>) => ameacaComCondicoes(a.dados, condicoes, cat, a.livroARisca !== false);

/** `token`: as condições de quem vai atacar (sem ele, os números do bloco). */
export function opcoesDaAmeaca(a: AmeacaMestre, token?: { condicoes: readonly string[]; cat: Catalogo }): OpcaoAtaque[] {
  const c = token && contaDaAmeaca(a, token.condicoes, token.cat);
  return ataquesRolaveis(a.dados).map((x) => {
    const aDistancia = x.alcance === 'distancia';
    const atual = c ? c.ataque(x, aDistancia).ataque : x;
    return { id: idAtaqueAmeaca(x.nome, aDistancia), rotulo: `${x.nome} ${atual.bonus} (${danoDaOpcao(x)})` };
  });
}

export const ataqueRolavelPorId = (a: AmeacaMestre, id: string) => ataquesRolaveis(a.dados).find((x) => idAtaqueAmeaca(x.nome, x.alcance === 'distancia') === id);

export const ameacaDoToken = (t: Token, ameacas: readonly AmeacaMestre[]): AmeacaMestre | null => (t.ligacao?.tipo === 'ameaca' ? (ameacas.find((a) => a.id === (t.ligacao as { id: string }).id) ?? null) : null);

export interface FontesDoAlvo {
  pagina: Pagina | null;
  ameacas: readonly AmeacaMestre[];
  /** jogador dono do token e a ficha que ele mandou (null = token sem jogador conectado) */
  jogadorDoToken(t: Token): { id: string; ficha: Ficha | null } | null;
  catalogo: Catalogo;
}

/** O que o mestre sabe do token alvo. null = sem ficha: não há Defesa para comparar. */
export function lerAlvo(f: FontesDoAlvo, tokenId: string): AlvoCombate | null {
  const t = f.pagina ? todosTokens(f.pagina).find((x) => x.token.id === tokenId)?.token : undefined;
  if (!t) return null;
  const am = ameacaDoToken(t, f.ameacas);
  if (am) {
    const pv = t.barras.pv;
    // ameaça: as condições são as do token
    const c = contaDaAmeaca(am, t.condicoes, f.catalogo);
    const base = defesasDaAmeaca(am.dados).defesas;
    const defesas = am.livroARisca === false ? base : juntarDefesas(base, defesasDasCondicoes(t.condicoes, f.catalogo));
    return { nome: t.nome || am.dados.nome, jogadorId: null, defesa: Number(c.dados.defesa) || 0, defesas, pv: pv ? pv.v : null, pvMax: pv ? pv.max : Number(am.dados.pv) || 0, ...(c.notaDefesa ? { notaDefesa: c.notaDefesa } : {}), ...(c.caido ? { caido: c.caido } : {}) };
  }
  const j = f.jogadorDoToken(t);
  if (!j?.ficha) return null;
  // jogador: só a ficha (as condições do token são cópia das dela; somar as duas contaria duas vezes)
  const d = calcular(j.ficha, f.catalogo);
  return { nome: j.ficha.nome.trim() || t.nome, jogadorId: j.id, defesa: d.defesa.total, defesas: defesasDaFicha(j.ficha, f.catalogo).defesas, pv: j.ficha.pvAtual ?? d.pvMax.total, pvMax: d.pvMax.total, ...(d.notaDefesa ? { notaDefesa: d.notaDefesa } : {}), ...(d.defesaCaido ? { caido: d.defesaCaido } : {}) };
}

const numeroDe = (t: string) => Number(String(t).trim().replace('−', '-').replace(/^\+/, '')) || 0;

/** O que se aplica numa ficha de jogador que é alvo (ou quem lança) de uma magia. */
export function alvoMagiaDaFicha(f: Ficha, jogadorId: string, cat: Catalogo, nome = ''): InfoAlvoMagia {
  const d = calcular(f, cat);
  const teste = (id: string) => d.pericias.find((p) => p.id === id)?.calculo.total ?? 0;
  return {
    nome: f.nome.trim() || nome, jogadorId, temFicha: true, defesas: defesasDaFicha(f, cat).defesas, pv: f.pvAtual ?? d.pvMax.total, pvMax: d.pvMax.total,
    condicoes: f.condicoes, condicoesMagia: f.condicoesMagia ?? [], testes: { fortitude: teste('fortitude'), reflexos: teste('reflexos'), vontade: teste('vontade') },
    livro: f.livroARisca !== false, tamanho: d.tamanho, armaduraDeMetal: !!f.armadura && ARMADURAS_DE_METAL.has(f.armadura.id),
  };
}

/** O que o mestre sabe de um token atingido por magia. null = jogador cuja ficha não chegou. */
export function lerAlvoMagia(f: FontesDoAlvo, tokenId: string): InfoAlvoMagia | null {
  const t = f.pagina ? todosTokens(f.pagina).find((x) => x.token.id === tokenId)?.token : undefined;
  if (!t) return null;
  const am = ameacaDoToken(t, f.ameacas);
  const pv = t.barras.pv;
  const base = { nome: t.nome, jogadorId: null, pv: pv ? pv.v : null, pvMax: pv ? pv.max : 0, condicoes: t.condicoes, condicoesMagia: t.condicoesMagia ?? [], sustentos: t.sustentos, tamanho: t.categoria };
  if (am) {
    const c = contaDaAmeaca(am, t.condicoes, f.catalogo);
    const bloco = defesasDaAmeaca(am.dados).defesas;
    const livro = am.livroARisca !== false;
    return {
      ...base, nome: t.nome || am.dados.nome, pvMax: base.pvMax || Number(am.dados.pv) || 0, temFicha: true, livro,
      defesas: livro ? juntarDefesas(bloco, defesasDasCondicoes(t.condicoes, f.catalogo)) : bloco,
      testes: { fortitude: numeroDe(c.dados.fortitude), reflexos: numeroDe(c.dados.reflexos), vontade: numeroDe(c.dados.vontade) },
      resistenciaMagia: resistenciaContraMagia(am.dados.resistencias),
    };
  }
  const j = f.jogadorDoToken(t);
  if (j?.ficha) return alvoMagiaDaFicha(j.ficha, j.id, f.catalogo, t.nome);
  if (t.ligacao?.tipo === 'jogador') return null;
  return { ...base, temFicha: false, defesas: juntarDefesas(), testes: { fortitude: 0, reflexos: 0, vontade: 0 }, livro: true };
}

const ehDeJogador = (t: Token) => !!t.dono || t.ligacao?.tipo === 'jogador' || t.meu === true || t.aliado === true;

/**
 * Os tokens da página na conta da magia (em células) e quais os jogadores não veem: camada do Mestre, camada
 * invisível, névoa manual, ou fora da luz/visão de todos os tokens de jogador.
 */
export function cenaMagia(p: Pagina): CenaMagia {
  const comDono = (t: Token) => !!t.dono;
  let vista = p;
  if (p.luz.ativa) {
    const poligonos = poligonosDaVisao(p, fontesDaPagina(p, comDono));
    let cena: CenaLuz | null = null;
    if (p.luz.ambiente !== 'claro') {
      const onde = (id: string) => todosTokens(p).find((x) => x.token.id === id)?.token ?? null;
      const luzes = poligonosDasFontes(p, onde);
      const donos = todosTokens(p).map((x) => x.token).filter(comDono);
      cena = { ambiente: p.luz.ambiente, los: poligonos, plena: luzes.plena, penumbra: luzes.penumbra, espectadores: donos.map((t) => espectadorDoToken(t, p.celulaPx)) };
    }
    const c = cena;
    vista = paginaComoJogador(p, poligonos, comDono, c ? (pt) => nivelNoPonto(pt, c) : undefined);
  }
  vista = semTokensNaNevoa(vista, comDono);
  const visiveis = new Set([...(p.camadas.tokens.visivel ? vista.objetos.tokens : []), ...(p.camadas.frente.visivel ? vista.objetos.frente : [])].map((o) => o.id));
  const grade = { celulaPx: p.celulaPx, dx: p.grade.dx, dy: p.grade.dy };
  return {
    ...grade,
    metrosPorCelula: metrosPorCelula(p.escala.valor, p.escala.unidade),
    tokens: todosTokens(p).map(({ token: t, camada }) => {
      const c = paraCelulas(t, grade);
      const reservado = camada === 'mestre' || p.camadas[camada]?.visivel === false;
      return { id: t.id, x: c.x, y: c.y, lado: t.celulas, aliado: ehDeJogador(t), nome: t.nome, dono: t.dono, oculto: reservado || !visiveis.has(t.id), reservado };
    }),
  };
}

/**
 * Ataque escondido: o token do atacante está na camada do mestre ou numa camada invisível, os jogadores estão em
 * outra página, ou o mestre marcou "oculto".
 */
export function ataqueEscondido(pagina: Pagina, atacanteToken: string | null, paginaDosJogadores: string, marcado = false): boolean {
  if (marcado) return true;
  if (pagina.id !== paginaDosJogadores) return true;
  const x = atacanteToken ? todosTokens(pagina).find((y) => y.token.id === atacanteToken) : undefined;
  if (!x) return false;
  return x.camada === 'mestre' || pagina.camadas[x.camada]?.visivel === false;
}

/**
 * Quem o mestre usa para atacar `alvo`: a ameaça selecionada por último e a da vez. Uma só = ela; duas = perguntar;
 * nenhuma = qualquer ameaça do mapa (também se pergunta).
 */
export function atacantesDoMestre(tokens: readonly Token[], ameacas: readonly AmeacaMestre[], lembrados: readonly string[], daVez: readonly string[], alvo: string | null): Token[] {
  const serve = (id: string) => {
    if (id === alvo) return false;
    const t = tokens.find((x) => x.id === id);
    const am = t && ameacaDoToken(t, ameacas);
    return !!am && ataquesRolaveis(am.dados).length > 0;
  };
  const ids = [...new Set([lembrados.find(serve), daVez.find(serve)].filter((x): x is string => !!x))];
  const lista = ids.length ? ids : tokens.map((t) => t.id).filter(serve);
  return lista.map((id) => tokens.find((t) => t.id === id)!);
}

/**
 * O painel pode trocar sozinho para a ficha da vez? Não se a pessoa está num campo (a caixa do chat vazia não conta).
 */
export function podeTrocarPainel(foco: { tagName: string; isContentEditable?: boolean; value?: unknown; chat: boolean } | null): boolean {
  if (!foco) return true;
  if (foco.isContentEditable) return false;
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(foco.tagName)) return true;
  return foco.chat && !String(foco.value ?? '').length;
}

/** Ponto de um token na tela (px dentro do mapa). */
export interface PontoNaTela {
  x: number;
  y: number;
  raio: number;
}

/**
 * Canto do mapa onde o popup da mira encobre menos tokens: '' (alto à esquerda, o padrão), 'direita', 'baixo' ou
 * 'baixo direita'. As margens são as do CSS do popup (10px dos lados, 52px no alto, 62px embaixo).
 */
export function cantoLivre(pontos: readonly PontoNaTela[], largura: number, altura: number, w: number, h: number): string {
  const cantos = [
    { classe: '', x: 10, y: 52 },
    { classe: 'direita', x: largura - w - 10, y: 52 },
    { classe: 'baixo', x: 10, y: altura - h - 62 },
    { classe: 'baixo direita', x: largura - w - 10, y: altura - h - 62 },
  ];
  const cobre = (c: { x: number; y: number }) => pontos.filter((p) => p.x + p.raio > c.x && p.x - p.raio < c.x + w && p.y + p.raio > c.y && p.y - p.raio < c.y + h).length;
  return cantos.reduce((melhor, c) => (cobre(c) < cobre(melhor) ? c : melhor)).classe;
}
