// Estado e regras da mesa em rede (sem rede): quem entrou, histórico do chat, iniciativa e permissões.
// É uma máquina de estados pura: recebe (conexão, mensagem) e devolve quem deve receber o quê.
// `servidor.rs` só liga isso a sockets. Todo texto vindo da rede é dado: nada é executado.

use std::collections::{HashMap, HashSet, VecDeque};

use serde::Deserialize;
use serde_json::{json, Map, Value};

/// Versão 2: páginas do mapa (`mapa`), imagens de fundo em partes (`imagemParte`, `pedirImagem`, `faltaImagem`, `imagemPronta`).
/// Versão 3: tokens no mapa (o servidor valida dono e camada: `moverTokens` -> `tokensMovidos`), imagens de token (mesmas partes),
/// ping (`pingMapa`) e o token da iniciativa.
/// Versão 4: posição livre (`livre` no token, `encaixar` na grade da página); x e y de tokens podem ser fracionários.
/// Versão 5: playlist sincronizada (`audio`): o mestre manda a faixa do YouTube, tocar/pausar, posição e volume; todos ouvem.
/// Versão 6: perfis. `clienteId` é o id do perfil (estável); o dono do token é esse id (não mais o nome); `entrar` leva `avatar` e,
/// do mestre, `campanha {id, nome}`; `bemvindo` devolve `campanha {id, nome, mestre}`; a presença traz o `avatar`.
/// Versão 7: `colocarToken`: o jogador arrasta o card do próprio personagem para o mapa; o servidor cria (ou move) o token dele
/// (dono = id do perfil, camada Tokens, no máximo um por página) e avisa o mestre (`tokenCriado`) e os jogadores (`mapa`).
/// Versão 8: recortes (peças do "Separar camada") na página.
/// Versão 9: luz dinâmica. `luz` na página (paredes, portas, janelas, névoa), `alcanceVisao` no token, `alternarPorta` -> `portaAlternada`;
/// `moverTokens` através de parede ou porta fechada é recusado (`bloqueado`).
/// Versão 10: sussurro do mestre a um jogador (`destino: jogador` + `para`).
/// Versão 11: desenhos compartilhados ("Para todos"). `desenhos` na página e a mensagem `desenhos` (`acao`: novo | mudar | apagar) nos dois
/// sentidos; o servidor guarda na página dos jogadores, limita tamanho/quantidade e só o dono ou o mestre mudam/apagam.
/// Versão 12: pedido de iniciativa. `pedir` (mestre) zera as entradas de jogadores e liga `pedindo` no estado; cada entrada traz `bonus`
/// (bônus de Iniciativa, desempate do Livro Básico: maior bônus age primeiro); `definir`/`adicionar` aceitam `bonus`.
/// Versão 13: névoa manual. `luz.nevoa` na página (`cobertaTudo` + lista de `tracos` pincel/retângulo/polígono, cobrir/revelar), com limites no servidor;
/// vale com a luz dinâmica ligada ou não.
/// Versão 21: o resumo público leva `historiaResumo` (até 2000 caracteres) e `moldura`, e o token leva `moldura`. O servidor passa a
/// filtrar o resumo por uma lista de campos (a história completa fica só na ficha, que vai apenas ao mestre).
/// Versão 22: o mestre envia arquivos (imagem, PDF) a jogadores escolhidos (`envioParte`, `envioApagar` -> `envios`; o jogador pede com
/// `pedirEnvio`) e libera o controle da playlist por jogador (`playlistLiberar`, `playlistPublicar`, `playlistComando`). `entrar` leva um
/// `segredo` da instalação: outro computador não entra com o id de um jogador já conhecido nesta mesa.
/// Versão 23: magias na mesa (`magia` -> `magiaPedido` ao mestre, `mesa/magia.rs`); `danoJogador` e o cartão levam `magia`.
/// Versão 24: resolver à mão, magias das ameaças e `encerra` (a condição sai da lista de quem a sustenta); a 23 ignoraria o `encerra`.
/// Versão 25: destino `secreto` no chat (só quem enviou recebe, nem o mestre) e `extra` na rolagem do ataque (a revisão de dano o separa).
/// Versão 27: a magia leva `esoterico`, `catalisador` e `item` (poção, pergaminho, acessório, alquímico).
/// Versão 30: imagens no mapa. O recorte leva `rot`, `opacidade` e `espelho` (só quando fogem do padrão) e não leva mais o nome do arquivo.
pub const VERSAO: u32 = 30;
/// quem não diz o sistema joga este
const SISTEMA_PADRAO: &str = "tormenta20";
/// molduras de token que o app sabe desenhar (`lib/regras/molduras.ts`)
const MOLDURAS: [&str; 8] = ["ouro", "prata", "ferro", "madeira", "runas", "espinhos", "folhas", "pedra"];
const MAX_MOLDURA_PROPRIA: usize = 2400;
const MAX_HISTORIA_RESUMO: usize = 2000;
mod combate;
mod livros;
mod magia;
mod fx;
mod partilha;
use partilha::Envio;
use fx::FxAtivo;
#[cfg(test)]
use fx::{FX_CONTINUOS_MESA, FX_CONTINUOS_PESSOA, FX_JANELA_MS, FX_RAJADA};

const MAX_AVATAR: usize = 30_000;
pub const MAX_HISTORICO: usize = 200;
const MAX_NOME: usize = 40;
const MAX_RETRATO: usize = 30_000;
/// A foto do token (512 pontos), que vai à parte e uma vez só. `bemvindo.recursos` diz ao app que este servidor a aceita.
const MAX_FOTO_TOKEN: usize = 200_000;
const RECURSOS: [&str; 1] = ["fotoToken"];

fn foto_valida(s: &str) -> bool {
  let corpo = ["data:image/webp;base64,", "data:image/jpeg;base64,", "data:image/png;base64,"].iter().find_map(|p| s.strip_prefix(p));
  s.len() <= MAX_FOTO_TOKEN && corpo.is_some_and(|c| !c.is_empty() && c.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'=')))
}
const PONTOS_MIN: i64 = -10_000;
const PONTOS_MAX: i64 = 100_000;
const MAX_ENTRADAS_INI: usize = 100;
/// Uma imagem de fundo: no máximo 512 partes de 600 000 caracteres (base64) e 70 MiB no total (50 MB de arquivo, mapas animados; Y14b).
const MAX_PARTES: usize = 512;
const MAX_PARTE: usize = 600_000;
const MAX_IMAGEM_B64: usize = 70 * 1024 * 1024;
/// Todas as imagens guardadas na memória do servidor (as mais antigas que não são a atual saem primeiro).
const MAX_IMAGENS_TOTAL: usize = 256 * 1024 * 1024;
const MAX_OBJETOS_CAMADA: usize = 2000;
const MAX_MOVIMENTOS: usize = 50;
/// Desenhos compartilhados: por página, por dono e por mensagem; pontos de um traço livre; letras de um texto.
const MAX_DESENHOS_PAGINA: usize = 400;
const MAX_DESENHOS_DONO: usize = 150;
const MAX_DESENHOS_MSG: usize = 50;
const MAX_IDS_APAGAR: usize = 500;
const MAX_PONTOS_DESENHO: usize = 600;
const MAX_TEXTO_DESENHO: usize = 500;
const MAX_TOKENS_PAGINA: usize = 500;
/// Maior tamanho (em células de lado) que o servidor aceita num token criado pelo jogador (Enorme = 4).
const MAX_CELULAS_JOGADOR: i64 = 4;
const MAX_CONDICOES: usize = 24;
/// Intervalo mínimo entre pings de uma mesma conexão (ms): mais rápido que isso é descartado.
const INTERVALO_PING_MS: u64 = 250;

pub type ConnId = u64;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum Papel {
  Mestre,
  #[default]
  Jogador,
}

impl Papel {
  fn texto(self) -> &'static str {
    match self {
      Papel::Mestre => "mestre",
      Papel::Jogador => "jogador",
    }
  }
}

/// Quem vê uma mensagem do chat.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum Destino {
  #[default]
  Todos,
  /// só o mestre e quem enviou (`/gmroll`, `/w gm`)
  Mestre,
  /// só o mestre e um jogador específico (`para`): sussurro do mestre
  Jogador,
  /// só quem enviou (rolagem "Secreta"): nem o mestre recebe
  Secreto,
}

impl Destino {
  fn texto(self) -> &'static str {
    match self {
      Destino::Todos => "todos",
      Destino::Mestre => "mestre",
      Destino::Jogador => "jogador",
      Destino::Secreto => "secreto",
    }
  }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Entrar {
  pub v: u32,
  /// sistema de jogo de quem entra (ausente = Tormenta20); o do mestre vale para a mesa
  #[serde(default)]
  pub sistema: Option<String>,
  pub nome: String,
  #[serde(default)]
  pub codigo: String,
  #[serde(default)]
  pub papel: Papel,
  pub cliente_id: String,
  pub chave: Option<String>,
  pub resumo: Option<Value>,
  pub retrato: Option<String>,
  pub ficha: Option<Value>,
  /// miniatura do avatar do perfil (data URL pequena)
  #[serde(default)]
  pub avatar: Option<String>,
  /// só vale vindo do mestre: `{ id, nome }` da campanha aberta
  #[serde(default)]
  pub campanha: Option<Value>,
  /// segredo deste perfil do jogador (nunca é repassado): impede entrar com o id de outra pessoa
  #[serde(default)]
  pub segredo: Option<String>,
  /// só vale vindo do mestre: id do jogador -> resumo (SHA-256) do segredo, como o app dele guardou desta mesa
  #[serde(default)]
  pub identidades: Option<HashMap<String, String>>,
  /// (v29) do mestre, os livros da mesa; do jogador, os que o app dele tem. Sem o Básico.
  #[serde(default)]
  pub livros: Option<Value>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Movimento {
  pub id: String,
  pub x: f64,
  pub y: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AcaoIni {
  Definir,
  Adicionar,
  Remover,
  Editar,
  Ordenar,
  Iniciar,
  Proximo,
  Encerrar,
  Pedir,
  Restaurar,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AcaoDesenho {
  Novo,
  Mudar,
  Apagar,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "tipo", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Entrada {
  Entrar(Entrar),
  Mensagem {
    mensagem: Value,
    #[serde(default)]
    destino: Destino,
    /// id do jogador que recebe (só com `destino: jogador`)
    #[serde(default)]
    para: Option<String>,
  },
  Ficha {
    ficha: Value,
    resumo: Value,
    retrato: Option<String>,
  },
  /// Jogador: a foto do token dele em tamanho bom (`null` = tirou).
  FotoToken {
    dados: Option<String>,
  },
  AlterarPontos {
    jogador_id: String,
    pv: Option<i64>,
    pv_temp: Option<i64>,
    pm: Option<i64>,
    pm_temp: Option<i64>,
    condicoes: Option<Vec<String>>,
    #[serde(rename = "livroARisca", default)]
    livro_a_risca: Option<bool>,
  },
  /// Mestre: decide homebrew de um jogador (`"hb-id@n"` -> `aprovado`/`recusado`). O servidor valida e repassa só a ele.
  HomebrewDecisao {
    jogador_id: String,
    decisoes: Value,
  },
  /// Jogador: ataca um token. O servidor confere dono do atacante e alvo visível, e entrega só ao mestre.
  Ataque {
    id: String,
    pagina: String,
    alvo: String,
    #[serde(default)]
    atacante_token: Option<String>,
    ataque: Value,
  },
  /// Jogador: lança uma magia (só o pedido; a conta é do app do mestre).
  Magia {
    id: String,
    pagina: String,
    magia: String,
    #[serde(default)]
    escolhas: Value,
    #[serde(default)]
    alvos: Vec<String>,
    #[serde(default)]
    ponto: Option<Value>,
    #[serde(default)]
    atacante_token: Option<String>,
    /// Componentes e item (v27): o esotérico usado, o catalisador gasto e o item que gera a magia.
    #[serde(default)]
    esoterico: Option<String>,
    #[serde(default)]
    catalisador: Option<String>,
    #[serde(default)]
    item: Option<String>,
  },
  /// Mestre: dano para um jogador revisar.
  DanoJogador {
    jogador_id: String,
    dano: Value,
  },
  /// Mestre: desfazer uma ação no jogador.
  DanoDesfazer {
    jogador_id: String,
    id: String,
  },
  /// Jogador: o valor que entrou (ou a confirmação do desfazer). Só o mestre recebe.
  DanoResposta {
    id: String,
    #[serde(rename = "final")]
    valor: i64,
    #[serde(default)]
    ajustado: bool,
    #[serde(default)]
    desfeito: bool,
    /// magia: as condições que entraram na ficha
    #[serde(default)]
    condicoes: Option<Vec<String>>,
  },
  /// Mestre: cria ou atualiza o cartão de uma ação no chat.
  Cartao {
    mensagem: Value,
    #[serde(default)]
    mostrar_alvo: bool,
  },
  Iniciativa {
    acao: AcaoIni,
    valor: Option<i64>,
    nome: Option<String>,
    id: Option<String>,
    /// id do token do mapa que age nesta entrada (só o mestre ao adicionar)
    token: Option<String>,
    /// bônus de Iniciativa (perícia), usado no desempate
    #[serde(default)]
    bonus: Option<i64>,
    /// `restaurar` (mestre): a iniciativa salva no PC dele
    #[serde(default)]
    estado: Option<Value>,
  },
  /// Mestre: define a página em que os jogadores estão (`null` = nenhuma). O servidor filtra o que é público.
  Mapa {
    pagina: Option<Value>,
  },
  /// Mestre: uma parte do arquivo da imagem de fundo (base64).
  ImagemParte {
    id: String,
    mime: Option<String>,
    n: usize,
    total: usize,
    dados: String,
  },
  /// Pede as partes de uma imagem (jogador: só as da página atual: fundo e tokens visíveis).
  PedirImagem {
    id: String,
  },
  /// Jogador: move tokens seus (camada Tokens). O servidor confere dono, camada e limites do canvas.
  MoverTokens {
    pagina: String,
    movimentos: Vec<Movimento>,
  },
  /// Jogador: põe o token do próprio personagem no mapa (ou o move, se já tiver um nesta página).
  ColocarToken {
    pagina: String,
    x: f64,
    y: f64,
    celulas: Option<f64>,
    /// categoria de tamanho do personagem (minusculo..colossal); só muda o desenho do token, não o espaço ocupado
    #[serde(default)]
    categoria: Option<String>,
  },
  /// Jogador: abre/fecha uma porta ao lado de um token seu (se a luz dinâmica estiver ligada e o mestre permitir).
  AlternarPorta {
    pagina: String,
    id: String,
  },
  /// Ping no mapa. `puxar` só vale vindo do mestre.
  PingMapa {
    pagina: String,
    x: f64,
    y: f64,
    puxar: Option<bool>,
  },
  /// Desenhos compartilhados da página dos jogadores: criar, mudar ou apagar. Só o dono (ou o mestre) muda e apaga.
  Desenhos {
    pagina: String,
    acao: AcaoDesenho,
    #[serde(default)]
    desenhos: Option<Vec<Value>>,
    #[serde(default)]
    ids: Option<Vec<String>>,
  },
  /// Mestre: o que está tocando na playlist (`null` = nada). O servidor valida e repassa aos jogadores.
  Audio {
    estado: Option<Value>,
  },
  /// Efeito visual (menu FX): só o que se vê, nada de regras. Ver `mesa/fx.rs`.
  Fx {
    pagina: String,
    efeito: String,
    x: f64,
    y: f64,
    #[serde(default)]
    x2: Option<f64>,
    #[serde(default)]
    y2: Option<f64>,
    #[serde(default)]
    ajustes: Option<Value>,
  },
  /// Para um efeito contínuo (`id`) ou, sem `id`, todos (só o mestre).
  FxParar {
    #[serde(default)]
    id: Option<String>,
  },
  /// Mestre: os jogadores podem usar o menu FX.
  FxConfig {
    jogadores: bool,
  },
  /// (v29) Mestre: os livros da mesa mudaram (sem o Básico).
  Livros {
    livros: Value,
  },
  /// Mestre: uma parte de um arquivo para os jogadores de `para` (ids). Ver `mesa/partilha.rs`.
  EnvioParte {
    id: String,
    nome: String,
    mime: String,
    para: Vec<String>,
    n: usize,
    total: usize,
    dados: String,
  },
  /// Mestre: tira um arquivo enviado.
  EnvioApagar {
    id: String,
  },
  /// Mestre: "esquecer este computador" (quem trocou de PC volta a entrar e é ligado de novo).
  EsquecerIdentidade {
    id: String,
  },
  /// Jogador: pede as partes de um arquivo que recebeu.
  PedirEnvio {
    id: String,
  },
  /// Mestre: quem pode controlar a playlist (lista inteira de ids).
  PlaylistLiberar {
    ids: Vec<String>,
  },
  /// Mestre: as playlists da mesa (vão só aos liberados).
  PlaylistPublicar {
    listas: Value,
  },
  /// Jogador liberado: pede uma ação na playlist.
  PlaylistComando {
    comando: Value,
  },
  Ping,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Recusa {
  Versao,
  Codigo,
  Chave,
  Identidade,
  Bloqueado,
  /// jogador com outro sistema de jogo aberto
  Sistema,
}

impl Recusa {
  pub fn motivo(&self) -> &'static str {
    match self {
      Recusa::Versao => "versao",
      Recusa::Codigo => "codigo",
      Recusa::Chave => "chave",
      Recusa::Identidade => "identidade",
      Recusa::Bloqueado => "bloqueado",
      Recusa::Sistema => "sistema",
    }
  }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Alvo {
  Conn(ConnId),
  /// todos que já entraram
  Todos,
  /// todos os mestres que já entraram
  Mestres,
  /// todos os jogadores que já entraram (o mestre não)
  Jogadores,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Saida {
  Enviar(Alvo, Value),
  Fechar(ConnId),
}

struct Cliente {
  id: String,
  nome: String,
  papel: Papel,
  resumo: Option<Value>,
  ficha: Option<Value>,
  retrato: Option<String>,
  foto: Option<String>,
  avatar: Option<String>,
  ultimo_ping: u64,
  /// instantes dos últimos efeitos lançados (limite de rajada do FX)
  fx_recentes: Vec<u64>,
  /// resumo do segredo com que entrou
  segredo: Option<String>,
  /// livros instalados no app dele
  livros: Vec<livros::LivroRede>,
}

struct Registro {
  de_id: String,
  /// quem enviou entrou como mestre: a "Secreta" dele não vai a um jogador que use o mesmo id
  de_mestre: bool,
  destino: Destino,
  para: Option<String>,
  mensagem: Value,
  /// cartão de combate: os jogadores podem ver a Defesa e o PV do alvo
  revelar: bool,
}

struct EntradaIni {
  id: String,
  nome: String,
  valor: i64,
  dono: Option<String>,
  npc: bool,
  token: Option<String>,
  bonus: i64,
}

#[derive(Default)]
struct Iniciativa {
  ativa: bool,
  entradas: Vec<EntradaIni>,
  turno: usize,
  rodada: u32,
  /// o mestre pediu que os jogadores rolem a iniciativa
  pedindo: bool,
}

impl Iniciativa {
  fn json(&self) -> Value {
    let lista: Vec<Value> = self
      .entradas
      .iter()
      .map(|e| json!({ "id": e.id, "nome": e.nome, "valor": e.valor, "bonus": e.bonus, "npc": e.npc, "dono": e.dono, "token": e.token }))
      .collect();
    json!({ "ativa": self.ativa, "turno": self.turno, "rodada": self.rodada, "pedindo": self.pedindo, "entradas": lista })
  }

  /// O que os jogadores veem: entradas ligadas a um token que eles não enxergam (camada do Mestre, oculto, outra página)
  /// ficam de fora. O turno aponta para a próxima entrada visível.
  /// `donos` = (dono, token) da página dos jogadores: a entrada de um jogador leva o token dele, para as outras telas
  /// saberem de quem é a marca de caído (os tokens vão a elas sem o dono).
  fn json_publico(&self, visiveis: &[String], donos: &[(String, String)]) -> Value {
    let mostra = |e: &EntradaIni| e.token.as_ref().is_none_or(|t| visiveis.iter().any(|v| v == t));
    let lista: Vec<Value> = self
      .entradas
      .iter()
      .filter(|e| mostra(e))
      .map(|e| {
        let token = e.token.as_ref().or_else(|| donos.iter().find(|(d, _)| e.dono.as_ref() == Some(d)).map(|(_, t)| t));
        json!({ "id": e.id, "nome": e.nome, "valor": e.valor, "bonus": e.bonus, "npc": e.npc, "dono": e.dono, "token": token })
      })
      .collect();
    // turno = quantos visíveis vêm antes do atual. Se quem age está oculto, não se aponta outro: a tela diz "Vez do mestre".
    let vez_oculta = self.ativa && self.entradas.get(self.turno).is_some_and(|e| !mostra(e));
    let turno = if vez_oculta { 0 } else { self.entradas.iter().take(self.turno).filter(|e| mostra(e)).count() };
    json!({ "ativa": self.ativa, "turno": turno, "vezOculta": vez_oculta, "rodada": self.rodada, "pedindo": self.pedindo, "entradas": lista })
  }

  /// Aplica uma mudança nas entradas mantendo o turno em quem já estava com a vez.
  fn mudar(&mut self, f: impl FnOnce(&mut Vec<EntradaIni>)) {
    let atual = self.entradas.get(self.turno).map(|e| e.id.clone());
    f(&mut self.entradas);
    if let Some(id) = atual {
      if let Some(p) = self.entradas.iter().position(|e| e.id == id) {
        self.turno = p;
        return;
      }
    }
    if self.turno >= self.entradas.len() {
      self.turno = 0;
    }
  }

  fn ordenar(entradas: &mut [EntradaIni]) {
    // Livro Básico: maior valor age primeiro; no empate, o maior bônus de Iniciativa. Empate que persiste mantém a ordem (estável).
    entradas.sort_by(|a, b| (b.valor, b.bonus).cmp(&(a.valor, a.bonus)));
  }

  /// Insere já na posição certa (depois dos de valor igual ou maior).
  fn inserir_ordenado(entradas: &mut Vec<EntradaIni>, e: EntradaIni) {
    let pos = entradas.iter().position(|x| (x.valor, x.bonus) < (e.valor, e.bonus)).unwrap_or(entradas.len());
    entradas.insert(pos, e);
  }
}

/// Imagem de fundo recebida em partes (base64; o servidor não decodifica nada).
struct ImagemBuf {
  mime: String,
  partes: Vec<Option<String>>,
  bytes: usize,
}

impl ImagemBuf {
  fn completa(&self) -> bool {
    self.partes.iter().all(Option::is_some)
  }
}

pub struct Mesa {
  codigo: String,
  chave: String,
  /// campanha aberta pelo mestre: (id, nome) e o nome do mestre; vão no `bemvindo`
  campanha: Option<(String, String)>,
  nome_mestre: String,
  /// sistema de jogo da mesa: o do mestre
  sistema: String,
  /// livros além do Básico que a mesa usa (do mestre), o que eles somam e o que já foi avisado
  livros: Vec<livros::LivroRede>,
  acervo: Option<livros::Acervo>,
  avisados: HashSet<(String, String)>,
  clientes: HashMap<ConnId, Cliente>,
  historico: VecDeque<Registro>,
  ini: Iniciativa,
  proximo_npc: u64,
  proximo_msg: u64,
  /** última moldura que cada jogador (clienteId) mandou: continua no token dele depois que desconecta */
  molduras: HashMap<String, String>,
  /// página em que os jogadores estão, já filtrada (só o que é público). Os tokens ainda trazem `dono` e `visBarras`:
  /// `visao` tira isso e decide, jogador por jogador, quem vê as barras.
  mapa: Option<Value>,
  imagens: HashMap<String, ImagemBuf>,
  /// o que a playlist do mestre está tocando (já validado); quem entra no meio recebe no `bemvindo`
  audio: Option<Value>,
  /// efeitos visuais contínuos ligados agora e se os jogadores podem lançar
  fx: Vec<FxAtivo>,
  fx_prox: u64,
  fx_jogadores: bool,
  /// ordem de chegada das imagens (para descartar as mais antigas)
  ordem_imagens: Vec<String>,
  /// arquivos que o mestre enviou (memória da mesa aberta) e a quem
  envios: Vec<Envio>,
  /// ids dos jogadores que podem controlar a playlist, e as playlists que eles veem
  playlist_liberados: Vec<String>,
  playlist_listas: Value,
  /// id do jogador -> resumo do segredo do primeiro que entrou com ele nesta mesa (o app do mestre guarda e devolve ao reabrir)
  segredos: HashMap<String, String>,
}

/// Número finito de um campo (senão o padrão).
fn numero(o: &Map<String, Value>, k: &str, padrao: f64) -> Value {
  match o.get(k).and_then(Value::as_f64) {
    Some(n) if n.is_finite() => json!(n),
    _ => json!(padrao),
  }
}
fn texto_curto(o: &Map<String, Value>, k: &str, max: usize, padrao: &str) -> Value {
  match o.get(k).and_then(Value::as_str) {
    Some(s) if s.chars().count() <= max && !s.chars().any(char::is_control) => json!(s),
    _ => json!(padrao),
  }
}
fn booleano(o: &Map<String, Value>, k: &str, padrao: bool) -> Value {
  json!(o.get(k).and_then(Value::as_bool).unwrap_or(padrao))
}

/// O que os jogadores podem ver de uma página. Lista branca: só os campos conhecidos passam.
/// A camada do Mestre, as camadas escondidas, a miniatura e o caminho do arquivo no disco nunca saem daqui.
/// `None` se o valor não parecer uma página.
pub fn filtrar_pagina(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let id = o.get("id")?.as_str().filter(|s| id_valido(s))?;
  let camadas = o.get("camadas").and_then(Value::as_object);
  let visivel = |nome: &str| camadas.and_then(|c| c.get(nome)).and_then(|x| x.get("visivel")).and_then(Value::as_bool).unwrap_or(true);
  let (v_tokens, v_mapa, v_frente) = (visivel("tokens"), visivel("mapa"), visivel("frente"));

  let fundo = if v_mapa {
    o.get("fundo").and_then(Value::as_object).and_then(|f| {
      let fid = f.get("id")?.as_str().filter(|s| id_valido(s))?;
      let mime = f.get("mime").and_then(Value::as_str).filter(|m| mime_midia_ok(m)).unwrap_or("image/webp");
      Some(json!({
        "id": fid, "mime": mime,
        "largura": numero(f, "largura", 0.0), "altura": numero(f, "altura", 0.0),
        "x": numero(f, "x", 0.0), "y": numero(f, "y", 0.0), "escala": numero(f, "escala", 1.0),
      }))
    })
  } else {
    None
  };

  let vazio = Map::new();
  let g = o.get("grade").and_then(Value::as_object).unwrap_or(&vazio);
  let e = o.get("escala").and_then(Value::as_object).unwrap_or(&vazio);
  let obj = o.get("objetos").and_then(Value::as_object);
  // tokens: lista branca campo a campo (a ligação com a ficha de ameaça e tudo o que não é conhecido ficam de fora);
  // tokens e recortes (peças do "Separar camada") passam, cada um por uma lista branca; qualquer outro objeto fica de fora.
  let lista = |camada: &str, mostrar: bool| -> Value {
    if !mostrar {
      return json!([]);
    }
    let itens: Vec<Value> = obj
      .and_then(|x| x.get(camada))
      .and_then(Value::as_array)
      .map(|a| {
        a.iter()
          .filter_map(|i| {
            let o = i.as_object()?;
            match o.get("tipo").and_then(Value::as_str) {
              Some("token") => filtrar_token(i),
              Some("recorte") => filtrar_recorte(i),
              _ => None,
            }
          })
          .take(MAX_OBJETOS_CAMADA)
          .collect()
      })
      .unwrap_or_default();
    Value::Array(itens)
  };
  Some(json!({
    "id": id,
    "nome": texto_curto(o, "nome", 60, "Página"),
    "fundo": fundo,
    "corFundo": texto_curto(o, "corFundo", 16, "#14140f"),
    "celulaPx": numero(o, "celulaPx", 50.0),
    "colunas": numero(o, "colunas", 40.0),
    "linhas": numero(o, "linhas", 30.0),
    "grade": {
      "mostrar": booleano(g, "mostrar", true), "tipo": texto_curto(g, "tipo", 12, "quadrado"), "cor": texto_curto(g, "cor", 16, "#ffffff"),
      "opacidade": numero(g, "opacidade", 20.0), "dx": numero(g, "dx", 0.0), "dy": numero(g, "dy", 0.0),
      "encaixar": booleano(g, "encaixar", true),
    },
    "escala": { "valor": numero(e, "valor", 1.5), "unidade": texto_curto(e, "unidade", 4, "m"), "diagonal": texto_curto(e, "diagonal", 16, "tormenta20") },
    "camadas": { "tokens": { "visivel": v_tokens }, "mapa": { "visivel": v_mapa }, "frente": { "visivel": v_frente } },
    "objetos": { "tokens": lista("tokens", v_tokens), "frente": lista("frente", v_frente) },
    "luz": filtrar_luz(o.get("luz")),
    "desenhos": filtrar_desenhos_da_pagina(o.get("desenhos")),
  }))
}

/// Cor `#rgb` ... `#rrggbbaa` (3 a 8 dígitos hexadecimais).
fn cor_hex(v: &Value) -> Option<&str> {
  v.as_str().filter(|s| (4..=9).contains(&s.len()) && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit()))
}
fn coordenada(o: &Map<String, Value>, k: &str) -> Option<f64> {
  o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && n.abs() <= 1e7)
}
fn ponto_json(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  Some(json!({ "x": coordenada(o, "x")?, "y": coordenada(o, "y")? }))
}
fn estilo_desenho(v: Option<&Value>) -> Option<Value> {
  let e = v?.as_object()?;
  let traco = cor_hex(e.get("traco")?)?;
  let preenchimento = match e.get("preenchimento") {
    None | Some(Value::Null) => Value::Null,
    Some(c) => json!(cor_hex(c)?),
  };
  let espessura = e.get("espessura")?.as_f64().filter(|n| n.is_finite() && *n > 0.0 && *n <= 200.0)?;
  Some(json!({ "traco": traco, "preenchimento": preenchimento, "espessura": espessura }))
}

/// Um desenho ou texto compartilhado com só os campos conhecidos (medidas não são compartilhadas). `dono` e `autor` vêm de quem chama.
fn filtrar_desenho(v: &Value, dono: &str, autor: &str) -> Option<Value> {
  let o = v.as_object()?;
  let id = o.get("id")?.as_str().filter(|s| id_valido(s))?;
  let base = |mut m: Value| {
    m["id"] = json!(id);
    m["dono"] = json!(dono);
    m["autor"] = json!(autor);
    m
  };
  match o.get("tipo")?.as_str()? {
    "livre" => {
      let pts = o.get("pontos")?.as_array().filter(|p| !p.is_empty() && p.len() <= MAX_PONTOS_DESENHO)?;
      let pontos: Option<Vec<Value>> = pts.iter().map(ponto_json).collect();
      Some(base(json!({ "tipo": "livre", "pontos": pontos?, "estilo": estilo_desenho(o.get("estilo"))? })))
    }
    t @ ("linha" | "seta" | "retangulo" | "elipse") => Some(base(json!({ "tipo": t, "a": ponto_json(o.get("a")?)?, "b": ponto_json(o.get("b")?)?, "estilo": estilo_desenho(o.get("estilo"))? }))),
    "texto" => {
      let texto = o.get("texto")?.as_str().filter(|t| !t.is_empty() && t.chars().count() <= MAX_TEXTO_DESENHO && !t.chars().any(|c| c.is_control() && c != '\n'))?;
      let fundo = match o.get("fundo") {
        None | Some(Value::Null) => Value::Null,
        Some(c) => json!(cor_hex(c)?),
      };
      let tamanho = o.get("tamanho")?.as_f64().filter(|n| n.is_finite() && *n > 0.0 && *n <= 500.0)?;
      let fonte = o.get("fonte").and_then(Value::as_str).filter(|f| matches!(*f, "inter" | "lora" | "mono")).unwrap_or("inter");
      Some(base(json!({
        "tipo": "texto", "x": coordenada(o, "x")?, "y": coordenada(o, "y")?, "texto": texto, "cor": cor_hex(o.get("cor")?)?, "fundo": fundo,
        "fonte": fonte, "tamanho": tamanho, "negrito": booleano(o, "negrito", false), "italico": booleano(o, "italico", false),
      })))
    }
    _ => None,
  }
}

/// Os desenhos compartilhados que o mestre manda dentro da página (cada um traz o próprio dono). Inválidos e excesso ficam de fora.
fn filtrar_desenhos_da_pagina(v: Option<&Value>) -> Value {
  let itens: Vec<Value> = v
    .and_then(Value::as_array)
    .map(|a| {
      a.iter()
        .filter_map(|d| {
          let dono = d.get("dono").and_then(Value::as_str).filter(|s| id_valido(s))?;
          let autor: String = d.get("autor").and_then(Value::as_str).unwrap_or_default().chars().filter(|c| !c.is_control()).take(MAX_NOME).collect();
          filtrar_desenho(d, dono, &autor)
        })
        .take(MAX_DESENHOS_PAGINA)
        .collect()
    })
    .unwrap_or_default();
  Value::Array(itens)
}

fn inteiro_limitado(o: &Map<String, Value>, k: &str, min: i64, max: i64) -> Option<i64> {
  o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite()).map(|n| (n.round() as i64).clamp(min, max))
}

/// Categoria de tamanho (Tabela 1-21) aceita no token; qualquer outra coisa vira "medio". É só visual: o espaço ocupado é `celulas`.
fn categoria_valida(c: Option<&str>) -> &'static str {
  match c {
    Some("minusculo") => "minusculo",
    Some("pequeno") => "pequeno",
    Some("grande") => "grande",
    Some("enorme") => "enorme",
    Some("colossal") => "colossal",
    _ => "medio",
  }
}

/// Moldura feita pela pessoa (`lib/regras/molduraPropria.ts`): o app confere campo a campo antes de desenhar; aqui, o tamanho e as
/// letras (nada que feche um atributo ou abra uma marca).
fn moldura_propria(m: &str) -> bool {
  m.len() <= MAX_MOLDURA_PROPRIA && m.strip_prefix("p1:").is_some_and(|r| !r.is_empty() && r.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b';' | b',' | b'|')))
}
fn moldura_valida(v: Option<&Value>) -> Option<&str> {
  v.and_then(Value::as_str).filter(|m| MOLDURAS.contains(m) || moldura_propria(m))
}

/// As anotações são só do dono: se vierem na ficha, não são guardadas nem repassadas (nem ao mestre).
fn tirar_anotacoes(mut ficha: Value) -> Value {
  if let Some(a) = ficha.get_mut("anotacoes") {
    *a = Value::String(String::new());
  }
  ficha
}

/// O que todos veem de um personagem: só estes campos passam, o resto que o cliente mandar é descartado.
fn filtrar_resumo(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let mut r = serde_json::Map::new();
  let texto = |s: &str, max: usize| -> String { s.chars().filter(|c| *c == '\n' || !c.is_control()).take(max).collect() };
  for k in ["personagem", "classe"] {
    if let Some(s) = o.get(k).and_then(Value::as_str) {
      r.insert(k.into(), Value::String(texto(s, 300)));
    }
  }
  for k in ["nivel", "pv", "pvMax", "pvTemp", "pm", "pmMax", "pmTemp", "defesa"] {
    if let Some(n) = o.get(k).filter(|n| n.is_number()) {
      r.insert(k.into(), n.clone());
    }
  }
  if let Some(a) = o.get("condicoes").and_then(Value::as_array) {
    r.insert("condicoes".into(), json!(a.iter().filter_map(Value::as_str).filter(|s| id_valido(s)).take(MAX_CONDICOES).collect::<Vec<_>>()));
  }
  if let Some(h) = o.get("historiaResumo").and_then(Value::as_str) {
    r.insert("historiaResumo".into(), Value::String(texto(h, MAX_HISTORIA_RESUMO)));
  }
  if let Some(m) = moldura_valida(o.get("moldura")) {
    r.insert("moldura".into(), Value::String(m.into()));
  }
  Some(Value::Object(r))
}

/// Um token com só os campos conhecidos. `None` se não parecer um token.
fn filtrar_token(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  if o.get("tipo").and_then(Value::as_str) != Some("token") {
    return None;
  }
  let id = o.get("id")?.as_str().filter(|s| id_valido(s))?;
  let x = o.get("x")?.as_f64().filter(|n| n.is_finite() && n.abs() <= 1e7)?;
  let y = o.get("y")?.as_f64().filter(|n| n.is_finite() && n.abs() <= 1e7)?;
  let imagem = o.get("imagem").and_then(Value::as_object).and_then(|i| {
    let iid = i.get("id")?.as_str().filter(|s| id_valido(s))?;
    let mime = i.get("mime").and_then(Value::as_str).filter(|m| mime_midia_ok(m)).unwrap_or("image/webp");
    Some(json!({ "id": iid, "mime": mime }))
  });
  let dono = o.get("dono").and_then(Value::as_str).filter(|s| !s.is_empty() && s.chars().count() <= MAX_NOME && !s.chars().any(char::is_control));
  let barra = |k: &str| -> Value {
    let b = o.get("barras").and_then(Value::as_object).and_then(|b| b.get(k)).and_then(Value::as_object);
    match b.and_then(|b| Some((inteiro_limitado(b, "v", -10_000, 100_000)?, inteiro_limitado(b, "max", 0, 100_000)?))) {
      Some((v, max)) => json!({ "v": v, "max": max }),
      None => Value::Null,
    }
  };
  let vis = match o.get("visBarras").and_then(Value::as_str) {
    Some(s @ ("todos" | "dono" | "mestre")) => s,
    _ => "dono",
  };
  let condicoes: Vec<&str> = o
    .get("condicoes")
    .and_then(Value::as_array)
    .map(|a| a.iter().filter_map(Value::as_str).filter(|s| id_valido(s)).take(MAX_CONDICOES).collect())
    .unwrap_or_default();
  let cor = o.get("cor").and_then(Value::as_str).filter(|c| c.len() == 7 && c.starts_with('#') && c[1..].chars().all(|h| h.is_ascii_hexdigit())).unwrap_or("#a9cdb0");
  let forma = if o.get("forma").and_then(Value::as_str) == Some("quadrado") { "quadrado" } else { "redondo" };
  Some(json!({
    "tipo": "token", "id": id, "x": x, "y": y,
    "nome": texto_curto(o, "nome", 60, ""),
    "mostrarNome": booleano(o, "mostrarNome", true),
    "celulas": inteiro_limitado(o, "celulas", 1, 12).unwrap_or(1),
    "categoria": categoria_valida(o.get("categoria").and_then(Value::as_str)),
    "forma": forma, "cor": cor,
    // no token, "nenhuma" é o mestre tirando a moldura que o dono escolheu
    "moldura": moldura_valida(o.get("moldura")).or_else(|| o.get("moldura").and_then(Value::as_str).filter(|m| *m == "nenhuma")),
    "rot": numero(o, "rot", 0.0),
    "imagem": imagem,
    "dono": dono,
    "barras": { "pv": barra("pv"), "pm": barra("pm") },
    "visBarras": vis,
    "condicoes": condicoes,
    "livre": booleano(o, "livre", false),
    "travado": booleano(o, "travado", false),
    "caido": booleano(o, "caido", false),
    "alcanceVisao": o.get("alcanceVisao").and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).map(|n| n.min(200.0)),
    // Parte B: visão no escuro e na penumbra (quadrados); 0 e ausente = não tem. `notas` do token nunca passa por aqui.
    "visaoEscuro": o.get("visaoEscuro").and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).map(|n| n.min(200.0)),
    "visaoPenumbra": o.get("visaoPenumbra").and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).map(|n| n.min(200.0)),
  }))
}

/// Um recorte (imagem ou peça do "Separar camada") com só os campos conhecidos. `None` se não parecer um recorte ou se o mestre o escondeu.
fn filtrar_recorte(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  if o.get("tipo").and_then(Value::as_str) != Some("recorte") || o.get("oculto").and_then(Value::as_bool) == Some(true) {
    return None;
  }
  let id = o.get("id")?.as_str().filter(|s| id_valido(s))?;
  let coord = |k: &str| o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && n.abs() <= 1e7);
  let tam = |k: &str| o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0 && *n <= 1e6);
  let (x, y, largura, altura) = (coord("x")?, coord("y")?, tam("largura")?, tam("altura")?);
  let imagem = o.get("imagem").and_then(Value::as_object).and_then(|i| {
    let iid = i.get("id")?.as_str().filter(|s| id_valido(s))?;
    let mime = i.get("mime").and_then(Value::as_str).filter(|m| mime_midia_ok(m)).unwrap_or("image/png");
    Some(json!({ "id": iid, "mime": mime }))
  })?;
  // o nome é o do arquivo e não aparece para o jogador: não sai
  let mut r = json!({
    "tipo": "recorte", "id": id, "x": x, "y": y, "largura": largura, "altura": altura,
    "grupo": texto_curto(o, "grupo", 40, ""), "imagem": imagem,
  });
  let numero_de = |k: &str| o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite());
  if let Some(g) = numero_de("rot").map(|n| n.round().rem_euclid(360.0)).filter(|n| *n != 0.0) {
    r["rot"] = json!(g);
  }
  if let Some(a) = numero_de("opacidade").map(|n| n.clamp(0.1, 1.0)).filter(|n| *n < 1.0) {
    r["opacidade"] = json!(a);
  }
  if o.get("espelho").and_then(Value::as_bool) == Some(true) {
    r["espelho"] = json!(true);
  }
  Some(r)
}

/// O que UM jogador vê da página: sem `dono` e `visBarras` (o servidor decide); as barras só para quem pode vê-las;
/// `meu: true` nos tokens dele e `aliado: true` nos de qualquer jogador (a mira das magias separa aliados de inimigos).
fn visao(mapa: &Value, id: &str) -> Value {
  let mut v = mapa.clone();
  if let Some(obj) = v.get_mut("objetos").and_then(Value::as_object_mut) {
    for camada in ["tokens", "frente"] {
      let Some(lista) = obj.get_mut(camada).and_then(Value::as_array_mut) else { continue };
      for t in lista.iter_mut() {
        let Some(o) = t.as_object_mut() else { continue };
        if o.get("tipo").and_then(Value::as_str) != Some("token") {
          continue;
        }
        let dono = o.remove("dono");
        let vis = o.remove("visBarras");
        let eh_dono = dono.as_ref().and_then(Value::as_str) == Some(id);
        let mostra = match vis.as_ref().and_then(Value::as_str) {
          Some("todos") => true,
          Some("dono") => eh_dono,
          _ => false,
        };
        if !mostra {
          o.remove("barras");
        }
        if eh_dono {
          o.insert("meu".into(), json!(true));
        }
        if dono.as_ref().and_then(Value::as_str).is_some_and(|d| !d.is_empty() && d != "mestre") {
          o.insert("aliado".into(), json!(true));
        }
      }
    }
  }
  v
}

fn limpar_nome(n: &str) -> String {
  let t: String = n.trim().chars().filter(|c| !c.is_control()).take(MAX_NOME).collect();
  let t = t.trim().to_string();
  if t.is_empty() { "Sem nome".to_string() } else { t }
}

/// Tipos de mídia aceitos num fundo/peça: imagens e, desde o protocolo v14, vídeo curto em loop (webm/mp4). Só letras, números e "/+.-".
fn mime_midia_ok(m: &str) -> bool {
  m.len() <= 40 && (m.starts_with("image/") || m.starts_with("video/")) && m.chars().all(|c| c.is_ascii_alphanumeric() || "/+.-".contains(c))
}

fn id_valido(id: &str) -> bool {
  !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// Valida o estado da playlist (faixa do YouTube, tocando, posição, volume) e devolve só os campos conhecidos.
fn filtrar_audio(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let f = o.get("faixa")?.as_object()?;
  let id = f.get("id")?.as_str()?;
  let video = f.get("video")?.as_str()?;
  if !id_valido(id) || video.len() != 11 || !video.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
    return None;
  }
  let nome: String = f.get("nome").and_then(Value::as_str).unwrap_or("").chars().filter(|c| !c.is_control()).take(120).collect();
  let pos = o.get("pos").and_then(Value::as_f64).unwrap_or(0.0);
  if !pos.is_finite() || !(0.0..=1e6).contains(&pos) {
    return None;
  }
  let volume = o.get("volume").and_then(Value::as_f64).unwrap_or(100.0).clamp(0.0, 100.0).round() as i64;
  Some(json!({
    "faixa": { "id": id, "nome": nome, "video": video },
    "tocando": o.get("tocando").and_then(Value::as_bool).unwrap_or(false),
    "pos": pos,
    "volume": volume,
    "repetir": o.get("repetir").and_then(Value::as_bool).unwrap_or(false),
  }))
}

// ---------- luz dinâmica (Fase 9) ----------
const MAX_PAREDES: usize = 600;
const MAX_PONTOS_PAREDE: usize = 200;
const MAX_SEGMENTOS: usize = 3000;
/// até onde um token alcança uma porta (quadrados, além do raio do próprio token)
const ALCANCE_PORTA_CELULAS: f64 = 1.5;

type Ponto = (f64, f64);
type Segmento = (Ponto, Ponto);

fn ponto_de(v: &Value) -> Option<Ponto> {
  let o = v.as_object()?;
  let c = |k: &str| o.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && n.abs() <= 1e7);
  Some((c("x")?, c("y")?))
}

/// Paredes, portas e janelas que os jogadores recebem: lista branca, com limites. Com a luz desligada não vai parede nenhuma
/// (não há o que esconder, e o servidor não entrega a planta do mestre à toa).
const MAX_FONTES: usize = 100;

fn filtrar_luz(v: Option<&Value>) -> Value {
  let o = v.and_then(Value::as_object);
  let flag = |k: &str, padrao: bool| o.and_then(|o| o.get(k)).and_then(Value::as_bool).unwrap_or(padrao);
  let ativa = flag("ativa", false);
  let versao = o.and_then(|o| inteiro_limitado(o, "nevoaVersao", 0, 1_000_000_000)).unwrap_or(0);
  let mut paredes: Vec<Value> = Vec::new();
  if ativa {
    let mut segs = 0usize;
    for w in o.and_then(|o| o.get("paredes")).and_then(Value::as_array).into_iter().flatten() {
      if paredes.len() >= MAX_PAREDES {
        break;
      }
      let Some(w) = w.as_object() else { continue };
      let Some(id) = w.get("id").and_then(Value::as_str).filter(|s| id_valido(s)) else { continue };
      let tipo = match w.get("tipo").and_then(Value::as_str) {
        Some(t @ ("parede" | "janela" | "porta")) => t,
        _ => continue,
      };
      let limite = if tipo == "porta" { 2 } else { MAX_PONTOS_PAREDE };
      let pontos: Vec<Ponto> = w.get("pontos").and_then(Value::as_array).map(|a| a.iter().filter_map(ponto_de).take(limite).collect()).unwrap_or_default();
      if pontos.len() < 2 || paredes.iter().any(|p| p.get("id").and_then(Value::as_str) == Some(id)) {
        continue;
      }
      let fechada = tipo != "porta" && pontos.len() > 2 && w.get("fechada").and_then(Value::as_bool) == Some(true);
      let n = pontos.len() - 1 + usize::from(fechada);
      if segs + n > MAX_SEGMENTOS {
        continue;
      }
      segs += n;
      let mut p = json!({ "id": id, "tipo": tipo, "pontos": pontos.iter().map(|(x, y)| json!({ "x": x, "y": y })).collect::<Vec<_>>() });
      if fechada {
        p["fechada"] = json!(true);
      }
      if tipo == "porta" {
        p["aberta"] = json!(w.get("aberta").and_then(Value::as_bool) == Some(true));
        if w.get("trancada").and_then(Value::as_bool) == Some(true) {
          p["trancada"] = json!(true);
        }
      }
      paredes.push(p);
    }
  }
  // Parte B: luz ambiente e fontes de luz (só com a luz dinâmica ligada; desligada não há o que calcular)
  let ambiente = match o.and_then(|o| o.get("ambiente")).and_then(Value::as_str) {
    Some(a @ ("penumbra" | "escuro")) if ativa => a,
    _ => "claro",
  };
  let mut fontes: Vec<Value> = Vec::new();
  if ativa {
    for f in o.and_then(|o| o.get("fontes")).and_then(Value::as_array).into_iter().flatten() {
      if fontes.len() >= MAX_FONTES {
        break;
      }
      let Some(f) = f.as_object() else { continue };
      let Some(id) = f.get("id").and_then(Value::as_str).filter(|s| id_valido(s)) else { continue };
      let tipo = match f.get("tipo").and_then(Value::as_str) {
        Some(t @ ("tocha" | "lampiao" | "luz" | "personalizada")) => t,
        _ => continue,
      };
      let Some(p) = ponto_de(&json!({ "x": f.get("x"), "y": f.get("y") })) else { continue };
      if fontes.iter().any(|x| x.get("id").and_then(Value::as_str) == Some(id)) {
        continue;
      }
      let raio = |k: &str, padrao: f64| f.get(k).and_then(Value::as_f64).filter(|n| n.is_finite()).map(|n| n.clamp(0.0, 100.0)).unwrap_or(padrao);
      let mut j = json!({ "id": id, "tipo": tipo, "x": p.0, "y": p.1, "plena": raio("plena", 4.0), "penumbra": raio("penumbra", 2.0) });
      if let Some(t) = f.get("tokenId").and_then(Value::as_str).filter(|s| id_valido(s)) {
        j["tokenId"] = json!(t);
      }
      if f.get("apagada").and_then(Value::as_bool) == Some(true) {
        j["apagada"] = json!(true);
      }
      fontes.push(j);
    }
  }
  json!({ "ativa": ativa, "ambiente": ambiente, "fontes": fontes, "paredes": paredes, "jogadoresAbremPortas": flag("jogadoresAbremPortas", true), "nevoaVersao": versao, "nevoa": filtrar_nevoa(o.and_then(|o| o.get("nevoa"))) })
}

// ---------- névoa manual (Y10, protocolo v13) ----------
const MAX_TRACOS_NEVOA: usize = 500;
const MAX_PONTOS_TRACO_NEVOA: usize = 300;
const MAX_PONTOS_TOTAL_NEVOA: usize = 8000;

/// Névoa manual da página: lista branca e limites (traços, pontos por traço e total). Vale com a luz dinâmica ligada ou não.
fn filtrar_nevoa(v: Option<&Value>) -> Value {
  let o = v.and_then(Value::as_object);
  let cobertatudo = o.and_then(|o| o.get("cobertaTudo")).and_then(Value::as_bool) == Some(true);
  let mut tracos: Vec<Value> = Vec::new();
  let mut total = 0usize;
  for t in o.and_then(|o| o.get("tracos")).and_then(Value::as_array).into_iter().flatten() {
    if tracos.len() >= MAX_TRACOS_NEVOA {
      break;
    }
    let Some(t) = t.as_object() else { continue };
    let modo = match t.get("modo").and_then(Value::as_str) {
      Some(m @ ("cobrir" | "revelar")) => m,
      _ => continue,
    };
    let forma = match t.get("forma").and_then(Value::as_str) {
      Some(f @ ("pincel" | "retangulo" | "poligono")) => f,
      _ => continue,
    };
    let limite = if forma == "retangulo" { 2 } else { MAX_PONTOS_TRACO_NEVOA };
    let pontos: Vec<Ponto> = t.get("pontos").and_then(Value::as_array).map(|a| a.iter().filter_map(ponto_de).take(limite).collect()).unwrap_or_default();
    let valido = match forma {
      "retangulo" => pontos.len() == 2,
      "poligono" => pontos.len() >= 3,
      _ => !pontos.is_empty(),
    };
    if !valido || total + pontos.len() > MAX_PONTOS_TOTAL_NEVOA {
      continue;
    }
    total += pontos.len();
    let mut j = json!({ "modo": modo, "forma": forma, "pontos": pontos.iter().map(|(x, y)| json!({ "x": x, "y": y })).collect::<Vec<_>>() });
    if forma == "pincel" {
      j["raio"] = json!(t.get("raio").and_then(Value::as_f64).filter(|n| n.is_finite()).map(|n| n.clamp(2.0, 2000.0)).unwrap_or(10.0));
    }
    tracos.push(j);
  }
  json!({ "cobertaTudo": cobertatudo, "tracos": tracos })
}

fn pontos_da_parede(w: &Value) -> Vec<Ponto> {
  w.get("pontos").and_then(Value::as_array).map(|a| a.iter().filter_map(ponto_de).collect()).unwrap_or_default()
}
fn segmentos_da_parede(w: &Value) -> Vec<Segmento> {
  let p = pontos_da_parede(w);
  let mut s: Vec<Segmento> = p.windows(2).map(|j| (j[0], j[1])).collect();
  if w.get("fechada").and_then(Value::as_bool) == Some(true) && p.len() > 2 {
    s.push((p[p.len() - 1], p[0]));
  }
  s
}

/// Segmentos que barram o movimento (paredes, janelas e portas fechadas) com a luz dinâmica ligada.
fn segmentos_de_movimento(mapa: &Value) -> Vec<Segmento> {
  let Some(luz) = mapa.get("luz") else { return Vec::new() };
  if luz.get("ativa").and_then(Value::as_bool) != Some(true) {
    return Vec::new();
  }
  luz
    .get("paredes")
    .and_then(Value::as_array)
    .into_iter()
    .flatten()
    .filter(|w| match w.get("tipo").and_then(Value::as_str) {
      Some("parede" | "janela") => true,
      Some("porta") => w.get("aberta").and_then(Value::as_bool) != Some(true),
      _ => false,
    })
    .flat_map(segmentos_da_parede)
    .collect()
}

/// O caminho reto de `p` a `q` cruza (ou encosta em) algum dos segmentos?
fn caminho_cruza(p: Ponto, q: Ponto, segs: &[Segmento]) -> bool {
  let (dx, dy) = (q.0 - p.0, q.1 - p.1);
  if dx.abs() < 1e-9 && dy.abs() < 1e-9 {
    return false;
  }
  segs.iter().any(|(a, b)| {
    let (sx, sy) = (b.0 - a.0, b.1 - a.1);
    let den = dx * sy - dy * sx;
    if den.abs() < 1e-9 {
      return false;
    }
    let (ax, ay) = (a.0 - p.0, a.1 - p.1);
    let t = (ax * sy - ay * sx) / den;
    let u = (ax * dy - ay * dx) / den;
    (0.0..=1.0).contains(&t) && (0.0..=1.0).contains(&u)
  })
}

fn distancia_ponto_segmento(p: Ponto, (a, b): Segmento) -> f64 {
  let (dx, dy) = (b.0 - a.0, b.1 - a.1);
  let c = dx * dx + dy * dy;
  if c < 1e-9 {
    return (p.0 - a.0).hypot(p.1 - a.1);
  }
  let t = (((p.0 - a.0) * dx + (p.1 - a.1) * dy) / c).clamp(0.0, 1.0);
  (p.0 - (a.0 + t * dx)).hypot(p.1 - (a.1 + t * dy))
}

fn erro(motivo: &str) -> Value {
  json!({ "tipo": "erro", "motivo": motivo })
}

impl Mesa {
  pub fn new(codigo: String, chave: String) -> Self {
    Mesa {
      codigo,
      chave,
      campanha: None,
      nome_mestre: String::new(),
      sistema: SISTEMA_PADRAO.to_string(),
      livros: Vec::new(),
      acervo: None,
      avisados: HashSet::new(),
      clientes: HashMap::new(),
      historico: VecDeque::new(),
      ini: Iniciativa::default(),
      proximo_npc: 1,
      proximo_msg: 1,
      molduras: HashMap::new(),
      mapa: None,
      audio: None,
      fx: Vec::new(),
      fx_prox: 0,
      fx_jogadores: true,
      imagens: HashMap::new(),
      ordem_imagens: Vec::new(),
      envios: Vec::new(),
      playlist_liberados: Vec::new(),
      playlist_listas: Value::Array(vec![]),
      segredos: HashMap::new(),
    }
  }

  /// ids das imagens que a página dos jogadores usa (fundo e tokens visíveis): só estas são servidas aos jogadores
  fn ids_atuais(&self) -> Vec<String> {
    let Some(m) = self.mapa.as_ref() else { return vec![] };
    let mut ids: Vec<String> = Vec::new();
    if let Some(f) = m.get("fundo").and_then(|f| f.get("id")).and_then(Value::as_str) {
      ids.push(f.to_string());
    }
    for camada in ["tokens", "frente"] {
      let Some(lista) = m.get("objetos").and_then(|o| o.get(camada)).and_then(Value::as_array) else { continue };
      for t in lista {
        if let Some(i) = t.get("imagem").and_then(|i| i.get("id")).and_then(Value::as_str) {
          if !ids.iter().any(|x| x == i) {
            ids.push(i.to_string());
          }
        }
      }
    }
    ids
  }

  /// ids dos tokens que a página dos jogadores mostra (camadas Tokens e Frente já filtradas)
  fn ids_tokens_publicos(&self) -> Vec<String> {
    let Some(m) = self.mapa.as_ref() else { return vec![] };
    let mut ids = Vec::new();
    for camada in ["tokens", "frente"] {
      let Some(lista) = m.get("objetos").and_then(|o| o.get(camada)).and_then(Value::as_array) else { continue };
      ids.extend(lista.iter().filter_map(|t| t.get("id").and_then(Value::as_str)).map(String::from));
    }
    ids
  }

  /// (dono, id) dos tokens da camada Tokens da página dos jogadores
  fn donos_de_tokens(&self) -> Vec<(String, String)> {
    let lista = self.mapa.as_ref().and_then(|m| m.get("objetos")).and_then(|o| o.get("tokens")).and_then(Value::as_array);
    lista.into_iter().flatten().filter_map(|t| Some((t.get("dono")?.as_str()?.to_string(), t.get("id")?.as_str()?.to_string()))).collect()
  }

  /// Iniciativa pronta para o papel: o mestre vê tudo; o jogador só o que enxerga.
  fn ini_para(&self, papel: Papel) -> Value {
    if papel == Papel::Mestre { self.ini.json() } else { self.ini.json_publico(&self.ids_tokens_publicos(), &self.donos_de_tokens()) }
  }

  /// Envio da iniciativa: completa aos mestres, filtrada aos jogadores.
  fn enviar_iniciativa(&self) -> Vec<Saida> {
    vec![
      Saida::Enviar(Alvo::Mestres, json!({ "tipo": "iniciativa", "estado": self.ini.json() })),
      Saida::Enviar(Alvo::Jogadores, json!({ "tipo": "iniciativa", "estado": self.ini_para(Papel::Jogador) })),
    ]
  }

  fn imagem_completa(&self, id: &str) -> bool {
    self.imagens.get(id).is_some_and(ImagemBuf::completa)
  }

  fn total_imagens(&self) -> usize {
    self.imagens.values().map(|i| i.bytes).sum()
  }

  /// Descarta as imagens mais antigas (menos a do fundo atual) enquanto passar do limite.
  fn podar_imagens(&mut self) {
    while self.total_imagens() > MAX_IMAGENS_TOTAL {
      let atuais = self.ids_atuais();
      let Some(p) = self.ordem_imagens.iter().position(|i| !atuais.contains(i)) else { break };
      let id = self.ordem_imagens.remove(p);
      self.imagens.remove(&id);
    }
  }

  /// sistema de jogo da mesa (o do mestre)
  pub fn sistema(&self) -> &str {
    &self.sistema
  }

  pub fn codigo(&self) -> &str {
    &self.codigo
  }

  fn ids_de(&self, alvo: &Alvo) -> Vec<ConnId> {
    match alvo {
      Alvo::Conn(c) => vec![*c],
      Alvo::Todos => self.clientes.keys().copied().collect(),
      Alvo::Mestres => self.clientes.iter().filter(|(_, c)| c.papel == Papel::Mestre).map(|(k, _)| *k).collect(),
      Alvo::Jogadores => self.clientes.iter().filter(|(_, c)| c.papel == Papel::Jogador).map(|(k, _)| *k).collect(),
    }
  }

  /// Conexões que devem receber uma saída (o servidor de sockets usa isto).
  pub fn destinatarios(&self, alvo: &Alvo) -> Vec<ConnId> {
    self.ids_de(alvo)
  }

  fn lembrar_moldura(&mut self, conn: ConnId) {
    let Some((id, resumo)) = self.clientes.get(&conn).and_then(|c| Some((c.id.clone(), c.resumo.as_ref()?))) else { return };
    match moldura_valida(resumo.get("moldura")) {
      Some(m) => {
        let m = m.to_string();
        self.molduras.insert(id, m);
      }
      None => {
        self.molduras.remove(&id);
      }
    }
  }

  /// A página como o jogador `id` a vê, já com a moldura que cada dono escolheu (o `dono` sai na visão, a moldura fica).
  fn visao_de(&self, mapa: &Value, id: &str) -> Value {
    if self.molduras.is_empty() {
      return visao(mapa, id);
    }
    let mut v = mapa.clone();
    if let Some(obj) = v.get_mut("objetos").and_then(Value::as_object_mut) {
      for camada in ["tokens", "frente"] {
        let Some(lista) = obj.get_mut(camada).and_then(Value::as_array_mut) else { continue };
        for t in lista.iter_mut() {
          let Some(o) = t.as_object_mut() else { continue };
          if o.get("moldura").is_some_and(Value::is_string) {
            continue; // a do mestre vale mais
          }
          if let Some(m) = o.get("dono").and_then(Value::as_str).and_then(|d| self.molduras.get(d)) {
            o.insert("moldura".into(), json!(m));
          }
        }
      }
    }
    visao(&v, id)
  }

  /// A página atual de novo para todos os jogadores (mudou a moldura de alguém).
  fn paginas_aos_jogadores(&self) -> Vec<Saida> {
    let Some(p) = self.mapa.as_ref() else { return vec![] };
    self.clientes.iter().filter(|(_, c)| c.papel == Papel::Jogador).map(|(k, c)| Saida::Enviar(Alvo::Conn(*k), json!({ "tipo": "mapa", "pagina": self.visao_de(p, &c.id) }))).collect()
  }

  fn presenca(&self) -> Value {
    let mut lista: Vec<&Cliente> = self.clientes.values().collect();
    lista.sort_by(|a, b| (a.papel != Papel::Mestre, &a.nome, &a.id).cmp(&(b.papel != Papel::Mestre, &b.nome, &b.id)));
    Value::Array(
      lista
        .into_iter()
        .map(|c| json!({ "id": c.id, "nome": c.nome, "papel": c.papel.texto(), "resumo": c.resumo, "retrato": c.retrato, "avatar": c.avatar }))
        .collect(),
    )
  }

  /// A mensagem como `papel` pode vê-la: o cartão de combate perde o `segredo` para os jogadores.
  fn envelope(r: &Registro, papel: Papel) -> Value {
    let mensagem = if papel == Papel::Mestre { r.mensagem.clone() } else { combate::publica(&r.mensagem, r.revelar) };
    json!({ "tipo": "mensagem", "mensagem": mensagem, "destino": r.destino.texto(), "deId": r.de_id, "para": r.para })
  }

  fn guardar(&mut self, r: Registro) {
    self.historico.push_back(r);
    while self.historico.len() > MAX_HISTORICO {
      self.historico.pop_front();
    }
  }

  fn aviso(&mut self, texto: String, agora: u64) -> Saida {
    self.proximo_msg += 1;
    let r = Registro {
      de_id: String::new(),
      de_mestre: false,
      destino: Destino::Todos,
      para: None,
      mensagem: json!({ "id": format!("s{agora}-{}", self.proximo_msg), "quando": agora, "autor": "", "tipo": "sistema", "texto": texto }),
      revelar: false,
    };
    let env = Self::envelope(&r, Papel::Jogador);
    self.guardar(r);
    Saida::Enviar(Alvo::Todos, env)
  }

  /// Histórico que `id` pode ver (privadas só do próprio e do mestre).
  fn historico_para(&self, id: &str, papel: Papel) -> Vec<Value> {
    self
      .historico
      .iter()
      .filter(|r| match r.destino {
        Destino::Secreto => r.de_id == id && r.de_mestre == (papel == Papel::Mestre),
        d => d == Destino::Todos || papel == Papel::Mestre || r.de_id == id || (d == Destino::Jogador && r.para.as_deref() == Some(id)),
      })
      .map(|r| Self::envelope(r, papel))
      .collect()
  }

  pub fn entrar(&mut self, conn: ConnId, e: Entrar, agora: u64) -> Result<Vec<Saida>, Recusa> {
    if e.papel == Papel::Mestre {
      if e.chave.as_deref() != Some(self.chave.as_str()) {
        return Err(Recusa::Chave);
      }
    } else if e.codigo != self.codigo {
      return Err(Recusa::Codigo);
    }
    if e.v != VERSAO {
      return Err(Recusa::Versao);
    }
    if !id_valido(&e.cliente_id) {
      return Err(Recusa::Identidade);
    }
    let sistema = e.sistema.as_deref().filter(|s| id_valido(s)).unwrap_or(SISTEMA_PADRAO).to_string();
    if e.papel == Papel::Jogador && sistema != self.sistema {
      return Err(Recusa::Sistema);
    }
    // o id aparece na presença: a mesa liga cada id ao segredo de quem entrou primeiro com ele, e outro computador não entra
    // (o mestre entra pela chave e pode esquecer a ligação)
    let segredo = e.segredo.as_ref().filter(|s| id_valido(s)).map(|s| partilha::resumo_de(s));
    let mut ligado_agora = false;
    if e.papel == Papel::Jogador {
      match (self.segredos.get(&e.cliente_id), &segredo) {
        (Some(guardado), s) if s.as_ref() != Some(guardado) => return Err(Recusa::Identidade),
        (None, Some(s)) => {
          self.segredos.insert(e.cliente_id.clone(), s.clone());
          ligado_agora = true;
        }
        _ => {}
      }
    }
    let mut saidas = Vec::new();
    // o mestre traz as ligações guardadas desta mesa: elas valem, e quem tinha entrado no lugar de outra pessoa sai
    if e.papel == Papel::Mestre {
      saidas.extend(self.receber_identidades(e.identidades.as_ref()));
    }
    // mesma identidade já conectada (reconexão): a conexão antiga cai
    let antigas: Vec<ConnId> = self.clientes.iter().filter(|(_, c)| c.id == e.cliente_id).map(|(k, _)| *k).collect();
    for a in antigas {
      self.clientes.remove(&a);
      saidas.push(Saida::Fechar(a));
    }
    let nome = limpar_nome(&e.nome);
    let avatar = e.avatar.filter(|r| r.len() <= MAX_AVATAR && r.starts_with("data:image/"));
    if e.papel == Papel::Mestre {
      self.sistema = sistema;
      self.nome_mestre = nome.clone();
      if self.definir_livros(livros::filtrar_livros(e.livros.as_ref())) {
        saidas.push(Saida::Enviar(Alvo::Jogadores, json!({ "tipo": "livros", "lista": self.livros })));
      }
      self.campanha = e.campanha.as_ref().and_then(|c| {
        let id = c.get("id").and_then(Value::as_str).filter(|s| id_valido(s))?;
        let n = c.get("nome").and_then(Value::as_str).map(limpar_nome).unwrap_or_default();
        Some((id.to_string(), n))
      });
    }
    let retrato = e.retrato.filter(|r| r.len() <= MAX_RETRATO && r.starts_with("data:image/"));
    let resumo = e.resumo.as_ref().and_then(filtrar_resumo);
    let ficha = if e.papel == Papel::Jogador { e.ficha.filter(Value::is_object).map(tirar_anotacoes) } else { None };
    let reentrada = self.ini.entradas.iter().any(|x| x.dono.as_deref() == Some(e.cliente_id.as_str()));
    self.clientes.insert(
      conn,
      Cliente { id: e.cliente_id.clone(), nome: nome.clone(), papel: e.papel, resumo, ficha, retrato, foto: None, avatar, ultimo_ping: 0, fx_recentes: Vec::new(), segredo: segredo.clone(), livros: livros::filtrar_livros(e.livros.as_ref()) },
    );

    self.lembrar_moldura(conn);
    let mut estado = json!({
      "chat": self.historico_para(&e.cliente_id, e.papel),
      "presenca": self.presenca(),
      "iniciativa": self.ini_para(e.papel),
      "fx": self.fx_para(e.papel),
      "fxJogadores": self.fx_jogadores,
    });
    if !self.livros.is_empty() {
      estado["livros"] = json!(self.livros);
    }
    // quem entra no meio da sessão já recebe a página atual dos jogadores (só o público dela)
    if e.papel == Papel::Jogador {
      estado["mapa"] = self.mapa.as_ref().map(|m| self.visao_de(m, &e.cliente_id)).unwrap_or(Value::Null);
    }
    if e.papel == Papel::Jogador {
      estado["audio"] = self.audio.clone().unwrap_or(Value::Null);
      estado["envios"] = self.envios_de(&e.cliente_id);
      let pode = self.playlist_pode(&e.cliente_id);
      estado["playlistPode"] = json!(pode);
      if pode {
        estado["playlistListas"] = self.playlist_listas.clone();
      }
    }
    if e.papel == Papel::Mestre {
      let mut fichas = Map::new();
      for c in self.clientes.values() {
        if let Some(f) = &c.ficha {
          fichas.insert(c.id.clone(), f.clone());
        }
      }
      estado["fichas"] = Value::Object(fichas);
      estado["identidades"] = json!(self.segredos);
    }
    saidas.push(Saida::Enviar(
      Alvo::Conn(conn),
      json!({ "tipo": "bemvindo", "v": VERSAO, "recursos": RECURSOS, "id": e.cliente_id, "papel": e.papel.texto(), "campanha": self.campanha.as_ref().map(|(id, n)| json!({ "id": id, "nome": n, "mestre": self.nome_mestre })), "estado": estado }),
    ));
    for c in self.clientes.values() {
      if let Some(f) = &c.foto {
        saidas.push(Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "fotoToken", "id": c.id, "dados": f })));
      }
    }
    saidas.push(Saida::Enviar(Alvo::Todos, json!({ "tipo": "presenca", "lista": self.presenca() })));
    if ligado_agora {
      saidas.push(Saida::Enviar(Alvo::Mestres, json!({ "tipo": "identidade", "id": e.cliente_id, "resumo": segredo })));
    }
    if e.papel == Papel::Jogador {
      // o mestre recebe a ficha completa de quem entrou
      if let Some(f) = self.clientes.get(&conn).and_then(|c| c.ficha.clone()) {
        saidas.push(Saida::Enviar(Alvo::Mestres, json!({ "tipo": "fichaJogador", "jogadorId": e.cliente_id, "ficha": f })));
      }
    }
    if !reentrada {
      let txt = if e.papel == Papel::Mestre { format!("{nome} abriu a mesa.") } else { format!("{nome} entrou na mesa.") };
      saidas.push(self.aviso(txt, agora));
    }
    // quem não tem um livro da mesa (quando o mestre volta com outros livros, todos são conferidos de novo)
    let conferir: Vec<ConnId> = if e.papel == Papel::Jogador { vec![conn] } else { self.clientes.keys().copied().collect() };
    for c in conferir {
      saidas.extend(self.avisar_livros(c, agora));
    }
    Ok(saidas)
  }

  pub fn sair(&mut self, conn: ConnId, agora: u64) -> Vec<Saida> {
    let Some(c) = self.clientes.remove(&conn) else { return vec![] };
    let mut v = vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "presenca", "lista": self.presenca() }))];
    v.push(self.aviso(format!("{} saiu da mesa.", c.nome), agora));
    v.extend(self.parar_fx_onde(|f| f.de == c.id));
    v
  }

  /// Aviso aos conectados de que a mesa vai fechar.
  pub fn fechar(&self) -> Vec<Saida> {
    vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "mesaFechada" }))]
  }

  pub fn tratar(&mut self, conn: ConnId, entrada: Entrada, _agora: u64) -> Vec<Saida> {
    let Some(papel) = self.clientes.get(&conn).map(|c| c.papel) else { return vec![] };
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    match entrada {
      Entrada::Entrar(_) => vec![], // já entrou
      Entrada::Ping => responder(json!({ "tipo": "pong" })),
      Entrada::Mensagem { mensagem, destino, para } => {
        let ok = mensagem.as_object().is_some_and(|o| {
          o.get("id").and_then(Value::as_str).is_some_and(|s| !s.is_empty() && s.len() <= 64 && !s.starts_with("acao-"))
            && o.get("autor").and_then(Value::as_str).is_some_and(|s| s.chars().count() <= 80)
            && o.get("tipo").and_then(Value::as_str).is_some_and(|t| matches!(t, "texto" | "rolagem" | "ataque"))
        });
        if !ok {
          return responder(erro("mensagem_invalida"));
        }
        // "Secreta" vale pelo que a mensagem diz: com outro destino também ninguém além de quem enviou a recebe
        let destino = if mensagem.get("visibilidade").and_then(Value::as_str) == Some("secreto") { Destino::Secreto } else { destino };
        // sussurro a um jogador: só o mestre pode, e o jogador precisa estar conectado
        let alvo_conn = if destino == Destino::Jogador {
          if papel != Papel::Mestre {
            return responder(erro("sem_permissao"));
          }
          let achado = para.as_deref().and_then(|p| self.clientes.iter().find(|(_, c)| c.id == p && c.papel == Papel::Jogador).map(|(k, _)| *k));
          match achado {
            Some(k) => Some(k),
            None => return responder(erro("jogador_ausente")),
          }
        } else {
          None
        };
        let para = if destino == Destino::Jogador { para } else { None };
        let de_id = self.clientes[&conn].id.clone();
        let r = Registro { de_id, de_mestre: papel == Papel::Mestre, destino, para, mensagem, revelar: false };
        let env = Self::envelope(&r, papel);
        self.guardar(r);
        match destino {
          Destino::Todos => vec![Saida::Enviar(Alvo::Todos, env)],
          Destino::Secreto => vec![Saida::Enviar(Alvo::Conn(conn), env)],
          Destino::Jogador => vec![Saida::Enviar(Alvo::Mestres, env.clone()), Saida::Enviar(Alvo::Conn(alvo_conn.unwrap()), env)],
          Destino::Mestre => {
            let mut v = vec![Saida::Enviar(Alvo::Mestres, env.clone())];
            if papel != Papel::Mestre {
              v.push(Saida::Enviar(Alvo::Conn(conn), env));
            }
            v
          }
        }
      }
      Entrada::Ficha { ficha, resumo, retrato } => {
        if papel != Papel::Jogador || !ficha.is_object() || !resumo.is_object() {
          return responder(erro("ficha_invalida"));
        }
        let ficha = tirar_anotacoes(ficha);
        let moldura = |m: &Mesa| m.clientes[&conn].resumo.as_ref().and_then(|r| r.get("moldura")).cloned();
        let antes = moldura(self);
        let id = {
          let c = self.clientes.get_mut(&conn).unwrap();
          c.ficha = Some(ficha.clone());
          c.resumo = filtrar_resumo(&resumo);
          if let Some(r) = retrato.filter(|r| r.len() <= MAX_RETRATO && r.starts_with("data:image/")) {
            c.retrato = Some(r);
          }
          c.id.clone()
        };
        self.lembrar_moldura(conn);
        let mut saidas = vec![
          Saida::Enviar(Alvo::Todos, json!({ "tipo": "presenca", "lista": self.presenca() })),
          Saida::Enviar(Alvo::Mestres, json!({ "tipo": "fichaJogador", "jogadorId": id, "ficha": ficha })),
        ];
        if moldura(self) != antes {
          saidas.extend(self.paginas_aos_jogadores());
        }
        saidas
      }
      Entrada::FotoToken { dados } => {
        if papel != Papel::Jogador || dados.as_deref().is_some_and(|d| !foto_valida(d)) {
          return responder(erro("imagem_invalida"));
        }
        let c = self.clientes.get_mut(&conn).unwrap();
        if c.foto == dados {
          return vec![];
        }
        c.foto = dados.clone();
        vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "fotoToken", "id": c.id, "dados": dados }))]
      }
      Entrada::AlterarPontos { jogador_id, pv, pv_temp, pm, pm_temp, condicoes, livro_a_risca } => {
        if papel != Papel::Mestre {
          return responder(erro("sem_permissao"));
        }
        let numeros = [pv, pv_temp, pm, pm_temp];
        if numeros.iter().flatten().any(|n| !(PONTOS_MIN..=PONTOS_MAX).contains(n)) {
          return responder(erro("valor_invalido"));
        }
        if let Some(c) = &condicoes {
          if c.len() > 64 || c.iter().any(|s| s.is_empty() || s.len() > 64) {
            return responder(erro("valor_invalido"));
          }
        }
        let Some(alvo) = self.clientes.iter().find(|(_, c)| c.id == jogador_id && c.papel == Papel::Jogador).map(|(k, _)| *k) else {
          return responder(erro("jogador_offline"));
        };
        let mut o = Map::new();
        o.insert("tipo".into(), json!("pontosAlterados"));
        for (k, v) in [("pv", pv), ("pvTemp", pv_temp), ("pm", pm), ("pmTemp", pm_temp)] {
          if let Some(n) = v {
            o.insert(k.into(), json!(n));
          }
        }
        if let Some(c) = condicoes {
          o.insert("condicoes".into(), json!(c));
        }
        if let Some(v) = livro_a_risca {
          o.insert("livroARisca".into(), json!(v));
        }
        vec![Saida::Enviar(Alvo::Conn(alvo), Value::Object(o))]
      }
      Entrada::HomebrewDecisao { jogador_id, decisoes } => {
        if papel != Papel::Mestre {
          return responder(erro("sem_permissao"));
        }
        let Some(mapa) = decisoes.as_object() else { return responder(erro("valor_invalido")) };
        let valido = !mapa.is_empty()
          && mapa.len() <= 200
          && mapa.iter().all(|(k, v)| k.len() <= 100 && k.starts_with("hb-") && k.contains('@') && matches!(v.as_str(), Some("aprovado" | "recusado")));
        if !valido {
          return responder(erro("valor_invalido"));
        }
        let Some(alvo) = self.clientes.iter().find(|(_, c)| c.id == jogador_id && c.papel == Papel::Jogador).map(|(k, _)| *k) else {
          return responder(erro("jogador_offline"));
        };
        vec![Saida::Enviar(Alvo::Conn(alvo), json!({ "tipo": "homebrewDecisao", "decisoes": decisoes }))]
      }
      Entrada::Ataque { id, pagina, alvo, atacante_token, ataque } => self.ataque(conn, papel, id, pagina, alvo, atacante_token, ataque),
      Entrada::Magia { id, pagina, magia, escolhas, alvos, ponto, atacante_token, esoterico, catalisador, item } => {
        self.magia(conn, papel, id, pagina, magia, escolhas, alvos, ponto, atacante_token, magia::Componentes { esoterico, catalisador, item })
      }
      Entrada::DanoJogador { jogador_id, dano } => self.dano_jogador(conn, papel, &jogador_id, &dano),
      Entrada::DanoDesfazer { jogador_id, id } => self.dano_desfazer(conn, papel, &jogador_id, &id),
      Entrada::DanoResposta { id, valor, ajustado, desfeito, condicoes } => self.dano_resposta(conn, papel, &id, valor, ajustado, desfeito, condicoes),
      Entrada::Cartao { mensagem, mostrar_alvo } => self.cartao(conn, papel, &mensagem, mostrar_alvo),
      Entrada::Iniciativa { acao, valor, nome, id, token, bonus, estado } => {
        if matches!(acao, AcaoIni::Restaurar) { self.restaurar_iniciativa(conn, papel, estado) } else { self.iniciativa(conn, papel, acao, valor, nome, id, token, bonus) }
      }
      Entrada::Mapa { pagina } => self.definir_mapa(conn, papel, pagina),
      Entrada::ImagemParte { id, mime, n, total, dados } => self.receber_parte(conn, papel, id, mime, n, total, dados),
      Entrada::PedirImagem { id } => self.pedir_imagem(conn, papel, &id),
      Entrada::Livros { livros } => self.trocar_livros(conn, papel, &livros, _agora),
      Entrada::MoverTokens { pagina, movimentos } => self.mover_tokens(conn, papel, &pagina, movimentos),
      Entrada::ColocarToken { pagina, x, y, celulas, categoria } => self.colocar_token(conn, papel, &pagina, x, y, celulas, categoria),
      Entrada::AlternarPorta { pagina, id } => self.alternar_porta(conn, papel, &pagina, &id),
      Entrada::Desenhos { pagina, acao, desenhos, ids } => self.desenhos(conn, papel, &pagina, acao, desenhos, ids),
      Entrada::Audio { estado } => self.definir_audio(papel, conn, estado),
      Entrada::Fx { pagina, efeito, x, y, x2, y2, ajustes } => self.lancar_fx(conn, papel, pagina, efeito, x, y, x2, y2, ajustes, _agora),
      Entrada::FxParar { id } => self.parar_fx(conn, papel, id),
      Entrada::FxConfig { jogadores } => self.configurar_fx(conn, papel, jogadores),
      Entrada::EnvioParte { id, nome, mime, para, n, total, dados } => self.receber_envio(conn, papel, id, nome, mime, para, n, total, dados),
      Entrada::EnvioApagar { id } => self.apagar_envio(conn, papel, &id),
      Entrada::PedirEnvio { id } => self.pedir_envio(conn, papel, &id),
      Entrada::EsquecerIdentidade { id } => {
        if papel != Papel::Mestre {
          return responder(erro("sem_permissao"));
        }
        self.segredos.remove(&id);
        vec![]
      }
      Entrada::PlaylistLiberar { ids } => self.liberar_playlist(conn, papel, ids),
      Entrada::PlaylistPublicar { listas } => self.publicar_playlists(conn, papel, &listas),
      Entrada::PlaylistComando { comando } => self.comando_playlist(conn, papel, &comando),
      Entrada::PingMapa { pagina, x, y, puxar } => self.ping(conn, papel, pagina, x, y, puxar.unwrap_or(false), _agora),
    }
  }

  /// Desenhos compartilhados. Quem cria vira o dono (o servidor ignora o `dono` que vier); só o dono ou o mestre muda e apaga.
  /// Tudo o que for aceito vai a todos (inclusive a quem mandou) com o `deId` de quem fez.
  fn desenhos(&mut self, conn: ConnId, papel: Papel, pagina: &str, acao: AcaoDesenho, desenhos: Option<Vec<Value>>, ids: Option<Vec<String>>) -> Vec<Saida> {
    let (meu_id, meu_nome) = {
      let c = &self.clientes[&conn];
      (c.id.clone(), c.nome.clone())
    };
    let falha = |motivo: &str| vec![Saida::Enviar(Alvo::Conn(conn), erro(motivo))];
    let eh_mestre = papel == Papel::Mestre;
    let dono_novo = if eh_mestre { "mestre".to_string() } else { meu_id.clone() };
    match self.mapa.as_ref() {
      Some(m) if m.get("id").and_then(Value::as_str) == Some(pagina) => {}
      _ => return falha("pagina_invalida"),
    }
    let mut lista: Vec<Value> = self.mapa.as_ref().and_then(|m| m.get("desenhos")).and_then(Value::as_array).cloned().unwrap_or_default();
    let dono_de = |d: &Value| d.get("dono").and_then(Value::as_str).unwrap_or_default().to_string();
    let id_de = |d: &Value| d.get("id").and_then(Value::as_str).unwrap_or_default().to_string();
    let pode = |d: &Value| eh_mestre || dono_de(d) == dono_novo;
    let mut erros: Vec<Saida> = Vec::new();
    let evento;
    match acao {
      AcaoDesenho::Novo | AcaoDesenho::Mudar => {
        let ds = desenhos.unwrap_or_default();
        if ds.is_empty() || ds.len() > MAX_DESENHOS_MSG {
          return falha("desenho_invalido");
        }
        let mut aceitos: Vec<Value> = Vec::new();
        for d in &ds {
          let Some(id) = d.get("id").and_then(Value::as_str).filter(|s| id_valido(s)) else { return falha("desenho_invalido") };
          let existente = lista.iter().position(|x| id_de(x) == id);
          if acao == AcaoDesenho::Novo {
            let autor: String = meu_nome.chars().take(MAX_NOME).collect();
            let Some(novo) = filtrar_desenho(d, &dono_novo, &autor) else { return falha("desenho_invalido") };
            match existente {
              Some(i) if !pode(&lista[i]) => {
                erros.extend(falha("desenho_alheio"));
                continue;
              }
              Some(i) => {
                let (dono, autor) = (dono_de(&lista[i]), lista[i].get("autor").and_then(Value::as_str).unwrap_or_default().to_string());
                let Some(novo) = filtrar_desenho(d, &dono, &autor) else { return falha("desenho_invalido") };
                lista[i] = novo.clone();
                aceitos.push(novo);
              }
              None => {
                let do_dono = lista.iter().filter(|x| dono_de(x) == dono_novo).count() + aceitos.iter().filter(|x| dono_de(x) == dono_novo).count();
                if lista.len() + aceitos.len() >= MAX_DESENHOS_PAGINA || do_dono >= MAX_DESENHOS_DONO {
                  erros.extend(falha("desenho_limite"));
                  break;
                }
                aceitos.push(novo);
              }
            }
          } else {
            let Some(i) = existente else { continue }; // já foi apagado por outra pessoa
            if !pode(&lista[i]) {
              erros.extend(falha("desenho_alheio"));
              continue;
            }
            let (dono, autor) = (dono_de(&lista[i]), lista[i].get("autor").and_then(Value::as_str).unwrap_or_default().to_string());
            let Some(novo) = filtrar_desenho(d, &dono, &autor) else { return falha("desenho_invalido") };
            lista[i] = novo.clone();
            aceitos.push(novo);
          }
        }
        if acao == AcaoDesenho::Novo {
          // os novos de verdade entram no fim (os que já existiam foram trocados no lugar)
          let novos: Vec<Value> = aceitos.iter().filter(|n| !lista.iter().any(|x| id_de(x) == id_de(n))).cloned().collect();
          lista.extend(novos);
        }
        if aceitos.is_empty() {
          return erros;
        }
        evento = json!({ "tipo": "desenhos", "pagina": pagina, "acao": if acao == AcaoDesenho::Novo { "novo" } else { "mudar" }, "desenhos": aceitos, "deId": meu_id });
      }
      AcaoDesenho::Apagar => {
        let alvo = ids.unwrap_or_default();
        if alvo.is_empty() || alvo.len() > MAX_IDS_APAGAR {
          return falha("desenho_invalido");
        }
        let mut apagados: Vec<String> = Vec::new();
        for id in &alvo {
          let Some(i) = lista.iter().position(|x| id_de(x) == *id) else { continue };
          if !pode(&lista[i]) {
            erros.extend(falha("desenho_alheio"));
            continue;
          }
          lista.remove(i);
          apagados.push(id.clone());
        }
        if apagados.is_empty() {
          return erros;
        }
        evento = json!({ "tipo": "desenhos", "pagina": pagina, "acao": "apagar", "ids": apagados, "deId": meu_id });
      }
    }
    if let Some(m) = self.mapa.as_mut() {
      m["desenhos"] = Value::Array(lista);
    }
    let mut saidas = vec![Saida::Enviar(Alvo::Todos, evento)];
    saidas.extend(erros);
    saidas
  }

  fn definir_audio(&mut self, papel: Papel, conn: ConnId, estado: Option<Value>) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return vec![Saida::Enviar(Alvo::Conn(conn), erro("sem_permissao"))];
    }
    let novo = match estado {
      None | Some(Value::Null) => None,
      Some(v) => match filtrar_audio(&v) {
        Some(a) => Some(a),
        None => return vec![Saida::Enviar(Alvo::Conn(conn), erro("audio_invalido"))],
      },
    };
    self.audio = novo.clone();
    vec![Saida::Enviar(Alvo::Jogadores, json!({ "tipo": "audio", "estado": novo.unwrap_or(Value::Null) }))]
  }

  fn definir_mapa(&mut self, conn: ConnId, papel: Papel, pagina: Option<Value>) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    if papel != Papel::Mestre {
      return responder(erro("sem_permissao"));
    }
    let nova = match pagina {
      None | Some(Value::Null) => None,
      Some(v) => match filtrar_pagina(&v) {
        Some(p) => Some(p),
        None => return responder(erro("pagina_invalida")),
      },
    };
    // os desenhos compartilhados da página que já está no ar são do servidor (jogadores desenham a qualquer hora): o mestre só os traz ao trocar de página
    let mut nova = nova;
    if let (Some(n), Some(atual)) = (nova.as_mut(), self.mapa.as_ref()) {
      if n.get("id") == atual.get("id") {
        n["desenhos"] = atual.get("desenhos").cloned().unwrap_or_else(|| json!([]));
      }
    }
    // trocar a página dos jogadores apaga os efeitos contínuos
    let trocou = self.mapa.as_ref().and_then(|m| m.get("id")) != nova.as_ref().and_then(|m| m.get("id"));
    let parados = if trocou { self.parar_fx_onde(|_| true) } else { vec![] };
    self.mapa = nova.clone();
    // cada jogador recebe a página do ponto de vista dele (as barras dependem de quem é o dono)
    let mut saidas: Vec<Saida> = self
      .clientes
      .iter()
      .filter(|(_, c)| c.papel == Papel::Jogador)
      .map(|(k, c)| Saida::Enviar(Alvo::Conn(*k), json!({ "tipo": "mapa", "pagina": nova.as_ref().map(|m| self.visao_de(m, &c.id)) })))
      .collect();
    // a página mudou: quem ficou oculto/visível muda também na lista de iniciativa dos jogadores
    saidas.push(Saida::Enviar(Alvo::Jogadores, json!({ "tipo": "iniciativa", "estado": self.ini_para(Papel::Jogador) })));
    saidas.extend(parados);
    for id in self.ids_atuais() {
      if !self.imagem_completa(&id) {
        saidas.push(Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "faltaImagem", "id": id })));
      }
    }
    saidas
  }

  /// Jogador move tokens seus. Tudo ou nada: se um único movimento for inválido (token que não existe na camada Tokens,
  /// de outro dono, ou fora do canvas), nada se move e o jogador recebe o erro e a página como está.
  fn mover_tokens(&mut self, conn: ConnId, papel: Papel, pagina: &str, movimentos: Vec<Movimento>) -> Vec<Saida> {
    if papel != Papel::Jogador {
      return vec![Saida::Enviar(Alvo::Conn(conn), erro("sem_permissao"))];
    }
    let meu_id = self.clientes[&conn].id.clone();
    let recusar = |m: &Mesa, motivo: &str| {
      let mut v = vec![Saida::Enviar(Alvo::Conn(conn), erro(motivo))];
      if let Some(p) = m.mapa.as_ref() {
        v.push(Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "mapa", "pagina": m.visao_de(p, &meu_id) })));
      }
      v
    };
    let Some(mapa) = self.mapa.as_ref() else { return vec![Saida::Enviar(Alvo::Conn(conn), erro("pagina_invalida"))] };
    if mapa.get("id").and_then(Value::as_str) != Some(pagina) {
      return recusar(self, "pagina_invalida");
    }
    if movimentos.is_empty() || movimentos.len() > MAX_MOVIMENTOS {
      return recusar(self, "token_invalido");
    }
    let num = |k: &str, padrao: f64| mapa.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).unwrap_or(padrao);
    let celula = num("celulaPx", 50.0);
    let (largura, altura) = (num("colunas", 40.0) * celula, num("linhas", 30.0) * celula);
    let tokens = mapa.get("objetos").and_then(|o| o.get("tokens")).and_then(Value::as_array);
    let mut vistos: Vec<&str> = Vec::new();
    for m in &movimentos {
      if !m.x.is_finite() || !m.y.is_finite() || m.x < 0.0 || m.y < 0.0 || m.x > largura || m.y > altura || vistos.contains(&m.id.as_str()) {
        return recusar(self, "token_invalido");
      }
      vistos.push(m.id.as_str());
      // só tokens da camada Tokens (a do Mestre nem existe aqui) e só os do próprio jogador
      let meu = tokens.and_then(|l| l.iter().find(|t| t.get("id").and_then(Value::as_str) == Some(m.id.as_str()) && t.get("dono").and_then(Value::as_str) == Some(meu_id.as_str())));
      let Some(meu) = meu else { return recusar(self, "token_alheio") };
      // o mestre travou o token (ou a camada Tokens): não anda para ninguém
      if meu.get("travado").and_then(Value::as_bool) == Some(true) {
        return recusar(self, "token_travado");
      }
    }
    // luz dinâmica: parede, janela e porta fechada barram o caminho reto do token (quem manda é o servidor; o cliente só avisa antes)
    let barreiras = segmentos_de_movimento(mapa);
    if !barreiras.is_empty() {
      let atual = |id: &str| tokens.and_then(|l| l.iter().find(|t| t.get("id").and_then(Value::as_str) == Some(id))).and_then(|t| Some((t.get("x")?.as_f64()?, t.get("y")?.as_f64()?)));
      if movimentos.iter().any(|m| atual(&m.id).is_some_and(|de| caminho_cruza(de, (m.x, m.y), &barreiras))) {
        return recusar(self, "bloqueado");
      }
    }
    let id_pagina = pagina.to_string();
    if let Some(lista) = self.mapa.as_mut().and_then(|m| m.get_mut("objetos")).and_then(|o| o.get_mut("tokens")).and_then(Value::as_array_mut) {
      for t in lista.iter_mut() {
        let Some(mv) = movimentos.iter().find(|m| t.get("id").and_then(Value::as_str) == Some(m.id.as_str())) else { continue };
        t["x"] = json!(mv.x);
        t["y"] = json!(mv.y);
      }
    }
    let lista: Vec<Value> = movimentos.iter().map(|m| json!({ "id": m.id, "x": m.x, "y": m.y })).collect();
    vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "tokensMovidos", "pagina": id_pagina, "movimentos": lista }))]
  }

  /// Jogador abre/fecha uma porta. Confere: luz ligada, mestre permite, porta existe e não está trancada, e um token DELE está perto.
  /// O estado novo vai a todos (`portaAlternada`); o mestre o adota na página dele.
  fn alternar_porta(&mut self, conn: ConnId, papel: Papel, pagina: &str, id: &str) -> Vec<Saida> {
    if papel != Papel::Jogador {
      return vec![Saida::Enviar(Alvo::Conn(conn), erro("sem_permissao"))];
    }
    let meu_id = self.clientes[&conn].id.clone();
    let falha = |motivo: &str| vec![Saida::Enviar(Alvo::Conn(conn), erro(motivo))];
    let Some(mapa) = self.mapa.as_ref() else { return falha("pagina_invalida") };
    if mapa.get("id").and_then(Value::as_str) != Some(pagina) {
      return falha("pagina_invalida");
    }
    let luz = mapa.get("luz");
    if luz.and_then(|l| l.get("ativa")).and_then(Value::as_bool) != Some(true) {
      return falha("porta_invalida");
    }
    if luz.and_then(|l| l.get("jogadoresAbremPortas")).and_then(Value::as_bool) == Some(false) {
      return falha("porta_proibida");
    }
    let Some(porta) = luz
      .and_then(|l| l.get("paredes"))
      .and_then(Value::as_array)
      .and_then(|a| a.iter().find(|w| w.get("id").and_then(Value::as_str) == Some(id) && w.get("tipo").and_then(Value::as_str) == Some("porta")))
    else {
      return falha("porta_invalida");
    };
    if porta.get("trancada").and_then(Value::as_bool) == Some(true) {
      return falha("porta_trancada");
    }
    let celula = mapa.get("celulaPx").and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).unwrap_or(50.0);
    let segs = segmentos_da_parede(porta);
    let perto = ["tokens", "frente"].iter().any(|c| {
      mapa.get("objetos").and_then(|o| o.get(*c)).and_then(Value::as_array).is_some_and(|l| {
        l.iter().filter(|t| t.get("dono").and_then(Value::as_str) == Some(meu_id.as_str())).any(|t| {
          let (Some(x), Some(y)) = (t.get("x").and_then(Value::as_f64), t.get("y").and_then(Value::as_f64)) else { return false };
          let raio = t.get("celulas").and_then(Value::as_f64).unwrap_or(1.0) * celula / 2.0;
          segs.iter().any(|s| distancia_ponto_segmento((x, y), *s) <= raio + ALCANCE_PORTA_CELULAS * celula)
        })
      })
    });
    if !perto {
      return falha("porta_longe");
    }
    let aberta = porta.get("aberta").and_then(Value::as_bool) != Some(true);
    if let Some(w) = self
      .mapa
      .as_mut()
      .and_then(|m| m.get_mut("luz"))
      .and_then(|l| l.get_mut("paredes"))
      .and_then(Value::as_array_mut)
      .and_then(|a| a.iter_mut().find(|w| w.get("id").and_then(Value::as_str) == Some(id)))
    {
      w["aberta"] = json!(aberta);
    }
    vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "portaAlternada", "pagina": pagina, "id": id, "aberta": aberta }))]
  }

  /// Jogador põe o token do próprio personagem no mapa. Se já tem um na camada Tokens desta página, ele é movido (não duplica).
  /// O servidor monta o token (dono = id do perfil, camada Tokens, barras do resumo); o mestre recebe `tokenCriado` e adota o token.
  #[allow(clippy::too_many_arguments)]
  fn colocar_token(&mut self, conn: ConnId, papel: Papel, pagina: &str, x: f64, y: f64, celulas: Option<f64>, categoria: Option<String>) -> Vec<Saida> {
    if papel != Papel::Jogador {
      return vec![Saida::Enviar(Alvo::Conn(conn), erro("sem_permissao"))];
    }
    let (meu_id, nome, resumo) = {
      let c = &self.clientes[&conn];
      (c.id.clone(), c.nome.clone(), c.resumo.clone())
    };
    let recusar = |m: &Mesa, motivo: &str| {
      let mut v = vec![Saida::Enviar(Alvo::Conn(conn), erro(motivo))];
      if let Some(p) = m.mapa.as_ref() {
        v.push(Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "mapa", "pagina": m.visao_de(p, &meu_id) })));
      }
      v
    };
    let Some(mapa) = self.mapa.as_ref() else { return vec![Saida::Enviar(Alvo::Conn(conn), erro("pagina_invalida"))] };
    if mapa.get("id").and_then(Value::as_str) != Some(pagina) {
      return recusar(self, "pagina_invalida");
    }
    let num = |k: &str, padrao: f64| mapa.get(k).and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0).unwrap_or(padrao);
    let celula = num("celulaPx", 50.0);
    let (largura, altura) = (num("colunas", 40.0) * celula, num("linhas", 30.0) * celula);
    if !x.is_finite() || !y.is_finite() || x < 0.0 || y < 0.0 || x > largura || y > altura {
      return recusar(self, "token_invalido");
    }
    if mapa.get("camadas").and_then(|c| c.get("tokens")).and_then(|c| c.get("visivel")).and_then(Value::as_bool) == Some(false) {
      return recusar(self, "camada_oculta");
    }
    let lista = |camada: &str| -> Vec<&Value> { mapa.get("objetos").and_then(|o| o.get(camada)).and_then(Value::as_array).map(|l| l.iter().collect()).unwrap_or_default() };
    let do_dono = |t: &&Value| t.get("dono").and_then(Value::as_str) == Some(meu_id.as_str());
    if let Some(meu) = lista("tokens").into_iter().find(do_dono) {
      // já tem token na página: soltar de novo move o existente
      let id = meu.get("id").and_then(Value::as_str).unwrap_or_default().to_string();
      return self.mover_tokens(conn, papel, pagina, vec![Movimento { id, x, y }]);
    }
    if lista("frente").iter().any(do_dono) {
      return recusar(self, "token_ja_existe");
    }
    let todos: Vec<&Value> = lista("tokens").into_iter().chain(lista("frente")).collect();
    if todos.len() >= MAX_TOKENS_PAGINA {
      return recusar(self, "limite");
    }
    let id = (1..)
      .map(|i| format!("pj-{i}"))
      .find(|c| !todos.iter().any(|t| t.get("id").and_then(Value::as_str) == Some(c.as_str())))
      .unwrap_or_else(|| "pj-0".into());
    let r = resumo.as_ref().and_then(Value::as_object);
    let personagem = r.and_then(|r| r.get("personagem")).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty() && !s.chars().any(char::is_control));
    let nome_token: String = personagem.unwrap_or(nome.as_str()).chars().take(60).collect();
    let barra = |v: &str, max: &str| -> Value {
      match r.and_then(|r| Some((inteiro_limitado(r, v, -10_000, 100_000)?, inteiro_limitado(r, max, 0, 100_000)?))) {
        Some((v, max)) => json!({ "v": v, "max": max }),
        None => Value::Null,
      }
    };
    let condicoes: Vec<&str> = r
      .and_then(|r| r.get("condicoes"))
      .and_then(Value::as_array)
      .map(|a| a.iter().filter_map(Value::as_str).filter(|s| id_valido(s)).take(MAX_CONDICOES).collect())
      .unwrap_or_default();
    let celulas = celulas.filter(|n| n.is_finite()).map(|n| n.round() as i64).unwrap_or(1).clamp(1, MAX_CELULAS_JOGADOR);
    let token = json!({
      "tipo": "token", "id": id, "x": x, "y": y, "nome": nome_token, "mostrarNome": true, "celulas": celulas, "categoria": categoria_valida(categoria.as_deref()),
      "forma": "redondo", "cor": "#a9cdb0", "rot": 0.0, "imagem": Value::Null, "dono": meu_id,
      "barras": { "pv": barra("pv", "pvMax"), "pm": barra("pm", "pmMax") }, "visBarras": "todos", "condicoes": condicoes, "livre": false,
    });
    let id_pagina = pagina.to_string();
    let Some(objetos) = self.mapa.as_mut().and_then(|m| m.get_mut("objetos")).and_then(Value::as_object_mut) else { return vec![Saida::Enviar(Alvo::Conn(conn), erro("pagina_invalida"))] };
    let Some(tokens) = objetos.entry("tokens").or_insert_with(|| json!([])).as_array_mut() else { return vec![Saida::Enviar(Alvo::Conn(conn), erro("pagina_invalida"))] };
    tokens.push(token.clone());
    let mut saidas = vec![Saida::Enviar(Alvo::Mestres, json!({ "tipo": "tokenCriado", "pagina": id_pagina, "token": token }))];
    if let Some(p) = self.mapa.as_ref() {
      for (k, c) in self.clientes.iter().filter(|(_, c)| c.papel == Papel::Jogador) {
        saidas.push(Saida::Enviar(Alvo::Conn(*k), json!({ "tipo": "mapa", "pagina": self.visao_de(p, &c.id) })));
      }
    }
    saidas
  }

  /// Ping: o mestre sempre recebe; os jogadores só se a página for a deles. `puxar` só vale vindo do mestre.
  #[allow(clippy::too_many_arguments)]
  fn ping(&mut self, conn: ConnId, papel: Papel, pagina: String, x: f64, y: f64, puxar: bool, agora: u64) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    if !id_valido(&pagina) {
      return responder(erro("pagina_invalida"));
    }
    if !x.is_finite() || !y.is_finite() || x.abs() > 1e7 || y.abs() > 1e7 {
      return responder(erro("valor_invalido"));
    }
    let c = self.clientes.get_mut(&conn).unwrap();
    if agora != 0 && c.ultimo_ping != 0 && agora.saturating_sub(c.ultimo_ping) < INTERVALO_PING_MS {
      return vec![]; // rápido demais: descarta
    }
    c.ultimo_ping = agora;
    let msg = json!({ "tipo": "pingMapa", "pagina": pagina, "x": x, "y": y, "puxar": puxar && papel == Papel::Mestre, "de": c.nome, "deId": c.id, "papel": papel.texto() });
    let na_pagina_dos_jogadores = self.mapa.as_ref().and_then(|m| m.get("id")).and_then(Value::as_str) == Some(pagina.as_str());
    let mut v = vec![Saida::Enviar(Alvo::Mestres, msg.clone())];
    if na_pagina_dos_jogadores {
      v.push(Saida::Enviar(Alvo::Jogadores, msg));
    }
    v
  }

  #[allow(clippy::too_many_arguments)]
  fn receber_parte(&mut self, conn: ConnId, papel: Papel, id: String, mime: Option<String>, n: usize, total: usize, dados: String) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    if papel != Papel::Mestre {
      return responder(erro("sem_permissao"));
    }
    if !id_valido(&id) || total == 0 || total > MAX_PARTES || n >= total || dados.len() > MAX_PARTE || dados.is_empty() {
      return responder(erro("imagem_invalida"));
    }
    let mime = mime.filter(|m| mime_midia_ok(m)).unwrap_or_else(|| "image/webp".to_string());
    if self.imagem_completa(&id) {
      return vec![]; // já está inteira (o id muda a cada imagem nova)
    }
    let refazer = self.imagens.get(&id).is_none_or(|b| b.partes.len() != total);
    if refazer {
      self.imagens.insert(id.clone(), ImagemBuf { mime, partes: vec![None; total], bytes: 0 });
      self.ordem_imagens.retain(|x| x != &id);
      self.ordem_imagens.push(id.clone());
    }
    let b = self.imagens.get_mut(&id).unwrap();
    if let Some(antiga) = b.partes[n].take() {
      b.bytes -= antiga.len();
    }
    b.bytes += dados.len();
    b.partes[n] = Some(dados);
    if b.bytes > MAX_IMAGEM_B64 {
      self.imagens.remove(&id);
      self.ordem_imagens.retain(|x| x != &id);
      return responder(erro("imagem_invalida"));
    }
    let pronta = b.completa();
    self.podar_imagens();
    if pronta && self.ids_atuais().contains(&id) {
      return vec![Saida::Enviar(Alvo::Jogadores, json!({ "tipo": "imagemPronta", "id": id }))];
    }
    vec![]
  }

  /// O jogador só recebe a imagem do fundo da página em que ele está (e só se a camada Mapa estiver visível).
  fn pedir_imagem(&self, conn: ConnId, papel: Papel, id: &str) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    let permitido = papel == Papel::Mestre || self.ids_atuais().iter().any(|x| x == id);
    let Some(b) = self.imagens.get(id).filter(|b| permitido && b.completa()) else {
      return responder(erro("imagem_indisponivel"));
    };
    let total = b.partes.len();
    b.partes
      .iter()
      .enumerate()
      .map(|(n, d)| Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "imagemParte", "id": id, "mime": b.mime, "n": n, "total": total, "dados": d })))
      .collect()
  }

  #[allow(clippy::too_many_arguments)]
  fn iniciativa(&mut self, conn: ConnId, papel: Papel, acao: AcaoIni, valor: Option<i64>, nome: Option<String>, id: Option<String>, token: Option<String>, bonus: Option<i64>) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    let mestre = papel == Papel::Mestre;
    let valido = |n: i64| (-1000..=1000).contains(&n);
    let bonus = bonus.filter(|n| valido(*n)).unwrap_or(0);
    let (cid, cnome) = {
      let c = &self.clientes[&conn];
      let personagem = c.resumo.as_ref().and_then(|r| r.get("personagem")).and_then(Value::as_str).filter(|s| !s.trim().is_empty());
      (c.id.clone(), personagem.map(limpar_nome).unwrap_or_else(|| c.nome.clone()))
    };
    match acao {
      AcaoIni::Definir => {
        let Some(v) = valor.filter(|n| valido(*n)) else { return responder(erro("valor_invalido")) };
        if mestre {
          return responder(erro("sem_permissao"));
        }
        let ent_id = format!("p-{cid}");
        // o jogador rola quando o mestre pediu (ou, chegando atrasado, com o combate em andamento) e uma vez só
        if self.ini.entradas.iter().any(|e| e.id == ent_id) {
          return responder(erro("ja_rolou"));
        }
        if !self.ini.pedindo && !self.ini.ativa {
          return responder(erro("sem_pedido"));
        }
        let nome = nome.map(|n| limpar_nome(&n)).unwrap_or(cnome);
        let nova = EntradaIni { id: ent_id.clone(), nome, valor: v, dono: Some(cid), npc: false, token: None, bonus };
        if self.ini.entradas.len() >= MAX_ENTRADAS_INI {
          return responder(erro("limite"));
        }
        self.ini.mudar(|l| Iniciativa::inserir_ordenado(l, nova));
      }
      AcaoIni::Adicionar => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        let Some(v) = valor.filter(|n| valido(*n)) else { return responder(erro("valor_invalido")) };
        if self.ini.entradas.len() >= MAX_ENTRADAS_INI {
          return responder(erro("limite"));
        }
        self.proximo_npc += 1;
        let nova = EntradaIni {
          id: format!("n{}", self.proximo_npc),
          nome: limpar_nome(nome.as_deref().unwrap_or("")),
          valor: v,
          dono: None,
          npc: true,
          token: token.filter(|t| id_valido(t)),
          bonus,
        };
        self.ini.mudar(|l| Iniciativa::inserir_ordenado(l, nova));
      }
      AcaoIni::Remover => {
        // sair da ordem é decisão do mestre
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        let Some(alvo) = id else { return responder(erro("valor_invalido")) };
        let Some(pos) = self.ini.entradas.iter().position(|e| e.id == alvo) else { return vec![] };
        // saiu quem tinha a vez e era o último da ordem: a vez volta ao primeiro, já na rodada seguinte
        if self.ini.ativa && pos == self.ini.turno && pos + 1 == self.ini.entradas.len() && pos > 0 {
          self.ini.rodada += 1;
        }
        self.ini.mudar(|l| l.retain(|e| e.id != alvo));
        if self.ini.entradas.is_empty() {
          self.ini.ativa = false;
          self.ini.rodada = 0;
        }
      }
      AcaoIni::Editar => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        let Some(alvo) = id else { return responder(erro("valor_invalido")) };
        if valor.is_some_and(|n| !valido(n)) {
          return responder(erro("valor_invalido"));
        }
        self.ini.mudar(|l| {
          if let Some(p) = l.iter().position(|e| e.id == alvo) {
            let mut e = l.remove(p);
            if let Some(v) = valor {
              e.valor = v;
            }
            if let Some(n) = &nome {
              e.nome = limpar_nome(n);
            }
            Iniciativa::inserir_ordenado(l, e);
          }
        });
      }
      AcaoIni::Ordenar => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        self.ini.mudar(|l| Iniciativa::ordenar(l));
      }
      AcaoIni::Iniciar => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        if self.ini.entradas.is_empty() {
          return responder(erro("sem_participantes"));
        }
        Iniciativa::ordenar(&mut self.ini.entradas);
        self.ini.pedindo = false;
        self.ini.ativa = true;
        self.ini.turno = 0;
        self.ini.rodada = 1;
      }
      AcaoIni::Proximo => {
        if !self.ini.ativa || self.ini.entradas.is_empty() {
          return responder(erro("sem_combate"));
        }
        let Some(atual) = self.ini.entradas.get(self.ini.turno) else { return responder(erro("sem_combate")) };
        // `id` e `valor` dizem de que entrada e rodada se está passando: pedido atrasado (clique duplo) não pula ninguém
        let atrasado = id.as_deref().is_some_and(|i| i != atual.id) || valor.is_some_and(|r| r != i64::from(self.ini.rodada));
        if atrasado {
          return responder(json!({ "tipo": "iniciativa", "estado": self.ini_para(papel) }));
        }
        // o jogador só passa a própria vez
        if !mestre && (atual.dono.as_deref() != Some(cid.as_str()) || id.is_none() || valor.is_none()) {
          return responder(erro("fora_da_vez"));
        }
        self.ini.turno += 1;
        if self.ini.turno >= self.ini.entradas.len() {
          self.ini.turno = 0;
          self.ini.rodada += 1;
        }
      }
      AcaoIni::Pedir => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        if self.ini.ativa {
          return responder(erro("combate_ativo"));
        }
        // nova rodada de pedidos: as iniciativas dos jogadores valem só para este pedido
        self.ini.mudar(|l| l.retain(|e| e.dono.is_none()));
        self.ini.pedindo = true;
      }
      AcaoIni::Encerrar => {
        if !mestre {
          return responder(erro("sem_permissao"));
        }
        self.ini = Iniciativa::default();
      }
      AcaoIni::Restaurar => return vec![], // tratado em `restaurar_iniciativa`
    }
    self.enviar_iniciativa()
  }

  /// Mestre: devolve ao servidor a iniciativa salva no PC dele (o app foi fechado). Só vale numa mesa sem iniciativa:
  /// uma vez, e sem passar por cima do que já está valendo.
  fn restaurar_iniciativa(&mut self, conn: ConnId, papel: Papel, estado: Option<Value>) -> Vec<Saida> {
    let responder = |v: Value| vec![Saida::Enviar(Alvo::Conn(conn), v)];
    if papel != Papel::Mestre {
      return responder(erro("sem_permissao"));
    }
    if !self.ini.entradas.is_empty() || self.ini.ativa || self.ini.pedindo {
      return responder(json!({ "tipo": "iniciativa", "estado": self.ini.json() }));
    }
    let Some(nova) = estado.as_ref().and_then(iniciativa_de_json) else { return responder(erro("valor_invalido")) };
    // ids de ameaça novos não podem repetir os restaurados
    let maior = nova.entradas.iter().filter_map(|e| e.id.strip_prefix('n').and_then(|n| n.parse::<u64>().ok())).max().unwrap_or(0);
    self.proximo_npc = self.proximo_npc.max(maior.min(u64::MAX / 2));
    self.ini = nova;
    self.enviar_iniciativa()
  }
}

/// Iniciativa vinda do disco do mestre, conferida campo a campo. `None` se algo não bate.
fn iniciativa_de_json(v: &Value) -> Option<Iniciativa> {
  let lista = v.get("entradas")?.as_array()?;
  if lista.len() > MAX_ENTRADAS_INI {
    return None;
  }
  let valor = |x: &Value, k: &str| x.get(k).and_then(Value::as_i64).filter(|n| (-1000..=1000).contains(n));
  let mut entradas: Vec<EntradaIni> = Vec::new();
  for x in lista {
    let id = x.get("id").and_then(Value::as_str).filter(|s| id_valido(s))?;
    if entradas.iter().any(|e| e.id == id) {
      return None;
    }
    entradas.push(EntradaIni {
      id: id.to_string(),
      nome: limpar_nome(x.get("nome").and_then(Value::as_str).unwrap_or("")),
      valor: valor(x, "valor")?,
      bonus: valor(x, "bonus").unwrap_or(0),
      npc: x.get("npc").and_then(Value::as_bool).unwrap_or(false),
      dono: x.get("dono").and_then(Value::as_str).filter(|s| id_valido(s)).map(String::from),
      token: x.get("token").and_then(Value::as_str).filter(|s| id_valido(s)).map(String::from),
    });
  }
  let ativa = v.get("ativa").and_then(Value::as_bool).unwrap_or(false) && !entradas.is_empty();
  let turno = v.get("turno").and_then(Value::as_u64).map(|t| t as usize).filter(|t| *t < entradas.len()).unwrap_or(0);
  let rodada = v.get("rodada").and_then(Value::as_u64).filter(|r| *r <= 100_000).unwrap_or(0) as u32;
  let pedindo = !ativa && v.get("pedindo").and_then(Value::as_bool).unwrap_or(false);
  Some(Iniciativa { ativa, entradas, turno, rodada: if ativa { rodada.max(1) } else { 0 }, pedindo })
}



#[cfg(test)]
mod testes {
  use super::*;

  pub(super) fn entrar_jogador(m: &mut Mesa, conn: ConnId, id: &str, nome: &str) -> Result<Vec<Saida>, Recusa> {
    m.entrar(
      conn,
      Entrar {
        v: VERSAO,
        nome: nome.into(),
        codigo: "123456".into(),
        papel: Papel::Jogador,
        cliente_id: id.into(),
        chave: None,
        resumo: Some(json!({ "personagem": format!("Pers {nome}"), "pv": 10 })),
        retrato: None,
        ficha: Some(json!({ "nome": nome })),
        avatar: None,
        campanha: None,
        segredo: None, identidades: None, sistema: None, livros: None,
      },
      1000,
    )
  }
  pub(super) fn entrar_mestre(m: &mut Mesa, conn: ConnId) -> Result<Vec<Saida>, Recusa> {
    m.entrar(
      conn,
      Entrar { v: VERSAO, nome: "Mestre".into(), codigo: String::new(), papel: Papel::Mestre, cliente_id: "mestre1".into(), chave: Some("segredo".into()), resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None },
      1000,
    )
  }
  pub(super) fn mesa() -> Mesa {
    Mesa::new("123456".into(), "segredo".into())
  }
  fn msg(id: &str, texto: &str) -> Value {
    json!({ "id": id, "quando": 1, "autor": "x", "tipo": "texto", "texto": texto })
  }
  pub(super) fn envios(s: &[Saida], tipo: &str) -> Vec<(Alvo, Value)> {
    s.iter()
      .filter_map(|x| match x {
        Saida::Enviar(a, v) if v["tipo"] == tipo => Some((a.clone(), v.clone())),
        _ => None,
      })
      .collect()
  }
  pub(super) fn ent(j: Value) -> Entrada {
    serde_json::from_value(j).unwrap()
  }

  #[test]
  fn codigo_certo_entra_e_errado_e_recusado() {
    let mut m = mesa();
    assert!(entrar_jogador(&mut m, 1, "a", "Ana").is_ok());
    let mut e = Entrar { v: VERSAO, nome: "B".into(), codigo: "000000".into(), papel: Papel::Jogador, cliente_id: "b".into(), chave: None, resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None };
    assert_eq!(m.entrar(2, e_clone(&e), 1).unwrap_err(), Recusa::Codigo);
    e.codigo = String::new();
    assert_eq!(m.entrar(2, e, 1).unwrap_err(), Recusa::Codigo);
    assert_eq!(m.destinatarios(&Alvo::Todos), vec![1]);
  }
  fn e_clone(e: &Entrar) -> Entrar {
    Entrar { v: e.v, nome: e.nome.clone(), codigo: e.codigo.clone(), papel: e.papel, cliente_id: e.cliente_id.clone(), chave: e.chave.clone(), resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None }
  }

  #[test]
  fn jogador_de_outro_sistema_e_recusado() {
    let entrar = |papel: &str, id: &str, sistema: Option<&str>| {
      let mut j = serde_json::json!({ "v": VERSAO, "nome": id, "clienteId": id, "papel": papel, "codigo": "123456", "chave": "segredo" });
      if let Some(s) = sistema {
        j["sistema"] = serde_json::json!(s);
      }
      serde_json::from_value::<Entrar>(j).unwrap()
    };
    // mesa de Tormenta20: quem não diz o sistema (ou diz lixo) é de Tormenta20
    let mut m = mesa();
    assert!(m.entrar(1, entrar("mestre", "m", None), 1).is_ok());
    assert!(m.entrar(2, entrar("jogador", "a", None), 1).is_ok());
    assert!(m.entrar(3, entrar("jogador", "b", Some("tormenta20")), 1).is_ok());
    assert_eq!(m.entrar(4, entrar("jogador", "c", Some("outro")), 1).unwrap_err(), Recusa::Sistema);
    // mesa de outro sistema: vale o do mestre
    let mut m = mesa();
    assert!(m.entrar(1, entrar("mestre", "m", Some("outro")), 1).is_ok());
    assert_eq!(m.entrar(2, entrar("jogador", "a", None), 1).unwrap_err(), Recusa::Sistema);
    assert_eq!(m.entrar(2, entrar("jogador", "a", Some("tormenta20")), 1).unwrap_err(), Recusa::Sistema);
    assert!(m.entrar(2, entrar("jogador", "a", Some("outro")), 1).is_ok());
    // o código continua conferido antes: quem erra o código não fica sabendo do sistema
    let mut e = entrar("jogador", "z", None);
    e.codigo = "000000".into();
    assert_eq!(m.entrar(5, e, 1).unwrap_err(), Recusa::Codigo);
  }

  #[test]
  fn versao_e_identidade_invalidas() {
    let mut m = mesa();
    let mut e = Entrar { v: 99, nome: "A".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "a".into(), chave: None, resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None };
    assert_eq!(m.entrar(1, e_clone(&e), 1).unwrap_err(), Recusa::Versao);
    e.v = VERSAO;
    e.cliente_id = "a b!".into();
    assert_eq!(m.entrar(1, e, 1).unwrap_err(), Recusa::Identidade);
  }

  #[test]
  fn mestre_precisa_da_chave_e_nao_do_codigo() {
    let mut m = mesa();
    let mut e = Entrar { v: VERSAO, nome: "M".into(), codigo: "123456".into(), papel: Papel::Mestre, cliente_id: "m".into(), chave: Some("errada".into()), resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None };
    assert_eq!(m.entrar(1, e_clone(&e), 1).unwrap_err(), Recusa::Chave);
    e.chave = None;
    assert_eq!(m.entrar(1, e_clone(&e), 1).unwrap_err(), Recusa::Chave);
    assert!(entrar_mestre(&mut m, 1).is_ok());
  }

  #[test]
  fn broadcast_do_chat_chega_a_todos_e_vai_ao_historico() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let s = m.tratar(2, ent(json!({ "tipo": "mensagem", "mensagem": msg("m1", "oi") })), 5);
    let e = envios(&s, "mensagem");
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].0, Alvo::Todos);
    assert_eq!(e[0].1["deId"], "a");
    let mut m2 = m;
    let s = entrar_jogador(&mut m2, 3, "b", "Bia").unwrap();
    let bv = envios(&s, "bemvindo");
    let chat = bv[0].1["estado"]["chat"].as_array().unwrap();
    assert!(chat.iter().any(|c| c["mensagem"]["id"] == "m1"), "quem entra recebe o histórico");
  }

  #[test]
  fn historico_limitado_a_200() {
    let mut m = mesa();
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    for i in 0..300 {
      m.tratar(1, ent(json!({ "tipo": "mensagem", "mensagem": msg(&format!("m{i}"), "x") })), 5);
    }
    let s = entrar_jogador(&mut m, 2, "b", "Bia").unwrap();
    let n = envios(&s, "bemvindo")[0].1["estado"]["chat"].as_array().unwrap().len();
    assert_eq!(n, MAX_HISTORICO);
  }

  #[test]
  fn gmroll_so_para_mestre_e_remetente() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let s = m.tratar(2, ent(json!({ "tipo": "mensagem", "destino": "mestre", "mensagem": msg("p1", "segredo") })), 5);
    let alvos: Vec<Alvo> = envios(&s, "mensagem").into_iter().map(|x| x.0).collect();
    assert_eq!(alvos, vec![Alvo::Mestres, Alvo::Conn(2)]);
    assert!(!alvos.contains(&Alvo::Todos));
    // histórico: Bia não vê; Ana (reconectando) e o mestre veem
    let ve = |m: &mut Mesa, c, id: &str| {
      let s = entrar_jogador(m, c, id, "x").unwrap();
      envios(&s, "bemvindo")[0].1["estado"]["chat"].as_array().unwrap().iter().any(|c| c["mensagem"]["id"] == "p1")
    };
    assert!(!ve(&mut m, 4, "b"));
    assert!(ve(&mut m, 5, "a"));
    let s = m.entrar(6, Entrar { v: VERSAO, nome: "M".into(), codigo: String::new(), papel: Papel::Mestre, cliente_id: "mestre2".into(), chave: Some("segredo".into()), resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None }, 1).unwrap();
    assert!(envios(&s, "bemvindo")[0].1["estado"]["chat"].as_array().unwrap().iter().any(|c| c["mensagem"]["id"] == "p1"));
  }

  #[test]
  fn sussurro_do_mestre_so_chega_ao_destinatario() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "jogador", "para": "a", "mensagem": msg("w1", "psiu") })), 5);
    let alvos: Vec<Alvo> = envios(&s, "mensagem").into_iter().map(|x| x.0).collect();
    assert_eq!(alvos, vec![Alvo::Mestres, Alvo::Conn(2)]);
    assert_eq!(envios(&s, "mensagem")[0].1["para"], "a");
    // histórico: Bia não vê; Ana (reconectando) e o mestre veem
    let ve = |m: &mut Mesa, c, id: &str| {
      let s = entrar_jogador(m, c, id, "x").unwrap();
      envios(&s, "bemvindo")[0].1["estado"]["chat"].as_array().unwrap().iter().any(|c| c["mensagem"]["id"] == "w1")
    };
    assert!(!ve(&mut m, 4, "b"));
    assert!(ve(&mut m, 5, "a"));
  }

  #[test]
  fn sussurro_a_jogador_so_o_mestre_e_so_conectado() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    // jogador não sussurra a outro jogador
    let s = m.tratar(2, ent(json!({ "tipo": "mensagem", "destino": "jogador", "para": "b", "mensagem": msg("w2", "x") })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    assert!(envios(&s, "mensagem").is_empty());
    // destinatário ausente ou inexistente
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "jogador", "para": "zzz", "mensagem": msg("w3", "x") })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "jogador_ausente");
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "jogador", "mensagem": msg("w4", "x") })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "jogador_ausente");
  }

  #[test]
  fn secreta_so_chega_a_quem_enviou_e_so_volta_no_historico_dela() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let secreta = |id: &str| json!({ "id": id, "autor": "x", "tipo": "rolagem", "visibilidade": "secreto", "quando": 1 });
    let alvos = |s: &[Saida]| -> Vec<Alvo> { envios(s, "mensagem").into_iter().map(|x| x.0).collect() };
    // jogadora: com o destino certo, e também quando o app manda "todos" ou "mestre"
    for (id, destino) in [("s1", "secreto"), ("s2", "todos"), ("s3", "mestre")] {
      let s = m.tratar(2, ent(json!({ "tipo": "mensagem", "destino": destino, "mensagem": secreta(id) })), 5);
      assert_eq!(alvos(&s), vec![Alvo::Conn(2)], "{destino}");
      assert_eq!(envios(&s, "mensagem")[0].1["destino"], "secreto");
    }
    // mestre: idem
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "secreto", "mensagem": secreta("s4") })), 5);
    assert_eq!(alvos(&s), vec![Alvo::Conn(1)]);
    let ids = |s: &[Saida]| -> Vec<String> {
      envios(s, "bemvindo")[0].1["estado"]["chat"].as_array().unwrap().iter().filter_map(|c| c["mensagem"]["id"].as_str()).filter(|i| i.starts_with('s') && i.len() == 2).map(String::from).collect()
    };
    assert_eq!(ids(&entrar_jogador(&mut m, 4, "b", "Bia").unwrap()), Vec::<String>::new());
    assert_eq!(ids(&entrar_jogador(&mut m, 5, "a", "Ana").unwrap()), vec!["s1", "s2", "s3"]);
    assert_eq!(ids(&entrar_mestre(&mut m, 6).unwrap()), vec!["s4"]);
    // um jogador que se apresente com o id do mestre não herda as secretas dele
    assert_eq!(ids(&entrar_jogador(&mut m, 7, "mestre", "Impostor").unwrap()), Vec::<String>::new());
  }

  #[test]
  fn gmroll_do_mestre_nao_duplica() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "mestre", "mensagem": msg("p1", "x") })), 5);
    assert_eq!(envios(&s, "mensagem").len(), 1);
  }

  #[test]
  fn mensagem_invalida_e_recusada() {
    let mut m = mesa();
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "mensagem": { "id": "x", "autor": "a", "tipo": "sistema" } })), 5);
    assert_eq!(envios(&s, "erro").len(), 1);
    let s = m.tratar(1, ent(json!({ "tipo": "mensagem", "mensagem": "texto solto" })), 5);
    assert_eq!(envios(&s, "erro").len(), 1);
  }

  #[test]
  fn so_o_mestre_altera_pontos() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    // jogador tentando alterar o outro
    let s = m.tratar(3, ent(json!({ "tipo": "alterarPontos", "jogadorId": "a", "pv": 1 })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    assert!(envios(&s, "pontosAlterados").is_empty());
    // mestre
    let s = m.tratar(1, ent(json!({ "tipo": "alterarPontos", "jogadorId": "a", "pv": 7, "pmTemp": 2, "condicoes": ["caido"] })), 5);
    let e = envios(&s, "pontosAlterados");
    assert_eq!(e[0].0, Alvo::Conn(2));
    assert_eq!(e[0].1["pv"], 7);
    assert_eq!(e[0].1["pmTemp"], 2);
    assert_eq!(e[0].1["condicoes"], json!(["caido"]));
    assert!(e[0].1.get("pm").is_none());
    // offline e valor absurdo
    let s = m.tratar(1, ent(json!({ "tipo": "alterarPontos", "jogadorId": "zzz", "pv": 1 })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "jogador_offline");
    let s = m.tratar(1, ent(json!({ "tipo": "alterarPontos", "jogadorId": "a", "pv": 999999999 })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "valor_invalido");
  }

  #[test]
  fn so_o_mestre_decide_homebrew_e_so_o_dono_recebe() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let ok = json!({ "hb-espada@123": "aprovado", "hb-bola@9": "recusado" });
    // jogador tentando aprovar o próprio homebrew
    let s = m.tratar(2, ent(json!({ "tipo": "homebrewDecisao", "jogadorId": "a", "decisoes": ok })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    assert!(envios(&s, "homebrewDecisao").is_empty());
    // mestre: só a Ana recebe
    let s = m.tratar(1, ent(json!({ "tipo": "homebrewDecisao", "jogadorId": "a", "decisoes": ok })), 5);
    let e = envios(&s, "homebrewDecisao");
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].0, Alvo::Conn(2));
    assert_eq!(e[0].1["decisoes"]["hb-espada@123"], "aprovado");
    // offline, decisão inválida, chave que não é homebrew, vazio
    let s = m.tratar(1, ent(json!({ "tipo": "homebrewDecisao", "jogadorId": "zzz", "decisoes": ok })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "jogador_offline");
    for ruim in [json!({ "hb-x@1": "talvez" }), json!({ "espada@1": "aprovado" }), json!({}), json!([1])] {
      let s = m.tratar(1, ent(json!({ "tipo": "homebrewDecisao", "jogadorId": "a", "decisoes": ruim })), 5);
      assert_eq!(envios(&s, "erro")[0].1["motivo"], "valor_invalido");
    }
  }

  #[test]
  fn ficha_vai_so_ao_mestre_e_presenca_a_todos() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let ficha = json!({
      "nome": "Zed",
      "divindadeId": "deus-menor-de-mentira",
      "distincoes": ["sentinela-de-mentira"],
      "complicacao": { "ativa": true, "id": "distracao-de-mentira", "poder": "guarda-de-mentira-geral" },
      "deLivros": { "distincoes:sentinela-de-mentira": { "livro": "livro-de-mentira", "livroNome": "Livro de Mentira", "nome": "Sentinela de Mentira" } }
    });
    let s = m.tratar(2, ent(json!({ "tipo": "ficha", "ficha": ficha, "resumo": { "personagem": "Zed", "pv": 5 } })), 5);
    assert_eq!(envios(&s, "fichaJogador")[0].1["ficha"], ficha);
    assert_eq!(envios(&s, "fichaJogador")[0].0, Alvo::Mestres);
    let p = envios(&s, "presenca");
    assert_eq!(p[0].0, Alvo::Todos);
    assert!(!p[0].1.to_string().contains("sentinela-de-mentira"), "a ficha inteira não vai na presença");
    assert!(p[0].1.to_string().contains("Zed"));
    // mestre que entra depois recebe as fichas
    let mut m2 = m;
    let s = m2.entrar(9, Entrar { v: VERSAO, nome: "M".into(), codigo: String::new(), papel: Papel::Mestre, cliente_id: "m9".into(), chave: Some("segredo".into()), resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None }, 1).unwrap();
    assert_eq!(envios(&s, "bemvindo")[0].1["estado"]["fichas"]["a"], ficha);
    // jogador novo não recebe fichas
    let s = entrar_jogador(&mut m2, 10, "c", "Cid").unwrap();
    assert!(envios(&s, "bemvindo")[0].1["estado"].get("fichas").is_none());
  }

  #[test]
  fn anotacoes_nao_passam_nem_ao_mestre_na_entrada_na_atualizacao_ou_na_reconexao() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    let ana = |ficha| Entrar { v: VERSAO, nome: "Ana".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "a".into(), chave: None, resumo: None, retrato: None, ficha, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None };
    let tudo = |s: &[Saida]| format!("{:?}", s.iter().map(|x| match x { Saida::Enviar(_, v) => v.to_string(), _ => String::new() }).collect::<Vec<_>>());
    // entrada
    let s = m.entrar(2, ana(Some(json!({ "nome": "Zed", "historia": "longa", "anotacoes": "SEGREDO" }))), 1).unwrap();
    assert!(tudo(&s).contains("longa") && !tudo(&s).contains("SEGREDO"));
    // atualização
    let s = m.tratar(2, ent(json!({ "tipo": "ficha", "ficha": { "nome": "Zed", "anotacoes": "SEGREDO" }, "resumo": { "personagem": "Zed" } })), 2);
    assert!(!tudo(&s).contains("SEGREDO"));
    // mestre que volta recebe as fichas sem elas
    m.sair(1, 3);
    let s = entrar_mestre(&mut m, 5).unwrap();
    assert!(tudo(&s).contains("Zed") && !tudo(&s).contains("SEGREDO"));
  }

  #[test]
  fn resumo_publico_leva_so_campos_conhecidos_e_a_historia_completa_fica_com_o_mestre() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let longo = "r".repeat(5000);
    let s = m.tratar(2, ent(json!({ "tipo": "ficha", "ficha": { "nome": "Zed", "historia": "SEGREDO", "anotacoes": "SEGREDO" }, "resumo": { "personagem": "Zed", "pv": 5, "historia": "SEGREDO", "anotacoes": "SEGREDO", "historiaResumo": longo, "moldura": "ouro", "condicoes": ["caido"] } })), 5);
    let p = envios(&s, "presenca");
    assert_eq!(p[0].0, Alvo::Todos);
    let txt = p[0].1.to_string();
    assert!(!txt.contains("SEGREDO"), "história completa não vai aos outros nem escondida no resumo");
    assert!(txt.contains("\"moldura\":\"ouro\""));
    assert!(txt.contains(&"r".repeat(2000)) && !txt.contains(&"r".repeat(2001)));
    assert!(envios(&s, "fichaJogador").iter().all(|(a, _)| *a == Alvo::Mestres));
    // moldura desconhecida e campos a mais caem, também na entrada
    let s = m.entrar(4, Entrar { v: VERSAO, nome: "Cid".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "c".into(), chave: None, resumo: Some(json!({ "personagem": "K", "historia": "SEGREDO", "moldura": "../x" })), retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, sistema: None, livros: None }, 6).unwrap();
    let txt = envios(&s, "presenca")[0].1.to_string();
    assert!(!txt.contains("SEGREDO") && !txt.contains("../x"));
  }

  #[test]
  fn os_outros_jogadores_recebem_a_moldura_do_dono_sem_saber_quem_e() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let pg = pagina_com(vec![json!({ "tipo": "token", "id": "t1", "x": 1, "y": 2, "dono": "a" }), json!({ "tipo": "token", "id": "t2", "x": 1, "y": 2, "dono": "a", "moldura": "ouro" })], vec![], vec![]);
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pg })), 5);
    let ficha = |mol: &str| ent(json!({ "tipo": "ficha", "ficha": { "nome": "Zed" }, "resumo": { "personagem": "Zed", "moldura": mol } }));
    let s = m.tratar(2, ficha("runas"), 6);
    let para_bia = envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(3)).expect("a página volta para os outros").1.clone();
    let tokens = &para_bia["pagina"]["objetos"]["tokens"];
    assert_eq!(tokens[0]["moldura"], "runas");
    assert_eq!(tokens[1]["moldura"], "ouro", "a do mestre vale mais");
    assert!(tokens[0].get("dono").is_none());
    assert_eq!(tokens[0]["aliado"], true, "o token de outro jogador é marcado como aliado, sem dizer de quem");
    assert!(tokens[0].get("meu").is_none());
    assert!(envios(&m.tratar(2, ficha("runas"), 7), "mapa").is_empty(), "sem mudança não reenvia");
  }

  #[test]
  fn a_moldura_continua_no_token_de_quem_desconectou_e_o_mestre_pode_tirar() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    m.tratar(2, ent(json!({ "tipo": "ficha", "ficha": { "nome": "Zed" }, "resumo": { "personagem": "Zed", "moldura": "runas" } })), 3);
    m.sair(2, 4);
    let pg = pagina_com(vec![json!({ "tipo": "token", "id": "t1", "x": 1, "y": 2, "dono": "a" }), json!({ "tipo": "token", "id": "t2", "x": 1, "y": 2, "dono": "a", "moldura": "nenhuma" })], vec![], vec![]);
    let v = m.visao_de(&pg, "b");
    assert_eq!(v["objetos"]["tokens"][0]["moldura"], "runas");
    assert_eq!(v["objetos"]["tokens"][1]["moldura"], "nenhuma", "o mestre tirou");
    assert_eq!(filtrar_token(&json!({ "tipo": "token", "id": "t", "x": 0, "y": 0, "moldura": "nenhuma" })).unwrap()["moldura"], "nenhuma");
  }

  #[test]
  fn token_guarda_so_moldura_conhecida() {
    let base = json!({ "tipo": "token", "id": "t1", "x": 0, "y": 0, "moldura": "runas" });
    assert_eq!(filtrar_token(&base).unwrap()["moldura"], "runas");
    let propria = format!("p1:metal;c9973a;fff0b8;3b2a08;9;dentro;ffe9a0;gemas;4;100;0;b3262e;0;ffd76a;b3262e,4,8,1,{}", "a0b1".repeat(20));
    let t = json!({ "tipo": "token", "id": "t1", "x": 0, "y": 0, "moldura": propria });
    assert_eq!(filtrar_token(&t).unwrap()["moldura"], propria.as_str());
    for ruim in ["javascript:1".to_string(), "p1:".into(), "p1:\"/><script>".into(), format!("p1:{}", "a".repeat(2400))] {
      let ruim = json!({ "tipo": "token", "id": "t1", "x": 0, "y": 0, "moldura": ruim });
      assert!(filtrar_token(&ruim).unwrap()["moldura"].is_null());
    }
  }

  #[test]
  fn mestre_nao_envia_ficha() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "ficha", "ficha": {}, "resumo": {} })), 5);
    assert_eq!(envios(&s, "erro").len(), 1);
  }

  #[test]
  fn reconexao_com_a_mesma_identidade_derruba_a_antiga() {
    let mut m = mesa();
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    let s = entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    assert!(s.contains(&Saida::Fechar(1)));
    assert_eq!(m.destinatarios(&Alvo::Todos), vec![2]);
    assert!(m.sair(1, 5).is_empty(), "a conexão antiga já não existe");
  }

  #[test]
  fn sair_avisa_e_atualiza_presenca() {
    let mut m = mesa();
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 2, "b", "Bia").unwrap();
    let s = m.sair(1, 5);
    assert_eq!(envios(&s, "presenca")[0].1["lista"].as_array().unwrap().len(), 1);
    assert!(envios(&s, "mensagem")[0].1["mensagem"]["texto"].as_str().unwrap().contains("saiu"));
  }

  #[test]
  fn iniciativa_pedido_zera_jogadores_e_desempata_pelo_bonus() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let est = |s: &[Saida]| envios(s, "iniciativa")[0].1["estado"].clone();
    // jogador não pede
    let s = m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    // pedido liga `pedindo` para todos (inclusive o filtro dos jogadores)
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    assert_eq!(est(&s)["pedindo"], true);
    let jog = envios(&s, "iniciativa").into_iter().find(|x| x.0 == Alvo::Jogadores).unwrap();
    assert_eq!(jog.1["estado"]["pedindo"], true);
    // empate em 15: Bia (bônus 7) passa na frente da Ana (bônus 3); o NPC com 15 e bônus 3 vem depois da Ana por ordem de chegada
    m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 15, "bonus": 3 })), 5);
    m.tratar(3, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 15, "bonus": 7 })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Orc", "valor": 18, "bonus": 1 })), 5);
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5));
    let nomes: Vec<&str> = e["entradas"].as_array().unwrap().iter().map(|x| x["nome"].as_str().unwrap()).collect();
    assert_eq!(nomes, vec!["Orc", "Pers Bia", "Pers Ana"]);
    assert_eq!(e["pedindo"], false);
    assert_eq!(e["entradas"][1]["bonus"], 7);
    // com combate ativo não dá para pedir
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "combate_ativo");
    // encerrar e pedir de novo: entradas dos jogadores somem, as do mestre ficam
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Lobo", "valor": 5 })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "encerrar" })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Lobo", "valor": 5 })), 5);
    m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 9 })), 5);
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5));
    assert_eq!(e["entradas"].as_array().unwrap().len(), 1);
    assert_eq!(e["entradas"][0]["nome"], "Lobo");
    // empate total mantém a ordem de chegada; encerrar limpa o pedido
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "encerrar" })), 5));
    assert_eq!(e["pedindo"], false);
  }

  #[test]
  fn iniciativa_jogador_define_e_mestre_conduz() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let est = |s: &[Saida]| envios(s, "iniciativa")[0].1["estado"].clone();
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 12 })), 5);
    m.tratar(3, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 20 })), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Goblin", "valor": 15 })), 5);
    let e = est(&s);
    assert_eq!(e["entradas"].as_array().unwrap().len(), 3);
    assert_eq!(e["ativa"], false);
    // jogador não conduz
    let s = m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    // mestre inicia: ordem 20, 15, 12, rodada 1
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5));
    let nomes: Vec<&str> = e["entradas"].as_array().unwrap().iter().map(|x| x["nome"].as_str().unwrap()).collect();
    assert_eq!(nomes, vec!["Pers Bia", "Goblin", "Pers Ana"]);
    assert_eq!((e["turno"].clone(), e["rodada"].clone(), e["ativa"].clone()), (json!(0), json!(1), json!(true)));
    // avança 3 vezes: volta ao início e rodada 2
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5);
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5));
    assert_eq!((e["turno"].clone(), e["rodada"].clone()), (json!(0), json!(2)));
    // entra alguém no meio do combate sem roubar a vez
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5); // turno = Goblin
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Orc", "valor": 18 })), 5));
    assert_eq!(e["entradas"][1]["nome"], "Orc");
    assert_eq!(e["entradas"][e["turno"].as_u64().unwrap() as usize]["nome"], "Goblin");
    // encerrar limpa tudo
    let e = est(&m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "encerrar" })), 5));
    assert_eq!((e["ativa"].clone(), e["entradas"].as_array().unwrap().len()), (json!(false), 0));
  }

  #[test]
  fn iniciativa_remocao_do_turno_atual_e_permissoes() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 20 })), 5);
    m.tratar(3, ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": 10 })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    // Bia não remove a entrada de Ana
    let s = m.tratar(3, ent(json!({ "tipo": "iniciativa", "acao": "remover", "id": "p-a" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    // nem a própria: sair da ordem é com o mestre (era a vez dela: a vez passa para Bia)
    let s = m.tratar(2, ent(json!({ "tipo": "iniciativa", "acao": "remover", "id": "p-a" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "remover", "id": "p-a" })), 5);
    let e = envios(&s, "iniciativa")[0].1["estado"].clone();
    assert_eq!(e["entradas"].as_array().unwrap().len(), 1);
    assert_eq!(e["turno"], 0);
    // mestre sem entradas: encerra sozinho
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "remover", "id": "p-b" })), 5);
    assert_eq!(envios(&s, "iniciativa")[0].1["estado"]["ativa"], false);
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_combate");
  }

  #[test]
  fn o_jogador_so_rola_quando_pedido_e_uma_vez_e_atrasado_tambem() {
    let mut m = mesa();
    entrar_mestre(&mut m, 9).unwrap();
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 2, "b", "Bia").unwrap();
    let definir = |v: i64| ent(json!({ "tipo": "iniciativa", "acao": "definir", "valor": v }));
    // sem pedido e sem combate: recusado
    assert_eq!(envios(&m.tratar(1, definir(5), 5), "erro")[0].1["motivo"], "sem_pedido");
    m.tratar(9, ent(json!({ "tipo": "iniciativa", "acao": "pedir" })), 5);
    m.tratar(1, definir(5), 5);
    assert_eq!(envios(&m.tratar(1, definir(19), 5), "erro")[0].1["motivo"], "ja_rolou");
    m.tratar(9, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    assert_eq!(envios(&m.tratar(1, definir(19), 5), "erro")[0].1["motivo"], "ja_rolou");
    // quem chega atrasado rola uma vez
    let s = m.tratar(2, definir(12), 5);
    assert_eq!(envios(&s, "iniciativa")[0].1["estado"]["entradas"].as_array().unwrap().len(), 2);
    assert_eq!(envios(&m.tratar(2, definir(20), 5), "erro")[0].1["motivo"], "ja_rolou");
  }

  #[test]
  fn vez_de_quem_o_jogador_nao_ve_nao_aponta_outro() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Secreto", "valor": 20, "token": "oculto" })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Orc", "valor": 10 })), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    let jog = envios(&s, "iniciativa").into_iter().find(|x| x.0 == Alvo::Jogadores).unwrap().1["estado"].clone();
    assert_eq!((jog["vezOculta"].clone(), jog["entradas"].as_array().unwrap().len()), (json!(true), 1));
    assert!(!jog.to_string().contains("Secreto"));
  }

  #[test]
  fn tirar_o_ultimo_da_ordem_na_vez_dele_fecha_a_rodada() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    for (nome, v) in [("A", 20), ("B", 10)] {
      m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": nome, "valor": v })), 5);
    }
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5);
    let id = envios(&s, "iniciativa")[0].1["estado"]["entradas"][1]["id"].as_str().unwrap().to_string();
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "remover", "id": id })), 5);
    let e = envios(&s, "iniciativa")[0].1["estado"].clone();
    assert_eq!((e["turno"].clone(), e["rodada"].clone()), (json!(0), json!(2)));
  }

  #[test]
  fn restaurar_so_o_mestre_uma_vez_e_com_dados_conferidos() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let salvo = json!({ "ativa": true, "turno": 1, "rodada": 4, "pedindo": false, "entradas": [
      { "id": "p-a", "nome": "Zed", "valor": 18, "bonus": 2, "npc": false, "dono": "a", "token": null },
      { "id": "n7", "nome": "Goblin", "valor": 11, "bonus": 0, "npc": true, "dono": null, "token": "t1" }] });
    let restaurar = |e: &Value| ent(json!({ "tipo": "iniciativa", "acao": "restaurar", "estado": e }));
    assert_eq!(envios(&m.tratar(2, restaurar(&salvo), 5), "erro")[0].1["motivo"], "sem_permissao");
    for ruim in [json!({}), json!({ "entradas": [{ "id": "a b", "nome": "x", "valor": 1 }] }), json!({ "entradas": [{ "id": "n1", "nome": "x", "valor": 99999 }] })] {
      assert_eq!(envios(&m.tratar(1, restaurar(&ruim), 5), "erro")[0].1["motivo"], "valor_invalido", "{ruim}");
    }
    let s = m.tratar(1, restaurar(&salvo), 5);
    let e = envios(&s, "iniciativa").into_iter().find(|x| x.0 == Alvo::Mestres).unwrap().1["estado"].clone();
    assert_eq!((e["ativa"].clone(), e["turno"].clone(), e["rodada"].clone(), e["entradas"][1]["id"].clone()), (json!(true), json!(1), json!(4), json!("n7")));
    // de novo: não passa por cima
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "proximo" })), 5);
    let s = m.tratar(1, restaurar(&salvo), 5);
    assert_eq!(envios(&s, "iniciativa")[0].1["estado"]["rodada"], 5);
    // uma ameaça nova não repete o id restaurado
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Orc", "valor": 3 })), 5);
    assert!(envios(&s, "iniciativa")[0].1["estado"].to_string().contains("\"n8\""));
  }

  #[test]
  fn ping_responde_pong_e_quem_nao_entrou_e_ignorado() {
    let mut m = mesa();
    assert!(m.tratar(7, Entrada::Ping, 1).is_empty());
    entrar_jogador(&mut m, 1, "a", "Ana").unwrap();
    assert_eq!(envios(&m.tratar(1, Entrada::Ping, 1), "pong").len(), 1);
  }

  #[test]
  fn json_de_entrada_desconhecido_nao_e_aceito() {
    assert!(serde_json::from_str::<Entrada>(r#"{"tipo":"formatar_disco"}"#).is_err());
    assert!(serde_json::from_str::<Entrada>(r#"{"tipo":"alterarPontos","pv":1}"#).is_err());
  }

  // ---------- mapa: páginas e imagens ----------
  /// Token como o mestre o envia (com a ligação secreta com a ameaça e o caminho da imagem, que nunca podem sair).
  fn token(id: &str, x: f64, y: f64, dono: Option<&str>, vis: &str) -> Value {
    json!({
      "tipo": "token", "id": id, "x": x, "y": y, "nome": format!("Tok {id}"), "mostrarNome": true, "celulas": 1, "forma": "redondo", "cor": "#ff0000", "rot": 0,
      "imagem": null, "dono": dono, "barras": { "pv": { "v": 7, "max": 10 }, "pm": null }, "visBarras": vis, "condicoes": ["abalado"],
      "ligacao": { "tipo": "ameaca", "id": "ameaca-secreta" }, "notaDoMestre": "segredo do mestre", "arquivoImagem": "mapas/mesa/segredo.webp",
    })
  }
  pub(super) fn pagina_com(tokens: Vec<Value>, mestre: Vec<Value>, frente: Vec<Value>) -> Value {
    let mut p = pagina("p1", None);
    p["objetos"] = json!({ "tokens": tokens, "mestre": mestre, "frente": frente });
    p
  }
  fn pagina(id: &str, fundo: Option<&str>) -> Value {
    json!({
      "id": id, "nome": format!("Pagina {id}"),
      "fundo": fundo.map(|f| json!({ "id": f, "arquivo": "mapas/mesa/segredo.webp", "mime": "image/webp", "largura": 100, "altura": 80, "x": 0, "y": 0, "escala": 1 })),
      "corFundo": "#112233", "celulaPx": 50, "colunas": 10, "linhas": 8,
      "grade": { "mostrar": true, "tipo": "quadrado", "cor": "#ffffff", "opacidade": 20, "dx": 0, "dy": 0 },
      "escala": { "valor": 1.5, "unidade": "m", "diagonal": "tormenta20" },
      "camadas": { "tokens": { "visivel": true }, "mestre": { "visivel": true }, "mapa": { "visivel": true }, "frente": { "visivel": true } },
      "objetos": { "tokens": [{ "tipo": "token", "id": "t1", "x": 1, "y": 2, "dono": "a", "ligacao": { "tipo": "ameaca", "id": "ameaca-secreta" } }], "mestre": [{ "tipo": "token", "id": "armadilha", "x": 3, "y": 4 }], "frente": [] },
      "miniatura": "data:image/jpeg;base64,AAAA",
      "notaSecreta": "o mestre esconde isto",
    })
  }
  fn parte(id: &str, n: usize, total: usize, dados: &str) -> Entrada {
    ent(json!({ "tipo": "imagemParte", "id": id, "mime": "image/webp", "n": n, "total": total, "dados": dados }))
  }
  fn texto_tudo(s: &[Saida]) -> String {
    s.iter().map(|x| format!("{x:?}")).collect::<Vec<_>>().join("\n")
  }

  #[test]
  fn camada_do_mestre_e_campos_secretos_nao_vazam() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pagina("p1", Some("img1")) })), 5);
    let para_jogadores = envios(&s, "mapa");
    assert_eq!(para_jogadores.len(), 1);
    assert_eq!(para_jogadores[0].0, Alvo::Conn(2));
    let txt = para_jogadores[0].1.to_string();
    for proibido in ["armadilha", "mestre", "miniatura", "arquivo", "notaSecreta", "segredo", "ameaca-secreta", "ligacao", "dono", "visBarras"] {
      assert!(!txt.contains(proibido), "vazou {proibido}: {txt}");
    }
    assert!(txt.contains("t1"), "tokens visíveis passam");
    // quem entra depois também recebe só o público
    let s = entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let bv = &envios(&s, "bemvindo")[0].1;
    let txt = bv["estado"]["mapa"].to_string();
    assert!(txt.contains("p1") && !txt.contains("armadilha") && !txt.contains("miniatura"));
  }

  #[test]
  fn camadas_escondidas_nao_vao_aos_jogadores() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut p = pagina("p1", Some("img1"));
    p["camadas"]["tokens"]["visivel"] = json!(false);
    p["camadas"]["mapa"]["visivel"] = json!(false);
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": p })), 5);
    let v = &envios(&s, "mapa")[0].1["pagina"];
    assert_eq!(v["objetos"]["tokens"], json!([]));
    assert!(v["fundo"].is_null(), "mapa escondido: sem fundo");
    assert!(envios(&s, "faltaImagem").is_empty(), "sem fundo público, não pede imagem");
  }

  #[test]
  fn so_o_mestre_define_a_pagina_e_envia_imagens() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let s = m.tratar(2, ent(json!({ "tipo": "mapa", "pagina": pagina("p1", None) })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    assert!(envios(&s, "mapa").is_empty());
    let s = m.tratar(2, parte("img1", 0, 1, "AAAA"), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": { "id": "x y" } })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "pagina_invalida");
  }

  #[test]
  fn foto_do_token_vai_a_todos_uma_vez_e_a_quem_entra_depois() {
    let mut m = mesa_com_tres();
    let foto = |d: Value| ent(json!({ "tipo": "fotoToken", "dados": d }));
    let boa = "data:image/webp;base64,AAAA";
    let s = m.tratar(2, foto(json!(boa)), 0);
    assert_eq!(envios(&s, "fotoToken"), vec![(Alvo::Todos, json!({ "tipo": "fotoToken", "id": "a", "dados": boa }))]);
    assert!(m.tratar(2, foto(json!(boa)), 0).is_empty(), "igual não vai de novo");
    let grande = format!("data:image/webp;base64,{}", "A".repeat(MAX_FOTO_TOKEN));
    for ruim in ["http://x/y.png", "data:image/svg+xml;base64,AAAA", "data:image/png;base64,<a>", grande.as_str()] {
      assert_eq!(envios(&m.tratar(2, foto(json!(ruim)), 0), "erro")[0].1["motivo"], "imagem_invalida");
    }
    assert_eq!(envios(&m.tratar(1, foto(json!(boa)), 0), "erro").len(), 1, "o mestre não tem");
    let s = m.entrar(7, Entrar { v: VERSAO, nome: "Cid".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "c7".into(), chave: None, resumo: None, retrato: None, ficha: None, avatar: None, campanha: None, segredo: None, identidades: None, livros: None, sistema: None }, 0).unwrap();
    assert_eq!(envios(&s, "bemvindo")[0].1["recursos"], json!(["fotoToken"]));
    assert_eq!(envios(&s, "fotoToken")[0].0, Alvo::Conn(7));
    assert_eq!(envios(&m.tratar(2, foto(Value::Null), 0), "fotoToken")[0].1["dados"], Value::Null);
  }

  #[test]
  fn imagem_em_partes_chega_ao_jogador_so_se_for_a_da_pagina_atual() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    // página A com a imagem A: o servidor pede a imagem ao mestre
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pagina("pa", Some("imga")) })), 5);
    assert_eq!(envios(&s, "faltaImagem")[0].1["id"], "imga");
    assert_eq!(envios(&s, "faltaImagem")[0].0, Alvo::Conn(1));
    // jogador pede antes de ficar pronta: indisponível
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imga" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_indisponivel");
    // mestre envia em 2 partes
    assert!(envios(&m.tratar(1, parte("imga", 1, 2, "BBBB"), 5), "imagemPronta").is_empty());
    let s = m.tratar(1, parte("imga", 0, 2, "AAAA"), 5);
    assert_eq!(envios(&s, "imagemPronta")[0].0, Alvo::Jogadores);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imga" })), 5);
    let partes = envios(&s, "imagemParte");
    assert_eq!(partes.len(), 2);
    assert_eq!(partes[0].1["n"], 0);
    assert_eq!(partes[0].1["dados"], "AAAA");
    assert_eq!(partes[1].1["dados"], "BBBB");
    assert!(partes.iter().all(|p| p.0 == Alvo::Conn(2)));
    // o mestre prepara a página B (imagem B) e move os jogadores: a imagem A deixa de ser servida
    m.tratar(1, parte("imgb", 0, 1, "CCCC"), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pagina("pb", Some("imgb")) })), 5);
    assert!(envios(&s, "faltaImagem").is_empty(), "B já está no servidor");
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imga" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_indisponivel", "página que não é a atual não vaza");
    assert!(envios(&s, "imagemParte").is_empty());
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imgb" })), 5);
    assert_eq!(envios(&s, "imagemParte").len(), 1);
    // imagem de uma página nunca anunciada também não sai
    m.tratar(1, parte("imgc", 0, 1, "DDDD"), 5);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imgc" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_indisponivel");
    assert!(!texto_tudo(&s).contains("DDDD"));
  }

  #[test]
  fn mapa_escondido_nao_serve_a_imagem() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    m.tratar(1, parte("img1", 0, 1, "AAAA"), 5);
    let mut p = pagina("p1", Some("img1"));
    p["camadas"]["mapa"]["visivel"] = json!(false);
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": p })), 5);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "img1" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_indisponivel");
  }

  #[test]
  fn mapa_animado_passa_o_mime_de_video() {
    assert!(mime_midia_ok("video/webm") && mime_midia_ok("video/mp4") && mime_midia_ok("image/gif"));
    assert!(!mime_midia_ok("text/html") && !mime_midia_ok("video/x y") && !mime_midia_ok(&format!("video/{}", "a".repeat(40))));
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let e = ent(json!({ "tipo": "imagemParte", "id": "vid1", "mime": "video/webm", "n": 0, "total": 1, "dados": "AAAA" }));
    m.tratar(1, e, 5);
    let mut p = pagina("p1", Some("vid1"));
    p["fundo"]["mime"] = json!("video/webm");
    p["fundo"]["id"] = json!("vid1");
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": p })), 5);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "vid1" })), 5);
    assert_eq!(envios(&s, "imagemParte")[0].1["mime"], "video/webm");
  }

  #[test]
  fn limites_das_partes_da_imagem() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    for e in [parte("img1", 2, 2, "AAAA"), parte("img1", 0, 0, "AAAA"), parte("img1", 0, 1000, "AAAA"), parte("img1", 0, 1, ""), parte("a b", 0, 1, "AAAA"), parte("img1", 0, 1, &"A".repeat(MAX_PARTE + 1))] {
      let s = m.tratar(1, e, 5);
      assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_invalida");
    }
  }

  #[test]
  fn pagina_nula_limpa_o_mapa_dos_jogadores() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pagina("p1", None) })), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": null })), 5);
    assert!(envios(&s, "mapa")[0].1["pagina"].is_null());
    let s = entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    assert!(envios(&s, "bemvindo")[0].1["estado"]["mapa"].is_null());
  }

  // ---------- tokens (protocolo v3) ----------
  pub(super) fn mapa_com(m: &mut Mesa, p: Value) -> Vec<Saida> {
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": p })), 5)
  }
  fn mover(m: &mut Mesa, conn: ConnId, pagina: &str, mov: Value) -> Vec<Saida> {
    m.tratar(conn, ent(json!({ "tipo": "moverTokens", "pagina": pagina, "movimentos": mov })), 10)
  }
  fn posicao(v: &Value, id: &str) -> (f64, f64) {
    let t = v["objetos"]["tokens"].as_array().unwrap().iter().find(|t| t["id"] == id).unwrap_or_else(|| panic!("sem token {id} em {v}"));
    (t["x"].as_f64().unwrap(), t["y"].as_f64().unwrap())
  }

  #[test]
  fn imagem_leva_giro_opacidade_e_espelho_dentro_dos_limites() {
    let base = |extra: Value| {
      let mut v = json!({ "tipo": "recorte", "id": "i1", "x": 1, "y": 2, "largura": 40, "altura": 30, "nome": "chefe secreto", "encaixar": true, "imagem": { "id": "img1", "mime": "video/webm", "arquivo": "C:/a.webm" } });
      v.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
      filtrar_recorte(&v).unwrap()
    };
    // sem os campos (peça antiga): sai como antes, sem eles
    let simples = base(json!({}));
    for k in ["rot", "opacidade", "espelho", "nome", "encaixar", "arquivo", "travado"] {
      assert!(!simples.to_string().contains(k), "não devia ir: {k}");
    }
    assert_eq!(simples["imagem"], json!({ "id": "img1", "mime": "video/webm" }));
    let v = base(json!({ "rot": -90, "opacidade": 0.5, "espelho": true }));
    assert_eq!((v["rot"].as_f64(), v["opacidade"].as_f64(), v["espelho"].as_bool()), (Some(270.0), Some(0.5), Some(true)));
    // absurdos: presos aos limites ou descartados
    let v = base(json!({ "rot": 1e300, "opacidade": -5, "espelho": "sim" }));
    assert!(v["rot"].as_f64().is_none_or(|g| (0.0..360.0).contains(&g)));
    assert_eq!(v["opacidade"].as_f64(), Some(0.1));
    assert!(v.get("espelho").is_none());
    let v = base(json!({ "rot": "90", "opacidade": 99 }));
    assert!(v.get("rot").is_none() && v.get("opacidade").is_none());
  }

  #[test]
  fn token_so_leva_os_campos_conhecidos_e_a_camada_do_mestre_nao_sai() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let oculto = token("oculto", 5.0, 5.0, None, "mestre");
    let s = mapa_com(&mut m, pagina_com(vec![token("t1", 50.0, 50.0, Some("a"), "todos")], vec![oculto, json!({ "id": "domestre", "x": 1, "y": 1, "tipo": "recorte", "largura": 4, "altura": 4, "nome": "planta secreta", "imagem": { "id": "img3", "mime": "image/png" } })], vec![json!({ "id": "recorte", "x": 1, "y": 1, "tipo": "recorte", "largura": 40, "altura": 30, "nome": "Ponte", "grupo": "Ponte", "imagem": { "id": "img1", "mime": "image/png", "arquivo": "C:/segredo.png" }, "travado": true, "notaDoMestre": "x" }), json!({ "id": "escondido", "x": 1, "y": 1, "tipo": "recorte", "largura": 4, "altura": 4, "oculto": true, "imagem": { "id": "img2", "mime": "image/png" } }), json!({ "id": "estranho", "x": 1, "y": 1, "tipo": "coisa" })]));
    let txt = envios(&s, "mapa")[0].1.to_string();
    for proibido in ["ameaca-secreta", "ligacao", "segredo do mestre", "notaDoMestre", "arquivoImagem", "oculto", "dono", "visBarras", "\"mestre\""] {
      assert!(!txt.contains(proibido), "vazou {proibido}: {txt}");
    }
    assert!(txt.contains("Tok t1") && txt.contains("abalado"));
    assert!(txt.contains("recorte") && txt.contains("Ponte") && txt.contains("img1"), "recortes da frente passam");
    assert!(!txt.contains("escondido") && !txt.contains("img2"), "peça escondida não sai");
    assert!(!txt.contains("estranho"), "objeto desconhecido não sai");
    assert!(!txt.contains("img3") && !txt.contains("planta secreta"), "imagem da camada do mestre não sai, nem o nome");
    // coordenada ou id inválidos: o token é descartado
    let mut ruim = token("ruim", 1.0, 1.0, None, "todos");
    ruim["x"] = json!("longe");
    let s = mapa_com(&mut m, pagina_com(vec![ruim, token("a b", 1.0, 1.0, None, "todos")], vec![], vec![]));
    assert_eq!(envios(&s, "mapa")[0].1["pagina"]["objetos"]["tokens"], json!([]));
  }

  #[test]
  fn barras_so_para_quem_pode_ver_e_meu_so_no_dono() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let toks = vec![token("todos", 10.0, 10.0, Some("a"), "todos"), token("dono", 20.0, 10.0, Some("a"), "dono"), token("so_mestre", 30.0, 10.0, Some("a"), "mestre")];
    let s = mapa_com(&mut m, pagina_com(toks, vec![], vec![]));
    let por_conn = |conn: ConnId| envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(conn)).unwrap().1["pagina"].clone();
    let tem_barras = |p: &Value, id: &str| p["objetos"]["tokens"].as_array().unwrap().iter().find(|t| t["id"] == id).unwrap().get("barras").is_some();
    let meu = |p: &Value, id: &str| p["objetos"]["tokens"].as_array().unwrap().iter().find(|t| t["id"] == id).unwrap().get("meu").is_some();
    let (ana, bia) = (por_conn(2), por_conn(3));
    assert_eq!([tem_barras(&ana, "todos"), tem_barras(&ana, "dono"), tem_barras(&ana, "so_mestre")], [true, true, false]);
    assert_eq!([tem_barras(&bia, "todos"), tem_barras(&bia, "dono"), tem_barras(&bia, "so_mestre")], [true, false, false]);
    assert!(meu(&ana, "dono") && !meu(&bia, "dono"));
    // quem entra depois recebe a mesma visão
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let c = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert!(tem_barras(c, "todos") && !tem_barras(c, "dono") && !meu(c, "todos"));
    assert!(!c.to_string().contains("\"mestre\""));
  }

  #[test]
  fn perfil_entra_com_avatar_e_recebe_a_campanha_no_bemvindo() {
    let mut m = mesa();
    let mut e = Entrar { v: VERSAO, nome: "Mestre Zé".into(), codigo: String::new(), papel: Papel::Mestre, cliente_id: "mestre1".into(), chave: Some("segredo".into()), resumo: None, retrato: None, ficha: None, avatar: None, campanha: Some(json!({ "id": "camp-1", "nome": "Reino" })), segredo: None, identidades: None, sistema: None, livros: None };
    let s = m.entrar(1, Entrar { campanha: e.campanha.take(), ..e }, 1).unwrap();
    let b = &envios(&s, "bemvindo")[0].1;
    assert_eq!(b["campanha"], json!({ "id": "camp-1", "nome": "Reino", "mestre": "Mestre Zé" }));
    let s = m.entrar(2, Entrar { v: VERSAO, nome: "Ana".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "perfil-ana".into(), chave: None, resumo: None, retrato: None, ficha: None, avatar: Some("data:image/png;base64,AAA".into()), campanha: Some(json!({ "id": "falsa", "nome": "x" })), segredo: None, identidades: None, sistema: None, livros: None }, 2).unwrap();
    let b = &envios(&s, "bemvindo")[0].1;
    assert_eq!(b["campanha"]["id"], "camp-1", "jogador não troca a campanha");
    let pres = &b["estado"]["presenca"];
    assert!(pres.as_array().unwrap().iter().any(|j| j["id"] == "perfil-ana" && j["avatar"] == "data:image/png;base64,AAA"));
    // avatar que não é imagem é descartado
    let s = m.entrar(3, Entrar { v: VERSAO, nome: "Bia".into(), codigo: "123456".into(), papel: Papel::Jogador, cliente_id: "perfil-bia".into(), chave: None, resumo: None, retrato: None, ficha: None, avatar: Some("javascript:alert(1)".into()), campanha: None, segredo: None, identidades: None, sistema: None, livros: None }, 3).unwrap();
    let pres = &envios(&s, "bemvindo")[0].1["estado"]["presenca"];
    assert!(pres.as_array().unwrap().iter().any(|j| j["id"] == "perfil-bia" && j["avatar"].is_null()));
  }

  #[test]
  fn dono_do_token_e_o_id_do_perfil_nao_o_nome() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "perfil-ana", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "perfil-outro", "Ana").unwrap(); // mesmo nome, outro perfil
    mapa_com(&mut m, pagina_com(vec![token("t", 25.0, 25.0, Some("perfil-ana"), "todos")], vec![], vec![]));
    let s = mover(&mut m, 3, "p1", json!([{ "id": "t", "x": 75.0, "y": 25.0 }]));
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "token_alheio");
    let s = mover(&mut m, 2, "p1", json!([{ "id": "t", "x": 75.0, "y": 25.0 }]));
    assert!(envios(&s, "erro").is_empty());
  }

  #[test]
  fn jogador_move_o_proprio_token_e_todos_recebem() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(&mut m, pagina_com(vec![token("ana", 25.0, 25.0, Some("a"), "todos"), token("bia", 75.0, 25.0, Some("b"), "todos")], vec![], vec![]));
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 125.0, "y": 75.0 }]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    let t = envios(&s, "tokensMovidos");
    assert_eq!(t.len(), 1);
    assert_eq!(t[0].0, Alvo::Todos);
    assert_eq!(t[0].1["movimentos"][0]["x"], 125.0);
    // o servidor guarda: quem entra depois já vê o token no lugar novo
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    assert_eq!(posicao(&envios(&s, "bemvindo")[0].1["estado"]["mapa"], "ana"), (125.0, 75.0));
  }

  // ---------- colocarToken (protocolo v7) ----------
  fn motivo_do_erro(s: &[Saida]) -> Option<String> {
    envios(s, "erro").first().and_then(|(_, v)| v["motivo"].as_str().map(String::from))
  }
  fn colocar(m: &mut Mesa, conn: ConnId, pagina: &str, x: f64, y: f64) -> Vec<Saida> {
    m.tratar(conn, ent(json!({ "tipo": "colocarToken", "pagina": pagina, "x": x, "y": y, "celulas": 1 })), 10)
  }

  #[test]
  fn jogador_coloca_o_proprio_token_dono_e_o_id_do_perfil() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    let s = colocar(&mut m, 2, "p1", 125.0, 75.0);
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    let criado = envios(&s, "tokenCriado");
    assert_eq!(criado.len(), 1);
    assert_eq!(criado[0].0, Alvo::Mestres);
    assert_eq!(criado[0].1["token"]["dono"], "a");
    assert_eq!(criado[0].1["token"]["nome"], "Pers Ana");
    assert_eq!(criado[0].1["token"]["celulas"], 1);
    // cada jogador recebe a página dele: a Ana vê o token como "meu", a Bia não
    let mapas = envios(&s, "mapa");
    assert_eq!(mapas.len(), 2);
    let da = |c: ConnId| mapas.iter().find(|(a, _)| *a == Alvo::Conn(c)).unwrap().1.clone();
    assert_eq!(da(2)["pagina"]["objetos"]["tokens"][0]["meu"], true);
    assert!(da(3)["pagina"]["objetos"]["tokens"][0].get("meu").is_none());
    assert!(da(3)["pagina"]["objetos"]["tokens"][0].get("dono").is_none());
    // quem entra depois já vê o token
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    assert_eq!(posicao(&envios(&s, "bemvindo")[0].1["estado"]["mapa"], "pj-1"), (125.0, 75.0));
  }

  #[test]
  fn colocar_de_novo_move_o_token_existente_sem_duplicar() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    colocar(&mut m, 2, "p1", 25.0, 25.0);
    let s = colocar(&mut m, 2, "p1", 175.0, 125.0);
    assert!(envios(&s, "tokenCriado").is_empty());
    assert_eq!(envios(&s, "tokensMovidos").len(), 1);
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let mapa = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert_eq!(mapa["objetos"]["tokens"].as_array().unwrap().len(), 1);
    assert_eq!(posicao(mapa, "pj-1"), (175.0, 125.0));
  }

  #[test]
  fn colocar_token_so_vale_para_jogador_na_pagina_atual_e_dentro_do_canvas() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    assert_eq!(motivo_do_erro(&colocar(&mut m, 1, "p1", 10.0, 10.0)).as_deref(), Some("sem_permissao"));
    assert_eq!(motivo_do_erro(&colocar(&mut m, 2, "outra", 10.0, 10.0)).as_deref(), Some("pagina_invalida"));
    assert_eq!(motivo_do_erro(&colocar(&mut m, 2, "p1", -1.0, 10.0)).as_deref(), Some("token_invalido"));
    assert_eq!(motivo_do_erro(&colocar(&mut m, 2, "p1", 99999.0, 10.0)).as_deref(), Some("token_invalido"));
    assert!(serde_json::from_value::<Entrada>(json!({ "tipo": "colocarToken", "pagina": "p1", "x": "a", "y": 1 })).is_err());
    // nenhum token foi criado
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    assert_eq!(envios(&s, "bemvindo")[0].1["estado"]["mapa"]["objetos"]["tokens"], json!([]));
  }

  #[test]
  fn categoria_de_tamanho_do_token_passa_ao_jogador_e_lixo_vira_medio() {
    // Y14: Pequeno/Minúsculo ocupam 1 quadrado mas se desenham menores; o jogador precisa saber a categoria
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    let s = m.tratar(2, ent(json!({ "tipo": "colocarToken", "pagina": "p1", "x": 10.0, "y": 10.0, "celulas": 1, "categoria": "pequeno" })), 10);
    assert_eq!(envios(&s, "tokenCriado")[0].1["token"]["categoria"], "pequeno");
    // o que o mestre guarda na página volta com a categoria para quem entra depois
    let mut p = pagina_com(vec![token("mini", 25.0, 25.0, None, "todos"), token("raro", 75.0, 25.0, None, "todos")], vec![], vec![]);
    p["objetos"]["tokens"][0]["categoria"] = json!("minusculo");
    p["objetos"]["tokens"][1]["categoria"] = json!("<script>");
    mapa_com(&mut m, p);
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let mapa = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert_eq!(mapa["objetos"]["tokens"][0]["categoria"], "minusculo");
    assert_eq!(mapa["objetos"]["tokens"][1]["categoria"], "medio");
  }

  #[test]
  fn colocar_token_nao_cria_em_camada_oculta_nem_se_ja_ha_um_na_frente_e_limita_o_tamanho() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut p = pagina_com(vec![], vec![], vec![token("alto", 9.0, 9.0, Some("a"), "todos")]);
    mapa_com(&mut m, p.clone());
    assert_eq!(motivo_do_erro(&colocar(&mut m, 2, "p1", 10.0, 10.0)).as_deref(), Some("token_ja_existe"));
    p = pagina_com(vec![], vec![], vec![]);
    p["camadas"]["tokens"]["visivel"] = json!(false);
    mapa_com(&mut m, p);
    assert_eq!(motivo_do_erro(&colocar(&mut m, 2, "p1", 10.0, 10.0)).as_deref(), Some("camada_oculta"));
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    let s = m.tratar(2, ent(json!({ "tipo": "colocarToken", "pagina": "p1", "x": 10.0, "y": 10.0, "celulas": 99 })), 10);
    assert_eq!(envios(&s, "tokenCriado")[0].1["token"]["celulas"], 4);
  }

  #[test]
  fn posicao_livre_chega_fracionada_e_livre_encaixar_passam_na_pagina() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut pg = pagina_com(vec![token("ana", 25.0, 25.0, Some("a"), "todos")], vec![], vec![]);
    pg["grade"]["encaixar"] = json!(false);
    pg["objetos"]["tokens"][0]["livre"] = json!(true);
    mapa_com(&mut m, pg);
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 61.25, "y": 33.5 }]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    let t = envios(&s, "tokensMovidos");
    assert_eq!(t[0].1["movimentos"][0]["x"], 61.25);
    assert_eq!(t[0].1["movimentos"][0]["y"], 33.5);
    // quem entra depois vê a posição fracionária, o token livre e a página sem encaixe
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let estado = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert_eq!(posicao(estado, "ana"), (61.25, 33.5));
    assert_eq!(estado["grade"]["encaixar"], false);
    assert_eq!(estado["objetos"]["tokens"][0]["livre"], true);
  }

  #[test]
  fn pagina_sem_os_campos_novos_encaixa_e_token_nao_e_livre() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    mapa_com(&mut m, pagina_com(vec![token("ana", 25.0, 25.0, None, "todos")], vec![], vec![]));
    let s = entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let estado = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert_eq!(estado["grade"]["encaixar"], true);
    assert_eq!(estado["objetos"]["tokens"][0]["livre"], false);
  }

  #[test]
  fn token_travado_pelo_mestre_nao_anda_nem_para_o_dono() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut travado = token("ana", 25.0, 25.0, Some("a"), "todos");
    travado["travado"] = json!(true);
    mapa_com(&mut m, pagina_com(vec![travado], vec![], vec![]));
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 100.0, "y": 100.0 }]));
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "token_travado");
    assert!(envios(&s, "tokensMovidos").is_empty());
    mapa_com(&mut m, pagina_com(vec![token("ana", 25.0, 25.0, Some("a"), "todos")], vec![], vec![]));
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 100.0, "y": 100.0 }]));
    assert_eq!(envios(&s, "tokensMovidos").len(), 1);
  }

  #[test]
  fn jogador_nao_move_token_alheio_da_camada_mestre_ou_da_frente() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(
      &mut m,
      pagina_com(vec![token("ana", 25.0, 25.0, Some("a"), "todos"), token("solto", 75.0, 25.0, None, "todos")], vec![token("escondido", 5.0, 5.0, Some("a"), "todos")], vec![token("alto", 9.0, 9.0, Some("a"), "todos")]),
    );
    let motivo = |s: &[Saida]| envios(s, "erro").first().map(|e| e.1["motivo"].as_str().unwrap().to_string());
    // de outro jogador, sem dono, da camada Mestre (nem existe para o servidor) e da Frente: tudo recusado
    for (quem, id) in [(3, "ana"), (2, "solto"), (2, "escondido"), (2, "alto"), (2, "nao-existe")] {
      let s = mover(&mut m, quem, "p1", json!([{ "id": id, "x": 100.0, "y": 100.0 }]));
      assert_eq!(motivo(&s).as_deref(), Some("token_alheio"), "{id}");
      assert!(envios(&s, "tokensMovidos").is_empty());
      let resync = envios(&s, "mapa");
      assert_eq!(resync[0].0, Alvo::Conn(quem), "o jogador recebe a página como está");
    }
    // tudo ou nada: um movimento válido junto com um alheio não move nenhum
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 100.0, "y": 100.0 }, { "id": "solto", "x": 100.0, "y": 100.0 }]));
    assert_eq!(motivo(&s).as_deref(), Some("token_alheio"));
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let mapa = &envios(&s, "bemvindo")[0].1["estado"]["mapa"];
    assert_eq!(posicao(mapa, "ana"), (25.0, 25.0));
    assert_eq!(posicao(mapa, "solto"), (75.0, 25.0));
    // o mestre não usa este caminho; página errada, fora do canvas, repetido e vazio
    assert_eq!(motivo(&mover(&mut m, 1, "p1", json!([{ "id": "ana", "x": 1.0, "y": 1.0 }]))).as_deref(), Some("sem_permissao"));
    assert_eq!(motivo(&mover(&mut m, 2, "outra", json!([{ "id": "ana", "x": 1.0, "y": 1.0 }]))).as_deref(), Some("pagina_invalida"));
    assert_eq!(motivo(&mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 99999.0, "y": 1.0 }]))).as_deref(), Some("token_invalido"));
    assert_eq!(motivo(&mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": -1.0, "y": 1.0 }]))).as_deref(), Some("token_invalido"));
    assert_eq!(motivo(&mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 1.0, "y": 1.0 }, { "id": "ana", "x": 2.0, "y": 2.0 }]))).as_deref(), Some("token_invalido"));
    assert_eq!(motivo(&mover(&mut m, 2, "p1", json!([]))).as_deref(), Some("token_invalido"));
    assert!(serde_json::from_value::<Entrada>(json!({ "tipo": "moverTokens", "pagina": "p1", "movimentos": [{ "id": "ana", "x": "a", "y": 1 }] })).is_err());
  }

  #[test]
  fn token_na_camada_escondida_ou_de_outra_pagina_nao_e_movel() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut p = pagina_com(vec![token("ana", 25.0, 25.0, Some("a"), "todos")], vec![], vec![]);
    p["camadas"]["tokens"]["visivel"] = json!(false);
    mapa_com(&mut m, p);
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 100.0, "y": 100.0 }]));
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "token_alheio", "camada Tokens escondida: nada a mover");
  }

  #[test]
  fn ping_chega_ao_mestre_e_aos_jogadores_da_pagina_e_so_o_mestre_puxa() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    mapa_com(&mut m, pagina("p1", None));
    let ping = |m: &mut Mesa, conn: ConnId, pagina: &str, puxar: bool, agora: u64| m.tratar(conn, ent(json!({ "tipo": "pingMapa", "pagina": pagina, "x": 10.0, "y": 20.0, "puxar": puxar })), agora);
    let s = ping(&mut m, 2, "p1", true, 1000);
    let e = envios(&s, "pingMapa");
    assert_eq!(e.len(), 2);
    assert!(e.iter().any(|x| x.0 == Alvo::Mestres) && e.iter().any(|x| x.0 == Alvo::Jogadores));
    assert_eq!(e[0].1["puxar"], false, "jogador não puxa a visão de ninguém");
    assert_eq!(e[0].1["de"], "Ana");
    let s = ping(&mut m, 1, "p1", true, 2000);
    assert_eq!(envios(&s, "pingMapa")[0].1["puxar"], true);
    assert_eq!(envios(&s, "pingMapa")[0].1["papel"], "mestre");
    // ping em outra página (que não é a dos jogadores): só o mestre vê
    let s = ping(&mut m, 1, "outra", true, 3000);
    let e = envios(&s, "pingMapa");
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].0, Alvo::Mestres);
    // muito rápido: descartado
    assert!(ping(&mut m, 2, "p1", false, 1100).is_empty());
    // valores inválidos
    let s = m.tratar(2, ent(json!({ "tipo": "pingMapa", "pagina": "p1", "x": 1e12, "y": 0 })), 9000);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "valor_invalido");
    let s = m.tratar(2, ent(json!({ "tipo": "pingMapa", "pagina": "a b", "x": 1, "y": 0 })), 9000);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "pagina_invalida");
  }

  #[test]
  fn audio_so_o_mestre_define_e_quem_entra_depois_recebe() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let est = json!({ "faixa": { "id": "f1", "nome": "Taverna", "video": "jNQXAC9IVRw", "x": 1 }, "tocando": true, "pos": 12.5, "volume": 150, "repetir": false, "lixo": 1 });
    let s = m.tratar(2, ent(json!({ "tipo": "audio", "estado": est.clone() })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    let s = m.tratar(1, ent(json!({ "tipo": "audio", "estado": est })), 5);
    let e = envios(&s, "audio");
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].0, Alvo::Jogadores);
    assert_eq!(e[0].1["estado"]["volume"], 100, "volume limitado");
    assert!(e[0].1["estado"]["faixa"].get("x").is_none() && e[0].1["estado"].get("lixo").is_none(), "só campos conhecidos");
    for ruim in [json!({ "faixa": { "id": "f1", "nome": "x", "video": "curto" } }), json!({ "faixa": { "id": "a b", "nome": "x", "video": "jNQXAC9IVRw" } }), json!({ "faixa": { "id": "f1", "nome": "x", "video": "jNQXAC9IVRw" }, "pos": -1 })] {
      let s = m.tratar(1, ent(json!({ "tipo": "audio", "estado": ruim })), 6);
      assert_eq!(envios(&s, "erro")[0].1["motivo"], "audio_invalido");
    }
    let s = entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    let b = envios(&s, "bemvindo");
    assert_eq!(b[0].1["estado"]["audio"]["faixa"]["video"], "jNQXAC9IVRw", "quem entra no meio já recebe o que toca");
    let s = m.tratar(1, ent(json!({ "tipo": "audio", "estado": null })), 7);
    assert!(envios(&s, "audio")[0].1["estado"].is_null());
  }

  #[test]
  fn iniciativa_nao_mostra_ao_jogador_o_que_ele_nao_ve() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    // t1 visível (camada Tokens); "oculto" está na camada do Mestre
    m.tratar(1, ent(json!({ "tipo": "mapa", "pagina": pagina_com(vec![token("t1", 1.0, 1.0, None, "todos")], vec![token("oculto", 2.0, 2.0, None, "todos")], vec![]) })), 5);
    m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Goblin secreto", "valor": 20, "token": "oculto" })), 5);
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Orc", "valor": 10, "token": "t1" })), 5);
    let e = envios(&s, "iniciativa");
    let mestre = e.iter().find(|x| x.0 == Alvo::Mestres).unwrap();
    let jog = e.iter().find(|x| x.0 == Alvo::Jogadores).unwrap();
    assert_eq!(mestre.1["estado"]["entradas"].as_array().unwrap().len(), 2);
    assert!(!jog.1.to_string().contains("secreto") && !jog.1.to_string().contains("oculto"), "jogador não pode ver o oculto: {}", jog.1);
    assert_eq!(jog.1["estado"]["entradas"].as_array().unwrap().len(), 1);
    // iniciar: a vez é do Goblin (oculto, valor 20); o jogador vê a vez no Orc, sem índice fora da lista
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "iniciar" })), 5);
    let jog = envios(&s, "iniciativa").into_iter().find(|x| x.0 == Alvo::Jogadores).unwrap();
    assert_eq!(jog.1["estado"]["turno"], 0);
    // quem entra depois também recebe a lista filtrada
    let s = entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    assert!(!envios(&s, "bemvindo")[0].1.to_string().contains("secreto"));
  }

  #[test]
  fn iniciativa_guarda_o_token_do_mestre() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Goblin 1", "valor": 12, "token": "t1" })), 5);
    assert_eq!(envios(&s, "iniciativa")[0].1["estado"]["entradas"][0]["token"], "t1");
    let s = m.tratar(1, ent(json!({ "tipo": "iniciativa", "acao": "adicionar", "nome": "Goblin 2", "valor": 10, "token": "a b" })), 5);
    assert!(envios(&s, "iniciativa")[0].1["estado"]["entradas"][1]["token"].is_null(), "id inválido é descartado");
  }

  #[test]
  fn imagem_de_token_so_vai_ao_jogador_se_o_token_for_publico() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut publico = token("pub", 25.0, 25.0, None, "todos");
    publico["imagem"] = json!({ "id": "imgpub", "arquivo": "mapas/m/pub.webp", "mime": "image/webp" });
    let mut escondido = token("esc", 75.0, 25.0, None, "todos");
    escondido["imagem"] = json!({ "id": "imgesc", "arquivo": "mapas/m/esc.webp", "mime": "image/webp" });
    let s = mapa_com(&mut m, pagina_com(vec![publico], vec![escondido], vec![]));
    let faltas: Vec<String> = envios(&s, "faltaImagem").iter().map(|e| e.1["id"].as_str().unwrap().to_string()).collect();
    assert_eq!(faltas, vec!["imgpub".to_string()], "o servidor só pede ao mestre a imagem de token público");
    assert!(envios(&s, "mapa")[0].1.to_string().contains("imgpub"));
    assert!(!texto_tudo(&s).contains("imgesc") && !texto_tudo(&s).contains("pub.webp"));
    m.tratar(1, parte("imgpub", 0, 1, "AAAA"), 5);
    m.tratar(1, parte("imgesc", 0, 1, "BBBB"), 5);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imgpub" })), 5);
    assert_eq!(envios(&s, "imagemParte").len(), 1);
    let s = m.tratar(2, ent(json!({ "tipo": "pedirImagem", "id": "imgesc" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "imagem_indisponivel");
    assert!(!texto_tudo(&s).contains("BBBB"));
  }

  // ---------- luz dinâmica (protocolo v9) ----------
  /// página 10x8 (500x400) com uma parede vertical em x=250 (inteira) e uma porta em x=350, y 100..200
  fn pagina_com_luz(ativa: bool, aberta: bool, trancada: bool, abrem: bool) -> Value {
    let mut pg = pagina_com(vec![token("ana", 275.0, 125.0, Some("a"), "todos"), token("bia", 75.0, 125.0, Some("b"), "todos")], vec![], vec![]);
    pg["luz"] = json!({
      "ativa": ativa, "jogadoresAbremPortas": abrem, "nevoaVersao": 2,
      "paredes": [
        { "id": "muro", "tipo": "parede", "pontos": [{ "x": 250.0, "y": 0.0 }, { "x": 250.0, "y": 400.0 }], "segredoDoMestre": "x" },
        { "id": "janela", "tipo": "janela", "pontos": [{ "x": 0.0, "y": 300.0 }, { "x": 100.0, "y": 300.0 }] },
        { "id": "porta", "tipo": "porta", "pontos": [{ "x": 350.0, "y": 100.0 }, { "x": 350.0, "y": 200.0 }], "aberta": aberta, "trancada": trancada },
        { "id": "ruim", "tipo": "canhao", "pontos": [{ "x": 0.0, "y": 0.0 }, { "x": 1.0, "y": 1.0 }] },
        { "id": "a b", "tipo": "parede", "pontos": [{ "x": 0.0, "y": 0.0 }, { "x": 1.0, "y": 1.0 }] },
        { "id": "curta", "tipo": "parede", "pontos": [{ "x": 0.0, "y": 0.0 }] }
      ],
    });
    pg
  }
  fn porta_alternar(m: &mut Mesa, conn: ConnId, id: &str) -> Vec<Saida> {
    m.tratar(conn, ent(json!({ "tipo": "alternarPorta", "pagina": "p1", "id": id })), 10)
  }

  #[test]
  fn luz_vai_na_pagina_filtrada_e_desligada_nao_leva_parede_nenhuma() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let s = mapa_com(&mut m, pagina_com_luz(true, false, false, true));
    let luz = &envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(2)).unwrap().1["pagina"]["luz"];
    assert_eq!(luz["ativa"], true);
    assert_eq!(luz["nevoaVersao"], 2);
    let ids: Vec<&str> = luz["paredes"].as_array().unwrap().iter().map(|w| w["id"].as_str().unwrap()).collect();
    assert_eq!(ids, ["muro", "janela", "porta"], "lixo (tipo inválido, id inválido, 1 ponto) é descartado");
    assert!(!luz.to_string().contains("segredoDoMestre"), "campo desconhecido não passa");
    // luz desligada: nenhuma parede vai ao jogador
    let s = mapa_com(&mut m, pagina_com_luz(false, false, false, true));
    let luz = &envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(2)).unwrap().1["pagina"]["luz"];
    assert_eq!(luz["paredes"], json!([]));
    assert_eq!(luz["ativa"], false);
  }

  #[test]
  fn parede_porta_fechada_e_janela_barram_o_arrasto_porta_aberta_nao() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(&mut m, pagina_com_luz(true, false, false, true));
    // Ana (x=275) anda para a esquerda atravessando o muro em x=250
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 225.0, "y": 125.0 }]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("bloqueado"));
    assert!(envios(&s, "tokensMovidos").is_empty());
    // andar do mesmo lado do muro vale
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 275.0, "y": 175.0 }]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    // a janela (y=300, x 0..100) também barra o movimento
    let s = mover(&mut m, 3, "p1", json!([{ "id": "bia", "x": 75.0, "y": 325.0 }]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("bloqueado"));
    // porta fechada em x=350 (y 100..200): Ana vai de 275 para 425 pela porta e é barrada
    let s = mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 425.0, "y": 150.0 }]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("bloqueado"));
    // com a porta aberta passa
    let mut m2 = mesa();
    entrar_mestre(&mut m2, 1).unwrap();
    entrar_jogador(&mut m2, 2, "a", "Ana").unwrap();
    mapa_com(&mut m2, pagina_com_luz(true, true, false, true));
    let s = mover(&mut m2, 2, "p1", json!([{ "id": "ana", "x": 425.0, "y": 150.0 }]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    // luz desligada: nada barra
    let mut m3 = mesa();
    entrar_mestre(&mut m3, 1).unwrap();
    entrar_jogador(&mut m3, 2, "a", "Ana").unwrap();
    mapa_com(&mut m3, pagina_com_luz(false, false, false, true));
    let s = mover(&mut m3, 2, "p1", json!([{ "id": "ana", "x": 225.0, "y": 125.0 }]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
  }

  #[test]
  fn jogador_abre_porta_ao_lado_do_token_e_todos_sao_avisados() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(&mut m, pagina_com_luz(true, false, false, true));
    // Ana está a 75 px da porta (275 -> 350): ao alcance. Bia está longe (75 -> 350 = 275 px).
    let s = porta_alternar(&mut m, 2, "porta");
    let a = envios(&s, "portaAlternada");
    assert_eq!(a.len(), 1);
    assert_eq!(a[0].0, Alvo::Todos);
    assert_eq!(a[0].1["aberta"], true);
    // o servidor guarda: quem entra depois já vê a porta aberta, e o arrasto passa
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    let porta = envios(&s, "bemvindo")[0].1["estado"]["mapa"]["luz"]["paredes"].as_array().unwrap().iter().find(|w| w["id"] == "porta").unwrap().clone();
    assert_eq!(porta["aberta"], true);
    assert!(envios(&mover(&mut m, 2, "p1", json!([{ "id": "ana", "x": 425.0, "y": 150.0 }])), "erro").is_empty());
    // fecha de novo
    let s = porta_alternar(&mut m, 2, "porta");
    assert_eq!(envios(&s, "portaAlternada")[0].1["aberta"], false);
    // Bia, longe, é recusada
    let s = porta_alternar(&mut m, 3, "porta");
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("porta_longe"));
    assert!(envios(&s, "portaAlternada").is_empty());
  }

  #[test]
  fn porta_recusas_trancada_proibida_inexistente_e_mestre() {
    // (luz ligada, porta trancada, jogadores abrem, id pedido, erro esperado)
    let casos: [(bool, bool, bool, &str, &str); 4] = [
      (true, true, true, "porta", "porta_trancada"),
      (true, false, false, "porta", "porta_proibida"),
      (true, false, true, "muro", "porta_invalida"),
      (false, false, true, "porta", "porta_invalida"),
    ];
    for (ativa, trancada, abrem, id, esperado) in casos {
      let mut m = mesa();
      entrar_mestre(&mut m, 1).unwrap();
      entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
      mapa_com(&mut m, pagina_com_luz(ativa, false, trancada, abrem));
      let s = porta_alternar(&mut m, 2, id);
      assert_eq!(motivo_do_erro(&s).as_deref(), Some(esperado), "{esperado}");
      assert!(envios(&s, "portaAlternada").is_empty());
    }
    // o mestre não usa a mensagem (ele edita a página e a reenvia)
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    mapa_com(&mut m, pagina_com_luz(true, false, false, true));
    assert_eq!(motivo_do_erro(&porta_alternar(&mut m, 1, "porta")).as_deref(), Some("sem_permissao"));
    // página errada
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    mapa_com(&mut m, pagina_com_luz(true, false, false, true));
    let s = m.tratar(2, ent(json!({ "tipo": "alternarPorta", "pagina": "outra", "id": "porta" })), 10);
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("pagina_invalida"));
  }

  #[test]
  fn alcance_de_visao_do_token_passa_na_pagina() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut t = token("ana", 25.0, 25.0, Some("a"), "todos");
    t["alcanceVisao"] = json!(6.5);
    let s = mapa_com(&mut m, pagina_com(vec![t], vec![], vec![]));
    let tok = &envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(2)).unwrap().1["pagina"]["objetos"]["tokens"][0];
    assert_eq!(tok["alcanceVisao"], 6.5);
  }

  #[test]
  fn nevoa_manual_lista_branca_e_limites() {
    let n = filtrar_nevoa(Some(&json!({
      "cobertaTudo": true,
      "tracos": [
        { "modo": "revelar", "forma": "pincel", "raio": 99999, "pontos": [{ "x": 1.0, "y": 2.0 }], "extra": "x" },
        { "modo": "cobrir", "forma": "retangulo", "pontos": [{ "x": 0.0, "y": 0.0 }, { "x": 5.0, "y": 5.0 }, { "x": 9.0, "y": 9.0 }] },
        { "modo": "cobrir", "forma": "poligono", "pontos": [{ "x": 0.0, "y": 0.0 }, { "x": 5.0, "y": 5.0 }] },
        { "modo": "sumir", "forma": "pincel", "pontos": [{ "x": 0.0, "y": 0.0 }] },
        { "modo": "cobrir", "forma": "circulo", "pontos": [{ "x": 0.0, "y": 0.0 }] }
      ]
    })));
    assert_eq!(n["cobertaTudo"], true);
    let t = n["tracos"].as_array().unwrap();
    assert_eq!(t.len(), 2, "poligono com 2 pontos, modo e forma invalidos caem");
    assert_eq!(t[0]["raio"], 2000.0);
    assert!(!n.to_string().contains("extra"));
    assert_eq!(t[1]["pontos"].as_array().unwrap().len(), 2, "retangulo guarda so 2 cantos");
    // limite de pontos no total
    let muitos: Vec<Value> = (0..30).map(|_| json!({ "modo": "cobrir", "forma": "pincel", "pontos": (0..300).map(|i| json!({ "x": i, "y": 0 })).collect::<Vec<_>>() })).collect();
    let n = filtrar_nevoa(Some(&json!({ "tracos": muitos })));
    assert_eq!(n["tracos"].as_array().unwrap().len(), 26, "8000 pontos / 300");
    // vai na pagina com a luz desligada
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut pg = pagina_com_luz(false, false, false, true);
    pg["luz"]["nevoa"] = json!({ "cobertaTudo": true, "tracos": [] });
    let s = mapa_com(&mut m, pg);
    let luz = &envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(2)).unwrap().1["pagina"]["luz"];
    assert_eq!(luz["nevoa"]["cobertaTudo"], true);
    assert_eq!(luz["paredes"], json!([]));
  }

  #[test]
  fn luz_parte_b_fontes_ambiente_visao_e_notas() {
    let ligada = filtrar_luz(Some(&json!({
      "ativa": true, "ambiente": "escuro",
      "fontes": [
        { "id": "f1", "tipo": "tocha", "x": 10.0, "y": 20.0, "plena": 6, "penumbra": 3, "tokenId": "ana", "extra": "x" },
        { "id": "f2", "tipo": "naoexiste", "x": 1.0, "y": 1.0 },
        { "id": "f1", "tipo": "luz", "x": 1.0, "y": 1.0 },
        { "id": "f3", "tipo": "lampiao", "x": 5.0, "y": 5.0, "plena": 9999, "apagada": true },
      ],
    })));
    assert_eq!(ligada["ambiente"], "escuro");
    let f = ligada["fontes"].as_array().unwrap();
    assert_eq!(f.len(), 2, "tipo inválido e id repetido saem");
    assert_eq!(f[0], json!({ "id": "f1", "tipo": "tocha", "x": 10.0, "y": 20.0, "plena": 6.0, "penumbra": 3.0, "tokenId": "ana" }));
    assert_eq!(f[1]["plena"], 100.0);
    assert_eq!(f[1]["apagada"], true);
    // desligada: nada de fontes nem ambiente
    let off = filtrar_luz(Some(&json!({ "ativa": false, "ambiente": "escuro", "fontes": [{ "id": "f1", "tipo": "tocha", "x": 1.0, "y": 1.0 }] })));
    assert_eq!(off["ambiente"], "claro");
    assert!(off["fontes"].as_array().unwrap().is_empty());
    // token: visão passa, notas não
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    let mut t = token("ana", 25.0, 25.0, Some("a"), "todos");
    t["visaoEscuro"] = json!(6);
    t["visaoPenumbra"] = json!(0);
    t["notas"] = json!("segredo do mestre");
    let s = mapa_com(&mut m, pagina_com(vec![t], vec![], vec![]));
    let tok = &envios(&s, "mapa").into_iter().find(|(a, _)| *a == Alvo::Conn(2)).unwrap().1["pagina"]["objetos"]["tokens"][0];
    assert_eq!(tok["visaoEscuro"], 6.0);
    assert!(tok["visaoPenumbra"].is_null());
    assert!(tok.get("notas").is_none());
  }

  // ---------- desenhos compartilhados (protocolo v11) ----------
  fn traco(id: &str) -> Value {
    json!({ "id": id, "tipo": "livre", "pontos": [{ "x": 1.0, "y": 2.0 }, { "x": 30.0, "y": 40.0 }], "estilo": { "traco": "#e05555", "preenchimento": null, "espessura": 4 }, "dono": "falso", "autor": "Falso" })
}
  fn desenhos(m: &mut Mesa, conn: ConnId, acao: &str, itens: Value) -> Vec<Saida> {
    let campo = if acao == "apagar" { "ids" } else { "desenhos" };
    m.tratar(conn, ent(json!({ "tipo": "desenhos", "pagina": "p1", "acao": acao, campo: itens })), 10)
  }
  fn mesa_com_tres() -> Mesa {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar_jogador(&mut m, 2, "a", "Ana").unwrap();
    entrar_jogador(&mut m, 3, "b", "Bia").unwrap();
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    m
  }
  fn desenhos_do_jogador(m: &mut Mesa, id: &str, conn: ConnId) -> Vec<Value> {
    let s = m.tratar(conn, ent(json!({ "tipo": "pedirImagem", "id": "x" })), 10);
    let _ = s;
    m.mapa.as_ref().and_then(|p| p.get("desenhos")).and_then(Value::as_array).cloned().unwrap_or_default().into_iter().filter(|d| d["dono"] == id).collect()
  }

  #[test]
  fn jogador_desenha_para_todos_e_o_servidor_define_o_dono() {
    let mut m = mesa_com_tres();
    let s = desenhos(&mut m, 2, "novo", json!([traco("d1")]));
    assert!(envios(&s, "erro").is_empty(), "{s:?}");
    let e = envios(&s, "desenhos");
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].0, Alvo::Todos);
    assert_eq!(e[0].1["acao"], "novo");
    assert_eq!(e[0].1["deId"], "a");
    assert_eq!(e[0].1["desenhos"][0]["dono"], "a"); // o "dono" mandado pelo cliente é ignorado
    assert_eq!(e[0].1["desenhos"][0]["autor"], "Ana");
    // quem entra depois (ou reconecta) já recebe, na página
    let s = entrar_jogador(&mut m, 4, "c", "Caio").unwrap();
    assert_eq!(envios(&s, "bemvindo")[0].1["estado"]["mapa"]["desenhos"][0]["id"], "d1");
    assert_eq!(desenhos_do_jogador(&mut m, "a", 2).len(), 1);
  }

  #[test]
  fn so_o_dono_e_o_mestre_mudam_e_apagam() {
    let mut m = mesa_com_tres();
    desenhos(&mut m, 2, "novo", json!([traco("d1")]));
    // outro jogador não apaga nem muda nem sobrescreve
    let s = desenhos(&mut m, 3, "apagar", json!(["d1"]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("desenho_alheio"));
    assert!(envios(&s, "desenhos").is_empty());
    let s = desenhos(&mut m, 3, "mudar", json!([traco("d1")]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("desenho_alheio"));
    let s = desenhos(&mut m, 3, "novo", json!([traco("d1")]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("desenho_alheio"));
    assert_eq!(desenhos_do_jogador(&mut m, "a", 2).len(), 1);
    // o dono muda (o dono e o autor continuam os dele) e apaga
    let mut novo = traco("d1");
    novo["pontos"] = json!([{ "x": 5.0, "y": 5.0 }]);
    let s = desenhos(&mut m, 2, "mudar", json!([novo]));
    assert_eq!(envios(&s, "desenhos")[0].1["desenhos"][0]["dono"], "a");
    let s = desenhos(&mut m, 2, "apagar", json!(["d1"]));
    assert_eq!(envios(&s, "desenhos")[0].1["ids"][0], "d1");
    assert!(desenhos_do_jogador(&mut m, "a", 2).is_empty());
    // o mestre apaga o de qualquer um
    desenhos(&mut m, 3, "novo", json!([traco("d2")]));
    let s = desenhos(&mut m, 1, "apagar", json!(["d2", "nao-existe"]));
    assert_eq!(envios(&s, "desenhos")[0].1["ids"], json!(["d2"]));
  }

  #[test]
  fn desenho_do_mestre_vale_dono_mestre_e_validacao_e_limites() {
    let mut m = mesa_com_tres();
    let s = desenhos(&mut m, 1, "novo", json!([traco("m1")]));
    assert_eq!(envios(&s, "desenhos")[0].1["desenhos"][0]["dono"], "mestre");
    // invalidos: tipo desconhecido, cor, pontos demais, texto grande, medida
    for ruim in [
      json!({ "id": "x", "tipo": "medida", "forma": "linha", "a": { "x": 0, "y": 0 }, "b": { "x": 1, "y": 1 } }),
      json!({ "id": "x", "tipo": "livre", "pontos": [{ "x": 0, "y": 0 }], "estilo": { "traco": "vermelho", "preenchimento": null, "espessura": 4 } }),
      json!({ "id": "x", "tipo": "livre", "pontos": Vec::<Value>::new(), "estilo": { "traco": "#fff", "preenchimento": null, "espessura": 4 } }),
      json!({ "id": "x", "tipo": "livre", "pontos": (0..601).map(|i| json!({ "x": i, "y": 0 })).collect::<Vec<_>>(), "estilo": { "traco": "#fff", "preenchimento": null, "espessura": 4 } }),
      json!({ "id": "x", "tipo": "texto", "x": 0, "y": 0, "texto": "a".repeat(501), "cor": "#fff", "fundo": null, "fonte": "inter", "tamanho": 20 }),
      json!({ "id": "x y", "tipo": "linha", "a": { "x": 0, "y": 0 }, "b": { "x": 1, "y": 1 }, "estilo": { "traco": "#fff", "preenchimento": null, "espessura": 4 } }),
    ] {
      let s = desenhos(&mut m, 2, "novo", json!([ruim]));
      assert_eq!(motivo_do_erro(&s).as_deref(), Some("desenho_invalido"));
    }
    let texto = json!({ "id": "t1", "tipo": "texto", "x": 0, "y": 0, "texto": "Olá\nmesa", "cor": "#ffffff", "fundo": null, "fonte": "estranha", "tamanho": 20, "negrito": true });
    let s = desenhos(&mut m, 2, "novo", json!([texto]));
    assert_eq!(envios(&s, "desenhos")[0].1["desenhos"][0]["fonte"], "inter");
    // limite por dono (150) e por mensagem (50)
    let muitos: Vec<Value> = (0..51).map(|i| traco(&format!("z{i}"))).collect();
    assert_eq!(motivo_do_erro(&desenhos(&mut m, 2, "novo", json!(muitos))).as_deref(), Some("desenho_invalido"));
    for lote in 0..3 {
      let l: Vec<Value> = (0..50).map(|i| traco(&format!("w{lote}-{i}"))).collect();
      desenhos(&mut m, 3, "novo", json!(l));
    }
    let s = desenhos(&mut m, 3, "novo", json!([traco("extra")]));
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("desenho_limite"));
    assert_eq!(desenhos_do_jogador(&mut m, "b", 3).len(), 150);
    // página errada
    let s = m.tratar(2, ent(json!({ "tipo": "desenhos", "pagina": "outra", "acao": "novo", "desenhos": [traco("q")] })), 10);
    assert_eq!(motivo_do_erro(&s).as_deref(), Some("pagina_invalida"));
  }

  #[test]
  fn mestre_reenviar_a_mesma_pagina_nao_apaga_os_desenhos_mas_trocar_de_pagina_traz_os_dele() {
    let mut m = mesa_com_tres();
    desenhos(&mut m, 2, "novo", json!([traco("d1")]));
    // o mestre manda a mesma página de novo (ele edita sempre): os desenhos do servidor ficam
    mapa_com(&mut m, pagina_com(vec![], vec![], vec![]));
    assert_eq!(desenhos_do_jogador(&mut m, "a", 2).len(), 1);
    // página com desenhos (o mestre guarda o dono e o autor de cada um); outra página: valem os dele, filtrados
    let mut p2 = pagina_com(vec![], vec![], vec![]);
    p2["id"] = json!("p2");
    p2["desenhos"] = json!([traco("x1"), { "id": "x2", "tipo": "linha", "a": { "x": 0, "y": 0 }, "b": { "x": 1, "y": 1 }, "estilo": { "traco": "#fff", "preenchimento": null, "espessura": 4 }, "dono": "b", "autor": "Bia" }, { "lixo": 1 }]);
    mapa_com(&mut m, p2);
    let d = m.mapa.as_ref().unwrap()["desenhos"].as_array().unwrap().clone();
    assert_eq!(d.len(), 2);
    assert_eq!(d[0]["dono"], "falso");
    assert_eq!(d[1]["dono"], "b");
  }
}
