<script lang="ts">
  // As línguas de um mundo: a lista, o construtor das que ainda estão sendo feitas e as ferramentas das prontas.
  import { Languages, Lock, Plus, Trash2 } from 'lucide-svelte';
  import type { TipoDeNome } from '../../lingua/gerar';
  import { nomeDasInspiracoes, novaLingua, pronta, type Lingua } from '../../lingua/modelo';
  import { agoraIso, novaEntrada } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import Construtor from './Construtor.svelte';
  import Desenho from './Desenho.svelte';
  import Painel from './Painel.svelte';

  let { oficina, aberta, onabrir, onaviso }: {
    oficina: Oficina;
    aberta: string | null;
    onabrir: (id: string | null) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  const l = $derived(oficina.linguas.find((x) => x.id === aberta) ?? null);

  const mudar = (n: Lingua, chave?: string) => oficina.mudarLingua(n, chave);
  const anotar = (n: Lingua) => oficina.anotar({ linguas: [{ ...n, editadaEm: agoraIso() }] });

  function criar() {
    const n = novaLingua();
    oficina.fazer({ linguas: [n] });
    onabrir(n.id);
  }
  function excluir(x: Lingua) {
    oficina.fazer({ linguas: [{ ...x, apagadaEm: agoraIso() }] });
    onaviso(`A língua “${x.nome}” foi para a lixeira.`);
  }
  function criarEntrada(nome: string, tipo: TipoDeNome) {
    const e = novaEntrada(nome, tipo === 'pessoa' ? 'personagem' : 'lugar');
    oficina.fazer({ entradas: [e] });
    onaviso(`“${nome}” entrou na Biblioteca.`);
  }
</script>

{#if !l}
  <div class="lin">
    <header>
      <h2><Languages size={20} /> Línguas</h2>
      <p class="mu-vazio">Invente a língua de um povo: em dois minutos ela já tem palavras, nome e uma frase.</p>
    </header>
    <p><button type="button" class="mu-b pri" onclick={criar}><Plus size={14} /> Criar uma língua</button></p>
    {#if oficina.linguas.length}
      <ul>
        {#each oficina.linguas as x (x.id)}
          <li>
            <button type="button" class="abrir" onclick={() => onabrir(x.id)}>
              <span class="desenho">{#each x.inspiracoes as id (id)}<Desenho {id} tamanho={26} />{/each}</span>
              <span class="texto"><strong>{x.nome} {#if x.soMestre}<Lock size={12} aria-label="(só do mestre)" />{/if}</strong><small>{nomeDasInspiracoes(x.inspiracoes)} · {pronta(x) ? `${x.palavras.length} palavras` : 'em construção'}</small></span>
            </button>
            <button type="button" class="mu-b ico" aria-label={`Excluir ${x.nome}`} title="Mandar para a lixeira" onclick={() => excluir(x)}><Trash2 size={15} /></button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{:else}
  <!-- um por língua: passos, abas e rascunhos começam do zero ao trocar -->
  {#key l.id}
    {#if pronta(l)}
      <Painel {l} {mudar} onvoltar={() => onabrir(null)} onexcluir={() => { excluir(l); onabrir(null); }} oncriarentrada={criarEntrada} />
    {:else}
      <Construtor {l} {mudar} {anotar} />
    {/if}
  {/key}
{/if}

<style>
  .lin { height: 100%; overflow-y: auto; box-sizing: border-box; width: 100%; max-width: 760px; margin: 0 auto; padding: 22px 32px; display: flex; flex-direction: column; gap: 14px; }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  header p, .lin > p { margin: 4px 0 0; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { display: flex; align-items: center; gap: 8px; }
  .abrir { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; padding: 10px 14px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .abrir:hover { background: var(--hover); }
  .desenho { display: flex; gap: 6px; color: var(--sage); }
  .texto { display: flex; flex-direction: column; min-width: 0; }
  .texto strong { font-size: 15px; overflow-wrap: anywhere; }
  small { color: var(--muted); font-size: 12px; }
</style>
