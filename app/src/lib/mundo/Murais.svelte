<script lang="ts">
  // Os murais e os fluxogramas de um mundo: a lista, e o quadro de cada um é o mesmo Quadro.svelte (o mural é o antigo
  // Diário de jogo).
  import { LayoutDashboard, Plus, Search, Trash2, Upload, Workflow } from 'lucide-svelte';
  import Quadro from '../diario/Quadro.svelte';
  import { LIMITES_CANVAS, doCanvas } from '../diario/canvas';
  import { MODELOS, doModelo } from '../diario/fluxo';
  import { buscarDiarios, novoDiario, type Diario, type Vinculo } from '../diario/modelo';
  import type { AchadoNoQuadro, MundoDoQuadro } from '../diario/mundoDoQuadro';
  import BuscarDaBiblioteca from './BuscarDaBiblioteca.svelte';
  import TrazerDoObsidian from './TrazerDoObsidian.svelte';
  import { contar, pendentesDoCanvas } from './canvasObsidian';
  import { acharCoisa, type Coisa } from './coisas';
  import Previa from './Previa.svelte';
  import { gravador } from './disco';
  import { CORES_ETIQUETA, agoraIso, muralDe, novaEntrada, tipoPorId } from './modelo';
  import type { Oficina } from './oficina.svelte';
  import { ligarEntradas } from './relacoes';
  import { textoPlano } from './texto';

  type Nomeado = { id: string; nome: string };
  let { oficina, fluxo = false, personagens, campanhas, erroSalvar, aberto, onabrir, onaviso, onabrirentrada, onabrircoisa }: {
    oficina: Oficina;
    onabrircoisa: (c: Pick<Coisa, 'tipo' | 'id'>) => void;
    /** a aba Fluxograma (a mesma tela, com formas, modelos e conectores) */
    fluxo?: boolean;
    onabrirentrada: (id: string) => void;
    personagens: Nomeado[];
    campanhas: Nomeado[];
    erroSalvar: boolean;
    aberto: string | null;
    onabrir: (id: string | null) => void;
    onaviso: (texto: string) => void;
  } = $props();

  const murais = $derived(oficina.murais);
  /** os desta aba */
  const daqui = $derived(murais.filter((x) => !!x.fluxo === fluxo));
  const d = $derived(murais.find((x) => x.id === aberto) ?? null);
  const um = $derived(fluxo ? 'fluxograma' : 'mural');

  // ---------- o que o quadro precisa saber do mundo ----------
  let responder = $state.raw<((l: AchadoNoQuadro[]) => void) | null>(null);
  function achou(l: AchadoNoQuadro[]) {
    responder?.(l);
    responder = null;
  }
  const mundo: MundoDoQuadro = {
    buscar: () => new Promise((ok) => { responder?.([]); responder = ok; }),
    coisa(c) {
      const x = acharCoisa(oficina, c.tipo, c.id);
      return x && { nome: x.nome, sub: x.sub };
    },
    abrirCoisa: (c) => onabrircoisa(c),
    entrada(id) {
      const e = oficina.entradas.get(id);
      if (!e || e.apagadaEm) return null;
      return {
        id,
        nome: e.nome,
        tipo: e.tipo,
        tipoNome: tipoPorId(oficina.meta, e.tipo).nome,
        ...(e.imagem ? { imagem: e.imagem } : {}),
        // só o texto público: o bloco do mestre nunca vai para o quadro
        resumo: textoPlano(e.texto).slice(0, 240),
        etiquetas: e.etiquetas.map((n) => ({ nome: n, cor: CORES_ETIQUETA[oficina.meta.etiquetas.find((x) => x.nome === n)?.cor ?? 0] ?? CORES_ETIQUETA[0] })),
      };
    },
    get lista() {
      return oficina.vivas.map((e) => ({ id: e.id, nome: e.nome, tipo: e.tipo, tipoNome: tipoPorId(oficina.meta, e.tipo).nome }));
    },
    relacoes: (a, b) => (oficina.relacoes.get(a) ?? []).filter((p) => p.outro.id === b).map((p) => p.rotulo),
    get relacoesSalvas() {
      return oficina.meta.relacoes;
    },
    guardarRelacao: (r) => oficina.guardarRelacao(r),
    relacionar(a, b, p) {
      const mudadas = ligarEntradas(oficina.entradas, a, b, p);
      if (!mudadas.length) return false;
      oficina.fazer({ entradas: mudadas });
      onaviso('Relação gravada na Biblioteca.');
      return true;
    },
    abrir: (id) => onabrirentrada(id),
    criar(nome) {
      const nova = novaEntrada(nome);
      oficina.fazer({ entradas: [nova] });
      return nova.id;
    },
  };
  /** o quadro que acabou de vir de um modelo ou de um Canvas */
  let recemCriado = $state.raw<string | null>(null);
  /** de onde se veio pelos cartões de nota: o voltar percorre ao contrário */
  let pilha = $state.raw<string[]>([]);
  const voltaPara = $derived(murais.find((x) => x.id === pilha.at(-1))?.titulo ?? '');
  let arrastando = $state(false);

  /** `conteudo` = falso para o que não é edição (a vista) */
  function gravar(id: string, parte: Partial<Diario>, conteudo = true) {
    const m = oficina.estado.murais.get(id);
    if (m) oficina.anotar({ murais: [{ ...m, ...parte, ...(conteudo ? { editadoEm: agoraIso() } : {}) }] });
  }
  const salvar = () => void gravador.descarregar();
  function criarDiario(titulo: string): string {
    // o "outro mural" de um cartão é sempre um mural
    const novo = muralDe(novoDiario(titulo, d?.vinculo));
    oficina.anotar({ murais: [novo] });
    return novo.id;
  }
  function abrirNota(id: string) {
    if (!aberto || !murais.some((x) => x.id === id)) return;
    pilha = [...pilha, aberto];
    onabrir(id);
  }
  function voltar() {
    let resto = pilha;
    while (resto.length && !murais.some((x) => x.id === resto.at(-1))) resto = resto.slice(0, -1);
    onabrir(resto.at(-1) ?? null);
    pilha = resto.slice(0, -1);
  }

  // ---------- lista ----------
  let busca = $state('');
  const achados = $derived(buscarDiarios(daqui, busca));
  let novoTitulo = $state('');
  let novoVinculo = $state('solto');
  const paraVinculo = (v: string): Vinculo => {
    const i = v.indexOf(':');
    return i < 0 ? { tipo: 'solto' } : { tipo: v.slice(0, i) as 'personagem' | 'campanha', id: v.slice(i + 1) };
  };
  function rotulo(v: Vinculo): string {
    if (v.tipo === 'solto') return 'Solto';
    const item = (v.tipo === 'personagem' ? personagens : campanhas).find((x) => x.id === v.id);
    const tipo = v.tipo === 'personagem' ? 'Personagem' : 'Campanha';
    return item ? `${tipo}: ${item.nome}` : `${tipo} que não existe mais`;
  }
  function por(quadro: Partial<Diario>, titulo: string) {
    const novo = muralDe({ ...novoDiario(novoTitulo || titulo, paraVinculo(novoVinculo)), ...quadro, ...(fluxo ? { fluxo: true as const } : {}) });
    oficina.fazer({ murais: [novo] });
    novoTitulo = '';
    novoVinculo = 'solto';
    pilha = [];
    recemCriado = novo.nos.length ? novo.id : null;
    onabrir(novo.id);
    return novo.id;
  }
  function criar(ev: Event) {
    ev.preventDefault();
    por({}, fluxo ? 'Fluxograma' : 'Mural');
  }
  async function importarCanvas(ev: Event) {
    const campo = ev.currentTarget as HTMLInputElement;
    const f = campo.files?.[0];
    campo.value = '';
    if (!f) return;
    erroImportar = '';
    try {
      if (f.size > LIMITES_CANVAS.arquivo) throw new Error('arquivo grande demais');
      const quadro = doCanvas(await f.text());
      const id = por(quadro, f.name.replace(/\.canvas$/i, ''));
      // o arquivo só traz os nomes das imagens e notas
      if (pendentesDoCanvas(quadro.nos).length) trazer = id;
    } catch (e) {
      erroImportar = `Não foi possível importar: ${e instanceof Error ? e.message : 'arquivo inválido'}.`;
    }
  }
  let erroImportar = $state('');
  /** o mural que está buscando os arquivos do Obsidian */
  let trazer = $state<string | null>(null);
  const oDoCanvas = $derived(trazer ? (murais.find((x) => x.id === trazer) ?? null) : null);
  function excluir(id: string, titulo: string) {
    const m = oficina.estado.murais.get(id);
    if (!m) return;
    oficina.fazer({ murais: [{ ...m, apagadoEm: agoraIso() }] });
    onaviso(`O ${um} “${titulo}” foi para a lixeira.`);
  }
  const quando = (iso: string) => {
    const t = new Date(iso);
    return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('pt-BR');
  };
</script>

{#if oDoCanvas}<TrazerDoObsidian titulo={oDoCanvas.titulo} nos={oDoCanvas.nos} ontrocar={(nos) => { gravar(oDoCanvas.id, { nos }); salvar(); }} onfechar={() => (trazer = null)} />{/if}
{#if !d}
  <div class="mur">
    <header>
      <h2>{#if fluxo}<Workflow size={20} /> Fluxogramas{:else}<LayoutDashboard size={20} /> Murais{/if}</h2>
      <p class="mu-vazio">{fluxo ? 'Passos, escolhas e salas de uma aventura, ligados e arrumados.' : 'Quadros com cartões, imagens e setas, para pensar solto.'}</p>
    </header>
    <form class="novo" onsubmit={criar}>
      <label>Título<input type="text" maxlength="120" bind:value={novoTitulo} placeholder={fluxo ? 'Ex.: A torre do mago' : 'Ex.: Intrigas de Valkaria'} /></label>
      <label>Ligado a
        <select bind:value={novoVinculo} aria-label="Ligado a">
          <option value="solto">Nada (solto)</option>
          {#if personagens.length}<optgroup label="Personagem">{#each personagens as p (p.id)}<option value={`personagem:${p.id}`}>{p.nome}</option>{/each}</optgroup>{/if}
          {#if campanhas.length}<optgroup label="Campanha">{#each campanhas as c (c.id)}<option value={`campanha:${c.id}`}>{c.nome}</option>{/each}</optgroup>{/if}
        </select>
      </label>
      <button type="submit" class="mu-b pri"><Plus size={14} /> Novo {um}</button>
    </form>
    {#if fluxo}
      <div class="modelos" role="group" aria-label="Começar de um modelo">
        {#each MODELOS as m (m.id)}
          <button type="button" class="abrir" onclick={() => por(doModelo(m.id), m.nome)}><strong>{m.nome}</strong><span>{m.resumo}</span></button>
        {/each}
      </div>
    {/if}
    <label class="mu-b importar"><Upload size={14} /> Importar Canvas do Obsidian<input type="file" accept=".canvas,application/json" onchange={importarCanvas} /></label>
    {#if erroImportar}<p class="erro" role="alert">{erroImportar}</p>{/if}
    {#if daqui.length}
      <label class="busca"><Search size={14} /><input type="search" aria-label={fluxo ? 'Buscar nos fluxogramas' : 'Buscar nos murais'} placeholder="Buscar no título ou nos cartões…" bind:value={busca} /></label>
      <ul>
        {#each achados as { diario: x, trecho } (x.id)}
          {@const faltam = pendentesDoCanvas(x.nos)}
          <li>
            <button type="button" class="abrir" onclick={() => { pilha = []; onabrir(x.id); }}>
              <strong>{x.titulo}</strong>
              <span>{rotulo(x.vinculo)}</span>
              {#if trecho}<span class="trecho">{trecho}</span>{/if}
              <small>{x.nos.length} {x.nos.length === 1 ? 'cartão' : 'cartões'}{quando(x.editadoEm) ? ` · ${quando(x.editadoEm)}` : ''}</small>
            </button>
            {#if faltam.length}<button type="button" class="mu-b" title="Os cartões que só têm o nome do arquivo" onclick={() => (trazer = x.id)}>Trazer {contar(faltam)}</button>{/if}
            <button type="button" class="mu-b ico" aria-label={`Excluir ${x.titulo}`} title="Mandar para a lixeira" onclick={() => excluir(x.id, x.titulo)}><Trash2 size={15} /></button>
          </li>
        {:else}
          <li class="mu-vazio">Nada encontrado.</li>
        {/each}
      </ul>
    {:else}
      <p class="mu-vazio">{fluxo ? 'Nenhum fluxograma ainda. Comece em branco ou por um modelo.' : 'Nenhum mural ainda. Dê um título e clique em “Novo mural”.'}</p>
    {/if}
  </div>
{:else}
  <!-- um quadro por mural: seleção, desfazer e vista começam do zero ao trocar -->
  {#key d.id}
    <Quadro {d} diarios={murais} {personagens} {campanhas} {erroSalvar} {voltaPara} {gravar} {salvar} bind:arrastando onvoltar={voltar} onabrirnota={abrirNota} {criarDiario} {mundo} recemCriado={recemCriado === d.id}>
      {#snippet previa(c, l, a)}<Previa {oficina} coisa={c} {l} {a} />{/snippet}
    </Quadro>
  {/key}
  {#if responder}
    <BuscarDaBiblioteca {oficina} varios confirmar={fluxo ? 'Pôr no fluxograma' : 'Pôr no mural'} fora={new Set([`mural:${d.id}`])} onescolher={achou} onfechar={() => achou([])} />
  {/if}
{/if}

<style>
  .mur { height: 100%; overflow-y: auto; box-sizing: border-box; width: 100%; max-width: 860px; margin: 0 auto; padding: 22px 32px; display: flex; flex-direction: column; gap: 14px; }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  header p { margin: 4px 0 0; }
  .novo { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
  .novo label { display: flex; flex-direction: column; gap: 3px; flex: 1 1 200px; min-width: 0; font-size: 12px; color: var(--muted); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { display: flex; align-items: center; gap: 8px; }
  .abrir { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 14px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .abrir:hover { background: var(--hover); }
  .abrir strong { font-size: 14px; overflow-wrap: anywhere; }
  .abrir span, .abrir small { color: var(--muted); overflow-wrap: anywhere; }
  .trecho { font-style: italic; }
  .modelos { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px; }
  .modelos .abrir span { white-space: normal; }
  .importar { align-self: flex-start; cursor: pointer; }
  .importar input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .erro { margin: 0; color: var(--erro); }
  .busca { display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .busca input { width: min(360px, 100%); }
</style>
