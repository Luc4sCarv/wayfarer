<script lang="ts">
  // Aba Configurações da mesa (modelo Roll20, só o que tem efeito). Tema e cantos são os MESMOS da tela Configurações do
  // app (preferencias.ts: data-tema-app / data-cantos); o resto está em configMesa.ts. Nada aqui guarda cópia do estado.
  import { onMount } from 'svelte';
  import { Volume2 } from 'lucide-svelte';
  import { carregarCantosQuadrados, carregarTemaApp, type TemaApp } from '../preferencias';
  import { cantosQuadrados, observarApp, temaDoApp } from '../temaApp';
  import { CONFIG_PADRAO, PADROES_MESA, carregarPadroes, configMesa, mudarConfig, nomeNaMesa, restaurarConfig, salvarPadroes, type ConfigMesa, type PadroesMesa } from '../configMesa';
  import { GRUPOS_ATALHOS } from './atalhos';

  let { ehMestre, nomeApp, volumeLocal = $bindable(), onlimparchat, combate }: {
    ehMestre: boolean;
    nomeApp: string;
    volumeLocal: number;
    onlimparchat: () => void;
    /** só o mestre: opções do combate desta campanha */
    combate?: { tudoAutomatico: boolean; mostrarAlvo: boolean; mudar: (c: { tudoAutomatico?: boolean; mostrarAlvo?: boolean }) => void };
  } = $props();

  // tema e cantos: lidos do mesmo lugar da tela do app; relidos se algo mudar o atributo em <html>
  let tema = $state<TemaApp>(carregarTemaApp());
  let quadrados = $state(carregarCantosQuadrados());
  onMount(() => observarApp(() => {
    tema = temaDoApp();
    quadrados = cantosQuadrados();
  }));

  let padroes = $state<PadroesMesa>(carregarPadroes());
  function mudarPadroes(p: Partial<PadroesMesa>) {
    padroes = { ...padroes, ...p };
    salvarPadroes(padroes);
  }

  const c = $derived($configMesa);
  const liga = <K extends keyof ConfigMesa>(k: K) => mudarConfig({ [k]: !c[k] } as Partial<ConfigMesa>);

  let confirmaLimpar = $state(false);
  function limpar() {
    if (!confirmaLimpar) {
      confirmaLimpar = true;
      return;
    }
    confirmaLimpar = false;
    onlimparchat();
  }
</script>

{#snippet chave(k: keyof ConfigMesa, rotulo: string, dica: string = '')}
  <div class="linha">
    <div class="txt">
      <span class="rot" id="cfg-{k}">{rotulo}</span>
      {#if dica}<span class="dica">{dica}</span>{/if}
    </div>
    <button type="button" class="chave" class:ligada={c[k] === true} role="switch" aria-checked={c[k] === true} aria-labelledby="cfg-{k}" onclick={() => liga(k)}><span></span></button>
  </div>
{/snippet}

<div class="cfg">
  <div class="topo-cfg"><h3>Configurações da mesa</h3><button type="button" class="acao" onclick={restaurarConfig} title="Volta todas as opções ao padrão">Restaurar padrões</button></div>

  <section aria-label="Personalização (configurações)">
    <h4>Personalização</h4>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-nome">Nome na mesa (opcional)</label>
        <span class="dica">Aparece no chat. Vazio = usa o "Seu nome" das Configurações do app. Agora: {nomeNaMesa(c, nomeApp)}.</span>
      </div>
      <input id="cfg-nome" type="text" maxlength="40" value={c.nomeExibicao} placeholder={nomeApp} onchange={(e) => mudarConfig({ nomeExibicao: e.currentTarget.value })} />
    </div>
    {@render chave('barraCompacta', 'Barra superior compacta', 'Ícones menores, botões mais baixos e sem rótulos: o mapa ganha altura. A dica continua ao passar o mouse.')}
    {#if ehMestre}{@render chave('ordenarAcoes', 'Ordenar as ações do token em ordem alfabética', 'O menu do botão direito num token.')}{/if}
  </section>

  <section aria-label="Acessibilidade (configurações)">
    <h4>Acessibilidade</h4>
    <div class="linha">
      <div class="txt">
        <span class="rot">Tema e cantos do app</span>
        <span class="dica">Tema: {tema === 'escuro' ? 'escuro' : 'claro'} · Cantos: {quadrados ? 'quadrados' : 'arredondados'}. Para mudar, saia da mesa e abra Configurações do app.</span>
      </div>
    </div>
    {@render chave('zoomVisivel', 'Mostrar os controles de zoom no mapa', 'Desligado: use a roda do mouse (e Home para enquadrar).')}
    <div class="linha">
      <span class="rot" id="cfg-tipozoom">Tipo de zoom</span>
      <div class="seg" role="radiogroup" aria-labelledby="cfg-tipozoom">
        <button type="button" role="radio" aria-checked={c.tipoZoom === 'deslizante'} class:ativo={c.tipoZoom === 'deslizante'} onclick={() => mudarConfig({ tipoZoom: 'deslizante' })}>Deslizante</button>
        <button type="button" role="radio" aria-checked={c.tipoZoom === 'percentual'} class:ativo={c.tipoZoom === 'percentual'} onclick={() => mudarConfig({ tipoZoom: 'percentual' })}>Percentual</button>
      </div>
    </div>
    {@render chave('rolagemContraste', 'Barras de rolagem de alto contraste', 'Barras mais grossas, em cor forte. Vale para o app todo.')}
  </section>

  <section aria-label="Gráficos (configurações)">
    <h4>Gráficos e desempenho</h4>
    {@render chave('nomeAoPassar', 'Mostrar o nome do token ao passar o mouse')}
    {@render chave('meusNoTopo', 'Sempre mostrar os meus tokens no topo', 'Para jogadores: o seu token é desenhado por cima dos outros.')}
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-fps">Limite de quadros por segundo</label>
        <span class="dica">Em PCs fracos, 30 poupa a placa de vídeo.</span>
      </div>
      <select id="cfg-fps" value={String(c.fps)} onchange={(e) => mudarConfig({ fps: Number(e.currentTarget.value) as ConfigMesa['fps'] })}>
        <option value="30">30 FPS</option>
        <option value="60">60 FPS</option>
        <option value="0">Sem limite</option>
      </select>
    </div>
    {@render chave('animacoes', 'Animações', 'Desligado: botões, painéis e menus não animam. Vale para o app todo.')}
    {@render chave('sombras', 'Sombras e desfoque', 'Desligado: sem sombras nos painéis, menus e no brilho da vez da iniciativa.')}
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-res">Resolução das imagens</label>
        <span class="dica">Menor usa menos memória: tokens até 160 px (média) ou 96 px (baixa; o original tem até 256), mapas até 2048 ou 1024 px.</span>
      </div>
      <select id="cfg-res" value={c.resolucao} onchange={(e) => mudarConfig({ resolucao: e.currentTarget.value as ConfigMesa['resolucao'] })}>
        <option value="maxima">Máxima</option>
        <option value="media">Média</option>
        <option value="baixa">Baixa</option>
      </select>
    </div>
    {@render chave('animarMapas', 'Animar mapas e peças', 'Fundos e tokens em GIF, WebM ou MP4. Desligado: mostram o primeiro quadro parado (poupa o processador). Só neste computador.')}
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-anim">Qualidade dos mapas animados</label>
        <span class="dica">Alta: quadros do próprio arquivo, tamanho original. Média: até 30 quadros/s e 1280 px. Baixa: até 15 quadros/s e 640 px. O vídeo ainda é decodificado por inteiro; o que poupa é o desenho.</span>
      </div>
      <select id="cfg-anim" value={c.qualidadeAnimacao} onchange={(e) => mudarConfig({ qualidadeAnimacao: e.currentTarget.value as ConfigMesa['qualidadeAnimacao'] })}>
        <option value="alta">Alta</option>
        <option value="media">Média</option>
        <option value="baixa">Baixa</option>
      </select>
    </div>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-qcombate">Qualidade das animações de combate e do FX</label>
        <span class="dica">Baixa desenha menos partículas. Com "Animações" desligado, nenhuma toca.</span>
      </div>
      <select id="cfg-qcombate" value={c.qualidadeCombate} onchange={(e) => mudarConfig({ qualidadeCombate: e.currentTarget.value as ConfigMesa['qualidadeCombate'] })}>
        <option value="alta">Alta</option>
        <option value="media">Média</option>
        <option value="baixa">Baixa</option>
      </select>
    </div>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-fcombate">FPS das animações de combate e do FX</label>
        <span class="dica">Em PCs fracos, 30.</span>
      </div>
      <select id="cfg-fcombate" value={String(c.fpsCombate)} onchange={(e) => mudarConfig({ fpsCombate: Number(e.currentTarget.value) as ConfigMesa['fpsCombate'] })}>
        <option value="30">30 FPS</option>
        <option value="60">60 FPS</option>
        <option value="0">Sem limite</option>
      </select>
    </div>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-luz">Qualidade da luz dinâmica</label>
        <span class="dica">Precisão do contorno da visão e do mapa de exploração. Em PCs fracos, use Baixa.</span>
      </div>
      <select id="cfg-luz" value={c.luzQualidade} onchange={(e) => mudarConfig({ luzQualidade: e.currentTarget.value as ConfigMesa['luzQualidade'] })}>
        <option value="alta">Alta</option>
        <option value="media">Média</option>
        <option value="baixa">Baixa</option>
      </select>
    </div>
  </section>

  <section aria-label="Combate (configurações)">
    <h4>Combate</h4>
    {#if combate}
      <div class="linha">
        <div class="txt">
          <span class="rot" id="cfg-tudo">Tudo automático</span>
          <span class="dica">Os ataques dos jogadores entram sem a sua confirmação (o jogador continua revisando o dano que sofre).</span>
        </div>
        <button type="button" class="chave" class:ligada={combate.tudoAutomatico} role="switch" aria-checked={combate.tudoAutomatico} aria-labelledby="cfg-tudo" onclick={() => combate.mudar({ tudoAutomatico: !combate.tudoAutomatico })}><span></span></button>
      </div>
      <div class="linha">
        <div class="txt">
          <span class="rot" id="cfg-mostrar">Mostrar Defesa e PV das ameaças</span>
          <span class="dica">Os jogadores veem a Defesa e os PV no cartão do ataque. Redução de dano e vulnerabilidades continuam escondidas.</span>
        </div>
        <button type="button" class="chave" class:ligada={combate.mostrarAlvo} role="switch" aria-checked={combate.mostrarAlvo} aria-labelledby="cfg-mostrar" onclick={() => combate.mudar({ mostrarAlvo: !combate.mostrarAlvo })}><span></span></button>
      </div>
    {/if}
    {@render chave('fichaNaVez', 'Abrir a ficha de quem tem a vez', 'No combate, o painel lateral abre sozinho a sua ficha na sua vez (mestre: a da ameaça da vez). Não troca se você estiver digitando ou mirando.')}
  </section>

  <section aria-label="Áudio (configurações)">
    <h4>Áudio</h4>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="cfg-vol"><Volume2 size={13} /> Volume da música</label>
        <span class="dica">Só neste computador (o mesmo controle da barra de áudio).</span>
      </div>
      <input id="cfg-vol" type="range" min="0" max="100" bind:value={volumeLocal} />
    </div>
    {@render chave('somMensagem', 'Som de nova mensagem no chat')}
    {#if c.somMensagem}
      <div class="linha">
        <span class="rot" id="cfg-somquando">Tocar</span>
        <div class="seg" role="radiogroup" aria-labelledby="cfg-somquando">
          <button type="button" role="radio" aria-checked={c.somQuando === 'segundo-plano'} class:ativo={c.somQuando === 'segundo-plano'} onclick={() => mudarConfig({ somQuando: 'segundo-plano' })}>Só em segundo plano</button>
          <button type="button" role="radio" aria-checked={c.somQuando === 'sempre'} class:ativo={c.somQuando === 'sempre'} onclick={() => mudarConfig({ somQuando: 'sempre' })}>Sempre</button>
        </div>
      </div>
    {/if}
  </section>

  <section aria-label="Chat (configurações)">
    <h4>Chat</h4>
    {@render chave('avatares', 'Avatares no chat', 'Um círculo com a inicial de quem escreveu.')}
    {@render chave('dataNasMensagens', 'Data e hora nas mensagens', 'Desligado: só a hora.')}
    <div class="linha">
      <div class="txt">
        <span class="rot">Limpar o registro do chat</span>
        <span class="dica">Some só neste computador; os outros jogadores continuam vendo.</span>
      </div>
      <button type="button" class="acao" class:perigo={confirmaLimpar} onclick={limpar}>{confirmaLimpar ? 'Limpar? Clique de novo' : 'Limpar'}</button>
    </div>
  </section>

  {#if ehMestre}
    <section aria-label="Mesa (configurações)">
      <h4>Páginas novas (mestre)</h4>
      <p class="dica">Valem para as páginas criadas a partir de agora; as que já existem não mudam.</p>
      <div class="linha">
        <span class="rot" id="pad-grade">Mostrar a grade</span>
        <button type="button" class="chave" class:ligada={padroes.mostrarGrade} role="switch" aria-checked={padroes.mostrarGrade} aria-labelledby="pad-grade" onclick={() => mudarPadroes({ mostrarGrade: !padroes.mostrarGrade })}><span></span></button>
      </div>
      <div class="linha">
        <span class="rot" id="pad-encaixe">Encaixar os tokens na grade</span>
        <button type="button" class="chave" class:ligada={padroes.encaixar} role="switch" aria-checked={padroes.encaixar} aria-labelledby="pad-encaixe" onclick={() => mudarPadroes({ encaixar: !padroes.encaixar })}><span></span></button>
      </div>
      <div class="linha">
        <label class="rot" for="pad-cor">Cor de fundo</label>
        <span class="cor">
          <input id="pad-cor" type="color" value={padroes.corFundo} onchange={(e) => mudarPadroes({ corFundo: e.currentTarget.value })} />
          <button type="button" class="acao" disabled={padroes.corFundo === PADROES_MESA.corFundo} onclick={() => mudarPadroes({ corFundo: PADROES_MESA.corFundo })}>Padrão</button>
        </span>
      </div>
    </section>
  {/if}

  <section aria-label="Atalhos do teclado (configurações)">
    <h4>Atalhos do teclado</h4>
    {@render chave('atalhosAvancados', 'Atalhos avançados', 'Home, P, 1 a 4 e Ctrl+A. Os demais atalhos sempre valem (Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D, Delete, Esc...).')}
    {#each GRUPOS_ATALHOS as g (g.grupo)}
      <h5>{g.grupo}</h5>
      <ul class="atalhos">
        {#each g.itens.filter((i) => ehMestre || !i.soMestre) as i (i.teclas + i.descricao)}
          <li class:desligado={i.avancado && !c.atalhosAvancados}><kbd>{i.teclas}</kbd> <span>{i.descricao}{#if i.avancado && !c.atalhosAvancados} (desligado){/if}</span></li>
        {/each}
      </ul>
    {/each}
  </section>

  <div class="rodape">
    <button type="button" class="acao" onclick={restaurarConfig}>Restaurar as configurações da mesa</button>
  </div>
</div>

<style>
  .cfg { padding: 14px 14px 24px; font-size: 13px; height: 100%; box-sizing: border-box; overflow-y: auto; }
  h3 { font-family: var(--serif); font-weight: 400; font-size: 20px; margin: 0 0 4px; }
  .topo-cfg { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h4 { font-family: var(--serif); font-weight: 500; font-size: 15px; margin: 0 0 2px; }
  h5 { margin: 10px 0 4px; font-size: 12px; color: var(--muted); font-weight: 600; }
  section { margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--borda); }
  .linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--borda); }
  .txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .rot { font-size: 13px; color: var(--texto); display: inline-flex; align-items: center; gap: 5px; }
  .dica { color: var(--muted); font-size: 11.5px; line-height: 1.4; margin: 0; }
  input[type='text'], select { padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; max-width: 150px; }
  input[type='range'] { width: 100px; accent-color: var(--sage); }
  input[type='color'] { width: 34px; height: 26px; padding: 0; border: 1px solid var(--borda); background: none; }
  .cor { display: flex; align-items: center; gap: 8px; }
  .seg { display: flex; flex: none; padding: 2px; gap: 2px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); }
  .seg button { padding: 4px 9px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 12px; cursor: pointer; }
  .seg button:hover { background: var(--hover); }
  .seg button.ativo { background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .chave { flex: none; width: 38px; height: 22px; border: 0; border-radius: var(--raio-pilula); background: var(--borda-forte); padding: 3px; cursor: pointer; display: flex; }
  .chave span { width: 16px; height: 16px; border-radius: var(--raio-circ); background: var(--knob); transition: transform 0.15s ease; }
  .chave.ligada { background: var(--sage); }
  .chave.ligada span { transform: translateX(16px); background: var(--sobre-sage); }
  .acao { padding: 5px 11px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .acao:hover:not(:disabled) { background: var(--hover); }
  .acao:disabled { opacity: 0.5; cursor: default; }
  .acao.perigo { border-color: var(--erro); color: var(--erro); }
  .rodape { margin-top: 20px; }
  .atalhos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
  .atalhos li { display: flex; flex-direction: column; gap: 1px; font-size: 12px; color: var(--texto-2); }
  .atalhos li.desligado { opacity: 0.55; }
  kbd { align-self: flex-start; padding: 1px 6px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 11.5px; font-weight: 600; }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
</style>
