// Uma tela com edição não salva registra aqui a pergunta a fazer antes de ser trocada.
let guarda: (() => Promise<boolean>) | null = null;

export function registrarGuarda(g: (() => Promise<boolean>) | null): void {
  guarda = g;
}
/** Pode trocar de tela? Sem guarda, sempre. */
export const podeSair = (): Promise<boolean> => (guarda ? guarda() : Promise.resolve(true));
