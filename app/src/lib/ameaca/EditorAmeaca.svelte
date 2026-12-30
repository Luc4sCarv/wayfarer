<script lang="ts">
  // Formulário da ficha de ameaça (seções Básico com as perícias, Defesas, Ataques, Habilidades): painel da mesa e menu de Fichas.
  import { Plus, X, ImagePlus } from 'lucide-svelte';
  import EditorDefesas from '../ficha/EditorDefesas.svelte';
  import { NOME_TIPO_DANO, TIPOS_DANO, interpretarDefesas } from '../regras/defesas';
  import { CATEGORIAS_TAMANHO, COLOSSAL_MIN, CELULAS_MAX, type CategoriaTamanho } from '../mesa/tokens';
  import { normalizarAmeaca, type AmeacaMestre } from '../mesa/ameacas';
  import { catalogo } from '../conteudo';
  import { textoDoAtaque, type AtaqueAmeaca } from '../regras/ameaca';
  import { dadosExtra, danoExtra, type TipoExtra } from '../dados';

  let { ameaca, onsalvar, onimagem }: { ameaca: AmeacaMestre; onsalvar: (a: AmeacaMestre) => void; onimagem?: (a: AmeacaMestre) => void } = $props();
  const a = $derived(ameaca);
  const salvar = (x: AmeacaMestre) => onsalvar(normalizarAmeaca(x));
  const mudarDados = (x: AmeacaMestre, patch: Partial<AmeacaMestre['dados']>) => salvar({ ...x, dados: { ...x.dados, ...patch } });
  const numero = (t: string, padrao = 0) => (t.trim() !== '' && Number.isFinite(Number(t)) ? Math.round(Number(t)) : padrao);
  const ND_CAMPOS = [
    ['nd', 'ND'], ['iniciativa', 'Iniciativa'], ['percepcao', 'Percepção'], ['fortitude', 'Fortitude'], ['reflexos', 'Reflexos'], ['vontade', 'Vontade'], ['deslocamento', 'Deslocamento'],
  ] as const;

  function mudarAtaque(a: AmeacaMestre, lista: 'corpoACorpo' | 'aDistancia', i: number, patch: Partial<AtaqueAmeaca>) {
    const novo = a.dados[lista].map((x, k) => {
      if (k !== i) return x;
      const y = { ...x, ...patch };
      return { ...y, texto: textoDoAtaque(y) };
    });
    mudarDados(a, { [lista]: novo });
  }
  const nomesDePericia = $derived(catalogo.pericias.map((p) => p.nome).sort((x, y) => x.localeCompare(y, 'pt-BR')));
  /** as que já têm campo próprio no Básico não se repetem na lista de extras */
  const COM_CAMPO = ['Iniciativa', 'Percepção', 'Fortitude', 'Reflexos', 'Vontade'];
  const paraSomar = $derived(nomesDePericia.filter((n) => !COM_CAMPO.includes(n)));
  const periciaDeCostume = (lista: 'corpoACorpo' | 'aDistancia') => (lista === 'corpoACorpo' ? 'Luta' : 'Pontaria');
  let dadosRuins = $state('');
  function mudarDadosExtra(a: AmeacaMestre, lista: 'corpoACorpo' | 'aDistancia', i: number, campo: HTMLInputElement) {
    const at = a.dados[lista][i];
    const t = campo.value.trim();
    if (t && !dadosExtra(t)) {
      dadosRuins = lista + i;
      campo.value = at.extra?.dados ?? '';
      return;
    }
    dadosRuins = '';
    mudarAtaque(a, lista, i, { extra: danoExtra(at.extra?.fixo, t, at.extra?.tipoDados) });
  }

  /** linhas de perícia em que o nome é escrito à mão ("Outra…") */
  let livres = $state<number[]>([]);
  const ehLivre = (i: number, nome: string) => livres.includes(i) || !nomesDePericia.includes(nome);
  const mudarPericia = (i: number, patch: Partial<{ nome: string; bonus: string }>) => mudarDados(a, { pericias: a.dados.pericias.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  function escolherPericia(i: number, valor: string) {
    if (valor === '') livres = [...livres, i];
    else {
      livres = livres.filter((k) => k !== i);
      mudarPericia(i, { nome: valor });
    }
  }
  function somarPericia() {
    const usadas = new Set(a.dados.pericias.map((p) => p.nome));
    const nome = ['Misticismo', ...paraSomar].find((n) => !usadas.has(n)) ?? 'Perícia';
    mudarDados(a, { pericias: [...a.dados.pericias, { nome, bonus: '+0' }] });
  }
  function tirarPericia(i: number) {
    livres = livres.filter((k) => k !== i).map((k) => (k > i ? k - 1 : k));
    mudarDados(a, { pericias: a.dados.pericias.filter((_, k) => k !== i) });
  }
  const novoAtaque = { nome: 'Ataque', bonus: '+0', dano: '1d6', critico: '', texto: 'Ataque +0 (1d6)' };
</script>

<div class="editor-am">
  <section class="form">
    <h4>Básico</h4>
    <div class="grade">
      <label>Nome <input type="text" maxlength="60" value={a.dados.nome} onchange={(e) => mudarDados(a, { nome: e.currentTarget.value.trim() || a.dados.nome })} /></label>
      <label>Tipo <input type="text" maxlength="40" value={a.tipo} onchange={(e) => salvar({ ...a, tipo: e.currentTarget.value })} /></label>
      <label>Tamanho
        <select value={a.tamanho} onchange={(e) => salvar({ ...a, tamanho: e.currentTarget.value as CategoriaTamanho })}>
          {#each CATEGORIAS_TAMANHO as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
        </select>
      </label>
      {#if a.tamanho === 'colossal'}
        <label>Colossal (quadrados) <input type="number" min={COLOSSAL_MIN} max={CELULAS_MAX} value={a.celulasColossal} onchange={(e) => salvar({ ...a, celulasColossal: numero(e.currentTarget.value, 6) })} /></label>
      {/if}
      {#each ND_CAMPOS as [campo, rot] (campo)}
        <label>{rot} <input type="text" maxlength="40" value={a.dados[campo]} onchange={(e) => mudarDados(a, { [campo]: e.currentTarget.value })} /></label>
      {/each}
      <label>Defesa <input type="number" value={a.dados.defesa} onchange={(e) => mudarDados(a, { defesa: numero(e.currentTarget.value, a.dados.defesa) })} /></label>
      <label>PV <input type="number" min="0" value={a.dados.pv} onchange={(e) => mudarDados(a, { pv: Math.max(0, numero(e.currentTarget.value, a.dados.pv)) })} /></label>
      <label>PM <input type="number" min="0" value={a.dados.pm} onchange={(e) => mudarDados(a, { pm: Math.max(0, numero(e.currentTarget.value, a.dados.pm)) })} /></label>
      <label>Cor da borda <input type="color" value={a.cor} onchange={(e) => salvar({ ...a, cor: e.currentTarget.value })} /></label>
    </div>
    <h5>Outras perícias <button class="peq" aria-label="Somar perícia" title="Somar outra perícia" onclick={somarPericia}><Plus size={12} /></button></h5>
    {#each a.dados.pericias as p, i (i)}
      <div class="linha pericia">
        <select aria-label="Qual perícia" value={ehLivre(i, p.nome) ? '' : p.nome} onchange={(e) => escolherPericia(i, e.currentTarget.value)}>
          {#if COM_CAMPO.includes(p.nome) && !ehLivre(i, p.nome)}<option value={p.nome}>{p.nome}</option>{/if}
          {#each paraSomar as n (n)}<option value={n}>{n}</option>{/each}
          <option value="">Outra…</option>
        </select>
        {#if ehLivre(i, p.nome)}<input type="text" aria-label="Nome da perícia" maxlength="60" value={p.nome} onchange={(e) => mudarPericia(i, { nome: e.currentTarget.value.trim() || p.nome })} />{/if}
        <input class="c" type="text" aria-label="Bônus da perícia" maxlength="8" value={p.bonus} onchange={(e) => mudarPericia(i, { bonus: e.currentTarget.value })} />
        <button class="peq" aria-label="Remover perícia {p.nome}" onclick={() => tirarPericia(i)}><X size={12} /></button>
      </div>
    {/each}
    <h4>Defesas e sentidos</h4>
    <label class="larga">Sentidos <input type="text" maxlength="200" value={a.dados.sentidos} onchange={(e) => mudarDados(a, { sentidos: e.currentTarget.value })} /></label>
    <label class="larga">Resistências, imunidades e vulnerabilidades <textarea rows="2" maxlength="600" value={a.dados.resistencias} onchange={(e) => mudarDados(a, { resistencias: e.currentTarget.value })}></textarea></label>
    <EditorDefesas defesas={a.dados.defesas} doTexto={interpretarDefesas(a.dados.resistencias)} onmudar={(defesas) => mudarDados(a, { defesas })} />
    <div class="attrs">
      {#each a.dados.atributos as at, i (at.sigla)}
        <label>{at.sigla} <input type="number" value={at.valor} onchange={(e) => mudarDados(a, { atributos: a.dados.atributos.map((x, k) => (k === i ? { ...x, valor: numero(e.currentTarget.value) } : x)) })} /></label>
      {/each}
    </div>

    {#each [['corpoACorpo', 'Corpo a corpo'], ['aDistancia', 'À distância']] as const as [lista, rot] (lista)}
      <h4>{rot} <button class="peq" onclick={() => mudarDados(a, { [lista]: [...a.dados[lista], { ...novoAtaque }] })}><Plus size={12} /></button></h4>
      {#each a.dados[lista] as at, i (i)}
        <div class="linha">
          <input class="nome-atq" type="text" aria-label="Nome do ataque" value={at.nome} onchange={(e) => mudarAtaque(a, lista, i, { nome: e.currentTarget.value })} />
          <input class="c" type="text" aria-label="Bônus" value={at.bonus} onchange={(e) => mudarAtaque(a, lista, i, { bonus: e.currentTarget.value })} />
          <input class="c" type="text" aria-label="Dano" value={at.dano} onchange={(e) => mudarAtaque(a, lista, i, { dano: e.currentTarget.value })} />
          <input class="c" type="text" aria-label="Crítico" placeholder="20/x2" title="Vazio vale 20/x2. Para não ter crítico, escreva um traço (-)." value={at.critico} onchange={(e) => mudarAtaque(a, lista, i, { critico: e.currentTarget.value })} />
          <select aria-label="Tipo de dano" value={at.tipoDano ?? ''} onchange={(e) => mudarAtaque(a, lista, i, { tipoDano: e.currentTarget.value })}>
            <option value="">sem tipo</option>
            {#each TIPOS_DANO as t (t)}<option value={t}>{NOME_TIPO_DANO[t]}</option>{/each}
            <option value="corte, perfuracao">Corte ou Perfuração</option>
            {#if at.tipoDano?.includes(',') && at.tipoDano !== 'corte, perfuracao'}<option value={at.tipoDano}>{at.tipoDano}</option>{/if}
          </select>
          <button class="peq tira-atq" aria-label="Remover ataque" onclick={() => mudarDados(a, { [lista]: a.dados[lista].filter((_, k) => k !== i) })}><X size={12} /></button>
        </div>
        <div class="linha do-ataque">
          <span class="dados-extra">
            <label title="Soma ao dano e não multiplica no crítico">Dados extra <input class="c" type="text" placeholder="2d6" value={at.extra?.dados ?? ''} onchange={(e) => mudarDadosExtra(a, lista, i, e.currentTarget)} /></label>
            <select aria-label="Tipo dos dados extras" title={at.extra?.dados ? 'Tipo de dano só dos dados extras' : 'Escreva os dados extras para escolher o tipo deles'} disabled={!at.extra?.dados} value={at.extra?.tipoDados ?? ''} onchange={(e) => mudarAtaque(a, lista, i, { extra: danoExtra(at.extra?.fixo, at.extra?.dados, (e.currentTarget.value || undefined) as TipoExtra | undefined) })}>
              <option value="">Mesmo tipo do ataque</option>
              <option value="nenhum">Físico (sem tipo)</option>
              {#each TIPOS_DANO as t (t)}<option value={t}>{NOME_TIPO_DANO[t]}</option>{/each}
            </select>
          </span>
          <label title="Soma ao dano e não multiplica no crítico">Dano extra <input class="c" type="number" step="1" placeholder="0" value={at.extra?.fixo ?? ''} onchange={(e) => mudarAtaque(a, lista, i, { extra: danoExtra(e.currentTarget.value, at.extra?.dados, at.extra?.tipoDados) })} /></label>
          <label class="per">Perícia
            <select value={at.pericia ?? periciaDeCostume(lista)} onchange={(e) => mudarAtaque(a, lista, i, { pericia: e.currentTarget.value === periciaDeCostume(lista) ? undefined : e.currentTarget.value })}>
              {#if at.pericia && !nomesDePericia.includes(at.pericia)}<option value={at.pericia}>{at.pericia}</option>{/if}
              {#each nomesDePericia as n (n)}<option value={n}>{n}</option>{/each}
            </select>
          </label>
        </div>
        {#if dadosRuins === lista + i}<small class="ruim" role="alert">Dados extra: só dados somados, como 2d6 ou 1d6+1d4.</small>{/if}
      {/each}
    {/each}

    <h4>Habilidades <button class="peq" onclick={() => mudarDados(a, { habilidades: [...a.dados.habilidades, { nome: 'Habilidade', descricao: '' }] })}><Plus size={12} /></button></h4>
    {#each a.dados.habilidades as h, i (i)}
      <div class="hab">
        <div class="linha">
          <input type="text" aria-label="Nome da habilidade" value={h.nome} onchange={(e) => mudarDados(a, { habilidades: a.dados.habilidades.map((x, k) => (k === i ? { ...x, nome: e.currentTarget.value } : x)) })} />
          <button class="peq" aria-label="Remover habilidade" onclick={() => mudarDados(a, { habilidades: a.dados.habilidades.filter((_, k) => k !== i) })}><X size={12} /></button>
        </div>
        <textarea rows="2" aria-label="Descrição" value={h.descricao} onchange={(e) => mudarDados(a, { habilidades: a.dados.habilidades.map((x, k) => (k === i ? { ...x, descricao: e.currentTarget.value } : x)) })}></textarea>
      </div>
    {/each}

    <label class="larga">Tesouro <input type="text" maxlength="300" value={a.dados.tesouro} onchange={(e) => mudarDados(a, { tesouro: e.currentTarget.value })} /></label>
    {#if onimagem}<button class="sec" onclick={() => onimagem(a)}><ImagePlus size={14} /> {a.imagem ? 'Trocar a imagem do token' : 'Imagem do token'}</button>{/if}
  </section>
</div>

<style>
  .editor-am { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; color: var(--texto); }
  h4 { display: flex; align-items: center; gap: 6px; margin: 6px 0 2px; font-size: 12px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
  input, select, textarea { min-width: 0; padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; box-sizing: border-box; }
  input:focus, select:focus, textarea:focus { outline: 1px solid var(--sage); }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); font-weight: 500; }
  .sec:hover { background: var(--menu); }
  .peq { width: 22px; height: 22px; border: 1px solid var(--borda); }
  .form { display: flex; flex-direction: column; gap: 6px; }
  .grade { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px 8px; }
  .grade label, .larga { min-width: 0; }
  .grade input, .grade select, .larga input, .larga textarea { width: 100%; }
  label { display: flex; flex-direction: column; gap: 2px; color: var(--muted); font-size: 11.5px; }
  .larga { grid-column: 1 / -1; }
  .attrs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .attrs input { width: 100%; padding: 5px 3px; text-align: center; }
  .linha { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
  .linha input { flex: 1; min-width: 0; }
  .editor-am :global(.defesas-combate fieldset) { min-width: 0; }
  .linha .c { flex: none; width: 60px; }
  /* o nome ocupa a primeira linha (com o X ao lado); os números vão embaixo */
  .linha input.nome-atq { flex: 1 1 calc(100% - 30px); }
  .linha .nome-atq ~ * { order: 1; }
  .linha .nome-atq ~ .tira-atq { order: 0; }
  .do-ataque { gap: 4px 8px; margin-bottom: 4px; }
  .do-ataque label { flex-direction: row; align-items: center; gap: 4px; }
  .do-ataque .per { min-width: 0; }
  /* o tipo não se separa dos dados extras */
  .dados-extra { display: flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; }
  .dados-extra label { flex: none; }
  .linha .dados-extra select { flex: 0 1 auto; min-width: 0; }
  .pericia select { flex: 1; min-width: 0; }
  h5 { display: flex; align-items: center; gap: 6px; margin: 2px 0 0; font-size: 11.5px; font-weight: 600; color: var(--muted); }
  .ruim { color: var(--aviso); }
  .linha select { flex: none; max-width: 100%; }
  .hab { display: flex; flex-direction: column; gap: 3px; }
  .peq { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .peq:hover { background: var(--hover); color: var(--texto-forte); }
  .sec { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: var(--raio); font-size: 12.5px; cursor: pointer; }
</style>
