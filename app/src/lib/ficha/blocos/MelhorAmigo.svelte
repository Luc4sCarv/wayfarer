<script lang="ts">
  // O melhor amigo do treinador: o que a pessoa escolhe e a ficha simples dele, que cresce com o nível.
  import { carregarMagias, catalogo } from '../../conteudo';
  import { NOME_DANO, NOME_TAMANHO_AMIGO, PARCEIROS, PERICIAS_A_ESCOLHER, PERICIAS_DO_AMIGO, companheiroNovo, faltaTruque, type Companheiro, type DanoNatural, type TruqueCompanheiro } from '../../regras/companheiro';
  import { ATRIBUTOS, NOME_ATRIBUTO, type Derivados, type Ficha } from '../../regras/tipos';

  interface Props {
    ficha: Ficha;
    d: Derivados;
    mudar: <T>(fn: (f: Ficha) => T) => T;
  }
  let { ficha, d, mudar }: Props = $props();

  const dados = $derived(catalogo.classes.treinador?.companheiro);
  const livro = $derived(ficha.livroARisca !== false);
  const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n));
  const nomePericia = (id: string) => catalogo.pericias.find((p) => p.id === id)?.nome ?? id;
  let comMagias = $state(false);
  void carregarMagias().then(() => (comMagias = true));
  const magiasDe1 = (_carregadas = comMagias) => Object.values(catalogo.magias).filter((m) => m.circulo === 1 && !m.faltando).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  /** grava no amigo `i`, criando os anteriores se preciso */
  function no(i: number, fn: (c: Companheiro) => void) {
    mudar((f) => {
      const lista = [...(f.companheiros ?? [])];
      for (let k = 0; k <= i; k++) lista[k] ??= companheiroNovo();
      const c = $state.snapshot(lista[i]) as Companheiro;
      fn(c);
      lista[i] = c;
      f.companheiros = lista;
    });
  }
  const marcarPericia = (i: number, id: string) =>
    no(i, (c) => (c.pericias = c.pericias.includes(id) ? c.pericias.filter((x) => x !== id) : [...c.pericias, id].slice(-PERICIAS_A_ESCOLHER)));
  const quantos = (c: Companheiro, id: string) => c.truques.filter((t) => t === id).length;
  function mudarTruque(i: number, t: TruqueCompanheiro, n: number) {
    no(i, (c) => {
      c.truques = [...c.truques.filter((x) => x !== t.id), ...Array.from({ length: n }, () => t.id)];
    });
  }
  const opcao = (i: number, chave: string, valor: string) => no(i, (c) => (c.opcoes = { ...c.opcoes, [chave]: valor }));
  const condicionamento = (i: number, c: Companheiro, vez: number, lado: 0 | 1, valor: string) => {
    const par = (c.opcoes[`condicionamento${vez}`] ?? ',').split(',');
    par[lado] = valor;
    opcao(i, `condicionamento${vez}`, par.join(','));
  };
  const DANOS: DanoNatural[] = ['corte', 'impacto', 'perfuracao'];
</script>

{#if dados && d.companheiros}
  {#each d.companheiros as { dados: amigo, calc }, i (i)}
    <fieldset class="amigo" data-testid="melhor-amigo">
      <legend>Melhor amigo{d.companheiros.length > 1 ? ` ${i + 1}` : ''}</legend>

      <div class="campos">
        <label><span>Nome</span><input aria-label="Nome do melhor amigo {i + 1}" value={amigo.nome} maxlength="60" onchange={(ev) => no(i, (c) => (c.nome = ev.currentTarget.value))} /></label>
        <label><span>Tipo</span>
          <select aria-label="Tipo do melhor amigo {i + 1}" value={amigo.tipo} onchange={(ev) => no(i, (c) => (c.tipo = ev.currentTarget.value as Companheiro['tipo']))}>
            <option value="">(escolher)</option>
            {#each dados.tipos as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
          </select>
        </label>
        <label><span>Tamanho</span>
          <select aria-label="Tamanho do melhor amigo {i + 1}" value={amigo.tamanho} onchange={(ev) => no(i, (c) => (c.tamanho = ev.currentTarget.value as Companheiro['tamanho']))}>
            {#each ['pequeno', 'medio', 'grande'] as t (t)}<option value={t}>{NOME_TAMANHO_AMIGO[t]}</option>{/each}
          </select>
        </label>
        <label><span>Parceiro</span>
          <select aria-label="Parceiro do melhor amigo {i + 1}" value={amigo.parceiro} onchange={(ev) => no(i, (c) => (c.parceiro = ev.currentTarget.value))}>
            <option value="">(escolher)</option>
            {#each PARCEIROS as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}
          </select>
        </label>
        {#if amigo.parceiro === 'montaria'}
          <label><span>Deslocamento da montaria (m)</span><input type="number" min="0" max="99" aria-label="Deslocamento da montaria {i + 1}" value={amigo.montaria ?? 12} onchange={(ev) => no(i, (c) => (c.montaria = Number(ev.currentTarget.value) || undefined))} /></label>
        {/if}
        {#if !amigo.truques.includes('anatomia-humanoide')}
          <label><span>Arma natural</span>
            <select aria-label="Arma natural do melhor amigo {i + 1}" value={amigo.arma} onchange={(ev) => no(i, (c) => (c.arma = ev.currentTarget.value as DanoNatural))}>
              {#each DANOS as x (x)}<option value={x}>{NOME_DANO[x]}</option>{/each}
            </select>
          </label>
        {/if}
        {#if amigo.tipo === 'monstro'}
          <label><span>Segunda arma</span>
            <select aria-label="Segunda arma do melhor amigo {i + 1}" value={amigo.arma2} onchange={(ev) => no(i, (c) => (c.arma2 = ev.currentTarget.value as DanoNatural))}>
              {#each DANOS as x (x)}<option value={x}>{NOME_DANO[x]}</option>{/each}
            </select>
          </label>
        {/if}
        {#if amigo.truques.includes('arma-natural-adicional')}
          <label><span>Arma adicional</span>
            <select aria-label="Arma adicional do melhor amigo {i + 1}" value={amigo.armaExtra} onchange={(ev) => no(i, (c) => (c.armaExtra = ev.currentTarget.value as DanoNatural))}>
              {#each DANOS as x (x)}<option value={x}>{NOME_DANO[x]}</option>{/each}
            </select>
          </label>
        {/if}
        {#if amigo.tipo === 'espirito'}
          <label><span>Energia</span>
            <select aria-label="Energia do espírito {i + 1}" value={amigo.opcoes.energia ?? 'positiva'} onchange={(ev) => opcao(i, 'energia', ev.currentTarget.value)}>
              <option value="positiva">positiva</option><option value="negativa">negativa</option>
            </select>
          </label>
        {/if}
      </div>

      <div class="numeros">
        <label class="pv"><span>PV</span>
          <input type="number" aria-label="PV do melhor amigo {i + 1}" value={calc.pv} max={calc.pvMax} onchange={(ev) => no(i, (c) => { const v = Math.trunc(Number(ev.currentTarget.value)); if (Number.isFinite(v) && v < calc.pvMax) c.pv = v; else delete c.pv; })} />
          <b data-testid="amigo-pv">/ {calc.pvMax}</b>
        </label>
        <p><span>Defesa</span> <b data-testid="amigo-defesa">{calc.defesa}</b></p>
        <p><span>Deslocamento</span> <b>{calc.deslocamentos.join(', ')}</b></p>
      </div>
      <p class="atributos">{#each ATRIBUTOS as a (a)}<span>{NOME_ATRIBUTO[a].slice(0, 3)} <b>{calc.atributos[a]}</b></span>{/each}</p>
      {#each calc.ataques as a (a.nome)}
        <p class="ataque" data-testid="amigo-ataque">{a.nome}: <b>{sinal(a.bonus)}</b>, dano <b>{a.dano}</b>, crítico {a.critico}, {a.tipo}</p>
      {/each}
      {#if calc.parceiro}<p>Parceiro: {calc.parceiro}</p>{/if}
      {#if calc.rd.length}<p>Redução de dano: {calc.rd.join('; ')}</p>{/if}
      {#if calc.sentidos.length}<p>Sentidos: {calc.sentidos.join(', ')}</p>{/if}
      {#if calc.imunidades.length}<p>Imune a {calc.imunidades.join(', ')}</p>{/if}
      {#if calc.notas.length}<ul>{#each calc.notas as n (n)}<li>{n}</li>{/each}</ul>{/if}

      <h5>Perícias (treine {PERICIAS_A_ESCOLHER})</h5>
      <div class="pericias">
        {#each calc.pericias as p (p.id)}
          {@const marcada = amigo.pericias.includes(p.id)}
          <label class:treinada={p.treinada}>
            <input type="checkbox" checked={marcada} disabled={livro && !marcada && amigo.pericias.length >= PERICIAS_A_ESCOLHER} onchange={() => marcarPericia(i, p.id)} />
            {nomePericia(p.id)} <b>{sinal(p.total)}</b>
          </label>
        {/each}
      </div>

      <h5>Truques <span data-testid="amigo-truques">{amigo.truques.length}/{calc.truquesMax}</span></h5>
      <details>
        <summary>{amigo.truques.length ? [...new Set(amigo.truques)].map((id) => (dados.truques.find((t) => t.id === id)?.nome ?? id) + (quantos(amigo, id) > 1 ? ` ×${quantos(amigo, id)}` : '')).join(', ') : 'Escolher truques'}</summary>
        <ul class="truques">
          {#each dados.truques as t (t.id)}
            {@const n = quantos(amigo, t.id)}
            {@const falta = faltaTruque(t, amigo, calc.nivelTreinador)}
            {@const cheio = amigo.truques.length >= calc.truquesMax}
            <li>
              {#if (t.vezes ?? 1) > 1}
                <label class="truque-nome"><input type="number" min="0" max={t.vezes} aria-label="Vezes de {t.nome} {i + 1}" value={n} onchange={(ev) => mudarTruque(i, t, Math.max(0, Math.min(t.vezes ?? 1, Math.trunc(Number(ev.currentTarget.value)) || 0)))} /> <b>{t.nome}</b></label>
              {:else}
                <label class="truque-nome"><input type="checkbox" checked={n > 0} disabled={livro && n === 0 && (cheio || falta.length > 0)} onchange={() => mudarTruque(i, t, n ? 0 : 1)} /> <b>{t.nome}</b></label>
              {/if}
              <span class="mut">{t.descricao}{falta.length && n === 0 ? ` (falta: ${falta.join(', ')})` : ''}</span>
            </li>
          {/each}
        </ul>
      </details>

      {#if amigo.truques.includes('deslocamento-especial') && quantos(amigo, 'deslocamento-especial') < 2}
        <label class="linha"><span>Deslocamento especial</span>
          <select aria-label="Deslocamento especial {i + 1}" value={amigo.opcoes.deslocamento ?? ''} onchange={(ev) => opcao(i, 'deslocamento', ev.currentTarget.value)}>
            <option value="">(escolher)</option><option value="escalada">escalada</option><option value="natacao">natação</option>
          </select>
        </label>
      {/if}
      {#if amigo.truques.includes('sopro')}
        <label class="linha"><span>Sopro de</span>
          <select aria-label="Tipo do sopro {i + 1}" value={amigo.opcoes.sopro ?? ''} onchange={(ev) => opcao(i, 'sopro', ev.currentTarget.value)}>
            <option value="">(escolher)</option>{#each ['ácido', 'fogo', 'frio', 'eletricidade'] as x (x)}<option value={x}>{x}</option>{/each}
          </select>
        </label>
      {/if}
      {#if amigo.truques.includes('manobra-ensaiada')}
        <label class="linha"><span>Manobra ensaiada</span><input aria-label="Manobra ensaiada {i + 1}" value={amigo.opcoes.manobra ?? ''} maxlength="40" onchange={(ev) => opcao(i, 'manobra', ev.currentTarget.value)} /></label>
      {/if}
      {#if amigo.truques.includes('magia-inata')}
        <label class="linha"><span>Magia inata</span>
          <select aria-label="Magia inata {i + 1}" value={amigo.opcoes.magia ?? ''} onchange={(ev) => opcao(i, 'magia', ev.currentTarget.value)}>
            <option value="">(escolher)</option>{#each magiasDe1(comMagias) as m (m.id)}<option value={m.nome}>{m.nome}</option>{/each}
          </select>
        </label>
      {/if}
      {#each Array.from({ length: quantos(amigo, 'condicionamento-especial') }) as _, vez (vez)}
        <div class="linha">
          <span>Condicionamento {vez + 1}</span>
          {#each [0, 1] as const as lado (lado)}
            <select aria-label="Condicionamento {vez + 1}: +{2 - lado} {i + 1}" value={(amigo.opcoes[`condicionamento${vez}`] ?? ',').split(',')[lado] ?? ''} onchange={(ev) => condicionamento(i, amigo, vez, lado, ev.currentTarget.value)}>
              <option value="">+{2 - lado} em…</option>{#each ATRIBUTOS.filter((a) => a !== 'int') as a (a)}<option value={a}>+{2 - lado} {NOME_ATRIBUTO[a]}</option>{/each}
            </select>
          {/each}
        </div>
      {/each}

      {#if calc.avisos.length}<ul class="avisos">{#each calc.avisos as a (a)}<li>{a}</li>{/each}</ul>{/if}
      <label class="linha notas"><span>Anotações</span><textarea aria-label="Anotações do melhor amigo {i + 1}" rows="2" maxlength="1000" value={amigo.notas} onchange={(ev) => no(i, (c) => (c.notas = ev.currentTarget.value))}></textarea></label>
      <details>
        <summary>Regras do melhor amigo</summary>
        <p class="mut">{dados.descricao}</p>
        <p class="mut">{dados.regras}</p>
        {#each dados.tipos as t (t.id)}<p class="mut"><b>{t.nome}.</b> {t.descricao}</p>{/each}
      </details>
    </fieldset>
  {/each}
{/if}

<style>
  .amigo { display: flex; flex-direction: column; gap: 4px; margin: 0 0 6px; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; font-size: 12.5px; }
  legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  p, ul, h5 { margin: 0; }
  h5 { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); margin-top: 4px; }
  ul { padding-left: 16px; }
  .campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 4px 8px; }
  .campos label { display: flex; flex-direction: column; margin: 0; min-width: 0; }
  .campos span, .numeros span, .linha > span { color: var(--f-muted); font-size: 11.5px; }
  input, select, textarea { max-width: 100%; min-width: 0; }
  .numeros { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; }
  .pv { display: flex; flex-direction: row; align-items: center; gap: 4px; margin: 0; }
  .pv input { width: 64px; }
  .atributos { display: flex; flex-wrap: wrap; gap: 2px 10px; }
  .pericias { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0 8px; }
  .pericias label { display: flex; flex-direction: row; align-items: center; gap: 4px; margin: 0; }
  .pericias label:not(.treinada) { color: var(--f-muted); }
  .truques { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  .truques li { display: flex; flex-direction: column; }
  .truques .truque-nome { display: flex; flex-direction: row; align-items: center; gap: 4px; margin: 0; }
  .truques .truque-nome input[type='number'] { width: 52px; }
  .linha { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0; }
  .notas textarea { flex: 1; }
  .avisos { color: var(--f-aviso); }
  .mut { color: var(--f-muted); }
</style>
