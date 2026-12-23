<script lang="ts">
  // O que um jogador vê de outro: só o que já é público na mesa (nome, classe, PV, PM, Defesa e condições).
  import { ArrowLeft } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { inicialDe } from '../fichaUi';
  import type { JogadorOnline } from '../rede/protocolo';
  import { MAX_NOTA, gravarNota, lerNota } from './notasJogadores';

  // O dono da ficha escreve o resumo da história; as anotações são de quem está olhando e ficam neste computador.
  let { jogador, chave, onvoltar }: { jogador: JogadorOnline; chave: string; onvoltar: () => void } = $props();
  const r = $derived(jogador.resumo);
  // recarrega quando muda o jogador olhado (não quando a presença dele atualiza)
  let nota = $derived(lerNota(chave));
  let falhou = $state(false);
  function anotar(e: Event) {
    nota = (e.currentTarget as HTMLTextAreaElement).value;
    falhou = !gravarNota(chave, nota);
  }
</script>

<div class="pub" aria-label="Ficha pública">
  <button type="button" class="voltar" onclick={onvoltar}><ArrowLeft size={14} /> Minha ficha</button>
  <header>
    <div class="foto">{#if jogador.retrato}<img src={jogador.retrato} alt="" />{:else}{inicialDe(r?.personagem || jogador.nome)}{/if}</div>
    <div>
      <h2>{r?.personagem || 'Sem personagem'}</h2>
      <div class="sub">{jogador.nome}{#if r?.classe} · {r.classe} {r.nivel}{/if}</div>
    </div>
  </header>
  {#if r}
    <dl>
      <div><dt>PV</dt><dd>{r.pv}/{r.pvMax}</dd></div>
      <div><dt>PM</dt><dd>{r.pm}/{r.pmMax}</dd></div>
      <div><dt>Defesa</dt><dd>{r.defesa}</dd></div>
    </dl>
    <p class="sub">{r.condicoes.length ? r.condicoes.map((c) => catalogo.condicoes[c]?.nome ?? c).join(', ') : 'Sem condições.'}</p>
    <section>
      <h3>História</h3>
      {#if r.historiaResumo}<p class="hist">{r.historiaResumo}</p>{:else}<p class="sub">{jogador.nome} ainda não escreveu um resumo.</p>{/if}
    </section>
  {:else}
    <p class="sub">Sem ficha vinculada.</p>
  {/if}
  <label>Suas anotações (só neste computador)
    <textarea rows="6" maxlength={MAX_NOTA} aria-label="Suas anotações sobre este personagem" value={nota} oninput={anotar} onkeydown={(e) => e.stopPropagation()}></textarea>
  </label>
  {#if falhou}<p class="sub" role="alert">Não foi possível salvar (armazenamento cheio?).</p>{/if}
</div>

<style>
  .pub { display: flex; flex-direction: column; gap: 10px; padding: 12px; }
  .voltar { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 12px; cursor: pointer; }
  .voltar:hover { background: var(--hover); }
  header { display: flex; align-items: center; gap: 10px; }
  .foto { flex: none; width: 56px; height: 56px; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); display: grid; place-items: center; font-family: var(--serif); font-size: 24px; overflow: hidden; }
  .foto img { width: 100%; height: 100%; object-fit: cover; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .sub { margin: 0; color: var(--muted); font-size: 12px; }
  h3 { margin: 0 0 4px; font-size: 12.5px; font-weight: 600; }
  .hist { margin: 0; font-size: 13px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
  label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
  textarea { box-sizing: border-box; width: 100%; resize: vertical; padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; line-height: 1.45; }
  textarea:focus { outline: 1px solid var(--sage); }
  h2 { overflow-wrap: anywhere; }
  header > div:last-child { min-width: 0; }
  dl { display: flex; gap: 8px; margin: 0; }
  dl div { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 5px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); }
  dt { font-size: 10.5px; color: var(--muted); }
  dd { margin: 0; font-size: 15px; font-variant-numeric: tabular-nums; }
</style>
