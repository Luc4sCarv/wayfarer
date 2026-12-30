// Migração para os dados separados por sistema (0.2), uma vez, ao abrir.
//
// Os dados de Tormenta20 não mudam de lugar. O que a migração faz é guardar, antes de o app gravar qualquer
// coisa, uma cópia de tudo em copias/antes-dos-sistemas-<data-hora>/:
//   arquivos/...          as pastas do app, com os mesmos nomes
//   dados-da-janela.json  cada chave do localStorage com o valor de antes
//   copia.json            o índice; é gravado por último, então só existe numa cópia terminada
// Os dados da janela são gravados primeiro. Um arquivo que não deu para copiar entra no índice em `faltando` e não
// derruba o resto. Nenhum arquivo é alterado, então acima de LIMITE_COPIA (imagens e vídeos) os arquivos não são copiados: o índice só os lista.
// Depois disso, marca que foi feita. Interrompida no meio, a cópia recomeça na próxima abertura: das pastas sem índice
// fica só a mais antiga que já tem os dados da janela (são os de antes de a versão nova gravar qualquer coisa).
import type { BackendFs } from './arquivos';

export const CH_MARCA = 'wayfarer-sistemas-v1';
export const PASTA_COPIAS = 'copias';
export const PREFIXO_COPIA = 'antes-dos-sistemas-';
export const INDICE_COPIA = 'copia.json';
export const DADOS_DA_JANELA = 'dados-da-janela.json';
export const PASTAS_COPIADAS = ['biblioteca', 'galerias', 'campanhas', 'retratos', 'mapas', 'mundos'];

/** Acima disto a cópia dobraria um acervo grande e atrasaria a primeira abertura. */
export const LIMITE_COPIA = 200 * 1024 * 1024;

export type ArmazemCompleto = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>;

export interface ArquivoCopiado {
  caminho: string;
  bytes: number;
}

export interface ArquivoFaltando {
  caminho: string;
  erro: string;
}

export type ResultadoMigracao =
  /** já tinha sido feita (ou não há nada para guardar) */
  | { estado: 'ja-feita' | 'sem-dados' }
  /**
   * `pasta` null = sem disco (app aberto no navegador). `faltando`: arquivos que ficaram de fora desta cópia.
   * `semMarca`: a cópia foi feita agora, mas não deu para anotar (sem espaço nos dados da janela).
   */
  | { estado: 'feita'; pasta: string | null; faltando?: ArquivoFaltando[]; semMarca?: true }
  /** `dados` = onde os dados da janela ficaram guardados, apesar da falha */
  | { estado: 'falhou'; erro: string; dados?: string };

export function precisaMigrar(a: ArmazemCompleto): boolean {
  try {
    return a.getItem(CH_MARCA) === null;
  } catch {
    return false;
  }
}

/** Todas as chaves da janela, como estão (menos a própria marca). */
export function lerDadosDaJanela(a: ArmazemCompleto): Record<string, string> {
  const r: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const k = a.key(i);
    if (k === null || k === CH_MARCA) continue;
    const v = a.getItem(k);
    if (v !== null) r[k] = v;
  }
  return r;
}

const dois = (n: number) => String(n).padStart(2, '0');
const carimbo = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}-${dois(d.getHours())}${dois(d.getMinutes())}${dois(d.getSeconds())}`;

async function listarArquivos(d: BackendFs, pasta: string): Promise<string[]> {
  const r: string[] = [];
  for (const e of await d.readDir(pasta)) {
    const rel = `${pasta}/${e.name}`;
    if (e.isDirectory) r.push(...(await listarArquivos(d, rel)));
    else if (e.isFile) r.push(rel);
  }
  return r;
}

async function copiarArquivo(d: BackendFs, de: string, para: string): Promise<void> {
  if (d.copy) await d.copy(de, para);
  else if (d.readFile) await d.writeFile(para, await d.readFile(de));
  else throw new Error('Sem como copiar arquivos.');
}

/**
 * Uma cópia terminada já existe? Das que ficaram pela metade, fica só a mais antiga com os dados da janela (sem os
 * arquivos pela metade); as outras são apagadas.
 */
async function copiaPronta(d: BackendFs): Promise<string | null> {
  if (!(await d.exists(PASTA_COPIAS))) return null;
  let pronta: string | null = null;
  let comDados = false;
  const pastas = (await d.readDir(PASTA_COPIAS)).filter((e) => e.isDirectory && e.name.startsWith(PREFIXO_COPIA)).map((e) => e.name);
  for (const nome of pastas.sort()) {
    const pasta = `${PASTA_COPIAS}/${nome}`;
    if (await d.exists(`${pasta}/${INDICE_COPIA}`)) pronta = pasta;
    else if (!comDados && (await d.exists(`${pasta}/${DADOS_DA_JANELA}`))) {
      comDados = true;
      await apagarArquivosDaCopia(d, pasta);
    } else await d.remove(pasta, true);
  }
  return pronta;
}

async function apagarArquivosDaCopia(d: BackendFs, pasta: string): Promise<void> {
  if (await d.exists(`${pasta}/arquivos`)) await d.remove(`${pasta}/arquivos`, true);
}

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));

interface ParaCopiar {
  caminho: string;
  bytes: number;
  /** já não deu para ler: só entra em `faltando` */
  erro?: string;
}

async function copiar(d: BackendFs, pasta: string, dados: Record<string, string>, arquivos: ParaCopiar[], agora: Date, comArquivos: boolean, aoAvancar?: (feitos: number, total: number) => void): Promise<ArquivoFaltando[]> {
  const texto = new TextEncoder();
  await d.mkdir(pasta);
  // primeiro os dados da janela: se os arquivos falharem, eles já estão guardados
  await d.writeFile(`${pasta}/${DADOS_DA_JANELA}`, texto.encode(JSON.stringify(dados, null, 2)));
  const destino = `${pasta}/arquivos`;
  await d.mkdir(destino);
  const feitas = new Set<string>([destino]);
  const lista: ArquivoCopiado[] = [];
  const faltando: ArquivoFaltando[] = [];
  for (const [i, { caminho: rel, bytes, erro }] of arquivos.entries()) {
    if (erro !== undefined) faltando.push({ caminho: rel, erro });
    else if (!comArquivos) lista.push({ caminho: rel, bytes });
    else {
      const para = `${destino}/${rel}`;
      try {
        const dentro = para.slice(0, para.lastIndexOf('/'));
        if (!feitas.has(dentro)) {
          await d.mkdir(dentro);
          feitas.add(dentro);
        }
        await copiarArquivo(d, rel, para);
        if ((await d.size(para)) !== bytes) throw new Error('A cópia saiu com outro tamanho.');
        lista.push({ caminho: rel, bytes });
      } catch (e) {
        await d.remove(para).catch(() => {});
        // disco cheio não é problema deste arquivo: para e tenta a cópia toda na próxima abertura
        if (motivoDaFalha(mensagem(e)) === 'sem espaço no disco') throw e;
        faltando.push({ caminho: rel, erro: mensagem(e) });
      }
    }
    aoAvancar?.(i + 1, arquivos.length);
  }
  // o índice aparece de uma vez (grava ao lado e renomeia): pela metade, ele não existe
  const indice = { versao: 1, feitaEm: agora.toISOString(), chaves: Object.keys(dados).length, arquivosCopiados: comArquivos, arquivos: lista, ...(faltando.length ? { faltando } : {}) };
  await d.writeFile(`${pasta}/${INDICE_COPIA}.parcial`, texto.encode(JSON.stringify(indice, null, 2)));
  await d.rename(`${pasta}/${INDICE_COPIA}.parcial`, `${pasta}/${INDICE_COPIA}`);
  return faltando;
}

export async function migrar(
  a: ArmazemCompleto,
  /** null = sem disco (app no navegador, nos testes): só marca */
  disco: (() => Promise<BackendFs>) | null,
  agora: Date = new Date(),
  aoAvancar?: (feitos: number, total: number) => void,
  limite: number = LIMITE_COPIA,
): Promise<ResultadoMigracao> {
  if (!precisaMigrar(a)) return { estado: 'ja-feita' };
  let guardados: string | undefined;
  try {
    const dados = lerDadosDaJanela(a);
    const marcar = (pasta: string | null) => a.setItem(CH_MARCA, JSON.stringify({ feitaEm: agora.toISOString(), pasta }));
    if (!disco) {
      marcar(null);
      return { estado: 'feita', pasta: null };
    }
    const d = await disco();
    const pronta = await copiaPronta(d);
    if (pronta) {
      try {
        marcar(pronta);
      } catch {
        /* já avisou quando a cópia foi feita: fica calado e tenta de novo na próxima */
      }
      return { estado: 'feita', pasta: pronta };
    }
    const nomes: string[] = [];
    const arquivos: ParaCopiar[] = [];
    for (const raiz of PASTAS_COPIADAS) {
      try {
        if (await d.exists(raiz)) nomes.push(...(await listarArquivos(d, raiz)));
      } catch (e) {
        arquivos.push({ caminho: raiz, bytes: 0, erro: mensagem(e) });
      }
    }
    if (!nomes.length && !arquivos.length && !Object.keys(dados).length) {
      marcar(null);
      return { estado: 'sem-dados' };
    }
    const pasta = `${PASTA_COPIAS}/${PREFIXO_COPIA}${carimbo(agora)}`;
    let total = 0;
    for (const rel of nomes) {
      try {
        const bytes = await d.size(rel);
        total += bytes;
        arquivos.push({ caminho: rel, bytes });
      } catch (e) {
        arquivos.push({ caminho: rel, bytes: 0, erro: mensagem(e) });
      }
    }
    let faltando: ArquivoFaltando[];
    try {
      faltando = await copiar(d, pasta, dados, arquivos, agora, total <= limite, aoAvancar);
    } catch (e) {
      // os dados da janela já guardados ficam; os arquivos pela metade, não
      if (await d.exists(`${pasta}/${DADOS_DA_JANELA}`).catch(() => false)) {
        guardados = `${pasta}/${DADOS_DA_JANELA}`;
        await apagarArquivosDaCopia(d, pasta).catch(() => {});
        await d.remove(`${pasta}/${INDICE_COPIA}.parcial`).catch(() => {});
      } else await d.remove(pasta, true).catch(() => {});
      throw e;
    }
    const feita: ResultadoMigracao = { estado: 'feita', pasta, ...(faltando.length ? { faltando } : {}) };
    try {
      marcar(pasta);
    } catch {
      return { ...feita, semMarca: true };
    }
    return feita;
  } catch (e) {
    return { estado: 'falhou', erro: mensagem(e), ...(guardados ? { dados: guardados } : {}) };
  }
}

/** O motivo de uma falha de arquivo, em português de gente. */
export function motivoDaFalha(erro: string): string {
  if (/os error 32\b|being used|sendo usado|em uso|EBUSY|locked/i.test(erro)) return 'aberto em outro programa';
  if (/os error 5\b|denied|negado|EPERM|EACCES|forbidden|not allowed/i.test(erro)) return 'sem permissão para ler';
  if (/os error 112\b|ENOSPC|no space|disk full|disco cheio|quota/i.test(erro)) return 'sem espaço no disco';
  return 'não deu para ler';
}

const soNome = (caminho: string) => caminho.slice(caminho.lastIndexOf('/') + 1);

/** O aviso a mostrar depois de abrir, ou null se deu tudo certo. */
export function avisoDaCopia(r: ResultadoMigracao): { titulo: string; texto: string } | null {
  if (r.estado === 'falhou') {
    const causa = motivoDaFalha(r.erro);
    const fazer = causa === 'sem espaço no disco' ? 'Libere espaço no disco' : 'Feche os outros programas que possam estar usando os arquivos do app';
    const guardado = r.dados ? '\n\nFichas e campanhas já ficaram guardadas na pasta "copias" do app.' : '';
    return { titulo: 'Cópia de segurança não terminada', texto: `Os seus dados continuam como estavam, mas a cópia de segurança não terminou: ${causa}. ${fazer} e abra o app de novo, que ele tenta outra vez.${guardado}` };
  }
  if (r.estado !== 'feita') return null;
  const partes: string[] = [];
  if (r.faltando?.length) {
    const n = r.faltando.length;
    const linhas = r.faltando.slice(0, 6).map((f) => `${soNome(f.caminho)} (${motivoDaFalha(f.erro)})`);
    if (n > 6) linhas.push(`e mais ${n - 6}`);
    partes.push(`A cópia de segurança foi feita, mas ${n === 1 ? 'um arquivo ficou de fora' : `${n} arquivos ficaram de fora`}:\n${linhas.join('\n')}`);
    partes.push('Os originais não foram mexidos. Para guardar também o que faltou, feche o programa que está usando e copie a pasta à mão: %APPDATA%\\app.wayfarer.vtt');
  }
  if (r.semMarca) partes.push('A cópia de segurança foi feita, mas o app não conseguiu anotar isso: não há espaço para os dados dele. Libere espaço no disco.');
  if (!partes.length) return null;
  return { titulo: r.faltando?.length ? 'Cópia de segurança incompleta' : 'Pouco espaço', texto: partes.join('\n\n') };
}
