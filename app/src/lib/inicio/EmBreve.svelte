<script lang="ts">
  let { titulo, texto = 'Em breve.' }: { titulo: string; texto?: string } = $props();
</script>

<div class="v">
  <h1>{titulo}</h1>
  <p>{texto}</p>
</div>

<style>
  .v { padding-top: 40px; }
  h1 { font-family: var(--serif); font-weight: 400; font-size: 34px; margin: 0 0 8px; }
  p { color: var(--muted); margin: 0; }
</style>
