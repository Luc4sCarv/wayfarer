import { classeBaseId } from './classes';
// "Criar rápido" no modelo da ameaça: nome, nível, papel e tamanho. O que ficar em branco é sorteado.
// O papel escolhe uma classe que combine; o tamanho sorteia só as raças daquele tamanho. TS puro; RNG injetável.
import { analisar, DINHEIRO_POR_NIVEL, fichaFinal, type Rng } from './criacao';
import { rascunhoAleatorio, type Preferencias } from './criacaoAleatoria';
import { finalizarNivel, subirAte } from './niveisCriacao';
import { NIVEL_MAX } from './niveis';
import type { AtributoId, Catalogo, Ficha } from './tipos';

export type PapelPersonagem = 'combatente' | 'atirador' | 'defensor' | 'conjurador' | 'especialista' | 'suporte';

export interface DefPapel {
  nome: string;
  resumo: string;
  /** ids das classes que combinam com o papel */
  classes: string[];
  chave?: AtributoId;
  distancia?: boolean;
}

export const PAPEIS_PERSONAGEM: Record<PapelPersonagem, DefPapel> = {
  combatente: { nome: 'Combatente', resumo: 'Luta de perto.', classes: ['barbaro', 'guerreiro', 'lutador', 'cavaleiro', 'paladino'], distancia: false },
  atirador: { nome: 'Atirador', resumo: 'Ataca de longe.', classes: ['cacador', 'guerreiro', 'bucaneiro', 'inventor'], chave: 'des', distancia: true },
  defensor: { nome: 'Defensor', resumo: 'Aguenta o golpe e protege o grupo.', classes: ['cavaleiro', 'paladino', 'guerreiro'], distancia: false },
  conjurador: { nome: 'Conjurador', resumo: 'Resolve com magia.', classes: ['arcanista', 'clerigo', 'druida', 'bardo'] },
  especialista: { nome: 'Especialista', resumo: 'Vive de perícias e truques.', classes: ['ladino', 'inventor', 'bucaneiro', 'bardo', 'nobre'] },
  suporte: { nome: 'Suporte', resumo: 'Cura, inspira e comanda.', classes: ['clerigo', 'bardo', 'nobre', 'paladino'] },
};

const NOME_TAMANHO: Record<string, string> = { minusculo: 'Minúsculo', pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', enorme: 'Enorme', colossal: 'Colossal' };
const ORDEM = Object.keys(NOME_TAMANHO);

/** Os tamanhos que alguma raça do livro tem (no Livro Básico: Minúsculo, Pequeno e Médio). */
export function tamanhosDasRacas(cat: Catalogo): { id: string; nome: string }[] {
  const ids = new Set(Object.values(cat.racas).map((r) => r.tamanho ?? 'medio'));
  return [...ids].sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b)).map((id) => ({ id, nome: NOME_TAMANHO[id] ?? id }));
}

export interface PedidoRapido {
  /** vazio = sorteado */
  nome?: string;
  /** ausente = sorteado de 1 a 20 */
  nivel?: number;
  papel?: PapelPersonagem | '';
  tamanho?: string;
  complicacoes?: boolean;
}

export function fichaRapidaDe(cat: Catalogo, fichaId: string, pedido: PedidoRapido, rng: Rng = Math.random): Ficha {
  const pick = <T>(l: T[]): T => l[Math.floor(rng() * l.length)];
  const pref: Preferencias = {};
  const papel = pedido.papel ? PAPEIS_PERSONAGEM[pedido.papel] : null;
  if (papel) {
    const variantes = Object.values(cat.classes).filter((c) => c.variante_de && !c.faltando && papel.classes.includes(classeBaseId(c)));
    pref.classeId = pick([...papel.classes.filter((c) => cat.classes[c]), ...variantes.map((c) => c.id)]);
    pref.chave = papel.chave;
    pref.distancia = papel.distancia;
  }
  if (pedido.tamanho) {
    const doTamanho = Object.values(cat.racas).filter((r) => (r.tamanho ?? 'medio') === pedido.tamanho);
    if (doTamanho.length) pref.racaId = pick(doTamanho).id;
  }
  const n = pedido.nivel === undefined ? 1 + Math.floor(rng() * NIVEL_MAX) : Math.min(NIVEL_MAX, Math.max(1, Math.trunc(pedido.nivel)));
  const r = rascunhoAleatorio(cat, fichaId, rng, undefined, pref);
  const nome = pedido.nome?.trim();
  if (nome) r.nome = nome.slice(0, 60);
  if (n > 1) {
    r.nivel = n;
    r.dinheiroInicial = DINHEIRO_POR_NIVEL[n];
  }
  if (pedido.complicacoes) {
    const opcoes = Object.values(cat.complicacoes ?? {}).filter((c) => !c.faltando && (!c.classe || classeBaseId(c.classe, cat) === classeBaseId(r.classeId, cat)));
    const c = opcoes.length ? pick(opcoes) : undefined;
    if (c) {
      const d = analisar(r, cat).d;
      const possui = new Set(d.habilidades.map((h) => h.id));
      const poderes = Object.values(cat.poderes).filter((p) =>
        !p.faltando && p.categoria !== 'concedido' && !possui.has(p.id) && !d.faltaPrereq(p.id).length);
      if (poderes.length) r.complicacao = { ativa: true, id: c.id, poder: pick(poderes).id };
    }
  }
  return finalizarNivel(subirAte(fichaFinal(r, cat), n, cat, rng), cat);
}
