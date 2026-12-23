// Iniciais de pessoas/personagens (avatar, token, chat, cards). Função única: só letras e números,
// então "[TESTE] Ana" nunca vira "[" ou "[A".

const ALNUM = /[\p{L}\p{N}]/u;
const maiuscula = (c: string) => c.toLocaleUpperCase('pt-BR');

/** Uma inicial: primeira letra ou dígito do nome; "?" se não houver. */
export function inicialDe(nome: string): string {
  const c = nome.match(ALNUM)?.[0];
  return c ? maiuscula(c) : '?';
}

/** Até duas iniciais: primeira e última palavra; uma palavra só dá as 2 primeiras letras/números. */
export function iniciaisDe(nome: string): string {
  const partes = nome.split(/\s+/).map((p) => Array.from(p).filter((c) => ALNUM.test(c)).join('')).filter(Boolean);
  if (!partes.length) return '?';
  const letras = (p: string) => Array.from(p);
  if (partes.length === 1) return maiuscula(letras(partes[0]).slice(0, 2).join(''));
  return maiuscula(letras(partes[0])[0] + letras(partes[partes.length - 1])[0]);
}
