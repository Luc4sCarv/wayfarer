// Exportar e importar um mundo inteiro num arquivo só (.wfmundo, um JSON com as imagens dentro).
// O arquivo recebido não é confiável: só ids que não saem da pasta, só imagens que são imagens, tudo com limite de
// tamanho, e a importação sempre cria um mundo novo.
import { nomeUnico } from '../arquivos';
import type { Disco } from './disco';
import type { CoisaNoQuadro } from '../diario/modelo';
import { ErroLeitura, deJson, idValido, lerCalendario, lerEntrada, lerMundo, lerMural, novoId, objeto, paraJson, type Entrada, type Mundo, type Mural, lerGrafo, type LugaresGrafo } from './modelo';
import { imagensDoMapa, lerMapa, semSegredos, trocarImagensDoMapa, type Mapa } from './mapa';
import { temNevoa } from './nevoa';
import { caminhos, listarMundos, type MundoCarregado } from './mundos';
import type { Calendario } from './tempo';
import { lerLingua, type Lingua } from '../lingua/modelo';
import { capitulosVivos, documentoSecreto, imagensDoLivro, trocarImagensDoLivro, lerCapitulo, lerLivro, livroSemSegredos, semMestreNoTexto, type Livro, type TextoCapitulo } from './livro';

import { imagensDoTexto, trocarImagensDoTexto } from './texto';

export const FORMATO = 'wayfarer-mundo';
export const VERSAO_PACOTE = 1;
export const EXTENSAO = '.wfmundo';
export const LIMITES = { arquivo: 150 * 1024 * 1024, imagem: 25 * 1024 * 1024, imagens: 2000, entradas: 5000, murais: 1000, mapas: 200, linguas: 100, cartoes: 5000, texto: 500_000, mapa: 8_000_000, lingua: 3_000_000, livros: 500, textos: 5000, capitulo: 4_500_000, calendario: 200_000 };

export interface ImagemDoPacote {
  /** como o mundo a chama (caminho na galeria de quem exportou) */
  caminho: string;
  nome: string;
  dados: string;
}

const base64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const deBase64 = (s: string): Uint8Array => {
  let t: string;
  try {
    t = atob(s);
  } catch {
    throw new ErroLeitura('uma imagem do arquivo está estragada');
  }
  const r = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) r[i] = t.charCodeAt(i);
  return r;
};

/** O tipo pelos primeiros bytes (o nome do arquivo não vale como prova). */
export function tipoDaImagem(b: Uint8Array): 'png' | 'jpg' | 'gif' | 'webp' | null {
  const eh = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (eh(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (eh(0, 0xff, 0xd8, 0xff)) return 'jpg';
  if (eh(0, 0x47, 0x49, 0x46, 0x38)) return 'gif';
  if (eh(0, 0x52, 0x49, 0x46, 0x46) && eh(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
  return null;
}

/** As imagens que o mundo usa. */
export function imagensDe(meta: Mundo, entradas: Iterable<Entrada>, murais: Iterable<Mural>, mapas: Iterable<Mapa> = [], textos: Iterable<TextoCapitulo> = [], livros: Iterable<Livro> = []): string[] {
  const r = new Set<string>();
  if (meta.capa) r.add(meta.capa);
  for (const i of meta.icones ?? []) r.add(i.imagem);
  for (const e of entradas) if (e.imagem) r.add(e.imagem);
  for (const m of murais) for (const n of m.nos) if (n.img) r.add(n.img);
  for (const m of mapas) for (const c of imagensDoMapa(m)) r.add(c);
  for (const t of textos) for (const c of imagensDoTexto(t.texto)) r.add(c);
  for (const l of livros) for (const c of imagensDoLivro(l)) r.add(c);
  return [...r];
}

/** Troca (ou tira) cada caminho de imagem do mundo. */
export function trocarImagens(meta: Mundo, entradas: Entrada[], murais: Mural[], para: (c: string) => string | null, mapas: Mapa[] = [], textos: TextoCapitulo[] = [], livros: Livro[] = []) {
  const troca = <T extends object>(o: T, k: keyof T): T => {
    const atual = o[k] as string | undefined;
    if (!atual) return o;
    const novo = para(atual);
    if (novo === atual) return o;
    const r = { ...o } as T;
    if (novo === null) delete r[k];
    else (r[k] as unknown) = novo;
    return r;
  };
  let novoMeta = troca(meta, 'capa');
  if (meta.icones) {
    const icones = meta.icones.flatMap((i) => {
      const n = para(i.imagem);
      return n === null ? [] : [n === i.imagem ? i : { ...i, imagem: n }];
    });
    if (icones.length !== meta.icones.length || icones.some((i, k) => i !== meta.icones![k])) novoMeta = { ...novoMeta, icones };
  }
  return {
    meta: novoMeta,
    entradas: entradas.map((e) => troca(e, 'imagem')),
    murais: murais.map((m) => {
      const nos = m.nos.map((n) => troca(n, 'img'));
      return nos.some((n, i) => n !== m.nos[i]) ? { ...m, nos } : m;
    }),
    mapas: mapas.map((m) => trocarImagensDoMapa(m, para)),
    livros: livros.map((l) => trocarImagensDoLivro(l, para)),
    textos: textos.map((t) => {
      const texto = trocarImagensDoTexto(t.texto, para);
      return texto === t.texto ? t : { ...t, texto };
    }),
  };
}

/** Tira os cartões das entradas dadas (e as setas deles); numa forma de fluxograma sai só a ligação com a entrada. */
function semCartoesDe(m: Mural, ids: ReadonlySet<string>): Mural {
  if (!m.nos.some((n) => n.entrada && ids.has(n.entrada))) return m;
  const fora = new Set(m.nos.filter((n) => n.entrada && ids.has(n.entrada) && !n.forma).map((n) => n.id));
  return {
    ...m,
    nos: m.nos.filter((n) => !fora.has(n.id)).map((n) => {
      if (!n.entrada || !ids.has(n.entrada)) return n;
      const { entrada: _, ...resto } = n;
      return resto;
    }),
    ligacoes: m.ligacoes.filter((l) => !fora.has(l.a) && !fora.has(l.b)),
  };
}
/** Tira os cartões que mostram um mapa, texto, língua... que não vai junto (e as setas deles). */
function semCoisasFora(m: Mural, vai: (c: CoisaNoQuadro) => boolean): Mural {
  const fora = new Set(m.nos.filter((n) => n.coisa && !vai(n.coisa)).map((n) => n.id));
  return fora.size ? { ...m, nos: m.nos.filter((n) => !fora.has(n.id)), ligacoes: m.ligacoes.filter((l) => !fora.has(l.a) && !fora.has(l.b)) } : m;
}
const semMarcadoresDe = (m: Mapa, ids: ReadonlySet<string>): Mapa => (ids.size ? { ...m, itens: m.itens.filter((i) => !(i.tipo === 'marcador' && i.entrada && ids.has(i.entrada))) } : m);

export interface Exportado {
  texto: string;
  /** imagens que não foram encontradas */
  faltaram: number;
}

/** pinta a névoa opaca por cima da imagem de fundo de um mapa (precisa de canvas: ver arte/nevoa.ts) */
export type CobrirImagem = (bytes: Uint8Array, mapa: Mapa) => Promise<Uint8Array>;

/** `semMestre`: para entregar a um amigo, sem o que é só do mestre. A lixeira não vai. */
export async function exportarMundo(m: MundoCarregado, lerImagem: (caminho: string) => Promise<Uint8Array>, semMestre = false, cobrirImagem?: CobrirImagem): Promise<Exportado> {
  // sem segredos, as entradas só do mestre (eventos secretos) não vão, nem o que aponta para elas
  const secretas = new Set(semMestre ? [...m.entradas.values()].filter((e) => e.soMestre).map((e) => e.id) : []);
  let entradas = [...m.entradas.values()].filter((e) => !e.apagadaEm && !secretas.has(e.id)).map((e) => (semMestre ? { ...e, mestre: '', relacoes: e.relacoes.filter((r) => !r.mestre && !secretas.has(r.para)) } : e));
  let murais = [...m.murais.values()].filter((x) => !x.apagadoEm).map((x) => (secretas.size ? semCartoesDe(x, secretas) : x));
  // sem segredos: saem as camadas do mestre, com tudo o que está nelas (e as imagens usadas só ali não vão junto)
  let mapas = [...m.mapas.values()].filter((x) => !x.apagadoEm).map((x) => (semMestre ? semMarcadoresDe(semSegredos(x), secretas) : x));
  const linguas = [...m.linguas.values()].filter((x) => !x.apagadaEm && !(semMestre && x.soMestre));
  const livros = [...m.livros.values()].filter((x) => !x.apagadoEm && !(semMestre && documentoSecreto(x, m.textos))).map((x) => (semMestre ? livroSemSegredos(x, m.textos) : { ...x, capitulos: capitulosVivos(x) }));
  if (semMestre) {
    // um cartão não pode contar que existe um mapa, texto ou língua que ficou
    const vao = new Set([...mapas, ...linguas, ...livros, ...murais].map((x) => x.id));
    const vai = (c: { tipo: string; id: string }) => c.tipo === 'visao' || vao.has(c.id);
    murais = murais.map((x) => semCoisasFora(x, vai));
    mapas = mapas.map((x) => (x.itens.some((i) => i.tipo === 'marcador' && i.coisa && !vai(i.coisa)) ? { ...x, itens: x.itens.filter((i) => !(i.tipo === 'marcador' && i.coisa && !vai(i.coisa))) } : x));
    entradas = entradas.map((e) => {
      if (!e.coisas || e.coisas.every(vai)) return e;
      const { coisas, ...resto } = e;
      const ficam = coisas.filter(vai);
      return ficam.length ? { ...resto, coisas: ficam } : resto;
    });
  }
  // só o texto dos capítulos que vão; para um amigo, sem os trechos do mestre
  const textos = livros.flatMap((l) => l.capitulos.flatMap((c) => {
    const t = m.textos.get(c.id);
    return t ? [semMestre ? { ...t, texto: semMestreNoTexto(t.texto) } : t] : [];
  }));
  const carimbo = { ...m.meta };
  delete carimbo.ultimo;
  // imagem de fundo com névoa: só vai uma cópia já coberta. Sem quem cubra (ou se falhar), o mapa vai sem imagem.
  const cobertas = new Map<string, Uint8Array>();
  const trocas = new Map<string, string | null>();
  let semImagem = 0;
  if (semMestre) {
    for (const [k, x] of mapas.entries()) {
      const de = m.mapas.get(x.id)!;
      if (!de.imagem || !temNevoa(de)) continue;
      try {
        if (!cobrirImagem) throw new Error('sem canvas');
        const novo = `${de.imagem.replace(/\.[^./]*$/, '')} (explorado ${x.id.slice(0, 8)}).png`;
        cobertas.set(novo, await cobrirImagem(await lerImagem(de.imagem), de));
        mapas[k] = { ...x, imagem: novo };
        trocas.set(de.imagem, novo);
      } catch {
        trocas.set(de.imagem, null);
        semImagem++;
      }
    }
    // a mesma imagem num mapa sem névoa é pública lá; só a citada fora dos mapas troca junto
    for (const c of new Set(mapas.flatMap(imagensDoMapa))) trocas.delete(c);
  }
  const fora = trocarImagens(carimbo, entradas, murais, (c) => (trocas.has(c) ? trocas.get(c)! : c), [], textos, livros);
  const meta = fora.meta;
  const ler = async (c: string) => cobertas.get(c) ?? lerImagem(c);
  // "Meus ícones": para um amigo, só os que aparecem na parte pública de algum mapa
  if (semMestre && meta.icones) {
    const usados = new Set(mapas.flatMap(imagensDoMapa));
    meta.icones = meta.icones.filter((i) => usados.has(i.imagem));
  }
  if (semMestre) {
    // o nome de uma relação guardada (ou de uma árvore) também pode ser um segredo: só vai o que se vê no que vai
    const usadas = new Set(entradas.flatMap((e) => e.relacoes.map((r) => r.tipo)));
    const foram = new Set(entradas.map((e) => e.id));
    if (meta.relacoes) meta.relacoes = meta.relacoes.filter((r) => usadas.has(r.id));
    if (meta.arvores) meta.arvores = meta.arvores.filter((a) => foram.has(a.raiz)).map((a) => ({ ...a, fora: a.fora.filter((t) => !t.startsWith('propria:') && !t.startsWith('r-') || usadas.has(t)), abertos: a.abertos.filter((x) => foram.has(x)), fechados: a.fechados.filter((x) => foram.has(x)), lugares: Object.fromEntries(Object.entries(a.lugares).filter(([k]) => foram.has(k))) }));
  }
  const imagens: ImagemDoPacote[] = [];
  let faltaram = semImagem;
  for (const caminho of imagensDe(meta, fora.entradas, fora.murais, mapas, fora.textos, fora.livros)) {
    try {
      const bytes = await ler(caminho);
      if (bytes.length > LIMITES.imagem || !tipoDaImagem(bytes)) throw new Error('fora do limite');
      imagens.push({ caminho, nome: caminho.slice(caminho.lastIndexOf('/') + 1), dados: base64(bytes) });
    } catch {
      faltaram++;
    }
  }
  // onde os pontos do grafo foram arrastados (só das entradas que vão)
  const vao = new Set(entradas.map((e) => e.id));
  const grafo = { lugares: Object.fromEntries(Object.entries(m.grafo?.lugares ?? {}).filter(([k]) => vao.has(k))) };
  const texto = JSON.stringify({ formato: FORMATO, versao: VERSAO_PACOTE, mundo: meta, entradas: fora.entradas, murais: fora.murais, mapas, linguas, livros: fora.livros, textos: fora.textos, calendario: m.calendario, grafo, imagens });
  if (texto.length > LIMITES.arquivo) throw new ErroLeitura('O mundo passa de 150 MB com as imagens. Use imagens menores.');
  return { texto, faltaram };
}

export interface Pacote {
  meta: Mundo;
  entradas: Entrada[];
  murais: Mural[];
  mapas: Mapa[];
  linguas: Lingua[];
  livros: Livro[];
  textos: TextoCapitulo[];
  calendario: Calendario | null;
  imagens: { caminho: string; nome: string; bytes: Uint8Array }[];
  grafo: LugaresGrafo | null;
}

/** Confere tudo antes de escrever qualquer coisa. */
export function lerPacote(bruto: string): Pacote {
  if (bruto.length > LIMITES.arquivo) throw new ErroLeitura('arquivo grande demais');
  const o = deJson(bruto);
  if (o.formato !== FORMATO) throw new ErroLeitura('não é um mundo do Wayfarer');
  if (typeof o.versao !== 'number' || o.versao > VERSAO_PACOTE) throw new ErroLeitura('feito numa versão mais nova do Wayfarer: atualize o app');
  const lista = (v: unknown, max: number, nome: string): unknown[] => {
    if (v === undefined) return [];
    if (!Array.isArray(v) || v.length > max) throw new ErroLeitura(`${nome}: fora do limite`);
    return v;
  };
  const vistos = new Set<string>();
  const ler = <T extends { id: string }>(v: unknown, f: (b: string, id: string) => T, maximo = LIMITES.texto * 4): T => {
    const x = objeto(v);
    if (!idValido(x.id)) throw new ErroLeitura('identificador inválido');
    const chave = `${f.name}/${x.id.toLowerCase()}`;
    if (vistos.has(chave)) throw new ErroLeitura('identificador repetido');
    vistos.add(chave);
    const s = JSON.stringify(x);
    if (s.length > maximo) throw new ErroLeitura('item grande demais');
    return f(s, x.id);
  };
  const meta = lerMundo(JSON.stringify(objeto(o.mundo, 'sem os dados do mundo')), 'novo');
  const entradas = lista(o.entradas, LIMITES.entradas, 'entradas').map((v) => ler(v, lerEntrada));
  const murais = lista(o.murais, LIMITES.murais, 'murais').map((v) => ler(v, lerMural));
  const mapas = lista(o.mapas, LIMITES.mapas, 'mapas').map((v) => ler(v, lerMapa, LIMITES.mapa));
  const linguas = lista(o.linguas, LIMITES.linguas, 'línguas').map((v) => ler(v, lerLingua, LIMITES.lingua));
  const livros = lista(o.livros, LIMITES.livros, 'livros').map((v) => ler(v, lerLivro));
  const textos = lista(o.textos, LIMITES.textos, 'textos').map((v) => ler(v, lerCapitulo, LIMITES.capitulo));
  if (meta.nome.length > 200 || entradas.some((e) => e.nome.length > 200 || e.texto.length > LIMITES.texto || e.mestre.length > LIMITES.texto) || murais.some((m) => m.nos.length > LIMITES.cartoes)) throw new ErroLeitura('item grande demais');
  const imagens = lista(o.imagens, LIMITES.imagens, 'imagens').map((v) => {
    const x = objeto(v, 'imagem');
    if (typeof x.caminho !== 'string' || typeof x.nome !== 'string' || typeof x.dados !== 'string') throw new ErroLeitura('imagem fora do formato');
    if (x.dados.length > (LIMITES.imagem * 4) / 3 + 4) throw new ErroLeitura('imagem grande demais');
    const bytes = deBase64(x.dados);
    const tipo = tipoDaImagem(bytes);
    if (!tipo) throw new ErroLeitura('o arquivo traz algo que não é imagem');
    // do nome só se aproveita o começo, sem pasta nem extensão
    const base = x.nome.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _()-]/gu, ' ').trim().slice(0, 60) || 'imagem';
    return { caminho: x.caminho, nome: `${base}.${tipo}`, bytes };
  });
  const grafo = o.grafo === undefined ? null : lerGrafo(JSON.stringify(objeto(o.grafo, 'grafo')));
  if (grafo && Object.keys(grafo.lugares).length > LIMITES.entradas) throw new ErroLeitura('grafo: fora do limite');
  let calendario: Calendario | null = null;
  if (o.calendario !== undefined) {
    const s = JSON.stringify(objeto(o.calendario, 'calendário'));
    if (s.length > LIMITES.calendario) throw new ErroLeitura('calendário: fora do limite');
    calendario = lerCalendario(s);
  }
  return { meta, entradas, murais, mapas, linguas, livros, textos, calendario, imagens, grafo };
}

export interface Importado {
  id: string;
  nome: string;
  imagens: number;
}

/**
 * Cria um mundo novo com o conteúdo do pacote; nunca mexe num que já existe.
 * `salvarImagem` guarda na galeria e devolve o caminho. O mundo.json é o último: pela metade, o mundo não aparece.
 */
export async function importarMundo(d: Disco, bruto: string, salvarImagem: (pasta: string, nome: string, bytes: Uint8Array) => Promise<string>): Promise<Importado> {
  const p = lerPacote(bruto);
  const existentes = await listarMundos(d);
  const nome = nomeUnico(p.meta.nome.trim() || 'Mundo importado', existentes.map((m) => m.nome));
  const id = novoId();
  const pasta = `Mundos/${nome.replace(/[<>:"/\\|?*.@\u0000-\u001f]/g, ' ').trim().slice(0, 60) || 'Importado'}`;
  const trocas = new Map<string, string>();
  for (const i of p.imagens) trocas.set(i.caminho, await salvarImagem(pasta, i.nome, i.bytes));
  // caminho que não veio com imagem nenhuma é descartado: nada aponta para fora do que acabou de ser gravado
  const r = trocarImagens({ ...p.meta, id, nome }, p.entradas, p.murais, (c) => trocas.get(c) ?? null, p.mapas, p.textos, p.livros);
  delete r.meta.apagadoEm;
  try {
    for (const e of r.entradas) await d.gravar(caminhos.entrada(id, e.id), paraJson(e));
    for (const m of r.murais) await d.gravar(caminhos.mural(id, m.id), paraJson(m));
    for (const m of r.mapas) await d.gravar(caminhos.mapa(id, m.id), JSON.stringify(m));
    for (const l of p.linguas) await d.gravar(caminhos.lingua(id, l.id), JSON.stringify(l));
    for (const l of r.livros) await d.gravar(caminhos.livro(id, l.id), paraJson(l));
    for (const t of r.textos) await d.gravar(caminhos.texto(id, t.id), JSON.stringify(t));
    if (p.calendario) await d.gravar(caminhos.calendario(id), paraJson(p.calendario));
    if (p.grafo && Object.keys(p.grafo.lugares).length) await d.gravar(caminhos.grafo(id), paraJson(p.grafo));
    await d.gravar(caminhos.mundo(id), paraJson(r.meta));
  } catch (e) {
    await d.apagar(caminhos.pasta(id)).catch(() => {});
    throw e;
  }
  return { id, nome, imagens: trocas.size };
}
