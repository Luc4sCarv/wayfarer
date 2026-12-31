<script lang="ts">
  // Um evento aberto como página, ao lado da linha do tempo: a imagem no topo, o nome, a data, quem e onde, e o que aconteceu.
  // É a mesma entrada da Biblioteca: o que se muda aqui muda lá.
  import { BookOpen, Crop, ImagePlus, Library, Lock, WandSparkles, X } from 'lucide-svelte';
  import { urlBiblioteca } from '../../arquivos';
  import { daParaFiltrar, filtrarImagem } from '../../filtro/filtro';
  import { daParaRecortar, recortarImagem } from '../../recorte/recorte';
  import { escolherImagem } from '../../seletorImagem';
  import BuscarDaBiblioteca from '../BuscarDaBiblioteca.svelte';
  import { ehSecreta, type Achado, type Coisa } from '../coisas';
  import CoisasLigadas from '../CoisasLigadas.svelte';
  import EditorTexto from '../EditorTexto.svelte';
  import Escolher from '../Escolher.svelte';
  import { novaEntrada, tipoPorId, type Entrada } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import { desligar, ligarEntradas, type Pedido } from '../relacoes';
  import { escreverQuando, type Quando } from '../tempo';
  import CampoData from './CampoData.svelte';

  let { oficina, id, faixas, ondatar, onabrirentrada, onabrircoisa, onfechar }: {
    oficina: Oficina;
    id: string;
    faixas: string[];
    ondatar: (q: Quando) => void;
    onabrirentrada: (id: string) => void;
    onabrircoisa: (c: Pick<Coisa, 'tipo' | 'id'>) => void;
    onfechar: () => void;
  } = $props();

  const e = $derived(oficina.entradas.get(id)!);
  const imagem = $derived(e.imagem ? urlBiblioteca(e.imagem) : '');
  const LIGACOES = [
    { nome: 'Onde', cria: 'lugar', p: { tipo: 'aconteceu', invertida: false } },
    { nome: 'Quem participou', cria: 'personagem', p: { tipo: 'participou', invertida: true } },
  ] as const;
  const pontas = (p: Pedido) => (oficina.relacoes.get(id) ?? []).filter((x) => x.rel.tipo === p.tipo && x.invertida === !!p.invertida);
  function ligar(alvo: string, p: Pedido, nova?: Entrada) {
    const mapa = new Map(oficina.entradas);
    if (nova) mapa.set(nova.id, nova);
    const mudadas = ligarEntradas(mapa, id, alvo, p);
    oficina.fazer({ entradas: nova && !mudadas.some((x) => x.id === nova.id) ? [nova, ...mudadas] : mudadas });
  }
  const criar = (nome: string, tipo: string) => novaEntrada(nome, tipo, e.pasta);
  async function trocarImagem() {
    const c = await escolherImagem({ titulo: 'Imagem do evento', atual: e.imagem });
    if (c) oficina.mudarEntrada(id, { imagem: c });
  }
  async function filtrar() {
    const c = e.imagem && (await filtrarImagem(e.imagem));
    if (c) oficina.mudarEntrada(id, { imagem: c });
  }
  async function recortar() {
    const c = e.imagem && (await recortarImagem(e.imagem));
    if (c) oficina.mudarEntrada(id, { imagem: c });
  }
  // lugar vira "Onde", gente vira "Quem participou", imagem vira a foto; o resto fica junto do evento
  let buscando = $state(false);
  function trazer(l: Achado[]) {
    buscando = false;
    const coisas = [...(e.coisas ?? [])];
    for (const c of l) {
      if (c.tipo === 'imagem') oficina.mudarEntrada(id, { imagem: c.caminho });
      else if (c.tipo === 'entrada') ligar(c.id, oficina.entradas.get(c.id)?.tipo === 'lugar' ? LIGACOES[0].p : LIGACOES[1].p);
      else if (!coisas.some((x) => x.tipo === c.tipo && x.id === c.id)) coisas.push({ tipo: c.tipo, id: c.id });
    }
    if (coisas.length !== (e.coisas?.length ?? 0)) oficina.mudarEntrada(id, { coisas });
  }
  const secretas = $derived((e.coisas ?? []).some((c) => ehSecreta(oficina, c)) && !e.soMestre);
  const focar = (no: HTMLElement) => no.focus({ preventScroll: true });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="pagina" role="dialog" aria-label={`Evento ${e.nome}`} tabindex="-1" use:focar onkeydown={(ev) => { if (ev.key === 'Escape' && !ev.defaultPrevented) { ev.preventDefault(); onfechar(); } }}>
  <div class="topo" class:vazio={!imagem} style={imagem ? `background-image:url("${imagem.replace(/["\\]/g, '\\$&')}")` : ''}>
    <button type="button" class="mu-b mini" onclick={trocarImagem}><ImagePlus size={13} /> {imagem ? 'Trocar imagem' : 'Pôr uma imagem'}</button>
    {#if imagem && e.imagem && daParaFiltrar(e.imagem)}<button type="button" class="mu-b mini" onclick={filtrar}><WandSparkles size={13} /> Filtros</button>{/if}
    {#if imagem && e.imagem && daParaRecortar(e.imagem)}<button type="button" class="mu-b mini" onclick={recortar}><Crop size={13} /> Recortar</button>{/if}
    {#if e.imagem}<button type="button" class="mu-b mini" onclick={() => oficina.mudarEntrada(id, { imagem: undefined })}>Tirar</button>{/if}
    <span class="folga"></span>
    <button type="button" class="mu-b mini" title="Todos os campos, relações e etiquetas" onclick={() => onabrirentrada(id)}><BookOpen size={13} /> Abrir na Biblioteca</button>
    <button type="button" class="mu-b ico mini" aria-label="Fechar a página do evento" title="Fechar (Esc)" onclick={onfechar}><X size={14} /></button>
  </div>
  <div class="dentro">
    <input class="nome" type="text" maxlength="120" aria-label="Nome do evento" value={e.nome} oninput={(ev) => oficina.mudarEntrada(id, { nome: ev.currentTarget.value }, 'nome')} onblur={(ev) => { if (!ev.currentTarget.value.trim()) oficina.mudarEntrada(id, { nome: 'Sem nome' }, 'nome'); }} />
    <p class="quando">{e.quando ? escreverQuando(oficina.calendario, e.quando) : 'Sem data'}{e.quando?.faixa ? ` · ${e.quando.faixa}` : ''}</p>
    <details><summary>Mudar a data</summary>{#key id}<CampoData cal={oficina.calendario} quando={e.quando} {faixas} onmudar={ondatar} />{/key}</details>
    <div class="ligacoes">
      {#each LIGACOES as l (l.nome)}
        {@const ps = pontas(l.p)}
        <div class="lig" role="group" aria-label={l.nome}>
          <span class="mu-rotulo">{l.nome}</span>
          <div class="fichas">
            {#each ps as p (p.dono.id + p.rel.id)}<span class="mu-chip"><button type="button" class="nome-lig" onclick={() => onabrirentrada(p.outro.id)}>{p.outro.nome}</button><button type="button" class="x" aria-label={`Desligar ${p.outro.nome}`} onclick={() => oficina.fazer({ entradas: desligar(oficina.entradas, p.dono.id, p.rel.id) })}><X size={11} /></button></span>{/each}
            <Escolher entradas={oficina.vivas} fora={new Set([id, ...ps.map((p) => p.outro.id)])} rotulo={l.nome} tipoNome={(t) => tipoPorId(oficina.meta, t).nome} dica={ps.length ? 'Mais um…' : 'Digite um nome'} onescolher={(a) => ligar(a, l.p)} oncriar={(n) => { const x = criar(n, l.cria); ligar(x.id, l.p, x); }} />
          </div>
        </div>
      {/each}
    </div>
    <div class="junto">
      <button type="button" class="mu-b mini" title="Gente, lugares, mapas, textos, imagens..." onclick={() => (buscando = true)}><Library size={13} /> Buscar da biblioteca</button>
      <CoisasLigadas {oficina} {id} onabrir={onabrircoisa} />
      {#if secretas}<p class="mu-vazio">Há algo aqui que é só do mestre: no mundo dado a um amigo, ele não vai junto.</p>{/if}
    </div>
    <hr />
    <div class="texto">
      <EditorTexto {oficina} valor={e.texto} rotulo="O que aconteceu" dica="Escreva o que aconteceu..." entradas={oficina.vivas} reconhecedor={oficina.reconhecedor} propria={id}
        onmudar={(v) => { if (v !== e.texto) oficina.mudarEntrada(id, { texto: v }, 'texto'); }} onabrir={onabrirentrada} oncriar={(n) => { const x = criar(n, 'outro'); oficina.fazer({ entradas: [x] }); return x.id; }} />
    </div>
    <div class="mestre">
      <span class="mu-rotulo"><Lock size={12} /> Só do mestre</span>
      <EditorTexto {oficina} segredo valor={e.mestre} rotulo="Só do mestre" dica="Clique para escrever um segredo." entradas={oficina.vivas} reconhecedor={oficina.reconhecedor} propria={id}
        onmudar={(v) => { if (v !== e.mestre) oficina.mudarEntrada(id, { mestre: v }, 'mestre'); }} onabrir={onabrirentrada} oncriar={(n) => { const x = criar(n, 'outro'); oficina.fazer({ entradas: [x] }); return x.id; }} />
      <label><input type="checkbox" checked={!!e.soMestre} onchange={(ev) => oficina.mudarEntrada(id, { soMestre: ev.currentTarget.checked ? true : undefined })} /> O evento inteiro é só do mestre</label>
    </div>
  </div>
</div>
{#if buscando}<BuscarDaBiblioteca {oficina} varios confirmar="Pôr no evento" fora={new Set([`entrada:${id}`])} onescolher={trazer} onfechar={() => (buscando = false)} />{/if}

<style>
  .pagina { position: absolute; z-index: 20; top: 0; right: 0; bottom: 0; width: min(620px, 100%); overflow-y: auto; border-left: 1px solid var(--borda); background: var(--painel); box-shadow: var(--elev-3); outline: none; }
  .topo { box-sizing: border-box; display: flex; align-items: flex-start; gap: 6px; height: 270px; padding: 10px; background-size: cover; background-position: center; mask-image: linear-gradient(#000 62%, transparent); }
  .topo.vazio { height: 120px; background: radial-gradient(ellipse at 50% 0, color-mix(in srgb, var(--sage) 26%, transparent), transparent 75%); }
  .topo .mu-b { background: var(--menu); }
  .folga { flex: 1; }
  .dentro { position: relative; display: flex; flex-direction: column; gap: 12px; margin-top: -54px; padding: 0 30px 40px; }
  .vazio + .dentro { margin-top: -34px; }
  .nome { width: 100%; box-sizing: border-box; height: auto !important; padding: 2px 6px !important; margin-left: -6px; border-color: transparent !important; background: transparent !important; font-family: var(--serif) !important; font-size: 34px !important; line-height: 1.2; color: var(--texto); text-overflow: ellipsis; }
  .nome:hover, .nome:focus { border-color: var(--borda) !important; background: var(--superf) !important; }
  .quando { margin: 0; font-family: var(--serif); font-size: 17px; font-style: italic; color: var(--texto-2); }
  summary { cursor: pointer; font-size: 12.5px; color: var(--muted); }
  details[open] summary { margin-bottom: 8px; }
  .ligacoes { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .lig { min-width: 0; }
  .fichas { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; }
  .nome-lig { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fichas .mu-chip { flex: none; }
  .junto { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .junto p { margin: 0; }
  hr { width: 100%; margin: 4px 0; border: 0; border-top: 1px solid var(--borda); }
  .texto { min-height: 120px; font-size: 15px; line-height: 1.6; }
  .mestre { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border: 1px dashed var(--aviso); border-radius: var(--raio); background: color-mix(in srgb, var(--aviso) 7%, transparent); }
  .mestre label { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .mestre .mu-rotulo { display: flex; align-items: center; gap: 5px; }
</style>
