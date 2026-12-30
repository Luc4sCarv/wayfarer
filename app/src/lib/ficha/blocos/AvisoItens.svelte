<script lang="ts">
  // Ficha antiga: em vez de mudar os números calada, mostra o que mudaria (itens; desde a F2b, poderes, origem, raça e
  // divindade; desde a F2c, classes), agrupado, e deixa a pessoa decidir. Uma vez só.
  import { tick } from 'svelte';
  import { carregarMagias, catalogo } from '../../conteudo';
  import { avisoItens, responderAviso, type Grupo } from '../../regras/antesDepois';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const pendente = $derived(ficha.itensNaConta === undefined || ficha.poderesNaConta === undefined || ficha.classesNaConta === undefined || ficha.magicosNaConta === undefined);
  // as magias dadas por poderes só aparecem com o catálogo delas carregado
  let magias = $state(false);
  void carregarMagias().then(() => (magias = true));
  const aviso = $derived(pendente && magias ? avisoItens(ficha, catalogo) : null);
  // quem pôs um item por aqui continua vendo o aviso até responder
  let pus = $state(false);
  const mostrar = $derived(!!aviso && (pus || aviso.mudancas.length > 0 || aviso.aEquipar.length > 0 || aviso.novidades.length > 0));
  // nada muda: não há o que perguntar
  $effect(() => {
    if (aviso && !mostrar) responderAviso(ficha, catalogo, true);
  });
  const GRUPOS: [Grupo, string][] = [['numeros', 'PV, PM, Defesa e afins'], ['atributos', 'Atributos'], ['pericias', 'Perícias'], ['ataques', 'Ataques']];
  /** o que passa a somar, por pendência */
  const oQue = $derived([
    ...(aviso?.poderes ? ['poderes gerais, concedidos e da Tormenta, origem, raça e divindade'] : []),
    ...(aviso?.classes ? ['habilidades e poderes de classe'] : []),
    ...(aviso?.itens ? ['itens, armaduras e melhorias'] : []),
    ...(aviso?.magicos ? ['itens mágicos (encantos, itens específicos, acessórios e poções)'] : []),
  ]);
  const titulo = $derived(
    aviso?.poderes ? (aviso.itens ? 'Itens e poderes agora entram na conta' : 'Poderes, origem e raça agora entram na conta')
      : aviso?.classes ? (aviso.itens ? 'Itens e classes agora entram na conta' : 'As habilidades de classe agora entram na conta')
        : aviso?.itens ? 'Os itens agora entram na conta' : 'Os itens mágicos agora entram na conta');
  const frase = $derived(oQue.join('; ').replace(/^./, (x) => x.toUpperCase()));
  let aceitar = $state<HTMLButtonElement>();
  async function adicionar(id: string) {
    pus = true;
    const linha = ficha.itens.find((x) => x.id === id && !x.magico);
    if (linha) linha.quantidade = 1;
    else ficha.itens.push({ id, quantidade: 1 });
    await tick();
    aceitar?.focus();
  }
</script>

{#if aviso && mostrar}
  <section class="aviso-itens" aria-label={titulo} data-testid="aviso-itens">
    <h2>{titulo}</h2>
    <p>
      {frase} passam a somar sozinhos. Esta ficha foi feita antes disso: veja o que muda e escolha.
    </p>
    <div class="rolagem">
      {#if aviso.mudancas.length}
        {#each GRUPOS as [grupo, nome] (grupo)}
          {@const doGrupo = aviso.mudancas.filter((m) => m.grupo === grupo)}
          {#if doGrupo.length}
            <h3>{nome}</h3>
            <ul class="mudancas">
              {#each doGrupo as m (m.rotulo)}
                <li><span>{m.rotulo}</span> <span class="num">{m.antes} → <b>{m.depois}</b></span>{#if m.origem}<span class="mut de">({m.origem})</span>{/if}</li>
              {/each}
            </ul>
          {/if}
        {/each}
      {:else}
        <p class="mut">Nenhum número muda agora.</p>
      {/if}
      {#each aviso.novidades as g (g.titulo)}
        <h3>{g.titulo}</h3>
        <ul class="mudancas">{#each g.lista as t}<li>{t}</li>{/each}</ul>
      {/each}
    </div>
    {#if aviso.faltas.length}
      <ul class="faltas">
        {#each aviso.faltas as x (x.id)}
          <li>{x.texto} <button type="button" onclick={() => adicionar(x.id)}>Adicionar {x.nome}</button></li>
        {/each}
      </ul>
    {/if}
    {#if aviso.aEquipar.length}
      <p>Depois de aceitar, marque em <b>Equipamento › Em uso</b> o que o personagem veste e empunha. Só aí contam:</p>
      <ul>{#each aviso.aEquipar as t}<li>{t}</li>{/each}</ul>
    {/if}
    <p class="botoes">
      <button type="button" class="aceitar" bind:this={aceitar} onclick={() => responderAviso(ficha, catalogo, true)}>Aceitar</button>
      <button type="button" onclick={() => responderAviso(ficha, catalogo, false)}>Manter tudo desligado</button>
    </p>
    <p class="mut peq">Dá para ligar depois em {aviso.poderes || aviso.classes ? 'Habilidades' : ''}{(aviso.poderes || aviso.classes) && (aviso.itens || aviso.magicos) ? ' e em ' : ''}{aviso.itens || aviso.magicos ? 'Equipamento › Em uso' : ''}.</p>
  </section>
{/if}

<style>
  .aviso-itens { border: 1px solid var(--f-aviso); border-radius: var(--f-raio); background: var(--f-bloco); padding: 6px 10px; margin: 0 0 6px; min-width: 0; }
  h2 { margin-top: 0; }
  h3 { margin: 6px 0 1px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--f-muted); }
  .rolagem { max-height: 45vh; overflow: auto; }
  .mudancas { list-style: none; margin: 0 0 4px; padding: 0 !important; font-size: 12.5px; }
  .mudancas li { padding: 2px 0; border-top: 1px solid var(--f-linha-suave); overflow-wrap: anywhere; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .de { margin-left: 5px; }
  .faltas { font-size: 12.5px; }
  .faltas li { margin-bottom: 2px; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .aceitar { background: var(--f-solido) !important; border-color: var(--f-solido) !important; color: var(--f-sobre-acento) !important; font-weight: 600; }
</style>
