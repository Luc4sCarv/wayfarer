import { mount } from 'svelte';
import './app.css';
import { aplicarPreferencias, sincronizarEntreJanelas } from './lib/preferencias';
import { iniciarConfigMesa } from './lib/configMesa';
import App from './App.svelte';
import { permiteMenuNativo } from './lib/mesa/menuContexto';
import { podeFechar } from './lib/sair';
import { getCurrentWindow } from '@tauri-apps/api/window';
import JanelaFicha from './JanelaFicha.svelte';
import DialogoApp from './lib/ui/DialogoApp.svelte';
import SeletorImagem from './lib/ui/SeletorImagem.svelte';
import HomebrewHost from './lib/ui/HomebrewHost.svelte';
import AvisoLegal from './lib/ui/AvisoLegal.svelte';

// tema/cantos: aplica ao abrir e acompanha mudanças feitas em outra janela
aplicarPreferencias();
sincronizarEntreJanelas();
iniciarConfigMesa(); // animações, sombras e rolagem de contraste valem para o app inteiro

// o menu nativo do WebView (Voltar, Atualizar, Salvar como...) não serve ao app: só em campos de texto (copiar/colar)
document.addEventListener('contextmenu', (e) => {
  if (!permiteMenuNativo(e.target as Element | null)) e.preventDefault();
});

const alvo = document.getElementById('app')!;
const p = new URLSearchParams(location.search);
const idFicha = p.get('janela') === 'ficha' ? p.get('id') : null;

if (idFicha) mount(JanelaFicha, { target: alvo, props: { id: idFicha } });
else mount(App, { target: alvo });

// fechar a janela principal (botão, Alt+F4, barra de tarefas) com a mesa aberta ou em combate pede confirmação
if (!idFicha && '__TAURI_INTERNALS__' in window) {
  try {
    void getCurrentWindow()
      .onCloseRequested(async (e) => {
        if (!(await podeFechar())) e.preventDefault();
      })
      .catch(() => {});
  } catch {
    /* fora do Tauri de verdade (testes com o invoke simulado) */
  }
}

// aviso legal: uma vez por abertura do app, por cima de tudo (a janela separada da ficha não mostra)
if (!idFicha) {
  const alvoAviso = document.createElement('div');
  document.body.appendChild(alvoAviso);
  mount(AvisoLegal, { target: alvoAviso });
}

// diálogos de confirmação/aviso do app (no lugar de confirm()/alert() nativos)
const alvoDialogo = document.createElement('div');
document.body.appendChild(alvoDialogo);
mount(DialogoApp, { target: alvoDialogo });

// seletor de imagem único (popup da galeria, redimensionável); quem precisa de imagem chama escolherImagem()
const alvoSeletor = document.createElement('div');
document.body.appendChild(alvoSeletor);
mount(SeletorImagem, { target: alvoSeletor });

// biblioteca e editor de homebrew (A5); abre por abrirHomebrew() — vale também na janela de ficha
const alvoHomebrew = document.createElement('div');
document.body.appendChild(alvoHomebrew);
mount(HomebrewHost, { target: alvoHomebrew });
