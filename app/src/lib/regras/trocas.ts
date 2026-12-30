// Trocas de raça, classe, origem e divindade: apagam as escolhas que dependiam da anterior.
// Usado pelo modo Editar (Ficha.svelte) e pela Ficha clássica, para que os dois façam exatamente a mesma coisa.
import { nivelTotal } from './niveis';
import type { Catalogo, Ficha } from './tipos';

/** Chamar depois de mudar `ficha.racaId`. */
export function trocarRaca(f: Ficha) {
  f.racaAtributos = [];
  f.racaEscolhas = {};
  f.racaPericias = [];
  f.racaPoderes = [];
  f.versatilTroca = false;
}

/** Chamar depois de mudar `ficha.classeId`. */
export function trocarClasse(f: Ficha) {
  f.classePericiaOu = [];
  f.classePericias = [];
  f.magiasIds = [];
  f.poderesClasse = [];
  f.escolasMagia = [];
  // trocar a classe do 1º nível recomeça a contagem por classe (as subidas de nível registradas não valem mais)
  const total = f.niveisClasse?.length ? f.niveisClasse.reduce((s, e) => s + e.nivel, 0) : 0;
  delete f.registroNiveis;
  if (total) f.niveisClasse = [{ classe: f.classeId, nivel: Math.min(20, total) }];
  else delete f.niveisClasse;
}

/** Com o livro à risca, a variante é decidida na criação (até o 1º nível) ou ao entrar na classe, e não muda depois. */
export function podeTrocarClasse(f: Ficha, id: string, cat: Catalogo): boolean {
  if (id === f.classeId || f.livroARisca === false || nivelTotal(f, cat.xpPorNivel) <= 1) return true;
  return !cat.classes[id]?.variante_de && !cat.classes[f.classeId]?.variante_de
    && !f.niveisClasse?.some((n) => cat.classes[n.classe]?.variante_de);
}

/** Chamar depois de mudar `ficha.origemId`. */
export function trocarOrigem(f: Ficha) {
  f.origemBeneficios = [];
  f.origemEscolhas = {};
}

/** Chamar depois de mudar `ficha.divindadeId`. */
export function trocarDeus(f: Ficha) {
  f.poderesConcedidos = [];
}
