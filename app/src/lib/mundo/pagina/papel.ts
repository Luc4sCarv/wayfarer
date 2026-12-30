// O papel de uma folha em SVG: cor, textura, rasgo ou queimado, pauta, fita e tachinha. TS puro.
import { PX, sorteio, type Caixa, type Papel } from './folha';

const f = (v: number) => v.toFixed(2);

/** quanto o papel começa mais embaixo, para a fita ou a tachinha caberem na folha */
export const topoDoPapel = (p: Papel) => (p.borda === 'fita' || p.borda === 'tachinha' ? 4 : p.borda === 'colada' ? 3 : 0);

/** onde a moldura fica: no lugar de sempre, ou onde a puseram (mm) */
export function caixaDaMoldura(p: Papel): Caixa {
  if (p.moldC) return p.moldC;
  const folga = Math.min(p.w, p.h) * (p.borda === 'rasgada' || p.borda === 'queimada' ? 0.05 : p.mold === 'tela' ? 0.015 : 0.03);
  const topo = topoDoPapel(p);
  return [folga, folga + topo, p.w - folga * 2, p.h - folga * 2 - topo];
}

function contorno(p: Papel): string {
  const topo = topoDoPapel(p);
  const lado = p.borda === 'colada' ? 3 : 0;
  const [x0, y0, x1, y1] = [lado, topo, p.w - lado, p.h - lado];
  if (p.borda === 'redonda') {
    const r = Math.min(p.w, p.h) * 0.045;
    return `M${f(r)} 0H${f(p.w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(p.w)} ${f(r)}V${f(p.h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(p.w - r)} ${f(p.h)}H${f(r)}A${f(r)} ${f(r)} 0 0 1 0 ${f(p.h - r)}V${f(r)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0Z`;
  }
  if (p.borda !== 'rasgada' && p.borda !== 'queimada') return `M${f(x0)} ${f(y0)}H${f(x1)}V${f(y1)}H${f(x0)}Z`;
  const r = sorteio(p.semente);
  const k = Math.min(1.2, Math.max(0.45, Math.min(p.w, p.h) / 170));
  // ondas largas mais o serrilhado; a queimada come mais
  const [onda, fino, passo] = p.borda === 'queimada' ? [5.5 * k, 1.5 * k, 1.7] : [2.6 * k, 1.1 * k, 1.5];
  // nos cantos os dois lados se encontram um pouco para dentro, sem fazer ponta
  const canto = onda * 0.35 + fino;
  const pontos: string[] = [];
  for (const [ax, ay, bx, by, nx, ny] of [[x0, y0, x1, y0, 0, 1], [x1, y0, x1, y1, -1, 0], [x1, y1, x0, y1, 0, -1], [x0, y1, x0, y0, 1, 0]]) {
    const d = Math.hypot(bx - ax, by - ay);
    const nos = Array.from({ length: Math.ceil(d / 13) + 2 }, () => r());
    const n = Math.max(2, Math.round(d / passo));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const q = (t * d) / 13;
      const a = q - Math.floor(q);
      const s = a * a * (3 - 2 * a);
      const v = nos[Math.floor(q)] * (1 - s) + nos[Math.floor(q) + 1] * s;
      const dentro = v ** 1.6 * onda + r() * fino;
      const u = Math.min(d - canto, Math.max(canto, t * d)) / d;
      pontos.push(`${f(ax + (bx - ax) * u + nx * dentro)} ${f(ay + (by - ay) * u + ny * dentro)}`);
    }
  }
  return `M${pontos.join('L')}Z`;
}

const claroDe = (c: string) => (parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11) / 255;

/** `textura`: o endereço da imagem do papel ('' = liso); `id`: único na página */
export function svgDoPapel(p: Papel, textura: string, id: string): string {
  const d = contorno(p);
  const topo = topoDoPapel(p);
  const escuro = claroDe(p.cor) < 0.35;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" width="100%" height="100%" preserveAspectRatio="none"><defs><clipPath id="${id}c"><path d="${d}"/></clipPath><filter id="${id}b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter><filter id="${id}b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4.5"/></filter><linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9dcae" stop-opacity=".82"/><stop offset=".5" stop-color="#f6edc9" stop-opacity=".68"/><stop offset="1" stop-color="#e4d5a2" stop-opacity=".82"/></linearGradient><radialGradient id="${id}t" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#ff9b8a"/><stop offset=".35" stop-color="#d32f24"/><stop offset="1" stop-color="#7c130d"/></radialGradient></defs>`;
  s += `<g clip-path="url(#${id}c)" style="isolation:isolate"><path d="${d}" fill="${p.cor}"/>`;
  if (textura) s += `<image href="${textura}" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid slice" style="mix-blend-mode:multiply"/>`;
  if (p.pauta === 'linhas') {
    const risco = escuro ? '#ffffff' : '#3b5b8c';
    // a linha passa logo abaixo da letra (altura da linha: 1,5)
    const letra = p.letra / PX;
    const passo = letra * 1.5;
    let y0 = topo + p.margem + letra * 1.2;
    while (y0 - passo > topo + Math.max(7, p.h * (p.borda === 'bloquinho' ? 0.16 : 0.05))) y0 -= passo;
    for (let y = y0; y < p.h - 3; y += passo) s += `<path d="M0 ${f(y)}H${p.w}" stroke="${risco}" stroke-width=".22" opacity=".42"/>`;
  }
  if (p.pauta === 'quadros' || p.pauta === 'tela') {
    const cor = p.pauta === 'tela' ? '#39d0e0' : escuro ? '#ffffff' : '#5b7a99';
    const passo = p.pauta === 'tela' ? 6 : 5;
    let g = '';
    for (let x = passo; x < p.w; x += passo) g += `M${f(x)} 0V${p.h}`;
    for (let y = passo; y < p.h; y += passo) g += `M0 ${f(y)}H${p.w}`;
    s += `<path d="${g}" stroke="${cor}" stroke-width=".18" opacity="${p.pauta === 'tela' ? 0.16 : 0.4}"/>`;
  }
  if (p.borda === 'queimada') s += `<path d="${d}" fill="none" stroke="#8a5220" stroke-width="22" opacity=".55" filter="url(#${id}b2)"/><path d="${d}" fill="none" stroke="#2a1206" stroke-width="7" opacity=".85" filter="url(#${id}b1)"/><path d="${d}" fill="none" stroke="#080402" stroke-width="2.2"/>`;
  else if (p.borda === 'rasgada') s += `<path d="${d}" fill="none" stroke="#4d3516" stroke-width="9" opacity=".3" filter="url(#${id}b2)"/><path d="${d}" fill="none" stroke="#fff6dd" stroke-width="1.7" opacity=".55"/><path d="${d}" fill="none" stroke="#6b4c22" stroke-width=".4" opacity=".6"/>`;
  else if (p.borda === 'bloquinho') s += `<rect width="${p.w}" height="${f(p.h * 0.13)}" fill="#fff" opacity=".22"/><path d="M0 ${f(p.h * 0.13)}H${p.w}" stroke="#000" stroke-width=".3" opacity=".22"/>`;
  s += '</g>';
  const fita = (x: number, y: number, l: number, g: number) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${g})"><path d="M${f(-l / 2)} -4l1 1.3-1 1.3 1 1.4-1 1.3 1 1.4-1 1.3H${f(l / 2)}l-1-1.3 1-1.4-1-1.3 1-1.4-1-1.3 1-1.3Z" fill="url(#${id}f)" stroke="#8c7a45" stroke-opacity=".25" stroke-width=".2"/></g>`;
  const lf = Math.min(38, p.w * 0.34);
  if (p.borda === 'fita') s += fita(p.w / 2, 5, lf, -1.5);
  if (p.borda === 'colada') {
    const m = Math.min(26, p.w * 0.24);
    s += fita(8, 8, m, -45) + fita(p.w - 8, 8, m, 45) + fita(8, p.h - 8, m, 45) + fita(p.w - 8, p.h - 8, m, -45);
  }
  if (p.borda === 'tachinha') s += `<ellipse cx="${f(p.w / 2 + 1.6)}" cy="8.6" rx="3.8" ry="2.4" opacity=".3" filter="url(#${id}b1)"/><circle cx="${f(p.w / 2)}" cy="5" r="4" fill="url(#${id}t)"/><circle cx="${f(p.w / 2 - 0.3)}" cy="4.4" r="2.1" fill="#e4493c" opacity=".75"/>`;
  return `${s}</svg>`;
}

/** moldura futurista, desenhada para o tamanho da folha */
export function molduraTela(w: number, h: number): string {
  const c = 9;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}" preserveAspectRatio="none" fill="none" stroke="#000"><path d="M${c} .8H${w * 0.42}l4 4H${w * 0.72}l4-4H${w - c}L${w - 0.8} ${c}V${h - c}L${w - c} ${h - 0.8}H${c}L.8 ${h - c}V${c}Z" stroke-width=".5"/><path d="M4 ${c + 12}V${c + 1}L${c + 1} 4H${c + 26}M${w - 4} ${h - c - 12}V${h - c - 1}L${w - c - 1} ${h - 4}H${w - c - 26}" stroke-width="1.3"/><path d="M${w - c - 24} 4H${w - c}M4 ${h - c - 20}V${h - c}" stroke-width="1.6" stroke-dasharray="2.4 1.2"/></svg>`;
}
