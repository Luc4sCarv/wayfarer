// Criação acima do 1º nível: "Escolher por mim" e a ficha rápida em qualquer nível, sempre pelo motor de subir de nível.
// TypeScript puro; RNG injetável. Só Livro Básico.
import { fichaFinal, DINHEIRO_POR_NIVEL, type Rng } from './criacao';
import { rascunhoAleatorio } from './criacaoAleatoria';
import { nivelTotal, NIVEL_MAX } from './niveis';
import {
  analisarNivel, aplicarNivel, atributosBloqueadosNoPatamar, magiasParaAprender, opcoesDePoder, rascunhoNivelNovo, validarNivel,
  type RascunhoNivel,
} from './subirNivel';
import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type Catalogo, type Ficha } from './tipos';
import { semAcento } from './formato';
import { sortearUmaEscolha } from './escolhasDePoder';

const sorteio = (rng: Rng) => {
  const pick = <T>(l: readonly T[]): T => l[Math.floor(rng() * l.length)];
  const embaralha = <T>(l: readonly T[]): T[] => {
    const c = [...l];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  /** mantém o que já estava marcado e é permitido; completa com sorteados até `n` */
  const completar = <T>(marcados: readonly T[], opcoes: readonly T[], n: number): T[] => {
    const fica = marcados.filter((x) => opcoes.includes(x)).slice(0, n);
    return [...fica, ...embaralha(opcoes.filter((x) => !fica.includes(x))).slice(0, n - fica.length)];
  };
  return { pick, embaralha, completar };
};

function atributoChave(classeId: string, cat: Catalogo): AtributoId | undefined {
  const nome = semAcento(cat.classes[classeId]?.atributo_chave ?? '').toLowerCase();
  return ATRIBUTOS.find((a) => nome.startsWith(semAcento(NOME_ATRIBUTO[a]).toLowerCase()));
}

/** Preenche o que falta no rascunho deste nível, sem trocar o que o jogador já escolheu e vale. Altera `r`. */
export function escolherPorMim(f: Ficha, r: RascunhoNivel, cat: Catalogo, rng: Rng = Math.random): void {
  const { pick, embaralha, completar } = sorteio(rng);
  let an = analisarNivel(f, r, cat);
  if (an.precisaCaminho && !['mago', 'bruxo', 'feiticeiro'].includes(r.caminho)) r.caminho = pick(['mago', 'bruxo', 'feiticeiro'] as const);
  if (an.precisaEscolas) {
    const escolas = [...new Set(Object.values(cat.magias).map((m) => m.escola.charAt(0).toUpperCase() + m.escola.slice(1).toLowerCase()))];
    r.escolas = completar(r.escolas, escolas, 3);
  }
  if (an.ganhaPoder) {
    const opcoes = opcoesDePoder(an, cat);
    const bloqueados = atributosBloqueadosNoPatamar(an, cat);
    const vale = (id: string) => opcoes.some((o) => o.poder.id === id && !o.possui && o.falta.length === 0);
    const livres = ATRIBUTOS.filter((a) => !bloqueados.includes(a));
    if (!r.poder?.id || !vale(r.poder.id)) {
      // nada de poderes da Tormenta (custam Carisma) nem dos que pedem uma escolha que o app não registra
      // (nem o mesmo de novo, que só interessa a quem escolhe com calma)
      const ja = new Set(f.poderesClasse.map((p) => p.id));
      const boas = opcoes.filter((o) => !o.possui && (o.poder.id === 'aumento-de-atributo' || !ja.has(o.poder.id)) && o.falta.length === 0 && o.grupo !== 'tormenta' && (o.poder.id !== 'aumento-de-atributo' || livres.length));
      const daClasse = boas.filter((o) => o.grupo === 'classe');
      const escolhido = pick(daClasse.length && rng() < 0.9 ? daClasse : boas);
      r.poder = escolhido ? { id: escolhido.poder.id } : null;
    }
    if (r.poder?.id === 'aumento-de-atributo' && (!r.poder.atributo || bloqueados.includes(r.poder.atributo))) {
      const chave = atributoChave(r.classe, cat);
      r.poder = { id: r.poder.id, atributo: chave && livres.includes(chave) ? chave : pick(livres) };
    }
  }
  an = analisarNivel(f, r, cat);
  if (an.magiasNovas > 0) {
    const pool = magiasParaAprender(an, r, f, cat);
    // favorece os círculos mais altos (embaralha e ordena pelo círculo)
    const ids = embaralha(pool).sort((a, b) => b.circulo - a.circulo).map((m) => m.id);
    const fica = r.magias.filter((id) => ids.includes(id)).slice(0, an.magiasNovas);
    // Necromante: primeiro as da escola, até pelo menos metade das conhecidas serem dela
    const escola = an.classe?.magias?.metade_da_escola;
    const daEscola = (id: string) => cat.magias[id]?.escola.toLowerCase() === escola;
    const faltam = escola ? Math.max(0, Math.ceil((f.magiasIds.length + an.magiasNovas) / 2) - [...f.magiasIds, ...fica].filter(daEscola).length) : 0;
    const dela = ids.filter((id) => !fica.includes(id) && daEscola(id)).slice(0, Math.min(faltam, an.magiasNovas - fica.length));
    const ja = [...fica, ...dela];
    r.magias = [...ja, ...ids.filter((id) => !ja.includes(id)).slice(0, an.magiasNovas - ja.length)];
  } else r.magias = [];
  if (an.periciasNovas > 0) {
    const treinadas = new Set(an.dAntes.pericias.filter((p) => p.treinada).map((p) => p.id));
    const pool = cat.pericias.map((p) => p.id).filter((id) => !treinadas.has(id) && (!an.periciasPermitidas || an.periciasPermitidas.includes(id)));
    r.pericias = completar(r.pericias, pool, an.periciasNovas);
  } else r.pericias = [];
  if (an.deus.precisa) {
    if (!an.deus.compativeis.some((d) => d.id === r.divindadeId)) r.divindadeId = pick(an.deus.compativeis)?.id ?? '';
    r.concedidos = completar(r.concedidos, cat.deuses[r.divindadeId]?.poderes_concedidos ?? [], an.deus.qtd);
  }
  for (let i = 0; i < 40; i++) {
    an = analisarNivel(f, r, cat);
    const alvo = { escolhasPoder: { ...f.escolhasPoder, ...r.escolhasPoder } };
    if (!sortearUmaEscolha(alvo, an.escolhas, an.final, an.dDepois, cat, rng)) break;
    r.escolhasPoder = Object.fromEntries(Object.entries(alvo.escolhasPoder).filter(([k]) => an.escolhas.some((e) => e.chave === k)));
  }
}

/** Sobe a ficha até o nível `ate`, escolhendo tudo. */
export function subirAte(f: Ficha, ate: number, cat: Catalogo, rng: Rng = Math.random): Ficha {
  let g = f;
  while (nivelTotal(g, cat.xpPorNivel) < Math.min(NIVEL_MAX, ate)) {
    let erro = '';
    let prox: Ficha | null = null;
    for (let tentativa = 0; tentativa < 20 && !prox; tentativa++) {
      const r = rascunhoNivelNovo(g, cat);
      escolherPorMim(g, r, cat, rng);
      const v = validarNivel('resumo', analisarNivel(g, r, cat), r, g, cat);
      if (v.ok) prox = aplicarNivel(g, r, cat);
      else erro = v.motivos.join(' ');
    }
    if (!prox) throw new Error(`Não foi possível escolher o nível automaticamente: ${erro}`);
    g = prox;
  }
  return g;
}

/** XP coerente com o nível (Tabela 1-4). */
export function finalizarNivel(f: Ficha, cat: Catalogo): Ficha {
  const n = nivelTotal(f, cat.xpPorNivel);
  const xp = cat.xpPorNivel.find((l) => l.nivel === n)?.xp ?? 0;
  return n > 1 && f.xp < xp ? { ...f, xp } : f;
}

/** "Criar rápido": sorteia o personagem de 1º nível e sobe até o nível pedido. */
export function fichaRapida(cat: Catalogo, fichaId: string, nivel: number, rng: Rng = Math.random): Ficha {
  const r = rascunhoAleatorio(cat, fichaId, rng);
  const n = Math.min(NIVEL_MAX, Math.max(1, Math.trunc(nivel)));
  if (n > 1) {
    r.nivel = n;
    r.dinheiroInicial = DINHEIRO_POR_NIVEL[n];
  }
  return finalizarNivel(subirAte(fichaFinal(r, cat), n, cat, rng), cat);
}
