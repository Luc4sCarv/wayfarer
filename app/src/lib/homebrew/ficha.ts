// Homebrew na ficha (Y12): copia a entrada da biblioteca para `ficha.homebrew` e a coloca no lugar certo da ficha
// (armas, poderes gerais, magias conhecidas ou itens). TS puro.
import type { Ficha } from '../regras/tipos';
import { idsUsadosNaFicha } from './catalogo';
import { dadosVazios, ehIdHomebrew, estruturaHbValida, limparEntrada, novoIdHb, validarHomebrew, type EntradaHb } from './modelo';

export const MAX_HOMEBREW_FICHA = 100;
const STATUS = ['pendente', 'aprovado', 'recusado'];

/** Troca, em qualquer lugar da ficha fora da cópia do homebrew, o id por `''` (vaga de escolha) ou o tira (listas do personagem). */
function limparId(v: unknown, id: string): unknown {
  if (Array.isArray(v)) return v.map((x) => (x === id ? '' : limparId(x, id)));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === id ? '' : limparId(x, id)]));
  return v;
}

/** Põe a entrada na ficha (copiando-a, sem status) e a usa. Devolve um texto curto do que foi feito. */
export function adicionarHomebrewNaFicha(f: Ficha, e: EntradaHb): string {
  const copia = JSON.parse(JSON.stringify({ ...e, status: undefined })) as EntradaHb;
  const resto = (f.homebrew ?? []).filter((x) => x.id !== e.id);
  f.homebrew = [...resto, copia];
  let texto: string;
  if (e.tipo === 'arma') {
    f.armas.push({ id: e.id, mods: [] });
    texto = `${e.nome} entrou nos ataques.`;
  } else if (e.tipo === 'poder') {
    if (!f.poderesGerais.includes(e.id)) f.poderesGerais.push(e.id);
    texto = `${e.nome} entrou nos poderes.`;
  } else if (e.tipo === 'magia') {
    if (!f.magiasIds.includes(e.id)) f.magiasIds.push(e.id);
    texto = `${e.nome} entrou nas magias conhecidas.`;
  } else {
    const it = f.itens.find((i) => i.id === e.id && !i.magico);
    if (it) it.quantidade += 1;
    else f.itens.push({ id: e.id, quantidade: 1 });
    texto = `${e.nome} entrou no inventário.`;
  }
  // some da ficha a cópia de homebrew que ninguém mais usa
  const usados = idsUsadosNaFicha(f);
  f.homebrew = f.homebrew.filter((x) => usados.has(x.id));
  return texto;
}

/** Lê `homebrew` de um JSON de ficha: só entradas completas e válidas (a ficha pode vir de fora). */
export function homebrewDaFichaJson(v: unknown): EntradaHb[] {
  if (!Array.isArray(v)) return [];
  const r: EntradaHb[] = [];
  for (const e of v as Partial<EntradaHb>[]) {
    if (r.length >= MAX_HOMEBREW_FICHA) break;
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !ehIdHomebrew(e.id) || typeof e.nome !== 'string' || typeof e.dados !== 'object' || e.dados === null) continue;
    if (!['arma', 'poder', 'magia', 'item'].includes(e.tipo as string) || (e.dados as { id?: unknown }).id !== e.id) continue;
    const ok: EntradaHb = {
      id: e.id,
      tipo: e.tipo as EntradaHb['tipo'],
      nome: e.nome,
      dados: e.dados,
      autor: typeof e.autor === 'string' ? e.autor.slice(0, 80) : '',
      criadoEm: Number.isFinite(e.criadoEm) ? (e.criadoEm as number) : 0,
      atualizadoEm: Number.isFinite(e.atualizadoEm) ? (e.atualizadoEm as number) : 0,
      compartilhada: e.compartilhada === true,
      ...(e.status && STATUS.includes(e.status) ? { status: e.status } : {}),
    };
    if (estruturaHbValida(ok)) r.push(ok);
  }
  return r;
}

// ---------- linha nova e edição na própria ficha (Y14) ----------
const NOME_NOVO: Record<EntradaHb['tipo'], string> = { arma: 'Novo ataque', poder: 'Nova habilidade', magia: 'Nova magia', item: 'Novo item' };

/** Cria uma linha vazia do tipo dado (já na ficha, entra nos cálculos). Devolve a entrada (a da ficha) e a chave da linha de ataque. */
export function criarLinhaNaFicha(f: Ficha, tipo: EntradaHb['tipo'], autor = '', agora = Date.now()): { entrada: EntradaHb; chaveAtaque: string } {
  const nome = NOME_NOVO[tipo];
  const id = novoIdHb(nome, (f.homebrew ?? []).map((x) => x.id));
  const entrada: EntradaHb = { id, tipo, nome, dados: dadosVazios(tipo, id, nome), autor, criadoEm: agora, atualizadoEm: agora, compartilhada: false };
  adicionarHomebrewNaFicha(f, entrada);
  return { entrada: f.homebrew!.find((x) => x.id === id)!, chaveAtaque: `${id}#0` };
}

/** Tira o homebrew da ficha (da lista de armas/poderes/magias/itens) e a cópia some junto. */
export function removerHomebrewDaFicha(f: Ficha, id: string): void {
  f.armas = f.armas.filter((a) => a.id !== id);
  f.poderesGerais = f.poderesGerais.filter((p) => p !== id);
  f.magiasIds = f.magiasIds.filter((m) => m !== id);
  f.itens = f.itens.filter((i) => i.id !== id || i.magico);
  // escolhido num poder, na raça, na origem...: a escolha volta a ficar em aberto
  if (f.racaPoderes?.includes(id)) f.racaPoderes = f.racaPoderes.filter((p) => p !== id);
  for (const k of ['escolhasPoder', 'origemEscolhas', 'complicacao', 'poderesClasse'] as const) {
    if (f[k] && idsUsadosNaFicha({ [k]: f[k] } as unknown as Ficha).has(id)) (f as unknown as Record<string, unknown>)[k] = limparId(f[k], id);
  }
  const usados = idsUsadosNaFicha(f);
  f.homebrew = (f.homebrew ?? []).filter((x) => usados.has(x.id));
  if (!f.homebrew.length) delete f.homebrew;
}

/** Marca a entrada como editada agora (a aprovação do mestre volta a pendente) e mantém dados.nome igual ao nome. */
export function marcarEditado(e: EntradaHb, agora = Date.now()): void {
  e.dados.nome = e.nome;
  e.atualizadoEm = Math.max(agora, e.atualizadoEm + 1);
}

/** Cópia pronta para a biblioteca ("Salvar na biblioteca"): limpa, sem status, id novo se o da biblioteca já existe com outro conteúdo. */
export function paraBiblioteca(e: EntradaHb, existentes: readonly EntradaHb[], agora = Date.now()): { entrada: EntradaHb; erros: string[] } {
  let c = limparEntrada(JSON.parse(JSON.stringify({ ...e, status: undefined })) as EntradaHb);
  const igual = existentes.find((x) => x.id === c.id);
  if (igual && JSON.stringify(igual.dados) !== JSON.stringify(c.dados)) {
    const id = novoIdHb(c.nome, existentes.map((x) => x.id));
    c = { ...c, id, dados: { ...c.dados, id } };
  }
  c = { ...c, atualizadoEm: agora };
  return { entrada: c, erros: validarHomebrew(c) };
}
