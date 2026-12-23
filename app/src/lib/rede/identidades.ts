// Quem é quem nesta mesa. O jogador tem um segredo aleatório por perfil (guardado só no computador dele); a mesa liga o id do
// perfil ao segredo na primeira entrada e o app do mestre guarda, por campanha, apenas o resumo (SHA-256) que o servidor manda.

type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const armazem = (a?: Armazem) => a ?? localStorage;
const SEGREDO = /^[0-9a-f]{64}$/;

export const chaveSegredo = (perfilId: string) => `wayfarer-segredo-v1:${perfilId}`;
export const chaveIdentidades = (mesaId: string) => `wayfarer-identidades-v1-${mesaId}`;

/** Segredo deste perfil neste computador ('' se o armazenamento não funcionar). */
export function segredoDoPerfil(perfilId: string, a?: Armazem): string {
  try {
    const atual = armazem(a).getItem(chaveSegredo(perfilId));
    if (atual && SEGREDO.test(atual)) return atual;
    const novo = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    armazem(a).setItem(chaveSegredo(perfilId), novo);
    return novo;
  } catch {
    return '';
  }
}

export function identidadesDeJson(v: unknown): Record<string, string> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([id, h]) => /^[A-Za-z0-9_-]{1,64}$/.test(id) && typeof h === 'string' && SEGREDO.test(h))) as Record<string, string>;
}
export function carregarIdentidades(mesaId: string, a?: Armazem): Record<string, string> {
  try {
    return identidadesDeJson(JSON.parse(armazem(a).getItem(chaveIdentidades(mesaId)) ?? '{}'));
  } catch {
    return {};
  }
}
export function salvarIdentidades(mesaId: string, m: Record<string, string>, a?: Armazem) {
  try {
    armazem(a).setItem(chaveIdentidades(mesaId), JSON.stringify(m));
  } catch {
    /* sem espaço: vale enquanto a mesa estiver aberta */
  }
}
/** "Esquecer este computador": a próxima entrada com esse perfil faz uma ligação nova. */
export function esquecerIdentidadeGuardada(mesaId: string, id: string, a?: Armazem) {
  const m = carregarIdentidades(mesaId, a);
  delete m[id];
  salvarIdentidades(mesaId, m, a);
}
