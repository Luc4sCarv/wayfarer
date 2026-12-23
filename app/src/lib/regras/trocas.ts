// Trocas de raça, classe, origem e divindade: apagam as escolhas que dependiam da anterior.
// Usado pelo modo Editar (Ficha.svelte) e pela Ficha clássica, para que os dois façam exatamente a mesma coisa.
import type { Ficha } from './tipos';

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

/** Chamar depois de mudar `ficha.origemId`. */
export function trocarOrigem(f: Ficha) {
  f.origemBeneficios = [];
  f.origemEscolhas = {};
}

/** Chamar depois de mudar `ficha.divindadeId`. */
export function trocarDeus(f: Ficha) {
  f.poderesConcedidos = [];
}
