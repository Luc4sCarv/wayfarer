<script lang="ts">
  // Um desenho pequeno, de linha, para cada inspiração.
  let { id, tamanho = 40 }: { id: string; tamanho?: number } = $props();

  const DESENHOS: Record<string, string> = {
    // barco com vela
    nordica: 'M6 32c5 9 31 9 36 0H6zM24 32V8M24 10c9 2 11 12 0 16M9 32l-3-7M39 32l3-7',
    // espiral de três voltas
    galesa: 'M24 24c0-8 11-8 11 0 0 6-8 7-9 2M24 24c-7 4-12-6-5-10 5-3 10 3 6 6M24 24c7 4 1 14-6 10-5-3-3-10 2-9',
    // lua crescente e estrela
    arabe: 'M28 9a15 15 0 1 0 0 30 12 12 0 1 1 0-30zM35 18l2 4 4 1-3 3 1 5-4-3-4 3 1-5-3-3 4-1z',
    // coluna
    latina: 'M12 10h24M14 14h20M17 14v22M24 14v22M31 14v22M13 36h22M10 41h28',
    // folha
    tupi: 'M10 38C10 18 22 9 39 9c0 18-10 29-29 29zM10 38l20-20M19 29v-8M24 24h8',
    // portal
    japonesa: 'M6 12c12 3 24 3 36 0M10 19h28M14 14v28M34 14v28M24 14v5',
    // pirâmides
    egipcia: 'M4 38l16-26 16 26zM28 38l8-13 8 13zM20 12v26M34 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
    // pinheiro e lago
    finlandesa: 'M17 7l-9 13h5L6 30h22l-7-10h5zM17 30v6M28 38h14M10 41h24M36 18v14',
    // cúpula
    eslava: 'M24 6v5M24 11c-12 9-11 14-8 19h16c3-5 4-10-8-19zM16 30v12M32 30v12M10 42h28',
    // montanha em degraus
    quechua: 'M4 40h40M8 40v-6h6v-6h6v-6h4l4-8 4 8h0v6h6v6h6v6',
    // tambor
    ioruba: 'M12 12c0-4 24-4 24 0s-24 4-24 0zM12 12c6 10 6 14 0 24M36 12c-6 10-6 14 0 24M12 36c0 4 24 4 24 0M14 13l20 23M34 13L14 36',
    // barco de vela triangular
    suaili: 'M6 34h36l-8 8H16zM20 30L20 6c12 8 18 16 20 22zM20 30H10',
    // torre de pedra
    georgiana: 'M14 42V16h20v26M11 16V9h6v3h4V9h6v3h4V9h6v7M21 42v-9a3 3 0 0 1 6 0v9M22 22h4',
    // lótus
    sanscrita: 'M24 36C16 30 16 18 24 10c8 8 8 20 0 26zM24 36C14 38 6 30 6 20c10 0 17 6 18 16zM24 36c10 2 18-6 18-16-10 0-17 6-18 16zM10 42h28',
    // onda e sol
    havaiana: 'M4 32c6-8 12-8 18 0s12 8 22-2M4 40c6-8 12-8 18 0s12 8 22-2M34 8a7 7 0 1 0 0 14 7 7 0 1 0 0-14',
    // templo em degraus
    nahuatl: 'M6 42h36M9 42l3-7h24l3 7M14 35l3-7h14l3 7M19 28l2-7h6l2 7M20 21v-8h8v8M24 28v14',
    // cruz de quatro folhas arredondadas
    basca: 'M24 24c-12 0-17-6-13-12s13-1 13 12zM24 24c0-12 6-17 12-13s1 13-12 13zM24 24c12 0 17 6 13 12s-13 1-13-12zM24 24c0 12-6 17-12 13s-1-13 12-13z',
    // tulipa
    turca: 'M14 9c0 14 3 18 10 18s10-4 10-18c-4 2-6 5-6 8 0-4-2-8-4-10-2 2-4 6-4 10 0-3-2-6-6-8zM24 27v16M24 39c-6 0-10-3-11-8 6 0 10 3 11 8z',
    // ânfora
    grega: 'M18 7h12M20 7v7c-10 5-10 17 0 26M28 7v7c10 5 10 17 0 26M18 40h12M20 16c-8-3-10 5-4 9M28 16c8-3 10 5 4 9',
  };
</script>

<svg width={tamanho} height={tamanho} viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={DESENHOS[id] ?? DESENHOS.latina} />
</svg>
