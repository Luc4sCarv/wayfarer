<script lang="ts">
  // Aba "Ameaças" do menu de Fichas: a biblioteca do mestre (fora das campanhas), em pastas.
  import { Plus, Pencil, Copy, Trash2, Send, ArrowLeft } from 'lucide-svelte';
  import Pastas from '../ui/Pastas.svelte';
  import NovaAmeacaModal from '../ameaca/NovaAmeacaModal.svelte';
  import EditorAmeaca from '../ameaca/EditorAmeaca.svelte';
  import BlocoAmeaca from '../ameaca/BlocoAmeaca.svelte';
  import TemaAmeaca from '../ameaca/TemaAmeaca.svelte';
  import LivroARisca from '../ficha/blocos/LivroARisca.svelte';
  import { confirmar } from '../ui/confirmar';
  import { inicialDe } from '../fichaUi';
  import { carregarBiblioteca, salvarBiblioteca, acrescentarCopias, PASTA_IMAGENS_BIBLIOTECA } from '../bibliotecaAmeacas';
  import { apagarAmeaca, duplicarAmeaca, editarAmeaca, type AmeacaMestre } from '../mesa/ameacas';
  import { carregarAmeacas, carregarCampanhas, salvarAmeacas } from '../armazenamentoApp';
  import { salvarArquivoMapa, urlArquivoMapa, urlArquivo, iniciarUrls, arquivosDisponivel } from '../arquivos';
  import { nomeDoToken, prepararImagemToken } from '../mesa/tokenImagem';
  import { TABELA_NPC } from '../regras/npc';
  import type { Arvore } from '../pastas';

  let { arvore, onarvore }: { arvore: Arvore; onarvore: (a: Arvore) => void } = $props();

  let lista = $state.raw<AmeacaMestre[]>(carregarBiblioteca());
  let editandoId = $state<string | null>(null);
  let criando = $state(false);
  let enviando = $state<AmeacaMestre | null>(null);
  let aviso = $state('');
  let baseOk = $state(!arquivosDisponivel());
  if (arquivosDisponivel()) void iniciarUrls().then(() => (baseOk = true), () => {});
  const editando = $derived(lista.find((a) => a.id === editandoId) ?? null);
  const campanhas = $derived(enviando ? carregarCampanhas().filter((c) => c.papel === 'mestre') : []);

  function mudar(l: AmeacaMestre[]) {
    lista = l;
    if (!salvarBiblioteca(l)) aviso = 'Não foi possível salvar (armazenamento cheio).';
  }
  function criada(a: AmeacaMestre) {
    criando = false;
    mudar([...lista, a]);
    editandoId = a.id;
  }
  async function excluir(a: AmeacaMestre) {
    if (!(await confirmar({ titulo: 'Excluir ameaça', texto: `Excluir "${a.dados.nome}" da biblioteca? As cópias nas campanhas continuam.`, confirmar: 'Excluir', perigo: true }))) return;
    mudar(apagarAmeaca(lista, a.id));
  }
  async function enviar(id: string, nome: string) {
    const a = enviando;
    enviando = null;
    if (!a) return;
    const l = await acrescentarCopias(carregarAmeacas(id), [a], id);
    aviso = salvarAmeacas(id, l) ? `"${a.dados.nome}" copiada para a campanha ${nome}.` : 'Não foi possível salvar (armazenamento cheio).';
  }
  function url(a: AmeacaMestre): string {
    if (!a.imagem || !baseOk) return '';
    return arquivosDisponivel() ? urlArquivo(a.imagem.arquivo) : urlArquivoMapa(a.imagem.arquivo);
  }
  // imagem do token
  let campoArquivo = $state<HTMLInputElement>();
  async function imagem(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const arq = input.files?.[0];
    input.value = '';
    const a = editando;
    if (!arq || !a) return;
    try {
      const p = await prepararImagemToken(arq);
      const rel = await salvarArquivoMapa(PASTA_IMAGENS_BIBLIOTECA, nomeDoToken(p.id, p.mime), p.bytes);
      mudar(editarAmeaca(lista, { ...a, imagem: { arquivo: rel, id: p.id, mime: p.mime } }));
    } catch (err) {
      aviso = (err as Error).message || 'Não foi possível usar a imagem.';
    }
  }
  const itens = $derived(lista.map((a, i) => ({ id: a.id, nome: a.dados.nome, quando: i, nivel: TABELA_NPC.findIndex((l) => `ND ${l.nd}` === a.dados.nd) })));
  const porId = $derived(new Map(lista.map((a) => [a.id, a])));
</script>

{#snippet cartao(id: string)}
  {@const a = porId.get(id)!}
  {@const u = url(a)}
  <article class="card-am">
    <button class="nome" onclick={() => (editandoId = id)}>
      <span class="ret" style="border-color:{a.cor}">{#if u}<img src={u} alt="" />{:else}{inicialDe(a.dados.nome)}{/if}</span>
      <span class="txt"><strong>{a.dados.nome}</strong><small>{a.dados.nd} · {a.dados.tipoTamanho} · PV {a.dados.pv}</small></span>
    </button>
    <div class="acoes sem-arrasto">
      <button title="Editar" aria-label="Editar {a.dados.nome}" onclick={() => (editandoId = id)}><Pencil size={14} /></button>
      <button title="Duplicar" aria-label="Duplicar {a.dados.nome}" onclick={() => mudar(duplicarAmeaca(lista, id))}><Copy size={14} /></button>
      <button class="env" title="Adicionar a uma campanha" onclick={() => (enviando = a)}><Send size={13} /> Adicionar a uma campanha</button>
      <button title="Excluir" aria-label="Excluir {a.dados.nome}" onclick={() => excluir(a)}><Trash2 size={14} /></button>
    </div>
  </article>
{/snippet}

{#if editando}
  <div class="cab">
    <button class="voltar" onclick={() => (editandoId = null)}><ArrowLeft size={14} /> Voltar à lista</button>
    <h3>{editando.dados.nome}</h3>
  </div>
  <p class="mut">Cada mudança é salva na hora. Nada daqui vai aos jogadores.</p>
  <LivroARisca ligado={editando.livroARisca !== false} onmudar={(v) => mudar(editarAmeaca(lista, { ...editando!, livroARisca: v ? undefined : false }))} />
  <div class="edicao">
    <EditorAmeaca ameaca={editando} onsalvar={(a) => mudar(editarAmeaca(lista, a))} onimagem={() => campoArquivo?.click()} />
    <div class="previa"><TemaAmeaca /><BlocoAmeaca dados={editando.dados} acento={editando.cor} /></div>
  </div>
  <input type="file" accept="image/*" hidden bind:this={campoArquivo} onchange={imagem} />
{:else}
  <div class="cab">
    <h3>Suas ameaças</h3>
    <button class="nova" onclick={() => (criando = true)}><Plus size={14} /> Criar ameaça</button>
  </div>
  {#if aviso}<p class="mut" role="status">{aviso}</p>{/if}
  {#if !lista.length}
    <div class="vazio"><p>Nenhuma ameaça na biblioteca. Crie aqui e copie para as campanhas quando quiser.</p></div>
  {/if}
  {#if lista.length || arvore.pastas.length}
    <Pastas {arvore} onmudar={onarvore} {itens} item={cartao} rotuloNivel="ND" />
  {:else}
    <button class="pasta-nova" onclick={() => onarvore({ ...arvore, pastas: [{ id: 'p' + Date.now().toString(36), nome: 'Nova pasta' }] })}>Nova pasta</button>
  {/if}
{/if}

{#if criando}<NovaAmeacaModal onfechar={() => (criando = false)} oncriar={criada} ids={lista.map((a) => a.id)} />{/if}

{#if enviando}
  <div class="fundo" role="presentation" onmousedown={(e) => e.target === e.currentTarget && (enviando = null)}>
    <div class="caixa" role="dialog" aria-modal="true" aria-label="Adicionar a uma campanha">
      <h4>Adicionar "{enviando.dados.nome}" a qual campanha?</h4>
      {#each campanhas as c (c.id)}<button onclick={() => enviar(c.id, c.nome)}>{c.nome}</button>{:else}<p class="mut">Você ainda não tem campanha como mestre.</p>{/each}
      <button onclick={() => (enviando = null)}>Cancelar</button>
    </div>
  </div>
{/if}

<style>
  .cab { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 24px; }
  .mut { color: var(--muted); font-size: 12.5px; }
  .nova { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border: 0; border-radius: var(--raio); background: var(--btn-forte); color: var(--btn-forte-txt); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .voltar, .caixa button, .pasta-nova { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .card-am { display: flex; flex-direction: column; gap: 8px; padding: 10px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-m); box-shadow: var(--elev-1); }
  .nome { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0; border: 0; background: none; color: var(--texto); text-align: left; cursor: pointer; }
  .ret { flex: none; display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; border: 2px solid; border-radius: 50%; font-weight: 600; }
  .ret img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .txt { display: flex; flex-direction: column; min-width: 0; }
  .txt strong, .txt small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .txt small { color: var(--muted); }
  .acoes { display: flex; gap: 4px; }
  .acoes button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-width: 30px; height: 28px; padding: 0 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--muted); font-size: 11.5px; cursor: pointer; }
  .acoes button:hover { background: var(--hover); color: var(--texto); }
  .acoes .env { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; }
  .vazio { margin-bottom: 14px; padding: 28px; border: 1px dashed var(--borda); border-radius: var(--raio-m); text-align: center; color: var(--muted); }
  .vazio p { margin: 0; }
  .edicao { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
  .previa { min-width: 0; border: 1px solid var(--borda); }
  @media (min-width: 1000px) {
    .edicao { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .previa { position: sticky; top: 0; max-height: calc(100vh - 80px); overflow: auto; }
  }
  .fundo { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .caixa { display: flex; flex-direction: column; gap: 8px; width: 360px; max-width: 92vw; padding: 20px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); }
  .caixa h4 { margin: 0 0 4px; }
</style>
