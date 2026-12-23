<script module lang="ts">
  let contadorUid = 0;
</script>

<script lang="ts">
  import { onMount } from 'svelte';

  interface Ponto {
    x: number;
    y: number;
  }

  interface Props {
    /** Posição inicial do projétil em pixels. */
    de: Ponto;
    /** Posição alvo do projétil em pixels. */
    para: Ponto;
    /** Cor elemental da energia (ex.: #ff5a36 fogo, #5cc8ff gelo, #b07cff arcano). */
    cor?: string;
    /** Velocidade de deslocamento em pixels por segundo (padrão: 720). */
    velocidade?: number;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir o impacto. */
    onfim?: () => void;
  }

  let {
    de,
    para,
    cor = 'var(--wf-destaque, #a8d5b5)',
    velocidade = 720,
    animar = true,
    onfim = undefined
  }: Props = $props();

  const uid = `wf-proj-${++contadorUid}`;

  let visivel = $state(true);

  let elVooSvg: SVGSVGElement | undefined = $state();
  let elCauda: SVGGElement | undefined = $state();
  let elAnelRunico: SVGGElement | undefined = $state();
  let elNucleoOrbe: SVGGElement | undefined = $state();
  let elsRastro: Array<SVGGElement | undefined> = [];

  let elFlash: SVGGElement | undefined = $state();
  let elEstrela: SVGGElement | undefined = $state();
  let elOnda: SVGGElement | undefined = $state();
  let elsEstilhacos: Array<SVGGElement | undefined> = [];

  // 4 partículas soltas que desprendem na cauda durante o voo
  const particulasRastro = [
    { x0: -18, y0: -5, x1: -56, y1: -11, r: 2.8, atrasoFator: 0.04 },
    { x0: -26, y0: 6, x1: -72, y1: 12, r: 2.3, atrasoFator: 0.14 },
    { x0: -16, y0: 2, x1: -64, y1: -6, r: 2.0, atrasoFator: 0.28 },
    { x0: -22, y0: -4, x1: -84, y1: 8, r: 1.8, atrasoFator: 0.42 }
  ];

  // 6 centelhas radiais no impacto
  const estilhacos = [
    { ang: -24, dist: 46, escala: 1.05, atraso: 0 },
    { ang: 38, dist: 52, escala: 0.95, atraso: 12 },
    { ang: 96, dist: 42, escala: 0.85, atraso: 18 },
    { ang: 158, dist: 50, escala: 1.0, atraso: 8 },
    { ang: 214, dist: 44, escala: 0.82, atraso: 22 },
    { ang: 286, dist: 48, escala: 0.92, atraso: 14 }
  ];

  onMount(() => {
    let cancelado = false;
    let terminou = false;
    const animacoes: Animation[] = [];

    const finalizar = () => {
      if (terminou || cancelado) return;
      terminou = true;
      visivel = false;
      onfim?.();
    };

    const movimentoReduzido =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!animar || movimentoReduzido || typeof Element === 'undefined' || !elFlash?.animate) {
      visivel = false;
      const timer = window.setTimeout(finalizar, 0);
      return () => {
        cancelado = true;
        window.clearTimeout(timer);
      };
    }

    const dx = para.x - de.x;
    const dy = para.y - de.y;
    const distancia = Math.hypot(dx, dy);
    const anguloDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const velSegura = velocidade > 0 ? velocidade : 720;

    // Duração total entre ~500 ms e ~900 ms conforme a distância (voo 260–640 ms + impacto 260 ms)
    const duracaoVoo =
      distancia < 4 ? 0 : Math.round(Math.min(640, Math.max(260, (distancia / velSegura) * 1000)));
    const duracaoImpacto = 260;
    const duracaoTotal = duracaoVoo + duracaoImpacto;

    // --- FASE 1: VOO DO ORBE ---
    if (elVooSvg && duracaoVoo > 0) {
      const fatorCauda = Math.min(1.28, Math.max(0.55, distancia / 260));

      animacoes.push(
        elVooSvg.animate(
          [
            {
              opacity: 0.25,
              transform: `translate3d(${de.x}px, ${de.y}px, 0) rotate(${anguloDeg}deg)`
            },
            {
              opacity: 1,
              transform: `translate3d(${de.x + dx * 0.12}px, ${de.y + dy * 0.12}px, 0) rotate(${anguloDeg}deg)`,
              offset: 0.12
            },
            {
              opacity: 1,
              transform: `translate3d(${para.x}px, ${para.y}px, 0) rotate(${anguloDeg}deg)`,
              offset: 0.96
            },
            {
              opacity: 0,
              transform: `translate3d(${para.x}px, ${para.y}px, 0) rotate(${anguloDeg}deg)`
            }
          ],
          {
            duration: duracaoVoo,
            easing: 'cubic-bezier(0.24, 0.72, 0.36, 1)',
            fill: 'both'
          }
        )
      );

      if (elCauda) {
        animacoes.push(
          elCauda.animate(
            [
              { opacity: 0, transform: 'scale(0.25, 0.5)' },
              { opacity: 0.95, transform: `scale(${fatorCauda}, 1)`, offset: 0.28 },
              { opacity: 1, transform: `scale(${(fatorCauda * 1.08).toFixed(2)}, 0.88)`, offset: 0.9 },
              { opacity: 0, transform: `scale(${(fatorCauda * 0.4).toFixed(2)}, 0.4)` }
            ],
            {
              duration: duracaoVoo,
              easing: 'ease-out',
              fill: 'both'
            }
          )
        );
      }

      if (elNucleoOrbe) {
        animacoes.push(
          elNucleoOrbe.animate(
            [
              { transform: 'scale(0.45)' },
              { transform: 'scale(1.12, 0.92)', offset: 0.35 },
              { transform: 'scale(1.04, 0.96)', offset: 0.75 },
              { transform: 'scale(1.18, 0.86)' }
            ],
            {
              duration: duracaoVoo,
              easing: 'ease-out',
              fill: 'both'
            }
          )
        );
      }

      if (elAnelRunico) {
        animacoes.push(
          elAnelRunico.animate(
            [
              { opacity: 0.3, transform: 'rotate(0deg) scale(0.7)' },
              { opacity: 0.85, transform: 'rotate(140deg) scale(1)', offset: 0.5 },
              { opacity: 0.6, transform: 'rotate(300deg) scale(0.95)' }
            ],
            {
              duration: duracaoVoo,
              easing: 'linear',
              fill: 'both'
            }
          )
        );
      }

      particulasRastro.forEach((p, i) => {
        const el = elsRastro[i];
        if (!el) return;
        const atraso = Math.round(duracaoVoo * p.atrasoFator);
        const dur = Math.max(120, duracaoVoo - atraso);
        animacoes.push(
          el.animate(
            [
              { opacity: 0, transform: `translate(${p.x0}px, ${p.y0}px) scale(0.4)` },
              { opacity: 0.9, transform: `translate(${(p.x0 + p.x1) * 0.45}px, ${(p.y0 + p.y1) * 0.45}px) scale(1)`, offset: 0.3 },
              { opacity: 0, transform: `translate(${p.x1}px, ${p.y1}px) scale(0.15)` }
            ],
            {
              duration: dur,
              delay: atraso,
              easing: 'ease-out',
              fill: 'both'
            }
          )
        );
      });
    } else if (elVooSvg) {
      elVooSvg.style.opacity = '0';
    }

    // --- FASE 2: IMPACTO / ESTOURO NO ALVO ---
    const delayImpacto = Math.max(0, duracaoVoo - 16);

    animacoes.push(
      elFlash.animate(
        [
          { opacity: 0, transform: 'scale(0.18)' },
          { opacity: 0.95, transform: 'scale(0.92)', offset: 0.2 },
          { opacity: 0, transform: 'scale(1.42)' }
        ],
        {
          duration: duracaoImpacto,
          delay: delayImpacto,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'both'
        }
      )
    );

    if (elEstrela) {
      animacoes.push(
        elEstrela.animate(
          [
            { opacity: 0, transform: 'rotate(0deg) scale(0.2)' },
            { opacity: 1, transform: 'rotate(14deg) scale(1.16)', offset: 0.24 },
            { opacity: 0, transform: 'rotate(34deg) scale(0.45)' }
          ],
          {
            duration: Math.round(duracaoImpacto * 0.85),
            delay: delayImpacto,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'both'
          }
        )
      );
    }

    if (elOnda) {
      animacoes.push(
        elOnda.animate(
          [
            { opacity: 0, transform: 'scale(0.22)' },
            { opacity: 0.9, transform: 'scale(0.75)', offset: 0.18 },
            { opacity: 0, transform: 'scale(1.88)' }
          ],
          {
            duration: duracaoImpacto,
            delay: delayImpacto,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'both'
          }
        )
      );
    }

    estilhacos.forEach((e, i) => {
      const el = elsEstilhacos[i];
      if (!el) return;
      const rad = (e.ang * Math.PI) / 180;
      const tx = Math.cos(rad) * e.dist;
      const ty = Math.sin(rad) * e.dist;
      animacoes.push(
        el.animate(
          [
            { opacity: 0, transform: `translate(0px, 0px) rotate(${e.ang}deg) scale(0.35)` },
            {
              opacity: 1,
              transform: `translate(${(tx * 0.42).toFixed(1)}px, ${(ty * 0.42).toFixed(1)}px) rotate(${e.ang}deg) scale(${e.escala})`,
              offset: 0.22
            },
            {
              opacity: 0,
              transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${e.ang}deg) scale(0.15)`
            }
          ],
          {
            duration: duracaoImpacto - e.atraso,
            delay: delayImpacto + e.atraso,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'both'
          }
        )
      );
    });

    const timerFim = window.setTimeout(finalizar, duracaoTotal);

    return () => {
      cancelado = true;
      window.clearTimeout(timerFim);
      for (const anim of animacoes) {
        anim.cancel();
      }
    };
  });
</script>

{#if visivel}
  <div class="wf-projetil-palco" style:--wf-proj-cor={cor} aria-hidden="true">
    <!-- Fase 1: Orbe + cauda em voo -->
    <svg
      class="wf-projetil-voo"
      bind:this={elVooSvg}
      width="160"
      height="80"
      viewBox="-120 -40 160 80"
    >
      <defs>
        <linearGradient id="{uid}-cauda-ext" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="var(--wf-proj-cor)" stop-opacity="0" />
          <stop offset="55%" stop-color="var(--wf-proj-cor)" stop-opacity="0.32" />
          <stop offset="100%" stop-color="var(--wf-proj-cor)" stop-opacity="0.78" />
        </linearGradient>

        <linearGradient id="{uid}-cauda-int" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="60%" stop-color="var(--wf-proj-cor)" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.95" />
        </linearGradient>

        <radialGradient id="{uid}-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--wf-proj-cor)" stop-opacity="0.62" />
          <stop offset="55%" stop-color="var(--wf-proj-cor)" stop-opacity="0.2" />
          <stop offset="100%" stop-color="var(--wf-proj-cor)" stop-opacity="0" />
        </radialGradient>

        <radialGradient id="{uid}-orbe" cx="42%" cy="42%" r="55%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
          <stop offset="48%" stop-color="var(--wf-proj-cor)" stop-opacity="0.98" />
          <stop offset="100%" stop-color="var(--wf-proj-cor)" stop-opacity="0.2" />
        </radialGradient>
      </defs>

      <!-- Rastro / cauda de energia -->
      <g class="wf-camada" bind:this={elCauda}>
        <path
          d="M -110 0 C -72 -14, -32 -14, 6 -7 C 12 -5, 12 5, 6 7 C -32 14, -72 14, -110 0 Z"
          fill="url(#{uid}-cauda-ext)"
        />
        <path
          d="M -78 0 C -46 -6, -18 -6, 6 -3 C 9 -2, 9 2, 6 3 C -18 6, -46 6, -78 0 Z"
          fill="url(#{uid}-cauda-int)"
        />
      </g>

      <!-- Partículas desprendendo da cauda -->
      {#each particulasRastro as p, i (i)}
        <g class="wf-camada" bind:this={elsRastro[i]}>
          <circle
            cx="0"
            cy="0"
            r={p.r}
            fill={i % 2 === 0 ? '#ffffff' : 'var(--wf-proj-cor)'}
          />
        </g>
      {/each}

      <!-- Anel rúnico rotativo ao redor do orbe -->
      <g class="wf-camada" bind:this={elAnelRunico}>
        <path
          d="M -10 -10 A 14 14 0 0 1 10 -10"
          fill="none"
          stroke="#ffffff"
          stroke-width="1.3"
          stroke-linecap="round"
          opacity="0.72"
        />
        <path
          d="M 10 10 A 14 14 0 0 1 -10 10"
          fill="none"
          stroke="var(--wf-proj-cor)"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.9"
        />
      </g>

      <!-- Núcleo luminoso do orbe -->
      <g class="wf-camada" bind:this={elNucleoOrbe}>
        <circle cx="0" cy="0" r="24" fill="url(#{uid}-halo)" />
        <circle cx="0" cy="0" r="10.5" fill="url(#{uid}-orbe)" />
        <polygon points="0,-7 1.8,-1.8 8,0 1.8,1.8 0,7 -1.8,1.8 -8,0 -1.8,-1.8" fill="#ffffff" opacity="0.92" />
      </g>
    </svg>

    <!-- Fase 2: Estouro / impacto no alvo -->
    <svg
      class="wf-projetil-impacto"
      width="140"
      height="140"
      viewBox="-70 -70 140 140"
      style:transform="translate3d({para.x}px, {para.y}px, 0)"
    >
      <defs>
        <radialGradient id="{uid}-flash" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98" />
          <stop offset="40%" stop-color="var(--wf-proj-cor)" stop-opacity="0.72" />
          <stop offset="100%" stop-color="var(--wf-proj-cor)" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Flash radial -->
      <g class="wf-camada wf-oculto-inicial" bind:this={elFlash}>
        <circle cx="0" cy="0" r="36" fill="url(#{uid}-flash)" />
      </g>

      <!-- Onda de choque vetorial -->
      <g class="wf-camada wf-oculto-inicial" bind:this={elOnda}>
        <circle
          cx="0"
          cy="0"
          r="28"
          fill="none"
          stroke="var(--wf-proj-cor)"
          stroke-width="2.4"
        />
        <circle
          cx="0"
          cy="0"
          r="24"
          fill="none"
          stroke="#ffffff"
          stroke-width="1"
          opacity="0.65"
        />
      </g>

      <!-- Estrela de impacto central -->
      <g class="wf-camada wf-oculto-inicial" bind:this={elEstrela}>
        <polygon
          points="0,-28 5,-5 28,0 5,5 0,28 -5,5 -28,0 -5,-5"
          fill="var(--wf-proj-cor)"
        />
        <polygon
          points="0,-19 3.2,-3.2 19,0 3.2,3.2 0,19 -3.2,3.2 -19,0 -3.2,-3.2"
          fill="#ffffff"
        />
      </g>

      <!-- Centelhas radiais -->
      {#each estilhacos as _, i (i)}
        <g class="wf-camada wf-oculto-inicial" bind:this={elsEstilhacos[i]}>
          <polygon
            points="-7,0 0,-2.4 9,0 0,2.4"
            fill={i % 2 === 0 ? '#ffffff' : 'var(--wf-proj-cor)'}
          />
        </g>
      {/each}
    </svg>
  </div>
{/if}

<style>
  .wf-projetil-palco {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    overflow: visible;
    pointer-events: none;
  }

  .wf-projetil-voo {
    position: absolute;
    left: -120px;
    top: -40px;
    overflow: visible;
    transform-origin: 120px 40px;
    will-change: transform, opacity;
  }

  .wf-projetil-impacto {
    position: absolute;
    left: -70px;
    top: -70px;
    overflow: visible;
  }

  .wf-camada {
    transform-box: view-box;
    transform-origin: 0 0;
    will-change: transform, opacity;
  }

  .wf-oculto-inicial {
    opacity: 0;
  }
</style>
