// Textos de poder e magia mandados ao chat (mensagem comum, sem mudança de protocolo). TS puro.

export function textoPoder(h: { nome: string; origem?: string; descricao?: string }): { titulo: string; texto: string } {
  return { titulo: h.origem ? `${h.nome} (${h.origem})` : h.nome, texto: (h.descricao ?? '').trim() };
}

export function textoMagia(m: { nome: string; circulo?: number; pm?: number; execucao?: string; alcance?: string; duracao?: string; descricao?: string; aprimoramentos?: string[] }): { titulo: string; texto: string } {
  const cab = [m.circulo ? `${m.circulo}º círculo` : '', m.pm !== undefined ? `${m.pm} PM` : ''].filter(Boolean).join(', ');
  const linha = [m.execucao && `Execução: ${m.execucao}`, m.alcance && `Alcance: ${m.alcance}`, m.duracao && `Duração: ${m.duracao}`].filter(Boolean).join(' · ');
  const texto = [linha, (m.descricao ?? '').trim(), ...(m.aprimoramentos ?? []).map((a) => `• ${a}`)].filter(Boolean).join('\n');
  return { titulo: cab ? `${m.nome} (${cab})` : m.nome, texto };
}

/** Uma mensagem só: título na primeira linha. */
export const mensagemDoChat = (t: { titulo: string; texto: string }): string => (t.texto ? `${t.titulo}\n${t.texto}` : t.titulo);
