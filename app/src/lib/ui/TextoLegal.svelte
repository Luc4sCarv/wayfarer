<script lang="ts">
  // Aviso legal: a logo da Jambô e o texto. Um lugar só, usado no pop-up de abertura e nas Configurações.
  import logoUrl from '../../assets/logo-jambo.png';
  let { menor = false, id }: { menor?: boolean; id?: string } = $props();
</script>

<div class="legal" class:menor>
  <div class="placa"><img src={logoUrl} alt="Jambô Editora" width="738" height="408" /></div>
  <div class="txt" {id}>
    <p>O Wayfarer é só uma ferramenta para jogar Tormenta20 com amigos. <strong>Ele não substitui os livros: para jogar, você ainda precisa ter o Livro Básico de Tormenta20.</strong></p>
    <p>Projeto de fãs, gratuito e não oficial, sem vínculo com a Jambô Editora.</p>
    <p>Tormenta20 e o conteúdo dos livros: todos os direitos reservados à Jambô Editora.</p>
  </div>
</div>

<style>
  /* a logo é preta em fundo branco: a placa é branca nos dois temas, para ela ler igual */
  .placa { display: flex; justify-content: center; padding: 14px; margin-bottom: 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: #fff; }
  img { display: block; width: 200px; height: auto; }
  p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; color: var(--texto); }
  p:last-child { margin-bottom: 0; }
  strong { font-weight: 600; }
  .menor { display: flex; align-items: flex-start; gap: 16px; }
  .menor .placa { flex: none; padding: 8px; margin: 0; }
  .menor img { width: 96px; }
  .menor p { font-size: 13px; }
</style>
