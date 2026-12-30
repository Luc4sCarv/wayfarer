<script lang="ts">
  // O construtor guiado: sete etapas num caminho. Toda etapa já vem preenchida, então só com "Continuar" sai uma língua
  // pronta; dá para pular, voltar e clicar em qualquer ponto.
  import { Dices, RefreshCw } from 'lucide-svelte';
  import { gerarPalavra, sorteador } from '../../lingua/gerar';
  import { INSPIRACOES, inspiracao } from '../../lingua/inspiracoes';
  import {
    BASICAS, EXTRAS, LIMITES_LINGUA, darPalavra, escolhasDe, fonoDaLingua, fraseExemplo, nomeDasInspiracoes, nomeSugerido, outraPalavra,
    palavraAtual, terminar, tirarPalavra, trocarInspiracoes, type Lingua,
  } from '../../lingua/modelo';
  import Alfabeto from './Alfabeto.svelte';
  import Caminho from './Caminho.svelte';
  import Desenho from './Desenho.svelte';
  import Escrita from './Escrita.svelte';
  import Escrito from './Escrito.svelte';
  import Frase from './Frase.svelte';
  import Gramatica from './Gramatica.svelte';
  import QualSom from './QualSom.svelte';
  import Sons from './Sons.svelte';

  let { l, mudar, anotar }: {
    l: Lingua;
    mudar: (n: Lingua, chave?: string) => void;
    /** grava sem passo de desfazer (só mudar de etapa) */
    anotar: (n: Lingua) => void;
  } = $props();

  const ETAPAS = ['Nome', 'Inspiração', 'Sons e alfabeto', 'Escrita', 'Palavras', 'Frase e gramática', 'Pronta'] as const;
  const FIM = ETAPAS.length - 1;
  const ESCRITA = 3;
  const etapa = $derived(l.etapa ?? FIM);
  // svelte-ignore state_referenced_locally
  let alcancada = $state(etapa);
  let corpo = $state<HTMLDivElement>();

  function ir(i: number) {
    const n = Math.max(0, Math.min(FIM, i));
    alcancada = Math.max(alcancada, n);
    corpo?.scrollTo({ top: 0 });
    anotar({ ...l, etapa: n });
  }
  /** como a língua vai ficar. Até "Abrir", o que a pessoa não escolheu é só sugestão e acompanha a inspiração e os sons. */
  const final = $derived(etapa === FIM ? terminar(l) : l);
  function abrir() {
    const { etapa: _, ...feita } = terminar(l);
    mudar(feita);
  }
  function continuar(ev?: Event) {
    ev?.preventDefault();
    if (etapa === FIM) abrir();
    else ir(etapa + 1);
  }

  // ---------- nome ----------
  let sorteios = 0;
  function sortearNome() {
    sorteios++;
    mudar({ ...l, nome: nomeSugerido(l.inspiracoes, l.semente + sorteios), nomeAuto: true });
  }
  function escrever(nome: string) {
    const { nomeAuto: _, ...meu } = l;
    mudar({ ...meu, nome }, 'nome');
  }

  // ---------- inspiração ----------
  let vez = $state(0);
  const exemplos = $derived.by(() => {
    const f = fonoDaLingua(l);
    const r = sorteador(`${l.semente}:mostra:${vez}`);
    return Array.from({ length: 8 }, () => gerarPalavra(f, r));
  });
  const escolher = (id: string) => mudar(trocarInspiracoes(l, l.inspiracoes[1] && l.inspiracoes[1] !== id ? [id, l.inspiracoes[1]] : [id]));
  const misturar = (id: string) => mudar(trocarInspiracoes(l, id ? [l.inspiracoes[0], id] : [l.inspiracoes[0]]));

  // ---------- palavras ----------
  function escreverPalavra(sig: string, classe: (typeof BASICAS)[number][1], valor: string) {
    const v = valor.trim().slice(0, LIMITES_LINGUA.palavra);
    mudar(v ? darPalavra(l, sig, classe, v) : tirarPalavra(l, sig));
  }

  const temLetras = $derived(Object.keys(l.letras).length > 0);
  const frase = $derived(fraseExemplo(final));
  const TITULOS = ['Como se chama a língua?', 'Com o que ela se parece?', 'Como ela soa e que letras tem?', 'Quer letras próprias?', 'As primeiras palavras', 'Como se monta uma frase?', ''];
  const EXPLICA = [
    'Pode deixar o sorteado e trocar depois.',
    'Os sons vêm da inspiração; as palavras são todas inventadas.',
    'Arraste até gostar dos exemplos. O alfabeto já vem completo; clique num som para mudar.',
    'Só se você quiser: sem desenhar, a língua usa o alfabeto comum.',
    'Troque as que não agradarem, ou escreva as suas.',
    'Arraste os cartões e escolha como se marca o plural, o tempo e o “não”.',
    '',
  ];
</script>

<div class="construtor">
  <Caminho etapas={ETAPAS} atual={etapa} {alcancada} inspiracoes={l.inspiracoes} onir={ir} />
  <div class="corpo" bind:this={corpo}>
    <section class="passo" aria-label={ETAPAS[etapa]}>
      {#if etapa < FIM}
        <h2>{TITULOS[etapa]}</h2>
        <p class="mu-vazio">{EXPLICA[etapa]}</p>
      {/if}

      {#if etapa === 0}
        <form class="nome" onsubmit={continuar}>
          <input type="text" maxlength={LIMITES_LINGUA.nome} aria-label="Nome da língua" value={l.nome} oninput={(e) => escrever(e.currentTarget.value)}
            onblur={(e) => { if (!e.currentTarget.value.trim()) sortearNome(); }} />
          <button type="button" class="mu-b" onclick={sortearNome}><Dices size={15} /> Sortear outro</button>
        </form>
        <label class="secreta"><input type="checkbox" checked={!!l.soMestre} onchange={(e) => { const n = { ...l }; if (e.currentTarget.checked) n.soMestre = true; else delete n.soMestre; mudar(n); }} /> Língua secreta, só do mestre (não vai no mundo que você der a um amigo)</label>
      {:else if etapa === 1}
        <div class="inspiracoes" role="radiogroup" aria-label="Inspiração">
          {#each INSPIRACOES as i (i.id)}
            <button type="button" role="radio" aria-checked={l.inspiracoes[0] === i.id} class="insp" class:sel={l.inspiracoes[0] === i.id} class:mais={l.inspiracoes[1] === i.id} onclick={() => escolher(i.id)}>
              <Desenho id={i.id} tamanho={22} /><span>{i.nome}</span>
            </button>
          {/each}
        </div>
        <div class="mistura">
          <p>{#each l.inspiracoes as id (id)}<span>{inspiracao(id)?.jeito} </span>{/each}</p>
          <label>Misturar com
            <select aria-label="Misturar com" value={l.inspiracoes[1] ?? ''} onchange={(e) => misturar(e.currentTarget.value)}>
              <option value="">nenhuma</option>
              {#each INSPIRACOES.filter((i) => i.id !== l.inspiracoes[0]) as i (i.id)}<option value={i.id}>{i.nome}</option>{/each}
            </select>
          </label>
        </div>
        <p class="amostra" aria-label="Exemplos de palavras">{#each exemplos as p, i (i)}<span>{p}</span>{/each}
          <button type="button" class="mu-b mini" onclick={() => vez++}><RefreshCw size={12} /> Outros exemplos</button></p>
      {:else if etapa === 2}
        <Sons {l} {mudar} />
        <h3>Alfabeto</h3>
        <Alfabeto {l} {mudar} />
      {:else if etapa === ESCRITA}
        <Escrita {l} {mudar} />
      {:else if etapa === 4}
        <ul class="palavras">
          {#each BASICAS as [sig, classe] (sig)}
            {@const p = palavraAtual(l, sig, classe)}
            <li>
              <span>{sig}</span>
              <input type="text" maxlength={LIMITES_LINGUA.palavra} aria-label={`Palavra para ${sig}`} value={p} onchange={(e) => escreverPalavra(sig, classe, e.currentTarget.value)} />
              <button type="button" class="mu-b mini" aria-label={`Outra palavra para ${sig}`} onclick={() => mudar(outraPalavra(l, sig, classe))}><RefreshCw size={12} /> Outra</button>
              {#if temLetras || escolhasDe(l, p).length}<span class="sub">{#if temLetras}<Escrito texto={p} letras={l.letras} tamanho={20} />{/if}<QualSom {l} palavra={p} onmudar={(v) => escreverPalavra(sig, classe, v)} /></span>{/if}
            </li>
          {/each}
        </ul>
        <p class="mu-vazio">Ao terminar, entram também {EXTRAS.length} palavras do dia a dia.</p>
      {:else if etapa === 5}
        <Frase {l} {mudar} />
        <h3>Regras</h3>
        <Gramatica {l} {mudar} />
      {:else}
        <div class="pronta">
          <span class="desenhos">{#each l.inspiracoes as id (id)}<Desenho {id} tamanho={64} />{/each}</span>
          <h2>{l.nome}</h2>
          <p class="mu-vazio">Língua de inspiração {nomeDasInspiracoes(l.inspiracoes).toLowerCase()}, com {final.palavras.length} palavras no dicionário.</p>
          <p class="primeira" aria-label="Primeira frase">
            {#if temLetras}<Escrito texto={frase.map((f) => f.palavra).join(' ')} letras={l.letras} tamanho={40} />{:else}<span class="comum">{frase.map((f) => f.palavra).join(' ')}</span>{/if}
          </p>
          <p class="glosa">{frase.map((f) => `${f.palavra} = ${f.portugues}`).join(' · ')}</p>
          <p class="mu-vazio">“Gente vê pedra.”</p>
        </div>
      {/if}
    </section>
  </div>
  <footer>
    <button type="button" class="mu-b" disabled={etapa === 0} onclick={() => ir(etapa - 1)}>Voltar</button>
    <span class="folga"></span>
    {#if etapa < FIM}
      <button type="button" class="mu-b solto" onclick={() => ir(FIM)}>Terminar agora</button>
      <button type="button" class="mu-b pri" onclick={() => continuar()}>{etapa === ESCRITA && !temLetras ? 'Seguir com o alfabeto comum' : 'Continuar'}</button>
    {:else}
      <button type="button" class="mu-b pri" onclick={abrir}>Abrir a minha língua</button>
    {/if}
  </footer>
</div>

<style>
  .construtor { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .corpo { flex: 1; min-height: 0; overflow-y: auto; }
  .passo { max-width: 760px; margin: 0 auto; padding: 6px 24px 16px; display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 23px; text-align: center; }
  .passo > .mu-vazio { margin: -6px 0 0; text-align: center; font-size: 13px; }
  .nome { display: flex; justify-content: center; gap: 8px; }
  .nome input { width: min(340px, 100%); height: 44px; font-family: var(--serif); font-size: 22px; text-align: center; }
  .nome button { height: 44px; }
  .secreta { display: flex; justify-content: center; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
  .inspiracoes { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .insp { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .insp:hover { background: var(--hover); }
  .insp.sel, .insp.mais { border-color: var(--sage); background: var(--sel); }
  .insp.mais { border-style: dashed; }
  .insp :global(svg) { flex: none; color: var(--sage); }
  .mistura { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
  .mistura p { margin: 0; flex: 1 1 320px; }
  .mistura label { display: flex; align-items: center; gap: 8px; color: var(--muted); }
  .amostra { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 16px; margin: 0; font-family: var(--serif); font-size: 19px; }
  .amostra button { font-family: var(--sans, inherit); }
  .palavras { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 20px; }
  .palavras li { display: grid; grid-template-columns: 80px minmax(0, 1fr) auto; align-items: center; gap: 8px; font-size: 13px; }
  .palavras input { font-family: var(--serif); font-size: 17px; }
  .palavras .sub { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: -3px; }
  h3 { margin: 6px 0 -4px; font-family: var(--serif); font-weight: 500; font-size: 16px; }
  .pronta { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
  .pronta p { margin: 0; }
  .desenhos { display: flex; gap: 14px; color: var(--sage); }
  .primeira { font-family: var(--serif); }
  .comum { font-size: 34px; }
  .glosa { font-size: 13px; }
  footer { flex: none; display: flex; gap: 8px; padding: 10px 24px; border-top: 1px solid var(--borda); }
  .folga { flex: 1; }
</style>
