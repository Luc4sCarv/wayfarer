<script lang="ts">
  // Anotações de quem está olhando sobre o personagem de outra pessoa. Ficam só neste computador.
  import { MAX_NOTA, gravarNota, lerNota } from './notasJogadores';

  let { chave }: { chave: string } = $props();
  // recarrega quando muda o jogador olhado (não quando a presença dele atualiza)
  let nota = $derived(lerNota(chave));
  let falhou = $state(false);
  function anotar(e: Event) {
    nota = (e.currentTarget as HTMLTextAreaElement).value;
    falhou = !gravarNota(chave, nota);
  }
</script>

<label>Suas anotações (só neste computador)
  <textarea rows="6" maxlength={MAX_NOTA} aria-label="Suas anotações sobre este personagem" value={nota} oninput={anotar} onkeydown={(e) => e.stopPropagation()}></textarea>
</label>
{#if falhou}<p role="alert">Não foi possível salvar (armazenamento cheio?).</p>{/if}

<style>
  label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
  textarea { box-sizing: border-box; width: 100%; resize: vertical; padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; line-height: 1.45; }
  textarea:focus { outline: 1px solid var(--sage); }
  p { margin: 0; color: var(--muted); font-size: 12px; }
</style>
