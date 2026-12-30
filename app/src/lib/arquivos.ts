// Armazenamento de arquivos (imagens) no disco, dentro da pasta de dados do app (AppData).
//   biblioteca/<categoria>/<arquivo>   galeria "Mapas e recursos" (categorias do usuário)
//   campanhas/<id>.<ext>               capas de campanha enviadas do computador
// Todos os caminhos "relativos" abaixo são relativos à pasta de dados do app, com "/" como separador.
// O acesso ao disco passa por um backend injetável (testes usam um mock em memória).
import { pastaDoSistema } from './sistemaAtivo';

export const RAIZ_BIBLIOTECA = pastaDoSistema('biblioteca');
/** Outras pastas principais da galeria (cada uma: galerias/<nome>/...). A Biblioteca continua em biblioteca/. */
export const RAIZ_GALERIAS = pastaDoSistema('galerias');
/** O caminho (relativo à pasta de dados) está numa pasta principal da galeria? Vale a de qualquer sistema: o avatar do perfil é um só. */
const CAMINHO_GALERIA = /^(sistemas\/[a-z0-9-]+\/)?(biblioteca|galerias)\//;
export const ehCaminhoGaleria = (rel: string) => CAMINHO_GALERIA.test(rel) && !rel.includes('..');
export const RAIZ_CAPAS = 'campanhas';
export const RAIZ_RETRATOS = 'retratos';
export const RAIZ_MAPAS = 'mapas';
export const CATEGORIAS_INICIAIS = ['Mapas', 'Tokens'];
export const EXTENSOES = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;
/** Y7: vídeos curtos em loop (só mapas e peças; capas e retratos continuam só com EXTENSOES). */
export const EXTENSOES_VIDEO = ['webm', 'mp4'] as const;
export const EXTENSOES_MIDIA = [...EXTENSOES, ...EXTENSOES_VIDEO] as const;
/** Extensões aceitas na biblioteca (imagens e PDF). Capas, retratos e fundos continuam só com EXTENSOES. */
export const EXTENSOES_BIBLIOTECA = [...EXTENSOES_MIDIA, 'pdf'] as const;

export class ErroArquivos extends Error {}

export interface EntradaDir {
  name: string;
  isDirectory: boolean;
  isFile: boolean;
}

export interface BackendFs {
  readDir(rel: string): Promise<EntradaDir[]>;
  mkdir(rel: string): Promise<void>;
  exists(rel: string): Promise<boolean>;
  writeFile(rel: string, bytes: Uint8Array): Promise<void>;
  /** copia um arquivo de um caminho absoluto qualquer (drag-and-drop do SO) */
  copyFromAbsolute(abs: string, rel: string): Promise<void>;
  remove(rel: string, recursivo?: boolean): Promise<void>;
  rename(de: string, para: string): Promise<void>;
  size(rel: string): Promise<number>;
  /** lê o arquivo inteiro (opcional: só quem envia imagens pela rede precisa) */
  readFile?(rel: string): Promise<Uint8Array>;
  /** copia um arquivo dentro da pasta de dados sem trazê-lo para a memória (opcional) */
  copy?(de: string, para: string): Promise<void>;
  /** caminho absoluto da pasta de dados do app */
  base(): Promise<string>;
}

let backend: BackendFs | null = null;
/** Para testes. */
export function definirBackend(b: BackendFs | null) {
  backend = b;
}

/** Disponível só dentro do Tauri (no navegador as telas mostram um aviso). */
export const arquivosDisponivel = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** O acesso ao disco do app (para a cópia de segurança, que percorre as pastas inteiras). */
export const backendDeArquivos = (): Promise<BackendFs> => fs();

async function fs(): Promise<BackendFs> {
  if (backend) return backend;
  if (!arquivosDisponivel()) throw new ErroArquivos('Disponível só no aplicativo.');
  const b = await backendTauri();
  // quem chegou enquanto ele carregava fica: trocar aqui desfaria a escolha
  return (backend ??= b);
}

async function backendTauri(): Promise<BackendFs> {
  const f = await import('@tauri-apps/plugin-fs');
  const { appDataDir } = await import('@tauri-apps/api/path');
  const o = { baseDir: f.BaseDirectory.AppData };
  return {
    readDir: (r) => f.readDir(r, o),
    mkdir: (r) => f.mkdir(r, { ...o, recursive: true }),
    exists: (r) => f.exists(r, o),
    writeFile: (r, b) => f.writeFile(r, b, o),
    copyFromAbsolute: (abs, r) => f.copyFile(abs, r, { toPathBaseDir: f.BaseDirectory.AppData }),
    remove: (r, rec) => f.remove(r, { ...o, recursive: !!rec }),
    rename: (a, b) => f.rename(a, b, { oldPathBaseDir: f.BaseDirectory.AppData, newPathBaseDir: f.BaseDirectory.AppData }),
    size: async (r) => (await f.stat(r, o)).size,
    readFile: (r) => f.readFile(r, o),
    copy: (a, b) => f.copyFile(a, b, { fromPathBaseDir: f.BaseDirectory.AppData, toPathBaseDir: f.BaseDirectory.AppData }),
    base: () => appDataDir(),
  };
}

// ---------- nomes ----------

const RESERVADOS = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** Remove o que o Windows não aceita em nomes de arquivo/pasta. Devolve '' se sobrar nada. */
export function sanitizarNome(nome: string): string {
  let n = nome
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .replace(/^\.+/, '')
    .trim();
  if (RESERVADOS.test(n.split('.')[0])) n = `_${n}`;
  return n.slice(0, 80);
}

export function extensaoDe(nome: string): string {
  const i = nome.lastIndexOf('.');
  return i < 0 ? '' : nome.slice(i + 1).toLowerCase();
}

export const extensaoValida = (nome: string) => (EXTENSOES as readonly string[]).includes(extensaoDe(nome));
/** Imagem, GIF ou vídeo (WebM/MP4): o que mapas, peças e a biblioteca aceitam. */
export const extensaoDeMidia = (nome: string) => (EXTENSOES_MIDIA as readonly string[]).includes(extensaoDe(nome));
export const ehPdf = (nome: string) => extensaoDe(nome) === 'pdf';
/** Imagem ou PDF (o que a biblioteca guarda). */
export const extensaoDaBiblioteca = (nome: string) => (EXTENSOES_BIBLIOTECA as readonly string[]).includes(extensaoDe(nome));

/** "foto.png" -> { base: "foto", ext: "png" } */
export function separarExtensao(nome: string): { base: string; ext: string } {
  const i = nome.lastIndexOf('.');
  return i <= 0 ? { base: nome, ext: '' } : { base: nome.slice(0, i), ext: nome.slice(i + 1) };
}

/** Nome de arquivo sanitizado, com extensão minúscula. Lança se a extensão não for de imagem aceita. */
export function nomeArquivoSeguro(nome: string, aceitas: readonly string[] = EXTENSOES): string {
  const { base, ext } = separarExtensao(nome.trim());
  if (!aceitas.includes(ext.toLowerCase())) throw new ErroArquivos(`Formato não suportado: ${nome}`);
  const b = sanitizarNome(base) || (ext.toLowerCase() === 'pdf' ? 'documento' : 'imagem');
  return `${b}.${ext.toLowerCase()}`;
}

/** Se `nome` já existe em `existentes` (sem diferenciar maiúsculas), acrescenta " (2)", " (3)"... antes da extensão. */
export function nomeUnico(nome: string, existentes: readonly string[]): string {
  const usados = new Set(existentes.map((e) => e.toLowerCase()));
  if (!usados.has(nome.toLowerCase())) return nome;
  const { base, ext } = separarExtensao(nome);
  for (let i = 2; ; i++) {
    const cand = ext ? `${base} (${i}).${ext}` : `${base} (${i})`;
    if (!usados.has(cand.toLowerCase())) return cand;
  }
}

const juntar = (...p: string[]) => p.filter(Boolean).join('/');
export const caminhoCategoria = (cat: string) => juntar(RAIZ_BIBLIOTECA, cat);
export const caminhoImagem = (cat: string, nome: string) => juntar(RAIZ_BIBLIOTECA, cat, nome);

function categoriaSegura(nome: string): string {
  const n = sanitizarNome(nome);
  if (!n) throw new ErroArquivos('Informe um nome para a categoria.');
  return n;
}

// ---------- URL de exibição ----------

let baseCache = '';

/** Descobre a pasta de dados (necessário antes de urlArquivo). */
export async function prepararBase(): Promise<string> {
  baseCache = (await (await fs()).base()).replace(/[\\/]+$/, '');
  return baseCache;
}
/** Só para testes. */
export const definirBaseCache = (b: string) => (baseCache = b);

/** Caminho absoluto no disco, com o separador da plataforma (null antes de prepararBase). */
export function caminhoAbsoluto(rel: string): string | null {
  if (!baseCache) return null;
  const sep = baseCache.includes('\\') ? '\\' : '/';
  return `${baseCache}${sep}${rel.split('/').join(sep)}`;
}

/**
 * URL para usar em <img src> / background-image.
 * Aceita data:/http(s): (legado) e passa direto; caminhos relativos viram URL do asset protocol.
 */
export function urlArquivo(rel: string, convert?: (abs: string) => string): string {
  if (/^(data:|https?:|blob:)/i.test(rel)) return rel;
  const abs = caminhoAbsoluto(rel);
  if (!abs) return '';
  return (convert ?? convertDefault)(abs);
}
let convertDefault: (abs: string) => string = (abs) => abs;
/** Liga o convertFileSrc do Tauri (chamado ao preparar a base no app). */
export async function iniciarUrls(): Promise<void> {
  const { convertFileSrc } = await import('@tauri-apps/api/core');
  convertDefault = (abs) => convertFileSrc(abs);
  await prepararBase();
}

// ---------- biblioteca ----------

export interface Categoria {
  nome: string;
  quantidade: number;
}
export interface Imagem {
  nome: string;
  categoria: string;
  /** relativo à pasta de dados */
  caminho: string;
}

export const ehImagem = (e: EntradaDir) => e.isFile && extensaoDeMidia(e.name);
export const ordenar = (a: string, b: string) => a.localeCompare(b, 'pt', { numeric: true, sensitivity: 'base' });

/**
 * Fora do aplicativo (navegador de desenvolvimento, testes de ponta a ponta) a biblioteca vive na memória da sessão,
 * para a galeria da mesa funcionar e ser testada sem o Tauri. No app, é sempre o disco.
 */
const arqsMemoria = new Map<string, Uint8Array>();
const dirsMemoria = new Set<string>();
function backendMemoria(): BackendFs {
  const arqs = arqsMemoria;
  const dirs = dirsMemoria;
  const filhos = (rel: string) => {
    const pre = rel ? `${rel}/` : '';
    const nomes = new Map<string, boolean>();
    for (const k of arqs.keys()) if (k.startsWith(pre) && !k.slice(pre.length).includes('/')) nomes.set(k.slice(pre.length), false);
    for (const d of dirs) if (d.startsWith(pre) && d.length > pre.length && !d.slice(pre.length).includes('/')) nomes.set(d.slice(pre.length), true);
    return [...nomes].map(([name, dir]) => ({ name, isDirectory: dir, isFile: !dir }));
  };
  return {
    readDir: async (r) => filhos(r),
    mkdir: async (r) => {
      const p = r.split('/');
      for (let i = 1; i <= p.length; i++) dirs.add(p.slice(0, i).join('/'));
    },
    exists: async (r) => dirs.has(r) || arqs.has(r),
    writeFile: async (r, b) => {
      arqs.set(r, b);
      urlsBiblioteca.delete(r);
    },
    copyFromAbsolute: async () => {
      throw new ErroArquivos('Disponível só no aplicativo.');
    },
    remove: async (r) => {
      arqs.delete(r);
      dirs.delete(r);
      for (const k of [...arqs.keys()]) if (k.startsWith(`${r}/`)) arqs.delete(k);
      for (const d of [...dirs]) if (d.startsWith(`${r}/`)) dirs.delete(d);
    },
    rename: async (de, para) => {
      const b = arqs.get(de);
      if (b) {
        arqs.delete(de);
        arqs.set(para, b);
      } else if (dirs.has(de)) {
        for (const k of [...arqs.keys()]) if (k.startsWith(`${de}/`)) { arqs.set(para + k.slice(de.length), arqs.get(k)!); arqs.delete(k); }
        for (const d of [...dirs]) if (d === de || d.startsWith(`${de}/`)) { dirs.delete(d); dirs.add(para + d.slice(de.length)); }
      }
    },
    size: async (r) => arqs.get(r)?.length ?? 0,
    readFile: async (r) => {
      const b = arqs.get(r);
      if (!b) throw new ErroArquivos('Imagem não encontrada.');
      return b;
    },
    base: async () => '',
  };
}
let memoria: BackendFs | null = null;
async function fsBiblioteca(): Promise<BackendFs> {
  if (backend || arquivosDisponivel()) return fs();
  return (memoria ??= backendMemoria());
}
/** Só para testes: zera a biblioteca em memória. */
export function reiniciarBibliotecaMemoria() {
  memoria = null;
  arqsMemoria.clear();
  dirsMemoria.clear();
  urlsBiblioteca.clear();
}

/** Garante biblioteca/. Na primeira execução (pasta inexistente) cria as categorias sugeridas. */
export async function garantirBiblioteca(): Promise<BackendFs> {
  const d = await fsBiblioteca();
  if (!(await d.exists(RAIZ_BIBLIOTECA))) {
    await d.mkdir(RAIZ_BIBLIOTECA);
    for (const c of CATEGORIAS_INICIAIS) await d.mkdir(caminhoCategoria(c));
  }
  return d;
}

/** Escaneia o disco: cada subpasta de biblioteca/ é uma categoria. */
export async function listarCategorias(): Promise<Categoria[]> {
  const d = await garantirBiblioteca();
  const pastas = (await d.readDir(RAIZ_BIBLIOTECA)).filter((e) => e.isDirectory).map((e) => e.name).sort(ordenar);
  return Promise.all(
    pastas.map(async (nome) => ({
      nome,
      quantidade: (await d.readDir(caminhoCategoria(nome))).filter(ehImagem).length,
    })),
  );
}

/** Todas as imagens da biblioteca, de todas as categorias (galeria da mesa). */
export async function listarTodasImagens(): Promise<Imagem[]> {
  const d = await garantirBiblioteca();
  const varrer = async (pasta: string, prof: number): Promise<Imagem[]> => {
    const rel = pasta ? caminhoCategoria(pasta) : RAIZ_BIBLIOTECA;
    const es = await d.readDir(rel);
    const aqui = es.filter(ehImagem).map((e) => e.name).sort(ordenar).map((nome) => ({ nome, categoria: pasta, caminho: caminhoImagem(pasta, nome) }));
    if (prof >= 12) return aqui;
    const subs = es.filter((e) => e.isDirectory).map((e) => e.name).sort(ordenar);
    const filhas = await Promise.all(subs.map((s) => varrer(pasta ? `${pasta}/${s}` : s, prof + 1)));
    return [...aqui, ...filhas.flat()];
  };
  return varrer('', 0);
}

/** Lê os bytes de uma imagem da biblioteca (caminho relativo `biblioteca/<categoria>/<nome>`). */
export async function lerArquivoBiblioteca(rel: string): Promise<Uint8Array> {
  if (!ehCaminhoGaleria(rel)) throw new ErroArquivos('Caminho inválido.');
  const d = await fsBiblioteca();
  if (!d.readFile) throw new ErroArquivos('Leitura de arquivos indisponível.');
  return d.readFile(rel);
}

const urlsBiblioteca = new Map<string, string>();
/** URL de exibição de uma imagem da biblioteca: asset protocol no app; blob da memória fora dele. */
export function urlBiblioteca(rel: string): string {
  if (!backend && !arquivosDisponivel()) {
    let u = urlsBiblioteca.get(rel);
    if (!u) {
      const b = arqsMemoria.get(rel);
      if (!b) return '';
      u = URL.createObjectURL(new Blob([b as BlobPart], { type: mimeDeArquivo(rel) }));
      urlsBiblioteca.set(rel, u);
    }
    return u;
  }
  return urlArquivo(rel);
}

export async function listarImagens(categoria: string): Promise<Imagem[]> {
  const d = await garantirBiblioteca();
  if (!(await d.exists(caminhoCategoria(categoria)))) return [];
  return (await d.readDir(caminhoCategoria(categoria)))
    .filter(ehImagem)
    .map((e) => e.name)
    .sort(ordenar)
    .map((nome) => ({ nome, categoria, caminho: caminhoImagem(categoria, nome) }));
}

/** Cria a categoria e devolve o nome final (sanitizado). Lança se já existir. */
export async function criarCategoria(nome: string): Promise<string> {
  const n = categoriaSegura(nome);
  const d = await garantirBiblioteca();
  const atuais = (await d.readDir(RAIZ_BIBLIOTECA)).map((e) => e.name.toLowerCase());
  if (atuais.includes(n.toLowerCase())) throw new ErroArquivos(`Já existe uma categoria "${n}".`);
  await d.mkdir(caminhoCategoria(n));
  return n;
}

export async function renomearCategoria(atual: string, novo: string): Promise<string> {
  const n = categoriaSegura(novo);
  if (n === atual) return n;
  const d = await garantirBiblioteca();
  const outros = (await d.readDir(RAIZ_BIBLIOTECA)).map((e) => e.name).filter((x) => x !== atual);
  if (outros.some((x) => x.toLowerCase() === n.toLowerCase())) throw new ErroArquivos(`Já existe uma categoria "${n}".`);
  await d.rename(caminhoCategoria(atual), caminhoCategoria(n));
  return n;
}

/** Apaga a pasta e tudo que há nela. Devolve quantas imagens foram apagadas. */
export async function excluirCategoria(nome: string): Promise<number> {
  const d = await garantirBiblioteca();
  const q = (await d.readDir(caminhoCategoria(nome))).filter(ehImagem).length;
  await d.remove(caminhoCategoria(nome), true);
  return q;
}

async function nomesNaPasta(d: BackendFs, rel: string): Promise<string[]> {
  if (!(await d.exists(rel))) await d.mkdir(rel);
  return (await d.readDir(rel)).map((e) => e.name);
}

/** Grava bytes em biblioteca/<categoria>/; devolve a imagem salva (nome pode ganhar sufixo). */
export async function salvarImagem(categoria: string, nomeOrigem: string, bytes: Uint8Array): Promise<Imagem> {
  const d = await garantirBiblioteca();
  const seguro = nomeArquivoSeguro(nomeOrigem);
  const nome = nomeUnico(seguro, await nomesNaPasta(d, caminhoCategoria(categoria)));
  await d.writeFile(caminhoImagem(categoria, nome), bytes);
  return { nome, categoria, caminho: caminhoImagem(categoria, nome) };
}

/** Copia um arquivo de um caminho absoluto (drag-and-drop do SO). */
export async function salvarImagemDeCaminho(categoria: string, caminhoOrigem: string): Promise<Imagem> {
  const d = await garantirBiblioteca();
  const nomeOrigem = caminhoOrigem.split(/[\\/]/).pop() ?? '';
  const seguro = nomeArquivoSeguro(nomeOrigem);
  const nome = nomeUnico(seguro, await nomesNaPasta(d, caminhoCategoria(categoria)));
  await d.copyFromAbsolute(caminhoOrigem, caminhoImagem(categoria, nome));
  return { nome, categoria, caminho: caminhoImagem(categoria, nome) };
}

/** Renomeia mantendo a extensão. `novoNome` é o nome sem extensão (se vier com a extensão original, ela é aceita). */
export async function renomearImagem(categoria: string, nome: string, novoNome: string): Promise<Imagem> {
  const { ext } = separarExtensao(nome);
  let base = novoNome.trim();
  if (ext && base.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) base = base.slice(0, -(ext.length + 1));
  base = sanitizarNome(base);
  if (!base) throw new ErroArquivos('Informe um nome.');
  const alvo = `${base}.${ext.toLowerCase()}`;
  if (alvo === nome) return { nome, categoria, caminho: caminhoImagem(categoria, nome) };
  const d = await garantirBiblioteca();
  const outros = (await nomesNaPasta(d, caminhoCategoria(categoria))).filter((n) => n !== nome);
  const final = nomeUnico(alvo, outros);
  await d.rename(caminhoImagem(categoria, nome), caminhoImagem(categoria, final));
  return { nome: final, categoria, caminho: caminhoImagem(categoria, final) };
}

export async function moverImagem(de: string, nome: string, para: string): Promise<Imagem> {
  if (de === para) return { nome, categoria: de, caminho: caminhoImagem(de, nome) };
  const d = await garantirBiblioteca();
  const final = nomeUnico(nome, await nomesNaPasta(d, caminhoCategoria(para)));
  await d.rename(caminhoImagem(de, nome), caminhoImagem(para, final));
  return { nome: final, categoria: para, caminho: caminhoImagem(para, final) };
}

export async function excluirImagem(categoria: string, nome: string): Promise<void> {
  await (await fs()).remove(caminhoImagem(categoria, nome));
}

export async function tamanhoArquivo(rel: string): Promise<number> {
  return (await fs()).size(rel);
}

/** Abre biblioteca/<categoria> (ou a raiz) no Explorer. */
export async function abrirPastaCategoria(categoria?: string): Promise<void> {
  await garantirBiblioteca();
  if (!baseCache) await prepararBase();
  const rel = categoria ? caminhoCategoria(categoria) : RAIZ_BIBLIOTECA;
  const abs = caminhoAbsoluto(rel);
  if (!abs) throw new ErroArquivos('Pasta indisponível.');
  const { openPath } = await import('@tauri-apps/plugin-opener');
  await openPath(abs);
}

/** Abre uma pasta (caminho relativo à pasta de dados) no Explorer; `revelar` seleciona o arquivo dentro da pasta dele. */
export async function abrirRelNoExplorer(rel: string, revelar = false): Promise<void> {
  if (!ehCaminhoGaleria(rel) && rel !== RAIZ_GALERIAS) throw new ErroArquivos('Caminho inválido.');
  await garantirBiblioteca();
  if (!baseCache) await prepararBase();
  const abs = caminhoAbsoluto(rel);
  if (!abs) throw new ErroArquivos('Pasta indisponível.');
  const { openPath, revealItemInDir } = await import('@tauri-apps/plugin-opener');
  if (revelar) await revealItemInDir(abs);
  else await openPath(abs);
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

// ---------- capas de campanha ----------

async function removerArquivosCapa(d: BackendFs, id: string, exceto?: string) {
  if (!(await d.exists(RAIZ_CAPAS))) return;
  for (const e of await d.readDir(RAIZ_CAPAS)) {
    const { base } = separarExtensao(e.name);
    if (e.isFile && base === id && e.name !== exceto) await d.remove(juntar(RAIZ_CAPAS, e.name));
  }
}

/** Grava campanhas/<id>.<ext> (substitui capa anterior da mesma campanha). Devolve o caminho relativo. */
export async function salvarCapa(id: string, nomeOrigem: string, bytes: Uint8Array): Promise<string> {
  const ext = extensaoDe(nomeOrigem);
  if (!(EXTENSOES as readonly string[]).includes(ext)) throw new ErroArquivos(`Formato não suportado: ${nomeOrigem}`);
  const idSeguro = sanitizarNome(id);
  const d = await fs();
  await d.mkdir(RAIZ_CAPAS);
  const nome = `${idSeguro}.${ext}`;
  await d.writeFile(juntar(RAIZ_CAPAS, nome), bytes);
  await removerArquivosCapa(d, idSeguro, nome);
  return juntar(RAIZ_CAPAS, nome);
}

/** Apaga a capa enviada (campanhas/<id>.*). Não mexe na biblioteca. Ignora erros e o navegador. */
export async function removerCapa(id: string): Promise<void> {
  if (!backend && !arquivosDisponivel()) return;
  try {
    await removerArquivosCapa(await fs(), sanitizarNome(id));
  } catch {
    /* sem capa ou sem acesso: nada a fazer */
  }
}

/** true se a arte é uma capa enviada (fica em campanhas/), e não uma referência à biblioteca. */
export const ehCapaEnviada = (arte: string | undefined) => !!arte && arte.startsWith(`${RAIZ_CAPAS}/`);

// ---------- retratos de personagem ----------

/** Grava retratos/<id>-<n>.<ext> (n muda a cada envio, para o WebView não usar a imagem antiga em cache) e apaga os anteriores da ficha. */
export async function salvarRetrato(id: string, ext: string, bytes: Uint8Array): Promise<string> {
  const e = ext.toLowerCase();
  if (!(EXTENSOES as readonly string[]).includes(e)) throw new ErroArquivos(`Formato não suportado: ${ext}`);
  const idSeguro = sanitizarNome(id);
  if (!idSeguro) throw new ErroArquivos('Ficha sem identificador.');
  const d = await fs();
  await d.mkdir(RAIZ_RETRATOS);
  const nome = `${idSeguro}-${Date.now().toString(36)}.${e}`;
  await d.writeFile(juntar(RAIZ_RETRATOS, nome), bytes);
  await removerArquivosRetrato(d, idSeguro, nome);
  return juntar(RAIZ_RETRATOS, nome);
}

async function removerArquivosRetrato(d: BackendFs, id: string, exceto?: string) {
  if (!(await d.exists(RAIZ_RETRATOS))) return;
  for (const e of await d.readDir(RAIZ_RETRATOS)) {
    if (e.isFile && e.name.startsWith(`${id}-`) && e.name !== exceto) await d.remove(juntar(RAIZ_RETRATOS, e.name));
  }
}

/** Apaga as imagens da ficha em retratos/. Ignora erros e o navegador. */
export async function removerRetrato(id: string): Promise<void> {
  if (!backend && !arquivosDisponivel()) return;
  try {
    await removerArquivosRetrato(await fs(), sanitizarNome(id));
  } catch {
    /* sem imagem ou sem acesso: nada a fazer */
  }
}

// ---------- fundos dos mapas (páginas da mesa) ----------
// mapas/<mesa>/<id da imagem>.<ext>. Fora do Tauri (navegador, testes sem backend) as imagens ficam só na memória da sessão.
const memoriaMapas = new Map<string, Uint8Array>();
const urlsMemoria = new Map<string, string>();

const semDisco = () => !backend && !arquivosDisponivel();

/** Grava o fundo de um mapa e devolve o caminho relativo (guardado na página). */
export async function salvarArquivoMapa(mesaId: string, nome: string, bytes: Uint8Array): Promise<string> {
  const mesa = sanitizarNome(mesaId) || 'mesa';
  const arq = sanitizarNome(nome);
  if (!arq || !extensaoDeMidia(arq)) throw new ErroArquivos('Nome de imagem inválido.');
  const rel = juntar(RAIZ_MAPAS, mesa, arq);
  if (semDisco()) {
    memoriaMapas.set(rel, bytes);
    return rel;
  }
  const d = await fs();
  await d.mkdir(juntar(RAIZ_MAPAS, mesa));
  await d.writeFile(rel, bytes);
  return rel;
}

export async function lerArquivoMapa(rel: string): Promise<Uint8Array> {
  if (semDisco()) {
    const b = memoriaMapas.get(rel);
    if (!b) throw new ErroArquivos('Imagem não encontrada.');
    return b;
  }
  const d = await fs();
  if (!d.readFile) throw new ErroArquivos('Leitura de arquivos indisponível.');
  return d.readFile(rel);
}

export async function removerArquivoMapa(rel: string): Promise<void> {
  if (!rel.startsWith(`${RAIZ_MAPAS}/`) || rel.includes('..')) return;
  const limpa = urlsMapaLimpas.get(rel);
  if (limpa) URL.revokeObjectURL(limpa);
  urlsMapaLimpas.delete(rel);
  pedidosMapaLimpos.delete(rel);
  if (semDisco()) {
    memoriaMapas.delete(rel);
    const u = urlsMemoria.get(rel);
    if (u) URL.revokeObjectURL(u);
    urlsMemoria.delete(rel);
    return;
  }
  try {
    const d = await fs();
    if (await d.exists(rel)) await d.remove(rel);
  } catch {
    /* já não existe ou sem acesso */
  }
}

/** Apaga a pasta de fundos de uma mesa (ao excluir a mesa). */
export async function removerArquivosMapaDaMesa(mesaId: string): Promise<void> {
  const mesa = sanitizarNome(mesaId);
  if (!mesa) return;
  if (semDisco()) {
    for (const k of [...memoriaMapas.keys()]) if (k.startsWith(`${RAIZ_MAPAS}/${mesa}/`)) await removerArquivoMapa(k);
    return;
  }
  try {
    const d = await fs();
    const dir = juntar(RAIZ_MAPAS, mesa);
    if (await d.exists(dir)) await d.remove(dir, true);
  } catch {
    /* nada a fazer */
  }
}

const MIME_POR_EXT: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', webm: 'video/webm', mp4: 'video/mp4' };
export const mimeDeArquivo = (nome: string) => MIME_POR_EXT[extensaoDe(nome)] ?? 'image/webp';

/** URL para <img>/Image do fundo (asset protocol no app; blob na memória fora dele). */
export function urlArquivoMapa(rel: string): string {
  const b = memoriaMapas.get(rel);
  if (b) {
    let u = urlsMemoria.get(rel);
    if (!u) {
      u = URL.createObjectURL(new Blob([b as BlobPart], { type: mimeDeArquivo(rel) }));
      urlsMemoria.set(rel, u);
    }
    return u;
  }
  return urlArquivo(rel);
}

const urlsMapaLimpas = new Map<string, string>();
const pedidosMapaLimpos = new Set<string>();
/**
 * URL do fundo/peça animado (GIF, WebM, MP4) lida dos bytes (blob, mesma origem do app): a do protocolo asset é de outra origem no .exe
 * e suja o canvas / não deixa ler os bytes do GIF. Devolve null enquanto lê; `aoPronto` avisa quando a URL passa a existir.
 */
export function urlArquivoMapaLimpa(rel: string, mime: string, aoPronto: () => void): string | null {
  if (memoriaMapas.has(rel)) return urlArquivoMapa(rel);
  const u = urlsMapaLimpas.get(rel);
  if (u) return u;
  if (!pedidosMapaLimpos.has(rel)) {
    pedidosMapaLimpos.add(rel);
    lerArquivoMapa(rel)
      .then((b) => {
        urlsMapaLimpas.set(rel, URL.createObjectURL(new Blob([b as BlobPart], { type: mime })));
        aoPronto();
      })
      .catch(() => pedidosMapaLimpos.delete(rel));
  }
  return null;
}

/** Abre um arquivo da biblioteca no programa padrão do Windows (ex.: PDF no leitor do usuário). */
export async function abrirArquivoBiblioteca(rel: string): Promise<void> {
  if (!ehCaminhoGaleria(rel)) throw new ErroArquivos('Caminho inválido.');
  if (!baseCache) await prepararBase();
  const abs = caminhoAbsoluto(rel);
  if (!abs) throw new ErroArquivos('Arquivo indisponível.');
  const { openPath } = await import('@tauri-apps/plugin-opener');
  await openPath(abs);
}
