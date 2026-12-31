<script lang="ts">
  import Complicacoes from '../ui/Complicacoes.svelte';
  import { TEMAS, temaDe, inicialDe } from '../fichaUi';
  import { usarAssist } from './contexto';
  import EscolhasDoPasso from './EscolhasDoPasso.svelte';
  import { MAX_HISTORIA_RESUMO } from '../regras/molduras';
  import { arquivoDaBiblioteca, escolherImagem } from '../seletorImagem';

  const c = usarAssist();
  const r = $derived(c.r);
  let falhou = $state(false);
  $effect(() => {
    void c.retratoUrl;
    falhou = false;
  });
  async function escolher() {
    const caminho = await escolherImagem({ titulo: 'Imagem do personagem', recorte: 'quadrado' });
    if (caminho) await c.enviarRetrato(await arquivoDaBiblioteca(caminho));
  }
</script>

<section class="passo">
  <h2>Detalhes</h2>
  <p class="mut">Os toques finais: nome, jogador, personalidade e aparência.</p>
  <label class="campo"><span>Nome do personagem *</span><input type="text" aria-label="Nome do personagem" value={r.nome} oninput={(ev) => c.alterar((q) => (q.nome = ev.currentTarget.value))} /></label>
  <label class="campo"><span>Jogador</span><input type="text" aria-label="Jogador" value={r.jogador} oninput={(ev) => c.alterar((q) => (q.jogador = ev.currentTarget.value))} /></label>
  <label class="campo"><span>Aparência</span><textarea rows="3" aria-label="Aparência" value={r.aparencia} oninput={(ev) => c.alterar((q) => (q.aparencia = ev.currentTarget.value))}></textarea></label>
  <label class="campo"><span>Resumo da história (os outros jogadores leem na mesa)</span><textarea rows="2" maxlength={MAX_HISTORIA_RESUMO} aria-label="Resumo público da história" value={r.historiaResumo ?? ''} oninput={(ev) => c.alterar((q) => (q.historiaResumo = ev.currentTarget.value))}></textarea></label>
  <label class="campo"><span>História completa (só você e o mestre)</span><textarea rows="5" aria-label="História" value={r.historia} oninput={(ev) => c.alterar((q) => (q.historia = ev.currentTarget.value))}></textarea></label>

  <div class="campo">
    <span>Imagem do personagem</span>
    <div class="foto">
      <div class="foto-box">
        {#if c.retratoUrl && !falhou}<img src={c.retratoUrl} alt="" onerror={() => (falhou = true)} />{:else}<span aria-hidden="true">{inicialDe(r.nome)}</span>{/if}
      </div>
      <div>
        <button type="button" disabled={!c.retratoPode} onclick={escolher}>{r.retrato ? 'Trocar imagem' : 'Escolher imagem'}</button>
        {#if r.retrato && c.retratoPode}<button type="button" onclick={() => void c.removerRetrato()}>Remover</button>{/if}
        <p class="mut peq">{c.retratoPode ? 'Opcional. A imagem é reduzida e guardada no computador.' : 'O envio de imagem só funciona no aplicativo (pode ser feito depois, na ficha).'}</p>
        {#if c.retratoErro}<p class="erro" role="alert">{c.retratoErro}</p>{/if}
      </div>
    </div>
  </div>

  <label class="campo"><span>Tema da ficha</span>
    <select aria-label="Tema da ficha" value={r.tema} onchange={(ev) => c.alterar((q) => (q.tema = temaDe(ev.currentTarget.value)))}>
      {#each TEMAS as t (t.id)}<option value={t.id}>{t.rotulo}</option>{/each}
    </select>
    <small class="mut">O assistente já mostra o tema escolhido. Dá para mudar depois, na engrenagem da ficha.</small>
  </label>
  <Complicacoes cat={c.cat} escolha={c.r.complicacao} classe={c.r.classeId} d={c.an.d} livro={c.r.livroARisca !== false}
    mudar={(valor) => c.alterar((r) => { r.complicacao = valor; })} />
  <EscolhasDoPasso passo="detalhes" titulo="Escolhas dos poderes" />
</section>
