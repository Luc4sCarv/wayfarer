# Wayfarer

Mesa virtual (VTT) para jogar **Tormenta20** com amigos: ficha de personagem, mapas, combate, magias e diário. O mestre abre a mesa no próprio computador e os jogadores entram direto nela, sem servidor externo.

## Instalar (Windows)

1. Baixe o `Wayfarer_x.y.z_x64-setup.exe` em **Releases**.
2. Se aparecer "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo** (o instalador não é assinado).

A partir da 0.2, o Wayfarer procura versões novas ao abrir e pergunta antes de atualizar (dá para desligar em Configurações). Quem tem a 0.1 instala a versão nova por cima, uma vez; fichas e campanhas continuam.

Para remover: **Configurações do Windows → Aplicativos → Wayfarer**. O desinstalador só apaga fichas e campanhas se você marcar essa opção.

## Jogar

- Todos precisam usar a **mesma versão** do Wayfarer.
- Mestre e jogadores precisam estar na mesma rede. Pela internet, usem uma VPN de rede local (Radmin, ZeroTier, Hamachi).
- No computador do mestre, permita o Wayfarer no Firewall do Windows, em redes privadas.

## Desenvolver

Precisa de Node.js, Rust e dos [pré-requisitos do Tauri 2](https://tauri.app/start/prerequisites/).

**Os dados dos livros não estão neste repositório.** O app instalado já vem completo, mas para compilar o código é preciso ter os JSONs em `data/livro-basico/`, na raiz (os outros livros, em `data/<id>/`, são opcionais).

```sh
cd app
npm install
npm run tauri dev     # abrir o app
npm run tauri build   # gerar o instalador
```

Feito com Tauri 2, Svelte 5, TypeScript e Rust.

---

**O Wayfarer é só uma ferramenta para jogar e não substitui os livros:** para jogar, você ainda precisa ter o Livro Básico de Tormenta20 e os outros livros que usar.

Projeto de fãs, gratuito e não oficial, sem vínculo com a Jambô Editora. Tormenta20 e o conteúdo dos livros: todos os direitos reservados à Jambô Editora.
