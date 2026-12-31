<script lang="ts">
  import { Moon, Sun } from 'lucide-svelte';
  import { aplicarPreferencias, avisoLegalOculto, carregarCores, carregarRaio, carregarTemaApp, salvarAvisoLegalOculto, salvarCores, salvarRaio, salvarTemaApp, type TemaApp } from '../preferencias';
  import { PADRAO_COR, PARTES_COR, RAIO_MAX, RAIO_PADRAO, derivarTema, type ParteCor } from '../temaPersonalizado';

  import { PORTA_PADRAO } from '../rede/protocolo';
  import { carregarPorta, portaValida, salvarPorta } from '../rede/porta';

  import Creditos from '../ui/Creditos.svelte';
  import TextoLegal from '../ui/TextoLegal.svelte';
  import ListaLivros from '../ui/ListaLivros.svelte';
  import { carregarLivrosPadrao, salvarLivrosPadrao } from '../livros/preferencias';
  import { atualizacao, procurar, procuraAoAbrir, definirProcurarAoAbrir } from '../atualizacao.svelte';
  import PerfilForm from './PerfilForm.svelte';
  import { VERSAO_APP, verTodasAsNovidades } from '../novidades';
  import { ESCALA_MAX, ESCALA_MIN, carregarEscala, carregarEscolha, escalaAutomatica, mudarEscala } from '../escala';
  import type { Perfil } from '../perfil';

  let { perfil, menuPequeno = true, onmenu, urlArte = () => '', onperfil, onlivros }: { menuPequeno?: boolean; onmenu?: (pequeno: boolean) => void; perfil: Perfil; urlArte?: (rel: string) => string; onperfil: (nome: string, avatar: string) => void; onlivros?: (ids: string[]) => void } = $props();
  let tema = $state<TemaApp>(carregarTemaApp());
  let escala = $state(carregarEscala());
  let escalaAuto = $state(carregarEscolha() === 'auto');
  let escalaMonitor = $state(escalaAutomatica());
  // Ctrl + / Ctrl − e outras janelas também mudam a escala: o controle acompanha
  $effect(() => {
    const f = (e: Event) => {
      escala = (e as CustomEvent<number>).detail;
      escalaAuto = carregarEscolha() === 'auto';
      escalaMonitor = escalaAutomatica();
    };
    window.addEventListener('wayfarer-escala', f);
    return () => window.removeEventListener('wayfarer-escala', f);
  });
  let raio = $state(carregarRaio());
  let cores = $state(carregarCores());
  const avisos = $derived(derivarTema(tema, cores[tema]).avisos);

  const ocultoAoAbrir = avisoLegalOculto();
  let avisoOculto = $state(ocultoAoAbrir);
  function verAvisoDeNovo() {
    salvarAvisoLegalOculto(false);
    avisoOculto = false;
  }

  let livros = $state(carregarLivrosPadrao());
  function mudarLivros(ids: string[]) {
    livros = ids;
    salvarLivrosPadrao(ids);
    onlivros?.(ids);
  }

  let aoAbrir = $state(procuraAoAbrir());
  function mudarAoAbrir(v: boolean) {
    aoAbrir = v;
    definirProcurarAoAbrir(v);
  }

  let porta = $state(String(carregarPorta()));
  const portaOk = $derived(portaValida(Number(porta)));
  function mudarPorta(v: string) {
    porta = v.replace(/\D/g, '').slice(0, 5);
    if (portaValida(Number(porta))) salvarPorta(Number(porta));
  }

  function escolherTema(t: TemaApp) {
    tema = t;
    salvarTemaApp(t);
    aplicarPreferencias();
  }
  function mudarRaio(r: number | null) {
    raio = r;
    salvarRaio(r);
    aplicarPreferencias();
  }
  function gravarCores() {
    salvarCores($state.snapshot(cores));
    aplicarPreferencias();
  }
  function mudarCor(parte: ParteCor, v: string) {
    cores[tema][parte] = v;
    gravarCores();
  }
  function restaurarCores() {
    cores[tema] = {};
    gravarCores();
  }
</script>

<div class="v">
  <h1>Configurações</h1>
  <section class="perfil-sec">
    <h2>Seu perfil</h2>
    <PerfilForm nome={perfil.nome} avatar={perfil.avatar ?? ''} {urlArte} onnome={(n) => onperfil(n, perfil.avatar ?? '')} onavatar={(c) => onperfil(perfil.nome, c)} />
    <p class="dica">Identifica você nas campanhas em que joga (nome e imagem). Fica salvo só neste computador. Na mesa você pode usar outro nome só lá.</p>
  </section>

  <section>
    <h2>Aparência</h2>
    <div class="linha empilhada">
      <div class="linha-topo">
        <div class="txt">
          <span class="rot" id="rot-escala">Escala da interface: <b>{escala}%</b></span>
          <span class="dica">Aumenta ou diminui o app inteiro: menus, ficha, mesa e janelas separadas. Automática acompanha o monitor (maior em 2K e 4K, {escalaMonitor}% neste). Atalhos em qualquer tela: Ctrl + e Ctrl − ajustam, Ctrl 0 volta à automática.</span>
        </div>
        <div class="seg" role="radiogroup" aria-labelledby="rot-escala">
          <button type="button" role="radio" aria-checked={escalaAuto} class:ativo={escalaAuto} onclick={() => (escala = mudarEscala('auto'))}>Automática</button>
          <button type="button" role="radio" aria-checked={!escalaAuto} class:ativo={!escalaAuto} onclick={() => (escala = mudarEscala(escala))}>Manual</button>
        </div>
      </div>
      <div class="raio">
        <span class="ponta">{ESCALA_MIN}%</span>
        <input id="escala" type="range" aria-label="Escala da interface em porcentagem" min={ESCALA_MIN} max={ESCALA_MAX} step="5" value={escala} oninput={(e) => (escala = Number(e.currentTarget.value))} onchange={(e) => (escala = mudarEscala(Number(e.currentTarget.value)))} />
        <span class="ponta">{ESCALA_MAX}%</span>
      </div>
    </div>
    <div class="linha">
      <div class="txt">
        <span class="rot" id="rot-tema">Tema do app</span>
        <span class="dica">A ficha pode seguir este tema ou ter o próprio.</span>
      </div>
      <div class="seg" role="radiogroup" aria-labelledby="rot-tema">
        <button type="button" role="radio" aria-checked={tema === 'escuro'} class:ativo={tema === 'escuro'} onclick={() => escolherTema('escuro')}><Moon size={14} /> Escuro</button>
        <button type="button" role="radio" aria-checked={tema === 'claro'} class:ativo={tema === 'claro'} onclick={() => escolherTema('claro')}><Sun size={14} /> Claro</button>
      </div>
    </div>
    {#if onmenu}
      <div class="linha">
        <div class="txt">
          <span class="rot" id="rot-menu">Menu lateral</span>
          <span class="dica">Pequeno mostra só os ícones. O botão no pé do menu faz a mesma troca.</span>
        </div>
        <div class="seg" role="radiogroup" aria-labelledby="rot-menu">
          {#each [true, false] as v (v)}
            <button type="button" role="radio" aria-checked={menuPequeno === v} class:ativo={menuPequeno === v} onclick={() => onmenu(v)}>{v ? 'Pequeno' : 'Expandido'}</button>
          {/each}
        </div>
      </div>
    {/if}
    <div class="cores" role="group" aria-label="Cores do tema {tema}">
      <div class="txt">
        <span class="rot">Cores do tema {tema}</span>
        <span class="dica">Cada tema (claro e escuro) guarda as suas. O texto e, se preciso, o destaque são ajustados sozinhos para continuar legíveis. A ficha mantém o fundo do tema dela: a cor das telas não muda a ficha.</span>
      </div>
      {#each PARTES_COR as p (p.id)}
        <div class="linha">
          <div class="txt">
            <label class="rot" for="cor-{p.id}">{p.rotulo}</label>
            <span class="dica">{p.dica}</span>
          </div>
          <input id="cor-{p.id}" type="color" class="cor" value={cores[tema][p.id] ?? PADRAO_COR[tema][p.id]} oninput={(e) => mudarCor(p.id, e.currentTarget.value)} />
        </div>
      {/each}
      {#each avisos as a (a)}<p class="aviso" role="status">{a}</p>{/each}
      <button type="button" class="abrir" disabled={!Object.keys(cores[tema]).length} onclick={restaurarCores}>Restaurar as cores padrão</button>
    </div>
    <div class="linha empilhada">
      <div class="txt">
        <label class="rot" for="cantos">Arredondamento dos cantos</label>
        <span class="dica">De quadrado a bem arredondado, em botões, cards, menus e janelas.</span>
      </div>
      <div class="raio">
        <span class="ponta">Quadrado</span>
        <input id="cantos" type="range" min="0" max={RAIO_MAX} step="1" value={raio ?? RAIO_PADRAO} oninput={(e) => mudarRaio(Number(e.currentTarget.value))} />
        <span class="ponta">Redondo</span>
        <button type="button" class="abrir" disabled={raio === null} onclick={() => mudarRaio(null)}>Padrão</button>
      </div>
    </div>
  </section>

  <section>
    <h2>Atualizações</h2>
    <div class="linha">
      <div class="txt">
        <span class="rot">Versão {VERSAO_APP}</span>
        <span class="dica">O que mudou em cada versão do Wayfarer.</span>
      </div>
      <button type="button" class="abrir" onclick={verTodasAsNovidades}>Todas as versões</button>
    </div>
    <div class="linha">
      <div class="txt">
        <span class="rot" id="atualizar-t">Procurar versão nova ao abrir</span>
        <span class="dica">O Wayfarer pergunta antes de instalar, e nunca com uma mesa aberta. Suas fichas e campanhas continuam.</span>
      </div>
      <div class="seg" role="group" aria-labelledby="atualizar-t">
        {#each [true, false] as v (v)}
          <button type="button" class:ativo={aoAbrir === v} aria-pressed={aoAbrir === v} onclick={() => mudarAoAbrir(v)}>{v ? 'Sim' : 'Não'}</button>
        {/each}
      </div>
    </div>
    <div class="linha">
      <span class="dica" role="status">{atualizacao.recado}</span>
      <button type="button" class="abrir" disabled={atualizacao.procurando} onclick={() => procurar(true)}>{atualizacao.procurando ? 'Procurando...' : 'Procurar agora'}</button>
    </div>
  </section>

  <section>
    <h2>Livros</h2>
    <p class="dica">O que vale nas fichas fora de mesa. Cada campanha escolhe os seus.</p>
    <ListaLivros escolhidos={livros} onmudar={mudarLivros} />
  </section>

  <section>
    <h2>Jogar em rede</h2>
    <div class="linha">
      <div class="txt">
        <label class="rot" for="porta-mesa">Porta para jogadores</label>
        <span class="dica">Usada quando você usa Convidar jogadores, como mestre. Padrão {PORTA_PADRAO}; se estiver ocupada, o Wayfarer tenta as seguintes. Vale a partir da próxima abertura.</span>
        {#if !portaOk}<span class="erro">Use um número de 1024 a 65535.</span>{/if}
      </div>
      <input id="porta-mesa" class="porta" inputmode="numeric" value={porta} oninput={(e) => mudarPorta(e.currentTarget.value)} aria-invalid={!portaOk} />
    </div>
  </section>

  <section>
    <h2>Sobre</h2>
    <div class="sobre">
      <TextoLegal menor />
      <Creditos />
      {#if avisoOculto}
        <button type="button" class="abrir" onclick={verAvisoDeNovo}>Ver o aviso de novo ao abrir</button>
      {:else if ocultoAoAbrir}
        <p class="dica" role="status">O aviso volta a aparecer na próxima vez que você abrir o Wayfarer.</p>
      {/if}
    </div>
  </section>
</div>

<style>
  .v { padding-top: 10px; max-width: 520px; }
  h1 { font-family: var(--serif); font-weight: 400; font-size: 34px; margin: 0 0 24px; }
  h2 { font-family: var(--serif); font-weight: 500; font-size: 20px; margin: 0 0 6px; }
  section { margin-top: 30px; padding-top: 22px; border-top: 1px solid var(--borda); }
  label { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--muted); max-width: 420px; }
  input { padding: 10px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; }
  input:focus { outline: 1px solid var(--sage); }
  .dica { color: var(--muted); font-size: 12px; }
  .erro { color: var(--erro); font-size: 12px; }
  input.porta { width: 90px; flex: none; text-align: center; }
  .linha { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 0; border-bottom: 1px solid var(--borda); }
  .txt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .rot { font-size: 13.5px; color: var(--texto); }
  .seg { display: flex; flex: none; padding: 3px; gap: 3px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); }
  .seg button { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto-2); font-size: 12.5px; cursor: pointer; }
  .seg button:hover { background: var(--hover); }
  .seg button.ativo { background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  button:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
  .cores { display: flex; flex-direction: column; gap: 8px; padding: 14px 0; border-bottom: 1px solid var(--borda); }
  .sobre { display: flex; flex-direction: column; gap: 14px; padding-top: 10px; }
  .sobre p { margin: 0; }
  .cores .abrir, .raio .abrir, .sobre .abrir { flex: none; align-self: flex-start; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: none; color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  .cores .abrir:hover:not(:disabled), .raio .abrir:hover:not(:disabled), .sobre .abrir:hover { background: var(--hover); }
  .linha > .abrir { flex: none; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: none; color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  .linha > .abrir:hover:not(:disabled) { background: var(--hover); }
  .abrir:disabled { opacity: 0.45; cursor: default; }
  .cor { flex: none; width: 48px; height: 30px; padding: 2px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--campo); cursor: pointer; }
  .cor:focus-visible, .raio input:focus-visible, .abrir:focus-visible { outline: 2px solid var(--sage); outline-offset: 1px; }
  .aviso { margin: 0; font-size: 12.5px; color: var(--aviso); }
  .linha.empilhada { flex-direction: column; align-items: stretch; gap: 10px; }
  .raio { display: flex; align-items: center; gap: 8px; flex: none; }
  .raio input { flex: 1; min-width: 0; accent-color: var(--sage); }
  .raio .abrir { align-self: center; }
  .linha-topo { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  .ponta { font-size: 11.5px; color: var(--muted); }
</style>
