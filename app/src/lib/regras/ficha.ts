import { companheirosDeJson } from './companheiro';
import { ehMoldura, MAX_HISTORIA_RESUMO } from './molduras';
import { focoValido } from './focoDoToken';
import { defesasDeJson } from './defesas';
import { registrosDeJson } from './danoFicha';
import { usosDeJson } from './usosAtaque';
import { reconciliar, sustentosDeJson } from './magias/sustento';
import { homebrewDaFichaJson } from '../homebrew/ficha';
import { niveisClasseValido } from './niveis';
import { ATRIBUTOS, type AtaqueOpcoes, type AtributoId, type Ficha, type ModGlobais, type RegistroNivel, type RegistroOrigem } from './tipos';

export function fichaNova(): Ficha {
  const zeros = () => Object.fromEntries(ATRIBUTOS.map((a) => [a, 0])) as Record<AtributoId, number>;
  return {
    versao: 2,
    nome: '',
    jogador: '',
    racaId: 'humano',
    origemId: 'acolito',
    classeId: 'guerreiro',
    divindadeId: '',
    xp: 0,
    nivelManual: null,
    atributosBase: zeros(),
    atributosOutros: zeros(),
    racaAtributos: [],
    racaEscolhas: {},
    racaPericias: [],
    racaPoderes: [],
    versatilTroca: false,
    oficioEspecializacao: '',
    classePericiaOu: [],
    classePericias: [],
    origemBeneficios: [],
    origemEscolhas: {},
    periciasExtras: [],
    caminhoArcanista: 'mago',
    escolasMagia: [],
    pvAtual: null,
    pmAtual: null,
    pvTemp: 0,
    pmTemp: 0,
    outrosPv: 0,
    outrosPm: 0,
    outrosDefesa: 0,
    armas: [],
    armadura: null,
    escudo: null,
    itens: [],
    dinheiro: 0,
    itensLivres: [],
    poderesClasse: [],
    poderesGerais: [],
    poderesConcedidos: [],
    magiasIds: [],
    condicoes: [],
    anotacoes: '',
    itensNaConta: true,
    poderesNaConta: true,
    classesNaConta: true,
    magicosNaConta: true,
  };
}

/** Converte JSON importado em Ficha (aceita versão 1 e 2), completando campos ausentes. */
export function fichaDeJson(texto: string): Ficha {
  let obj: unknown;
  try {
    obj = JSON.parse(texto);
  } catch {
    throw new Error('Arquivo não é um JSON válido.');
  }
  const v = (obj as { versao?: unknown } | null)?.versao;
  if (typeof obj !== 'object' || obj === null || (v !== 1 && v !== 2)) {
    throw new Error('Arquivo não é uma ficha (versao 1 ou 2).');
  }
  const base = fichaNova();
  const src = obj as Record<string, any>;
  const f: Ficha = { ...base, ...src, versao: 2 } as Ficha;
  f.atributosBase = { ...base.atributosBase, ...(src.atributosBase ?? {}) };
  f.atributosOutros = { ...base.atributosOutros, ...(src.atributosOutros ?? {}) };
  if (v === 1) {
    // migração: ids soltos -> objetos
    f.armas = ((src.armasIds as string[]) ?? []).map((id) => ({ id, mods: [] }));
    f.armadura = src.armaduraId ? { id: src.armaduraId, mods: [] } : null;
    f.escudo = src.escudoId ? { id: src.escudoId, mods: [] } : null;
    f.poderesGerais = (src.poderesIds as string[]) ?? [];
    delete (f as unknown as Record<string, unknown>).armasIds;
    delete (f as unknown as Record<string, unknown>).armaduraId;
    delete (f as unknown as Record<string, unknown>).escudoId;
    delete (f as unknown as Record<string, unknown>).poderesIds;
    delete (f as unknown as Record<string, unknown>).atributoMagia;
    // benefícios de origem: o formato de chave não mudou ("p:" / "w:")
  }
  if (!retratoValido(f.retrato)) delete f.retrato;
  if (!f.retrato || !focoValido(src.tokenFoco)) delete f.tokenFoco;
  else f.tokenFoco = { x: src.tokenFoco.x, y: src.tokenFoco.y, l: src.tokenFoco.l };
  limparOpcionais(f, src);
  const hist = historicoValido(src.historico);
  if (hist) f.historico = hist;
  else delete f.historico;
  limparNiveis(f, src);
  return f;
}

const BENCAOS_DO_KALLYANACH = ['armamento-kallyanach', 'asas-draconicas', 'escamas-elementais', 'pratica-arcana', 'sentidos-draconicos', 'sopro-de-dragao'];
/**
 * Até a 0.3.1 as bênçãos do kallyanach eram marcadas na raça e a Ambição Herdada do meio-elfo ficava entre os poderes da
 * raça. Agora são poderes escolhidos (`escolhasPoder`): a resposta antiga vem junto.
 */
export function migrarEscolhasDaRaca(f: Pick<Ficha, 'racaId' | 'racaEscolhas' | 'racaPoderes' | 'escolhasPoder'>): void {
  const por = (chave: string, id: string | undefined) => {
    if (id && !f.escolhasPoder?.[chave]) f.escolhasPoder = { ...f.escolhasPoder, [chave]: [id] };
  };
  const antigas = f.racaId === 'kallyanach' ? f.racaEscolhas?.['bencao-de-kallyadranoch'] : undefined;
  if (Array.isArray(antigas)) {
    antigas.slice(0, 2).forEach((i, n) => por(`bencao-de-kallyadranoch:p${n + 1}`, BENCAOS_DO_KALLYANACH[i]));
    f.racaEscolhas = { ...f.racaEscolhas };
    delete f.racaEscolhas['bencao-de-kallyadranoch'];
  }
  if (f.racaId === 'meio-elfo' && Array.isArray(f.racaPoderes) && f.racaPoderes.length) {
    por('ambicao-herdada', f.racaPoderes.find((x) => typeof x === 'string' && !!x));
    f.racaPoderes = [];
  }
}

/** Campos da subida de nível: validados; vazio = ausente (ficha antiga = uma classe só, nível por XP ou manual). */
export function limparNiveis(f: Ficha, src: Record<string, any>): void {
  const n = niveisClasseValido(src.niveisClasse);
  if (n && n.some((e) => e.classe === f.classeId)) f.niveisClasse = n;
  else delete f.niveisClasse;
  const reg = registroNiveisValido(src.registroNiveis);
  if (reg) f.registroNiveis = reg;
  else delete f.registroNiveis;
  f.poderesClasse = (Array.isArray(src.poderesClasse) ? src.poderesClasse : f.poderesClasse ?? [])
    .filter((p: any) => p && typeof p === 'object')
    .map((p: any) => {
      const r: Ficha['poderesClasse'][number] = { id: typeof p.id === 'string' ? p.id : '' };
      if (ehAtributo(p.atributo)) r.atributo = p.atributo;
      if (typeof p.classe === 'string' && p.classe && p.classe !== f.classeId) r.classe = p.classe;
      if (Number.isInteger(p.nivel) && p.nivel >= 1 && p.nivel <= 20) r.nivel = p.nivel;
      return r;
    });
}

export function registroNiveisValido(v: unknown): RegistroNivel[] | null {
  if (!Array.isArray(v)) return null;
  const strs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : undefined);
  const r: RegistroNivel[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object' || typeof x.classe !== 'string' || !Number.isInteger(x.nivel) || !Number.isInteger(x.nivelClasse) || x.nivel < 2 || x.nivel > 20 || x.nivelClasse < 1) continue;
    const e: RegistroNivel = { nivel: x.nivel, classe: x.classe, nivelClasse: x.nivelClasse };
    if (x.poder && typeof x.poder.id === 'string') e.poder = { id: x.poder.id, ...(ehAtributo(x.poder.atributo) ? { atributo: x.poder.atributo } : {}) };
    for (const k of ['magias', 'pericias', 'escolas'] as const) {
      const s = strs(x[k]);
      if (s?.length) e[k] = s;
    }
    if (x.caminhoAnterior === 'bruxo' || x.caminhoAnterior === 'mago' || x.caminhoAnterior === 'feiticeiro') e.caminhoAnterior = x.caminhoAnterior;
    if (x.divindadeAnterior && typeof x.divindadeAnterior.id === 'string') e.divindadeAnterior = { id: x.divindadeAnterior.id, concedidos: strs(x.divindadeAnterior.concedidos) ?? [] };
    if (x.escolhasPoder && typeof x.escolhasPoder === 'object' && !Array.isArray(x.escolhasPoder)) {
      const vagas = Object.entries(x.escolhasPoder as Record<string, unknown>).filter((p): p is [string, number] => p[0].length <= 60 && Number.isInteger(p[1]) && (p[1] as number) >= 0 && (p[1] as number) <= 20).slice(0, 40);
      if (vagas.length) e.escolhasPoder = Object.fromEntries(vagas);
    }
    r.push(e);
  }
  return r.length ? r : null;
}

const ehAtributo = (v: unknown): v is AtributoId => typeof v === 'string' && (ATRIBUTOS as string[]).includes(v);
const numeroFinito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Bônus posto à mão numa perícia; zero sem nome apaga. O nome fica enquanto houver valor. */
export function definirBonusPericia(f: Ficha, pericia: string, valor: number, nome?: string): void {
  const v = Number.isFinite(valor) ? Math.max(-99, Math.min(99, Math.trunc(valor))) : 0;
  const n = (nome ?? f.bonusPericia?.[pericia]?.nome ?? '').trim().slice(0, 40);
  const resto = { ...f.bonusPericia };
  if (v) resto[pericia] = { valor: v, ...(n ? { nome: n } : {}) };
  else delete resto[pericia];
  if (Object.keys(resto).length) f.bonusPericia = resto;
  else delete f.bonusPericia;
}

/**
 * Campos da F2a (itens em uso, efeitos ligados, bônus manual por perícia): valida o que veio de fora.
 * Ficha sem `itensNaConta` é antiga: continua sem a marca até a pessoa responder o aviso.
 */
function limparItensEmUso(f: Ficha, src: Record<string, any>): void {
  if (typeof src.itensNaConta === 'boolean') f.itensNaConta = src.itensNaConta;
  else delete f.itensNaConta;
  if (typeof src.poderesNaConta === 'boolean') f.poderesNaConta = src.poderesNaConta;
  else delete f.poderesNaConta;
  if (typeof src.classesNaConta === 'boolean') f.classesNaConta = src.classesNaConta;
  else delete f.classesNaConta;
  if (typeof src.magicosNaConta === 'boolean') f.magicosNaConta = src.magicosNaConta;
  else delete f.magicosNaConta;
  const manuais = Array.isArray(src.manuais) ? [...new Set(src.manuais)].filter((a) => ['for', 'des', 'con', 'int', 'sab', 'car'].includes(a as string)) : [];
  if (manuais.length) f.manuais = manuais as Ficha['manuais'];
  else delete f.manuais;
  // o degrau escolhido em cada botão de efeito (Fúria +3, Marca 1d8)
  const graus = Object.entries(src.efeitosGrau && typeof src.efeitosGrau === 'object' && !Array.isArray(src.efeitosGrau) ? (src.efeitosGrau as Record<string, unknown>) : {})
    .filter((x): x is [string, number] => x[0].length <= 200 && Number.isInteger(x[1]) && (x[1] as number) >= 0 && (x[1] as number) <= 40)
    .slice(0, 200);
  if (graus.length) f.efeitosGrau = Object.fromEntries(graus);
  else delete f.efeitosGrau;
  const escolhas: NonNullable<Ficha['escolhasPoder']> = {};
  if (src.escolhasPoder && typeof src.escolhasPoder === 'object' && !Array.isArray(src.escolhasPoder)) {
    for (const [id, v] of Object.entries(src.escolhasPoder as Record<string, unknown>).slice(0, 80)) {
      if (id.length > 60 || !Array.isArray(v)) continue;
      // `classe:<classe>:<poder>` (poder escolhido) passa de 60 letras
      const lista = v.slice(0, 20).map((x) => (typeof x === 'string' && x.length <= 120 ? x : ''));
      if (lista.some(Boolean)) escolhas[id] = lista;
    }
  }
  if (Object.keys(escolhas).length) f.escolhasPoder = escolhas;
  else delete f.escolhasPoder;
  const ligados = Array.isArray(src.efeitosLigados) ? [...new Set(src.efeitosLigados.filter((x: unknown): x is string => typeof x === 'string' && x.length <= 200))].slice(0, 200) : [];
  if (ligados.length) f.efeitosLigados = ligados as string[];
  else delete f.efeitosLigados;
  const bonus: NonNullable<Ficha['bonusPericia']> = {};
  if (src.bonusPericia && typeof src.bonusPericia === 'object' && !Array.isArray(src.bonusPericia)) {
    for (const [id, b] of Object.entries(src.bonusPericia as Record<string, any>).slice(0, 60)) {
      if (!b || !numeroFinito(b.valor) || id.length > 40) continue;
      const valor = Math.max(-99, Math.min(99, Math.trunc(b.valor)));
      const nome = typeof b.nome === 'string' ? b.nome.slice(0, 40) : '';
      if (valor || nome.trim()) bonus[id] = { valor, ...(nome.trim() ? { nome } : {}) };
    }
  }
  if (Object.keys(bonus).length) f.bonusPericia = bonus;
  else delete f.bonusPericia;
  const mods = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  if (Array.isArray(f.armas)) {
    f.armas = f.armas.filter((a) => a && typeof a === 'object').map((a) => {
      const { empunhada, guardado, ...r } = a;
      return { ...r, mods: mods(a.mods), ...(empunhada === 1 || empunhada === 2 ? { empunhada } : {}) };
    });
  }
  for (const k of ['armadura', 'escudo'] as const) {
    const p = f[k];
    if (!p) continue;
    const { empunhada, guardado, ...r } = p;
    f[k] = { ...r, mods: mods(p.mods), ...(guardado === true ? { guardado } : {}) };
  }
  if (Array.isArray(f.itens)) {
    f.itens = f.itens.filter((i) => i && typeof i === 'object').map((i) => {
      const { uso, mods: m, escolha, magia, ...r } = i;
      return {
        ...r,
        ...(uso === 'mao' || uso === 'duas' || uso === 'vestido' ? { uso } : {}),
        ...(Array.isArray(m) && mods(m).length ? { mods: mods(m) } : {}),
        ...(typeof escolha === 'string' && escolha ? { escolha: escolha.slice(0, 40) } : {}),
        ...(typeof magia === 'string' && magia ? { magia: magia.slice(0, 60) } : {}),
      };
    });
  }
}

/**
 * Campos opcionais da Fase 6.9 (atributo por perícia e da Defesa, opções dos ataques, modificadores globais):
 * valida o que veio do JSON e descarta o resto; vazio = ausente (ficha antiga continua igual).
 */
export function escolhaComplicacaoDe(v: unknown): Ficha['complicacao'] {
  const c = v as Partial<{ ativa: unknown; id: unknown; poder: unknown }> | null;
  if (typeof c?.ativa !== 'boolean') return undefined;
  return {
    ativa: c.ativa,
    ...(typeof c.id === 'string' ? { id: c.id } : {}),
    ...(typeof c.poder === 'string' ? { poder: c.poder } : {}),
  };
}

export function limparOpcionais(f: Ficha, src: Record<string, any>): void {
  if (Array.isArray(src.distincoes)) f.distincoes = [...new Set<string>(src.distincoes.filter((id: unknown) => typeof id === 'string' && /^[a-z0-9-]+$/.test(id)))];
  else delete f.distincoes;
  const complicacao = escolhaComplicacaoDe(src.complicacao);
  if (complicacao) f.complicacao = complicacao;
  else delete f.complicacao;
  const mapa: Record<string, AtributoId> = {};
  if (src.atributoPericia && typeof src.atributoPericia === 'object' && !Array.isArray(src.atributoPericia)) {
    for (const [id, a] of Object.entries(src.atributoPericia)) if (ehAtributo(a)) mapa[id] = a;
  }
  if (Object.keys(mapa).length) f.atributoPericia = mapa;
  else delete f.atributoPericia;
  if (ehAtributo(src.atributoDefesa) && src.atributoDefesa !== 'des') f.atributoDefesa = src.atributoDefesa;
  else delete f.atributoDefesa;
  if (src.defesaSomaAtributo === false) f.defesaSomaAtributo = false;
  else delete f.defesaSomaAtributo;
  if (src.livroARisca === false) f.livroARisca = false;
  else delete f.livroARisca;
  if (typeof src.historiaResumo === 'string' && src.historiaResumo.trim()) f.historiaResumo = src.historiaResumo.slice(0, MAX_HISTORIA_RESUMO);
  else delete f.historiaResumo;
  if (ehMoldura(src.moldura)) f.moldura = src.moldura;
  else delete f.moldura;
  const q = src.queda;
  if (q && typeof q === 'object' && Array.isArray(q.adicionou) && numeroFinito(q.pv)) {
    f.queda = { adicionou: q.adicionou.filter((c: unknown): c is string => typeof c === 'string'), pv: q.pv, ...(q.estavel === true ? { estavel: true } : {}) };
  } else delete f.queda;
  const opcs: Record<string, AtaqueOpcoes> = {};
  if (src.ataqueOpcoes && typeof src.ataqueOpcoes === 'object' && !Array.isArray(src.ataqueOpcoes)) {
    for (const [chave, o] of Object.entries(src.ataqueOpcoes as Record<string, any>)) {
      if (!o || typeof o !== 'object') continue;
      const r: AtaqueOpcoes = {};
      if (typeof o.pericia === 'string' && o.pericia) r.pericia = o.pericia;
      if (o.atributoDano === 'nenhum' || ehAtributo(o.atributoDano)) r.atributoDano = o.atributoDano;
      for (const k of ['tipoDano', 'alcance', 'critico', 'descricao', 'nome', 'dano', 'bonusTeste', 'bonusDano', 'danoExtra', 'dadosExtra'] as const) if (typeof o[k] === 'string' && o[k].trim()) r[k] = o[k];
      if (Object.keys(r).length) opcs[chave] = r;
    }
  }
  if (Object.keys(opcs).length) f.ataqueOpcoes = opcs;
  else delete f.ataqueOpcoes;
  const g: ModGlobais = {};
  if (src.globais && typeof src.globais === 'object' && !Array.isArray(src.globais)) {
    for (const k of ['ataque', 'dano', 'pericias', 'resistencias', 'defesa'] as const) {
      const v = src.globais[k];
      if (numeroFinito(v) && Math.trunc(v) !== 0) g[k] = Math.trunc(v);
    }
  }
  if (Object.keys(g).length) f.globais = g;
  else delete f.globais;
  limparItensEmUso(f, src);
  migrarEscolhasDaRaca(f);
  const am: NonNullable<Ficha['ameaca']> = {};
  if (src.ameaca && typeof src.ameaca === 'object' && !Array.isArray(src.ameaca)) {
    for (const k of ['nd', 'tipo', 'tesouro'] as const) if (typeof src.ameaca[k] === 'string' && src.ameaca[k].trim()) am[k] = src.ameaca[k].slice(0, 4000);
  }
  if (Object.keys(am).length) f.ameaca = am;
  else delete f.ameaca;
  const def = defesasDeJson(src.defesas);
  if (def) f.defesas = def;
  else delete f.defesas;
  const deMagia = Array.isArray(src.condicoesMagia) ? src.condicoesMagia.filter((c: unknown): c is string => typeof c === 'string' && (f.condicoes ?? []).includes(c)) : [];
  if (deMagia.length) f.condicoesMagia = deMagia;
  else delete f.condicoesMagia;
  // a lista vazia também fica: ela diz que os registros antigos já não sustentam nada
  const sustentos = sustentosDeJson(src.sustentos);
  if (sustentos) f.sustentos = reconciliar(sustentos, f.condicoes ?? []);
  else delete f.sustentos;
  const danos = registrosDeJson(src.danosCombate);
  if (danos.length) f.danosCombate = danos;
  else delete f.danosCombate;
  const usos = usosDeJson(src.usosAtaque);
  if (usos.length) f.usosAtaque = usos;
  else delete f.usosAtaque;
  const amigos = companheirosDeJson(src.companheiros);
  if (amigos.length) f.companheiros = amigos;
  else delete f.companheiros;
  const hb = homebrewDaFichaJson(src.homebrew);
  if (hb.length) f.homebrew = hb;
  else delete f.homebrew;
}

/**
 * Referência de imagem aceita no campo opcional `retrato`: arquivo em retratos/ (AppData) ou
 * data URL de imagem (só navegador/testes). Qualquer outra coisa é descartada ao ler.
 */
export function retratoValido(r: unknown): r is string {
  if (typeof r !== 'string') return false;
  return /^retratos\/[^\\/:*?"<>|]+\.(png|jpe?g|webp|gif)$/i.test(r) || /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(r);
}

/** Histórico de origem: lista de {nivel, fonte, escolha}; entradas inválidas são descartadas; vazio = ausente. */
export function historicoValido(h: unknown): RegistroOrigem[] | null {
  if (!Array.isArray(h)) return null;
  const r: RegistroOrigem[] = [];
  for (const x of h) {
    if (x && typeof x === 'object' && typeof x.fonte === 'string' && typeof x.escolha === 'string') {
      r.push({ nivel: Number.isInteger(x.nivel) && x.nivel >= 1 && x.nivel <= 20 ? x.nivel : 1, fonte: x.fonte, escolha: x.escolha });
    }
  }
  return r.length ? r : null;
}

/** Cópia sem a imagem do personagem (o arquivo é local; duplicar/exportar não o compartilha). */
export function semRetrato(f: Ficha): Ficha {
  const c = structuredClone(f);
  delete c.retrato;
  delete c.tokenFoco;
  return c;
}

export function fichaParaJson(f: Ficha): string {
  return JSON.stringify(f, null, 2);
}

/** Custo de compra de pontos (Tabela 1-1, p. 17): -1→-1, 0→0, 1→1, 2→2, 3→4, 4→7. */
const CUSTO_COMPRA: Record<number, number> = { [-1]: -1, 0: 0, 1: 1, 2: 2, 3: 4, 4: 7 };
export function custoCompraPontos(base: Record<AtributoId, number>): number | null {
  let total = 0;
  for (const a of ATRIBUTOS) {
    const c = CUSTO_COMPRA[base[a]];
    if (c === undefined) return null; // valor fora da tabela (ex.: rolagem de dados)
    total += c;
  }
  return total;
}

// ---------- edição dos campos opcionais da Fase 6.9 (a UI chama; o resultado é sempre "limpo": padrão = ausente) ----------

/** Escolhe o atributo de uma perícia; igual ao do livro remove a escolha (e o campo some quando fica vazio). */
export function definirAtributoPericia(f: Ficha, periciaId: string, atributo: AtributoId, padrao: AtributoId): void {
  const mapa = { ...(f.atributoPericia ?? {}) };
  if (atributo === padrao) delete mapa[periciaId];
  else mapa[periciaId] = atributo;
  if (Object.keys(mapa).length) f.atributoPericia = mapa;
  else delete f.atributoPericia;
}

/** Atributo da Defesa (Des é o do livro) e se ele é somado. */
export function definirDefesa(f: Ficha, atributo: AtributoId, somaAtributo: boolean): void {
  if (atributo === 'des') delete f.atributoDefesa;
  else f.atributoDefesa = atributo;
  if (somaAtributo) delete f.defesaSomaAtributo;
  else f.defesaSomaAtributo = false;
}

/** Muda opções de um ataque. Campo de texto vazio ou igual ao padrão do livro (`padrao`) é removido; sem opções, a chave some. */
export function definirOpcaoAtaque(f: Ficha, chave: string, parcial: Partial<Record<keyof AtaqueOpcoes, string | undefined>>, padrao: Partial<Record<keyof AtaqueOpcoes, string>> = {}): void {
  const atual: Record<string, string> = { ...((f.ataqueOpcoes?.[chave] ?? {}) as Record<string, string>) };
  for (const [k, v] of Object.entries(parcial)) {
    const texto = (v ?? '').trim();
    if (!texto || texto === padrao[k as keyof AtaqueOpcoes]) delete atual[k];
    else atual[k] = k === 'descricao' ? (v as string) : texto;
  }
  const todas = { ...(f.ataqueOpcoes ?? {}) };
  if (Object.keys(atual).length) todas[chave] = atual as AtaqueOpcoes;
  else delete todas[chave];
  if (Object.keys(todas).length) f.ataqueOpcoes = todas;
  else delete f.ataqueOpcoes;
}

/** Modificador global (inteiro; 0 ou inválido remove). */
export function definirGlobal(f: Ficha, chave: keyof ModGlobais, valor: number): void {
  const g = { ...(f.globais ?? {}) };
  const n = Number.isFinite(valor) ? Math.trunc(valor) : 0;
  if (n === 0) delete g[chave];
  else g[chave] = n;
  if (Object.keys(g).length) f.globais = g;
  else delete f.globais;
}
