<script lang="ts">
  // Os mapas de um mundo: a lista, a criação (desenhar ou partir de uma imagem) e o mapa aberto.
  import { Brush, Image, Map as IconeMapa, Plus, Trash2 } from 'lucide-svelte';
  import { urlBiblioteca } from '../arquivos';
  import { escolherImagem } from '../seletorImagem';
  import EscolherTamanho from './EscolherTamanho.svelte';
  import { medidasDaImagem } from './imagemMapa';
  import { QUADRADO } from './masmorra';
  import { PADRAO, TIPOS_DE_MAPA, novoMapa, type Mapa, type Medidas, type TipoDeMapa } from './mapa';
  import MapaEditor from './MapaEditor.svelte';
  import { agoraIso } from './modelo';
  import type { Oficina } from './oficina.svelte';

  let { oficina, aberto, foco = null, onfocado, onabrir, onabrirentrada, onaviso }: {
    oficina: Oficina;
    aberto: string | null;
    foco?: string | null;
    onfocado?: () => void;
    onabrir: (id: string | null) => void;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  const mapas = $derived(oficina.mapas);
  const m = $derived(mapas.find((x) => x.id === aberto) ?? null);
  let criando = $state(false);
  /** o que se vai desenhar e de que tamanho */
  let tipo = $state<TipoDeMapa>('mundo');
  let medidas = $state.raw<Medidas>(PADRAO);
  function abrirNovo() {
    tipo = 'mundo';
    medidas = PADRAO;
    criando = true;
  }

  const nomeNovo = () => {
    let n = mapas.length + 1;
    while (mapas.some((x) => x.nome === `Mapa ${n}`)) n++;
    return `Mapa ${n}`;
  };
  function criar(mapa: Mapa) {
    oficina.fazer({ mapas: [mapa] });
    onabrir(mapa.id);
  }
  function desenhar() {
    criando = false;
    criar(novoMapa(nomeNovo(), undefined, undefined, medidas, tipo));
  }
  async function deImagem() {
    criando = false;
    const caminho = await escolherImagem({ titulo: 'Imagem do mapa' });
    if (!caminho) return;
    try {
      const n = await medidasDaImagem(urlBiblioteca(caminho));
      const nome = caminho.slice(caminho.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
      criar(novoMapa(nome || nomeNovo(), { caminho, ...n }, undefined, undefined, tipo));
    } catch (e) {
      onaviso(`Não deu para usar a imagem: ${e instanceof Error ? e.message : e}`, false);
    }
  }
  function excluir(x: Mapa) {
    oficina.fazer({ mapas: [{ ...x, apagadoEm: agoraIso() }] });
    onaviso(`O mapa “${x.nome}” foi para a lixeira.`);
  }
  const quantos = (x: Mapa) => x.itens.filter((i) => i.tipo === 'marcador').length;
  const foca = (el: HTMLButtonElement) => el.focus();
</script>

{#if m}
  <!-- um editor por mapa: ferramenta, seleção e imagem começam do zero ao trocar -->
  {#key m.id}
    <MapaEditor {oficina} id={m.id} {foco} {onfocado} onvoltar={() => onabrir(null)} {onabrirentrada} {onaviso} />
  {/key}
{:else}
  <div class="mapas">
    {#if mapas.length}
      <header>
        <h2><IconeMapa size={20} /> Mapas</h2>
        <button type="button" class="mu-b pri" onclick={abrirNovo}><Plus size={14} /> Novo mapa</button>
      </header>
      <ul>
        {#each mapas as x (x.id)}
          <li>
            <button type="button" class="abrir" onclick={() => onabrir(x.id)}>
              {#if x.imagem}<Image size={26} />{:else}<Brush size={26} />{/if}
              <strong>{x.nome}</strong>
              <small>{x.imagem ? 'De uma imagem' : 'Desenhado'} · {quantos(x)} {quantos(x) === 1 ? 'marcador' : 'marcadores'}</small>
            </button>
            <button type="button" class="mu-b ico" aria-label={`Excluir ${x.nome}`} title="Mandar para a lixeira" onclick={() => excluir(x)}><Trash2 size={15} /></button>
          </li>
        {/each}
      </ul>
    {:else}
      <div class="vazio">
        <IconeMapa size={44} />
        <p>Desenhe o seu mundo ou use um mapa que você já tem, e marque nele os lugares.</p>
        <button type="button" class="mu-b pri" onclick={abrirNovo}><Plus size={14} /> Criar um mapa</button>
      </div>
    {/if}
  </div>
{/if}

{#if criando}
  <div class="mu-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) criando = false; }}>
    <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Novo mapa" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); criando = false; } }}>
      <h2>Novo mapa</h2>
      {#if TIPOS_DE_MAPA.length > 1}
        <div class="tipos" role="group" aria-label="O que vai desenhar">
          {#each TIPOS_DE_MAPA as t (t.id)}<button type="button" class="mu-b" aria-pressed={tipo === t.id} onclick={() => (tipo = t.id)}>{t.nome}</button>{/each}
        </div>
      {/if}
      <span class="mu-rotulo">Tamanho</span>
      <EscolherTamanho inicial={PADRAO} onmudar={(m) => (medidas = m)} />
      {#if tipo === 'masmorra'}<small class="mu-vazio">{Math.ceil(medidas.largura / QUADRADO)} × {Math.ceil(medidas.altura / QUADRADO)} quadrados</small>{/if}
      <div class="dois">
        <button type="button" use:foca onclick={desenhar}><Brush size={24} /><strong>Desenhar do zero</strong><span>{tipo === 'masmorra' ? 'Salas, corredores e peças na grade.' : tipo === 'cidade' ? 'Ruas, muralhas e bairros inteiros.' : 'Pinte terra, mar e montanhas.'}</span></button>
        <button type="button" onclick={deImagem}><Image size={24} /><strong>Usar uma imagem</strong><span>Da Galeria ou do computador. O tamanho é o dela.</span></button>
      </div>
      <div class="mu-botoes"><button type="button" class="mu-b solto" onclick={() => (criando = false)}>Cancelar</button></div>
    </div>
  </div>
{/if}

<style>
  .mapas { height: 100%; overflow-y: auto; box-sizing: border-box; padding: 22px 32px; }
  header { max-width: 860px; margin: 0 auto 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  ul { max-width: 860px; margin: 0 auto; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
  li { display: flex; align-items: flex-start; gap: 6px; }
  .abrir { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 14px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .abrir:hover, .dois button:hover { background: var(--hover); border-color: var(--sage); }
  .abrir strong { font-size: 14px; overflow-wrap: anywhere; }
  .abrir small { color: var(--muted); }
  .abrir :global(svg), .dois :global(svg) { color: var(--sage); }
  .vazio { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; color: var(--muted); }
  .vazio p { margin: 0; color: var(--texto); max-width: 420px; line-height: 1.6; }
  .dois { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .dois button { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .dois span { color: var(--muted); font-size: 12.5px; }
  .tipos { display: flex; gap: 6px; }
  .tipos button[aria-pressed='true'] { border-color: var(--sage); background: var(--sel); color: var(--sage); }
</style>
