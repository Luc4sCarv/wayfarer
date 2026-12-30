<script module lang="ts">
  import { inicialDe } from '../fichaUi';
  import type { Pt } from './geometria';
  import type { Movimento } from './tokens';

  export interface PingVisual {
    id: string;
    x: number;
    y: number;
    /** Date.now() do início */
    t0: number;
    cor: string;
  }
  export interface PreviaArrasto {
    movs: Movimento[];
    rotulo: string;
    origem: Pt;
    destino: Pt;
    /** Fase 9: uma parede ou porta fechada barra o caminho (a linha fica vermelha e o token volta) */
    bloqueado?: boolean;
  }
  export const DURACAO_PING = 2400;
</script>

<script lang="ts">
  // Desenha os tokens, a seleção, a vez da iniciativa, o arrasto (com a distância percorrida) e os pings num <canvas> 2D
  // por cima do mapa (um canvas só: nada de elemento no DOM por token). Redesenha só quando algo muda, no máximo uma vez
  // por quadro; só fica animando enquanto houver ping na tela.
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';
  import { iconeDaCondicao } from './condicoesIcones';
  import { MOLDURA_ESCALA, barrasDaMoldura, urlMoldura } from './moldurasSvg';
  import type { MolduraId } from '../regras/molduras';
  import { CAMADAS_TOKEN, ehToken, escalaDaCategoria, fracaoBarra, ordemDeDesenho, type Retangulo, type Token } from './tokens';
  import { ehRecorte, type Recorte } from './recortes';
  import { caixaDaImagem } from './imagens';
  import { configMesa } from '../configMesa';
  import { limiteDaImagem, pedirQuadro, reduzirImagem } from './desempenho';
  import { ehAnimavel, recorteQuadradoCentro } from './midia';
  import { abrirMidia, type Midia } from './midiaNavegador';
  import { quadroAnimacao } from './animacao';


  let { pagina, vista, largura, altura, selecionados, ehMestre, urlDaImagem, urlDoRecorte = () => null, daVez = [], previa = null, retangulo = null, pings = [], versao = 0, hoverId = null, barrasEscondidas = false, molduraDe = () => undefined }: {
    pagina: Pagina;
    vista: VistaMapa;
    largura: number;
    altura: number;
    selecionados: readonly string[];
    ehMestre: boolean;
    /** URL da imagem do token (resolvida pelo pai: arquivo do mestre ou imagem recebida pela rede) */
    urlDaImagem: (t: Token) => string | null;
    /** URL da peça de um recorte (Separar camada) */
    urlDoRecorte?: (r: Recorte) => string | null;
    /** tokens de quem tem a vez na iniciativa */
    daVez?: readonly string[];
    previa?: PreviaArrasto | null;
    /** seleção por área */
    retangulo?: Retangulo | null;
    pings?: readonly PingVisual[];
    /** muda quando uma imagem de fora chega (força redesenho) */
    versao?: number;
    /** token sob o mouse (para mostrar o nome quando Configurações → Nome ao passar o mouse estiver ligado) */
    hoverId?: string | null;
    /** esconde as barras de PV/PM (tecla Tab) */
    barrasEscondidas?: boolean;
    /** moldura de cada token (a do mestre ou a do dono); muda de identidade quando alguém troca */
    molduraDe?: (t: Token) => MolduraId | undefined;
  } = $props();
  /** quanto a moldura passa do token (afasta barras, nome e anéis) */
  const fora = (t: Token) => (molduraDe(t) ? 1.14 : 1);

  let cv: HTMLCanvasElement | undefined = $state();
  const quadro = { ultimo: 0, id: 0 };
  let carregadas = $state(0);
  const cache = new Map<string, HTMLImageElement | null>();
  /** cópias reduzidas (Configurações → Resolução das imagens); esvazia quando a resolução muda */
  const reduzidas = new Map<string, CanvasImageSource>();
  let resolucaoAtual = '';
  /** peças animadas (GIF/WebM/MP4), por URL: aberta, null = falhou, 'carregando' */
  const animadas = new Map<string, Midia | null | 'carregando'>();
  let destruido = false;
  function midiaDe(url: string, mime: string, uso: 'token' | 'mapa' = 'token'): Midia | null {
    const c = animadas.get(url);
    if (c === 'carregando' || c === null) return null;
    if (c) return c;
    animadas.set(url, 'carregando');
    abrirMidia(url, mime, uso)
      .then((m) => {
        if (destruido) return m.liberar();
        animadas.set(url, m);
        carregadas++;
      })
      .catch(() => animadas.set(url, null));
    return null;
  }
  const lado = (s: CanvasImageSource): [number, number] => {
    const o = s as { width?: number; height?: number; videoWidth?: number; videoHeight?: number };
    return [o.videoWidth ?? o.width ?? 0, o.videoHeight ?? o.height ?? 0];
  };

  function imagemDe(url: string, uso: 'token' | 'mapa' = 'token', fixar = false): CanvasImageSource | null {
    const c = cache.get(url);
    if (c !== undefined) {
      if (!(c && c.complete && c.naturalWidth > 0)) return null;
      // moldura: um desenho (SVG com filtros) que o navegador refaria a cada quadro; fica pintada uma vez só
      const limite = fixar ? Math.min(limiteDaImagem($configMesa.resolucao, uso) ?? 479, 479) : limiteDaImagem($configMesa.resolucao, uso);
      if (limite === null) return c;
      const chave = uso === 'token' ? url : `mapa|${url}`;
      let r = reduzidas.get(chave);
      if (!r) reduzidas.set(chave, (r = reduzirImagem(c, limite)));
      return r;
    }
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => carregadas++;
    el.onerror = () => cache.set(url, null);
    el.src = url;
    cache.set(url, el);
    return null;
  }

  const cssVar = (nome: string, padrao: string) => (typeof document === 'undefined' ? padrao : getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || padrao);

  function caminhoToken(ctx: CanvasRenderingContext2D, t: Token, r: number) {
    ctx.beginPath();
    if (t.forma === 'redondo') ctx.arc(0, 0, r, 0, Math.PI * 2);
    else if (typeof ctx.roundRect === 'function') ctx.roundRect(-r, -r, 2 * r, 2 * r, r * 0.14);
    else ctx.rect(-r, -r, 2 * r, 2 * r);
  }

  /** tamanho mínimo na tela: com pouco zoom o token não vira um pontinho (28 px de diâmetro) */
  const MIN_TELA = 28;
  /** lado do desenho: o quadrado ocupado vezes a escala da categoria (Pequeno 75%, Minúsculo 50%) */
  const ladoBase = (t: Token) => t.celulas * pagina.celulaPx * escalaDaCategoria(t.categoria);
  const ladoVisual = (t: Token, z: number) => Math.max(ladoBase(t), MIN_TELA / z);

  function desenharToken(ctx: CanvasRenderingContext2D, t: Token, x: number, y: number, z: number, estilo: { alfa: number; tracejado: boolean }) {
    const s = ladoVisual(t, z);
    const r = s / 2;
    ctx.save();
    ctx.globalAlpha = estilo.alfa;
    ctx.translate(x, y);
    ctx.rotate((t.rot * Math.PI) / 180);
    caminhoToken(ctx, t, r);
    ctx.fillStyle = '#1b1b1b';
    ctx.fill();
    const url = urlDaImagem(t);
    const mime = t.imagem?.mime ?? '';
    const animada = url && ehAnimavel(mime);
    const anim = animada ? midiaDe(url, mime) : null;
    const img = anim ? anim.fonte() : url && !animada ? imagemDe(url) : null;
    if (img) {
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingQuality = 'high';
      if (anim) {
        // peça animada não é recortada ao enviar: o quadrado central é escolhido aqui
        const [w, h] = lado(img);
        const q = recorteQuadradoCentro(w, h);
        ctx.drawImage(img, q.sx, q.sy, q.lado, q.lado, -r, -r, s, s);
      } else ctx.drawImage(img, -r, -r, s, s);
      ctx.restore();
    } else {
      ctx.fillStyle = `${t.cor}55`;
      ctx.fill();
      ctx.rotate((-t.rot * Math.PI) / 180);
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${Math.max(10, r * 0.9)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(inicialDe(t.nome), 0, 1);
      ctx.rotate((t.rot * Math.PI) / 180);
    }
    // moldura (ou a borda colorida); uma marca no "norte" do token mostra para onde ele está virado
    const moldura = molduraDe(t);
    const desenho = moldura ? imagemDe(urlMoldura(moldura, t.forma), 'token', true) : null;
    if (desenho) ctx.drawImage(desenho, -r * MOLDURA_ESCALA, -r * MOLDURA_ESCALA, s * MOLDURA_ESCALA, s * MOLDURA_ESCALA);
    // com moldura, a borda só aparece no tracejado (camada Mestre, origem do arrasto)
    if (!desenho || estilo.tracejado) {
      caminhoToken(ctx, t, r);
      ctx.lineWidth = Math.max(2 / z, s * 0.045);
      ctx.strokeStyle = t.cor;
      if (estilo.tracejado) ctx.setLineDash([6 / z, 4 / z]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (t.rot !== 0) {
      const alto = r * fora(t);
      ctx.beginPath();
      ctx.moveTo(0, -alto - 5 / z);
      ctx.lineTo(-4 / z, -alto + 1 / z);
      ctx.lineTo(4 / z, -alto + 1 / z);
      ctx.closePath();
      ctx.fillStyle = t.cor;
      ctx.fill();
    }
    ctx.restore();
  }

  /** fora da área visível não se desenha (muitas imagens na página não pesam) */
  function naVista(r: Recorte): boolean {
    const c = caixaDaImagem(r);
    const z = vista.zoom;
    return c.x1 * z + vista.x >= 0 && c.y1 * z + vista.y >= 0 && c.x0 * z + vista.x <= largura && c.y0 * z + vista.y <= altura;
  }

  /** Imagem ou peça recortada: no retângulo dela (centro x, y; largura x altura no mundo), com giro, opacidade e espelho */
  function desenharRecorte(ctx: CanvasRenderingContext2D, r: Recorte, alfa: number) {
    if (!naVista(r)) return;
    const url = urlDoRecorte(r);
    if (!url) return;
    const animada = ehAnimavel(r.imagem.mime);
    const anim = animada ? midiaDe(url, r.imagem.mime, 'mapa') : null;
    const img = anim ? anim.fonte() : animada ? null : imagemDe(url, 'mapa');
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = alfa * (r.opacidade ?? 1);
    ctx.translate(r.x, r.y);
    if (r.rot) ctx.rotate((r.rot * Math.PI) / 180);
    if (r.espelho) ctx.scale(-1, 1);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -r.largura / 2, -r.altura / 2, r.largura, r.altura);
    ctx.restore();
  }

  function desenharEtiquetas(ctx: CanvasRenderingContext2D, t: Token, x: number, y: number, z: number, mostrarNome: boolean) {
    const s = ladoVisual(t, z);
    const r = s / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // barras de PV e PM acima do token (altura fixa na tela), no estilo da moldura
    const moldura = molduraDe(t);
    const estiloBarra = barrasDaMoldura(moldura);
    let topo = y - r * fora(t) - 3 / z;
    const barras = barrasEscondidas ? [] : [t.barras.pm ? ['pm', t.barras.pm] : null, t.barras.pv ? ['pv', t.barras.pv] : null].filter(Boolean) as ['pm' | 'pv', { v: number; max: number }][];
    for (const [k, b] of barras.reverse()) {
      const h = 6 / z;
      const w = Math.min(Math.max(s * 0.9, 28 / z), 96 / z); // largura limitada: token colossal não ganha barra gigante
      topo -= h;
      const canto = estiloBarra.redonda && typeof ctx.roundRect === 'function' ? h / 2 : 0;
      const faixa = (bx: number, by: number, bw: number, bh: number) => {
        ctx.beginPath();
        if (canto) ctx.roundRect(bx, by, bw, bh, canto);
        else ctx.rect(bx, by, bw, bh);
      };
      faixa(x - w / 2 - 1 / z, topo - 1 / z, w + 2 / z, h + 2 / z);
      ctx.fillStyle = estiloBarra.trilho;
      ctx.fill();
      const cheio = w * fracaoBarra(b);
      if (cheio > 0) {
        faixa(x - w / 2, topo, cheio, h);
        ctx.fillStyle = estiloBarra[k];
        ctx.fill();
      }
      if (moldura) {
        faixa(x - w / 2 - 1 / z, topo - 1 / z, w + 2 / z, h + 2 / z);
        ctx.lineWidth = 1 / z;
        ctx.strokeStyle = estiloBarra.borda;
        ctx.stroke();
      }
      topo -= moldura ? 3 / z : 2 / z;
    }
    // marcadores de condição: círculos com o glifo, em fileira acima das barras
    const conds = t.condicoes.slice(0, 6);
    if (conds.length) {
      const rc = 8 / z;
      const gap = 2 / z;
      const total = conds.length * 2 * rc + (conds.length - 1) * gap;
      let cx = x - total / 2 + rc;
      const cy = topo - rc - 1 / z;
      for (const id of conds) {
        const ic = iconeDaCondicao(id);
        ctx.beginPath();
        ctx.arc(cx, cy, rc, 0, Math.PI * 2);
        ctx.fillStyle = '#161616';
        ctx.fill();
        ctx.lineWidth = 1.6 / z;
        ctx.strokeStyle = ic.cor;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `${10 / z}px "Segoe UI Emoji", "Apple Color Emoji", system-ui, sans-serif`;
        ctx.fillText(ic.glifo, cx, cy + 0.5 / z);
        cx += 2 * rc + gap;
      }
      if (t.condicoes.length > conds.length) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${10 / z}px system-ui, sans-serif`;
        ctx.fillText(`+${t.condicoes.length - conds.length}`, cx + 3 / z, cy);
      }
    }
    // 0 PV ou menos: véu escuro, um X e a palavra "Caído" (não depende só de cor)
    if (t.caido) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fill();
      const b = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - b, y - b);
      ctx.lineTo(x + b, y + b);
      ctx.moveTo(x + b, y - b);
      ctx.lineTo(x - b, y + b);
      ctx.lineWidth = 3 / z;
      ctx.strokeStyle = '#ff6b63';
      ctx.stroke();
      const f = 11 / z;
      ctx.font = `700 ${f}px "Segoe UI Emoji", system-ui, sans-serif`;
      const txt = '☠ Caído';
      const w = ctx.measureText(txt).width + 8 / z;
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(x - w / 2, y - f * 0.75, w, f * 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, x, y);
    }
    // nome embaixo
    if (mostrarNome && t.nome) {
      const fs = 12 / z;
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      const txt = t.nome.length > 26 ? `${t.nome.slice(0, 25)}…` : t.nome;
      const w = ctx.measureText(txt).width + 10 / z;
      const ny = y + r * fora(t) + 3 / z + fs * 0.85;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x - w / 2, ny - fs * 0.85, w, fs * 1.7, 4 / z);
      else ctx.rect(x - w / 2, ny - fs * 0.85, w, fs * 1.7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, x, ny);
    }
    ctx.restore();
  }

  function desenhar() {
    const c = cv;
    if (!c || largura <= 0 || altura <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(largura * dpr);
    const H = Math.round(altura * dpr);
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, largura, altura);
    const cfg = $configMesa;
    if (cfg.resolucao !== resolucaoAtual) {
      resolucaoAtual = cfg.resolucao;
      reduzidas.clear();
    }
    ctx.save();
    ctx.translate(vista.x, vista.y);
    ctx.scale(vista.zoom, vista.zoom);
    const z = vista.zoom;
    const destino = new Map((previa?.movs ?? []).map((m) => [m.id, m]));
    const sel = new Set(selecionados);
    const vez = new Set(daVez);
    const destaque = cssVar('--sage', '#a9cdb0');
    const visiveis: { t: Token; x: number; y: number }[] = [];

    // ordem de baixo para cima: Mestre (só o mestre vê), Tokens, Frente; com "meus tokens no topo" (só quem joga) os do
    // próprio jogador vêm por último (ver ordemDeDesenho)
    const desenharItem = (o: Token, camada: (typeof CAMADAS_TOKEN)[number]) => {
      const d = destino.get(o.id);
      const estilo = { alfa: camada === 'mestre' ? 0.6 : 1, tracejado: camada === 'mestre' };
      if (d) desenharToken(ctx, o, o.x, o.y, z, { alfa: 0.28, tracejado: true }); // marca de onde saiu
      const x = d?.x ?? o.x;
      const y = d?.y ?? o.y;
      // vez na iniciativa: anel dourado por baixo do token
      if (vez.has(o.id)) {
        const r = (ladoBase(o) / 2) * fora(o);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r + 6 / z, 0, Math.PI * 2);
        ctx.lineWidth = 4 / z;
        ctx.strokeStyle = '#f0c24b';
        if (cfg.sombras) {
          ctx.shadowColor = '#f0c24b';
          ctx.shadowBlur = 12;
        }
        ctx.stroke();
        ctx.restore();
      }
      desenharToken(ctx, o, x, y, z, d ? { alfa: 0.9, tracejado: estilo.tracejado } : estilo);
      if (camada === 'mestre') olhoCortado(ctx, x + ladoBase(o) / 2 * 0.72, y - ladoBase(o) / 2 * 0.72, z);
      visiveis.push({ t: o, x, y });
    };
    // selo "oculto dos jogadores": olho cortado no canto do token (só o mestre vê estes tokens)
    function olhoCortado(c: CanvasRenderingContext2D, cx: number, cy: number, zoom: number) {
      const u = 1 / zoom;
      const r = Math.max(8 * u, pagina.celulaPx * 0.14);
      c.save();
      c.globalAlpha = 1;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fillStyle = '#1b1b1b';
      c.fill();
      c.lineWidth = Math.max(1 * u, r * 0.12);
      c.strokeStyle = '#ffffff';
      c.stroke();
      c.beginPath();
      c.ellipse(cx, cy, r * 0.6, r * 0.34, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, r * 0.14, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.beginPath();
      c.moveTo(cx - r * 0.6, cy + r * 0.5);
      c.lineTo(cx + r * 0.6, cy - r * 0.5);
      c.lineWidth = Math.max(1.5 * u, r * 0.16);
      c.strokeStyle = '#ff6b6b';
      c.stroke();
      c.restore();
    }
    // recortes e tokens da mesma camada formam uma pilha só (a ponte pode ficar embaixo ou por cima de um token)
    const fila = CAMADAS_TOKEN.flatMap((camada) => (camada === 'mestre' && !ehMestre ? [] : pagina.objetos[camada].filter((o) => ehToken(o) || (ehRecorte(o) && (ehMestre || o.oculto !== true))).map((o) => ({ o: o as Token | Recorte, camada }))));
    for (const a of ordemDeDesenho(fila, cfg.meusNoTopo && !ehMestre)) {
      if (ehRecorte(a.o)) desenharRecorte(ctx, a.o, (a.camada === 'mestre' ? 0.6 : 1) * (a.o.oculto ? 0.45 : 1));
      else desenharItem(a.o, a.camada);
    }
    // seleção, etiquetas e barras por cima de tudo
    for (const { t, x, y } of visiveis) {
      if (sel.has(t.id)) {
        const r = (ladoBase(t) / 2) * fora(t) + 3 / z;
        ctx.save();
        ctx.lineWidth = 2 / z;
        ctx.strokeStyle = destaque;
        ctx.setLineDash([5 / z, 3 / z]);
        ctx.beginPath();
        if (t.forma === 'redondo') ctx.arc(x, y, r, 0, Math.PI * 2);
        else ctx.rect(x - r, y - r, 2 * r, 2 * r);
        ctx.stroke();
        ctx.restore();
      }
      // tokens amontoados: o nome só aparece no selecionado ou sob o mouse (senão os nomes se cobrem)
      const cl = pagina.celulaPx;
      const amontoado = visiveis.some((o) => o.t.id !== t.id && Math.abs(o.x - x) < cl * 2.4 && Math.abs(o.y - y) < cl * 0.9);
      const mostrar = (t.mostrarNome && (!amontoado || sel.has(t.id))) || (cfg.nomeAoPassar && t.id === hoverId) || (amontoado && t.id === hoverId);
      desenharEtiquetas(ctx, t, x, y, z, mostrar);
    }

    // régua do arrasto
    if (previa) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(previa.origem.x, previa.origem.y);
      ctx.lineTo(previa.destino.x, previa.destino.y);
      ctx.lineWidth = 2 / z;
      ctx.setLineDash([6 / z, 4 / z]);
      ctx.strokeStyle = previa.bloqueado ? '#ff5a4d' : '#ffffff';
      ctx.stroke();
      ctx.setLineDash([]);
      const fs = 13 / z;
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      const w = ctx.measureText(previa.rotulo).width + 14 / z;
      const lx = previa.destino.x;
      const ly = previa.destino.y - 38 / z;
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(lx - w / 2, ly - fs, w, fs * 2, 5 / z);
      else ctx.rect(lx - w / 2, ly - fs, w, fs * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(previa.rotulo, lx, ly);
      ctx.restore();
    }

    // seleção por área
    if (retangulo) {
      ctx.save();
      const x = Math.min(retangulo.x0, retangulo.x1);
      const y = Math.min(retangulo.y0, retangulo.y1);
      const w = Math.abs(retangulo.x1 - retangulo.x0);
      const h = Math.abs(retangulo.y1 - retangulo.y0);
      ctx.fillStyle = `${destaque}22`;
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 1 / z;
      ctx.strokeStyle = destaque;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    // pings: anéis que se expandem e somem
    const agora = Date.now();
    let animando = false;
    for (const p of pings) {
      const e = agora - p.t0;
      if (e < 0 || e > DURACAO_PING) continue;
      animando = true;
      for (let k = 0; k < 3; k++) {
        const f = ((e - k * 450) % 900) / 900;
        if (e < k * 450 || f < 0) continue;
        const fade = 1 - e / DURACAO_PING;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, (8 + f * 52) / z, 0, Math.PI * 2);
        ctx.lineWidth = 3 / z;
        ctx.strokeStyle = p.cor;
        ctx.globalAlpha = Math.max(0, (1 - f) * fade);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 / z, 0, Math.PI * 2);
      ctx.fillStyle = p.cor;
      ctx.globalAlpha = Math.max(0, 1 - e / DURACAO_PING);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (animando && !quadro.id) pedirQuadro(desenhar, quadro, cfg.fps);
  }

  // qualquer mudança nas entradas agenda um redesenho (um por quadro)
  $effect(() => {
    void [pagina, vista.x, vista.y, vista.zoom, largura, altura, selecionados, ehMestre, daVez, previa, retangulo, pings, versao, carregadas, hoverId, barrasEscondidas, molduraDe, $configMesa, $quadroAnimacao];
    if (!quadro.id) pedirQuadro(desenhar, quadro, $configMesa.fps);
  });
  // mídia animada que saiu da página é fechada, para não continuar tocando (e redesenhando a mesa) à toa
  $effect(() => {
    void [pagina, versao, carregadas];
    if (!animadas.size) return;
    const usadas = new Set<string>();
    for (const c of CAMADAS_TOKEN)
      for (const o of pagina.objetos[c]) {
        const u = ehRecorte(o) ? urlDoRecorte(o) : ehToken(o) ? urlDaImagem(o) : null;
        if (u) usadas.add(u);
      }
    for (const [u, m] of animadas)
      if (m && m !== 'carregando' && !usadas.has(u)) {
        m.liberar();
        animadas.delete(u);
      }
  });
  $effect(() => () => {
    if (quadro.id) cancelAnimationFrame(quadro.id);
    destruido = true;
    for (const m of animadas.values()) if (m && m !== 'carregando') m.liberar();
    animadas.clear();
  });
</script>

<canvas bind:this={cv} style="width:{largura}px; height:{altura}px" aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; pointer-events: none; display: block; }
</style>
