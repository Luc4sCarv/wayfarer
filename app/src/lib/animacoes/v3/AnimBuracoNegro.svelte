<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharEstilhacoCel,
    desenharFitaVariavelCel,
    desenharFragmentosCel,
    desenharImpactoPontiagudoCel,
    desenharNuvemCel,
    desenharSpriteBrilho,
    desenharVolutaCel,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Coordenada X da singularidade em pixels. */
    x: number;
    /** Coordenada Y da singularidade em pixels. */
    y: number;
    /** Raio da influência gravitacional em pixels (padrão: 145). */
    raio?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    x,
    y,
    raio = 145,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(360, raio * 2 + 148));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    const pal = PALETAS_CEL.trevas;
    const cfgCel = obterConfigCel(qualidade);
    const r = raio;
    const escalaY = 0.58; // Perspectiva 3/4 do mapa tático
    const fragmentos: FragmentoCel[] = [];

    // Fitas escuras do vórtice (ref-3): giram em 3D ao redor do núcleo luminoso,
    // separadas em trechos de trás (sin < 0) e de frente (sin >= 0) para oclusão real!
    const qtdFitas = cfgCel.nivel === 'baixa' ? 4 : cfgCel.nivel === 'media' ? 5 : 7;
    const fitas = Array.from({ length: qtdFitas }, (_, i) => ({
      baseAng: (i * Math.PI * 2) / qtdFitas,
      vel: lerp(2.8, 4.1, (i * 0.43) % 1),
      larg: r * lerp(0.11, 0.17, i % 2 === 0 ? 0.85 : 0.2),
      alturaIni: lerp(-r * 0.18, r * 0.22, (i * 0.31) % 1),
      inclina: lerp(0.46, 0.66, (i * 0.57) % 1),
      tomEscuro: i % 2 === 0 ? pal.escuro : pal.fumacaMedia,
      corRim: i % 3 === 0 ? '#7ef3ff' : pal.fumacaLuz
    }));

    // Detritos pontiagudos orbitando em espiral
    const qtdDetritos = cfgCel.nivel === 'baixa' ? 8 : cfgCel.nivel === 'media' ? 14 : 20;
    const detritos = Array.from({ length: qtdDetritos }, (_, i) => ({
      ang: (i * Math.PI * 2) / qtdDetritos,
      dist: r * lerp(0.42, 1.12, (i * 0.67) % 1),
      velAng: lerp(2.8, 5.0, (i * 0.39) % 1),
      velQueda: lerp(0.32, 0.58, (i * 0.53) % 1),
      tam: lerp(4.5, 9.5, (i * 0.47) % 1),
      pose: i % 4
    }));

    let colapsou = false;
    let acumFag = 0;

    // Divide uma fita 3D em segmentos contínuos de trás (sin < 0) ou frente (sin >= 0)
    const extrairSegmentosFita = (
      cx: number,
      cy: number,
      fita: (typeof fitas)[number],
      tempoSeg: number,
      abrir: number,
      fechar: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 24;
      const rNuc = r * 0.25 * abrir * fechar;

      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = fita.baseAng + tempoSeg * fita.vel + f * 3.35;
        const dist = lerp(r * 1.04, rNuc * 0.82, Math.pow(f, 0.88)) * abrir * (0.28 + 0.72 * fechar);
        const sa = Math.sin(a);
        const ehFrente = sa >= 0;
        const px = cx + Math.cos(a) * dist;
        // Sobe levemente em espiral e mergulha no núcleo (perspectiva 3/4)
        const py = cy + sa * dist * fita.inclina + fita.alturaIni * (1 - f) * 0.55 - Math.sin(f * Math.PI) * r * 0.08;

        if (ehFrente === querFrente) {
          atual.push({ x: px, y: py });
        } else if (atual.length >= 2) {
          segs.push(atual);
          atual = [];
        } else {
          atual = [];
        }
      }
      if (atual.length >= 2) segs.push(atual);
      return segs;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2350,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const abrir = easeOutCubic(limitar(p / 0.18, 0, 1));
        const fechar = p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.12);
        const erosaoFitas = p < 0.74 ? 0 : limitar((p - 0.74) / 0.18, 0, 1);
        const rNucleo = r * 0.24 * abrir * fechar;

        // Atualiza órbita dos detritos a 60 fps
        if (fechar > 0.02) {
          for (const d of detritos) {
            d.ang += d.velAng * dt * (1.1 + r / Math.max(24, d.dist));
            d.dist -= r * d.velQueda * dt;
            if (d.dist < rNucleo * 0.9) {
              d.dist = r * lerp(0.88, 1.15, Math.random());
              d.ang = Math.random() * Math.PI * 2;
            }
          }

          acumFag += dt;
          if (acumFag > (cfgCel.nivel === 'baixa' ? 0.09 : 0.032)) {
            acumFag = 0;
            const a = Math.random() * Math.PI * 2;
            const d0 = r * lerp(0.82, 1.12, Math.random());
            const sx = cx + Math.cos(a) * d0;
            const sy = cy + Math.sin(a) * d0 * escalaY;
            fragmentos.push({
              x: sx,
              y: sy,
              vx: (cx - sx) * 2.4 + -Math.sin(a) * 95,
              vy: (cy - sy) * 2.4 + Math.cos(a) * 55,
              atrito: 0.97,
              vida: 0,
              vidaMax: 0.36,
              tamanho: lerp(2.2, 4.4, Math.random()),
              rot: a,
              pose: flip.quadro % 4,
              paleta: pal,
              tipo: 'fagulha-cel',
              corOverride: Math.random() > 0.35 ? pal.claro : '#7ef3ff',
              aditivo: true
            });
          }
        }

        // Evento de colapso final (0.82..1.0)
        if (p >= 0.82 && !colapsou) {
          colapsou = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(18, cfgCel, 6), 'estilhaco-cel', pal, {
            velMin: 110,
            velMax: 310,
            raioSpawn: r * 0.12,
            tamMin: 6,
            tamMax: 13,
            vidaMin: 0.25,
            vidaMax: 0.45,
            atrito: 0.91,
            corOverride: pal.claro,
            aditivo: false
          });
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(16, cfgCel, 5), 'fagulha-cel', pal, {
            velMin: 120,
            velMax: 340,
            tamMin: 3,
            tamMax: 6,
            vidaMin: 0.2,
            vidaMax: 0.4,
            atrito: 0.9,
            corOverride: '#7ef3ff',
            aditivo: true
          });
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Base gravitacional no solo + anéis traseiros + fitas passando ATRÁS do núcleo
          fundoEscuro: () => {
            if (fechar > 0.01) {
              desenharBaseContatoChao(ctx, cx, cy + r * 0.12, r * 1.08 * abrir, {
                escalaY,
                corSombra: '#090212',
                corBorda: pal.medio,
                alfa: 0.86 * fechar,
                rachaduras: cfgCel.nivel !== 'baixa',
                semente: 803
              });

              // Metade traseira dos anéis de acreção em perspectiva
              desenharAnelPerspectivaCel(ctx, cx, cy, r * 0.78 * abrir * (0.4 + 0.6 * fechar), {
                escalaY,
                espessura: 9.5,
                metade: 'tras',
                corExterna: '#08010f',
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: 0.92 * fechar,
                erosao: erosaoFitas,
                pose: flip.quadro
              });

              // Pulsos gravitacionais puxando para dentro (metade traseira)
              const ciclo = (tempoSeg * 1.4) % 1;
              desenharAnelPerspectivaCel(ctx, cx, cy, lerp(r * 1.12, rNucleo * 1.25, easeOutCubic(ciclo)), {
                escalaY,
                espessura: 4.2,
                metade: 'tras',
                corPrincipal: pal.claro,
                alfa: Math.sin(ciclo * Math.PI) * 0.7 * fechar,
                erosao: 0.22,
                pose: flip.quadro
              });

              // Fitas escuras passando ATRÁS do núcleo brilhante
              for (const fita of fitas) {
                const segsTras = extrairSegmentosFita(cx, cy, fita, tempoSeg, abrir, fechar, false);
                for (const pts of segsTras) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: fita.larg * 0.88,
                    corCorpo: fita.tomEscuro,
                    corContorno: '#06010c',
                    corRim: cfgCel.rimLight ? fita.corRim : undefined,
                    ladoRim: -1,
                    alfa: 0.95 * fechar,
                    erosao: erosaoFitas
                  });
                }
              }

              // Detritos na metade traseira
              for (const d of detritos) {
                if (Math.sin(d.ang) >= 0) continue;
                const dx = cx + Math.cos(d.ang) * d.dist;
                const dy = cy + Math.sin(d.ang) * d.dist * escalaY;
                desenharEstilhacoCel(ctx, dx, dy, d.tam * 0.85, d.ang + Math.PI / 2, pal, {
                  pose: d.pose,
                  alfa: 0.88 * fechar,
                  corPrincipal: pal.medio,
                  corSombra: '#08010f'
                });
              }
            }
          },

          // CAMADA 2a: NÚCLEO BRILHANTE cel-shaded (anéis de fótons + singularidade recortada)
          corpoCel: () => {
            if (fechar > 0.01 && rNucleo > 1.5) {
              const pulso = 1 + flip.tremor(11) * 0.055;
              const rn = rNucleo * pulso;

              // Coroa brilhante recortada ao redor do horizonte de eventos (alto contraste com as fitas escuras!)
              desenharImpactoPontiagudoCel(ctx, cx, cy, rn * 2.05, pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.tempoPose * 2.2,
                escalaY: 0.9,
                alfa: 0.95 * fechar,
                corExterna: pal.medio
              });

              // Anel de fótons chapado (lilás + ciano + branco quente)
              ctx.fillStyle = pal.claro;
              ctx.beginPath();
              ctx.arc(cx, cy, rn * 1.46, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#d9f8ff';
              ctx.beginPath();
              ctx.arc(cx, cy, rn * 1.24, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(cx, cy, rn * 1.12, 0, Math.PI * 2);
              ctx.fill();

              // Singularidade negra absoluta no centro (com borda nítida)
              ctx.fillStyle = '#05000a';
              ctx.beginPath();
              ctx.arc(cx, cy, rn * 0.86, 0, Math.PI * 2);
              ctx.fill();
            }

            // Colapso final (0.82..1.0): impacto pontiagudo + anel em perspectiva
            if (p >= 0.82) {
              const pc = limitar((p - 0.82) / 0.18, 0, 1);
              desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.28, 1.15, easeOutCubic(pc)), pal, {
                pose: flip.pose(4, 2),
                rotacao: pc * 1.2,
                escalaY: 0.76,
                alfa: 1 - pc,
                corExterna: pal.escuro
              });
              desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.16, 1.32, easeOutCubic(pc)), {
                escalaY,
                espessura: lerp(14, 2.5, pc),
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: '#ffffff',
                alfa: 1 - pc * 0.85,
                erosao: pc * 0.85,
                pose: flip.quadro
              });
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: OCLUSÃO FRONTAL (ref-3) — fitas escuras e volutas passando NA FRENTE do núcleo brilhante!
          oclusaoFrontal: () => {
            if (fechar <= 0.01) return;

            // Fitas escuras espessas cruzando DIRETAMENTE NA FRENTE do núcleo luminoso!
            for (const fita of fitas) {
              const segsFrente = extrairSegmentosFita(cx, cy, fita, tempoSeg, abrir, fechar, true);
              for (const pts of segsFrente) {
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: fita.larg * 1.12,
                  corCorpo: fita.tomEscuro,
                  corContorno: '#06010c',
                  corRim: cfgCel.rimLight ? fita.corRim : undefined,
                  ladoRim: 1,
                  alfa: fechar,
                  erosao: erosaoFitas
                });
              }
            }

            // Metade frontal do anel de acreção em perspectiva
            desenharAnelPerspectivaCel(ctx, cx, cy, r * 0.78 * abrir * (0.4 + 0.6 * fechar), {
              escalaY,
              espessura: 11.5,
              metade: 'frente',
              corExterna: '#08010f',
              corPrincipal: pal.medio,
              corBrilho: '#e8d4ff',
              alfa: fechar,
              erosao: erosaoFitas,
              pose: flip.quadro
            });

            // Nuvens sombrias cel-shaded com rim violeta na borda frontal
            const qtdNuv = cfgCel.nivel === 'baixa' ? 3 : 5;
            for (let k = 0; k < qtdNuv; k++) {
              const a = lerp(0.25, Math.PI - 0.25, (k + 0.5) / qtdNuv) + Math.sin(tempoSeg * 1.8 + k) * 0.14;
              const d = r * lerp(0.68, 0.94, (k % 2) * 0.65) * abrir;
              const nx = cx + Math.cos(a) * d;
              const ny = cy + Math.sin(a) * d * escalaY + 6;
              desenharNuvemCel(ctx, nx, ny, r * 0.19, pal, {
                pose: (k + Math.floor(flip.quadro / 3)) % 4,
                rotacao: a,
                luzX: cx,
                luzY: cy,
                forcaRim: 0.95,
                alfa: 0.92 * fechar,
                erosao: erosaoFitas,
                cfgCel
              });
            }

            // Volutas escuras girando na frente (média/alta)
            if (cfgCel.camadasExtras) {
              for (let v = 0; v < 3; v++) {
                const av = tempoSeg * 2.6 + (v * Math.PI * 2) / 3;
                if (Math.sin(av) < -0.1) continue;
                const d = r * 0.56 * abrir;
                desenharVolutaCel(
                  ctx,
                  cx + Math.cos(av) * d,
                  cy + Math.sin(av) * d * escalaY,
                  r * 0.2,
                  av + Math.PI * 0.5,
                  pal.escuro,
                  pal.fumacaLuz,
                  { pose: flip.pose(3, v), alfa: 0.95 * fechar }
                );
              }
            }

            // Detritos frontais
            for (const d of detritos) {
              if (Math.sin(d.ang) < 0) continue;
              const dx = cx + Math.cos(d.ang) * d.dist;
              const dy = cy + Math.sin(d.ang) * d.dist * escalaY;
              desenharEstilhacoCel(ctx, dx, dy, d.tam * 1.05, d.ang + Math.PI / 2, pal, {
                pose: d.pose,
                alfa: fechar,
                corPrincipal: pal.claro,
                corSombra: '#08010f'
              });
            }
          },

          // CAMADA 3: Topo 'lighter' restrito ao núcleo de fótons e fagulhas
          topoLighter: () => {
            if (fechar > 0.02 && rNucleo > 2) {
              desenharSpriteBrilho(ctx, cx, cy, rNucleo * 2.8, pal.claro, 0.72 * fechar, '#ffffff', cfgCel);
            }
            if (p >= 0.82) {
              const pc = (p - 0.82) / 0.18;
              desenharSpriteBrilho(ctx, cx, cy, r * lerp(0.5, 1.35, easeOutCubic(pc)), pal.claro, (1 - pc) * 0.85, '#ffffff', cfgCel);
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
