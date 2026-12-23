<script lang="ts">
  // Efeitos do menu FX sobre o mapa: presos ao ponto da página (acompanham zoom e arrasto), nunca recebem clique e param de
  // tocar com "Animações" desligado ou movimento reduzido. Os contínuos (repetir e aura persistente) seguem a lista `ativos`.
  import { untrack } from 'svelte';
  import { carregarAnimacao, type ComponenteAnim } from '../animacoes/registro';
  import { definirFpsAnimacoes, prefereMovimentoReduzido } from '../animacoes/motor-canvas';
  import { configMesa } from '../configMesa';
  import { MAX_FX_TELA, efeitoFx, extensaoFx, propsFx, zoomDeDesenho, type EventoFx } from './fx';
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';

  let { pagina, vista, ativos = [] }: { pagina: Pagina; vista: VistaMapa; ativos?: EventoFx[] } = $props();

  interface Tocando {
    k: number;
    ev: EventoFx;
    nome: string;
    Comp: ComponenteAnim;
    props: Record<string, unknown>;
    /** zoom em que foi desenhado */
    z: number;
  }
  let tocando = $state.raw<Tocando[]>([]);
  let proximo = 0;
  /** contínuos que têm uma instância tocando, carregando ou esperando a próxima volta */
  const vivos = new Set<string>();
  const tirar = (k: number) => (tocando = tocando.filter((t) => t.k !== k));
  const parado = () => !$configMesa.animacoes || prefereMovimentoReduzido();
  const ligado = (id: string) => ativos.some((a) => a.id === id && a.pagina === pagina.id);

  export function tocar(ev: EventoFx) {
    if (ev.pagina === pagina.id) void iniciar(ev);
  }

  async function iniciar(ev: EventoFx) {
    const def = efeitoFx(ev.efeito);
    if (!def || parado()) return;
    const nome = 'Anim' + def.comp;
    const Comp = await carregarAnimacao(nome);
    if (!Comp || parado() || ev.pagina !== pagina.id || (ev.continuo && !ligado(ev.id))) return void vivos.delete(ev.id);
    // limite na tela: sai o mais antigo que não é contínuo; se só houver contínuos, este não entra
    if (tocando.length >= MAX_FX_TELA[$configMesa.qualidadeCombate]) {
      const velho = tocando.find((t) => !t.ev.continuo);
      if (!velho) return void vivos.delete(ev.id);
      tirar(velho.k);
    }
    definirFpsAnimacoes($configMesa.fpsCombate);
    const z = zoomDeDesenho(vista.zoom, extensaoFx(ev, pagina.celulaPx));
    const k = ++proximo;
    const props = { ...propsFx(ev, z, pagina.celulaPx, $configMesa.qualidadeCombate), onfim: () => fim(k) };
    tocando = [...tocando, { k, ev, nome, Comp, props, z }];
    if (!ev.ajustes.persistente) setTimeout(() => fim(k), 8000); // garantia: nada fica preso na tela
  }

  function fim(k: number) {
    const t = tocando.find((x) => x.k === k);
    if (!t) return;
    tirar(k);
    if (!t.ev.continuo) return;
    // próxima volta do "repetir"
    setTimeout(() => {
      if (ligado(t.ev.id) && !tocando.some((x) => x.ev.id === t.ev.id)) void iniciar(t.ev);
      else if (!ligado(t.ev.id)) vivos.delete(t.ev.id);
    }, 350);
  }

  $effect(() => {
    const lista = ativos.filter((a) => a.pagina === pagina.id);
    const id = pagina.id;
    const off = !$configMesa.animacoes;
    untrack(() => {
      const ids = new Set(off ? [] : lista.map((a) => a.id));
      tocando = tocando.filter((t) => !off && t.ev.pagina === id && (!t.ev.continuo || ids.has(t.ev.id)));
      for (const v of [...vivos]) if (!ids.has(v)) vivos.delete(v);
      for (const a of off ? [] : lista) {
        if (vivos.has(a.id)) continue;
        vivos.add(a.id);
        void iniciar(a);
      }
    });
  });
</script>

<div class="fx-anims" aria-hidden="true">
  {#each tocando as t (t.k)}
    <div class="fx-anim" data-fx={t.ev.efeito} data-fxid={t.ev.id} data-x={t.ev.x} data-y={t.ev.y} data-x2={t.ev.x2} data-y2={t.ev.y2} data-cor={t.ev.ajustes.cor} data-ajustes={JSON.stringify(t.ev.ajustes)} style="transform: translate({vista.x}px, {vista.y}px) scale({vista.zoom / t.z})">
      <t.Comp {...t.props} />
    </div>
  {/each}
</div>

<style>
  .fx-anims { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
  .fx-anim { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .fx-anim :global(*) { pointer-events: none; }
</style>
