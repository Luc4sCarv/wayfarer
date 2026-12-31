import { mount } from 'svelte';
import './app.css';
import { iniciarAbas } from './lib/animaAbas';
import { aplicarPreferencias, sincronizarEntreJanelas } from './lib/preferencias';
import { iniciarConfigMesa } from './lib/configMesa';
import { iniciarEscala } from './lib/escala';
import App from './App.svelte';
import { permiteMenuNativo } from './lib/mesa/menuContexto';
import { podeFechar } from './lib/sair';
import { gravador } from './lib/mundo/disco';
import { confirmar } from './lib/ui/confirmar';
import { getCurrentWindow } from '@tauri-apps/api/window';
import JanelaFicha from './JanelaFicha.svelte';
import JanelaAmeaca from './JanelaAmeaca.svelte';
import DialogoApp from './lib/ui/DialogoApp.svelte';
import SeletorImagem from './lib/ui/SeletorImagem.svelte';
import FiltroImagem from './lib/filtro/FiltroImagem.svelte';
import RecorteImagem from './lib/recorte/RecorteImagem.svelte';
import HomebrewHost from './lib/ui/HomebrewHost.svelte';
import AvisoLegal from './lib/ui/AvisoLegal.svelte';
import { abrirComCopia } from './abrirComCopia.svelte';
import { SISTEMA_ATIVO_ID } from './lib/sistemaAtivo';
import { ativarLivros } from './lib/conteudo';
import { carregarLivrosPadrao, idsDeLivros } from './lib/livros/preferencias';

// a aparência do sistema de jogo (app.css: :root[data-sistema='...'])
document.documentElement.dataset.sistema = SISTEMA_ATIVO_ID;

// tema/cantos: aplica ao abrir e acompanha mudanças feitas em outra janela
aplicarPreferencias();
sincronizarEntreJanelas();
iniciarEscala(); // escala da interface (Configurações > Aparência; Ctrl + / Ctrl − / Ctrl 0), em todas as janelas
iniciarAbas();
iniciarConfigMesa(); // animações, sombras e rolagem de contraste valem para o app inteiro

// o menu nativo do WebView (Voltar, Atualizar, Salvar como...) não serve ao app: só em campos de texto (copiar/colar)
document.addEventListener('contextmenu', (e) => {
  if (!permiteMenuNativo(e.target as Element | null)) e.preventDefault();
});

// numa barra com meio (giro, ângulo...), dois cliques voltam ao zero
document.addEventListener('dblclick', (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || el.type !== 'range' || !(Number(el.min) < 0) || el.valueAsNumber === 0) return;
  el.value = '0';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});

const alvo = document.getElementById('app')!;
const p = new URLSearchParams(location.search);
const idFicha = p.get('janela') === 'ficha' ? p.get('id') : null;
const idAmeaca = p.get('janela') === 'ameaca' ? p.get('id') : null;

// os livros ligados entram antes da primeira tela (na janela de ficha, os que a principal mandou no endereço)
const livrosDoInicio = (idFicha || idAmeaca) && p.has('livros') ? idsDeLivros(p.get('livros')!.split(',')) : carregarLivrosPadrao();
const comLivros = (montar: () => void) => {
  if (livrosDoInicio.length) void ativarLivros(livrosDoInicio).catch(() => {}).finally(montar);
  else montar();
};

// a janela separada de uma ficha só existe depois de a principal ter aberto
if (idFicha) comLivros(() => mount(JanelaFicha, { target: alvo, props: { id: idFicha } }));
else if (idAmeaca) comLivros(() => mount(JanelaAmeaca, { target: alvo, props: { id: idAmeaca } }));
else
  abrirComCopia(alvo, () => comLivros(() => {
    mount(App, { target: alvo });
    // aviso legal: uma vez por abertura do app, por cima de tudo (a janela separada da ficha não mostra).
    // Depois do App: o foco fica no aviso, e ao fechar volta para a tela de trás.
    const alvoAviso = document.createElement('div');
    document.body.appendChild(alvoAviso);
    mount(AvisoLegal, { target: alvoAviso });
  }));

// fechar a janela principal (botão, Alt+F4, barra de tarefas) com a mesa aberta ou em combate pede confirmação
if (!idFicha && !idAmeaca && '__TAURI_INTERNALS__' in window) {
  try {
    void getCurrentWindow()
      .onCloseRequested(async (e) => {
        // o que foi escrito nos mundos vai para o disco antes de a janela sumir
        const salvo = await gravador.descarregar();
        if (!salvo && !(await confirmar({ titulo: 'Mudanças não salvas', texto: 'Não foi possível salvar as últimas mudanças do mundo. Fechar mesmo assim?', confirmar: 'Fechar mesmo assim', cancelar: 'Ficar', perigo: true }))) return e.preventDefault();
        if (!(await podeFechar())) e.preventDefault();
      })
      .catch(() => {});
  } catch {
    /* fora do Tauri de verdade (testes com o invoke simulado) */
  }
}

// diálogos de confirmação/aviso do app (no lugar de confirm()/alert() nativos)
const alvoDialogo = document.createElement('div');
document.body.appendChild(alvoDialogo);
mount(DialogoApp, { target: alvoDialogo });

// seletor de imagem único (popup da galeria, redimensionável); quem precisa de imagem chama escolherImagem()
const alvoSeletor = document.createElement('div');
document.body.appendChild(alvoSeletor);
mount(SeletorImagem, { target: alvoSeletor });

// filtros de imagem: quem quer filtrar chama filtrarImagem()
const alvoFiltro = document.createElement('div');
document.body.appendChild(alvoFiltro);
mount(FiltroImagem, { target: alvoFiltro });
const alvoRecorte = document.createElement('div');
document.body.appendChild(alvoRecorte);
mount(RecorteImagem, { target: alvoRecorte });

// biblioteca e editor de homebrew (A5); abre por abrirHomebrew() — vale também na janela de ficha
const alvoHomebrew = document.createElement('div');
document.body.appendChild(alvoHomebrew);
mount(HomebrewHost, { target: alvoHomebrew });
