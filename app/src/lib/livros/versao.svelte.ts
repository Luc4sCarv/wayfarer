// Sobe a cada troca de livros ligados: quem leu o catálogo dentro de um $derived ou na tela recalcula sozinho.
let v = $state(0);

export const versaoCatalogo = (): number => v;
export const subirVersaoCatalogo = (): void => {
  v++;
};
