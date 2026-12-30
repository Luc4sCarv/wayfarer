// Efeito vivo de um livro: cada efeito dele tem de mudar alguma coisa em alguma ficha, como o teste efeitosVivos faz com o
// Livro Básico. Só do conferir-livro e dos testes (liga os livros no catálogo).
import { ativarLivros, carregarTudo, catalogo } from '../conteudo';
import { conferenciaViva } from '../regras/efeitosVivosApoio';
import type { Efeito } from '../regras/tipos';
import { carregarPacote } from './instalados';
import { ID_BASICO } from './juntar';

export interface Vivo {
  conferidos: number;
  mortos: string[];
  /** efeitos que mudam número e que nenhuma ficha da conferência alcança */
  naoAlcancados: string[];
  /** o que a conta das fichas não vê, com o motivo */
  foraDaConta: string[];
}

/** os objetos de efeito de um livro (são os mesmos que entram no catálogo) */
export function efeitosDoPacote(v: unknown, saida: Set<Efeito>): Set<Efeito> {
  if (Array.isArray(v)) v.forEach((x) => efeitosDoPacote(x, saida));
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      if (k === 'efeitos' && Array.isArray(x)) x.forEach((e) => saida.add(e as Efeito));
      efeitosDoPacote(x, saida);
    }
  return saida;
}

/** `usa`: os outros livros que este cita (conferirLivro). No Básico, todos os efeitos do catálogo. */
export async function conferirVivo(livro: string, usa: readonly string[] = []): Promise<Vivo> {
  await ativarLivros(livro === ID_BASICO ? [] : [livro, ...usa]);
  await carregarTudo();
  const { ENTRADAS, vive, TEXTO, FORA_DA_CONTA, repeteARaca } = conferenciaViva(catalogo, () => true);
  const meus = livro === ID_BASICO ? null : efeitosDoPacote((await carregarPacote(livro)).entradas, new Set<Efeito>());
  const vistos = new Set<Efeito>();
  const mortos: string[] = [];
  const foraDaConta: string[] = [];
  let conferidos = 0;
  /** o que não muda conta por si, ou é conferido em outro lugar */
  const fora = (alvo: Efeito) => TEXTO.has(alvo.tipo) || alvo.tipo === 'escolha' || (typeof alvo.regra === 'string' && alvo.regra.startsWith('ate-'));
  for (const e of ENTRADAS) {
    for (const { lista, donos } of e.listas) {
      for (const alvo of [...lista]) {
        if (meus && !meus.has(alvo)) continue;
        vistos.add(alvo);
        if (fora(alvo) || repeteARaca(e.id, alvo)) continue;
        const motivo = FORA_DA_CONTA[`${e.id}:${alvo.tipo}`];
        if (motivo) {
          foraDaConta.push(`${e.tabela} / ${e.id} (${alvo.tipo}): ${motivo}`);
          continue;
        }
        conferidos++;
        if (!vive(lista, alvo, donos(), e.id)) mortos.push(`${e.tabela} / ${e.id}: ${JSON.stringify(alvo)}`);
      }
    }
  }
  const naoAlcancados = [...(meus ?? [])].filter((e) => !vistos.has(e) && !fora(e)).map((e) => JSON.stringify(e));
  return { conferidos, mortos, naoAlcancados, foraDaConta };
}
