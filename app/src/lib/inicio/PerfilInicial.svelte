<script lang="ts">
  import PerfilForm from './PerfilForm.svelte';
  let { urlArte, onconcluir }: { urlArte: (rel: string) => string; onconcluir: (nome: string, avatar: string) => void } = $props();
  let nome = $state('');
  let avatar = $state('');
  let erro = $state(false);
  function enviar(e: Event) {
    e.preventDefault();
    if (!nome.trim()) {
      erro = true;
      return;
    }
    onconcluir(nome.trim(), avatar);
  }
</script>

<div class="v">
  <h1>Bem-vindo ao Wayfarer</h1>
  <p class="intro">Crie seu perfil. Ele identifica você nas campanhas em que jogar e fica salvo só neste computador.</p>
  <form onsubmit={enviar}>
    <PerfilForm {nome} {avatar} {urlArte} foco onnome={(n) => { nome = n; erro = false; }} onavatar={(c) => (avatar = c)} />
    {#if erro}<p class="erro" role="alert">Dê um nome ao seu perfil.</p>{/if}
    <button class="pri" type="submit">Continuar</button>
  </form>
</div>

<style>
  .v { padding-top: 10px; max-width: 520px; }
  h1 { font-family: var(--serif); font-weight: 400; font-size: 34px; margin: 0 0 6px; }
  .intro { color: var(--muted); margin: 0 0 22px; font-size: 13px; }
  form { display: flex; flex-direction: column; gap: 18px; }
  .erro { margin: 0; color: var(--erro); font-size: 13px; }
  .pri { align-self: flex-start; padding: 9px 18px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 13.5px; font-weight: 600; cursor: pointer; }
</style>
