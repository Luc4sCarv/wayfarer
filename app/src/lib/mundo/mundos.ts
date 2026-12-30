// Os mundos no disco: onde fica cada arquivo, listar, abrir um mundo inteiro, criar e apagar.
import { TEMPORARIO, type Disco } from './disco';
import { ErroLeitura, VERSAO, idValido, lerCalendario, lerEntrada, lerGrafo, lerMundo, lerMural, novoMundo, paraJson, type Entrada, type LivroDoMundo, type LugaresGrafo, type Mundo, type Mural } from './modelo';
import { lerMapa, type Mapa } from './mapa';
import { lerLingua, type Lingua } from '../lingua/modelo';
import { lerCapitulo, lerLivro, type Livro, type TextoCapitulo } from './livro';
import { calendarioPadrao, type Calendario } from './tempo';

export const RAIZ = 'mundos';
export const caminhos = {
  pasta: (m: string) => `${RAIZ}/${m}`,
  mundo: (m: string) => `${RAIZ}/${m}/mundo.json`,
  entrada: (m: string, id: string) => `${RAIZ}/${m}/entradas/${id}.json`,
  mural: (m: string, id: string) => `${RAIZ}/${m}/murais/${id}.json`,
  mapa: (m: string, id: string) => `${RAIZ}/${m}/mapas/${id}.json`,
  lingua: (m: string, id: string) => `${RAIZ}/${m}/linguas/${id}.json`,
  livro: (m: string, id: string) => `${RAIZ}/${m}/livros/${id}.json`,
  texto: (m: string, id: string) => `${RAIZ}/${m}/textos/${id}.json`,
  calendario: (m: string) => `${RAIZ}/${m}/calendario.json`,
  grafo: (m: string) => `${RAIZ}/${m}/grafo.json`,
};

/** Arquivo que existe mas não foi lido. Fica como está. */
export interface NaoAbriu {
  arquivo: string;
  motivo: string;
}
export interface MundoCarregado {
  meta: Mundo;
  entradas: Map<string, Entrada>;
  murais: Map<string, Mural>;
  mapas: Map<string, Mapa>;
  linguas: Map<string, Lingua>;
  livros: Map<string, Livro>;
  /** por id de capítulo */
  textos: Map<string, TextoCapitulo>;
  /** o do mundo, ou o pronto se ele não tem (ou se o arquivo não abriu) */
  calendario: Calendario;
  naoAbriram: NaoAbriu[];
  /** `null` = o arquivo não abriu (e não é regravado) */
  grafo: LugaresGrafo | null;
}

export interface ResumoMundo {
  id: string;
  nome: string;
  capa?: string;
  livro?: LivroDoMundo;
  editadoEm: string;
  apagadoEm?: string;
  /** o mundo.json não abriu */
  quebrado?: string;
}

const motivoDe = (e: unknown) => (e instanceof ErroLeitura ? e.message : 'não deu para ler o arquivo');

export async function listarMundos(d: Disco): Promise<ResumoMundo[]> {
  const pastas = (await d.listar(RAIZ)).filter((e) => e.isDirectory && idValido(e.name)).map((e) => e.name);
  const r: ResumoMundo[] = [];
  for (const id of pastas) {
    try {
      const bruto = await d.ler(caminhos.mundo(id));
      // sem mundo.json: criação ou importação que não terminou
      if (bruto === null) continue;
      const m = lerMundo(bruto, id);
      r.push({ id, nome: m.nome, editadoEm: m.editadoEm, ...(m.capa ? { capa: m.capa } : {}), ...(m.livro ? { livro: m.livro } : {}), ...(m.apagadoEm ? { apagadoEm: m.apagadoEm } : {}) });
    } catch (e) {
      r.push({ id, nome: id, editadoEm: '', quebrado: motivoDe(e) });
    }
  }
  return r.sort((a, b) => b.editadoEm.localeCompare(a.editadoEm) || a.nome.localeCompare(b.nome, 'pt'));
}

async function lerPasta<T>(d: Disco, pasta: string, ler: (bruto: string, id: string) => T, naoAbriram: NaoAbriu[]): Promise<Map<string, T>> {
  const nomes = new Set<string>();
  for (const e of await d.listar(pasta)) {
    if (!e.isFile) continue;
    // um temporário sem o arquivo ao lado é um arquivo novo que não chegou a ser trocado
    const n = e.name.endsWith(TEMPORARIO) ? e.name.slice(0, -TEMPORARIO.length) : e.name;
    if (n.endsWith('.json')) nomes.add(n);
  }
  const lista = [...nomes].sort();
  const r = new Map<string, T>();
  // em levas: centenas de leituras de uma vez engasgam a ponte com o disco
  for (let i = 0; i < lista.length; i += 24) {
    const leva = await Promise.all(
      lista.slice(i, i + 24).map(async (nome) => {
        const id = nome.slice(0, -5);
        const arquivo = `${pasta}/${nome}`;
        try {
          if (!idValido(id)) throw new ErroLeitura('nome de arquivo fora do padrão');
          const bruto = await d.ler(arquivo);
          return bruto === null ? null : { id, v: ler(bruto, id) };
        } catch (e) {
          naoAbriram.push({ arquivo, motivo: motivoDe(e) });
          return null;
        }
      }),
    );
    for (const x of leva) if (x) r.set(x.id, x.v);
  }
  return r;
}

export async function carregarMundo(d: Disco, id: string): Promise<MundoCarregado> {
  if (!idValido(id)) throw new ErroLeitura('mundo inválido');
  const bruto = await d.ler(caminhos.mundo(id));
  if (bruto === null) throw new ErroLeitura('este mundo não existe mais');
  const meta = lerMundo(bruto, id);
  const base = caminhos.pasta(id);
  const naoAbriram: NaoAbriu[] = [];
  const entradas = await lerPasta(d, `${base}/entradas`, lerEntrada, naoAbriram);
  const murais = await lerPasta(d, `${base}/murais`, lerMural, naoAbriram);
  const mapas = await lerPasta(d, `${base}/mapas`, lerMapa, naoAbriram);
  const linguas = await lerPasta(d, `${base}/linguas`, lerLingua, naoAbriram);
  const livros = await lerPasta(d, `${base}/livros`, lerLivro, naoAbriram);
  const textos = await lerPasta(d, `${base}/textos`, lerCapitulo, naoAbriram);
  let grafo: LugaresGrafo | null = { versao: VERSAO, lugares: {} };
  try {
    const g = await d.ler(caminhos.grafo(id));
    if (g !== null) grafo = lerGrafo(g);
  } catch (e) {
    grafo = null;
    naoAbriram.push({ arquivo: caminhos.grafo(id), motivo: motivoDe(e) });
  }
  let calendario = calendarioPadrao();
  try {
    const c = await d.ler(caminhos.calendario(id));
    if (c !== null) calendario = lerCalendario(c);
  } catch (e) {
    naoAbriram.push({ arquivo: caminhos.calendario(id), motivo: motivoDe(e) });
  }
  return { meta, entradas, murais, mapas, linguas, livros, textos, calendario, naoAbriram, grafo };
}

export async function criarMundo(d: Disco, nome: string, capa?: string, livro?: LivroDoMundo): Promise<Mundo> {
  const m = { ...novoMundo(nome), ...(capa ? { capa } : {}), ...(livro ? { livro } : {}) };
  await d.gravar(caminhos.mundo(m.id), paraJson(m));
  return m;
}

/** Muda só o mundo.json (lixeira da lista, nome, capa); devolve o que ficou. */
export async function mudarMundo(d: Disco, id: string, mudar: (m: Mundo) => Mundo): Promise<Mundo> {
  const bruto = await d.ler(caminhos.mundo(id));
  if (bruto === null) throw new ErroLeitura('este mundo não existe mais');
  const m = mudar(lerMundo(bruto, id));
  await d.gravar(caminhos.mundo(id), paraJson(m));
  return m;
}

export async function apagarMundoDeVez(d: Disco, id: string): Promise<void> {
  if (!idValido(id)) return;
  await d.apagar(caminhos.pasta(id));
}
