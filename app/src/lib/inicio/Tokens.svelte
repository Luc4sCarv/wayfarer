<script lang="ts">
  // Tela "Tokens": a moldura do token de cada personagem (e das barras de PV/PM que a acompanham). Fica na ficha e vai à mesa
  // no resumo público do personagem.
  import { inicialDe } from '../fichaUi';
  import type { FichaSalva } from '../fichas';
  import type { Ficha } from '../regras/tipos';
  import { MOLDURAS, ehMoldura, type MolduraId } from '../regras/molduras';
  import { miniaturaDoRetrato } from '../rede/miniatura';
  import { BARRAS_MOLDURA, BARRAS_PADRAO, urlMoldura } from '../mesa/moldurasSvg';

  let { fichas, onmudar }: { fichas: FichaSalva[]; onmudar: (id: string, f: Ficha) => void } = $props();

  let escolhido = $state('');
  const atual = $derived(fichas.find((s) => s.id === escolhido) ?? fichas[0] ?? null);
  const moldura = $derived(atual && ehMoldura(atual.ficha.moldura) ? atual.ficha.moldura : undefined);
  const barras = $derived(moldura ? BARRAS_MOLDURA[moldura] : BARRAS_PADRAO);
  const nome = (s: FichaSalva) => s.ficha.nome.trim() || 'Sem nome';

  let foto = $state<string | undefined>();
  const retrato = $derived(atual?.ficha.retrato);
  $effect(() => {
    const rel = retrato;
    foto = undefined;
    if (rel) void miniaturaDoRetrato(rel).then((u) => rel === retrato && (foto = u)).catch(() => {});
  });

  function escolher(m: MolduraId | undefined) {
    if (!atual) return;
    const f: Ficha = { ...atual.ficha };
    if (m) f.moldura = m;
    else delete f.moldura;
    onmudar(atual.id, f);
  }
</script>

{#snippet token(id: MolduraId | undefined, lado: number)}
  <span class="tk" style="width:{lado}px; height:{lado}px">
    <span class="miolo" class:sem={!id} style="font-size:{lado * 0.4}px">{#if foto}<img src={foto} alt="" />{:else}{inicialDe(atual ? nome(atual) : '?')}{/if}</span>
    {#if id}<img class="aro" src={urlMoldura(id)} alt="" />{/if}
  </span>
{/snippet}

<div class="tokens">
  <h1>Tokens</h1>
  <p class="sobre">Escolha a moldura do token de cada personagem. As barras de PV e PM acompanham o estilo, e o grupo vê na mesa.</p>
  {#if !atual}
    <p class="vazio">Você ainda não tem personagens. Crie um em Fichas e volte aqui.</p>
  {:else}
    <div class="grade">
      <ul class="quem" aria-label="Personagens">
        {#each fichas as s (s.id)}
          <li><button type="button" class:on={s.id === atual.id} aria-pressed={s.id === atual.id} onclick={() => (escolhido = s.id)}>{nome(s)}</button></li>
        {/each}
      </ul>
      <div class="lado">
        <div class="previa" role="img" aria-label="Prévia do token de {nome(atual)}">
          {#each [['pv', 0.7], ['pm', 0.45]] as const as [k, frac] (k)}
            <span class="barra" class:redonda={barras.redonda} style="background:{barras.trilho}; border-color:{barras.borda}"><i style="width:{frac * 100}%; background:{barras[k]}"></i></span>
          {/each}
          {@render token(moldura, 132)}
          <span class="nome">{nome(atual)}</span>
        </div>
        <div class="opcoes" role="group" aria-label="Molduras">
          <button type="button" class="op" class:on={!moldura} aria-pressed={!moldura} onclick={() => escolher(undefined)}>{@render token(undefined, 56)}<span>Sem moldura</span></button>
          {#each MOLDURAS as m (m.id)}
            <button type="button" class="op" class:on={moldura === m.id} aria-pressed={moldura === m.id} onclick={() => escolher(m.id)}>{@render token(m.id, 56)}<span>{m.nome}</span></button>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .tokens { max-width: 900px; margin: 0 auto; }
  h1 { margin: 0 0 4px; font-family: var(--serif); font-weight: 400; font-size: 24px; }
  .sobre, .vazio { margin: 0 0 14px; color: var(--muted); font-size: 13.5px; }
  .grade { display: flex; gap: 20px; align-items: flex-start; }
  .quem { flex: none; width: 200px; margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .quem button { width: 100%; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; overflow-wrap: anywhere; cursor: pointer; }
  .quem button:hover { background: var(--hover); }
  .quem button.on, .op.on { background: var(--sel); border-color: var(--sage); }
  button:focus-visible { outline: 2px solid var(--sage); outline-offset: 1px; }
  .lado { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
  /* o fundo imita um mapa, para julgar a moldura como ela vai aparecer */
  .previa { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 16px; border: 1px solid var(--borda); border-radius: var(--raio-m); background: var(--mapa); }
  .barra { display: block; width: 120px; height: 7px; border: 1px solid; box-sizing: content-box; }
  .barra.redonda, .barra.redonda i { border-radius: var(--raio-pilula); }
  .barra i { display: block; height: 100%; }
  .previa .tk { margin-top: 16px; }
  .nome { margin-top: 16px; max-width: 100%; padding: 2px 8px; border-radius: var(--raio-xs); background: rgba(0, 0, 0, 0.7); color: #fff; font-size: 12px; font-weight: 600; overflow-wrap: anywhere; text-align: center; }
  .tk { position: relative; display: block; flex: none; }
  .miolo { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 50%; background: #1b1b1b; color: #fff; font-weight: 600; overflow: hidden; }
  .miolo.sem { box-shadow: inset 0 0 0 3px #4f8fe0; }
  .miolo img { width: 100%; height: 100%; object-fit: cover; }
  .aro { position: absolute; left: -10%; top: -10%; width: 120%; height: 120%; max-width: none; pointer-events: none; }
  .opcoes { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
  .op { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 14px 4px 8px; border: 1px solid var(--borda); border-radius: var(--raio-m); background: none; color: var(--texto); font: inherit; font-size: 12px; cursor: pointer; }
  .op:hover { background: var(--hover); }
  @media (max-width: 800px) {
    .grade { flex-direction: column; }
    .quem { width: 100%; flex-direction: row; flex-wrap: wrap; }
    .quem button { width: auto; }
    .lado { width: 100%; }
  }
</style>
