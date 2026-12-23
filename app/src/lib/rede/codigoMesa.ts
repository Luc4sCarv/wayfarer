// Código da mesa por campanha: o mestre reabre a mesa com o MESMO código, assim o jogador que caiu
// (ou que viu a mesa fechar) reconecta sem pedir um número novo. Só o código; a chave do mestre muda sempre.
const CHAVE = 'wayfarer.codigoMesa.v1';
const armazem = () => (typeof localStorage === 'undefined' ? null : localStorage);

function ler(): Record<string, string> {
  try {
    const o = JSON.parse(armazem()?.getItem(CHAVE) ?? '{}');
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}

export const codigoDaCampanha = (campanhaId: string): string | undefined => {
  const c = ler()[campanhaId];
  return typeof c === 'string' && /^\d{6}$/.test(c) ? c : undefined;
};

export function guardarCodigoDaCampanha(campanhaId: string, codigo: string): void {
  if (!/^\d{6}$/.test(codigo)) return;
  try {
    armazem()?.setItem(CHAVE, JSON.stringify({ ...ler(), [campanhaId]: codigo }));
  } catch {
    /* sem armazenamento: só perde a conveniência */
  }
}
