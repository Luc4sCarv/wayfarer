<script lang="ts">
  // Uma entrada da Biblioteca: nome, imagem, campos do tipo, texto, relações, fichas e o que é só do mestre.
  import { BookUser, Clock, Dices, ExternalLink, ImagePlus, Library, Link2, Lock, MapPin, MessagesSquare, Plus, Spline, Trash2, WandSparkles, X } from 'lucide-svelte';
  import { daParaFiltrar, filtrarImagem } from '../filtro/filtro';
  import { pronta } from '../lingua/modelo';
  import { urlBiblioteca } from '../arquivos';
  import { escolherImagem } from '../seletorImagem';
  import EditorTexto from './EditorTexto.svelte';
  import Escolher from './Escolher.svelte';
  import GrafoVizinhos from './GrafoVizinhos.svelte';
  import GeradorDeNomes from './linguas/GeradorDeNomes.svelte';
  import { filhasDe, pastaVisivel } from './historico';
  import { CORES_ETIQUETA, agoraIso, novaEntrada, tipoPorId, tiposDoMundo, type Campo, type Entrada } from './modelo';
  import BuscarDaBiblioteca from './BuscarDaBiblioteca.svelte';
  import { juntarCoisas, type Coisa } from './coisas';
  import CoisasLigadas from './CoisasLigadas.svelte';
  import { capitulosDe, quemFala } from './nomes';
  import { escreverData, escreverQuando, lerDataEscrita, problemaDoQuando, type DataMundo } from './tempo';
  import CampoData from './tempo/CampoData.svelte';
  import type { Oficina } from './oficina.svelte';
  import EscolherRelacao from './EscolherRelacao.svelte';
  import { PROPRIA, desligar, ehDeFamilia, ligarEntradas, type Pedido, type Ponta } from './relacoes';

  type Nomeado = { id: string; nome: string };
  let { oficina, id, personagens, onabrir, onabrircoisa, onabrirmural, onabrirficha, onexcluida, onnovotipo, onvernografo, onvernaarvore, onvernomapa, onabrircapitulo }: {
    oficina: Oficina;
    id: string;
    personagens: Nomeado[];
    onabrir: (id: string) => void;
    onabrircoisa: (c: Pick<Coisa, 'tipo' | 'id'>) => void;
    onabrirmural: (id: string) => void;
    onabrirficha?: (id: string) => void;
    onexcluida: (nome: string) => void;
    onnovotipo: () => void;
    onvernografo: (id: string) => void;
    onvernaarvore: (id: string) => void;
    onvernomapa: (mapa: string, marcador: string) => void;
    onabrircapitulo: (id: string) => void;
  } = $props();

  const e = $derived(oficina.entradas.get(id)!);
  const tipos = $derived(tiposDoMundo(oficina.meta));
  const tipo = $derived(tipoPorId(oficina.meta, e.tipo));
  const tipoNome = (t: string) => tipoPorId(oficina.meta, t).nome;
  /** a data de um evento (continua aqui se o tipo mudar) */
  const datado = $derived(e.tipo === 'evento' || !!e.quando || (!!e.soMestre && e.tipo !== 'personagem'));
  /** nascimento e morte: de personagens (e continuam aqui se o tipo mudar) */
  const vivo = $derived(e.tipo === 'personagem' || !!e.vida);
  function datarVida(qual: 'nascimento' | 'morte', d: DataMundo | undefined) {
    const vida = { ...e.vida, [qual]: d };
    if (!d) delete vida[qual];
    oficina.mudarEntrada(id, { vida: vida.nascimento || vida.morte ? vida : undefined }, 'vida');
  }
  const faixas = $derived([...new Set(oficina.vivas.flatMap((x) => (x.quando?.faixa ? [x.quando.faixa] : [])))]);
  /** o texto do antigo campo "Quando" lido como data, para quem ainda não tem uma */
  const escrita = $derived(e.quando || !e.campos.quando ? null : lerDataEscrita(oficina.calendario, e.campos.quando));
  const falha = $derived(e.quando ? problemaDoQuando(oficina.calendario, e.quando) : null);
  /** a entrada com o sorteio de nomes aberto (trocar de entrada fecha) */
  let sorteando = $state('');
  const imagem = $derived(e.imagem ? urlBiblioteca(e.imagem) : '');
  const pontas = $derived(oficina.relacoes.get(id) ?? []);
  let buscando = $state(false);
  /** os mapas com um marcador desta entrada */
  const noMapa = $derived(
    oficina.mapas.flatMap((mapa) => {
      const i = mapa.itens.find((x) => x.tipo === 'marcador' && x.entrada === id);
      return i ? [{ mapa, marcador: i.id }] : [];
    }),
  );
  const falam = $derived(quemFala(id, oficina.entradas, oficina.murais, oficina.reconhecedor, capitulosDe(oficina.livros, oficina.textos)));

  /** pastas com o recuo de cada uma, para o "Mover para" */
  const pastas = $derived.by(() => {
    const r: { id: string; nome: string }[] = [];
    const andar = (pai: string | null, recuo: string) => {
      for (const p of filhasDe(oficina.meta.pastas, pai)) {
        r.push({ id: p.id, nome: recuo + p.nome });
        andar(p.id, `${recuo}\u00a0\u00a0`);
      }
    };
    andar(null, '');
    return r;
  });

  // ---------- campos e relações ----------
  const doCampo = (c: Campo, p: Ponta) =>
    !!c.ligacao && p.rel.tipo === c.ligacao.rel && p.invertida === (c.ligacao.lado === 'para') && (c.ligacao.rel !== PROPRIA || p.rel.campo === c.id);
  /** o que já aparece num campo não se repete em "Relações" */
  const soltas = $derived(pontas.filter((p) => !tipo.campos.some((c) => doCampo(c, p))));
  const agrupadas = $derived.by(() => {
    const g = new Map<string, Ponta[]>();
    for (const p of soltas) g.set(p.rotulo, [...(g.get(p.rotulo) ?? []), p]);
    return [...g];
  });

  function ligar(alvo: string, p: Pedido, nova?: Entrada) {
    const mapa = new Map(oficina.entradas);
    if (nova) mapa.set(nova.id, nova);
    const mudadas = ligarEntradas(mapa, id, alvo, p);
    // a entrada criada na hora e a ligação são um passo só
    oficina.fazer({ entradas: nova && !mudadas.some((x) => x.id === nova.id) ? [nova, ...mudadas] : mudadas });
  }
  const criada = (nome: string, t: string) => novaEntrada(nome, tipos.some((x) => x.id === t) ? t : 'outro', e.pasta);
  const pedidoDo = (c: Campo): Pedido => ({
    tipo: c.ligacao!.rel,
    invertida: c.ligacao!.lado === 'para',
    ...(c.ligacao!.rel === PROPRIA ? { campo: c.id, rotulo: c.nome, inverso: `é ${c.nome.toLocaleLowerCase('pt-BR')} de` } : {}),
  });
  function tirar(p: Ponta) {
    oficina.fazer({ entradas: desligar(oficina.entradas, p.dono.id, p.rel.id) });
  }
  const ocupados = (l: Ponta[]) => new Set([id, ...l.map((p) => p.outro.id)]);

  // nova relação
  let adicionando = $state(false);
  let escolhida = $state('');
  let relacao = $state<ReturnType<typeof EscolherRelacao>>();
  let prontaPraLigar = $state(false);
  /** o que a relação costuma ligar, para a entrada criada na hora */
  const tipoEsperado = () =>
    ['mora', 'nasceu', 'fica', 'vizinho', 'aconteceu'].includes(escolhida) ? 'lugar'
      : ['membro', 'lidera', 'serve'].includes(escolhida) ? 'organizacao'
        : ehDeFamilia(escolhida.replace('!', '')) ? 'personagem' : 'outro';
  function adicionar(alvo: string, nova?: Entrada) {
    const p = relacao?.pedido();
    if (!p) return;
    ligar(alvo, p, nova);
    adicionando = false;
    escolhida = '';
  }

  // ---------- nome, apelidos, etiquetas ----------
  let apelidos = $state<string | null>(null);
  function mudarApelidos(v: string) {
    apelidos = v;
    oficina.mudarEntrada(id, { apelidos: v.split(',').map((x) => x.trim()).filter(Boolean) }, 'apelidos');
  }
  let etiqueta = $state('');
  const corDe = (nome: string) => CORES_ETIQUETA[(oficina.meta.etiquetas.find((x) => x.nome === nome)?.cor ?? 0) % CORES_ETIQUETA.length];
  function etiquetar(ev: Event) {
    ev.preventDefault();
    const n = etiqueta.trim().slice(0, 40);
    etiqueta = '';
    if (!n) return;
    const todas = oficina.meta.etiquetas;
    const ja = todas.find((x) => x.nome.toLowerCase() === n.toLowerCase());
    const nome = ja?.nome ?? n;
    if (e.etiquetas.includes(nome)) return;
    oficina.fazer({
      ...(ja ? {} : { meta: { ...oficina.meta, etiquetas: [...todas, { nome, cor: todas.length % CORES_ETIQUETA.length }] } }),
      entradas: [{ ...e, etiquetas: [...e.etiquetas, nome], editadaEm: agoraIso() }],
    });
  }
  function trocarCor(nome: string) {
    oficina.mudarMeta({ etiquetas: oficina.meta.etiquetas.map((x) => (x.nome === nome ? { ...x, cor: (x.cor + 1) % CORES_ETIQUETA.length } : x)) });
  }

  // ---------- imagem, fichas, excluir ----------
  async function filtrar() {
    const c = e.imagem && (await filtrarImagem(e.imagem));
    if (c) oficina.mudarEntrada(id, { imagem: c });
  }
  async function imagemDaGaleria() {
    const c = await escolherImagem({ titulo: 'Imagem da entrada', recorte: 'livre', atual: e.imagem });
    if (c) oficina.mudarEntrada(id, { imagem: c });
  }
  const ligadas = $derived(e.fichas.flatMap((f) => personagens.filter((p) => p.id === f)));
  const soltasFichas = $derived(personagens.filter((p) => !e.fichas.includes(p.id)));
  function excluir() {
    const nome = e.nome;
    oficina.mudarEntrada(id, { apagadaEm: agoraIso() });
    onexcluida(nome);
  }
</script>

{#snippet chip(p: Ponta)}
  <span class="mu-chip">
    {#if p.rel.mestre}<Lock size={11} aria-label="(só o mestre sabe)" />{/if}
    <button type="button" class="nome" onclick={() => onabrir(p.outro.id)}>{p.outro.nome}</button>
    <button type="button" class="x" aria-label={`Desfazer ligação com ${p.outro.nome}`} title="Tirar a ligação" onclick={() => tirar(p)}><X size={11} /></button>
  </span>
{/snippet}

<article class="ent" aria-label={`Entrada ${e.nome}`}>
  <header>
    <div class="retrato">
      <button type="button" class="img" aria-label="Escolher imagem" title="Escolher imagem da Galeria ou do computador" onclick={imagemDaGaleria}>
        {#if imagem}<img src={imagem} alt="" />{:else}<ImagePlus size={24} />{#if e.imagem}<small>não encontrada</small>{:else}<small>Imagem</small>{/if}{/if}
      </button>
      {#if imagem && e.imagem && daParaFiltrar(e.imagem)}<button type="button" class="mu-b ico mini filtra" aria-label="Filtros da imagem" title="Filtros" onclick={() => void filtrar()}><WandSparkles size={12} /></button>{/if}
      {#if e.imagem}<button type="button" class="mu-b ico mini tira" aria-label="Tirar a imagem" title="Tirar a imagem" onclick={() => oficina.mudarEntrada(id, { imagem: undefined })}><X size={12} /></button>{/if}
    </div>
    <div class="titulo">
      <div class="campo"><span class="mu-rotulo">Nome</span>
        <div class="nomear">
          <input class="nome" type="text" maxlength="120" aria-label="Nome" value={e.nome}
            oninput={(ev) => oficina.mudarEntrada(id, { nome: ev.currentTarget.value }, 'nome')}
            onblur={(ev) => { if (!ev.currentTarget.value.trim()) oficina.mudarEntrada(id, { nome: 'Sem nome' }, 'nome'); }} />
          <button type="button" class="mu-b ico" aria-label="Sortear um nome" title="Sortear um nome" aria-expanded={sorteando === id} onclick={() => (sorteando = sorteando === id ? '' : id)}><Dices size={16} /></button>
        </div>
      </div>
      {#if sorteando === id}
        <GeradorDeNomes linguas={oficina.linguas.filter(pronta)} tipoInicial={tipo.id === 'lugar' ? 'lugar' : 'pessoa'}
          onusar={(nome) => { oficina.mudarEntrada(id, { nome }); sorteando = ''; }} />
      {/if}
      <label class="campo"><span class="mu-rotulo">Apelidos</span>
        <input type="text" maxlength="200" aria-label="Apelidos" placeholder="Separados por vírgula" value={apelidos ?? e.apelidos.join(', ')}
          oninput={(ev) => mudarApelidos(ev.currentTarget.value)} onblur={() => (apelidos = null)} />
      </label>
      <div class="linha">
        <select aria-label="Tipo" value={tipo.id} onchange={(ev) => { const v = ev.currentTarget.value; if (v === '+') { ev.currentTarget.value = tipo.id; onnovotipo(); } else oficina.mudarEntrada(id, { tipo: v }); }}>
          {#each tipos as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
          <option value="+">Criar um tipo…</option>
        </select>
        <select aria-label="Pasta" value={pastaVisivel(oficina.meta.pastas, e.pasta) ?? ''} onchange={(ev) => oficina.mudarEntrada(id, { pasta: ev.currentTarget.value || null })}>
          <option value="">Sem pasta</option>
          {#each pastas as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}
        </select>
        <button type="button" class="mu-b ico perigo" aria-label="Mandar para a lixeira" title="Mandar para a lixeira" onclick={excluir}><Trash2 size={15} /></button>
      </div>
    </div>
  </header>

  <div class="etiquetas">
    {#each e.etiquetas as t (t)}
      <span class="mu-chip">
        <button type="button" class="cor" style:background={corDe(t)} aria-label={`Trocar a cor de ${t}`} title="Trocar a cor" onclick={() => trocarCor(t)}></button>
        <span class="nome">{t}</span>
        <button type="button" class="x" aria-label={`Tirar a etiqueta ${t}`} title="Tirar" onclick={() => oficina.mudarEntrada(id, { etiquetas: e.etiquetas.filter((x) => x !== t) })}><X size={11} /></button>
      </span>
    {/each}
    <form onsubmit={etiquetar}>
      <input type="text" maxlength="40" aria-label="Nova etiqueta" placeholder="+ etiqueta (Enter)" list="mu-etiquetas" bind:value={etiqueta} />
      <datalist id="mu-etiquetas">{#each oficina.meta.etiquetas as t (t.nome)}<option value={t.nome}></option>{/each}</datalist>
    </form>
  </div>

  {#if datado}
    <section class="data" class:secreto={e.soMestre} aria-label="Data do evento">
      <h3>{#if e.soMestre}<Lock size={14} aria-label="(só do mestre)" />{:else}<Clock size={14} />{/if} {e.quando ? escreverQuando(oficina.calendario, e.quando) : 'Sem data'}</h3>
      {#if falha}<p class="falha" role="alert">No calendário de agora, {falha}. A data continua guardada.</p>{/if}
      {#if escrita}<button type="button" class="mu-b mini" onclick={() => oficina.mudarEntrada(id, { quando: { ini: escrita! } })}>Usar como data: {escreverData(oficina.calendario, escrita)}</button>{/if}
      <CampoData cal={oficina.calendario} quando={e.quando} {faixas} onmudar={(q) => oficina.mudarEntrada(id, { quando: q }, 'quando')} />
      <label class="marca"><input type="checkbox" checked={!!e.soMestre} onchange={(ev) => oficina.mudarEntrada(id, { soMestre: ev.currentTarget.checked ? true : undefined })} /> Só do mestre (não vai no mundo dado a um amigo)</label>
      {#if e.quando}<button type="button" class="mu-b mini" onclick={() => oficina.mudarEntrada(id, { quando: undefined })}>Tirar a data</button>{/if}
    </section>
  {/if}

  {#if tipo.campos.length}
    <div class="campos">
      {#each tipo.campos.filter((c) => c.id !== 'quando' || c.ligacao || !datado || e.campos.quando) as c (c.id)}
        {@const ps = c.ligacao ? pontas.filter((p) => doCampo(c, p)) : []}
        <div class="campo">
          <span class="mu-rotulo">{c.nome}</span>
          {#if c.ligacao}
            <div class="valores">
              {#each ps as p (p.rel.id)}{@render chip(p)}{/each}
              <Escolher entradas={oficina.vivas} fora={ocupados(ps)} rotulo={c.nome} {tipoNome} dica={ps.length ? 'Mais um…' : 'Digite um nome'}
                onescolher={(alvo) => ligar(alvo, pedidoDo(c))} oncriar={(nome) => { const n = criada(nome, c.cria ?? 'outro'); ligar(n.id, pedidoDo(c), n); }} />
            </div>
          {:else}
            <input type="text" maxlength="300" aria-label={c.nome} value={e.campos[c.id] ?? ''} oninput={(ev) => oficina.mudarEntrada(id, { campos: { ...e.campos, [c.id]: ev.currentTarget.value } }, `campo:${c.id}`)} />
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  {#if vivo}
    <section class="data" class:secreto={e.soMestre} aria-label="Nascimento e morte">
      <h3>{#if e.soMestre}<Lock size={14} aria-label="(secreto)" />{:else}<Clock size={14} />{/if} Nascimento e morte</h3>
      <CampoData cal={oficina.calendario} simples="Nascimento" quando={e.vida?.nascimento ? { ini: e.vida.nascimento } : undefined} onmudar={(q) => datarVida('nascimento', q.ini)} onlimpar={() => datarVida('nascimento', undefined)} />
      <CampoData cal={oficina.calendario} simples="Morte" quando={e.vida?.morte ? { ini: e.vida.morte } : undefined} onmudar={(q) => datarVida('morte', q.ini)} onlimpar={() => datarVida('morte', undefined)} />
      <label class="marca"><input type="checkbox" checked={!!e.soMestre} onchange={(ev) => oficina.mudarEntrada(id, { soMestre: ev.currentTarget.checked ? true : undefined })} /> Personagem secreto (não vai no mundo dado a um amigo)</label>
      {#if e.tipo === 'personagem'}<button type="button" class="mu-b mini" onclick={() => onvernaarvore(id)}>Ver na árvore genealógica</button>{/if}
    </section>
  {/if}

  <section>
    <h3>Texto</h3>
    <EditorTexto {oficina} valor={e.texto} rotulo="Texto" dica="Clique para escrever. Nomes de outras entradas viram ligações sozinhos." entradas={oficina.vivas} reconhecedor={oficina.reconhecedor} propria={id}
      onmudar={(v) => { if (v !== e.texto) oficina.mudarEntrada(id, { texto: v }, 'texto'); }} {onabrir}
      oncriar={(nome) => { const n = criada(nome, 'outro'); oficina.fazer({ entradas: [n] }); return n.id; }} />
  </section>

  <section>
    <h3>Da biblioteca</h3>
    <CoisasLigadas {oficina} {id} onabrir={onabrircoisa} />
    <button type="button" class="mu-b mini juntar" title="Mapas, murais, textos, documentos e línguas que têm a ver com esta entrada" onclick={() => (buscando = true)}><Library size={13} /> Buscar da biblioteca</button>
  </section>

  <section>
    <h3><Spline size={14} /> Relações</h3>
    {#each agrupadas as [nome, ps] (nome)}
      <div class="relacao">
        <span class="mu-rotulo">{nome}</span>
        <div class="valores">{#each ps as p (p.rel.id)}{@render chip(p)}{/each}</div>
      </div>
    {/each}
    {#if adicionando}
      <div class="nova">
        <span>{e.nome}</span>
        <EscolherRelacao bind:this={relacao} meus={oficina.meta.relacoes} onguardar={(r) => oficina.guardarRelacao(r)} bind:escolha={escolhida} bind:pronto={prontaPraLigar} />
        {#if prontaPraLigar}
          <Escolher entradas={oficina.vivas} fora={new Set([id])} rotulo="Com quem" dica="quem? (digite um nome)" {tipoNome}
            onescolher={(alvo) => adicionar(alvo)} oncriar={(nome) => { const n = criada(nome, tipoEsperado()); adicionar(n.id, n); }} />
        {/if}
        <button type="button" class="mu-b mini solto" onclick={() => { adicionando = false; escolhida = ''; }}>Cancelar</button>
      </div>
    {:else}
      <button type="button" class="mu-b mini" onclick={() => (adicionando = true)}><Plus size={13} /> Relação</button>
    {/if}
  </section>

  {#if noMapa.length}
    <section class="no-mapa" aria-label="No mapa">
      <h3><MapPin size={15} /> No mapa</h3>
      {#each noMapa as x (x.mapa.id)}<button type="button" class="mu-b mini" onclick={() => onvernomapa(x.mapa.id, x.marcador)}>Ver no mapa: {x.mapa.nome}</button>{/each}
    </section>
  {/if}

  <GrafoVizinhos {oficina} {id} {onabrir} {onvernografo} />

  {#if personagens.length}
    <section>
      <h3><BookUser size={14} /> Fichas ligadas</h3>
      <div class="valores">
        {#each ligadas as f (f.id)}
          <span class="mu-chip">
            {#if onabrirficha}<button type="button" class="nome" title="Abrir a ficha" onclick={() => onabrirficha(f.id)}>{f.nome} <ExternalLink size={11} /></button>{:else}<span class="nome">{f.nome}</span>{/if}
            <button type="button" class="x" aria-label={`Desligar a ficha ${f.nome}`} title="Desligar" onclick={() => oficina.mudarEntrada(id, { fichas: e.fichas.filter((x) => x !== f.id) })}><X size={11} /></button>
          </span>
        {/each}
        {#if soltasFichas.length}
          <select aria-label="Ligar uma ficha" value="" onchange={(ev) => { const v = ev.currentTarget.value; ev.currentTarget.value = ''; if (v) oficina.mudarEntrada(id, { fichas: [...e.fichas, v] }); }}>
            <option value="">Ligar uma ficha…</option>
            {#each soltasFichas as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}
          </select>
        {/if}
      </div>
    </section>
  {/if}

  <section class="mestre" aria-label="Só do mestre">
    <h3><Lock size={14} /> Só do mestre</h3>
    <p class="mu-rotulo">Segredos ficam aqui. Não vão para os jogadores.</p>
    <EditorTexto {oficina} segredo valor={e.mestre} rotulo="Só do mestre" dica="Clique para escrever um segredo." entradas={oficina.vivas} reconhecedor={oficina.reconhecedor} propria={id}
      onmudar={(v) => { if (v !== e.mestre) oficina.mudarEntrada(id, { mestre: v }, 'mestre'); }} {onabrir}
      oncriar={(nome) => { const n = criada(nome, 'outro'); oficina.fazer({ entradas: [n] }); return n.id; }} />
  </section>

  <section>
    <h3><MessagesSquare size={14} /> Quem fala daqui</h3>
    {#if falam.length}
      <div class="valores">
        {#each falam as m (m.tipo + m.id)}
          <button type="button" class="mu-b mini" onclick={() => (m.tipo === 'entrada' ? onabrir(m.id) : m.tipo === 'capitulo' ? onabrircapitulo(m.id) : onabrirmural(m.id))}>
            {#if m.tipo === 'mural'}<Link2 size={12} />{/if}{m.nome}{#if m.soMestre}<Lock size={11} aria-label="(só no texto do mestre)" />{/if}
          </button>
        {/each}
      </div>
    {:else}
      <p class="mu-rotulo">Ninguém cita {e.nome} ainda.</p>
    {/if}
  </section>
</article>

{#if buscando}<BuscarDaBiblioteca {oficina} varios imagens={false} aceita={['mapa', 'mural', 'fluxo', 'texto', 'documento', 'lingua', 'visao']} confirmar="Juntar" fora={new Set((e.coisas ?? []).map((c) => `${c.tipo}:${c.id}`))}
  onescolher={(l) => { buscando = false; oficina.mudarEntrada(id, { coisas: juntarCoisas(e.coisas, l) }); }} onfechar={() => (buscando = false)} />{/if}

<style>
  .ent { max-width: 760px; margin: 0 auto; padding: 18px 24px 40px; display: flex; flex-direction: column; gap: 16px; }
  header { display: flex; gap: 14px; align-items: flex-start; }
  .retrato { position: relative; flex: none; }
  .img { width: 108px; height: 108px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 0; overflow: hidden; border: 1px dashed var(--borda-forte); border-radius: var(--raio); background: var(--campo); color: var(--muted); font: inherit; font-size: 11px; cursor: pointer; }
  .img:hover { background: var(--hover); }
  .img img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .retrato .tira { position: absolute; top: 4px; right: 4px; }
  .retrato .filtra { position: absolute; top: 4px; left: 4px; }
  .titulo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .titulo .nome { height: 40px; font-family: var(--serif); font-size: 21px; }
  .nomear { display: flex; align-items: center; gap: 6px; }
  .nomear input { flex: 1; min-width: 0; }
  .linha { display: flex; gap: 6px; flex-wrap: wrap; }
  .linha select { flex: 1 1 140px; }
  .etiquetas { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .etiquetas form input { width: 160px; height: 28px; }
  .cor { width: 12px; height: 12px; flex: none; border-radius: var(--raio-circ); }
  .mu-chip > button.cor { width: 12px; height: 12px; }
  .campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px 16px; }
  .campo, .relacao { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .valores { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  section { display: flex; flex-direction: column; gap: 8px; }
  section > :global(.mu-b) { align-self: flex-start; }
  h3 { display: flex; align-items: center; gap: 6px; margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; }
  .nova { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .nova > span { font-weight: 600; font-size: 13px; }
  .data { padding: 12px; border: 1px solid var(--borda); border-radius: var(--raio); }
  .data.secreto { border: 1px dashed var(--aviso); background: color-mix(in srgb, var(--aviso) 9%, transparent); }
  .data > :global(.datas) { max-width: 440px; }
  .falha { margin: 0; color: var(--aviso); font-size: 13px; }
  .marca { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .mestre { padding: 12px; border: 1px dashed var(--aviso); border-radius: var(--raio); background: color-mix(in srgb, var(--aviso) 9%, transparent); }
  .mestre p { margin: 0; }
  .mestre h3 { color: var(--aviso); }
</style>
