// Biblioteca com pastas e subpastas reais no disco (%APPDATA%\app.wayfarer.vtt\biblioteca\...). TS puro, sem UI.
// Várias pastas principais: a "Biblioteca" (biblioteca/, pasta '') e as outras criadas pelo usuário em galerias/<nome>/,
// cuja pasta é "@<nome>" (e "@<nome>/sub/..." dentro). Nenhuma subpasta da Biblioteca pode começar com "@".
// "pasta" = caminho relativo à raiz dela, com "/" ('' = a raiz da Biblioteca). "caminho" de um item = relativo à pasta de dados
// (biblioteca/<pasta>/<nome>), o mesmo formato guardado em Campanha.arte e no avatar do perfil.
import {
  ErroArquivos,
  RAIZ_BIBLIOTECA,
  RAIZ_GALERIAS,
  abrirRelNoExplorer,
  ehCaminhoGaleria,
  caminhoAbsoluto,
  ehPdf,
  extensaoDaBiblioteca,
  EXTENSOES_BIBLIOTECA,
  garantirBiblioteca,
  nomeArquivoSeguro,
  nomeUnico,
  ordenar,
  prepararBase,
  sanitizarNome,
  separarExtensao,
  type BackendFs,
} from './arquivos';
import { ehNomeDeVideo } from './mesa/midia';

export type TipoItem = 'imagem' | 'video' | 'pdf';
export interface Item {
  nome: string;
  /** pasta relativa a biblioteca/ ('' = raiz) */
  pasta: string;
  /** relativo à pasta de dados: biblioteca/<pasta>/<nome> */
  caminho: string;
  tipo: TipoItem;
}
export interface NoPasta {
  nome: string;
  pasta: string;
  filhos: NoPasta[];
  /** itens diretamente nesta pasta */
  itens: number;
  /** itens aqui e em todas as subpastas */
  total: number;
  /** só na raiz da Biblioteca: as outras pastas principais (cada uma uma árvore, com pasta "@nome") */
  extras?: NoPasta[];
}

const PROFUNDIDADE_MAX = 12;
const juntar = (...p: string[]) => p.filter(Boolean).join('/');
/** Caminho no disco (relativo à pasta de dados) de uma pasta da galeria. */
export const relPasta = (pasta: string) => (pasta.startsWith('@') ? juntar(RAIZ_GALERIAS, pasta.slice(1)) : juntar(RAIZ_BIBLIOTECA, pasta));
/** É uma pasta principal (a Biblioteca ou uma "@nome")? */
export const ehPrincipal = (pasta: string) => pasta === '' || (pasta.startsWith('@') && !pasta.includes('/'));
/** A pasta principal a que `pasta` pertence: '' (Biblioteca) ou "@nome". */
export const raizDe = (pasta: string) => (pasta.startsWith('@') ? pasta.split('/')[0] : '');
export const caminhoItem = (pasta: string, nome: string) => juntar(relPasta(pasta), nome);
export const pastaPai = (pasta: string) => pasta.split('/').slice(0, -1).join('/');
export const nomeDaPasta = (pasta: string) => (pasta.split('/').pop() ?? '').replace(/^@/, '');
export const tipoDe = (nome: string): TipoItem => (ehPdf(nome) ? 'pdf' : ehNomeDeVideo(nome) ? 'video' : 'imagem');

/** "Mapas/Masmorras" -> ['Mapas', 'Masmorras'] (para a trilha de navegação). */
export const partesDaPasta = (pasta: string) => pasta.split('/').filter(Boolean);
/** Todas as pastas acima e a própria, para a trilha: [{nome, pasta}] */
export function trilha(pasta: string): { nome: string; pasta: string }[] {
  const ps = partesDaPasta(pasta);
  return ps.map((nome, i) => ({ nome: nome.replace(/^@/, ''), pasta: ps.slice(0, i + 1).join('/') }));
}

/** `candidata` é a própria `pasta` ou está dentro dela? */
export const estaDentro = (candidata: string, pasta: string) => !!pasta && (candidata === pasta || candidata.startsWith(`${pasta}/`));

/** Pode mover as pastas/itens para `destino`? (não para dentro de si mesma, nem para onde já estão) */
export function podeMoverPara(origens: { tipo: 'pasta' | 'item'; pasta: string }[], destino: string): boolean {
  return origens.every((o) => {
    if (o.tipo === 'pasta') return !ehPrincipal(o.pasta) && !estaDentro(destino, o.pasta) && pastaPai(o.pasta) !== destino;
    return o.pasta !== destino;
  });
}

// ---------- varredura ----------

async function varrer(d: BackendFs, pasta: string, prof: number, itensAcc: Item[] | null): Promise<NoPasta> {
  const es = await d.readDir(relPasta(pasta));
  const itens = es
    .filter((e) => e.isFile && extensaoDaBiblioteca(e.name))
    .map((e) => e.name)
    .sort(ordenar)
    .map((nome): Item => ({ nome, pasta, caminho: caminhoItem(pasta, nome), tipo: tipoDe(nome) }));
  itensAcc?.push(...itens);
  const filhos: NoPasta[] = [];
  if (prof < PROFUNDIDADE_MAX) {
    for (const nome of es.filter((e) => e.isDirectory).map((e) => e.name).sort(ordenar)) {
      filhos.push(await varrer(d, juntar(pasta, nome), prof + 1, itensAcc));
    }
  }
  return { nome: nomeDaPasta(pasta) || 'Biblioteca', pasta, filhos, itens: itens.length, total: itens.length + filhos.reduce((s, f) => s + f.total, 0) };
}

/** Nomes das outras pastas principais (galerias/<nome>), em ordem. */
export async function listarPrincipais(): Promise<string[]> {
  const d = await garantirBiblioteca();
  if (!(await d.exists(RAIZ_GALERIAS))) return [];
  return (await d.readDir(RAIZ_GALERIAS)).filter((e) => e.isDirectory).map((e) => e.name).sort(ordenar);
}

/** Árvore completa lida do disco (a raiz tem pasta ''; `extras` traz as outras pastas principais). O disco é a fonte da verdade. */
export async function lerArvore(): Promise<NoPasta> {
  return (await lerTudo()).arvore;
}

/** Árvore e todos os itens (imagens e PDFs) de todas as pastas principais, de uma vez só. */
export async function lerTudo(): Promise<{ arvore: NoPasta; itens: Item[] }> {
  const itens: Item[] = [];
  const d = await garantirBiblioteca();
  const arvore = await varrer(d, '', 0, itens);
  const extras: NoPasta[] = [];
  for (const nome of await listarPrincipais()) extras.push(await varrer(d, `@${nome}`, 0, itens));
  if (extras.length) arvore.extras = extras;
  return { arvore, itens };
}

export async function listarItens(pasta: string): Promise<Item[]> {
  const d = await garantirBiblioteca();
  if (!(await d.exists(relPasta(pasta)))) return [];
  return (await d.readDir(relPasta(pasta)))
    .filter((e) => e.isFile && extensaoDaBiblioteca(e.name))
    .map((e) => e.name)
    .sort(ordenar)
    .map((nome) => ({ nome, pasta, caminho: caminhoItem(pasta, nome), tipo: tipoDe(nome) }));
}

export function acharNo(raiz: NoPasta, pasta: string): NoPasta | null {
  if (raiz.pasta === pasta) return raiz;
  if (raiz.extras && pasta.startsWith('@')) {
    const r = raiz.extras.find((e) => estaDentro(pasta, e.pasta));
    return r ? acharNo(r, pasta) : null;
  }
  for (const f of raiz.filhos) {
    if (estaDentro(pasta, f.pasta)) return acharNo(f, pasta);
  }
  return null;
}

/** Todas as pastas em ordem de árvore, com a profundidade (para <select> e listas). A raiz fica de fora. */
export interface PastaPlana {
  pasta: string;
  nome: string;
  nivel: number;
  /** nome da pasta principal a que pertence ("Biblioteca" ou o nome da outra) */
  grupo: string;
  /** é a própria pasta principal (só as "@nome"; a Biblioteca fica de fora) */
  principal?: boolean;
}
/** A Biblioteca (sem ela mesma) e depois cada outra pasta principal (ela mesma, nível 0, e o que há dentro). */
export function pastasPlanas(raiz: NoPasta): PastaPlana[] {
  const out: PastaPlana[] = [];
  const ir = (n: NoPasta, nivel: number, grupo: string) => {
    for (const f of n.filhos) {
      out.push({ pasta: f.pasta, nome: f.nome, nivel, grupo });
      ir(f, nivel + 1, grupo);
    }
  };
  ir(raiz, 0, 'Biblioteca');
  for (const e of raiz.extras ?? []) {
    out.push({ pasta: e.pasta, nome: e.nome, nivel: 0, grupo: e.nome, principal: true });
    ir(e, 1, e.nome);
  }
  return out;
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Busca por nome ou pasta (sem acento/maiúsculas) em todos os itens. `pasta` limita a essa pasta e subpastas. */
export function buscarItens(itens: readonly Item[], texto: string, pasta = ''): Item[] {
  const termos = semAcento(texto).split(/\s+/).filter(Boolean);
  return itens.filter((i) => {
    if (pasta && !estaDentro(i.pasta, pasta)) return false;
    const alvo = semAcento(`${i.nome} ${i.pasta}`);
    return termos.every((t) => alvo.includes(t));
  });
}

// ---------- pastas ----------

const nomePastaSeguro = (nome: string) => {
  const n = sanitizarNome(nome);
  if (!n) throw new ErroArquivos('Informe um nome para a pasta.');
  if (n.startsWith('@')) throw new ErroArquivos('O nome da pasta não pode começar com "@".');
  return n;
};
async function nomesEm(d: BackendFs, pasta: string): Promise<string[]> {
  if (!(await d.exists(relPasta(pasta)))) return [];
  return (await d.readDir(relPasta(pasta))).map((e) => e.name);
}

/** Cria uma subpasta dentro de `pai` ('' = raiz) e devolve o caminho dela. Lança se o nome já existir. */
export async function criarPasta(pai: string, nome: string): Promise<string> {
  const n = nomePastaSeguro(nome);
  const d = await garantirBiblioteca();
  if ((await nomesEm(d, pai)).some((x) => x.toLowerCase() === n.toLowerCase())) throw new ErroArquivos(`Já existe "${n}" aqui.`);
  const nova = juntar(pai, n);
  await d.mkdir(relPasta(nova));
  return nova;
}

/** Renomeia a pasta (mesmo pai). Devolve o novo caminho. */
export async function renomearPasta(pasta: string, novoNome: string): Promise<string> {
  if (!pasta) throw new ErroArquivos('A biblioteca não pode ser renomeada.');
  if (ehPrincipal(pasta)) return renomearPrincipal(pasta, novoNome);
  const n = nomePastaSeguro(novoNome);
  if (n === nomeDaPasta(pasta)) return pasta;
  const pai = pastaPai(pasta);
  const d = await garantirBiblioteca();
  if ((await nomesEm(d, pai)).some((x) => x !== nomeDaPasta(pasta) && x.toLowerCase() === n.toLowerCase())) throw new ErroArquivos(`Já existe "${n}" aqui.`);
  const nova = juntar(pai, n);
  await d.rename(relPasta(pasta), relPasta(nova));
  return nova;
}

export interface Contagem {
  itens: number;
  pastas: number;
}
/** Quantos itens e subpastas há dentro da pasta (para avisar antes de apagar). */
export function contarDentro(raiz: NoPasta, pasta: string): Contagem {
  const no = acharNo(raiz, pasta);
  if (!no) return { itens: 0, pastas: 0 };
  const contar = (n: NoPasta): number => n.filhos.reduce((s, f) => s + 1 + contar(f), 0);
  return { itens: no.total, pastas: contar(no) };
}

/** Apaga a pasta e tudo dentro. */
export async function excluirPasta(pasta: string): Promise<void> {
  if (!pasta) throw new ErroArquivos('A biblioteca não pode ser apagada.');
  const d = await garantirBiblioteca();
  await d.remove(relPasta(pasta), true);
}

/** Move a pasta (com tudo dentro) para `destino`. Devolve o novo caminho. */
export async function moverPasta(pasta: string, destino: string): Promise<string> {
  if (!pasta) throw new ErroArquivos('A biblioteca não pode ser movida.');
  if (ehPrincipal(pasta)) throw new ErroArquivos('Uma pasta principal não pode ser movida para dentro de outra.');
  if (estaDentro(destino, pasta)) throw new ErroArquivos('Não dá para mover uma pasta para dentro dela mesma.');
  if (pastaPai(pasta) === destino) return pasta;
  const d = await garantirBiblioteca();
  const nome = nomeUnico(nomeDaPasta(pasta), await nomesEm(d, destino));
  const nova = juntar(destino, nome);
  if (!(await d.exists(relPasta(destino)))) await d.mkdir(relPasta(destino));
  await d.rename(relPasta(pasta), relPasta(nova));
  return nova;
}

// ---------- pastas principais ----------

const nomePrincipalSeguro = (nome: string) => {
  const n = nomePastaSeguro(nome);
  if (n.toLowerCase() === 'biblioteca') throw new ErroArquivos('"Biblioteca" já é uma pasta principal.');
  return n;
};
/** Cria uma pasta principal nova (galerias/<nome>) e devolve a pasta ("@nome"). */
export async function criarPrincipal(nome: string): Promise<string> {
  const n = nomePrincipalSeguro(nome);
  const d = await garantirBiblioteca();
  if ((await listarPrincipais()).some((x) => x.toLowerCase() === n.toLowerCase())) throw new ErroArquivos(`Já existe a pasta principal "${n}".`);
  await d.mkdir(juntar(RAIZ_GALERIAS, n));
  return `@${n}`;
}
/** Renomeia uma pasta principal "@nome" (a Biblioteca não). Devolve a nova pasta. */
export async function renomearPrincipal(pasta: string, novoNome: string): Promise<string> {
  if (!pasta.startsWith('@') || pasta.includes('/')) throw new ErroArquivos('Só as pastas principais criadas por você podem ser renomeadas.');
  const n = nomePrincipalSeguro(novoNome);
  if (n === nomeDaPasta(pasta)) return pasta;
  const d = await garantirBiblioteca();
  if ((await listarPrincipais()).some((x) => x !== nomeDaPasta(pasta) && x.toLowerCase() === n.toLowerCase())) throw new ErroArquivos(`Já existe a pasta principal "${n}".`);
  await d.rename(relPasta(pasta), juntar(RAIZ_GALERIAS, n));
  return `@${n}`;
}

// ---------- itens ----------

export async function moverItem(caminho: string, destino: string): Promise<Item> {
  const { pasta, nome } = separarCaminho(caminho);
  if (pasta === destino) return { nome, pasta, caminho, tipo: tipoDe(nome) };
  const d = await garantirBiblioteca();
  const final = nomeUnico(nome, await nomesEm(d, destino));
  if (!(await d.exists(relPasta(destino)))) await d.mkdir(relPasta(destino));
  await d.rename(caminho, caminhoItem(destino, final));
  return { nome: final, pasta: destino, caminho: caminhoItem(destino, final), tipo: tipoDe(final) };
}

/** Renomeia mantendo a extensão. */
export async function renomearItem(caminho: string, novoNome: string): Promise<Item> {
  const { pasta, nome } = separarCaminho(caminho);
  const { ext } = separarExtensao(nome);
  let base = novoNome.trim();
  if (ext && base.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) base = base.slice(0, -(ext.length + 1));
  base = sanitizarNome(base);
  if (!base) throw new ErroArquivos('Informe um nome.');
  const alvo = `${base}.${ext.toLowerCase()}`;
  if (alvo === nome) return { nome, pasta, caminho, tipo: tipoDe(nome) };
  const d = await garantirBiblioteca();
  const final = nomeUnico(alvo, (await nomesEm(d, pasta)).filter((x) => x !== nome));
  await d.rename(caminho, caminhoItem(pasta, final));
  return { nome: final, pasta, caminho: caminhoItem(pasta, final), tipo: tipoDe(final) };
}

export async function excluirItem(caminho: string): Promise<void> {
  if (!ehCaminhoGaleria(caminho)) throw new ErroArquivos('Caminho inválido.');
  await (await garantirBiblioteca()).remove(caminho);
}

export function separarCaminho(caminho: string): { pasta: string; nome: string } {
  // a raiz de outro sistema tem mais de um nível (sistemas/<id>/galerias)
  const raiz = [RAIZ_GALERIAS, RAIZ_BIBLIOTECA].find((r) => caminho.startsWith(`${r}/`)) ?? caminho.split('/')[0];
  const p = caminho.slice(raiz.length + 1).split('/');
  const nome = p[p.length - 1];
  if (raiz === RAIZ_GALERIAS) return { nome, pasta: `@${p.slice(0, -1).join('/')}` };
  return { nome, pasta: p.slice(0, -1).join('/') };
}

/** Grava uma imagem ou PDF em `pasta` (criada se não existir). O nome ganha sufixo se repetir. */
export async function salvarItem(pasta: string, nomeOrigem: string, bytes: Uint8Array): Promise<Item> {
  const d = await garantirBiblioteca();
  const seguro = nomeArquivoSeguro(nomeOrigem, EXTENSOES_BIBLIOTECA);
  const nome = nomeUnico(seguro, await nomesEm(d, pasta));
  if (!(await d.exists(relPasta(pasta)))) await d.mkdir(relPasta(pasta));
  await d.writeFile(caminhoItem(pasta, nome), bytes);
  return { nome, pasta, caminho: caminhoItem(pasta, nome), tipo: tipoDe(nome) };
}

/** Copia um arquivo de um caminho absoluto (soltar do sistema) para `pasta`. */
export async function salvarItemDeCaminho(pasta: string, origem: string): Promise<Item> {
  const d = await garantirBiblioteca();
  const seguro = nomeArquivoSeguro(origem.split(/[\\/]/).pop() ?? '', EXTENSOES_BIBLIOTECA);
  const nome = nomeUnico(seguro, await nomesEm(d, pasta));
  if (!(await d.exists(relPasta(pasta)))) await d.mkdir(relPasta(pasta));
  await d.copyFromAbsolute(origem, caminhoItem(pasta, nome));
  return { nome, pasta, caminho: caminhoItem(pasta, nome), tipo: tipoDe(nome) };
}

/** Abre a pasta no Explorer ('' = a raiz da biblioteca). */
export async function abrirNoExplorer(pasta = ''): Promise<void> {
  await abrirRelNoExplorer(relPasta(pasta));
}
/** Abre o Explorer com o arquivo selecionado. */
export async function revelarNoExplorer(caminho: string): Promise<void> {
  await abrirRelNoExplorer(caminho, true);
}
/** Caminho completo no Windows (ou, fora do app, o caminho relativo) de uma pasta ou arquivo, para "Copiar caminho". */
export function caminhoParaCopiar(rel: string): string {
  return caminhoAbsoluto(rel) || rel;
}

// ---------- copiar / recortar / colar ----------

export interface AreaTransferencia {
  modo: 'copiar' | 'recortar';
  pastas: string[];
  itens: string[];
}
export interface Movimento {
  /** caminho no disco antes e depois (relativo à pasta de dados); `de` e `para` valem para pastas e arquivos */
  de: string;
  para: string;
  tipo: 'pasta' | 'item';
  copia: boolean;
}

async function copiarArvore(d: BackendFs, de: string, para: string): Promise<void> {
  await d.mkdir(para);
  for (const e of await d.readDir(de)) {
    if (e.isDirectory) await copiarArvore(d, juntar(de, e.name), juntar(para, e.name));
    else if (d.readFile) await d.writeFile(juntar(para, e.name), await d.readFile(juntar(de, e.name)));
  }
}
/** Copia um arquivo para a pasta `destino` (nome ganha sufixo se repetir). */
export async function copiarItem(caminho: string, destino: string): Promise<Item> {
  const { nome } = separarCaminho(caminho);
  const d = await garantirBiblioteca();
  if (!d.readFile) throw new ErroArquivos('Copiar só funciona no aplicativo.');
  const final = nomeUnico(nome, await nomesEm(d, destino));
  if (!(await d.exists(relPasta(destino)))) await d.mkdir(relPasta(destino));
  await d.writeFile(caminhoItem(destino, final), await d.readFile(caminho));
  return { nome: final, pasta: destino, caminho: caminhoItem(destino, final), tipo: tipoDe(final) };
}
/** Copia a pasta (com tudo dentro) para `destino`. Devolve o novo caminho. */
export async function copiarPasta(pasta: string, destino: string): Promise<string> {
  if (ehPrincipal(pasta)) throw new ErroArquivos('Uma pasta principal não pode ser copiada para dentro de outra.');
  if (estaDentro(destino, pasta)) throw new ErroArquivos('Não dá para copiar uma pasta para dentro dela mesma.');
  const d = await garantirBiblioteca();
  const nova = juntar(destino, nomeUnico(nomeDaPasta(pasta), await nomesEm(d, destino)));
  await copiarArvore(d, relPasta(pasta), relPasta(nova));
  return nova;
}
/** Dá para colar `area` em `destino`? (recortar para onde já está, ou pasta para dentro de si, não) */
export function podeColar(area: AreaTransferencia | null, destino: string): boolean {
  if (!area || area.pastas.length + area.itens.length === 0) return false;
  if (area.pastas.some((p) => ehPrincipal(p) || estaDentro(destino, p))) return false;
  if (area.modo === 'recortar') return podeMoverPara([...area.pastas.map((p) => ({ tipo: 'pasta' as const, pasta: p })), ...area.itens.map((c) => ({ tipo: 'item' as const, pasta: separarCaminho(c).pasta }))], destino);
  return true;
}
/** Cola: recortar move (a referência acompanha), copiar duplica. Devolve o que mudou, para atualizar capas/avatar. */
export async function colar(area: AreaTransferencia, destino: string): Promise<Movimento[]> {
  if (!podeColar(area, destino)) throw new ErroArquivos('Não dá para colar aqui.');
  const out: Movimento[] = [];
  const copia = area.modo === 'copiar';
  const pastas = area.pastas.filter((p) => !area.pastas.some((o) => o !== p && estaDentro(p, o)));
  const itens = area.itens.filter((c) => !pastas.some((p) => estaDentro(separarCaminho(c).pasta, p)));
  for (const p of pastas) {
    const nova = copia ? await copiarPasta(p, destino) : await moverPasta(p, destino);
    out.push({ de: relPasta(p), para: relPasta(nova), tipo: 'pasta', copia });
  }
  for (const c of itens) {
    const it = copia ? await copiarItem(c, destino) : await moverItem(c, destino);
    out.push({ de: c, para: it.caminho, tipo: 'item', copia });
  }
  return out;
}
export { caminhoAbsoluto, prepararBase };

// ---------- referências (capas, avatar...) ----------

/**
 * Reescreve uma referência a um arquivo da biblioteca depois de mover/renomear `de` (arquivo ou pasta) para `para`.
 * `para = null` (apagado): devolve undefined. Referências a outras coisas passam intactas.
 */
export function reescreverReferencia(ref: string | undefined, de: string, para: string | null): string | undefined {
  if (!ref) return ref;
  if (ref !== de && !ref.startsWith(`${de}/`)) return ref;
  return para === null ? undefined : para + ref.slice(de.length);
}

export interface Referencia {
  /** "Capa da campanha X", "Foto do perfil" */
  rotulo: string;
  caminho: string;
}
/** Quais referências apontam para `caminho` (arquivo ou pasta)? */
export function usosDe(caminho: string, refs: readonly Referencia[]): Referencia[] {
  return refs.filter((r) => r.caminho === caminho || r.caminho.startsWith(`${caminho}/`));
}

export interface DonosDeReferencia<C extends { nome: string; arte?: string }> {
  campanhas: C[];
  avatar?: string;
}
/** Referências a arquivos da biblioteca guardadas fora dela: capas das campanhas e foto do perfil. */
export function referenciasDe(campanhas: readonly { nome: string; arte?: string }[], avatar?: string): Referencia[] {
  const r: Referencia[] = [];
  for (const c of campanhas) if (c.arte) r.push({ rotulo: `Capa da campanha "${c.nome}"`, caminho: c.arte });
  if (avatar) r.push({ rotulo: 'Foto do perfil', caminho: avatar });
  return r;
}
/** Aplica mover/renomear/apagar (`para` = null) a capas e avatar. `mudou` diz se algo precisa ser salvo. */
export function atualizarReferencias<C extends { nome: string; arte?: string }>(
  dono: DonosDeReferencia<C>,
  de: string,
  para: string | null,
): DonosDeReferencia<C> & { mudou: boolean } {
  let mudou = false;
  const campanhas = dono.campanhas.map((c) => {
    if (!c.arte) return c;
    const nova = reescreverReferencia(c.arte, de, para);
    if (nova === c.arte) return c;
    mudou = true;
    const { arte: _a, ...resto } = c;
    return (nova ? { ...resto, arte: nova } : resto) as C;
  });
  const av = reescreverReferencia(dono.avatar, de, para);
  if (av !== dono.avatar) mudou = true;
  return { campanhas, avatar: av, mudou };
}
