// Ícone e cor de cada tipo de entrada, iguais na árvore (SVG) e no grafo (canvas).
// Traços do Lucide (ISC), o mesmo pacote que o app já usa; aqui em forma de "d" para servir aos dois desenhos.

const user = 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0';
const pata = 'M9 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M16 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M18 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z';
const lugar = 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0M9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0';
const gema = 'M10.5 3 8 9l4 13 4-13-2.5-6M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3zM2 9h20';
const grupo = 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0';
const calendario = 'M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2zM3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01';
const folha = 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8';
const formas = 'M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1ZM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1 -1 1h-5a1 1 0 0 1 -1 -1v-5a1 1 0 0 1 1 -1zM14 17.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0';

export interface Visual {
  d: string;
  /** legível sobre o tema claro e o escuro, com ícone branco por cima */
  cor: string;
}

const PADRAO: Record<string, Visual> = {
  personagem: { d: user, cor: '#4f7fc9' },
  criatura: { d: pata, cor: '#bd5a50' },
  lugar: { d: lugar, cor: '#3a915f' },
  item: { d: gema, cor: '#b47f22' },
  organizacao: { d: grupo, cor: '#7f62b3' },
  evento: { d: calendario, cor: '#b3588a' },
  outro: { d: folha, cor: '#6f7b88' },
};
/** tipos criados pela pessoa: o mesmo desenho, com uma cor tirada do id */
const CORES_PROPRIAS = ['#2b8a96', '#9a6b42', '#647f2c', '#8a5a9e', '#a8604a', '#4d6fa0'];

export function visualDoTipo(tipo: string): Visual {
  const v = Object.hasOwn(PADRAO, tipo) ? PADRAO[tipo] : undefined;
  if (v) return v;
  let h = 0;
  for (const c of tipo) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { d: formas, cor: CORES_PROPRIAS[h % CORES_PROPRIAS.length] };
}
