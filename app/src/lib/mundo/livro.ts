// Livros do mundo: o formato, o que é só do mestre, a contagem, os nomes que aparecem e a exportação. TS puro.
//   livros/<id>.json   título e a ordem dos capítulos (entra no desfazer do mundo)
//   textos/<id>.json   o texto de um capítulo (o id é o do capítulo; o desfazer dele é o do editor)
// O texto fica fora do histórico do mundo de propósito: desfazer um nome ou uma ordem nunca volta o que foi escrito.
import { ErroLeitura, VERSAO, agoraIso, deJson, idValido, novoId, objeto } from './modelo';
import type { Reconhecedor } from './nomes';
import { SEGREDO, lerTexto, type Bloco, type Trecho } from './texto';

export interface Capitulo {
  id: string;
  titulo: string;
  apagadoEm?: string;
}
export interface Livro {
  versao: number;
  id: string;
  titulo: string;
  capitulos: Capitulo[];
  criadoEm: string;
  editadoEm: string;
  apagadoEm?: string;
}
export interface TextoCapitulo {
  versao: number;
  id: string;
  texto: string;
  editadoEm: string;
}

export const LIMITES_LIVRO = { titulo: 200, capitulos: 500, texto: 2_000_000 };

export const novoCapitulo = (titulo: string): Capitulo => ({ id: novoId(), titulo });
export function novoLivro(titulo: string, agora = agoraIso()): Livro {
  return { versao: VERSAO, id: novoId(), titulo, capitulos: [novoCapitulo('Capítulo 1')], criadoEm: agora, editadoEm: agora };
}
export const capitulosVivos = (l: Livro) => l.capitulos.filter((c) => !c.apagadoEm);

const falhou = (oQue: string): never => {
  throw new ErroLeitura(oQue);
};
const curto = (v: unknown, max: number, oQue: string) => (typeof v === 'string' && v.length <= max ? v : falhou(oQue));

export function lerLivro(bruto: string, id: string): Livro {
  const o = deJson(bruto);
  if (!Array.isArray(o.capitulos) || o.capitulos.length > LIMITES_LIVRO.capitulos) falhou('capítulos');
  const vistos = new Set<string>();
  const capitulos = (o.capitulos as unknown[]).map((v) => {
    const c = objeto(v, 'capítulo');
    if (!idValido(c.id) || vistos.has(c.id)) falhou('capítulo');
    vistos.add(c.id as string);
    return { ...c, id: c.id as string, titulo: curto(c.titulo ?? '', LIMITES_LIVRO.titulo, 'título do capítulo') } as Capitulo;
  });
  return { ...(o as unknown as Livro), versao: typeof o.versao === 'number' ? o.versao : VERSAO, id, titulo: curto(o.titulo, LIMITES_LIVRO.titulo, 'sem título'), capitulos, criadoEm: curto(o.criadoEm ?? '', 40, 'data'), editadoEm: curto(o.editadoEm ?? '', 40, 'data') };
}

export function lerCapitulo(bruto: string, id: string): TextoCapitulo {
  const o = deJson(bruto);
  return { ...(o as unknown as TextoCapitulo), versao: typeof o.versao === 'number' ? o.versao : VERSAO, id, texto: curto(o.texto, LIMITES_LIVRO.texto, 'sem texto'), editadoEm: curto(o.editadoEm ?? '', 40, 'data') };
}

// ---------- só do mestre ----------

export const semMestreNoTexto = (s: string) => s.split('\n').filter((l) => !l.startsWith(SEGREDO)).join('\n');
/** tem texto, e todo ele é só do mestre (o título também não vai para os amigos) */
export function soDoMestre(s: string): boolean {
  let algum = false;
  for (const b of lerTexto(s)) {
    if (!b.c.length) continue;
    if (!b.s) return false;
    algum = true;
  }
  return algum;
}
/** O livro e os textos que podem ir para um amigo. */
export function livroSemSegredos(l: Livro, textos: ReadonlyMap<string, TextoCapitulo>): Livro {
  return { ...l, capitulos: capitulosVivos(l).filter((c) => !soDoMestre(textos.get(c.id)?.texto ?? '')) };
}

// ---------- contar e achar ----------

const PALAVRA = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;
export const contarPalavras = (s: string) => s.match(PALAVRA)?.length ?? 0;
// Num capítulo longo, a cada pausa só uma ou outra linha é nova: o que já foi lido fica guardado.
function lembrar<T>(cache: Map<string, T>, linha: string, fazer: () => T): T {
  let v = cache.get(linha);
  if (v === undefined) {
    if (cache.size > 6000) cache.clear();
    cache.set(linha, (v = fazer()));
  }
  return v;
}
const lidas = new Map<string, Trecho[]>();
const trechosDe = (linha: string) => lembrar(lidas, linha, () => lerTexto(linha)[0]?.c ?? []);
/** o texto corrido de uma linha guardada */
export const planoDaLinha = (linha: string) => trechosDe(linha).map((t) => t.v).join('');
const contadas = new Map<string, number>();
export const palavrasNasLinhas = (linhas: readonly string[]) => linhas.reduce((s, l) => s + lembrar(contadas, l, () => contarPalavras(planoDaLinha(l))), 0);
const achadas = new WeakMap<Reconhecedor, Map<string, string[]>>();

/** Quantas vezes cada entrada aparece (nome, apelido ou menção), linha por linha. */
export function quemAparece(linhas: readonly string[], r: Reconhecedor): Map<string, number> {
  const n = new Map<string, number>();
  let cache = achadas.get(r);
  if (!cache) achadas.set(r, (cache = new Map()));
  for (const linha of linhas) {
    const ids = lembrar(cache, linha, () => {
      let corrido = '';
      const citados: string[] = [];
      for (const t of trechosDe(linha)) {
        if (t.m) {
          citados.push(t.m);
          corrido += '\n';
        } else corrido += t.v;
      }
      return [...citados, ...r.achar(corrido).map((a) => a.id)];
    });
    for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  }
  return n;
}

/** palavras que começam frase sem ser nome (e que não viram nome nem no meio dela) */
const COMUNS = new Set(('a à ah ai ainda alguém algum alguma algumas alguns ali amanhã antes ao aonde aos apenas após aquela aquele aquelas aqueles aqui aquilo as às assim até atrás bem boa bom cada capítulo certo com como contudo cuidado da daí das de dele dela deles delas depois desde dessa desse desta deste dia do dois dos duas durante e é ela elas ele eles em embora enfim enquanto então entre era eram essa essas esse esses esta está estas este estes eu foi foram há hoje isso isto já jamais lá lhe logo longe mais mal mas me mesmo meu meus minha minhas muito muitos na nada não nas naquela naquele nem nenhum nenhuma nessa nesse nesta neste ninguém no nos nós nossa nosso nova novo num numa nunca o oh olha ontem onde os ou outra outro para parece pela pelo perto pode pois por porém porque pouco primeiro quais qual quando quanto que quem quero se sei sem sempre senhor senhora ser será seu seus sim só sob sobre sua suas talvez também tanto tão te tem temos tenho teu toda todas todo todos três tu tua tudo um uma umas uns vai vamos você vocês vou depois segundo enquanto quase agora ora pronto claro obrigado olá adeus').split(' '));
const NOME = /\p{Lu}[\p{Ll}\p{M}]+(?:['’-]\p{L}[\p{L}\p{M}]*)*(?:(?: (?:de|da|do|das|dos))? \p{Lu}[\p{Ll}\p{M}]+(?:['’-]\p{L}[\p{L}\p{M}]*)*)*/gu;

export interface NomeSolto {
  nome: string;
  vezes: number;
}
/**
 * Nomes próprios que ainda não são de ninguém: palavras com maiúscula no meio de uma frase (ou repetidas no começo delas)
 * que não são nome de entrada nem aparecem também em minúscula.
 */
export function nomesSoltos(linhas: readonly string[], r: Reconhecedor, max = 30): NomeSolto[] {
  const achados = new Map<string, { vezes: number; meio: number }>();
  const minusculas = new Set<string>();
  for (const linha of linhas) {
    let texto = planoDaLinha(linha);
    // o que já tem entrada sai (vira uma quebra, para não juntar os vizinhos)
    const ja = r.achar(texto);
    for (let i = ja.length - 1; i >= 0; i--) texto = `${texto.slice(0, ja[i].ini)}\n${texto.slice(ja[i].fim)}`;
    for (const m of texto.match(/(?<![\p{L}\p{M}])\p{Ll}[\p{Ll}\p{M}]+/gu) ?? []) minusculas.add(m);
    for (const m of texto.matchAll(NOME)) {
      let nome = m[0];
      const antes = texto.slice(0, m.index).replace(/[\s"'“”«(\[]+$/, '');
      let comeco = !antes || /[.!?…:;—–-]$/.test(antes);
      // no começo de frase, "Então Vectora" é só "Vectora"
      while (nome.includes(' ') && COMUNS.has(nome.slice(0, nome.indexOf(' ')).toLocaleLowerCase('pt-BR'))) {
        nome = nome.slice(nome.indexOf(' ') + 1).replace(/^(?:de|da|do|das|dos) /, '');
        comeco = false;
      }
      if (!nome.includes(' ') && COMUNS.has(nome.toLocaleLowerCase('pt-BR'))) continue;
      const a = achados.get(nome) ?? { vezes: 0, meio: 0 };
      a.vezes++;
      if (!comeco) a.meio++;
      achados.set(nome, a);
    }
  }
  return [...achados]
    .filter(([nome, a]) => (a.meio > 0 || a.vezes >= 3) && !(!nome.includes(' ') && minusculas.has(nome.toLocaleLowerCase('pt-BR'))))
    .map(([nome, a]) => ({ nome, vezes: a.vezes }))
    .sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome, 'pt'))
    .slice(0, max);
}

// ---------- exportar .md e .txt ----------

export interface CapituloExportado {
  titulo: string;
  texto: string;
}
const escMd = (s: string) => s.replace(/[\\`*_[\]<]/g, '\\$&');
const inicioMd = (s: string) => s.replace(/^([#>+-]|\d{1,9}[.)])/, '\\$1');

function trechoMd(t: Trecho): string {
  // os espaços ficam fora das marcas, senão o negrito não fecha
  const [, a, meio, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(t.v)!;
  if (!meio) return t.v;
  const marca = (t.b ? '**' : '') + (t.i ? '*' : '');
  return `${a}${marca}${escMd(meio)}${[...marca].reverse().join('')}${z}`;
}

function corpo(blocos: Bloco[], md: boolean): string {
  let r = '';
  let n = 0;
  let antes: Bloco | undefined;
  for (const b of blocos) {
    if (!b.c.length) {
      antes = undefined;
      n = 0;
      continue;
    }
    n = b.t === 'ol' ? n + 1 : 0;
    let linha = md ? b.c.map(trechoMd).join('') : b.c.map((t) => t.v).join('');
    if (b.t === 'ul') linha = `- ${linha}`;
    else if (b.t === 'ol') linha = `${n}. ${linha}`;
    else if (md) linha = b.t === 'h1' ? `### ${linha}` : b.t === 'h2' ? `#### ${linha}` : inicioMd(linha);
    // o que é só do mestre continua marcado na cópia completa
    if (b.s) linha = md ? `> ${linha}` : `[Só do mestre] ${linha}`;
    const junto = antes && (b.t === 'ul' || b.t === 'ol') && antes.t === b.t && !antes.s === !b.s;
    r += r ? (junto ? '\n' : '\n\n') + linha : linha;
    antes = b;
  }
  return r;
}

/** `completo`: a cópia de quem escreveu, com o que é só do mestre. Sem ele, o segredo não vai (nem o capítulo só de segredo). */
export function exportarLivro(titulo: string, capitulos: readonly CapituloExportado[], formato: 'md' | 'txt', completo = false): string {
  const md = formato === 'md';
  const partes = [md ? `# ${escMd(titulo)}` : titulo];
  for (const c of capitulos) {
    if (!completo && soDoMestre(c.texto)) continue;
    partes.push(md ? `## ${escMd(c.titulo)}` : c.titulo);
    const t = corpo(lerTexto(completo ? c.texto : semMestreNoTexto(c.texto)), md);
    if (t) partes.push(t);
  }
  return `${partes.join('\n\n')}\n`;
}
