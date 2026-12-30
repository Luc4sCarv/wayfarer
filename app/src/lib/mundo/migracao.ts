// Os diários de antes (localStorage) viram murais do mundo "Meu mundo". Antes, uma cópia em arquivo. Os dados antigos
// não são apagados. O mural tem o mesmo id do diário e a lista do que já veio fica em mundos/migracao-diarios.json:
// rodar de novo não duplica, e uma parada no meio continua de onde estava.
import { lerDiarios, type Diario } from '../diario/modelo';
import type { Disco } from './disco';
import { idValido, lerMundo, muralDe, novoMundo, paraJson, agoraIso } from './modelo';
import { RAIZ, caminhos } from './mundos';

export const MARCA = `${RAIZ}/migracao-diarios.json`;
export const ID_MEU_MUNDO = 'meu-mundo';
export const NOME_MEU_MUNDO = 'Meu mundo';
export const PASTA_COPIA = 'copias/antes-dos-mundos';
/** o diário de cada sistema de jogo (o de Tormenta20 sem sufixo) */
const CHAVE = /^wayfarer-diario-v1(@[a-z0-9-]+)?$/;

type Armazem = Pick<Storage, 'length' | 'key' | 'getItem'>;

export interface ResultadoDiarios {
  migrados: number;
  /** há dado antigo que não deu para entender (continua no lugar, e na cópia) */
  ilegiveis: number;
}

function chavesDeDiario(a: Armazem): string[] {
  const r: string[] = [];
  for (let i = 0; i < a.length; i++) {
    const k = a.key(i);
    if (k && CHAVE.test(k)) r.push(k);
  }
  return r.sort();
}

/** Ids viram nomes de arquivo: o que não serve ganha um apelido estável. */
function nomeDe(id: string): string {
  if (idValido(id as unknown)) return id;
  let h = 0;
  for (const c of id) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return `d${h.toString(36)}`;
}

interface AMigrar {
  marca: string;
  diario: Diario;
}

function lerAntigos(a: Armazem): { brutos: Record<string, string>; itens: AMigrar[]; ilegiveis: number } {
  const brutos: Record<string, string> = {};
  const itens: AMigrar[] = [];
  let ilegiveis = 0;
  for (const chave of chavesDeDiario(a)) {
    const bruto = a.getItem(chave);
    if (bruto === null) continue;
    brutos[chave] = bruto;
    const lidos = lerDiarios(bruto);
    let esperados = 0;
    try {
      esperados = (JSON.parse(bruto) as { diarios: unknown[] }).diarios.length;
    } catch {
      esperados = 1;
    }
    ilegiveis += Math.max(0, esperados - lidos.length);
    const sistema = chave.split('@')[1];
    const id = (x: string) => nomeDe(sistema ? `${sistema}-${x}` : x);
    for (const d of lidos) {
      itens.push({
        marca: `${chave}/${d.id}`,
        diario: { ...d, id: id(d.id), nos: d.nos.map((n) => (n.ref ? { ...n, ref: id(n.ref) } : n)) },
      });
    }
  }
  return { brutos, itens, ilegiveis };
}

async function lerMarca(d: Disco): Promise<Set<string>> {
  try {
    const o = JSON.parse((await d.ler(MARCA)) ?? '{}') as { feitos?: unknown };
    return new Set(Array.isArray(o.feitos) ? o.feitos.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    // marca estragada: o mural que já existe não é regravado de qualquer forma
    return new Set();
  }
}

/** "Meu mundo" pronto para receber. Um mundo.json que não abre não é tocado: vale o próximo nome. */
async function meuMundo(d: Disco): Promise<string> {
  for (let i = 1; ; i++) {
    const id = i === 1 ? ID_MEU_MUNDO : `${ID_MEU_MUNDO}-${i}`;
    const bruto = await d.ler(caminhos.mundo(id));
    if (bruto === null) {
      await d.gravar(caminhos.mundo(id), paraJson(novoMundo(NOME_MEU_MUNDO, id)));
      return id;
    }
    try {
      const m = lerMundo(bruto, id);
      if (m.apagadoEm) {
        delete m.apagadoEm;
        await d.gravar(caminhos.mundo(id), paraJson(m));
      }
      return id;
    } catch {
      if (i > 20) throw new Error('Não deu para abrir o "Meu mundo".');
    }
  }
}

const carimbo = (iso: string) => iso.slice(0, 19).replace(/[-:]/g, '').replace('T', '-');

export async function migrarDiarios(d: Disco, a: Armazem, agora = agoraIso()): Promise<ResultadoDiarios> {
  const { brutos, itens, ilegiveis } = lerAntigos(a);
  const feitos = await lerMarca(d);
  const faltam = itens.filter((x) => !feitos.has(x.marca));
  if (!faltam.length) return { migrados: 0, ilegiveis };
  // a cópia antes de tudo: se ela falhar, nada é migrado
  await d.gravar(`${PASTA_COPIA}-${carimbo(agora)}/diarios.json`, paraJson(brutos));
  const mundo = await meuMundo(d);
  let migrados = 0;
  for (const x of faltam) {
    const arquivo = caminhos.mural(mundo, x.diario.id);
    // já existe (parou entre gravar o mural e marcar): o que está lá vale
    if (!(await d.existe(arquivo))) {
      await d.gravar(arquivo, paraJson(muralDe(x.diario)));
      migrados++;
    }
    feitos.add(x.marca);
    await d.gravar(MARCA, paraJson({ versao: 1, feitos: [...feitos] }));
  }
  return { migrados, ilegiveis };
}
