<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharEstilhacoCel,
    desenharFragmentosCel,
    desenharImpactoPontiagudoCel,
    desenharNuvemCel,
    desenharSpriteBrilho,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro do alvo, em pixels. */
    x: number;
    /** Coordenada Y do centro do alvo, em pixels. */
    y: number;
    /** Diâmetro total do efeito em pixels. */
    tamanho?: number;
    /** Cor principal da onda de choque e estilhaços. */
    cor?: string;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao finalizar a animação. */
    onfim?: () => void;
  }

  let {
    x,
    y,
    tamanho = 128,
    cor = 'var(--wf-destaque, #e5c07b)',
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = 58;
  const caixa = $derived(Math.max(160, tamanho + margem * 2));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function derivarPaletaImpacto(corResolvida: string): PaletaCel4 {
    let r = 229;
    let g = 192;
    let b = 123;
    const limpa = corResolvida.trim();
    if (limpa.startsWith('#')) {
      let hex = limpa.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 6) {
        const n = parseInt(hex, 16);
        if (!Number.isNaN(n)) {
          r = (n >> 16) & 255;
          g = (n >> 8) & 255;
          b = n & 255;
        }
      }
    } else {
      const m = limpa.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (m) {
        r = Number(m[1]);
        g = Number(m[2]);
        b = Number(m[3]);
      }
    }
    const toHex = (rr: number, gg: number, bb: number) =>
      `#${[rr, gg, bb]
        .map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0'))
        .join('')}`;
    const mix = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number, t: number) =>
      toHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t));

    return {
      nucleo: mix(r, g, b, 255, 253, 242, 0.85),
      claro: toHex(r, g, b),
      medio: mix(r, g, b, 110, 82, 48, 0.44),
      escuro: '#261f1a',
      fumacaEscura: '#3d362e',
      fumacaMedia: '#8c8070',
      fumacaLuz: mix(r, g, b, 240, 232, 214, 0.55)
    };
  }

  interface DetritoFisico {
    x: number;
    y: number;
    vx: number;
    vy: number;
    z: number;
    vz: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    pose: number;
    cor: string;
  }

  onMount(() => {
    const corBase = resolverCorCss(cor, '#e5c07b');
    const pal = derivarPaletaImpacto(corBase);
    const palTerra = PALETAS_CEL.neutro;
    const cfgCel = obterConfigCel(qualidade);
    const raio = tamanho * 0.5;
    const escalaY = 0.58;

    const fragmentos: FragmentoCel[] = [];
    const detritos: DetritoFisico[] = [];

    const rng = criarRng(512 + Math.round(tamanho));
    const qtdNuvens = cfgCel.nivel === 'baixa' ? 5 : cfgCel.nivel === 'media' ? 7 : 9;
    const nuvensAnel = Array.from({ length: qtdNuvens }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuvens + (rng() - 0.5) * 0.22;
      return {
        ang: a,
        frente: Math.sin(a) >= 0.08,
        distF: lerp(0.56, 1.05, rng()),
        raioB: raio * lerp(0.2, 0.34, rng()),
        pose: i % 4
      };
    });

    const trincas = Array.from({ length: 7 }, (_, i) => {
      const a = (i * Math.PI * 2) / 7 + (rng() - 0.5) * 0.28;
      return {
        a,
        comp: raio * lerp(0.62, 1.04, rng()),
        dobra: (rng() - 0.5) * 0.42
      };
    });

    let emitiu = false;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 680,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        // Atualiza detritos de pedra/madeira com arco parabólico 3/4 e quique no chão
        for (let i = detritos.length - 1; i >= 0; i--) {
          const d = detritos[i];
          d.vida += dt;
          if (d.vida >= d.vidaMax) {
            detritos.splice(i, 1);
            continue;
          }
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vz -= 640 * dt;
          d.z += d.vz * dt;
          if (d.z < 0) {
            d.z = 0;
            d.vz *= -0.32;
            d.vx *= 0.62;
            d.vy *= 0.62;
          }
          d.rot += d.vRot * dt;
        }

        if (!emitiu) {
          emitiu = true;
          const qtdDet = escalarQtdCel(14, cfgCel, 4);
          for (let i = 0; i < qtdDet; i++) {
            const a = (i * Math.PI * 2) / qtdDet + (Math.random() - 0.5) * 0.38;
            const vel = lerp(95, 255, Math.random()) * (raio / 64);
            detritos.push({
              x: cx + Math.cos(a) * 6,
              y: cy + Math.sin(a) * 4,
              vx: Math.cos(a) * vel,
              vy: Math.sin(a) * vel * escalaY,
              z: 5,
              vz: lerp(130, 270, Math.random()) * (raio / 64),
              tam: lerp(4.5, 9.2, Math.random()) * (raio / 64),
              rot: a,
              vRot: (Math.random() - 0.5) * 16,
              vida: 0,
              vidaMax: lerp(0.36, 0.62, Math.random()),
              pose: i % 4,
              cor: i % 3 === 0 ? pal.claro : i % 2 === 0 ? '#a89a84' : '#6c6256'
            });
          }
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(12, cfgCel, 4), 'fagulha-cel', pal, {
            velMin: 150 * (raio / 64),
            velMax: 340 * (raio / 64),
            raioSpawn: 8,
            tamMin: 2.2,
            tamMax: 4.5,
            vidaMin: 0.14,
            vidaMax: 0.3,
            atrito: 0.89,
            corOverride: pal.claro,
            aditivo: true
          });
          if (cfgCel.camadasExtras) {
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(8, cfgCel, 3), 'po-cel', palTerra, {
              velMin: 60 * (raio / 64),
              velMax: 165 * (raio / 64),
              raioSpawn: 12,
              tamMin: 4,
              tamMax: 8,
              vidaMin: 0.26,
              vidaMax: 0.54,
              ay: -25,
              atrito: 0.91,
              aditivo: false
            });
          }
        }

        // Micro-tremor pesado nos primeiros 160 ms
        const tremor = p < 0.24 ? (1 - p / 0.24) * 5.8 * (raio / 64) : 0;
        const ox = cx + Math.sin(p * 110) * tremor;
        const oy = cy + Math.cos(p * 128) * tremor * 0.72;

        const exp = easeOutCubic(limitar(p / 0.32, 0, 1));
        const erosao = p < 0.42 ? 0 : limitar((p - 0.42) / 0.56, 0, 1);
        const alfa = p < 0.08 ? p / 0.08 : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);

        executarPipelineCel(ctx, {
          // CAMADA 1: Cratera 3/4 + trincas cel-shaded + anel traseiro + poeira traseira + sombras dos detritos
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, ox, oy + 5, raio * 1.02 * exp, {
              escalaY,
              corSombra: pal.escuro,
              corBorda: p < 0.5 ? pal.medio : undefined,
              corNucleo: p < 0.28 ? pal.claro : undefined,
              alfa: alfa * 0.86,
              rachaduras: cfgCel.nivel !== 'baixa',
              semente: 512
            });

            // Trincas recortadas com realce de impacto
            const aTrinca = p < 0.12 ? p / 0.12 : Math.max(0, 1 - (p - 0.12) / 0.78);
            if (aTrinca > 0.02) {
              const alc = easeOutCubic(limitar(p / 0.2, 0, 1));
              ctx.save();
              ctx.globalAlpha = aTrinca * 0.9;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              for (const tr of trincas) {
                const c = tr.comp * alc;
                const mx = ox + Math.cos(tr.a + tr.dobra * 0.5) * c * 0.52;
                const my = oy + 5 + Math.sin(tr.a + tr.dobra * 0.5) * c * 0.52 * escalaY;
                const ex = ox + Math.cos(tr.a) * c;
                const ey = oy + 5 + Math.sin(tr.a) * c * escalaY;
                ctx.lineWidth = 4.2;
                ctx.strokeStyle = pal.escuro;
                ctx.beginPath();
                ctx.moveTo(ox, oy + 5);
                ctx.lineTo(mx, my);
                ctx.lineTo(ex, ey);
                ctx.stroke();

                if (p < 0.45) {
                  ctx.lineWidth = 1.5;
                  ctx.strokeStyle = pal.claro;
                  ctx.stroke();
                }
              }
              ctx.restore();
            }

            // Onda de choque traseira 3/4
            if (p < 0.78) {
              const po = p / 0.78;
              desenharAnelPerspectivaCel(ctx, ox, oy + 4, raio * lerp(0.22, 1.24, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(11, 2.2, po),
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - po * 0.85),
                erosao: Math.max(0, (po - 0.34) / 0.66),
                pose: flip.quadro
              });
            }

            // Poeira cel-shaded traseira (3 tons com rim)
            for (const n of nuvensAnel) {
              if (n.frente) continue;
              const d = raio * n.distF * lerp(0.32, 1.16, easeOutCubic(limitar(p * 1.45, 0, 1)));
              desenharNuvemCel(
                ctx,
                ox + Math.cos(n.ang) * d,
                oy + 4 + Math.sin(n.ang) * d * escalaY - p * raio * 0.24,
                n.raioB * lerp(0.55, 1.18, exp),
                pal,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang * 0.4,
                  luzX: ox,
                  luzY: oy,
                  forcaRim: Math.max(0, 1 - p * 1.2),
                  alfa: alfa * 0.92,
                  erosao,
                  cfgCel
                }
              );
            }

            // Sombra de cada detrito no chão
            for (const d of detritos) {
              const td = d.vida / d.vidaMax;
              desenharBaseContatoChao(ctx, d.x, d.y + 5, d.tam * 0.85, {
                escalaY: 0.5,
                corSombra: pal.escuro,
                alfa: (1 - td) * 0.45
              });
            }
          },

          // CAMADA 2a: Deformação elíptica de esmagamento + impacto pontiagudo + detritos cel
          corpoCel: () => {
            // Deformação curta (compressão elíptica cel-shaded)
            if (p < 0.32) {
              const ep = p / 0.32;
              const sx = lerp(1.42, 0.9, easeOutCubic(ep));
              const sy = lerp(0.58, 1.05, easeOutCubic(ep));
              desenharImpactoPontiagudoCel(ctx, ox, oy, raio * lerp(0.58, 1.04, easeOutCubic(ep)), pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.quadro * 0.16,
                escalaX: sx,
                escalaY: sy * 0.82,
                alfa: Math.max(0, 1 - ep * 1.02),
                corExterna: pal.escuro
              });
            }

            // Detritos de pedra/madeira voando em arco parabólico
            for (const d of detritos) {
              const t = d.vida / d.vidaMax;
              const esc = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
              const aD = t < 0.82 ? 1 : Math.max(0, 1 - (t - 0.82) / 0.18);
              desenharEstilhacoCel(ctx, d.x, d.y - d.z, d.tam * esc, d.rot, pal, {
                pose: d.pose,
                alfa: aD,
                corPrincipal: d.cor,
                corSombra: pal.escuro
              });
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anel frontal + segunda onda de poeira + nuvens frontais
          oclusaoFrontal: () => {
            if (p < 0.78) {
              const po = p / 0.78;
              desenharAnelPerspectivaCel(ctx, ox, oy + 4, raio * lerp(0.22, 1.24, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(12, 2.4, po),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - po * 0.82),
                erosao: Math.max(0, (po - 0.34) / 0.66),
                pose: flip.quadro
              });
            }

            if (cfgCel.camadasExtras && p > 0.1 && p < 0.88) {
              const p2 = (p - 0.1) / 0.78;
              desenharAnelPerspectivaCel(ctx, ox, oy + 5, raio * lerp(0.28, 1.06, easeOutCubic(p2)), {
                escalaY,
                espessura: lerp(6.5, 1.4, p2),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.fumacaMedia,
                corBrilho: pal.fumacaLuz,
                alfa: Math.max(0, 1 - p2 * 0.9) * 0.85,
                erosao: Math.max(0, (p2 - 0.3) / 0.7),
                pose: flip.quadro + 2
              });
            }

            for (const n of nuvensAnel) {
              if (!n.frente) continue;
              const d = raio * n.distF * lerp(0.36, 1.18, easeOutCubic(limitar(p * 1.45, 0, 1)));
              desenharNuvemCel(
                ctx,
                ox + Math.cos(n.ang) * d,
                oy + 6 + Math.sin(n.ang) * d * escalaY - p * raio * 0.16,
                n.raioB * lerp(0.6, 1.22, exp),
                pal,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang * 0.4,
                  luzX: ox,
                  luzY: oy,
                  forcaRim: Math.max(0, 1 - p * 1.2),
                  alfa: alfa * 0.94,
                  erosao,
                  cfgCel
                }
              );
            }
          },

          // CAMADA 3: Brilho offscreen contido no pico + faíscas
          topoLighter: () => {
            if (p < 0.38) {
              const fb = Math.pow(1 - p / 0.38, 1.35);
              desenharSpriteBrilho(ctx, ox, oy, raio * 0.95, pal.claro, fb * 0.72, pal.nucleo, cfgCel);
            }
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, true);
          }
        });
      },
      onFim: () => {
        visivel = false;
        onfim?.();
      }
    });
  });
</script>

{#if visivel}
  <canvas
    bind:this={canvas}
    class="wf-fx-canvas"
    style:transform="translate3d({x}px, {y}px, 0) translate(-50%, -50%)"
    aria-hidden="true"
  ></canvas>
{/if}

<style>
  .wf-fx-canvas {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    will-change: transform;
  }
</style>
