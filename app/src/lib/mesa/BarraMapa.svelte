<script lang="ts">
  // Ferramentas do mapa (só o mestre, só com a camada Mapa selecionada): enviar fundo, alinhar à grade, grade, cor de fundo, dimensões, escala e página.
  // É a pílula que brota da camada Mapa no SeletorCamadas (que cuida de posição, alça e recolher).
  import { ImagePlus, Crop, Grid3x3, Palette, Proportions, DraftingCompass, Settings } from 'lucide-svelte';
  import type { AcaoMapa } from './paginas';

  let { aberta, temFundo, onescolher }: {
    /** painel aberto no momento */
    aberta: AcaoMapa | null;
    temFundo: boolean;
    /** `botao` é o botão clicado (o painel aberto nasce ancorado nele) */
    onescolher: (a: AcaoMapa, botao: HTMLElement) => void;
  } = $props();

  const CURTO: Record<string, string> = {"fundo":"Fundo","alinhar":"Alinhar","grade":"Grade","cor":"Cor","canvas":"Canvas","escala":"Escala","pagina":"Página"};
  const botoes: { id: AcaoMapa; nome: string; icone: typeof Crop }[] = [
    { id: 'fundo', nome: 'Enviar imagem de fundo', icone: ImagePlus },
    { id: 'alinhar', nome: 'Alinhar o mapa à grade', icone: Crop },
    { id: 'grade', nome: 'Configurações da grade', icone: Grid3x3 },
    { id: 'cor', nome: 'Cor de fundo', icone: Palette },
    { id: 'canvas', nome: 'Dimensões do canvas', icone: Proportions },
    { id: 'escala', nome: 'Escala e medidas', icone: DraftingCompass },
    { id: 'pagina', nome: 'Configurações da página', icone: Settings },
  ];
</script>

<div class="pilula" role="toolbar" aria-label="Ferramentas do mapa">
  {#each botoes as b (b.id)}
    <button
      class="ic"
      class:ativo={aberta === b.id}
      title={b.id === 'alinhar' && !temFundo ? 'Alinhar o mapa à grade (envie uma imagem antes)' : b.nome}
      aria-label={b.nome}
      aria-pressed={aberta === b.id}
      disabled={b.id === 'alinhar' && !temFundo}
      onclick={(e) => onescolher(b.id, e.currentTarget)}
    ><b.icone size={18} /><span class="nm">{CURTO[b.id]}</span></button>
  {/each}
</div>

<style>
  .pilula { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
  .nm { font-size: 9.5px; line-height: 1; font-weight: 600; }
  .ic { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 56px; height: 46px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: none; color: var(--texto-2); cursor: pointer; padding: 0; }
  .ic { background: var(--superf-2); }
  .ic:hover:not(:disabled) { background: var(--hover); color: var(--texto-forte); }
  .ic.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .ic:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
