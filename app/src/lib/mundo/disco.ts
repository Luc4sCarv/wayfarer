// Onde os mundos moram: arquivos na pasta de dados do app (Tauri) ou, no navegador (desenvolvimento e testes), o
// localStorage atrás da mesma interface. A gravação nunca escreve por cima: grava num temporário e troca.
import { arquivosDisponivel, backendDeArquivos, type BackendFs, type EntradaDir } from '../arquivos';

export const PREFIXO_LOCAL = 'mundo-fs:';
export const TEMPORARIO = '.tmp';

/** O "disco" do navegador: uma chave por arquivo. Pasta existe enquanto houver arquivo dentro. */
export function backendLocal(a: Storage = localStorage): BackendFs {
  const k = (r: string) => PREFIXO_LOCAL + r;
  const chaves = (pre: string) => {
    const r: string[] = [];
    for (let i = 0; i < a.length; i++) {
      const c = a.key(i);
      if (c?.startsWith(k(pre))) r.push(c.slice(PREFIXO_LOCAL.length));
    }
    return r;
  };
  const ler = (r: string) => {
    const v = a.getItem(k(r));
    if (v === null) throw new Error(`Arquivo não encontrado: ${r}`);
    return v;
  };
  return {
    readDir: async (r): Promise<EntradaDir[]> => {
      const nomes = new Map<string, boolean>();
      for (const c of chaves(`${r}/`)) {
        const resto = c.slice(r.length + 1);
        const i = resto.indexOf('/');
        nomes.set(i < 0 ? resto : resto.slice(0, i), i >= 0);
      }
      return [...nomes].map(([name, dir]) => ({ name, isDirectory: dir, isFile: !dir }));
    },
    mkdir: async () => {},
    exists: async (r) => a.getItem(k(r)) !== null || chaves(`${r}/`).length > 0,
    writeFile: async (r, b) => a.setItem(k(r), new TextDecoder().decode(b)),
    copyFromAbsolute: async () => {
      throw new Error('Disponível só no aplicativo.');
    },
    remove: async (r) => {
      a.removeItem(k(r));
      for (const c of chaves(`${r}/`)) a.removeItem(k(c));
    },
    rename: async (de, para) => {
      a.setItem(k(para), ler(de));
      a.removeItem(k(de));
    },
    size: async (r) => ler(r).length,
    readFile: async (r) => new TextEncoder().encode(ler(r)),
    base: async () => '',
  };
}

export interface Disco {
  /** null = o arquivo não existe */
  ler(rel: string): Promise<string | null>;
  gravar(rel: string, texto: string): Promise<void>;
  listar(rel: string): Promise<EntradaDir[]>;
  apagar(rel: string): Promise<void>;
  existe(rel: string): Promise<boolean>;
}

const pasta = (rel: string) => rel.slice(0, Math.max(0, rel.lastIndexOf('/')));

export function discoDe(b: BackendFs): Disco {
  const feitas = new Set<string>();
  const garantir = async (dir: string) => {
    if (!dir || feitas.has(dir)) return;
    await b.mkdir(dir);
    feitas.add(dir);
  };
  return {
    async ler(rel) {
      const de = (await b.exists(rel)) ? rel : (await b.exists(rel + TEMPORARIO)) ? rel + TEMPORARIO : null;
      // só o temporário: a troca de um arquivo novo não chegou a acontecer
      if (!de) return null;
      return new TextDecoder().decode(await b.readFile!(de));
    },
    async gravar(rel, texto) {
      await garantir(pasta(rel));
      const tmp = rel + TEMPORARIO;
      try {
        await b.writeFile(tmp, new TextEncoder().encode(texto));
      } catch (e) {
        // a pasta pode ter sido apagada por fora
        feitas.clear();
        await garantir(pasta(rel));
        await b.writeFile(tmp, new TextEncoder().encode(texto));
      }
      await b.rename(tmp, rel);
    },
    async listar(rel) {
      return (await b.exists(rel)) ? b.readDir(rel) : [];
    },
    async apagar(rel) {
      feitas.clear();
      if (await b.exists(rel)) await b.remove(rel, true);
      if (await b.exists(rel + TEMPORARIO)) await b.remove(rel + TEMPORARIO);
    },
    existe: (rel) => b.exists(rel),
  };
}

let injetado: BackendFs | null = null;
let aberto: Promise<Disco> | null = null;
/** Para testes. */
export function definirDiscoDoMundo(b: BackendFs | null) {
  injetado = b;
  aberto = null;
}
export function abrirDisco(): Promise<Disco> {
  aberto ??= (async () => discoDe(injetado ?? (arquivosDisponivel() ? await backendDeArquivos() : backendLocal())))().catch((e) => {
    aberto = null;
    throw e;
  });
  return aberto;
}

// ---------- fila de gravação ----------

export interface EstadoGravacao {
  /** há algo ainda não escrito */
  pendente: boolean;
  /** a última tentativa falhou (texto para a tela) */
  erro: string | null;
}

export interface Gravador {
  /** grava o arquivo daqui a pouco (a chamada mais nova vale) */
  gravar(rel: string, texto: string): void;
  apagar(rel: string): void;
  /** escreve tudo já; true se nada ficou para trás */
  descarregar(): Promise<boolean>;
  /** quem ainda guarda texto na tela é chamado antes de cada `descarregar`; devolve como sair da lista */
  antes(f: () => void): () => void;
  estado(): EstadoGravacao;
  assinar(f: (e: EstadoGravacao) => void): () => void;
}

export function criarGravador(disco: () => Promise<Disco> = abrirDisco, espera = 400, maxima = 3000, repetir = 5000): Gravador {
  const fila = new Map<string, string | null>();
  const ouvintes = new Set<(e: EstadoGravacao) => void>();
  let erro: string | null = null;
  let escrevendo = 0;
  let tempo: ReturnType<typeof setTimeout> | undefined;
  let desde = 0;
  /** falhas seguidas: cada nova tentativa espera mais, até 6 vezes `repetir` */
  let falhas = 0;
  let corrente: Promise<unknown> = Promise.resolve();
  const estado = (): EstadoGravacao => ({ pendente: fila.size > 0 || escrevendo > 0, erro });
  const avisar = () => ouvintes.forEach((f) => f(estado()));

  async function escrever(): Promise<boolean> {
    clearTimeout(tempo);
    tempo = undefined;
    desde = 0;
    const lote = [...fila];
    fila.clear();
    if (!lote.length) return true;
    escrevendo++;
    let falha: unknown;
    for (const [rel, texto] of lote) {
      try {
        const d = await disco();
        if (texto === null) await d.apagar(rel);
        else await d.gravar(rel, texto);
      } catch (e) {
        falha = e;
        // volta para a fila, a menos que já exista coisa mais nova
        if (!fila.has(rel)) fila.set(rel, texto);
      }
    }
    escrevendo--;
    erro = falha ? (falha instanceof Error ? falha.message : String(falha)) : null;
    falhas = falha ? Math.min(falhas + 1, 6) : 0;
    // enquanto houver pendência, tenta sozinho de tempos em tempos
    if (falha && fila.size && tempo === undefined) tempo = setTimeout(() => void descarregar(), repetir * falhas);
    avisar();
    return !falha;
  }
  const pendentes = new Set<() => void>();
  function descarregar(): Promise<boolean> {
    pendentes.forEach((f) => f());
    const r = corrente.then(escrever);
    corrente = r.catch(() => {});
    return r;
  }
  function por(rel: string, texto: string | null) {
    fila.delete(rel);
    fila.set(rel, texto);
    const agora = Date.now();
    desde ||= agora;
    clearTimeout(tempo);
    tempo = setTimeout(() => void descarregar(), Math.min(espera, Math.max(0, desde + maxima - agora)));
    avisar();
  }
  return {
    gravar: (rel, texto) => por(rel, texto),
    apagar: (rel) => por(rel, null),
    descarregar,
    antes(f) {
      pendentes.add(f);
      return () => pendentes.delete(f);
    },
    estado,
    assinar(f) {
      ouvintes.add(f);
      f(estado());
      return () => ouvintes.delete(f);
    },
  };
}

/** A fila do app: a tela, a galeria e o fechamento da janela usam a mesma. */
export const gravador = criarGravador();
