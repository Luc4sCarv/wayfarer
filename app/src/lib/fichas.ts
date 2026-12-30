// Lista de fichas salvas: modelo, migração da ficha única antiga, rascunho x pronta, ordenação.
import { fichaDeJson, fichaNova, fichaParaJson, semRetrato } from './regras/ficha';
import { comCondicoes } from './regras/danoFicha';
import { nivelTotal } from './regras/niveis';
import { anotarLivros } from './livros/anotar';
import type { Ficha } from './regras/tipos';
import type { Catalogo } from './regras/tipos';

export interface FichaSalva {
  id: string;
  ficha: Ficha;
  criadaEm: string;
  editadaEm: string;
  /** nome do sistema em que a ficha foi criada (ausente = Tormenta20) */
  sistema?: string;
}

export const novoId = (agora: Date = new Date()) => `f${agora.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function criarFichaSalva(ficha: Ficha = fichaNova(), agora: Date = new Date(), sistema?: string, id?: string): FichaSalva {
  return { id: id ?? novoId(agora), ficha, criadaEm: agora.toISOString(), editadaEm: agora.toISOString(), ...(sistema ? { sistema } : {}) };
}

/** Rascunho = falta nome, raça ou classe. Calculado, sem flag. */
export function ehRascunho(f: Ficha): boolean {
  return !f.nome.trim() || !f.racaId || !f.classeId;
}

export function ordenarPorEditada(lista: readonly FichaSalva[]): FichaSalva[] {
  return [...lista].sort((a, b) => Date.parse(b.editadaEm) - Date.parse(a.editadaEm));
}

export function separarFichas(lista: readonly FichaSalva[]): { prontas: FichaSalva[]; rascunhos: FichaSalva[] } {
  const o = ordenarPorEditada(lista);
  return { prontas: o.filter((s) => !ehRascunho(s.ficha)), rascunhos: o.filter((s) => ehRascunho(s.ficha)) };
}

export function nivelDaFicha(f: Ficha, tabela: Catalogo['xpPorNivel']): number {
  return nivelTotal(f, tabela);
}

/** Condições mexidas por fora das magias: a lista de quem sustenta (e a marca "veio de magia") acompanha. */
function condicoesEmDia(f: Ficha): Ficha {
  return f.sustentos || f.condicoesMagia?.some((c) => !f.condicoes.includes(c)) ? comCondicoes(f) : f;
}

/** Atualiza os dados de uma ficha; só mexe em editadaEm se algo mudou. */
export function atualizarFicha(lista: readonly FichaSalva[], id: string, nova: Ficha, agora: Date = new Date()): FichaSalva[] {
  const alvo = lista.find((s) => s.id === id);
  if (!alvo) return lista as FichaSalva[];
  const ficha = anotarLivros(condicoesEmDia(nova), alvo.ficha.deLivros);
  if (fichaParaJson(alvo.ficha) === fichaParaJson(ficha)) return lista as FichaSalva[];
  return lista.map((s) => (s.id === id ? { ...s, ficha, editadaEm: agora.toISOString() } : s));
}

/**
 * Junta a ficha que esta janela tem com a que está gravada: só o que a janela mudou desde `base` (o que ela tinha
 * lido) vale por cima do disco. Assim uma cópia antiga aberta em outra janela não desfaz o dano que entrou.
 */
export function mesclarFicha(base: Ficha, minha: Ficha, disco: Ficha): Ficha {
  const b = base as unknown as Record<string, unknown>;
  const m = minha as unknown as Record<string, unknown>;
  const saida: Record<string, unknown> = { ...(disco as unknown as Record<string, unknown>) };
  for (const k of new Set([...Object.keys(b), ...Object.keys(m)])) {
    if (JSON.stringify(b[k]) === JSON.stringify(m[k])) continue;
    if (m[k] === undefined) delete saida[k];
    else saida[k] = m[k];
  }
  return saida as unknown as Ficha;
}

export function duplicarFicha(lista: readonly FichaSalva[], id: string, agora: Date = new Date()): FichaSalva[] {
  const o = lista.find((s) => s.id === id);
  if (!o) return lista as FichaSalva[];
  const copia = semRetrato(o.ficha); // o arquivo da imagem é da ficha original
  copia.nome = o.ficha.nome.trim() ? `${o.ficha.nome} (cópia)` : '';
  return [...lista, criarFichaSalva(copia, agora, o.sistema)];
}

export const excluirFicha = (lista: readonly FichaSalva[], id: string) => lista.filter((s) => s.id !== id);

/**
 * Lê a lista. Se não houver lista salva, a ficha única do formato antigo (autosave v1)
 * vira a primeira da lista.
 */
export function carregarListaFichas(txtLista: string | null, txtFichaAntiga: string | null, agora: Date = new Date()): FichaSalva[] {
  if (txtLista) {
    try {
      const v = JSON.parse(txtLista);
      if (Array.isArray(v)) {
        const out: FichaSalva[] = [];
        for (const s of v) {
          if (s && typeof s.id === 'string' && s.ficha) {
            try {
              out.push({ id: s.id, ficha: fichaDeJson(JSON.stringify(s.ficha)), criadaEm: s.criadaEm ?? agora.toISOString(), editadaEm: s.editadaEm ?? agora.toISOString(), ...(typeof s.sistema === "string" ? { sistema: s.sistema } : {}) });
            } catch {
              /* ficha corrompida: ignora */
            }
          }
        }
        return out;
      }
    } catch {
      /* cai na migração */
    }
  }
  if (txtFichaAntiga) {
    try {
      return [criarFichaSalva(fichaDeJson(txtFichaAntiga), agora)];
    } catch {
      /* ignora */
    }
  }
  return [];
}
