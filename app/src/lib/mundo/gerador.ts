// Gerador de continente: terreno (com relevo), rios e nomes de exemplo, a partir de uma semente. Sem canvas.
// Tudo o que sai é comum (dá para pintar por cima, arrastar, apagar); os itens levam `gerado` para o sorteio seguinte
// trocá-los sem tocar no que o mestre pôs.
import { CELULA, TERRENOS, ehAgua, paraBase64, type ItemMapa, type Terreno } from './mapa';
import { novoId } from './modelo';
import { rioQueDesce } from './rio';

export const OPCOES_DE_TERRA = [
  { id: 'pouca', nome: 'Pouca', fracao: 0.22 },
  { id: 'media', nome: 'Média', fracao: 0.37 },
  { id: 'muita', nome: 'Muita', fracao: 0.55 },
] as const;
export const OPCOES_DE_CLIMA = [
  { id: 'temperado', nome: 'Temperado', calor: 0.5, agua: 0 },
  { id: 'frio', nome: 'Frio', calor: 0.24, agua: 0 },
  { id: 'quente', nome: 'Quente', calor: 0.76, agua: 0.06 },
  { id: 'arido', nome: 'Árido', calor: 0.72, agua: -0.22 },
] as const;
export const OPCOES_DE_ILHAS = [
  { id: 'nenhuma', nome: 'Nenhuma', quantas: 0 },
  { id: 'algumas', nome: 'Algumas', quantas: 7 },
  { id: 'muitas', nome: 'Muitas', quantas: 22 },
] as const;

export interface OpcoesDoGerador {
  terra: (typeof OPCOES_DE_TERRA)[number]['id'];
  clima: (typeof OPCOES_DE_CLIMA)[number]['id'];
  ilhas: (typeof OPCOES_DE_ILHAS)[number]['id'];
  semente: number;
}

export interface Continente {
  terreno: Terreno;
  /** nas camadas 'caminhos' (rios) e 'lugares' (ícones e nomes) */
  itens: (ItemMapa & { gerado: true })[];
}

const indice = (id: string) => TERRENOS.findIndex((t) => t.id === id);

/** números de 0 a 1, sempre os mesmos para a mesma semente (mulberry32) */
function sorteador(semente: number) {
  let a = semente >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ruído suave em camadas, de 0 a 1 */
function ruido(semente: number, camadas = 5) {
  const ponto = (x: number, y: number) => {
    const n = Math.imul(Math.imul(x, 374761393) + Math.imul(y, 668265263) + semente, 1274126177);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  };
  const suave = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = ponto(xi, yi), b = ponto(xi + 1, yi), c = ponto(xi, yi + 1), d = ponto(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x: number, y: number) => {
    let soma = 0, peso = 1, total = 0, f = 1;
    for (let k = 0; k < camadas; k++) {
      soma += suave(x * f + k * 17.3, y * f + k * 9.1) * peso;
      total += peso;
      peso *= 0.52;
      f *= 2.03;
    }
    return soma / total;
  };
}

/** as manchas ligadas de células em que `vale`, da maior para a menor */
function manchas(colunas: number, linhas: number, vale: (i: number) => boolean): number[][] {
  const visto = new Uint8Array(colunas * linhas);
  const r: number[][] = [];
  for (let s = 0; s < visto.length; s++) {
    if (visto[s] || !vale(s)) continue;
    const m = [s];
    visto[s] = 1;
    for (let k = 0; k < m.length; k++) {
      const i = m[k], x = i % colunas;
      for (const j of [x > 0 ? i - 1 : -1, x < colunas - 1 ? i + 1 : -1, i - colunas, i + colunas]) {
        if (j >= 0 && j < visto.length && !visto[j] && vale(j)) {
          visto[j] = 1;
          m.push(j);
        }
      }
    }
    r.push(m);
  }
  return r.sort((a, b) => b.length - a.length);
}

/** a quantas células cada uma está da água (0 na própria água) */
function ateAAgua(colunas: number, linhas: number, agua: (i: number) => boolean): Uint16Array {
  const d = new Uint16Array(colunas * linhas).fill(65535);
  const fila: number[] = [];
  for (let i = 0; i < d.length; i++) {
    if (agua(i)) {
      d[i] = 0;
      fila.push(i);
    }
  }
  for (let k = 0; k < fila.length; k++) {
    const i = fila[k], x = i % colunas;
    for (const j of [x > 0 ? i - 1 : -1, x < colunas - 1 ? i + 1 : -1, i - colunas, i + colunas]) {
      if (j >= 0 && j < d.length && d[j] > d[i] + 1) {
        d[j] = d[i] + 1;
        fila.push(j);
      }
    }
  }
  return d;
}

const INICIOS = ['Al', 'Bar', 'Cor', 'Dra', 'El', 'Fal', 'Gar', 'Hel', 'Is', 'Kal', 'Lor', 'Mor', 'Nor', 'Or', 'Pel', 'Sal', 'Tal', 'Val', 'Zar', 'Er', 'Aur', 'Vel', 'Thar', 'Ker'];
const MEIOS_DE_NOME = ['a', 'e', 'i', 'o', 'an', 'en', 'or', 'ar', 'il', 'un', 'ad', 'em'];
const FINS_DE_TERRA = ['dor', 'ia', 'gard', 'mar', 'ren', 'thas', 'vale', 'dra', 'ria', 'on', 'eth', 'ar'];
const FINS_DE_CIDADE = ['burgo', 'ton', 'ópolis', 'porto', 'vau', 'forte', 'mont', 'vila', 'ra', 'lis', 'den', 'quer'];

function nomeador(r: () => number) {
  const usados = new Set<string>();
  const um = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  return (fins: 'terra' | 'cidade'): string => {
    for (;;) {
      let n = um(INICIOS) + um(MEIOS_DE_NOME) + um(fins === 'terra' ? FINS_DE_TERRA : FINS_DE_CIDADE);
      // nada de vogal dobrada nem letra três vezes
      n = n.replace(/([aeiou])[aeiouó]/gi, '$1');
      if (!usados.has(n) && n.length >= 4) {
        usados.add(n);
        return n;
      }
    }
  };
}

export function gerarContinente(largura: number, altura: number, o: OpcoesDoGerador): Continente {
  const celula = CELULA;
  const colunas = Math.ceil(largura / celula), linhas = Math.ceil(altura / celula), n = colunas * linhas;
  const r = sorteador(o.semente);
  const terraPedida = OPCOES_DE_TERRA.find((x) => x.id === o.terra)!.fracao;
  const clima = OPCOES_DE_CLIMA.find((x) => x.id === o.clima)!;
  const ilhas = OPCOES_DE_ILHAS.find((x) => x.id === o.ilhas)!.quantas;
  const forma = ruido(o.semente, 6), torce = ruido(o.semente + 11, 3), umidade = ruido(o.semente + 23, 4), serra = ruido(o.semente + 37, 4), miudo = ruido(o.semente + 53, 3);
  const lado = Math.max(colunas, linhas);

  // ---- o relevo: um corpo principal perto do meio, ilhas em volta, e a beira do mapa sempre no mar ----
  const cx = 0.42 + r() * 0.16, cy = 0.42 + r() * 0.16;
  const rx = 0.3 + terraPedida * 0.34, ry = 0.28 + terraPedida * 0.34;
  const bossas = Array.from({ length: ilhas }, () => {
    const a = r() * Math.PI * 2, d = 0.95 + r() * 0.55;
    return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, raio: 0.018 + r() * 0.035 };
  });
  const e = new Float32Array(n);
  for (let y = 0; y < linhas; y++) {
    for (let x = 0; x < colunas; x++) {
      const u = (x + 0.5) / colunas, v = (y + 0.5) / linhas, px = (x / lado) * 5, py = (y / lado) * 5;
      // a costa torcida: o mesmo ruído lido um pouco fora do lugar
      const qx = px + (torce(px * 1.3, py * 1.3) - 0.5) * 1.8, qy = py + (torce(px * 1.3 + 40, py * 1.3 + 40) - 0.5) * 1.8;
      const d = Math.hypot((u - cx) / rx, (v - cy) / ry);
      let h = (forma(qx, qy) - 0.5) * 1.5 + 0.62 * (1 - Math.min(1.6, d));
      for (const b of bossas) {
        const q = Math.hypot(u - b.x, (v - b.y) * (linhas / colunas)) / b.raio;
        if (q < 2.2) h = Math.max(h, 0.5 * Math.exp(-q * q) + (miudo(px * 6, py * 6) - 0.5) * 0.5 - 0.02);
      }
      const beira = Math.min(u, 1 - u, v, 1 - v);
      if (beira < 0.07) h -= (1 - beira / 0.07) * 1.2;
      e[y * colunas + x] = h;
    }
  }
  // o nível do mar é o que dá a quantidade de terra pedida
  const ordenado = Float32Array.from(e).sort();
  const nivel = ordenado[Math.min(n - 1, Math.floor(n * (1 - terraPedida)))];
  const terra = new Uint8Array(n);
  for (let i = 0; i < n; i++) terra[i] = e[i] > nivel ? 1 : 0;
  // farelo de uma ou duas células não é ilha
  const pedacos = manchas(colunas, linhas, (i) => !!terra[i]);
  const total = pedacos.reduce((s, m) => s + m.length, 0);
  for (const [k, m] of pedacos.entries()) if (k && (m.length < 7 || (!ilhas && m.length < total * 0.2))) for (const i of m) terra[i] = 0;

  // ---- biomas ----
  const costa = ateAAgua(colunas, linhas, (i) => !terra[i]);
  const tipos = new Uint8Array(n), alturas = new Uint8Array(n);
  for (let y = 0; y < linhas; y++) {
    for (let x = 0; x < colunas; x++) {
      const i = y * colunas + x;
      if (!terra[i]) continue;
      const px = (x / lado) * 5, py = (y / lado) * 5;
      // cristas: onde o ruído passa pelo meio
      const crista = 1 - Math.abs(serra(px * 1.15, py * 1.15) * 2 - 1);
      const dentro = Math.min(1, costa[i] / 10);
      const alto = crista * (0.55 + 0.45 * dentro);
      const calor = clima.calor + ((y + 0.5) / linhas - 0.5) * 0.55 + (miudo(px * 3, py * 3) - 0.5) * 0.14;
      const agua = umidade(px * 1.6, py * 1.6) + clima.agua + (costa[i] < 3 ? 0.04 : 0) + (miudo(px * 5 + 9, py * 5) - 0.5) * 0.12;
      let t: string;
      if (alto > 0.9 && costa[i] > 3) t = calor < 0.34 ? 'montanha-nevada' : 'montanha';
      else if (alto > 0.83 && costa[i] > 2) t = 'colinas';
      else if (calor < 0.16) t = agua > 0.52 ? 'neve' : 'gelo';
      else if (calor < 0.3) t = agua > 0.54 ? 'floresta' : agua > 0.42 ? 'neve' : 'tundra';
      else if (calor > 0.66 && agua < 0.34) t = o.clima === 'arido' && agua < 0.16 && miudo(px * 2 + 3, py * 2) > 0.56 ? 'canion' : 'deserto';
      else if (calor > 0.62 && agua < 0.46) t = 'savana';
      else if (calor > 0.62 && agua > 0.57) t = 'selva';
      else if (agua > 0.64 && costa[i] <= 3 && miudo(px * 4, py * 4 + 7) > 0.55) t = 'pantano';
      else if (agua > 0.54) t = 'floresta';
      else if (agua < 0.34) t = 'terra';
      else t = 'campo';
      const k = indice(t);
      tipos[i] = k;
      // a altura sobe para o interior, para os rios acharem o caminho do mar
      alturas[i] = Math.max(1, Math.min(255, Math.round(TERRENOS[k].altura * 0.7 + Math.min(40, costa[i] * 2.4) + Math.max(0, e[i] - nivel) * 40)));
    }
  }

  const itens: Continente['itens'] = [];
  const escala = Math.max(0.6, Math.min(2.4, Math.max(largura, altura) / 2048));
  const meio = (i: number): [number, number] => [Math.round(((i % colunas) + 0.5) * celula), Math.round((Math.floor(i / colunas) + 0.5) * celula)];
  const postos: [number, number][] = [];
  const longe = (x: number, y: number, d: number) => postos.every(([a, b]) => Math.hypot(a - x, b - y) > d);

  // ---- rios: nascem longe do mar, de preferência na serra ----
  const quantosRios = terra.some((v) => v) ? Math.max(2, Math.min(9, Math.round(total / 1100))) : 0;
  const nascentes = [...tipos.keys()]
    .filter((i) => terra[i] && costa[i] > 5)
    .map((i) => ({ i, peso: costa[i] + (tipos[i] === indice('montanha') || tipos[i] === indice('montanha-nevada') ? 14 : 0) + r() * 12 }))
    .sort((a, b) => b.peso - a.peso);
  const fontes: [number, number][] = [];
  const rios: number[][] = [];
  for (const { i } of nascentes) {
    if (rios.length >= quantosRios) break;
    const [x, y] = meio(i);
    if (fontes.some(([a, b]) => Math.hypot(a - x, b - y) < 210 * escala)) continue;
    fontes.push([x, y]);
    const pontos = rioQueDesce(tipos, alturas, colunas, linhas, celula, x, y, ehAgua);
    if (!pontos || pontos.length < 6) continue;
    rios.push(pontos);
    itens.push({ id: novoId(), camada: 'caminhos', tipo: 'rio', pontos, largura: Math.round((10 + r() * 7) * escala), gerado: true });
  }

  // ---- nomes e cidades de exemplo ----
  const nome = nomeador(r);
  const escrever = (texto: string, x: number, y: number, tamanho: number, estilo: 'cidade' | 'reino' | 'agua') =>
    itens.push({ id: novoId(), camada: 'lugares', tipo: 'nome', x: Math.round(x), y: Math.round(y), texto, tamanho: Math.round(tamanho * escala), estilo, gerado: true });
  const principal = manchas(colunas, linhas, (i) => !!terra[i])[0] ?? [];
  if (principal.length > 30) {
    // o nome do continente vai na célula mais longe do mar, puxando para o meio dele
    const mx = principal.reduce((s, i) => s + (i % colunas), 0) / principal.length, my = principal.reduce((s, i) => s + Math.floor(i / colunas), 0) / principal.length;
    let melhor = principal[0], nota = -Infinity;
    for (const i of principal) {
      const v = Math.min(costa[i], 14) * 3 - Math.hypot((i % colunas) - mx, Math.floor(i / colunas) - my);
      if (v > nota) [melhor, nota] = [i, v];
    }
    const [x, y] = meio(melhor);
    escrever(nome('terra'), x, y, 58, 'reino');
    postos.push([x, y]);
  }
  const porCidade = (simbolo: 'castelo' | 'cidade' | 'vila', tamanho: number, i: number) => {
    const [x, y] = meio(i);
    itens.push({ id: novoId(), camada: 'lugares', tipo: 'simbolo', simbolo, x, y, tamanho: Math.round(tamanho * escala), gerado: true });
    escrever(nome('cidade'), x, y + tamanho * escala * 0.62, simbolo === 'vila' ? 24 : 30, 'cidade');
    postos.push([x, y]);
  };
  const plano = (i: number) => terra[i] && ['campo', 'terra', 'floresta', 'savana', 'colinas', 'tundra', 'neve'].includes(TERRENOS[tipos[i]].id);
  const beiraDeRio = (i: number) => {
    const [x, y] = meio(i);
    return rios.some((p) => p.some((v, k) => !(k % 2) && Math.hypot(v - x, p[k + 1] - y) < 50));
  };
  // a capital: no continente, a um passo do interior, de preferência num rio
  const candidatas = [...tipos.keys()].filter((i) => plano(i) && costa[i] >= 2).map((i) => ({ i, peso: (beiraDeRio(i) ? 2 : 0) + (costa[i] < 5 ? 0.7 : 0) + r() }));
  candidatas.sort((a, b) => b.peso - a.peso);
  const noPrincipal = new Set(principal);
  const capital = candidatas.find(({ i }) => noPrincipal.has(i) && costa[i] >= 4 && longe(...meio(i), 150 * escala));
  if (capital) porCidade('castelo', 84, capital.i);
  const quantas = Math.max(3, Math.min(8, Math.round(total / 1500)));
  let feitas = 0;
  for (const { i } of candidatas) {
    if (feitas >= quantas) break;
    const [x, y] = meio(i);
    if (!longe(x, y, 230 * escala) || y > altura - 80 * escala) continue;
    porCidade(feitas % 3 === 2 ? 'vila' : 'cidade', feitas % 3 === 2 ? 56 : 64, i);
    feitas++;
  }
  // o mar: na água mais longe da terra, sem encostar na beira
  const doMar = ateAAgua(colunas, linhas, (i) => !!terra[i]);
  let mar = -1;
  for (let i = 0; i < n; i++) {
    const x = i % colunas, y = Math.floor(i / colunas);
    if (terra[i] || x < colunas * 0.14 || x > colunas * 0.86 || y < linhas * 0.1 || y > linhas * 0.9) continue;
    if (mar < 0 || doMar[i] > doMar[mar]) mar = i;
  }
  if (mar >= 0 && doMar[mar] > 5) escrever(`Mar de ${nome('terra')}`, ...meio(mar), 40, 'agua');

  return { terreno: { colunas, linhas, celula, tipos: paraBase64(tipos), altura: paraBase64(alturas) }, itens };
}
