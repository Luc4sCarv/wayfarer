<script lang="ts">
  // Prévia no painel: o efeito escolhido, com os ajustes atuais, num quadro pequeno, repetindo com uma pausa.
  import { carregarAnimacao, type ComponenteAnim } from '../animacoes/registro';
  import { prefereMovimentoReduzido } from '../animacoes/motor-canvas';
  import { configMesa } from '../configMesa';
  import { efeitoFx, extensaoFx, propsFx, type AjustesGuardados, type EventoFx } from './fx';

  let { efeito, ajustes }: { efeito: string; ajustes: AjustesGuardados } = $props();
  const L = 268;
  const A = 130;

  const parado = $derived(!$configMesa.animacoes || prefereMovimentoReduzido());
  let cena = $state.raw<{ k: number; Comp: ComponenteAnim; props: Record<string, unknown> } | null>(null);
  let k = 0;
  let pedido = 0;

  async function tocar(id: string, a: AjustesGuardados) {
    const d = efeitoFx(id)!;
    const meu = ++pedido;
    const Comp = await carregarAnimacao('Anim' + d.comp);
    if (!Comp || meu !== pedido) return;
    const ev: EventoFx = { id: 'previa', de: '', pagina: '', efeito: id, x: L / 2, y: A / 2, ajustes: a, continuo: false };
    // o cone abre para os lados: encurta até a boca caber na altura
    const comprimento = d.cone ? Math.min(L - 80, (A / 2 - 8) / Math.tan(((a.abertura ?? 60) * Math.PI) / 360)) : L - 80;
    if (d.alvo !== 'ponto') Object.assign(ev, { x: 36, x2: 36 + Math.max(24, comprimento), y2: A / 2 });
    // o quadrado da grade encolhe até o efeito caber no quadro
    const medida = extensaoFx({ ...ev, x2: undefined }, 1);
    const celula = Math.min(32, (d.alvo === 'ponto' ? A - 8 : A * 0.7) / medida);
    const n = ++k;
    const onfim = () => {
      if (cena?.k !== n) return;
      cena = null;
      setTimeout(() => { if (meu === pedido) void tocar(id, a); }, a.repetir ? 350 : 1200);
    };
    const props = { ...propsFx(ev, 1, celula, $configMesa.qualidadeCombate), onfim };
    cena = { k: n, Comp, props };
  }

  $effect(() => {
    const id = efeito;
    const a = ajustes;
    if (parado) return void (cena = null);
    // espera o controle deslizante sossegar para não recriar o desenho a cada passo
    const t = setTimeout(() => void tocar(id, a), 200);
    return () => {
      clearTimeout(t);
      pedido++;
      cena = null;
    };
  });
</script>

<div class="previa" data-previa={efeito} style="height:{A}px">
  {#if parado}
    <span class="aviso">Animações desligadas nas Configurações.</span>
  {:else}
    {#if cena}
      {#key cena.k}
        <div class="palco" aria-hidden="true"><cena.Comp {...cena.props} /></div>
      {/key}
    {/if}
  {/if}
</div>

<style>
  .previa { position: relative; flex: none; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); }
  .palco { position: absolute; inset: 0; pointer-events: none; }
  .palco :global(*) { pointer-events: none; }
  .aviso { display: grid; place-items: center; height: 100%; color: var(--muted); font-size: 12px; text-align: center; padding: 0 8px; }
</style>
