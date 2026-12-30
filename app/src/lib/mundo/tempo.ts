// Linha do tempo e Calendário: o calendário do mundo, as datas (mesmo incompletas) e as contas. TS puro, sem tela.
// Uma data guarda o que a pessoa escolheu (ano, e se quiser mês ou estação e dia) e nunca é reescrita: mudar o
// calendário só muda o jeito de ler. Mês e estação vão pelo id, com o nome de quando foram escritos.

export interface Mes {
  id: string;
  nome: string;
  dias: number;
}
/** começo de uma estação, ou um feriado */
export interface Marco {
  id: string;
  nome: string;
  mes: string;
  dia: number;
}
export interface Lua {
  id: string;
  nome: string;
  /** dias de uma lua cheia à outra */
  ciclo: number;
  /** um dia (contado do marco zero) em que ela está cheia */
  cheia: number;
}
export interface Calendario {
  versao: number;
  nome: string;
  meses: Mes[];
  /** nomes dos dias da semana, na ordem */
  semana: string[];
  /** um dia a mais no fim do mês, nos anos divisíveis por `cada` */
  bissexto?: { cada: number; mes: string };
  luas: Lua[];
  estacoes: Marco[];
  feriados: Marco[];
  /** como se escreve um ano antes do marco zero */
  antes: string;
}

export interface DataMundo {
  ano: number;
  mes?: string;
  estacao?: string;
  dia?: number;
  /** nome do mês (ou da estação) quando a data foi escrita */
  nome?: string;
}
export interface Quando {
  ini: DataMundo;
  fim?: DataMundo;
  /** faixa da linha do tempo (assunto) */
  faixa?: string;
}

export const LIMITES_TEMPO = { ano: 1_000_000, meses: 40, dias: 200, semana: 20, luas: 6, marcos: 60, nome: 60 } as const;

/** O calendário pronto: nomes inventados, para trocar à vontade. */
export function calendarioPadrao(): Calendario {
  const meses = ['Alvorada', 'Degelo', 'Semeadura', 'Floração', 'Verdejo', 'Solar', 'Ceifa', 'Vindima', 'Brumal', 'Queda', 'Geada', 'Vigília'];
  return {
    versao: 1,
    nome: 'Calendário do mundo',
    meses: meses.map((nome, i) => ({ id: `m${i + 1}`, nome, dias: 30 })),
    semana: ['Primeiro dia', 'Segundo dia', 'Terceiro dia', 'Quarto dia', 'Quinto dia', 'Sexto dia', 'Descanso'],
    luas: [{ id: 'l1', nome: 'Lua', ciclo: 30, cheia: 14 }],
    estacoes: [
      { id: 'e1', nome: 'Primavera', mes: 'm3', dia: 1 },
      { id: 'e2', nome: 'Verão', mes: 'm6', dia: 1 },
      { id: 'e3', nome: 'Outono', mes: 'm9', dia: 1 },
      { id: 'e4', nome: 'Inverno', mes: 'm12', dia: 1 },
    ],
    feriados: [
      { id: 'f1', nome: 'Ano-Novo', mes: 'm1', dia: 1 },
      { id: 'f2', nome: 'Festa da Ceifa', mes: 'm7', dia: 15 },
    ],
    antes: 'antes do marco',
  };
}

// ---------- dias ----------

const mod = (a: number, b: number) => ((a % b) + b) % b;
export const indiceDoMes = (c: Calendario, id: string | undefined) => (id ? c.meses.findIndex((m) => m.id === id) : -1);
const temBissexto = (c: Calendario) => !!c.bissexto && indiceDoMes(c, c.bissexto.mes) >= 0;
export const anoBissexto = (c: Calendario, ano: number) => temBissexto(c) && mod(ano, c.bissexto!.cada) === 0;
export const diasNoMes = (c: Calendario, i: number, ano: number) => c.meses[i].dias + (anoBissexto(c, ano) && c.meses[i].id === c.bissexto!.mes ? 1 : 0);
const diasBase = (c: Calendario) => c.meses.reduce((s, m) => s + m.dias, 0);
export const diasNoAno = (c: Calendario, ano: number) => diasBase(c) + (anoBissexto(c, ano) ? 1 : 0);
/** dias do começo do ano 0 ao começo de `ano` (negativo antes) */
export const inicioDoAno = (c: Calendario, ano: number) => ano * diasBase(c) + (temBissexto(c) ? Math.ceil(ano / c.bissexto!.cada) : 0);
export function inicioDoMes(c: Calendario, ano: number, i: number): number {
  let d = inicioDoAno(c, ano);
  for (let k = 0; k < i; k++) d += diasNoMes(c, k, ano);
  return d;
}
/** número do dia (0 = primeiro dia do ano 0) */
export const diaAbsoluto = (c: Calendario, ano: number, mes: number, dia: number) => inicioDoMes(c, ano, mes) + dia - 1;

export interface Dia {
  ano: number;
  /** índice do mês */
  mes: number;
  dia: number;
}
export function deAbsoluto(c: Calendario, abs: number): Dia {
  const n = Math.floor(abs);
  let ano = Math.floor(n / (diasBase(c) + (temBissexto(c) ? 1 / c.bissexto!.cada : 0)));
  while (inicioDoAno(c, ano) > n) ano--;
  while (inicioDoAno(c, ano + 1) <= n) ano++;
  let resto = n - inicioDoAno(c, ano);
  let mes = 0;
  while (mes < c.meses.length - 1 && resto >= diasNoMes(c, mes, ano)) resto -= diasNoMes(c, mes++, ano);
  return { ano, mes, dia: resto + 1 };
}
export const diaDaSemana = (c: Calendario, abs: number) => mod(Math.floor(abs), c.semana.length);

// ---------- datas ----------

/** o começo de uma estação num ano */
const comecoDaEstacao = (c: Calendario, e: Marco, ano: number) => {
  const i = Math.max(0, indiceDoMes(c, e.mes));
  return diaAbsoluto(c, ano, i, Math.min(e.dia, diasNoMes(c, i, ano)));
};

/** Os dias que a data cobre: [primeiro, depois do último]. O que não existe mais no calendário cai no que houver de maior. */
export function intervalo(c: Calendario, d: DataMundo): [number, number] {
  const i = indiceDoMes(c, d.mes);
  if (i >= 0) {
    const ini = inicioDoMes(c, d.ano, i);
    const n = diasNoMes(c, i, d.ano);
    if (d.dia === undefined) return [ini, ini + n];
    const a = ini + Math.min(Math.max(1, d.dia), n) - 1;
    return [a, a + 1];
  }
  const e = d.estacao ? c.estacoes.find((x) => x.id === d.estacao) : undefined;
  if (e) {
    const ini = comecoDaEstacao(c, e, d.ano);
    let fim = Infinity;
    for (const o of c.estacoes) {
      if (o === e) continue;
      for (const ano of [d.ano, d.ano + 1]) {
        const v = comecoDaEstacao(c, o, ano);
        if (v > ini && v < fim) fim = v;
      }
    }
    return [ini, Number.isFinite(fim) ? fim : comecoDaEstacao(c, e, d.ano + 1)];
  }
  return [inicioDoAno(c, d.ano), inicioDoAno(c, d.ano + 1)];
}

export function intervaloDoQuando(c: Calendario, q: Quando): [number, number] {
  const [a, b] = intervalo(c, q.ini);
  if (!q.fim) return [a, b];
  const [fa, fb] = intervalo(c, q.fim);
  // um fim antes do começo não vira período ao contrário
  return fb > a ? [a, fb] : [Math.min(a, fa), b];
}

/** O que não bate com o calendário de agora (a data continua guardada como foi escrita). */
export function problema(c: Calendario, d: DataMundo): string | null {
  if (d.mes) {
    const i = indiceDoMes(c, d.mes);
    if (i < 0) return `o mês ${d.nome ?? 'escrito'} não existe mais`;
    if (d.dia !== undefined && d.dia > diasNoMes(c, i, d.ano)) return `${c.meses[i].nome} de ${d.ano} só tem ${diasNoMes(c, i, d.ano)} dias`;
  } else if (d.estacao && !c.estacoes.some((e) => e.id === d.estacao)) return `a estação ${d.nome ?? 'escrita'} não existe mais`;
  return null;
}
export const problemaDoQuando = (c: Calendario, q: Quando) => problema(c, q.ini) ?? (q.fim ? problema(c, q.fim) : null);

export const escreverAno = (c: Calendario, ano: number) => (ano < 0 ? `${-ano} ${c.antes}` : String(ano));
export function escreverData(c: Calendario, d: DataMundo): string {
  const ano = escreverAno(c, d.ano);
  if (d.mes) {
    const nome = c.meses[indiceDoMes(c, d.mes)]?.nome ?? `${d.nome ?? '?'} (mês que não existe mais)`;
    return d.dia === undefined ? `${nome} de ${ano}` : `${d.dia} de ${nome} de ${ano}`;
  }
  if (d.estacao) return `${(c.estacoes.find((e) => e.id === d.estacao)?.nome ?? `${d.nome ?? '?'} (estação que não existe mais)`).toLocaleLowerCase('pt-BR')} de ${ano}`;
  return `ano ${ano}`;
}
export const escreverQuando = (c: Calendario, q: Quando) => (q.fim ? `de ${escreverData(c, q.ini)} a ${escreverData(c, q.fim)}` : escreverData(c, q.ini));

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

/** Lê uma data escrita à mão ("ano 1420", "outono de 1420", "3 de Brumal de 1420", "200 antes do marco"). */
export function lerDataEscrita(c: Calendario, texto: string): DataMundo | null {
  let t = semAcento(texto).replace(/\s+/g, ' ').replace(/[.,;]+$/, '');
  if (!t) return null;
  let negativo = false;
  const antes = semAcento(c.antes);
  if (antes && t.endsWith(antes)) {
    negativo = true;
    t = t.slice(0, -antes.length).trim();
  }
  const ano = (s: string) => {
    if (!/^-?\d{1,7}$/.test(s)) return null;
    const n = negativo ? -Math.abs(Number(s)) : Number(s);
    return Math.abs(n) <= LIMITES_TEMPO.ano ? n + 0 : null;
  };
  const so = /^(?:no )?(?:ano )?(?:de )?(-?\d+)$/.exec(t);
  if (so) {
    const a = ano(so[1]);
    return a === null ? null : { ano: a };
  }
  const m = /^(?:(\d{1,3}) de )?(.+?) (?:de|do ano de) (?:ano )?(-?\d+)$/.exec(t);
  if (!m) return null;
  const a = ano(m[3]);
  if (a === null) return null;
  const nome = m[2].replace(/^(?:no|na|em) /, '');
  const mes = c.meses.find((x) => semAcento(x.nome) === nome);
  if (mes) {
    const dia = m[1] === undefined ? undefined : Number(m[1]);
    if (dia !== undefined && (dia < 1 || dia > diasNoMes(c, indiceDoMes(c, mes.id), a))) return null;
    return { ano: a, mes: mes.id, nome: mes.nome, ...(dia === undefined ? {} : { dia }) };
  }
  const e = c.estacoes.find((x) => semAcento(x.nome) === nome);
  return e && m[1] === undefined ? { ano: a, estacao: e.id, nome: e.nome } : null;
}

// ---------- mudar o calendário ----------

export interface MudancaDeData {
  id: string;
  nome: string;
  antes: string;
  depois: string;
  problema: string | null;
}
/** Os eventos cujas datas passam a ser lidas de outro jeito (nenhuma é perdida). */
export function mudancasDeCalendario(velho: Calendario, novo: Calendario, eventos: Iterable<{ id: string; nome: string; quando: Quando }>): MudancaDeData[] {
  const r: MudancaDeData[] = [];
  for (const e of eventos) {
    const antes = escreverQuando(velho, e.quando);
    const depois = escreverQuando(novo, e.quando);
    const p = problemaDoQuando(novo, e.quando);
    if (antes !== depois || (p && p !== problemaDoQuando(velho, e.quando))) r.push({ id: e.id, nome: e.nome, antes, depois, problema: p });
  }
  return r;
}

// ---------- luas ----------

export type Fase = 'cheia' | 'minguante' | 'nova' | 'crescente';
/** O que a lua faz neste dia: o dia exato da cheia, da nova ou de um quarto; `null` nos dias do meio. */
export function marcaDaLua(l: Lua, abs: number): Fase | null {
  const passou = (q: number) => Math.floor((abs - l.cheia) / l.ciclo - q) !== Math.floor((abs - 1 - l.cheia) / l.ciclo - q);
  return passou(0) ? 'cheia' : passou(0.25) ? 'minguante' : passou(0.5) ? 'nova' : passou(0.75) ? 'crescente' : null;
}
/** a fase em que ela está */
export function faseDaLua(l: Lua, abs: number): Fase {
  const marca = marcaDaLua(l, abs);
  if (marca === 'cheia' || marca === 'nova') return marca;
  return mod((abs - l.cheia) / l.ciclo, 1) < 0.5 ? 'minguante' : 'crescente';
}

// ---------- linha do tempo ----------

export type Precisao = 'dia' | 'mes' | 'ano';
/** A precisão que um clique consegue acertar nesta aproximação. */
export function precisaoPara(c: Calendario, pxPorDia: number): Precisao {
  if (pxPorDia >= 5) return 'dia';
  return pxPorDia * (diasBase(c) / c.meses.length) >= 34 ? 'mes' : 'ano';
}
export function dataEm(c: Calendario, abs: number, precisao: Precisao): DataMundo {
  const d = deAbsoluto(c, abs);
  if (precisao === 'ano') return { ano: d.ano };
  const m = c.meses[d.mes];
  return precisao === 'mes' ? { ano: d.ano, mes: m.id, nome: m.nome } : { ano: d.ano, mes: m.id, nome: m.nome, dia: d.dia };
}

export interface Traco {
  /** dia */
  d: number;
  rotulo: string;
  forte: boolean;
}
/** As divisões da régua entre dois dias, com pelo menos `min` pixels entre elas. */
export function tracos(c: Calendario, de: number, ate: number, pxPorDia: number, min = 76): Traco[] {
  const r: Traco[] = [];
  const ano = diasBase(c);
  const pxMes = (ano / c.meses.length) * pxPorDia;
  if (pxPorDia * 1 >= min / 2.4) {
    // dias
    const passo = pxPorDia >= min / 2.4 ? Math.max(1, Math.ceil(min / 2.4 / pxPorDia)) : 1;
    for (let d = Math.floor(de); d <= ate && r.length < 500; d++) {
      const x = deAbsoluto(c, d);
      if (x.dia === 1) r.push({ d, rotulo: `${c.meses[x.mes].nome} de ${escreverAno(c, x.ano)}`, forte: true });
      else if ((x.dia - 1) % passo === 0) r.push({ d, rotulo: String(x.dia), forte: false });
    }
  } else if (pxMes >= min * 0.6) {
    const passo = pxMes >= min * 1.2 ? 1 : 2;
    let x = deAbsoluto(c, de);
    for (let y = x.ano, m = x.mes; r.length < 500; ) {
      const d = inicioDoMes(c, y, m);
      if (d > ate) break;
      if (m === 0) r.push({ d, rotulo: `ano ${escreverAno(c, y)}`, forte: true });
      else if (m % passo === 0) r.push({ d, rotulo: c.meses[m].nome, forte: false });
      if (++m >= c.meses.length) [m, y] = [0, y + 1];
    }
  } else {
    const pxAno = ano * pxPorDia;
    let passo = 1;
    for (const m of [1, 10, 100, 1000, 10_000, 100_000, 1_000_000]) {
      const achou = [1, 2, 5].find((k) => k * m * pxAno >= min);
      passo = (achou ?? 5) * m;
      if (achou) break;
    }
    const forte = passo * (String(passo).startsWith('5') ? 2 : passo % 2 === 0 && String(passo).startsWith('2') ? 5 : 10);
    for (let y = Math.ceil(deAbsoluto(c, de).ano / passo) * passo; r.length < 500; y += passo) {
      const d = inicioDoAno(c, y);
      if (d > ate) break;
      r.push({ d, rotulo: escreverAno(c, y), forte: mod(y, forte) === 0 });
    }
  }
  return r;
}

export interface NaLinha {
  id: string;
  faixa: string;
  ini: number;
  fim: number;
  /** largura do nome em pixels */
  nome: number;
}
export interface Posto {
  id: string;
  faixa: number;
  /** linha dentro da faixa */
  linha: number;
  /** em pixels, contados do dia 0 */
  x0: number;
  x1: number;
  /** o nome coube sem encostar em outro */
  comNome: boolean;
  /** é um intervalo largo o bastante para virar barra */
  barra: boolean;
}
export interface Arrumado {
  faixas: { nome: string; linhas: number }[];
  postos: Posto[];
}

/** Espalha os eventos em faixas e linhas sem que os nomes se amontoem; o que não coube fica só como ponto. */
export function arrumar(itens: readonly NaLinha[], pxPorDia: number, maxLinhas: number, ordemDasFaixas: readonly string[]): Arrumado {
  const faixas = ordemDasFaixas.map((nome) => ({ nome, linhas: 1, fins: [] as number[] }));
  const de = new Map(faixas.map((f, i) => [f.nome, i]));
  const postos: Posto[] = [];
  const ordenados = itens.map((e) => ({ e, x0: e.ini * pxPorDia, x1: e.fim * pxPorDia })).sort((a, b) => a.x0 - b.x0 || b.x1 - a.x1 || a.e.id.localeCompare(b.e.id));
  for (const { e, x0, x1 } of ordenados) {
    const i = de.get(e.faixa) ?? 0;
    const f = faixas[i];
    const barra = x1 - x0 >= 10;
    const meio = barra ? x0 : (x0 + x1) / 2;
    const ocupa = barra ? Math.max(x1 - x0, e.nome + 14) : e.nome + 18;
    const esq = barra ? x0 : meio - 6;
    let linha = f.fins.findIndex((fim) => fim <= esq);
    if (linha < 0 && f.fins.length < maxLinhas) linha = f.fins.push(-Infinity) - 1;
    const comNome = linha >= 0;
    if (comNome) f.fins[linha] = esq + ocupa + 8;
    f.linhas = Math.max(f.linhas, f.fins.length);
    postos.push({ id: e.id, faixa: i, linha: comNome ? linha : -1, x0: barra ? x0 : meio, x1: barra ? x1 : meio, comNome, barra });
  }
  return { faixas: faixas.map(({ nome, linhas }) => ({ nome, linhas })), postos };
}

/** A faixa dos que não têm assunto. */
export const GERAL = 'Geral';
export const faixaDe = (q: Quando) => q.faixa?.trim() || GERAL;

// ---------- linha do tempo em cartões ----------

export interface NoCartao {
  id: string;
  /** em pixels, contados do dia 0: onde a haste toca a linha */
  x: number;
  /** 1 = em cima da linha, -1 = embaixo, 0 = não coube: só o ponto */
  lado: 1 | -1 | 0;
  /** 0 = o mais perto da linha */
  nivel: number;
}
/** Põe cada cartão no lugar livre mais perto da linha, em cima ou embaixo; o que não cabe fica só como ponto. */
export function arrumarCartoes(itens: readonly { id: string; ini: number }[], pxPorDia: number, largura: number, niveis: number, folga = 12): NoCartao[] {
  const fins = Array.from({ length: niveis }, () => [-Infinity, -Infinity]);
  return itens
    .map((e) => ({ id: e.id, x: e.ini * pxPorDia }))
    .sort((a, b) => a.x - b.x || a.id.localeCompare(b.id))
    .map(({ id, x }) => {
      const esq = x - largura / 2;
      for (let nivel = 0; nivel < niveis; nivel++) {
        const [cima, baixo] = fins[nivel];
        // dos dois lados livres, o que está vazio há mais tempo: os cartões se alternam
        const i = cima <= baixo ? 0 : 1;
        const lado = fins[nivel][i] <= esq ? i : -1;
        if (lado < 0) continue;
        fins[nivel][lado] = esq + largura + folga;
        return { id, x, lado: lado ? -1 : 1, nivel } as const;
      }
      return { id, x, lado: 0, nivel: 0 } as const;
    });
}

/** Leva uma data por tantos dias, na precisão da escala: em anos muda só o ano, e o mês e o dia escritos ficam. */
function levarData(c: Calendario, d: DataMundo, dias: number, precisao: Precisao): DataMundo {
  if (precisao === 'dia') return dataEm(c, Math.round(intervalo(c, d)[0] + dias), 'dia');
  const noMes = (ano: number, i: number, nova: DataMundo) => (nova.dia === undefined ? nova : { ...nova, dia: Math.min(nova.dia, diasNoMes(c, i, ano)) });
  if (precisao === 'ano') {
    const ano = d.ano + Math.round(dias / diasBase(c));
    const i = indiceDoMes(c, d.mes);
    return i < 0 ? { ...d, ano } : noMes(ano, i, { ...d, ano });
  }
  const n = c.meses.length;
  const de = deAbsoluto(c, intervalo(c, d)[0]);
  const total = de.ano * n + de.mes + Math.round(dias / (diasBase(c) / n));
  const ano = Math.floor(total / n);
  const i = mod(total, n);
  return noMes(ano, i, { ano, mes: c.meses[i].id, nome: c.meses[i].nome, ...(d.dia === undefined ? {} : { dia: d.dia }) });
}
/** O evento levado por tantos dias; um período anda inteiro. */
export function levarQuando(c: Calendario, q: Quando, dias: number, precisao: Precisao): Quando {
  const ini = levarData(c, q.ini, dias, precisao);
  if (!q.fim) return { ...q, ini };
  const andou = intervalo(c, ini)[0] - intervalo(c, q.ini)[0];
  if (!andou) return { ...q, ini };
  // o fim continua escrito como estava: só ano, mês ou dia
  const como: Precisao = q.fim.dia !== undefined ? 'dia' : q.fim.mes ? 'mes' : 'ano';
  return { ...q, ini, fim: levarData(c, q.fim, precisao === 'dia' ? andou : dias, como === 'dia' ? precisao : como) };
}
