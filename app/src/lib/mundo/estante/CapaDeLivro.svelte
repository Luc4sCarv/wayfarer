<script lang="ts">
  // A frente da capa de um livro-mundo: couro com filete e símbolo, ou a imagem escolhida. Tudo em medida da própria largura,
  // para valer na estante, na escolha e crescendo na abertura.
  import { Anchor, Anvil, Castle, Compass, Crown, Eye, Feather, Flame, Gem, Moon, Mountain, Shield, Skull, Star, Sun, Swords, TreePine } from 'lucide-svelte';
  import { urlBiblioteca } from '../../arquivos';
  import type { LivroDoMundo } from '../modelo';
  import { CORES_DE_CAPA } from './capas';

  let { nome, livro, capa }: { nome: string; livro: LivroDoMundo; capa?: string } = $props();
  const ICONES: Record<string, typeof Anvil> = { bigorna: Anvil, espadas: Swords, coroa: Crown, castelo: Castle, escudo: Shield, caveira: Skull, chama: Flame, sol: Sun, lua: Moon, estrela: Star, olho: Eye, montanha: Mountain, pinheiro: TreePine, bussola: Compass, ancora: Anchor, pena: Feather, gema: Gem };
  const c = $derived(CORES_DE_CAPA[livro.cor] ?? CORES_DE_CAPA[0]);
  const Icone = $derived(ICONES[livro.emblema]);
  const url = $derived(capa ? urlBiblioteca(capa) : '');
</script>

<span class="capa" class:foto={!!url} style="--couro:{c.couro}; --sombra:{c.sombra}; --tinta:{c.tinta}">
  {#if url}<img src={url} alt="" draggable="false" />{/if}
  <span class="dobra"></span>
  <span class="filete"></span>
  <strong class:longo={nome.length > 22}>{nome}</strong>
  {#if !url}<span class="emblema" aria-hidden="true">{#if Icone}<Icone strokeWidth={1.25} />{:else}{nome.trim().charAt(0).toLocaleUpperCase('pt-BR')}{/if}</span>{/if}
</span>

<style>
  .capa { position: relative; display: block; width: 100%; height: 100%; container-type: size; overflow: hidden; border-radius: 2px 5px 5px 2px; background: radial-gradient(ellipse at 60% 35%, color-mix(in srgb, var(--couro) 82%, #fff), var(--couro) 45%, color-mix(in srgb, var(--couro) 70%, var(--sombra))); color: var(--tinta); text-align: center; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* a dobra da lombada: um vinco de luz e sombra */
  .dobra { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0, 0, 0, 0.42), rgba(255, 255, 255, 0.16) 3%, rgba(0, 0, 0, 0.1) 6%, rgba(0, 0, 0, 0.34) 8.5%, rgba(255, 255, 255, 0.12) 10.5%, transparent 15%, transparent 94%, rgba(0, 0, 0, 0.22)); }
  .filete { position: absolute; inset: 5cqw 5cqw 5cqw 14cqw; border: max(1px, 0.9cqw) solid var(--tinta); border-radius: 1cqw; opacity: 0.85; }
  .filete::after { content: ''; position: absolute; inset: 1.6cqw; border: max(0.5px, 0.4cqw) solid var(--tinta); border-radius: 0.6cqw; }
  strong { position: absolute; left: 19cqw; right: 10cqw; top: 13cqw; display: -webkit-box; line-clamp: 4; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; font-family: var(--serif); font-weight: 500; font-size: 12.5cqw; line-height: 1.16; overflow-wrap: anywhere; text-shadow: 0 0.6cqw 0.6cqw rgba(0, 0, 0, 0.35); }
  strong.longo { font-size: 9.5cqw; }
  .emblema { position: absolute; left: 14cqw; right: 5cqw; bottom: 17cqw; display: grid; place-items: center; height: 46cqw; font-family: var(--serif); font-size: 40cqw; line-height: 1; opacity: 0.92; }
  .emblema :global(svg) { width: 38cqw; height: 38cqw; }
  .foto .filete { border-color: rgba(255, 255, 255, 0.55); }
  .foto .filete::after { display: none; }
  .foto strong { left: 14cqw; right: 5cqw; top: auto; bottom: 5cqw; padding: 5cqw 4cqw; background: rgba(12, 12, 14, 0.74); color: #fff; font-size: 11cqw; line-clamp: 3; -webkit-line-clamp: 3; }
  .foto strong.longo { font-size: 8.5cqw; }
  .capa[style*='#dcc79a'] strong { text-shadow: none; }
</style>
