<script lang="ts">
  import { MOLDURAS, ehMolduraToken, SEM_MOLDURA } from '../regras/molduras';
  import EditorMoldura from '../tokens/EditorMoldura.svelte';
  import { suasMolduras } from '../tokens/molduras.svelte';
  import { inicialDe } from '../fichaUi';
  // Aba "Token" do painel lateral: as ações do token clicado que pedem mais espaço (condições, PV e PM, rolar, luz e visão, notas).
  // O submenu em volta do token (MenuToken) abre esta aba já na seção certa. Quem não pode editar o token (jogador, em tokens que
  // não são dele) só lê. Sem estilo: controles padrão, como o resto do painel.
  import { tick } from 'svelte';
  import { ALCANCE_VISAO_MAX, MAX_NOTAS_TOKEN, barraNova, type Token } from './tokens';
  import { TIPOS_FONTE, type FonteLuz, type TipoFonte } from './luz';
  import { iconeDaCondicao } from './condicoesIcones';
  import type { RacaComVisao } from './visao';

  export type SecaoToken = 'condicoes' | 'pv' | 'rolar' | 'luz' | 'notas';
  export interface AcaoRolar {
    rotulo: string;
    fazer: () => void;
  }

  let { token, editavel, ehMestre, foco = null, condicoes, racas, fontes = [], acoesRolar = [], onmudar, onpv, onacenderluz, onmudarluz, onremoverluz, onfechar, origens = [], onencerrar }: {
    /** mestre: de que magia veio cada condição */
    origens?: { condicao: string; acao: string; magia: string; quem: string }[];
    onencerrar?: (acao: string) => void;
    token: Token | null;
    /** pode alterar este token (mestre); fora disso só lê */
    editavel: boolean;
    ehMestre: boolean;
    /** pedido de foco (n muda a cada pedido, para repetir a mesma seção) */
    foco?: { secao: SecaoToken; n: number } | null;
    condicoes: { id: string; nome: string }[];
    /** raças do catálogo com visão especial (visao.ts) */
    racas: RacaComVisao[];
    /** fontes de luz presas a este token */
    fontes?: FonteLuz[];
    acoesRolar?: AcaoRolar[];
    onmudar: (patch: Partial<Token>) => void;
    onpv: (alvo: 'pv' | 'pm', valor: number, max: number) => void;
    onacenderluz: (tipo: TipoFonte) => void;
    onmudarluz: (id: string, patch: Partial<FonteLuz>) => void;
    onremoverluz: (id: string) => void;
    onfechar: () => void;
  } = $props();

  let raiz: HTMLElement | undefined = $state();
  let criandoMoldura = $state(false);
  let tipoNovaLuz = $state<TipoFonte>('tocha');
  let racaEscolhida = $state('');

  $effect(() => {
    const f = foco;
    if (!f || !raiz) return;
    void tick().then(() => {
      const sec = raiz?.querySelector<HTMLElement>(`[data-secao="${f.secao}"]`);
      if (!sec) return;
      sec.scrollIntoView({ block: 'nearest' });
      sec.classList.add('destaque');
      setTimeout(() => sec.classList.remove('destaque'), 1200);
      sec.querySelector<HTMLElement>('input, button, textarea, select')?.focus();
    });
  });

  const num = (t: string) => (t.trim() !== '' && Number.isFinite(Number(t)) ? Math.max(0, Math.round(Number(t))) : null);
  function mudarBarra(alvo: 'pv' | 'pm', campo: 'v' | 'max', t: string) {
    if (!token || !editavel) return;
    const n = num(t);
    if (n === null) return;
    const atual = token.barras[alvo] ?? barraNova(0);
    const max = campo === 'max' ? n : atual.max;
    const v = campo === 'v' ? n : Math.min(atual.v, max);
    if (token.ligacao?.tipo === 'jogador') return onpv(alvo, v, max);
    onmudar({ barras: { ...token.barras, [alvo]: { v, max } } });
  }
  let buscaCond = $state('');
  const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const nomeCondicao = (id: string) => condicoes.find((c) => c.id === id)?.nome ?? id;
  /** uma linha por magia: o que ela pôs neste token */
  const deMagia = $derived([...new Set(origens.map((o) => o.acao))].map((acao) => {
    const dela = origens.filter((o) => o.acao === acao);
    return { acao, magia: dela[0].magia, quem: dela[0].quem, condicoes: dela.map((o) => nomeCondicao(o.condicao)).join(', ') };
  }));
  const condicoesVisiveis = $derived(condicoes.filter((c) => semAcento(c.nome).includes(semAcento(buscaCond.trim()))));
  function alternarCond(id: string) {
    if (!token || !editavel) return;
    onmudar({ condicoes: token.condicoes.includes(id) ? token.condicoes.filter((c) => c !== id) : [...token.condicoes, id] });
  }
  /** vazio ou 0 = não tem */
  function mudarVisao(campo: 'alcanceVisao' | 'visaoEscuro' | 'visaoPenumbra', t: string) {
    const n = Number(t);
    onmudar({ [campo]: t.trim() !== '' && Number.isFinite(n) && n > 0 ? Math.min(ALCANCE_VISAO_MAX, n) : undefined });
  }
  function aplicarRaca() {
    const r = racas.find((x) => x.id === racaEscolhida);
    if (r) onmudar({ visaoEscuro: undefined, visaoPenumbra: undefined, ...r.campos });
  }
</script>

<div class="token-painel" bind:this={raiz}>
  {#if !token}
    <p class="vazio">Clique em um token no mapa para ver as ações dele aqui.</p>
  {:else}
    <header>
      <strong>{token.nome}</strong>
      {#if !editavel}<span class="leitura">somente leitura</span>{/if}
      <button class="peq" title="Fechar o menu deste token" aria-label="Fechar o token" onclick={onfechar}>Fechar</button>
    </header>

    <section data-secao="condicoes" tabindex="-1" aria-label="Condições">
      <h4>Condições</h4>
      <input class="busca-cond" type="search" placeholder="Buscar condição" aria-label="Buscar condição" bind:value={buscaCond} />
      <div class="conds">
        {#each condicoesVisiveis as c (c.id)}
          {@const ic = iconeDaCondicao(c.id)}
          <button class="cond" class:on={token.condicoes.includes(c.id)} disabled={!editavel} title={c.nome} aria-label={c.nome} aria-pressed={token.condicoes.includes(c.id)} style="--c:{ic.cor}" onclick={() => alternarCond(c.id)}><span class="gl" aria-hidden="true">{ic.glifo}</span><span class="nm">{c.nome}</span></button>
        {:else}
          <p class="dica">Nenhuma condição com esse nome.</p>
        {/each}
      </div>
      <p class="dica">{token.condicoes.length ? token.condicoes.map(nomeCondicao).join(', ') : 'Nenhuma condição.'}</p>
      {#if deMagia.length}
        <ul class="de-magia" aria-label="Condições postas por magia">
          {#each deMagia as m (m.acao)}
            <li>
              <span><strong>{m.condicoes}</strong>: {m.magia}, de {m.quem}</span>
              {#if onencerrar}<button type="button" class="peq" title="Tira tudo o que esta magia pôs, em todos os alvos" aria-label="Encerrar {m.magia}" onclick={() => onencerrar(m.acao)}>Encerrar magia</button>{/if}
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section data-secao="pv" tabindex="-1" aria-label="PV e PM">
      <h4>PV e PM</h4>
      {#if token.ligacao?.tipo === 'jogador' && editavel}<p class="dica">Ligado à ficha de {token.ligacao.nome}: a alteração vai para a ficha dele.</p>{/if}
      {#each ['pv', 'pm'] as const as k (k)}
        {@const b = token.barras[k]}
        <div class="linha">
          <span class="rot">{k.toUpperCase()}</span>
          {#if b}
            <input type="number" min="0" aria-label="{k.toUpperCase()} atual" value={b.v} disabled={!editavel} onchange={(e) => mudarBarra(k, 'v', e.currentTarget.value)} />
            <span>/</span>
            <input type="number" min="0" aria-label="{k.toUpperCase()} máximo" value={b.max} disabled={!editavel} onchange={(e) => mudarBarra(k, 'max', e.currentTarget.value)} />
          {:else if editavel}
            <button class="peq" onclick={() => onmudar({ barras: { ...token.barras, [k]: barraNova(10) } })}>Criar barra</button>
          {:else}
            <span class="dica">sem barra</span>
          {/if}
        </div>
      {/each}
    </section>

    <section data-secao="rolar" tabindex="-1" aria-label="Rolar">
      <h4>Rolar</h4>
      <div class="bts">
        {#each acoesRolar as a (a.rotulo)}<button class="peq" onclick={a.fazer}>{a.rotulo}</button>{/each}
      </div>
      <p class="dica">O resultado aparece no chat.</p>
    </section>

    <section data-secao="luz" tabindex="-1" aria-label="Luz e visão">
      <h4>Luz e visão</h4>
      {#if editavel}
        <label class="campo">Alcance da visão (quadrados)
          <input type="number" min="0" max={ALCANCE_VISAO_MAX} step="0.5" placeholder="sem limite" aria-label="Alcance da visão em quadrados" value={token.alcanceVisao ?? ''} onchange={(e) => mudarVisao('alcanceVisao', e.currentTarget.value)} />
        </label>
        <label class="campo" title="Enxerga na escuridão total até esta distância (Livro Básico: alcance curto = 6 quadrados)">Visão no escuro (quadrados)
          <input type="number" min="0" max={ALCANCE_VISAO_MAX} step="0.5" placeholder="não tem" aria-label="Visão no escuro em quadrados" value={token.visaoEscuro ?? ''} onchange={(e) => mudarVisao('visaoEscuro', e.currentTarget.value)} />
        </label>
        <label class="campo" title="Enxerga na escuridão leve até esta distância (Livro Básico: alcance curto = 6 quadrados)">Visão na penumbra (quadrados)
          <input type="number" min="0" max={ALCANCE_VISAO_MAX} step="0.5" placeholder="não tem" aria-label="Visão na penumbra em quadrados" value={token.visaoPenumbra ?? ''} onchange={(e) => mudarVisao('visaoPenumbra', e.currentTarget.value)} />
        </label>
        <div class="linha">
          <select aria-label="Raça para a visão" bind:value={racaEscolhida}>
            <option value="">Visão pela raça...</option>
            {#each racas as r (r.id)}<option value={r.id}>{r.nome} ({r.visao})</option>{/each}
          </select>
          <button class="peq" disabled={!racaEscolhida} onclick={aplicarRaca}>Aplicar</button>
        </div>
        <h5>Luz que este token carrega</h5>
        {#each fontes as f (f.id)}
          <div class="linha">
            <span>{TIPOS_FONTE.find((t) => t.id === f.tipo)?.nome ?? f.tipo} ({f.plena}+{f.penumbra})</span>
            <button class="peq" onclick={() => onmudarluz(f.id, { apagada: f.apagada ? undefined : true })}>{f.apagada ? 'Acender' : 'Apagar'}</button>
            <button class="peq" onclick={() => onremoverluz(f.id)}>Remover</button>
          </div>
        {:else}
          <p class="dica">Nenhuma. A luz só vale com a iluminação dinâmica ligada.</p>
        {/each}
        <div class="linha">
          <select aria-label="Tipo de luz do token" bind:value={tipoNovaLuz}>
            {#each TIPOS_FONTE as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
          </select>
          <button class="peq" onclick={() => onacenderluz(tipoNovaLuz)}>Acender no token</button>
        </div>
      {:else}
        <p class="dica">Visão no escuro: {token.visaoEscuro ? `${token.visaoEscuro} quadrados` : 'não tem'}. Na penumbra: {token.visaoPenumbra ? `${token.visaoPenumbra} quadrados` : 'não tem'}.</p>
      {/if}
    </section>

    {#if ehMestre}
      <section data-secao="moldura" tabindex="-1" aria-label="Moldura">
        <h4>Moldura</h4>
        <div class="linha">
          <select aria-label="Moldura do token" value={token.moldura ?? ''} disabled={!editavel} onchange={(e) => onmudar({ moldura: ehMolduraToken(e.currentTarget.value) ? e.currentTarget.value : undefined })}>
            {#if token.dono || token.ligacao?.tipo === 'jogador'}
              <option value="">A que o jogador escolheu</option>
              <option value={SEM_MOLDURA}>Sem moldura</option>
            {:else}
              <option value="">Sem moldura</option>
            {/if}
            {#each MOLDURAS as m (m.id)}<option value={m.id}>{m.nome}</option>{/each}
            {#each suasMolduras() as g (g.id)}<option value={g.texto}>{g.nome}</option>{/each}
            {#if token.moldura?.startsWith('p1:') && !suasMolduras().some((g) => g.texto === token.moldura)}<option value={token.moldura}>A deste token</option>{/if}
          </select>
          <button class="peq" disabled={!editavel} onclick={() => (criandoMoldura = true)}>Criar moldura</button>
        </div>
      </section>

      <section data-secao="notas" tabindex="-1" aria-label="Notas do token">
        <h4>Notas do token</h4>
        <textarea rows="4" maxlength={MAX_NOTAS_TOKEN} aria-label="Notas do token" placeholder="Só você vê. Não vai para os jogadores." value={token.notas ?? ''} onchange={(e) => onmudar({ notas: e.currentTarget.value })}></textarea>
      </section>
    {/if}
  {/if}
</div>
{#if criandoMoldura && token}<EditorMoldura inicial={token.moldura} letra={inicialDe(token.nome)} onsalvar={(moldura) => onmudar({ moldura })} onfechar={() => (criandoMoldura = false)} />{/if}

<style>
  .token-painel { display: flex; flex-direction: column; gap: 10px; padding: 10px 12px; font-size: 12.5px; color: var(--texto); overflow-y: auto; }
  header { display: flex; align-items: center; gap: 8px; }
  header strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .leitura { color: var(--muted); font-size: 11px; }
  section { display: flex; flex-direction: column; gap: 6px; padding: 8px 0; border-top: 1px solid var(--borda); outline: none; }
  section:global(.destaque) { background: color-mix(in srgb, var(--sage) 14%, transparent); }
  h4, h5 { margin: 0; font-size: 12.5px; font-weight: 600; }
  h5 { font-size: 11.5px; color: var(--muted); }
  .vazio, .dica { margin: 0; color: var(--muted); font-size: 11.5px; }
  .campo { display: flex; flex-direction: column; gap: 3px; color: var(--muted); font-size: 11.5px; }
  .campo input, .linha input, .linha select, textarea { padding: 5px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .linha { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .linha input { width: 64px; }
  .rot { width: 24px; font-weight: 600; }
  .busca-cond { padding: 5px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .conds { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 4px; max-height: 190px; overflow-y: auto; }
  .conds .dica { grid-column: 1 / -1; }
  .cond { display: flex; align-items: center; gap: 5px; min-height: 26px; padding: 2px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 11.5px; text-align: left; cursor: pointer; }
  .cond .gl { flex: none; font-size: 13px; }
  .cond:not(.on) { color: var(--texto-2); }
  .cond:not(.on) .gl { opacity: 0.55; }
  .cond.on { border-color: var(--c); background: color-mix(in srgb, var(--c) 30%, var(--campo)); }
  .cond:disabled { cursor: default; }
  .bts { display: flex; flex-wrap: wrap; gap: 4px; }
  .peq { padding: 4px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .peq:hover:not(:disabled) { background: var(--hover); }
  textarea { resize: vertical; width: 100%; box-sizing: border-box; }
  .de-magia { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; }
  .de-magia li { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .de-magia span { min-width: 0; overflow-wrap: anywhere; }
  .de-magia button { flex: none; }
</style>
