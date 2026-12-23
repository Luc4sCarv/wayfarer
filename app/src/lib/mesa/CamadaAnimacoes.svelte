<script lang="ts">
  // Animações de combate sobre o mapa: só tocam se o alvo aparece nesta tela, acompanham o zoom e o arrasto e nunca
  // recebem cliques. Os componentes chegam por import dinâmico (registro).
  import { animacoesDoAtaque, carregarAnimacao, type ComponenteAnim, type PassoAnimacao } from '../animacoes/registro';
  import { definirFpsAnimacoes, prefereMovimentoReduzido } from '../animacoes/motor-canvas';
  import { passosDaMagia, type PassoMagia } from '../animacoes/magia';
  import { metrosPorCelula } from '../regras/magias/area';
  import { propsFx } from './fx';
  import { configMesa } from '../configMesa';
  import type { CartaoAcao } from './cartaoAcao';
  import { todosTokens, type Token } from './tokens';
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';

  let { pagina, vista }: { pagina: Pagina; vista: VistaMapa } = $props();

  interface Tocando {
    k: number;
    nome: string;
    Comp: ComponenteAnim;
    props: Record<string, unknown>;
    /** zoom em que as medidas foram tiradas */
    z: number;
  }
  let tocando = $state.raw<Tocando[]>([]);
  let proximo = 0;
  const tirar = (k: number) => (tocando = tocando.filter((t) => t.k !== k));

  const tokenDe = (id: string | undefined): Token | undefined => (id ? todosTokens(pagina).find((x) => x.token.id === id)?.token : undefined);

  /** a magia: só os tokens que esta tela vê entram */
  function tocarMagia(c: CartaoAcao) {
    const passos = passosDaMagia(c, {
      celulaPx: pagina.celulaPx,
      metrosPorCelula: metrosPorCelula(pagina.escala.valor, pagina.escala.unidade),
      token: (id) => tokenDe(id) ?? null,
    });
    for (const p of passos) void iniciarMagia(p);
  }
  async function iniciarMagia(passo: PassoMagia) {
    const Comp = await carregarAnimacao(passo.nome);
    if (!Comp) return;
    const z = vista.zoom;
    const k = ++proximo;
    tocando = [...tocando, { k, nome: passo.nome, Comp, props: { ...propsFx(passo.ev, z, pagina.celulaPx, $configMesa.qualidadeCombate), onfim: () => tirar(k) }, z }];
    setTimeout(() => tirar(k), 12000);
  }

  export function tocar(c: CartaoAcao) {
    const cfg = $configMesa;
    if (c.magia) {
      if (!cfg.animacoes || prefereMovimentoReduzido() || c.magia.cena.pagina !== pagina.id) return;
      definirFpsAnimacoes(cfg.fpsCombate);
      return tocarMagia(c);
    }
    if (!cfg.animacoes || prefereMovimentoReduzido() || !c.cena || c.cena.pagina !== pagina.id) return;
    const alvo = tokenDe(c.cena.alvo);
    if (!alvo) return; // quem não vê o alvo não vê a animação
    const de = tokenDe(c.cena.de);
    definirFpsAnimacoes(cfg.fpsCombate);
    for (const passo of animacoesDoAtaque(c, !!de)) void iniciar(passo, alvo, de);
  }

  async function iniciar(passo: PassoAnimacao, alvo: Token, de: Token | undefined) {
    const Comp = await carregarAnimacao(passo.nome);
    if (!Comp) return;
    const z = vista.zoom;
    const lado = alvo.celulas * pagina.celulaPx * z;
    const tamanho = Math.min(420, Math.max(72, lado * (passo.nome === 'AnimCritico' ? 1.9 : 1.6)));
    const para = { x: alvo.x * z, y: alvo.y * z };
    const props: Record<string, unknown> = passo.projetil && de
      ? { de: { x: de.x * z, y: de.y * z }, para, tipo: passo.projetil, tamanho: Math.min(90, Math.max(24, lado * 0.7)) }
      : { x: para.x, y: para.y, tamanho };
    const k = ++proximo;
    tocando = [...tocando, { k, nome: passo.nome, Comp, props: { ...props, qualidade: $configMesa.qualidadeCombate, onfim: () => tirar(k) }, z }];
    setTimeout(() => tirar(k), 8000); // garantia: nada fica preso na tela
  }
</script>

<div class="anims" aria-hidden="true">
  {#each tocando as t (t.k)}
    <div class="anim" data-anim={t.nome} style="transform: translate({vista.x}px, {vista.y}px) scale({vista.zoom / t.z})">
      <t.Comp {...t.props} />
    </div>
  {/each}
</div>

<style>
  .anims { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
  .anim { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .anim :global(*) { pointer-events: none; }
</style>
