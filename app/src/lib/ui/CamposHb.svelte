<script lang="ts">
  // Campos de edição de uma entrada de homebrew (nome + dados do tipo). Usado pelo popup da biblioteca (HomebrewHost) e
  // pelo painel da linha na ficha (Y14). Edita `e` no lugar; `aoMudar` é chamado depois de cada alteração.
  import Plus from 'lucide-svelte/icons/plus';
  import X from 'lucide-svelte/icons/x';
  import { catalogo } from '../conteudo';
  import {
    ALCANCES_ARMA, ALCANCES_MAGIA, ATRIBUTOS_PREREQ, CATEGORIAS_ITEM, CATEGORIAS_PODER, CHAVES_BONUS, DURACOES, EMPUNHADURAS, ESCOLAS, EXECUCOES,
    PROFICIENCIAS, TIPOS_ALCANCE, TIPOS_DANO, TRADICOES, prereqVazio, type EntradaHb,
  } from '../homebrew/modelo';

  // `naFicha`: no painel da linha, perícia e dano extra ficam nas opções do ataque, logo abaixo (um lugar só)
  let { e, aoMudar, prefixo = 'hb', naFicha = false }: { e: EntradaHb; aoMudar?: () => void; prefixo?: string; naFicha?: boolean } = $props();
  const d = $derived(e.dados as any);
  const periciasOrdenadas = $derived([...catalogo.pericias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  const classes = $derived(Object.values(catalogo.classes).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  const rotuloBonus: Record<string, string> = { pv: 'PV', pm: 'PM', defesa: 'Defesa', deslocamento: 'Deslocamento (m)', ataque: 'Ataque', dano: 'Dano' };
  const mudou = () => aoMudar?.();

  const numOuNulo = (v: unknown) => (v === '' || v === null || v === undefined ? null : Number(v));
  /** campo vazio não fica gravado */
  function definirOuTirar(chave: 'pericia' | 'dano_extra' | 'dados_extra', v: string | number | null) {
    if (v === null || v === '' || v === 0) delete d[chave];
    else d[chave] = v;
  }
  function semCritico(ev: Event) {
    d.critico = (ev.currentTarget as HTMLInputElement).checked ? null : { margem: 20, multiplicador: 2 };
    mudou();
  }
  function addAprimoramento() {
    (d.aprimoramentos ??= []).push({ custo_pm: 1, descricao: '', truque: false });
    mudou();
  }
  function addPrereq(tipo: string) {
    if (tipo) (d.prerequisitos ??= []).push(prereqVazio(tipo as never));
    mudou();
  }
  function addPericiaBonus() {
    d.bonus ??= {};
    (d.bonus.pericias ??= {})[''] = 2;
    mudou();
  }
  function renomearPericiaBonus(antiga: string, nova: string) {
    const p = d.bonus.pericias;
    const v = p[antiga];
    delete p[antiga];
    p[nova] = v;
    mudou();
  }
  function remover(fn: () => void) {
    fn();
    mudou();
  }
</script>

          <div class="hb-grade" role="presentation" oninput={mudou} onchange={mudou}>
            <label class="campo larga"><span>Nome</span><input type="text" maxlength="80" bind:value={e.nome} /></label>

            {#if e.tipo === 'arma'}
              <label class="campo"><span>Proficiência</span><select bind:value={d.proficiencia}>{#each PROFICIENCIAS as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <label class="campo"><span>Empunhadura</span><select bind:value={d.empunhadura}>{#each EMPUNHADURAS as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <label class="campo"><span>Tipo de ataque</span><select bind:value={d.alcance_tipo}>{#each TIPOS_ALCANCE as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <label class="campo"><span>Alcance</span><select bind:value={d.alcance}>{#each ALCANCES_ARMA as a}<option value={a}>{a || '—'}</option>{/each}</select></label>
              <label class="campo"><span>Dano</span><input type="text" placeholder="1d8" bind:value={d.dano} /></label>
              <fieldset class="campo"><legend>Tipo de dano</legend>
                <div class="linha-c">{#each TIPOS_DANO as [v, r]}<label class="chk"><input type="checkbox" value={v} bind:group={d.tipo_dano} /> {r}</label>{/each}</div>
              </fieldset>
              <div class="campo">
                <span>Crítico</span>
                <div class="linha-c">
                  {#if d.critico}
                    <label class="mini">margem <input type="number" min="2" max="20" bind:value={d.critico.margem} /></label>
                    <label class="mini">multiplicador x <input type="number" min="2" max="6" bind:value={d.critico.multiplicador} /></label>
                  {/if}
                  <label class="chk"><input type="checkbox" checked={!d.critico} onchange={semCritico} /> Sem crítico</label>
                </div>
              </div>
              {#if !naFicha}
                <label class="campo" title="Soma ao dano e não multiplica no crítico"><span>Dano extra</span><input type="number" step="1" placeholder="0" value={d.dano_extra ?? ''} oninput={(ev) => definirOuTirar('dano_extra', Math.trunc(Number(ev.currentTarget.value)) || null)} /></label>
                <label class="campo" title="Soma ao dano e não multiplica no crítico"><span>Dados extra</span><input type="text" placeholder="2d6" value={d.dados_extra ?? ''} oninput={(ev) => definirOuTirar('dados_extra', ev.currentTarget.value)} /></label>
                <label class="campo"><span>Perícia utilizada</span>
                  <select value={d.pericia ?? ''} onchange={(ev) => definirOuTirar('pericia', ev.currentTarget.value)}>
                    <option value="">Padrão ({d.alcance_tipo === 'corpo_a_corpo' ? 'Luta' : 'Pontaria'})</option>
                    {#each periciasOrdenadas as q (q.id)}<option value={q.id}>{q.nome}</option>{/each}
                  </select>
                </label>
              {/if}
              <label class="campo"><span>Espaços</span><input type="number" min="0" step="0.5" bind:value={d.espacos} /></label>
              <label class="campo"><span>Preço (T$)</span><input type="number" min="0" value={d.preco_ts} oninput={(ev) => (d.preco_ts = numOuNulo(ev.currentTarget.value))} /></label>

            {:else if e.tipo === 'poder'}
              <label class="campo"><span>Categoria</span><select bind:value={d.categoria}>{#each CATEGORIAS_PODER as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <div class="campo larga">
                <span>Pré-requisitos</span>
                {#each d.prerequisitos ?? [] as p, i}
                  <div class="linha-c reg">
                    {#if p.tipo === 'atributo'}
                      <select aria-label="Atributo" bind:value={p.atributo}>{#each ATRIBUTOS_PREREQ as a}<option value={a}>{a.toUpperCase()}</option>{/each}</select>
                      <label class="mini">mínimo <input type="number" min="1" bind:value={p.valor} /></label>
                    {:else if p.tipo === 'nivel_classe'}
                      <select aria-label="Classe" bind:value={p.classe}><option value="">Classe…</option>{#each classes as c}<option value={c.id}>{c.nome}</option>{/each}</select>
                      <label class="mini">nível <input type="number" min="1" max="20" bind:value={p.valor} /></label>
                    {:else if p.tipo === 'poder'}
                      <select aria-label="Poder" bind:value={p.poder}><option value="">Poder…</option>{#each Object.values(catalogo.poderes).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) as q}<option value={q.id}>{q.nome}</option>{/each}</select>
                    {:else if p.tipo === 'pericia_treinada'}
                      <select aria-label="Perícia treinada" bind:value={p.pericia}><option value="">Perícia…</option>{#each periciasOrdenadas as q}<option value={q.id}>Treinado em {q.nome}</option>{/each}</select>
                    {:else}
                      <input type="text" class="cresce" placeholder="Texto do pré-requisito" aria-label="Pré-requisito em texto" bind:value={p.texto} />
                    {/if}
                    <button type="button" class="icone" aria-label="Remover pré-requisito" onclick={() => remover(() => d.prerequisitos.splice(i, 1))}><X size={14} /></button>
                  </div>
                {/each}
                <select aria-label="Adicionar pré-requisito" onchange={(ev) => { addPrereq(ev.currentTarget.value); ev.currentTarget.value = ''; }}>
                  <option value="">+ Pré-requisito…</option>
                  <option value="atributo">Atributo mínimo</option>
                  <option value="nivel_classe">Nível de classe</option>
                  <option value="poder">Outro poder</option>
                  <option value="pericia_treinada">Perícia treinada</option>
                  <option value="texto">Texto livre</option>
                </select>
              </div>
              <div class="campo larga">
                <span>Bônus fixos que o poder concede (somados na ficha)</span>
                <div class="linha-c">
                  {#each CHAVES_BONUS as k}
                    <label class="mini">{rotuloBonus[k]} <input type="number" step="1" value={d.bonus?.[k] ?? ''} oninput={(ev) => { d.bonus ??= {}; d.bonus[k] = numOuNulo(ev.currentTarget.value) ?? undefined; }} /></label>
                  {/each}
                </div>
                {#each Object.entries(d.bonus?.pericias ?? {}) as [per, val] (per)}
                  <div class="linha-c reg">
                    <select aria-label="Perícia com bônus" value={per} onchange={(ev) => renomearPericiaBonus(per, ev.currentTarget.value)}><option value="">Perícia…</option>{#each periciasOrdenadas as q}<option value={q.id}>{q.nome}</option>{/each}</select>
                    <label class="mini">bônus <input type="number" step="1" value={val} oninput={(ev) => (d.bonus.pericias[per] = Number(ev.currentTarget.value) || 0)} /></label>
                    <button type="button" class="icone" aria-label="Remover bônus de perícia" onclick={() => remover(() => delete d.bonus.pericias[per])}><X size={14} /></button>
                  </div>
                {/each}
                <button type="button" class="mini-bt" onclick={addPericiaBonus}><Plus size={12} /> Bônus em perícia</button>
              </div>

            {:else if e.tipo === 'magia'}
              <label class="campo"><span>Círculo</span><input type="number" min="1" max="5" bind:value={d.circulo} /></label>
              <label class="campo"><span>Custo (PM)</span><input type="number" min="0" bind:value={d.pm} /></label>
              <label class="campo"><span>Tradição</span><select bind:value={d.tradicao}>{#each TRADICOES as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <label class="campo"><span>Escola</span><select bind:value={d.escola}>{#each ESCOLAS as x}<option value={x}>{x}</option>{/each}</select></label>
              <label class="campo"><span>Execução</span><input type="text" list="{prefixo}-exec" bind:value={d.execucao} /></label>
              <label class="campo"><span>Alcance</span><input type="text" list="{prefixo}-alc" bind:value={d.alcance} /></label>
              <label class="campo"><span>Duração</span><input type="text" list="{prefixo}-dur" bind:value={d.duracao} /></label>
              <label class="campo"><span>Alvo</span><input type="text" bind:value={d.alvo} /></label>
              <label class="campo"><span>Área / formato</span><input type="text" bind:value={d.area} /></label>
              <label class="campo"><span>Resistência</span><input type="text" placeholder="Reflexos reduz à metade" bind:value={d.resistencia} /></label>
              <datalist id="{prefixo}-exec">{#each EXECUCOES as x}<option value={x}></option>{/each}</datalist>
              <datalist id="{prefixo}-alc">{#each ALCANCES_MAGIA as x}<option value={x}></option>{/each}</datalist>
              <datalist id="{prefixo}-dur">{#each DURACOES as x}<option value={x}></option>{/each}</datalist>
            {:else}
              <label class="campo"><span>Categoria</span><select bind:value={d.categoria}>{#each CATEGORIAS_ITEM as [v, r]}<option value={v}>{r}</option>{/each}</select></label>
              <label class="campo"><span>Espaços</span><input type="number" min="0" step="0.5" bind:value={d.espacos} /></label>
              <label class="campo"><span>Preço (T$)</span><input type="number" min="0" value={d.preco_ts} oninput={(ev) => (d.preco_ts = numOuNulo(ev.currentTarget.value))} /></label>
            {/if}

            <label class="campo larga"><span>Descrição</span><textarea rows="4" bind:value={d.descricao}></textarea></label>

            {#if e.tipo === 'magia'}
              <div class="campo larga">
                <span>Aprimoramentos</span>
                {#each d.aprimoramentos ?? [] as a, i}
                  <div class="linha-c reg">
                    <label class="mini">+PM <input type="number" min="0" bind:value={a.custo_pm} /></label>
                    <input type="text" class="cresce" placeholder="O que muda" aria-label="Efeito do aprimoramento {i + 1}" bind:value={a.descricao} />
                    <label class="chk"><input type="checkbox" bind:checked={a.truque} /> truque</label>
                    <button type="button" class="icone" aria-label="Remover aprimoramento {i + 1}" onclick={() => remover(() => d.aprimoramentos.splice(i, 1))}><X size={14} /></button>
                  </div>
                {/each}
                <button type="button" class="mini-bt" onclick={addAprimoramento}><Plus size={12} /> Aprimoramento</button>
              </div>
            {/if}
          </div>


<style>
  input[type='text'], input[type='number'], select, textarea { background: var(--f-campo, var(--campo)); border: 1px solid var(--f-linha, var(--borda)); border-radius: var(--raio-p); padding: 6px 8px; min-width: 0; }
  textarea { width: 100%; resize: vertical; box-sizing: border-box; }

  .hb-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .campo { display: grid; gap: 4px; align-content: start; border: 0; padding: 0; margin: 0; min-width: 0; }
  .campo > span, legend { color: var(--f-muted, var(--muted)); font-size: 12px; padding: 0; }
  .larga { grid-column: 1 / -1; }
  .linha-c { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .reg { margin-bottom: 4px; }
  .cresce { flex: 1; min-width: 160px; }
  .mini { display: inline-flex; align-items: center; gap: 4px; color: var(--f-texto, var(--texto-2)); font-size: 12px; }
  .mini input { width: 64px; }
  .mini-bt { justify-self: start; font-size: 12px; padding: 3px 9px; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--f-linha, var(--borda)); border-radius: var(--raio); background: none; color: var(--f-texto, var(--texto)); cursor: pointer; font: inherit; }
  .chk { display: inline-flex; align-items: center; gap: 5px; }
  .icone { padding: 5px; border: 1px solid transparent; border-radius: var(--raio); background: none; color: var(--f-texto, var(--texto)); cursor: pointer; display: inline-flex; }
  .icone:hover { background: var(--f-zebra, var(--hover)); }
  select, input, textarea { font: inherit; color: var(--f-texto, var(--texto)); }
</style>
