<script lang="ts">
  // Cartão da ação de combate no chat: quem, contra quem, rolagem, dano, reduções e estado. O que não chegou pela rede
  // (Defesa e PV de ameaça, atacante escondido) simplesmente não está no cartão.
  import { Undo2, Swords, Wand2, Dices, CircleOff, Hand } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { NOME_TIPO_DANO } from '../regras/defesas';
  import { dadosNoTexto, type DadoNoTexto } from '../regras/magias/ameaca';
  import { linhasDoCartao, type CartaoAcao } from './cartaoAcao';

  let { cartao, ondesfazer, naFila = false, onresolver, onencerrar }: {
    cartao: CartaoAcao;
    /** só o mestre, e só enquanto dá para desfazer */
    ondesfazer?: () => void;
    /** só o mestre: abrir o painel para aplicar à mão (`dado`: o que foi clicado) */
    onresolver?: (dado?: DadoNoTexto) => void;
    /** só o mestre, enquanto a magia mantém algo nos alvos */
    onencerrar?: () => void;
    /** o jogador alvo está offline: o dano espera ele voltar */
    naFila?: boolean;
  } = $props();

  const linhas = $derived(linhasDoCartao(cartao, (id) => catalogo.condicoes[id]?.nome ?? id));
  const estado = $derived(linhas[linhas.length - 1]);

  const magia = $derived(cartao.magia);
  /** há o que o mestre resolver: magia manual ou parcial, aprimoramento manual ou habilidade fora do livro */
  const aMao = $derived(!!magia && !magia.aplicacao && !!(magia.texto || magia.manuais?.length || magia.magia === 'habilidade'));
  const dados = $derived.by(() => {
    if (!magia || !aMao || !onresolver) return [];
    // o número do bloco da ameaça vale no lugar do número do livro
    const doBloco = dadosNoTexto(magia.textoMestre);
    return doBloco.length ? doBloco : dadosNoTexto(magia.texto, ...(magia.manuais ?? []));
  });
  const rotuloDado = (d: DadoNoTexto) => `${d.extra ? '+' : ''}${d.expr}${d.natureza === 'cura' ? ' cura' : d.natureza === 'pv_temp' ? ' PV temp.' : d.tipo ? ` ${NOME_TIPO_DANO[d.tipo].toLowerCase()}` : ''}`;
</script>

<div class="msg acao cartao-combate" class:acertou={cartao.acertou === true} class:errou={cartao.acertou === false} class:apagado={cartao.estado === 'desfeito' || cartao.estado === 'recusado'}>
  <div class="titulo">{#if cartao.magia}<Wand2 size={13} />{:else}<Swords size={13} />{/if} <span>{linhas[0]}</span></div>
  {#each linhas.slice(1, -1) as l, i (i)}<div class="linha">{l}</div>{/each}
  {#if magia && !magia.aplicacao && (magia.texto || magia.textoMestre)}
    <details class="texto-magia">
      <summary>Texto</summary>
      {#if magia.textoMestre}<p><b>No bloco (só você vê):</b> {magia.textoMestre}</p>{/if}
      {#if magia.texto}<p>{magia.texto}</p>{/if}
    </details>
  {/if}
  {#if onresolver && aMao}
    <div class="a-mao">
      {#each dados as d, i (i)}<button type="button" class="dado" title="Rolar {d.expr} e aplicar à mão" aria-label="Rolar {rotuloDado(d)}" onclick={() => onresolver(d)}><Dices size={11} /> {rotuloDado(d)}</button>{/each}
      <button type="button" class="dado" onclick={() => onresolver()}><Hand size={11} /> Resolver à mão</button>
    </div>
  {/if}
  <div class="rodape">
    <span class="estado">{estado}</span>
    {#if cartao.oculto && (cartao.magia ? cartao.atacante !== 'Atacante oculto' : cartao.d20 !== 0)}<span class="selo">oculto dos jogadores</span>{/if}
    {#if naFila}<span class="selo fila">na fila (offline)</span>{/if}
    {#if onencerrar}<button type="button" class="desfazer" onclick={onencerrar} title="Encerrar: tira as condições e os PV temporários que a magia pôs (dano, cura e PM ficam)"><CircleOff size={12} /> Encerrar magia</button>{/if}
    {#if ondesfazer}<button type="button" class="desfazer" onclick={ondesfazer} title={cartao.magia ? 'Desfazer: devolve PM, PV e condições' : 'Desfazer: devolve o dano'}><Undo2 size={12} /> Desfazer</button>{/if}
  </div>
</div>

<style>
  .cartao-combate { display: flex; flex-direction: column; gap: 3px; padding: 7px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); font-size: 12.5px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  /* acerto e erro estão escritos no cartão; a borda inteira só reforça */
  .acertou { border-color: color-mix(in srgb, var(--sage) 55%, var(--borda)); }
  .errou { border-color: color-mix(in srgb, var(--aviso) 55%, var(--borda)); }
  .apagado .titulo, .apagado .linha { opacity: 0.6; }
  .titulo { display: flex; gap: 6px; align-items: baseline; font-weight: 600; }
  .titulo :global(svg) { flex: none; align-self: center; }
  .linha { color: var(--texto-2); }
  .rodape { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 2px; font-size: 11.5px; color: var(--muted); }
  .selo { padding: 0 6px; border: 1px solid var(--borda-forte); border-radius: var(--raio-pilula); }
  .fila { border-color: var(--aviso); color: var(--aviso); }
  .desfazer { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding: 3px 9px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 11.5px; cursor: pointer; }
  .desfazer:hover { background: var(--hover); }
  /* com os dois botões, só o primeiro empurra para a direita */
  .desfazer + .desfazer { margin-left: 0; }
  .a-mao { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .dado { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .dado:hover { border-color: var(--sage); background: var(--sel); }
  .texto-magia { font-size: 11.5px; color: var(--texto-2); }
  .texto-magia summary { cursor: pointer; }
  .texto-magia p { margin: 3px 0 0; white-space: pre-wrap; max-height: 140px; overflow-y: auto; }
</style>
