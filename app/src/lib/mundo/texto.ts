// O texto de uma entrada, guardado em formato simples (uma linha por parágrafo):
//   # título    ## subtítulo    ### menor    - item    1. item numerado    **negrito**    *itálico*    @[Nome](id)    \ escapa
// Antes do marcador, nos capítulos dos livros: `%% ` = trecho só do mestre; `^id^ ` = mostrado nas letras de uma língua;
// `{:...:} ` = aparência do parágrafo, ou uma imagem no lugar dele (pagina/formato.ts).
// Nada de HTML: a tela monta os elementos a partir daqui, sempre com o texto como texto.
import { alvoValido } from './modelo';
import { ehDaCasa } from './pagina/folha';
import { escreverMarca, lerMarca, type Formato, type ImagemTexto } from './pagina/formato';

export interface Trecho {
  v: string;
  b?: true;
  i?: true;
  /** menção a uma entrada (o id) ou a outra coisa do mundo ("mapa:<id>"); `v` é o nome como foi escrito */
  m?: string;
}
export type TipoBloco = 'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'ol' | 'img';
export interface Bloco {
  t: TipoBloco;
  c: Trecho[];
  /** só do mestre */
  s?: true;
  /** id da língua cujas letras mostram este trecho */
  l?: string;
  /** aparência */
  f?: Formato;
  /** só no tipo 'img' (que não tem texto) */
  img?: ImagemTexto;
}

const MENCAO = /^@\[((?:\\.|[^\]\\])*)\]\(([^)\s]*)\)/;
const escapar = (s: string) => s.replace(/[\\*]/g, '\\$&').replace(/@\[/g, '\\@[');
const soltar = (s: string) => s.replace(/\\(.)/g, '$1');

type Peca = { m: 'b' | 'i' } | Trecho;
function pecas(linha: string): Peca[] {
  const r: Peca[] = [];
  let atual = '';
  const fecha = () => {
    if (atual) r.push({ v: atual });
    atual = '';
  };
  for (let i = 0; i < linha.length; ) {
    const c = linha[i];
    if (c === '\\' && i + 1 < linha.length) {
      atual += linha[i + 1];
      i += 2;
      continue;
    }
    if (c === '*') {
      fecha();
      const duplo = linha[i + 1] === '*';
      r.push({ m: duplo ? 'b' : 'i' });
      i += duplo ? 2 : 1;
      continue;
    }
    if (c === '@' && linha[i + 1] === '[') {
      const m = MENCAO.exec(linha.slice(i));
      if (m && alvoValido(m[2])) {
        fecha();
        r.push({ v: soltar(m[1]), m: m[2] });
        i += m[0].length;
        continue;
      }
    }
    atual += c;
    i++;
  }
  fecha();
  return r;
}

const mesmaMarca = (a: Trecho, b: Trecho) => !a.m && !b.m && !a.b === !b.b && !a.i === !b.i;
/** Junta vizinhos com a mesma aparência. */
export function juntar(c: Trecho[]): Trecho[] {
  const r: Trecho[] = [];
  for (const t of c) {
    if (!t.v) continue;
    const u = r[r.length - 1];
    if (u && mesmaMarca(u, t)) r[r.length - 1] = { ...u, v: u.v + t.v };
    else r.push(t);
  }
  return r;
}

function trechos(linha: string): Trecho[] {
  const ps = pecas(linha);
  // marca sem par fica como texto
  for (const k of ['b', 'i'] as const) {
    const onde = ps.flatMap((p, i) => ('m' in p && p.m === k ? [i] : []));
    if (onde.length % 2) ps[onde[onde.length - 1]] = { v: k === 'b' ? '**' : '*' };
  }
  let b = false;
  let i = false;
  const r: Trecho[] = [];
  for (const p of ps) {
    if (!('v' in p)) {
      if (p.m === 'b') b = !b;
      else i = !i;
      continue;
    }
    r.push({ ...p, ...(b ? { b: true as const } : {}), ...(i ? { i: true as const } : {}) });
  }
  return juntar(r);
}

/** o começo da linha de um trecho só do mestre (parágrafo que começa assim de verdade é escapado) */
export const SEGREDO = '%% ';

function lerLinha(linha: string): Bloco {
  const marcas: Pick<Bloco, 's' | 'l' | 'f'> = {};
  if (linha.startsWith(SEGREDO)) {
    marcas.s = true;
    linha = linha.slice(SEGREDO.length);
  }
  const letras = /^\^([\w-]+)\^ /.exec(linha);
  if (letras) {
    marcas.l = letras[1];
    linha = linha.slice(letras[0].length);
  }
  const aspecto = lerMarca(linha);
  if (aspecto) {
    if (aspecto.img) return { t: 'img', c: [], ...marcas, img: aspecto.img };
    if (aspecto.f) marcas.f = aspecto.f;
    linha = linha.slice(aspecto.n);
  }
  const m = /^(#{1,3} |- |\d{1,3}\. )/.exec(linha);
  if (!m) return { t: 'p', c: trechos(linha), ...marcas };
  const t: TipoBloco = m[1] === '# ' ? 'h1' : m[1] === '## ' ? 'h2' : m[1] === '### ' ? 'h3' : m[1] === '- ' ? 'ul' : 'ol';
  return { t, c: trechos(linha.slice(m[1].length)), ...marcas };
}
export const lerTexto = (s: string): Bloco[] => (s ? s.split('\n').map(lerLinha) : []);

function linhaDe(c: Trecho[]): string {
  let r = '';
  let b = false;
  let i = false;
  for (const t of juntar(c)) {
    if (i && (!t.i || !t.b !== !b)) {
      r += '*';
      i = false;
    }
    if (!t.b !== !b) {
      r += '**';
      b = !!t.b;
    }
    if (t.i && !i) {
      r += '*';
      i = true;
    }
    r += t.m ? `@[${t.v.replace(/[\\\]]/g, '\\$&')}](${t.m})` : escapar(t.v.replace(/\n/g, ' '));
  }
  if (i) r += '*';
  if (b) r += '**';
  return r;
}

export function escreverTexto(blocos: readonly Bloco[]): string {
  let n = 0;
  const linhas = blocos.map((b) => {
    n = b.t === 'ol' ? n + 1 : 0;
    const corpo = linhaDe(b.c);
    const antes = (b.s ? SEGREDO : '') + (b.l ? `^${b.l}^ ` : '') + escreverMarca(b);
    if (b.t === 'img') return b.img ? (b.s ? SEGREDO : '') + escreverMarca(b) : '';
    if (b.t === 'h1') return `${antes}# ${corpo}`;
    if (b.t === 'h2') return `${antes}## ${corpo}`;
    if (b.t === 'h3') return `${antes}### ${corpo}`;
    if (b.t === 'ul') return `${antes}- ${corpo}`;
    if (b.t === 'ol') return `${antes}${n}. ${corpo}`;
    // parágrafo que começa como marcador de linha é escapado
    return antes + corpo.replace(/^\{:/, '\\{:').replace(/^(#{1,3}|-|\d{1,3}\.|%%|\^[\w-]+\^) /, '\\$&').replace(/^\\(\d{1,3})\./, '$1\\.');
  });
  while (linhas.length && !linhas[linhas.length - 1]) linhas.pop();
  return linhas.join('\n');
}

/** Só as palavras (busca, trechos de prévia). */
export const textoPlano = (s: string) =>
  lerTexto(s)
    .map((b) => b.c.map((t) => t.v).join(''))
    .join('\n');

const temImagem = (linha: string) => linha.includes('{:img=');
/** os caminhos das imagens que estão no texto */
export const imagensDoTexto = (s: string): string[] => (temImagem(s) ? s.split('\n').flatMap((l) => {
  const src = temImagem(l) ? lerLinha(l).img?.src : undefined;
  return src && !ehDaCasa(src) ? [src] : [];
}) : []);
/** Troca cada caminho; `null` tira a imagem do texto. */
export function trocarImagensDoTexto(s: string, para: (c: string) => string | null): string {
  if (!temImagem(s)) return s;
  return s.split('\n').flatMap((l) => {
    const b = temImagem(l) ? lerLinha(l) : null;
    if (!b?.img || ehDaCasa(b.img.src)) return [l];
    const novo = para(b.img.src);
    if (novo === null) return [];
    return novo === b.img.src ? [l] : [escreverTexto([{ ...b, img: { ...b.img, src: novo } }])];
  }).join('\n');
}
