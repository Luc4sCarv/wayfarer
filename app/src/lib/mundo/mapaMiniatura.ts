// Uma imagem pequena de um mapa, para a Biblioteca e o mural. Sai sem o que é só do mestre. Uma por vez e guardada: só é
// refeita quando o mapa muda.

import { riosVisiveis } from './arte/rios';
import { PinturaDoTerreno } from './arte/terreno';
import { desenharItens, ruasVisiveis, type Traco } from './desenhoMapa';
import { desenharNevoa } from './arte/nevoa';
import { visualDoTipo } from './icones';
import { abrirImagem, fecharImagem, type Niveis } from './imagemMapa';
import { semSegredos, type Mapa } from './mapa';
import { lerNevoa } from './nevoa';

const LADO = 480;
const feitas = new Map<string, { em: string; url: Promise<string> }>();
let fila: Promise<unknown> = Promise.resolve();

export function miniaturaDoMapa(m: Mapa): Promise<string> {
  const ja = feitas.get(m.id);
  if (ja?.em === m.editadoEm) return ja.url;
  const url = fila.then(() => pintar(m));
  fila = url.catch(() => {});
  feitas.set(m.id, { em: m.editadoEm, url });
  if (ja) void ja.url.then((u) => URL.revokeObjectURL(u), () => {});
  return url;
}

async function pintar(m: Mapa): Promise<string> {
  const publico = semSegredos(m, 'imagem');
  const estilo = m.estilo ?? 'colorido';
  const k = LADO / Math.max(m.largura, m.altura);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(m.largura * k));
  c.height = Math.max(1, Math.round(m.altura * k));
  const x = c.getContext('2d')!;
  x.fillStyle = estilo === 'noite' ? '#141c36' : '#e9dfc4';
  x.fillRect(0, 0, c.width, c.height);
  const abertas = new Map<string, Niveis>();
  const abrir = async (caminho: string, lado: number) => {
    if (!abertas.has(caminho)) await abrirImagem(caminho, lado).then((n) => abertas.set(caminho, n), () => {});
    return abertas.get(caminho)?.mapas[0] ?? null;
  };
  try {
    if (publico.terreno) {
      const p = new PinturaDoTerreno(publico.terreno, estilo);
      const celula = publico.terreno.celula * k;
      x.drawImage(p.canvas, 0, 0, p.colunas * celula, p.linhas * celula);
    } else if (m.imagem) {
      const f = m.fundo ?? { x: 0, y: 0, largura: m.largura, altura: m.altura };
      const img = await abrir(m.imagem, LADO);
      if (img) x.drawImage(img, f.x * k, f.y * k, f.largura * k, f.altura * k);
    }
    for (const i of publico.itens) if ((i.tipo === 'imagem' || i.tipo === 'simbolo') && i.imagem) await abrir(i.imagem, 256);
    const t: Traco = {
      z: k, dx: 0, dy: 0, pino: 9, estilo, densidade: 1, partes: true, limite: [m.largura, m.altura],
      marcador: () => ({ nome: '', cor: visualDoTipo('lugar').cor, icone: visualDoTipo('lugar').d, sumida: false }),
      imagem: (p) => abertas.get(p)?.mapas[0] ?? null,
      rios: riosVisiveis(publico), ruas: ruasVisiveis(publico),
      ...(m.tipo === 'masmorra' && !m.imagem ? { masmorra: { largura: m.largura, altura: m.altura, grade: !!m.enfeites?.grade } } : {}),
    };
    desenharItens(x, publico, t);
    if (publico.nevoa) desenharNevoa(x, publico.nevoa, lerNevoa(publico.nevoa), publico.nevoa.dados, { estilo, largura: m.largura, altura: m.altura, z: k, dx: 0, dy: 0 }, true);
  } finally {
    abertas.forEach(fecharImagem);
  }
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.85));
  if (!b) throw new Error('sem imagem');
  return URL.createObjectURL(b);
}
