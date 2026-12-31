// Seletor de imagem único do app (A1). TS puro: preferências do popup, geometria do redimensionamento,
// "Meu PC" (grava na pasta atual da galeria) e a ponte `escolherImagem()` -> componente SeletorImagemHost (montado em main.ts).
// O resultado é sempre um caminho da biblioteca ("biblioteca/Pasta/arquivo.png"); quem precisa dos bytes usa `arquivoDaBiblioteca`.
import { doSistema } from './sistemaAtivo';
import { extensaoDe, extensaoDeMidia, extensaoValida, lerArquivoBiblioteca, mimeDeArquivo } from './arquivos';
import type { FormaDoRecorte } from './recorte/recorte';
import { salvarItem, salvarItemDeCaminho, separarCaminho, type Item } from './biblioteca';

// ---------- preferências (tamanho do popup, miniaturas, última pasta) ----------

export interface TamanhoJanela {
  l: number;
  a: number;
}
export interface PrefsSeletor extends TamanhoJanela {
  /** lado das miniaturas, em px */
  mini: number;
  /** última pasta aberta ('' = raiz) */
  pasta: string;
}
export const CHAVE_SELETOR = doSistema('wayfarer-seletor-imagem-v1');
export const TAMANHO_MIN: TamanhoJanela = { l: 460, a: 340 };
export const MINI_MIN = 72;
export const MINI_MAX = 220;
export const PADRAO_SELETOR: PrefsSeletor = { l: 880, a: 600, mini: 120, pasta: '' };

const num = (v: unknown, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao);
export const limitar = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/** Cabe na janela do app: nunca maior que a tela (menos uma folga) nem menor que o mínimo (salvo telas minúsculas). */
export function limitarTamanho(t: TamanhoJanela, tela: TamanhoJanela): TamanhoJanela {
  const maxL = Math.max(280, tela.l - 24);
  const maxA = Math.max(240, tela.a - 24);
  return { l: Math.round(limitar(t.l, Math.min(TAMANHO_MIN.l, maxL), maxL)), a: Math.round(limitar(t.a, Math.min(TAMANHO_MIN.a, maxA), maxA)) };
}

export function lerPrefsSeletor(storage?: Pick<Storage, 'getItem'> | null): PrefsSeletor {
  try {
    const bruto = storage?.getItem(CHAVE_SELETOR);
    if (!bruto) return { ...PADRAO_SELETOR };
    const o = JSON.parse(bruto) as Partial<PrefsSeletor>;
    return {
      l: Math.max(TAMANHO_MIN.l, num(o.l, PADRAO_SELETOR.l)),
      a: Math.max(TAMANHO_MIN.a, num(o.a, PADRAO_SELETOR.a)),
      mini: limitar(num(o.mini, PADRAO_SELETOR.mini), MINI_MIN, MINI_MAX),
      pasta: typeof o.pasta === 'string' ? o.pasta : '',
    };
  } catch {
    return { ...PADRAO_SELETOR };
  }
}
export function salvarPrefsSeletor(storage: Pick<Storage, 'setItem'> | null | undefined, p: PrefsSeletor): void {
  try {
    storage?.setItem(CHAVE_SELETOR, JSON.stringify({ l: Math.round(p.l), a: Math.round(p.a), mini: Math.round(p.mini), pasta: p.pasta }));
  } catch {
    // sem armazenamento: o tamanho só não é lembrado
  }
}

// ---------- redimensionar arrastando borda/canto ----------

export type Borda = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export interface Retangulo {
  x: number;
  y: number;
  l: number;
  a: number;
}

/** Novo retângulo ao arrastar `borda` por (dx, dy); respeita o mínimo e a tela e mantém a borda oposta parada. */
export function redimensionar(r: Retangulo, borda: Borda, dx: number, dy: number, tela: TamanhoJanela): Retangulo {
  const minL = Math.min(TAMANHO_MIN.l, tela.l);
  const minA = Math.min(TAMANHO_MIN.a, tela.a);
  let { x, y, l, a } = r;
  if (borda.includes('e')) l = limitar(r.l + dx, minL, tela.l - r.x);
  if (borda.includes('s')) a = limitar(r.a + dy, minA, tela.a - r.y);
  if (borda.includes('w')) {
    const novoX = limitar(r.x + dx, 0, r.x + r.l - minL);
    l = r.l + (r.x - novoX);
    x = novoX;
  }
  if (borda.includes('n')) {
    const novoY = limitar(r.y + dy, 0, r.y + r.a - minA);
    a = r.a + (r.y - novoY);
    y = novoY;
  }
  return { x, y, l, a };
}

/** Retângulo centralizado na tela com o tamanho (já limitado) pedido. */
export function centralizar(t: TamanhoJanela, tela: TamanhoJanela): Retangulo {
  const c = limitarTamanho(t, tela);
  return { x: Math.round((tela.l - c.l) / 2), y: Math.round((tela.a - c.a) / 2), l: c.l, a: c.a };
}

// ---------- "Meu PC" ----------

/** Arquivos com extensão de imagem (o seletor não aceita PDF). */
export const soImagens = <T extends { name: string }>(arquivos: readonly T[], comVideo = false): T[] => arquivos.filter((f) => (comVideo ? extensaoDeMidia(f.name) : extensaoValida(f.name)));
export const itensDeImagem = (itens: readonly Item[], comVideo = false): Item[] => itens.filter((i) => i.tipo === 'imagem' || (comVideo && i.tipo === 'video'));

/** Grava os arquivos do computador na pasta da galeria; devolve os itens criados e quantos foram ignorados. */
export async function enviarDoPc(pasta: string, arquivos: readonly File[], comVideo = false): Promise<{ itens: Item[]; ignorados: number }> {
  const validos = soImagens(arquivos, comVideo);
  const itens: Item[] = [];
  for (const f of validos) itens.push(await salvarItem(pasta, f.name, new Uint8Array(await f.arrayBuffer())));
  return { itens, ignorados: arquivos.length - validos.length };
}
/** Idem, para caminhos absolutos (soltar do Windows no app). */
export async function enviarCaminhosDoPc(pasta: string, caminhos: readonly string[], comVideo = false): Promise<{ itens: Item[]; ignorados: number }> {
  const validos = caminhos.filter((p) => (comVideo ? extensaoDeMidia(p) : extensaoValida(p)));
  const itens: Item[] = [];
  for (const p of validos) itens.push(await salvarItemDeCaminho(pasta, p));
  return { itens, ignorados: caminhos.length - validos.length };
}

/** Lê uma imagem da biblioteca como File (para os fluxos que já recebem um File: retrato, token, fundo). */
export async function arquivoDaBiblioteca(caminho: string): Promise<File> {
  const nome = separarCaminho(caminho).nome || `imagem.${extensaoDe(caminho) || 'png'}`;
  return new File([(await lerArquivoBiblioteca(caminho)) as BlobPart], nome, { type: mimeDeArquivo(nome) });
}

// ---------- ponte: escolherImagem() ----------

export interface OpcoesSeletor {
  /** título do popup (ex.: "Imagem do token") */
  titulo?: string;
  /** caminho já escolhido hoje (fica destacado ao abrir) */
  atual?: string;
  /** Y7: também lista e aceita WebM/MP4 (token, fundo de mapa) */
  comVideo?: boolean;
  /** ao salvar, abre o recorte com esta forma (dá para usar a imagem inteira) */
  recorte?: FormaDoRecorte;
}
export interface PedidoSeletor extends OpcoesSeletor {
  resolver: (caminho: string | null) => void;
}
type Anfitriao = (p: PedidoSeletor | null) => void;
let anfitriao: Anfitriao | null = null;
let aberto = false;
const fila: Array<() => void> = [];

export function registrarSeletorImagem(a: Anfitriao | null) {
  anfitriao = a;
}
function proximo() {
  aberto = false;
  fila.shift()?.();
}

/**
 * Abre o seletor de imagem e resolve com o caminho da biblioteca escolhido ("Salvar" ou duplo clique),
 * ou `null` se cancelou (Cancelar, Esc, clicar fora). Sem o popup montado (testes de unidade) resolve `null`.
 */
export function escolherImagem(opcoes: OpcoesSeletor = {}): Promise<string | null> {
  return new Promise<string | null>((fim) => {
    const mostrar = () => {
      aberto = true;
      if (!anfitriao) {
        fim(null);
        proximo();
        return;
      }
      anfitriao({
        ...opcoes,
        resolver: (c) => {
          anfitriao?.(null);
          fim(c);
          proximo();
        },
      });
    };
    if (aberto) fila.push(mostrar);
    else mostrar();
  });
}
