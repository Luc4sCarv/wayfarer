<script lang="ts">
  // Bloco de estatísticas de ameaça (stat block do T20). Só apresenta: os dados vêm de regras/ameaca.ts (gerarAmeaca) ou de uma
  // ficha de ameaça/NPC montada direto nesse formato. Folha clara com títulos e rótulos no acento; imprime em preto e branco/cor.
  import type { DadosAmeaca } from '../regras/ameaca';
  import { textoExtraComTipo } from '../dados';
  import { semCritico } from '../rolagens';
  import { NOME_TIPO_DANO, tiposDeTexto } from '../regras/defesas';
  import { corLegivel, corValida } from '../fichaCores';
  import { observarApp, temaDoApp } from '../temaApp';
  import { FUNDO_AMEACA, VERMELHO_AMEACA, temaAmeaca } from './temaAmeaca';

  const tipo = (t: string | undefined) => (t ? ` de ${tiposDeTexto(t).map((x) => NOME_TIPO_DANO[x].toLowerCase()).join(' ou ')}` : '');

  // `parte`: a mesa parte o bloco em dois para as abas (ataques, habilidades, magias) ficarem no meio. O que está nas
  // abas não se repete aqui, e as perícias viram os botões de teste logo abaixo.
  let { dados, acento = '#a3171f', parte = 'inteiro' }: { dados: DadosAmeaca; acento?: string; parte?: 'inteiro' | 'topo' | 'resto' } = $props();
  let temaApp = $state(temaDoApp());
  $effect(() => observarApp(() => (temaApp = temaDoApp())));
  const tema = $derived($temaAmeaca === 'app' ? temaApp : $temaAmeaca);
  // a cor escolhida para a ameaça é clareada ou escurecida só o bastante para ler no fundo do tema
  const corTema = $derived(corLegivel($temaAmeaca === 'escuro' ? VERMELHO_AMEACA : (corValida(acento) ?? '#a3171f'), FUNDO_AMEACA[tema]));
</script>

<article class="ameaca {parte}" data-tema-ameaca={tema} style="--am-acento: {corTema}; --am-papel: {corValida(acento) ?? '#a3171f'}" aria-label={parte === 'resto' ? `Atributos e tesouro: ${dados.nome}` : `Ficha de ameaça: ${dados.nome}`}>
  {#if parte !== 'resto'}
  <header class="am-topo">
    <h2 class="am-nome">{dados.nome}</h2>
    <span class="am-nd">{dados.nd}</span>
  </header>
  <p class="am-tipo">{dados.tipoTamanho}</p>
  <hr />
  <p><b class="am-r">Iniciativa</b> {dados.iniciativa}, <b class="am-r">Percepção</b> {dados.percepcao}</p>
  {#if dados.sentidos}<p class="am-mut">{dados.sentidos}</p>{/if}
  <p><b class="am-r">Defesa</b> {dados.defesa}, <b class="am-r">Fort</b> {dados.fortitude}, <b class="am-r">Ref</b> {dados.reflexos}, <b class="am-r">Von</b> {dados.vontade}</p>
  {#if dados.resistencias}<p class="am-caixa">{dados.resistencias}</p>{/if}
  <hr />
  <p><b class="am-r">Pontos de Vida</b> {dados.pv}</p>
  <p><b class="am-r">Deslocamento</b> {dados.deslocamento}</p>
  <hr />
  <p><b class="am-r">Pontos de Mana</b> {dados.pm}</p>
  {/if}
  {#if parte === 'inteiro'}
  <hr />
  {#if dados.corpoACorpo.length}
    <p><b class="am-r">Corpo a Corpo</b> {#each dados.corpoACorpo as a, i}{#if i > 0}{' ou '}{/if}<b>{a.nome}</b> {a.bonus}{a.pericia ? ` em ${a.pericia}` : ''} ({a.dano}{tipo(a.tipoDano)}{a.extra ? `, extra ${textoExtraComTipo(a.extra)}` : ''}{a.critico ? `, ${semCritico(a.critico) ? 'sem crítico' : a.critico}` : ''}){/each}</p>
  {/if}
  {#if dados.aDistancia.length}
    <p><b class="am-r">À Distância</b> {#each dados.aDistancia as a, i}{#if i > 0}{' ou '}{/if}<b>{a.nome}</b> {a.bonus}{a.pericia ? ` em ${a.pericia}` : ''} ({a.dano}{tipo(a.tipoDano)}{a.extra ? `, extra ${textoExtraComTipo(a.extra)}` : ''}{a.critico ? `, ${semCritico(a.critico) ? 'sem crítico' : a.critico}` : ''}){/each}</p>
  {/if}
  {#if dados.habilidades.length}
    <div class="am-habs">
      {#each dados.habilidades as h}<p class="am-hab"><b class="am-r">{h.nome}</b> {h.descricao}</p>{/each}
    </div>
  {/if}
  <hr />
  {/if}
  {#if parte !== 'topo'}
  <p class="am-attrs">{#each dados.atributos as a, i}{#if i > 0}{', '}{/if}<span class="am-attr"><b class="am-r">{a.sigla.toUpperCase()}</b> {a.valor}</span>{/each}</p>
  {#if dados.pericias.length && parte === 'inteiro'}
    <p><b class="am-r">Perícias</b> {#each dados.pericias as p, i}{#if i > 0}{', '}{/if}{p.nome} {p.bonus}{/each}</p>
  {/if}
  {#if dados.equipamentos.length}<p><b class="am-r">Equipamentos</b> {dados.equipamentos.join(', ')}</p>{/if}
  <p><b class="am-r">Tesouro</b></p>
  <p class="am-caixa am-tesouro">{dados.tesouro}</p>
  {/if}
</article>

<style>
  .ameaca { --am-fundo: #17171a; --am-texto: #e8e6e3; --am-mut: #a5a19b; --am-borda: #45434a; --am-caixa: #202024;
    box-sizing: border-box; background: var(--am-fundo); color: var(--am-texto); padding: 14px 18px 18px; font-family: var(--sans, system-ui, sans-serif); font-size: 13px; line-height: 1.4; }
  .ameaca[data-tema-ameaca='claro'] { --am-fundo: #ffffff; --am-texto: #222222; --am-mut: #666666; --am-borda: #bbbbbb; --am-caixa: #fafafa; }
  .ameaca[data-tema-ameaca='pergaminho'] { --am-fundo: #efe6cf; --am-texto: #2b1d12; --am-mut: #5e4b38; --am-borda: #7a5c40; --am-caixa: #f6efdd; }
  .ameaca :global(p) { margin: 2px 0; }
  .am-topo { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .am-nome { margin: 0; font-size: 22px; line-height: 1.1; font-weight: 800; color: var(--am-acento); text-transform: uppercase; letter-spacing: 0.01em; overflow-wrap: anywhere; }
  .am-nd { flex: none; font-size: 18px; font-weight: 800; color: var(--am-acento); }
  .am-tipo { color: var(--am-mut); font-style: italic; font-size: 12px; }
  .am-mut { color: var(--am-mut); }
  .am-r { color: var(--am-acento); }
  hr { border: 0; border-top: 1.5px solid var(--am-acento); margin: 6px 0; }
  .am-caixa { margin: 6px 0 !important; padding: 4px 8px; border: 1px solid var(--am-borda); background: var(--am-caixa); border-radius: 2px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .am-tesouro { min-height: 3.2em; }
  .am-habs { margin-top: 8px; }
  .ameaca.topo { padding-bottom: 10px; }
  .am-hab { margin: 6px 0 !important; overflow-wrap: anywhere; }
  .am-attrs { letter-spacing: 0.02em; }
  .am-attr { white-space: nowrap; }
  /* no papel sai sempre claro, com a cor escolhida */
  @media print {
    .ameaca, .ameaca[data-tema-ameaca] { --am-acento: var(--am-papel) !important; --am-fundo: #ffffff; --am-texto: #222222; --am-mut: #666666; --am-borda: #bbbbbb; --am-caixa: #fafafa; padding: 0; font-size: 11pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .am-hab { break-inside: avoid; }
  }
</style>
