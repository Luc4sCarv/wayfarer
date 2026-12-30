<script lang="ts">
  // Importar a ficha do Roll20: escolhe o HTML, confere o que foi lido e só então cria. Nada é salvo antes do "Criar ficha".
  import { FileUp, TriangleAlert, X } from 'lucide-svelte';
  import { catalogo, carregarTudo } from '../conteudo';
  import { semFantasmas } from '../livros/origem';
  import { ErroRoll20, MAX_BYTES_HTML, lerHtmlRoll20 } from '../ficha/roll20Html';
  import { montarFicha, sugerir, type Escolhas, type Roll20Bruto, type Situacao, type Sugestao, type Usar } from '../regras/importarRoll20';
  import type { Ficha } from '../regras/tipos';

  let { onfechar, onimportar }: { onfechar: () => void; onimportar: (f: Ficha) => void } = $props();

  let bruto = $state.raw<Roll20Bruto | null>(null);
  let erro = $state('');
  let lendo = $state(false);
  let e = $state<Escolhas>({ nome: '', classes: [{ id: '', nivel: null }], racaId: '', origemId: '', divindadeId: '' });
  let usar = $state<Usar>({});
  let sug = $state.raw<ReturnType<typeof sugerir> | null>(null);

  const porNome = <T extends { nome: string }>(o: Record<string, T>) => Object.entries(o).sort((a, b) => a[1].nome.localeCompare(b[1].nome, 'pt'));
  const nivelOk = (n: number | null) => n !== null && Number.isInteger(n) && n >= 1 && n <= 20;
  const somaNiveis = $derived(e.classes.reduce((s, c) => s + (c.nivel ?? 0), 0));
  const imp = $derived(bruto ? montarFicha($state.snapshot(bruto) as Roll20Bruto, $state.snapshot(e) as Escolhas, semFantasmas(catalogo), $state.snapshot(usar)) : null);
  const GRUPOS: { s: Situacao; nome: string; dica: string }[] = [
    { s: 'nao', nome: 'Não reconhecido', dica: 'Vai para as Anotações da ficha, com o texto.' },
    { s: 'duvida', nome: 'Em dúvida', dica: 'Confira na ficha depois.' },
    { s: 'certo', nome: 'Reconhecido', dica: '' },
  ];
  const quantos = (s: Situacao) => imp?.itens.filter((i) => i.situacao === s).length ?? 0;
  const faltaTexto = $derived([...(e.classes.every((c) => c.id) ? [] : ['a classe']), ...(e.classes.every((c) => nivelOk(c.nivel)) && somaNiveis <= 20 ? [] : ['o nível (de 1 a 20, somando as classes)'])].join(' e '));
  const classeRepetida = $derived(new Set(e.classes.map((c) => c.id)).size < e.classes.length);
  // com a primeira linha vazia, a sugestão preenche essa linha
  const adicionarClasse = (id = '') => (e.classes = id && !e.classes[0].id ? [{ id, nivel: e.classes[0].nivel }, ...e.classes.slice(1)] : [...e.classes, { id, nivel: null }]);
  const nomeClasse = (id: string) => catalogo.classes[id]?.nome ?? id;

  async function escolheu(ev: Event) {
    const el = ev.currentTarget as HTMLInputElement;
    const arq = el.files?.[0];
    el.value = '';
    if (!arq) return;
    erro = '';
    lendo = true;
    try {
      if (arq.size > MAX_BYTES_HTML) throw new ErroRoll20('Arquivo grande demais para uma ficha (mais de 5 MB).');
      await carregarTudo();
      const b = lerHtmlRoll20(await arq.text());
      const s = sugerir(b, catalogo);
      sug = s;
      e = { nome: b.nome, classes: [{ id: s.classe?.id ?? '', nivel: s.nivel }], racaId: s.raca?.id ?? '', origemId: s.origem?.id ?? '', divindadeId: s.divindade?.id ?? '' };
      usar = {};
      bruto = b;
    } catch (x) {
      bruto = null;
      erro = x instanceof ErroRoll20 ? x.message : 'Não foi possível ler esse arquivo.';
    } finally {
      lendo = false;
    }
  }
  function criar() {
    if (!imp || faltaTexto) return;
    onimportar(imp.ficha);
  }
  const porque = (s: Sugestao | null | undefined, atual: string) => (!s || s.id !== atual ? '' : s.porque ? `sugestão por: ${s.porque}` : 'veio no arquivo');
</script>

<svelte:window onkeydowncapture={(ev) => { if (ev.key === 'Escape') { ev.stopImmediatePropagation(); onfechar(); } }} />

<div class="r20-fundo" role="presentation">
  <div class="r20" role="dialog" aria-modal="true" aria-label="Importar ficha do Roll20">
    <header>
      <h2>Importar ficha do Roll20</h2>
      <button type="button" class="r20-x" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    </header>
    <div class="r20-corpo">
      <p class="r20-aviso"><TriangleAlert size={16} /> <span>A importação é automática e <strong>pode ter erro</strong>. Confira tudo abaixo e depois na ficha.</span></p>
      <label class="r20-arq">
        <span><FileUp size={15} /> {bruto ? 'Trocar o arquivo' : 'Escolher o HTML da ficha salva'}</span>
        <input type="file" accept=".html,.htm,text/html" aria-label="Arquivo HTML da ficha do Roll20" onchange={escolheu} />
      </label>
      {#if lendo}<p class="r20-nota">Lendo…</p>{/if}
      {#if erro}<p class="r20-erro" role="alert">{erro}</p>{/if}

      {#if bruto && imp}
        <p class="r20-resumo" role="status" aria-label="Resumo da importação">
          <span class="certo">{quantos('certo')} {quantos('certo') === 1 ? 'certo' : 'certos'}</span>
          <span class="duvida">{quantos('duvida')} em dúvida</span>
          <span class="nao">{quantos('nao')} {quantos('nao') === 1 ? 'não reconhecido' : 'não reconhecidos'}</span>
        </p>
        <p class="r20-nota">O arquivo salvo do Roll20 quase nunca guarda raça, classe, origem e nível: escolha aqui.</p>
        <div class="r20-campos">
          <label>Nome<input type="text" maxlength="80" bind:value={e.nome} /></label>
          <label class:r20-destaque={!e.racaId}>Raça<select aria-label="Raça" aria-describedby={e.racaId ? undefined : 'r20-sem-raca'} bind:value={e.racaId}><option value="">Não sei a raça</option>{#each porNome(catalogo.racas) as [id, x] (id)}<option value={id}>{x.nome}</option>{/each}</select>{#if e.racaId}<small>{porque(sug?.raca, e.racaId)}</small>{:else}<small id="r20-sem-raca"><TriangleAlert size={12} /> Sem a raça, os ajustes de atributo e as habilidades dela ficam de fora.</small>{/if}</label>
          <label>Origem<select aria-label="Origem" bind:value={e.origemId}><option value="">Sem origem</option>{#each porNome(catalogo.origens) as [id, x] (id)}<option value={id}>{x.nome}</option>{/each}</select><small>{porque(sug?.origem, e.origemId)}</small></label>
          <label>Divindade<select aria-label="Divindade" bind:value={e.divindadeId}><option value="">Nenhuma</option>{#each porNome(catalogo.deuses) as [id, x] (id)}<option value={id}>{x.nome}</option>{/each}</select><small>{porque(sug?.divindade, e.divindadeId)}</small></label>
        </div>

        <fieldset class="r20-classes">
          <legend>Classe e nível</legend>
          {#each e.classes as c, k (k)}
            <div class="r20-classe">
              <label>{k ? 'Outra classe' : 'Classe'}<select aria-label={k ? `Classe ${k + 1}` : 'Classe'} bind:value={c.id}><option value="">Escolha…</option>{#each porNome(catalogo.classes) as [id, x] (id)}<option value={id}>{x.nome}</option>{/each}</select></label>
              <label>{e.classes.length > 1 ? 'Níveis nela' : 'Nível'}<input type="number" min="1" max="20" aria-label={k ? `Nível ${k + 1}` : 'Nível'} value={c.nivel ?? ''} oninput={(ev) => (c.nivel = ev.currentTarget.value === '' ? null : Number(ev.currentTarget.value))} /></label>
              {#if k}<button type="button" class="r20-x" aria-label={`Tirar a classe ${k + 1}`} onclick={() => (e.classes = e.classes.filter((_, i) => i !== k))}><X size={15} /></button>{/if}
            </div>
          {/each}
          <small class="r20-nota">{e.classes.length > 1 && porque(sug?.classe, e.classes[0].id) ? 'Primeira classe: ' : ''}{porque(sug?.classe, e.classes[0].id)}{bruto.nd !== null && e.classes.length === 1 && e.classes[0].nivel === sug?.nivel ? ` · nível sugerido pelo ND ${bruto.nd} do arquivo` : ''}</small>
          {#each (sug?.outrasClasses ?? []).filter((o) => !e.classes.some((c) => c.id === o.id)) as o (o.id)}
            <p class="r20-nota">Há habilidade de {nomeClasse(o.id)} ({o.porque}). <button type="button" class="r20-sec" onclick={() => adicionarClasse(o.id)}>Adicionar {nomeClasse(o.id)}</button></p>
          {/each}
          {#if e.classes.length > 1}<p class="r20-nota">Nível do personagem: {somaNiveis}. A primeira classe é a do 1º nível.</p>{/if}
          {#if classeRepetida}<p class="r20-nota">A mesma classe aparece duas vezes: os níveis serão somados.</p>{/if}
          <button type="button" class="r20-sec r20-mais" onclick={() => adicionarClasse()}>Adicionar outra classe</button>
        </fieldset>

        {#if imp.diferencas.length}
          <h3>Contas que não batem</h3>
          <p class="r20-nota">Escolha qual número fica na ficha. O do Roll20 entra como ajuste ("outros" ou opções do ataque).</p>
          <ul class="r20-dif">
            {#each imp.diferencas as d (d.chave)}
              <li>
                <span>{d.nome}</span>
                <label><input type="radio" name={`r20-${d.chave}`} checked={(usar[d.chave] ?? 'roll20') === 'roll20'} onchange={() => (usar = { ...usar, [d.chave]: 'roll20' })} /> Roll20: {d.roll20}</label>
                <label><input type="radio" name={`r20-${d.chave}`} checked={usar[d.chave] === 'app'} onchange={() => (usar = { ...usar, [d.chave]: 'app' })} /> App: {d.app}</label>
              </li>
            {/each}
          </ul>
        {/if}
        {#if imp.soAviso.length}
          <p class="r20-nota">Perícias que não batem (sem ajuste na ficha; ficam anotadas): {imp.soAviso.map((p) => `${p.nome} ${p.roll20} no Roll20, ${p.app} aqui${p.penalidade ? ` (já com ${p.penalidade} de armadura ou carga)` : ''}`).join('; ')}.</p>
        {/if}

        <p class="r20-nota">O que você escreveu nos poderes e magias reconhecidos vai para as Anotações; a ficha mostra o texto do livro.</p>
        {#each GRUPOS as g (g.s)}
          {@const lista = imp.itens.filter((i) => i.situacao === g.s)}
          {#if lista.length}
            <section class="r20-grupo {g.s}" aria-label={g.nome}>
              <!-- os certos começam recolhidos: o que pede conferência fica à vista -->
              <details open={g.s !== 'certo'}>
                <summary><h3>{g.nome} ({lista.length})</h3></summary>
                {#if g.dica}<p class="r20-nota">{g.dica}</p>{/if}
                <ul>
                  {#each lista as i, k (k)}
                    <li><strong>{i.nome}</strong><span>{i.destino}</span></li>
                  {/each}
                </ul>
              </details>
            </section>
          {/if}
        {/each}
      {/if}
    </div>
    <footer>
      {#if bruto && faltaTexto}<span class="r20-falta" role="status">Falta escolher {faltaTexto}.</span>{/if}
      <button type="button" class="r20-sec" onclick={onfechar}>Cancelar</button>
      <button type="button" class="r20-pri" disabled={!bruto || !!faltaTexto} onclick={criar}>Criar ficha</button>
    </footer>
  </div>
</div>

<style>
  .r20-fundo { position: fixed; inset: 0; z-index: 25; display: grid; place-items: center; background: rgba(0, 0, 0, 0.65); }
  .r20 { width: min(720px, 94vw); max-height: 92vh; display: flex; flex-direction: column; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 16px 20px 10px; border-bottom: 1px solid var(--borda); }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 23px; }
  h3 { margin: 6px 0 0; font-family: var(--serif); font-weight: 400; font-size: 18px; }
  .r20-x { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .r20-x:hover { background: var(--hover); color: var(--texto); }
  .r20-corpo { overflow-y: auto; min-height: 0; padding: 12px 20px 16px; display: flex; flex-direction: column; gap: 10px; }
  .r20-aviso { display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 9px 11px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); line-height: 1.45; }
  .r20-aviso :global(svg) { flex: none; margin-top: 2px; color: var(--aviso); }
  .r20-nota { margin: 0; color: var(--muted); font-size: 12.5px; line-height: 1.5; }
  .r20-erro { margin: 0; color: var(--erro); }
  .r20-arq { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .r20-arq span { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
  .r20-arq input { min-width: 0; max-width: 100%; color: var(--texto-2); }
  .r20-classes { margin: 0; padding: 8px 12px 10px; border: 1px solid var(--borda); border-radius: var(--raio); display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .r20-classes legend { padding: 0 4px; font-size: 12px; color: var(--muted); }
  .r20-classe { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
  .r20-classe label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); flex: 0 1 220px; min-width: 0; }
  .r20-classe label + label { flex-basis: 100px; }
  .r20-classe input, .r20-classe select { width: 100%; box-sizing: border-box; height: 34px; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  .r20-mais { align-self: flex-start; }
  .r20-nota .r20-sec { padding: 3px 10px; margin-left: 6px; }
  .r20-campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  .r20-campos label { display: flex; flex-direction: column; gap: 3px; min-width: 0; font-size: 12px; color: var(--muted); }
  .r20-campos input, .r20-campos select { width: 100%; box-sizing: border-box; height: 34px; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  .r20-campos small { min-height: 14px; line-height: 1.3; overflow-wrap: anywhere; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .r20-dif li { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; padding: 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .r20-dif span { min-width: 90px; font-weight: 600; }
  .r20-dif label { display: inline-flex; align-items: center; gap: 6px; }
  .r20-grupo summary { cursor: pointer; }
  .r20-grupo summary h3 { display: inline; }
  .r20-grupo details > * + * { margin-top: 4px; }
  .r20-resumo { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; font-weight: 600; }
  .r20-resumo span { padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); }
  .r20-resumo .duvida { color: var(--aviso); }
  .r20-resumo .nao { color: var(--erro); }
  .r20-campos .r20-destaque { color: var(--texto); font-weight: 600; }
  .r20-campos .r20-destaque select { border: 2px solid var(--aviso); }
  .r20-destaque small { color: var(--aviso); font-weight: 400; }
  .r20-grupo li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 14px; padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); font-size: 12.5px; }
  .r20-grupo li strong { font-weight: 600; overflow-wrap: anywhere; min-width: 0; }
  .r20-grupo li span { color: var(--muted); }
  .r20-grupo.nao h3 { color: var(--erro); }
  .r20-grupo.duvida h3 { color: var(--aviso); }
  footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--borda); }
  .r20-falta { margin-right: auto; color: var(--muted); font-size: 12.5px; }
  .r20-sec, .r20-pri { padding: 8px 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: pointer; font-weight: 600; font-size: 12.5px; }
  .r20-pri { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); }
  .r20-pri:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
