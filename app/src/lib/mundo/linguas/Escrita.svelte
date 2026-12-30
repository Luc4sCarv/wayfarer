<script lang="ts">
  // As letras próprias: escolhe o som, desenha no quadro, e o texto já aparece escrito nelas.
  import { Dices, Eraser, Undo2 } from 'lucide-svelte';
  import { escritaDe, nomeDaForma, tipoDe } from '../../lingua/alfabeto';
  import { inventarLetras } from '../../lingua/inventarLetras';
  import { alfabetoDe, fraseExemplo, pecasDe, porDesenhos, type Lingua } from '../../lingua/modelo';
  import { partirNoAlfabeto } from '../../lingua/alfabeto';
  import DesenharLetra from './DesenharLetra.svelte';
  import Escrito from './Escrito.svelte';
  import { caminhoDoTraco } from './letras';

  let { l, mudar, livre = false }: {
    l: Lingua;
    mudar: (n: Lingua, chave?: string) => void;
    /** na língua pronta: um campo para escrever o que quiser nas letras */
    livre?: boolean;
  } = $props();

  const alfabeto = $derived(alfabetoDe(l));
  const GRUPOS = [['letra', 'Letras'], ['numero', 'Números'], ['sinal', 'Pontuação']] as const;
  const frase = $derived(fraseExemplo(l).map((f) => f.palavra).join(' '));
  let escrever = $state('');
  // svelte-ignore state_referenced_locally
  let forma = $state(partirNoAlfabeto(frase, alfabeto).find((x) => x.forma)?.forma ?? alfabeto[0]?.forma ?? '');
  const som = $derived(alfabeto.find((s) => s.forma === forma) ?? alfabeto[0]);
  const pecas = $derived(som ? pecasDe(l, som.forma) : []);
  const feitas = $derived(alfabeto.filter((s) => l.letras[s.forma]?.length));
  /** a frase de exemplo; se o som escolhido não está nela, mais uma palavra que o use, para o desenho aparecer */
  const amostra = $derived.by(() => {
    if (!som) return frase;
    const tem = (t: string) => partirNoAlfabeto(t, alfabeto).some((x) => x.forma === som.forma);
    return tem(frase) ? frase : `${frase} ${l.palavras.find((p) => tem(p.palavra))?.palavra ?? som.forma}`;
  });
  const por = (p: ReturnType<typeof pecasDe>) => som && mudar(porDesenhos(l, { [som.forma]: p }));
  let vez = 0;
  /** só completa o que falta; a de agora sozinha, quando pedida */
  function inventar(quais: string[]) {
    mudar(porDesenhos(l, inventarLetras(l, alfabeto, new Set(quais), (f) => pecasDe(l, f), quais.length === 1 ? ++vez : 0)));
  }
  const faltam = $derived(alfabeto.filter((s) => !l.letras[s.forma]?.length).map((s) => s.forma));
</script>

{#if som}
<div class="escrita">
  <div class="esq">
    {#key som.forma}<DesenharLetra {pecas} nome={nomeDaForma(som.forma)} sombra={escritaDe(som.forma)} mudar={por} />{/key}
    <div class="acoes">
      <button type="button" class="mu-b mini" disabled={!pecas.length} onclick={() => por(pecas.slice(0, -1))}><Undo2 size={12} /> Tirar o último traço</button>
      <button type="button" class="mu-b mini" disabled={!pecas.length} onclick={() => por([])}><Eraser size={12} /> Limpar</button>
      <button type="button" class="mu-b mini" onclick={() => inventar([som.forma])}><Dices size={12} /> Sortear</button>
      <select class="mini" aria-label="Copiar o desenho de outra letra" value="" onchange={(e) => { const de = e.currentTarget.value; e.currentTarget.value = ''; if (de) por(pecasDe(l, de).map((q) => ({ f: q.f, p: [...q.p] }))); }}>
        <option value="">Copiar de…</option>
        {#each feitas.filter((s) => s.forma !== som.forma) as s (s.forma)}<option value={s.forma}>{nomeDaForma(s.forma)}</option>{/each}
      </select>
    </div>
  </div>
  <div class="lado">
    <p class="qual"><b>{nomeDaForma(som.forma)}</b> {#if som.leitura}<span>se lê “{som.leitura}”</span>{/if}</p>
    <div class="grupos">
      {#each GRUPOS as [tipo, nome] (tipo)}
        {@const lista = alfabeto.filter((s) => tipoDe(s.forma) === tipo)}
        {#if lista.length}
          <div class="letras" role="group" aria-label={nome}>
            {#each lista as s (s.forma)}
              {@const t = l.letras[s.forma]}
              <button type="button" class:sel={s.forma === som.forma} class:feita={!!t?.length} aria-pressed={s.forma === som.forma} aria-label={`Letra ${nomeDaForma(s.forma)}`} title={s.leitura} onclick={() => (forma = s.forma)}>
                <small>{nomeDaForma(s.forma)}</small>
                {#if t?.length}<svg viewBox="0 0 100 100" aria-hidden="true">{#each t as x, i (i)}<path d={caminhoDoTraco(x)} />{/each}</svg>{:else}<span class="falta" aria-hidden="true"></span>{/if}
              </button>
            {/each}
          </div>
        {/if}
      {/each}
    </div>
    <p class="linha">
      <span class="mu-vazio">{feitas.length} de {alfabeto.length} desenhadas</span>
      {#if faltam.length}<button type="button" class="mu-b mini" onclick={() => inventar(faltam)}><Dices size={12} /> {feitas.length ? 'Inventar as que faltam' : 'Inventar todas'}</button>{/if}
    </p>
    {#if livre}
      <label class="livre">Escreva na língua<input type="text" maxlength="200" aria-label="Escreva na língua" placeholder={frase} bind:value={escrever} /></label>
    {/if}
    <div class="amostra" aria-label="No texto"><Escrito texto={escrever.trim() || amostra} letras={l.letras} tamanho={34} /></div>
  </div>
</div>
{/if}

<style>
  .escrita { display: flex; gap: 18px; flex-wrap: wrap; }
  .esq { display: flex; flex-direction: column; gap: 8px; width: 290px; }
  .acoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .acoes select { height: 26px; font-size: 12px; max-width: 110px; }
  .lado { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 8px; }
  p { margin: 0; }
  .qual { font-size: 13px; color: var(--muted); }
  .qual b { font-family: var(--serif); font-weight: 500; font-size: 20px; color: var(--texto); margin-right: 6px; }
  .grupos { display: flex; flex-direction: column; gap: 8px; max-height: 232px; overflow-y: auto; padding: 2px; }
  .letras { display: grid; grid-template-columns: repeat(auto-fill, 44px); gap: 4px; }
  .letras button { position: relative; width: 44px; height: 48px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; cursor: pointer; }
  .letras button:hover { background: var(--hover); }
  .letras button.sel { background: var(--sel); border-color: var(--sage); }
  .letras small { font-size: 11.5px; line-height: 15px; color: var(--muted); }
  .letras .feita small { color: var(--sage); }
  .letras svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
  .falta { width: 14px; height: 30px; }
  .falta::after { content: ''; display: block; width: 14px; margin-top: 14px; border-top: 1px dashed var(--borda-forte); }
  .linha { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 12.5px; }
  .livre { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .amostra { padding: 4px 0; }
</style>
