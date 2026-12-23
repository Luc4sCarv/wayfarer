<script lang="ts">
  let { titulo, texto }: { titulo: string; texto: string } = $props();
</script>

<div class="v">
  <h3>{titulo}</h3>
  <p class="breve">Em breve</p>
  <p class="txt">{texto}</p>
</div>

<style>
  .v { padding: 18px 16px; }
  h3 { font-family: var(--serif); font-weight: 400; font-size: 20px; margin: 0 0 6px; }
  .breve { display: inline-block; margin: 0 0 10px; padding: 2px 8px; border-radius: var(--raio-p); background: var(--sage-escuro); color: var(--sage); font-size: 10.5px; font-weight: 600; }
  .txt { margin: 0; color: var(--muted); font-size: 12.5px; line-height: 1.5; }
</style>
