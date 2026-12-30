// O que cobre cada ambiente: árvores, picos, dunas, capim... Mesma caixa e mesma luz dos ícones, com traço mais leve,
// porque aparecem aos montes e não podem brigar com os ícones que a pessoa põe.
import { Desenho, eli, pol, ret, traco } from './formas';

type F = (d: Desenho) => void;

const copa = (raio: number, x = 0, y = 24): F => (d) => {
  d.p(eli(x + 8, y + 4, raio * 0.95, raio * 0.34), 'sombra', false);
  d.p(ret(x - 3, y - 12, 6, 16), 'tronco', 'tinta', 2);
  d.p(`M${x - raio} ${y - raio * 0.9}c${-raio * 0.1} ${-raio * 0.75} ${raio * 0.45} ${-raio * 1.05} ${raio * 0.85} ${-raio * 0.85}c${raio * 0.35} ${-raio * 0.45} ${raio * 1.15} ${-raio * 0.15} ${raio * 0.95} ${raio * 0.3}c${raio * 0.45} ${raio * 0.15} ${raio * 0.45} ${raio * 0.85} 0 ${raio * 1}c0 ${raio * 0.55} ${-raio * 0.75} ${raio * 0.7} ${-raio * 1} ${raio * 0.35}c${-raio * 0.45} ${raio * 0.35} ${-raio * 0.95} ${raio * 0.05} ${-raio * 0.8} ${-raio * 0.8}z`, 'folha', 'tinta', 2.4);
  d.p(`M${x + raio * 0.8} ${y - raio * 1.1}c${raio * 0.35} ${raio * 0.55} ${-raio * 0.2} ${raio * 1.1} ${-raio * 0.75} ${raio * 0.85}c${-raio * 0.4} ${raio * 0.3} ${-raio * 0.8} ${raio * 0.05} ${-raio * 0.75} ${-raio * 0.3}c${raio * 0.65} ${raio * 0.1} ${raio * 1.2} ${-raio * 0.15} ${raio * 1.5} ${-raio * 0.55}z`, 'folhaS', false);
  d.p(eli(x - raio * 0.3, y - raio * 1.35, raio * 0.34, raio * 0.24), 'folhaL', false);
};

const pinheiro = (h: number, w: number): F => (d) => {
  d.p(eli(8, 34, w * 0.5, 7), 'sombra', false);
  d.pinheiro(0, 34, h, w);
};

/** um dos cumes de uma montanha: perfil torto, face na sombra com hachura e, se alta, neve */
function cume(d: Desenho, cx: number, chao: number, w: number, h: number, neve: boolean, semente: number, gelado = false) {
  let s = semente;
  const j = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280 - 0.5;
  };
  const m = w / 2;
  const sx = cx + j() * w * 0.16, sy = chao - h;
  const lado = (bx: number) => {
    const p: [number, number][] = [];
    for (const t of [0.24, 0.5, 0.76]) p.push([bx + (sx - bx) * t + j() * w * 0.07, chao + (sy - chao) * t * (0.88 + j() * 0.22)]);
    return p;
  };
  const esq: [number, number][] = [[cx - m, chao], ...lado(cx - m), [sx, sy]];
  const dir: [number, number][] = [[sx, sy], ...lado(cx + m).reverse(), [cx + m, chao]];
  const liga = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
  const perfil = `M${liga(esq)} L${liga(dir.slice(1))}`;
  d.p(`${perfil} Q${cx} ${chao + h * 0.14} ${cx - m} ${chao}z`, gelado ? 'ardosia' : 'rocha', false);
  // a aresta que separa a face clara da face na sombra desce em zigue-zague
  const aresta: [number, number][] = [[sx + w * 0.07, sy + h * 0.33], [sx - w * 0.01, sy + h * 0.55], [sx + w * 0.11, sy + h * 0.78], [sx + w * 0.07, chao + h * 0.07]];
  d.p(`M${liga(dir)} Q${cx + m * 0.55} ${chao + h * 0.09} ${liga([aresta[3], aresta[2], aresta[1], aresta[0]])}z`, gelado ? 'ardosiaS' : 'rochaS', false);
  let hachura = '';
  for (let k = 0; k < 4; k++) {
    const t = 0.22 + k * 0.17;
    const x = sx + (cx + m - sx) * t * 0.82, y = sy + h * (t + 0.12);
    hachura += `M${x.toFixed(1)} ${y.toFixed(1)}l${(-w * 0.07).toFixed(1)} ${(h * 0.14).toFixed(1)}`;
  }
  d.l(hachura, 'tinta', 1.5, 0.35);
  d.l(`M${(sx - w * 0.05).toFixed(1)} ${(sy + h * 0.2).toFixed(1)}l${(-w * 0.1).toFixed(1)} ${(h * 0.3).toFixed(1)}l${(-w * 0.02).toFixed(1)} ${(h * 0.16).toFixed(1)}`, gelado ? 'aguaL' : 'rochaL', 1.8, 0.75);
  if (neve) {
    const corta = (p: [number, number][], ate: number) => p.filter(([, y]) => y <= ate);
    // na serra gelada a neve desce quase até o pé
    const nivel = sy + h * (gelado ? 0.68 : 0.42);
    const e2 = corta(esq, nivel + h * 0.06), d2 = corta(dir, nivel);
    const ux = e2[0]?.[0] ?? sx, uy = e2[0]?.[1] ?? sy, vx = d2[d2.length - 1][0], vy = d2[d2.length - 1][1];
    const dentes = [[vx - w * 0.04, vy - h * 0.07], [sx + w * 0.09, nivel + h * 0.05], [sx + w * 0.02, nivel - h * 0.08], [sx - w * 0.05, nivel + h * 0.07], [sx - w * 0.1, nivel - h * 0.04], [ux + w * 0.02, uy + h * 0.02]] as [number, number][];
    d.p(`M${liga([...e2, ...d2.slice(1), ...dentes])}z`, 'neve', false);
    d.p(`M${liga([...d2, dentes[0], dentes[1], dentes[2], [sx + w * 0.06, sy + h * 0.26]])}z`, 'neveS', false);
  }
  d.l(perfil, 'tinta', 2.3, 0.85);
}

type Cume = [cx: number, chao: number, w: number, h: number];
const macico = (cumes: Cume[], neve: boolean, semente: number): F => (d) => {
  d.p(eli(10, 32, 46, 9), 'sombra', false);
  cumes.forEach(([cx, chao, w, h], k) => cume(d, cx, chao, w, h, neve && (k === cumes.length - 1 || h > 50), semente + k * 77));
};
const MACICOS: Cume[][] = [
  [[0, 33, 84, 66]],
  [[-20, 26, 52, 44], [10, 33, 74, 68]],
  [[22, 24, 50, 46], [-16, 31, 62, 56], [18, 34, 58, 38]],
  [[-4, 33, 96, 48]],
  [[18, 26, 56, 58], [-18, 33, 64, 46]],
  [[0, 33, 62, 74]],
];
const picos = (neve: boolean) => MACICOS.map((m, k) => macico(m, neve, 11 + k * 131 + (neve ? 5 : 0)));

/** a serra nevada: cumes mais agudos, rocha azulada e quase tudo branco (não é a Montanha com um boné) */
const PICOS_ALTOS: Cume[][] = [
  [[0, 33, 70, 78]],
  [[-18, 28, 44, 56], [10, 33, 62, 82]],
  [[20, 25, 42, 52], [-16, 31, 50, 70], [18, 34, 46, 46]],
  [[14, 27, 48, 70], [-18, 33, 56, 58]],
];
const picosAltos = PICOS_ALTOS.map((cumes, k): F => (d) => {
  d.p(eli(10, 32, 42, 8), 'sombra', false);
  cumes.forEach(([cx, chao, w, h], n) => cume(d, cx, chao, w, h, true, 41 + k * 131 + n * 77, true));
});

/** campo de gelo deitado, largo e baixo, com as fendas atravessadas e a neve nas bordas */
const geleira = (vira: number): F => (d) => {
  const x = (v: number) => v * vira;
  d.p(`M${x(-48)} 14C${x(-40)} 4 ${x(-24)} 8 ${x(-14)} 0C${x(-2)} -10 ${x(14)} -2 ${x(26)} -8C${x(40)} -12 ${x(46)} 0 ${x(48)} 8C${x(40)} 16 ${x(24)} 14 ${x(16)} 22C${x(2)} 30 ${x(-12)} 20 ${x(-28)} 24C${x(-42)} 28 ${x(-50)} 20 ${x(-48)} 14z`, 'aguaL', 'neve', 3.4, 0.95);
  d.l(`M${x(-30)} 8l${x(9)} 6 ${x(-3)} 9M${x(-10)} 2l${x(7)} 9 ${x(10)} 3 ${x(-1)} 9M${x(14)} -3l${x(4)} 10 ${x(11)} 3M${x(33)} -6l${x(-3)} 9 ${x(9)} 7`, 'agua', 2.8);
  d.l(`M${x(-26)} 9l${x(9)} 6M${x(-6)} 2l${x(7)} 8 ${x(10)} 3M${x(18)} -3l${x(4)} 9`, 'branco', 1.8);
};

/** banco de névoa: deixa ver o que está atrás */
const neblina = (vira: number): F => (d) => {
  for (const [x, y, rx, ry, a] of [[0, 14, 46, 10, 0.34], [-18, 8, 24, 10, 0.3], [16, 6, 22, 11, 0.3], [4, 18, 34, 7, 0.28]]) d.p(eli(x * vira, y, rx, ry), 'branco', false, undefined, a);
  d.l(`M${-40 * vira} 22q${18 * vira} -6 ${34 * vira} 0t${36 * vira} -2`, 'branco', 3, 0.5);
};

// a terra dos dragões: rocha queimada, ossadas gigantes, ninhos, covas com tesouro e fumaça
const rochaQueimada = (v: number): F => (d) => {
  d.p(eli(8, 30, 34, 8), 'sombra', false);
  const pontas = v ? [[-16, 40, 24], [8, 62, 30], [24, 30, 20]] : [[-20, 30, 22], [-4, 54, 28], [18, 44, 30]];
  for (const [x, h, w] of pontas) {
    d.p(pol(x - w / 2, 30, x - w * 0.22, 30 - h * 0.55, x - w * 0.04, 30 - h * 0.52, x + w * 0.1, 30 - h, x + w * 0.26, 30 - h * 0.5, x + w / 2, 30), 'ferroS', 'tinta', 2.2);
    d.p(pol(x + w * 0.1, 30 - h, x + w * 0.26, 30 - h * 0.5, x + w / 2, 30, x + w * 0.04, 30), 'escuro', false);
    d.l(traco(x - w * 0.2, 30 - h * 0.46, x - w * 0.08, 30 - h * 0.2, x - w * 0.16, 27), 'fogo', 1.8);
  }
};

const ossoGrosso = (d: Desenho, c: string, w: number) => d.l(c, 'tinta', w + 3).l(c, 'osso', w);
/** a caixa do peito de um bicho enorme: costelas em arco saindo do chão, a espinha por cima e a cauda */
export const ossadaDeDragao: F = (d) => {
  d.p(eli(4, 26, 46, 9), 'sombra', false);
  for (const x of [-16, -1, 14]) d.l(`M${x + 6} -16C${x + 20} -10 ${x + 22} 8 ${x + 14} 20`, 'tinta', 7).l(`M${x + 6} -16C${x + 20} -10 ${x + 22} 8 ${x + 14} 20`, 'ossoS', 4);
  for (const [x, h] of [[-20, 1], [-5, 1.08], [10, 0.96], [24, 0.74]]) ossoGrosso(d, `M${x} -16C${x - 18 * h} ${-12} ${x - 20 * h} ${-16 + 38 * h} ${x - 8 * h} ${-16 + 46 * h}`, 5.4);
  ossoGrosso(d, 'M-30-12C-16-22 14-22 30-12S44 8 50 24', 6.6);
  for (const [x, y] of [[-20, -18], [-5, -20], [10, -20], [24, -16]]) d.p(pol(x - 4, y + 1, x, y - 9, x + 3, y + 1), 'osso', 'tinta', 2);
  d.p('M-30-16c-6-6-14-6-18 0l-2 10 10-1 8 3 4-4z', 'osso', 'tinta', 2.2).p(eli(-40, -13, 3), 'escuro', false);
};
export const cranioDeDragao: F = (d) => {
  d.p(eli(6, 28, 44, 9), 'sombra', false);
  ossoGrosso(d, 'M16-14C24-34 40-40 46-36M2-16C6-38 18-46 28-46', 4.4);
  d.p('M-46 18C-40 4-24 0-12-6C-4-22 20-24 28-10C36 2 34 16 22 20L8 18 2 26H-30C-42 26-48 24-46 18z', 'osso', 'tinta', 2.6);
  d.p('M28-10C36 2 34 16 22 20L8 18 2 26H-12C10 16 26 6 28-10z', 'ossoS', false);
  d.p('M4-6c6-7 16-5 16 3s-10 11-14 7z', 'escuro', 'tinta', 1.6).p(eli(-34, 12, 3.4, 2.4), 'escuro', false);
  d.p(pol(-40, 25, -37, 34, -33, 26, -28, 34, -25, 26, -20, 33, -17, 26, -12, 32, -9, 26), 'osso', 'tinta', 1.8);
};

export const ninhoDeDragao = (ovos: number): F => (d) => {
  d.p(eli(6, 20, 46, 17), 'sombra', false);
  d.p(eli(0, 12, 42, 20), 'madeiraS', 'tinta', 2.6).p(eli(0, 8, 30, 13), 'escuro', false);
  const lugares: [number, number][] = ovos > 2 ? [[-13, 3], [13, 4], [0, 8]] : [[-9, 5], [11, 7]];
  for (const [x, y] of lugares) {
    d.p(`M${x - 9} ${y}c0-9 4-19 9-19s9 10 9 19c0 6-4 9-9 9s-9-3-9-9z`, 'vela', 'tinta', 2);
    d.p(`M${x} ${y - 19}c5 0 9 10 9 19c0 6-4 9-9 9c4-4 5-8 4-13c0-6-2-11-4-15z`, 'velaS', false);
    d.p(eli(x - 3, y - 6, 2, 2.6), 'sangue', false).p(eli(x + 3, y + 1, 1.6), 'sangue', false).p(eli(x - 1, y + 3, 1.2), 'sangue', false);
  }
  d.l('M-42 12c10 14 30 18 50 15s30-9 34-17M-36 22l22-8M10 24l26-14M-24 28l30-6M-40 6l14 14', 'tinta', 4.6);
  d.l('M-42 12c10 14 30 18 50 15s30-9 34-17M-36 22l22-8M10 24l26-14M-24 28l30-6M-40 6l14 14', 'madeira', 2.6);
};

const covaDoTesouro: F = (d) => {
  d.p('M-44 14C-46-4-18-14 6-10C30-14 48 0 44 16C38 30 12 32-8 30C-28 32-42 28-44 14z', 'ferroS', 'tinta', 2.4);
  d.p('M-34 13C-34 0-14-7 6-4C24-7 37 2 34 14C28 24 10 25-6 23C-22 25-32 21-34 13z', 'escuro', false);
  d.p('M-30 18C-22 4-12-8 0-6C14-6 24 6 30 18C16 26-16 26-30 18z', 'ouro', 'tinta', 2);
  d.p('M0-6C14-6 24 6 30 18C20 22 10 23 2 23C12 12 10 2 0-6z', 'ouroS', false);
  for (const [x, y] of [[-16, 12], [-4, 4], [8, 16], [-24, 20], [18, 12], [2, 20]]) d.p(eli(x, y, 4.4, 2.8), 'ouro', 'ouroS', 1.6);
  d.p(pol(-10, 6, -6, 1, -2, 6, -6, 11), 'vermelho', 'tinta', 1.4).p(pol(12, 8, 16, 3, 20, 8, 16, 13), 'magiaL', 'tinta', 1.4);
  d.parte({ t: 'brilho', x: -12, y: 9, r: 8 }).parte({ t: 'brilho', x: 14, y: 3, r: 5 });
};

const fumarola: F = (d) => {
  d.p(eli(0, 24, 30, 9), 'escuro', false, undefined, 0.8);
  d.l('M-34 30l16-8 10 4 12-8 10 6 22-6M-4 18l4-8', 'fogo', 4).l('M-18 22l10 4 12-8 10 6', 'fogoL', 1.8);
  for (const [x, y, r, a] of [[0, 6, 9, 0.6], [8, -8, 12, 0.48], [0, -24, 14, 0.34], [12, -38, 13, 0.22]]) d.p(eli(x, y, r, r * 0.86), 'ferro', false, undefined, a);
  d.parte({ t: 'brilho', x: -2, y: 22, r: 5 });
};

const morro = (w: number, h: number, arvores = 0): F => (d) => {
  const y = 24;
  const perfil = `M${-w / 2} ${y}C${-w * 0.3} ${y - h * 0.4} ${-w * 0.2} ${y - h * 1.1} ${-w * 0.02} ${y - h * 1.1}C${w * 0.2} ${y - h * 1.1} ${w * 0.28} ${y - h * 0.4} ${w / 2} ${y}`;
  d.p(`${perfil}Q0 ${y + 9} ${-w / 2} ${y}z`, 'grama', false, undefined, 0.95);
  d.p(`M${-w * 0.02} ${y - h * 1.1}C${w * 0.2} ${y - h * 1.1} ${w * 0.28} ${y - h * 0.4} ${w / 2} ${y}Q${w * 0.32} ${y + 4} ${w * 0.12} ${y + 4}C${w * 0.24} ${y - h * 0.3} ${w * 0.14} ${y - h * 0.8} ${-w * 0.02} ${y - h * 1.1}z`, 'gramaS', false, undefined, 0.8);
  d.l(`M${w * 0.2} ${y - h * 0.58}l${-w * 0.04} ${h * 0.22}M${w * 0.29} ${y - h * 0.35}l${-w * 0.05} ${h * 0.22}M${w * 0.11} ${y - h * 0.82}l${-w * 0.03} ${h * 0.2}`, 'tinta', 1.5, 0.3);
  d.l(perfil, 'tinta', 2, 0.65);
  for (let k = 0; k < arvores; k++) d.arvore(-w * 0.26 + k * w * 0.16, y - h * (k % 2 ? 0.45 : 0.25), 7);
};
const doisMorros: F = (d) => {
  const um = new Desenho(), outro = new Desenho();
  morro(62, 36)(um);
  morro(56, 24)(outro);
  d.camadas.push(...um.camadas.map((c) => ({ ...c, dx: 16, dy: -8 })), ...outro.camadas.map((c) => ({ ...c, dx: -18, dy: 4 })));
};

const capim = (folha: 'folhaS' | 'gramaS' | 'palhaS', flores = 0): F => (d) => {
  d.l('M-22 16q-2-12-8-18M-20 16q0-14 2-22M-16 16q2-10 8-16M12 26q-2-10-7-14M15 26q1-12 3-18M18 26q2-8 8-12', folha, 4);
  if (flores) for (const [x, y] of flores > 1 ? [[24, -4], [-4, 28], [4, -8]] : [[24, -4], [-4, 28]]) d.p(eli(x, y, 4.6), flores > 1 ? 'vermelho' : 'branco', false).p(eli(x, y, 1.8), 'ouro', false);
};

const moita: F = (d) => {
  d.p(eli(5, 24, 30, 8), 'sombra', false);
  d.p('M-28 24c-8-14 6-24 14-18c2-14 24-14 26 0c10-6 22 6 14 18q-27 8-54 0z', 'folha', 'tinta', 2.6).p('M12 6c10-6 22 6 14 18q-10 4-22 4c14-6 14-16 8-22z', 'folhaS', false);
};

const pedrinhas = (claro: boolean): F => (d) => {
  const f = claro ? 'rochaL' : 'rocha';
  d.p('M-24 18l4-12 11-5 11 6 4 11z', f, 'tinta', 2.6).p('M-9 1l11 6 4 11h-12z', 'rochaS', false);
  d.p('M8 26l3-8 9-3 8 11z', f, 'tinta', 2.4);
};

/** duna em meia-lua: barlavento claro, face de dentro na sombra */
const duna = (w: number, h: number): F => (d) => {
  const t = 18 - h, px = w * 0.08;
  d.p(`M${-w / 2} 18C${-w * 0.24} 14 ${-w * 0.14} ${t} ${px} ${t}C${-w * 0.02} ${t + h * 0.45} ${w * 0.14} 16 ${-w * 0.06} 23Q${-w * 0.3} 25 ${-w / 2} 18z`, 'areia', false);
  d.p(`M${px} ${t}C${w * 0.28} ${t} ${w * 0.28} 14 ${w / 2} 20Q${w * 0.2} 27 ${-w * 0.06} 23C${w * 0.14} 16 ${-w * 0.02} ${t + h * 0.45} ${px} ${t}z`, 'areiaS', false);
  d.l(`M${-w / 2} 18C${-w * 0.24} 14 ${-w * 0.14} ${t} ${px} ${t}C${-w * 0.02} ${t + h * 0.45} ${w * 0.14} 16 ${-w * 0.06} 23`, 'tinta', 1.8, 0.45);
  d.l(`M${px} ${t}C${w * 0.28} ${t} ${w * 0.28} 14 ${w / 2} 20`, 'tinta', 1.4, 0.25);
  d.l(`M${-w * 0.36} 29q${w * 0.16} -5 ${w * 0.32} 0M${w * 0.04} 34q${w * 0.12} -4 ${w * 0.24} 0`, 'areiaS', 2.2, 0.8);
};

const cacto: F = (d) => {
  d.p(eli(8, 33, 22, 6), 'sombra', false);
  d.l('M0 32V-30M0 6h-16v-18M0 16h16v-22', 'tinta', 13).l('M0 31V-29M0 6h-16v-17M0 16h16v-21', 'folha', 8.4).l('M2.4 28V-26', 'folhaS', 2.6);
};

/** neve soprada: uma crista suave com a sombra azulada atrás */
const monte = (w: number, h: number): F => (d) => {
  d.p(`M${-w / 2} 14C${-w * 0.2} ${14 - h} ${w * 0.14} ${14 - h} ${w * 0.24} ${10 - h * 0.5}C${w * 0.34} 8 ${w * 0.42} 12 ${w / 2} 16C${w * 0.2} 10 0 10 ${-w / 2} 14z`, 'neve', false);
  d.p(`M${w * 0.02} ${14 - h * 0.93}C${w * 0.14} ${14 - h * 0.9} ${w * 0.24} ${10 - h * 0.5} ${w * 0.24} ${10 - h * 0.5}C${w * 0.34} 8 ${w * 0.42} 12 ${w / 2} 16C${w * 0.28} 18 ${w * 0.14} 16 ${w * 0.06} 12C${w * 0.18} 4 ${w * 0.14} ${4 - h * 0.3} ${w * 0.02} ${14 - h * 0.93}z`, 'neveS', false);
  d.l(`M${-w / 2} 14C${-w * 0.2} ${14 - h} ${w * 0.14} ${14 - h} ${w * 0.24} ${10 - h * 0.5}`, 'neveS', 3);
  d.l(`M${-w * 0.2} 24q${w * 0.16} -4 ${w * 0.34} 0`, 'neveS', 2.6, 0.8);
};
const rochaNevada: F = (d) => {
  d.p(eli(6, 26, 30, 7), 'sombra', false);
  d.p('M-26 26l8-22 14-12 12 8 8-4 14 30q-28 6-56 0z', 'rocha', 'tinta', 2.4).p('M-4-8l12 8 8-4 14 30H8L2 8z', 'rochaS', false);
  d.p('M-18 4l14-12 12 8 8-4 7 14-10-2-6 6-8-8-8 6z', 'neve', 'tinta', 1.4);
};

const pinheiroNevado: F = (d) => {
  d.p(eli(8, 34, 22, 6), 'sombra', false);
  d.pinheiro(0, 34, 66, 40);
  d.p('M0-32l-10 16 7-3 4 4 5-5 5 3zM-14-4l-6 9 9-3 5 3 6-4 6 4 8-2-5-7-9 2-7-3z', 'neve', false);
};

const junco: F = (d) => {
  d.p(eli(0, 26, 34, 10), 'agua', false, undefined, 0.75).p(eli(-6, 24, 14, 3.4), 'aguaL', false, undefined, 0.7);
  d.l('M-20 26q-1-22-6-34M-16 26q2-26 2-42M-10 26q4-18 12-30M16 30q-1-18-4-28M20 30q3-16 10-26', 'folhaS', 3.6);
  d.p(ret(-18, -22, 5, 14), 'madeiraS', false).p(ret(-30, -12, 5, 12), 'madeiraS', false).p(ret(26, -2, 5, 11), 'madeiraS', false);
};
const poca: F = (d) => {
  d.p('M-38 8q4-14 24-12t30-2q24 4 20 16t-30 14q-20 2-28-4q-18 0-16-12z', 'gramaS', false).p('M-30 8q4-9 18-8t24-1q18 3 15 11t-23 9q-16 1-22-3q-13 0-12-8z', 'agua', false, undefined, 0.85);
  d.l('M-16 8q8-3 16 0M4 16q6-3 12 0', 'aguaL', 2.6).p(eli(14, 6, 5, 3), 'folhaL', false).p(eli(-12, 14, 4, 2.4), 'folha', false);
};
const troncoSeco: F = (d) => {
  d.p(eli(6, 32, 18, 5), 'sombra', false);
  d.p('M-7 32q5-5 5-16l-2-12-13-10 2-3 12 8-2-18 3-9 3 1-2 9 4 15 9-8 1-9 3 1-1 10-9 10-1 9 9-3 3 3-13 7q0 14 9 17z', 'madeiraS', 'tinta', 2.2);
};

const selvaCopa: F = (d) => {
  d.p(eli(9, 30, 34, 11), 'sombra', false);
  d.p('M-36 4c-12-12 4-30 18-22c2-18 34-18 36 0c14-10 30 8 18 22c10 10-4 28-18 20c-4 12-30 12-36 0c-14 8-28-8-18-20z', 'pinho', 'tinta', 2.6);
  d.p('M18-18c14-10 30 8 18 22c10 10-4 28-18 20c-4 8-14 10-22 8c22-12 30-30 22-50z', 'pinhoS', false);
  d.p('M-22-8c4-10 14-12 20-8c-8 0-14 6-20 8zM-4-28c8-4 16-2 18 6c-6-4-12-4-18-6z', 'folhaL', false);
};
const palmeiraE: F = (d) => {
  d.p(eli(12, 32, 22, 6), 'sombra', false);
  d.palmeira(-4, 32, 56, 1);
};

const acacia: F = (d) => {
  d.p(eli(12, 30, 36, 8), 'sombra', false);
  d.p('M-4 30q4-18-2-26l-14-12 3-3 15 10 1-16h4l1 18 14-10 2 3-14 14q-2 10 2 22z', 'tronco', 'tinta', 1.8);
  d.p('M-42-14c-4-12 14-18 22-14c6-12 34-12 40 0c12-4 26 4 20 14q-40 8-82 0z', 'folha', 'tinta', 2.4).p('M20-28c12-4 26 4 20 14q-18 4-38 4c16-4 22-10 18-18z', 'folhaS', false).p('M-30-22q12-8 24-4q-12 0-24 4z', 'folhaL', false);
};

const racha = (c: string): F => (d) => {
  d.l(c, 'fogo', 8, 0.3);
  d.l(c, 'fogo', 3.6);
  d.l(c, 'fogoL', 1.4);
};
const RACHAS = ['M-40-8l16 9 12-3 9 13 18 0 25 12M-3 11l-7 15-13 6M24 11l6-17 12-7', 'M-30-30l8 20-4 14 14 12 2 18 14 10M-12 16l-18 6M-18 4l22-8 14-18', 'M-42 14l20-4 12-14 18 2 10-16 22-4M8-2l8 18 18 8'];
const pocoDeLava: F = (d) => {
  const c = 'M-38 6q-4-20 20-22q12-12 30-4q28-2 26 18q6 20-22 24q-18 10-34 2q-22 0-20-18z';
  d.p(c, 'escuro', 'tinta', 2.4).p('M-31 5q-2-13 17-15q10-9 24-2q22-1 19 12q3 13-18 16q-14 8-26 1q-16 0-16-12z', 'sangue', false).p('M-26 3q2-11 15-10q8-7 19-1q18 0 15 10q-3 10-16 10q-12 8-21 1q-13 0-12-10z', 'fogo', false);
  d.l('M-18 1q8-6 16-1t18-2M-8 11q7 3 14-2', 'fogoL', 4).l('M-30 6l10-3M22-6l8-2M4 18l4-7', 'escuro', 3.4);
  d.parte({ t: 'brilho', x: -12, y: -2, r: 8 });
};
const pedraNegra: F = (d) => {
  d.p(eli(6, 20, 30, 7), 'sombra', false);
  d.p('M-24 18l6-22 14-12 14 14 10 20z', 'escuro', 'tinta', 2.4).p('M-4-16l14 14 10 20H4z', 'tinta', false);
  d.l('M-18 6l9-6M-8 10l6 6', 'fogo', 2.4);
};
const queimada: F = (d) => {
  d.p(eli(6, 32, 18, 5), 'sombra', false);
  d.p('M-6 32q4-6 4-18l-3-12-14-8 2-3 13 6-3-16 2-10 3 1-1 10 5 14 9-10 1-9 3 1-1 11-10 12-1 9 10-4 2 3-13 8q0 14 8 16z', 'escuro', 'tinta', 2);
};

/** fendas no gelo: linhas retas que se quebram, com o reflexo claro ao lado */
const fenda = (c: string): F => (d) => {
  d.l(c, 'branco', 4.6, 0.9);
  d.l(c, 'agua', 2, 0.75);
};
const FENDAS = ['M-44 10l26-6 10-12 24 4 14-14M-8-8l-8-18M16-4l12 18 16 4', 'M-34-28l20 22-2 16 24 12 6 18M-16 10l-24 8M8 22l30-10', 'M-42-4l30 2 14 14 22-6 20 8M2 12l-10 20M24 6l8-24'];
const banquisa: F = (d) => {
  d.p('M-36 2l14-16 24 2 14-8 22 18-8 16-26 4-16 10-20-12z', 'aguaL', false, undefined, 0.55);
  d.p('M-30-2l13-12 22 2 13-7 17 14-8 12-22 3-14 8-17-9z', 'neve', false);
  d.p('M-30-2l13 11 17 9 14-8 22-3 8-12v8l-8 12-22 3-14 8-17-9-13-11z', 'neveS', 'agua', 1.6);
  d.l('M-30-2l13-12 22 2 13-7 17 14', 'agua', 1.6, 0.8);
};
const agulhas: F = (d) => {
  d.p(eli(6, 30, 30, 6), 'sombra', false);
  for (const [x, h, w] of [[-14, 34, 16], [14, 26, 14], [0, 52, 20]]) {
    d.p(pol(x - w / 2, 30, x - w * 0.25, 30 - h * 0.6, x + w * 0.08, 30 - h, x + w / 2, 30 - h * 0.45, x + w * 0.4, 30), 'aguaL', 'agua', 1.8);
    d.p(pol(x + w * 0.08, 30 - h, x + w / 2, 30 - h * 0.45, x + w * 0.4, 30, x + w * 0.04, 30), 'agua', false, undefined, 0.55);
    d.l(traco(x - w * 0.18, 30 - h * 0.5, x - w * 0.22, 24), 'branco', 2.6);
  }
};

/** garras de matéria vermelha saindo do chão */
const espinhos: F = (d) => {
  d.p(eli(6, 30, 36, 9), 'sombra', false);
  d.p('M-28 30c2-18-4-34-18-42c22 0 34 20 32 42zM-10 32c-6-30 2-52 22-62c-10 20 4 36 2 62zM18 32c0-20 8-34 28-38c-14 12-8 24-14 38z', 'sangue', 'tinta', 2.4);
  d.p('M-46-12c22 0 34 20 32 42h-6c0-20-8-32-26-42zM12-30c-10 20 4 36 2 62h-7c4-26-10-42 5-62zM46-6c-14 12-8 24-14 38h-6c6-14 4-28 20-38z', 'escuro', false);
  d.l('M-34-4q10 6 12 18M2-18q-8 14-5 28M36 0q-8 6-9 18', 'vermelho', 2.6);
};
const cristalRubro: F = (d) => {
  d.p(eli(4, 28, 28, 7), 'sombra', false);
  d.p(pol(-20, 28, -28, 2, -18, -14, -8, 4, -6, 28), 'vermelho', 'tinta', 2.4).p(pol(-8, 30, -12, -18, 2, -40, 14, -14, 10, 30), 'vermelho', 'tinta', 2.4).p(pol(2, -40, 14, -14, 10, 30, 2, 30), 'sangue', false).p(pol(10, 30, 18, 6, 30, -4, 24, 30), 'sangue', 'tinta', 2.2);
  d.l('M-5-16l5-16M-22 0l4-10', 'fogoL', 2.4, 0.8);
  d.parte({ t: 'brilho', x: -6, y: -20, r: 7 });
};
/** veias de matéria vermelha rachando o chão */
const veias: F = (d) => {
  const c = 'M-42 14l18-8 8-14 16 4 12-12 20 2M-16-8l-12-12M0-4l4 16 16 8 4 10M20-10l18 12';
  d.l(c, 'sangue', 5.4, 0.9).l(c, 'vermelho', 1.6);
};
const olhoRubro: F = (d) => {
  d.p(eli(0, 8, 30, 14), 'sangue', 'tinta', 2.4).p('M-22 8q22-18 44 0q-22 16-44 0z', 'escuro', false).p(eli(0, 8, 7, 8), 'fogo', false).p(ret(-1.6, 1, 3.2, 14), 'escuro', false);
  d.l('M-30 8l-14 6M30 8l14-8M-18-4l-8-12M18 20l8 12', 'sangue', 3.4);
};

const onda: F = (d) => {
  d.l('M-36 4q9-12 18 0q9-12 18 0M4 18q8-10 16 0q8-10 16 0', 'aguaL', 4.2);
};
const marola: F = (d) => {
  d.l('M-26 2q8-6 16 0t16 0M-4 16q7-5 14 0t14 0', 'aguaL', 3.6);
};

// o chão da cidade: pedras de calçamento, sulcos, fileiras plantadas e tufos de flor
const calcada = (v: number): F => (d) => {
  for (const [x, y, rx] of [[-26, -8, 13], [4, -12, 15], [28, 2, 12], [-12, 12, 16], [20, 20, 12]]) d.p(eli(x + v * 4, y - v * 3, rx, rx * 0.55), 'pedraL', 'pedraS', 2.4, 0.7);
};
const sulco = (v: number): F => (d) => {
  d.l(`M-34 ${6 + v * 8}q18-5 34 0t34-2`, 'terraS', 3.4, 0.45).p(eli(-8 + v * 14, -8, 4, 2.6), 'terraS', false, 0, 0.6).p(eli(18 - v * 10, 20, 3, 2), 'terraS', false, 0, 0.6);
};
const fileira = (v: number): F => (d) => {
  for (const y of [-30, 0, 30]) {
    d.l(`M-50 ${y}H50`, 'terraS', 9, 0.7);
    for (let x = -42; x <= 42; x += 17) d.p(eli(x + v * 4, y - 5, 7, 6), v ? 'folha' : 'palha', v ? 'folhaS' : 'palhaS', 2);
  }
};
const canteiro = (v: number): F => (d) => {
  d.p(eli(0, 12, 26, 12), 'folha', 'folhaS', 2.4);
  const cores = ['vermelho', 'branco', 'ouro', 'magiaL'] as const;
  for (let i = 0; i < 7; i++) d.p(eli(Math.cos(i * 2.4) * (6 + i * 2.4), 10 + Math.sin(i * 2.4) * (3 + i), 4.4), cores[(v + (i % 2)) % 4], false);
};

export const ENFEITES: Record<string, readonly F[]> = {
  '_calcada': [calcada(0), calcada(1), calcada(2)],
  '_sulco': [sulco(0), sulco(1)],
  '_fileira': [fileira(0), fileira(1)],
  '_canteiro': [canteiro(0), canteiro(1), canteiro(2), canteiro(3)],
  '_folhosa': [copa(27), copa(22), copa(30)],
  '_pinheiro': [pinheiro(72, 44), pinheiro(58, 38), pinheiro(66, 34)],
  '_pico': picos(false),
  '_picoNevado': picos(true),
  '_morro': [morro(86, 40), morro(70, 30), morro(94, 34), morro(80, 36, 2), doisMorros],
  '_capim': [capim('gramaS'), capim('gramaS', 1), capim('folhaS'), capim('gramaS', 2)],
  '_capimSeco': [capim('palhaS'), capim('gramaS')],
  '_moita': [moita],
  '_pedras': [pedrinhas(false), pedrinhas(true)],
  '_duna': [duna(98, 24), duna(80, 18), duna(104, 30)],
  '_cacto': [cacto],
  '_monte': [monte(84, 22), monte(96, 16), monte(70, 26)],
  '_rochaNevada': [rochaNevada],
  '_pinheiroNevado': [pinheiroNevado],
  '_junco': [junco],
  '_poca': [poca],
  '_seca': [troncoSeco],
  '_selva': [selvaCopa, palmeiraE, copa(30)],
  '_acacia': [acacia],
  '_lava': RACHAS.map(racha),
  '_lavaPoco': [pocoDeLava],
  '_pedraNegra': [pedraNegra],
  '_queimada': [queimada],
  '_fenda': FENDAS.map(fenda),
  '_banquisa': [banquisa],
  '_agulhas': [agulhas],
  '_corrompido': [espinhos, cristalRubro, veias, espinhos, veias],
  '_olho': [olhoRubro],
  '_picoAlto': picosAltos,
  '_geleira': [geleira(1), geleira(-1)],
  '_neblina': [neblina(1), neblina(-1)],
  '_rochaQueimada': [rochaQueimada(0), rochaQueimada(1)],
  '_ossada': [cranioDeDragao, ossadaDeDragao],
  '_ninho': [ninhoDeDragao(3), ninhoDeDragao(2)],
  '_tesouro': [covaDoTesouro],
  '_fumarola': [fumarola],
  '_onda': [onda],
  '_marola': [marola],
};
