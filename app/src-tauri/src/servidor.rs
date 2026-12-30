// Servidor WebSocket da mesa (roda dentro do app do mestre). Liga sockets à máquina de estados de `mesa.rs`.
// tokio + tokio-tungstenite: só TCP e WebSocket, sem TLS nem framework web (poucos MB, uma thread por núcleo no máximo).

use std::collections::HashMap;
use std::io;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use serde_json::json;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{mpsc, watch};
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::tungstenite::Message;

use crate::mesa::{Alvo, ConnId, Entrada, Mesa, Recusa, Saida};

pub const PORTA_PADRAO: u16 = 47820;
/// Maior mensagem aceita (a ficha inteira cabe com folga).
pub const MAX_MENSAGEM: usize = 1024 * 1024;
const ESPERA_ENTRADA: Duration = Duration::from_secs(5);
/// Os clientes mandam ping a cada 15 s; sem nada por tanto tempo a conexão é considerada morta.
const ESPERA_OCIOSO: Duration = Duration::from_secs(45);
const MAX_FALHAS: u32 = 5;
const JANELA_FALHAS: Duration = Duration::from_secs(60);

enum Fora {
  Texto(String),
  Fechar,
}

struct Compartilhado {
  mesa: Mesa,
  saidas: HashMap<ConnId, mpsc::UnboundedSender<Fora>>,
  proxima: ConnId,
  /// tentativas de código errado por endereço
  falhas: HashMap<IpAddr, (u32, Instant)>,
}

pub struct Servidor {
  pub porta: u16,
  pub codigo: String,
  pub chave: String,
  parar: watch::Sender<bool>,
  estado: Arc<Mutex<Compartilhado>>,
}

pub fn agora_ms() -> u64 {
  SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Código de 6 dígitos, uniforme (sem viés de módulo).
pub fn gerar_codigo() -> String {
  loop {
    let mut b = [0u8; 4];
    getrandom::fill(&mut b).expect("sem fonte de aleatoriedade");
    let n = u32::from_le_bytes(b);
    if n < 4_294_000_000 {
      return format!("{:06}", n % 1_000_000);
    }
  }
}

/// Chave secreta do mestre (só o app dele conhece): 128 bits em hexadecimal.
pub fn gerar_chave() -> String {
  let mut b = [0u8; 16];
  getrandom::fill(&mut b).expect("sem fonte de aleatoriedade");
  b.iter().map(|x| format!("{x:02x}")).collect()
}

fn despachar(s: &Compartilhado, saidas: Vec<Saida>) {
  for sa in saidas {
    match sa {
      Saida::Enviar(alvo, v) => {
        let txt = v.to_string();
        let ids = match alvo {
          Alvo::Conn(c) => vec![c],
          outro => s.mesa.destinatarios(&outro),
        };
        for id in ids {
          if let Some(tx) = s.saidas.get(&id) {
            let _ = tx.send(Fora::Texto(txt.clone()));
          }
        }
      }
      Saida::Fechar(c) => {
        if let Some(tx) = s.saidas.get(&c) {
          let _ = tx.send(Fora::Fechar);
        }
      }
    }
  }
}

impl Servidor {
  /// Abre em `porta` ou na primeira livre das `tentativas` seguintes. `porta = 0` pede uma porta qualquer (testes).
  pub async fn iniciar(porta: u16, tentativas: u16) -> io::Result<Servidor> {
    Self::iniciar_com(porta, tentativas, gerar_codigo(), gerar_chave()).await
  }

  pub async fn iniciar_com(porta: u16, tentativas: u16, codigo: String, chave: String) -> io::Result<Servidor> {
    let mut ultimo = io::Error::other("nenhuma porta livre");
    let mut escuta = None;
    for i in 0..=tentativas {
      let p = if porta == 0 { 0 } else { porta.saturating_add(i) };
      match TcpListener::bind(("0.0.0.0", p)).await {
        Ok(l) => {
          escuta = Some(l);
          break;
        }
        Err(e) => ultimo = e,
      }
    }
    let Some(escuta) = escuta else { return Err(ultimo) };
    let porta = escuta.local_addr()?.port();
    let estado = Arc::new(Mutex::new(Compartilhado {
      mesa: Mesa::new(codigo.clone(), chave.clone()),
      saidas: HashMap::new(),
      proxima: 0,
      falhas: HashMap::new(),
    }));
    let (parar, mut espera) = watch::channel(false);
    let est = estado.clone();
    tokio::spawn(async move {
      loop {
        tokio::select! {
          _ = espera.changed() => break,
          r = escuta.accept() => {
            let Ok((stream, addr)) = r else { continue };
            let _ = stream.set_nodelay(true);
            tokio::spawn(conexao(stream, addr, est.clone(), espera.clone()));
          }
        }
      }
      // o listener é largado aqui: a porta volta a ficar livre
    });
    Ok(Servidor { porta, codigo, chave, parar, estado })
  }

  /// Avisa os conectados e encerra o servidor.
  pub fn fechar(&self) {
    {
      let s = self.estado.lock().unwrap();
      let avisos = s.mesa.fechar();
      despachar(&s, avisos);
      for tx in s.saidas.values() {
        let _ = tx.send(Fora::Fechar);
      }
    }
    let _ = self.parar.send(true);
  }

  pub fn conectados(&self) -> usize {
    let s = self.estado.lock().unwrap();
    s.mesa.destinatarios(&Alvo::Todos).len()
  }
}

impl Drop for Servidor {
  fn drop(&mut self) {
    let _ = self.parar.send(true);
  }
}

async fn conexao(stream: TcpStream, addr: SocketAddr, est: Arc<Mutex<Compartilhado>>, mut parar: watch::Receiver<bool>) {
  let config = WebSocketConfig::default().max_message_size(Some(MAX_MENSAGEM)).max_frame_size(Some(MAX_MENSAGEM));
  let aceitar = tokio_tungstenite::accept_async_with_config(stream, Some(config));
  let Ok(Ok(ws)) = tokio::time::timeout(ESPERA_ENTRADA, aceitar).await else { return };
  let (mut sink, mut leitor) = ws.split();
  let (tx, mut rx) = mpsc::unbounded_channel::<Fora>();
  let id = {
    let mut s = est.lock().unwrap();
    s.proxima += 1;
    let id = s.proxima;
    s.saidas.insert(id, tx.clone());
    id
  };
  let escritor = tokio::spawn(async move {
    while let Some(m) = rx.recv().await {
      match m {
        Fora::Texto(t) => {
          if sink.send(Message::text(t)).await.is_err() {
            break;
          }
        }
        Fora::Fechar => {
          let _ = sink.close().await;
          break;
        }
      }
    }
  });

  let ip = addr.ip();
  let mut entrou = false;
  loop {
    let limite = if entrou { ESPERA_OCIOSO } else { ESPERA_ENTRADA };
    let proxima = tokio::select! {
      _ = parar.changed() => break,
      r = tokio::time::timeout(limite, leitor.next()) => r,
    };
    let Ok(Some(Ok(msg))) = proxima else { break };
    let texto = match msg {
      Message::Text(t) => t,
      Message::Close(_) => break,
      _ => continue,
    };
    let entrada: Result<Entrada, _> = serde_json::from_str(texto.as_str());
    let mut s = est.lock().unwrap();
    if !entrou {
      let Ok(Entrada::Entrar(dados)) = entrada else { break };
      if let Some((n, desde)) = s.falhas.get(&ip) {
        if *n >= MAX_FALHAS && desde.elapsed() < JANELA_FALHAS {
          let _ = tx.send(Fora::Texto(json!({ "tipo": "recusado", "motivo": Recusa::Bloqueado.motivo() }).to_string()));
          let _ = tx.send(Fora::Fechar);
          break;
        }
      }
      match s.mesa.entrar(id, dados, agora_ms()) {
        Ok(saidas) => {
          s.falhas.remove(&ip);
          entrou = true;
          despachar(&s, saidas);
        }
        Err(r) => {
          if r == Recusa::Codigo || r == Recusa::Chave {
            let e = s.falhas.entry(ip).or_insert((0, Instant::now()));
            if e.1.elapsed() >= JANELA_FALHAS {
              *e = (0, Instant::now());
            }
            e.0 += 1;
          }
          let mut recusa = json!({ "tipo": "recusado", "motivo": r.motivo() });
          // quem tem o código fica sabendo de que sistema é a mesa, para trocar para o certo
          if r == Recusa::Sistema {
            recusa["sistema"] = json!(s.mesa.sistema());
          }
          let _ = tx.send(Fora::Texto(recusa.to_string()));
          let _ = tx.send(Fora::Fechar);
          break;
        }
      }
    } else {
      match entrada {
        Ok(e) => {
          let saidas = s.mesa.tratar(id, e, agora_ms());
          despachar(&s, saidas);
        }
        Err(_) => {
          let _ = tx.send(Fora::Texto(json!({ "tipo": "erro", "motivo": "mensagem_invalida" }).to_string()));
        }
      }
    }
  }

  {
    let mut s = est.lock().unwrap();
    let saidas = s.mesa.sair(id, agora_ms());
    s.saidas.remove(&id);
    despachar(&s, saidas);
  }
  drop(tx);
  let _ = tokio::time::timeout(Duration::from_secs(2), escritor).await;
}

#[derive(Serialize, Clone, Debug)]
pub struct IpLocal {
  pub ip: String,
  pub interface: String,
}

/// IPv4 das placas de rede ativas (sem loopback nem link-local), com as redes privadas comuns primeiro.
pub fn ips_locais() -> Vec<IpLocal> {
  let mut v: Vec<IpLocal> = if_addrs::get_if_addrs()
    .unwrap_or_default()
    .into_iter()
    .filter(|i| !i.is_loopback())
    .filter_map(|i| match i.ip() {
      IpAddr::V4(a) if !a.is_link_local() && !a.is_unspecified() => Some(IpLocal { ip: a.to_string(), interface: i.name }),
      _ => None,
    })
    .collect();
  v.sort_by_key(|i| !i.ip.starts_with("192.168.") as u8);
  v.dedup_by(|a, b| a.ip == b.ip);
  v
}

#[cfg(test)]
mod testes {
  use super::*;
  use serde_json::Value;
  use tokio_tungstenite::connect_async;

  type Ws = tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<TcpStream>>;

  async fn conectar(porta: u16) -> Ws {
    connect_async(format!("ws://127.0.0.1:{porta}")).await.unwrap().0
  }
  async fn enviar(ws: &mut Ws, v: Value) {
    ws.send(Message::text(v.to_string())).await.unwrap();
  }
  /// Próxima mensagem do tipo pedido (ignora as outras). Espera por avanço: o prazo recomeça a cada mensagem que chega
  /// (as partes de uma imagem grande), e não há prazo total, que estourava com a máquina cheia.
  async fn esperar(ws: &mut Ws, tipo: &str) -> Value {
    loop {
      match tokio::time::timeout(Duration::from_secs(60), ws.next()).await.unwrap_or_else(|_| panic!("nada chegou em 60 s esperando {tipo}")) {
        Some(Ok(Message::Text(t))) => {
          let v: Value = serde_json::from_str(t.as_str()).unwrap();
          if v["tipo"] == tipo {
            return v;
          }
        }
        Some(Ok(_)) => {}
        outro => panic!("conexão acabou esperando {tipo}: {outro:?}"),
      }
    }
  }
  async fn nada(ws: &mut Ws, tipo: &str) {
    let r = tokio::time::timeout(Duration::from_millis(300), async {
      loop {
        match ws.next().await {
          Some(Ok(Message::Text(t))) => {
            let v: Value = serde_json::from_str(t.as_str()).unwrap();
            if v["tipo"] == tipo {
              return v;
            }
          }
          Some(Ok(_)) => {}
          _ => std::future::pending::<()>().await,
        }
      }
    })
    .await;
    assert!(r.is_err(), "não deveria receber {tipo}: {r:?}");
  }
  fn jogador(id: &str, nome: &str, codigo: &str) -> Value {
    json!({ "tipo": "entrar", "v": crate::mesa::VERSAO, "nome": nome, "codigo": codigo, "papel": "jogador", "clienteId": id,
            "resumo": { "personagem": nome }, "ficha": { "nome": nome } })
  }
  fn mestre(chave: &str) -> Value {
    json!({ "tipo": "entrar", "v": crate::mesa::VERSAO, "nome": "Mestre", "papel": "mestre", "clienteId": "mestre", "chave": chave })
  }
  async fn srv() -> Servidor {
    Servidor::iniciar_com(0, 0, "123456".into(), "chave-secreta".into()).await.unwrap()
  }

  #[test]
  fn codigos_tem_seis_digitos_e_chaves_32_hex() {
    for _ in 0..200 {
      let c = gerar_codigo();
      assert_eq!(c.len(), 6);
      assert!(c.chars().all(|x| x.is_ascii_digit()));
    }
    assert_ne!(gerar_codigo() + &gerar_chave(), gerar_codigo() + &gerar_chave());
    assert_eq!(gerar_chave().len(), 32);
  }

  #[tokio::test]
  async fn codigo_errado_e_recusado_e_certo_recebe_bemvindo() {
    let s = srv().await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "000000")).await;
    assert_eq!(esperar(&mut a, "recusado").await["motivo"], "codigo");
    let mut b = conectar(s.porta).await;
    enviar(&mut b, jogador("b", "Bia", "123456")).await;
    let bv = esperar(&mut b, "bemvindo").await;
    assert_eq!(bv["id"], "b");
    assert_eq!(bv["papel"], "jogador");
    assert_eq!(s.conectados(), 1);
    s.fechar();
  }

  #[tokio::test]
  async fn quem_nao_se_apresenta_e_derrubado() {
    let s = srv().await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, json!({ "tipo": "mensagem", "mensagem": {} })).await;
    let r = tokio::time::timeout(Duration::from_secs(2), a.next()).await.unwrap();
    assert!(matches!(r, None | Some(Err(_)) | Some(Ok(Message::Close(_)))));
    s.fechar();
  }

  #[tokio::test]
  async fn chat_chega_a_todos_inclusive_a_quem_enviou() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    enviar(&mut a, json!({ "tipo": "mensagem", "mensagem": { "id": "m1", "autor": "Ana", "tipo": "texto", "texto": "olá", "quando": 1 } })).await;
    // o mestre também recebe presença/avisos, então filtramos por "mensagem" com o texto certo
    for ws in [&mut m, &mut a] {
      loop {
        let v = esperar(ws, "mensagem").await;
        if v["mensagem"]["id"] == "m1" {
          assert_eq!(v["deId"], "a");
          break;
        }
      }
    }
    s.fechar();
  }

  #[tokio::test]
  async fn secreta_nao_chega_ao_mestre_nem_a_outro_jogador() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    let mut b = conectar(s.porta).await;
    enviar(&mut b, jogador("b", "Bia", "123456")).await;
    esperar(&mut b, "bemvindo").await;
    enviar(&mut a, json!({ "tipo": "mensagem", "destino": "secreto", "mensagem": { "id": "so-ana", "autor": "Ana", "tipo": "texto", "texto": "psiu", "visibilidade": "secreto" } })).await;
    enviar(&mut a, json!({ "tipo": "mensagem", "mensagem": { "id": "depois", "autor": "Ana", "tipo": "texto", "texto": "todos" } })).await;
    // quem enviou vê (antes dela podem vir os avisos de entrada)
    loop {
      let v = esperar(&mut a, "mensagem").await;
      if v["mensagem"]["tipo"] == "sistema" {
        continue;
      }
      assert_eq!(v["mensagem"]["id"], "so-ana");
      break;
    }
    // mestre e Bia: a pública chega, e antes dela nada da secreta
    for ws in [&mut m, &mut b] {
      loop {
        let v = esperar(ws, "mensagem").await;
        assert_ne!(v["mensagem"]["id"], "so-ana", "a secreta vazou");
        if v["mensagem"]["id"] == "depois" {
          break;
        }
      }
    }
    s.fechar();
  }

  #[tokio::test]
  async fn gmroll_nao_chega_a_outro_jogador() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    let mut b = conectar(s.porta).await;
    enviar(&mut b, jogador("b", "Bia", "123456")).await;
    esperar(&mut b, "bemvindo").await;
    enviar(&mut a, json!({ "tipo": "mensagem", "destino": "mestre", "mensagem": { "id": "secreta", "autor": "Ana", "tipo": "texto", "texto": "psiu" } })).await;
    loop {
      if esperar(&mut m, "mensagem").await["mensagem"]["id"] == "secreta" {
        break;
      }
    }
    loop {
      if esperar(&mut a, "mensagem").await["mensagem"]["id"] == "secreta" {
        break;
      }
    }
    // Bia só recebe avisos do sistema, nunca a secreta
    let r = tokio::time::timeout(Duration::from_millis(300), async {
      loop {
        let v = esperar(&mut b, "mensagem").await;
        if v["mensagem"]["id"] == "secreta" {
          return;
        }
      }
    })
    .await;
    assert!(r.is_err());
    s.fechar();
  }

  #[tokio::test]
  async fn so_o_mestre_altera_pv() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    let mut b = conectar(s.porta).await;
    enviar(&mut b, jogador("b", "Bia", "123456")).await;
    esperar(&mut b, "bemvindo").await;
    enviar(&mut b, json!({ "tipo": "alterarPontos", "jogadorId": "a", "pv": 1 })).await;
    assert_eq!(esperar(&mut b, "erro").await["motivo"], "sem_permissao");
    nada(&mut a, "pontosAlterados").await;
    enviar(&mut m, json!({ "tipo": "alterarPontos", "jogadorId": "a", "pv": 3, "condicoes": ["caido"] })).await;
    let v = esperar(&mut a, "pontosAlterados").await;
    assert_eq!(v["pv"], 3);
    s.fechar();
  }

  #[tokio::test]
  async fn jogador_se_passando_por_mestre_e_recusado() {
    let s = srv().await;
    let mut x = conectar(s.porta).await;
    enviar(&mut x, mestre("palpite")).await;
    assert_eq!(esperar(&mut x, "recusado").await["motivo"], "chave");
    s.fechar();
  }

  #[tokio::test]
  async fn muitas_tentativas_de_codigo_bloqueiam() {
    let s = srv().await;
    for _ in 0..MAX_FALHAS {
      let mut a = conectar(s.porta).await;
      enviar(&mut a, jogador("a", "Ana", "999999")).await;
      assert_eq!(esperar(&mut a, "recusado").await["motivo"], "codigo");
    }
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await; // até o código certo é barrado
    assert_eq!(esperar(&mut a, "recusado").await["motivo"], "bloqueado");
    s.fechar();
  }

  #[tokio::test]
  async fn mensagem_gigante_derruba_a_conexao() {
    let s = srv().await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    let grande = "x".repeat(MAX_MENSAGEM + 10);
    let _ = a.send(Message::text(grande)).await;
    let fim = tokio::time::timeout(Duration::from_secs(2), async {
      loop {
        match a.next().await {
          None | Some(Err(_)) | Some(Ok(Message::Close(_))) => return,
          _ => {}
        }
      }
    })
    .await;
    assert!(fim.is_ok(), "a conexão deveria cair");
    s.fechar();
  }

  #[tokio::test]
  async fn fechar_avisa_e_libera_a_porta() {
    let s = srv().await;
    let porta = s.porta;
    let mut a = conectar(porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    s.fechar();
    esperar(&mut a, "mesaFechada").await;
    drop(s);
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert!(TcpListener::bind(("0.0.0.0", porta)).await.is_ok(), "a porta deveria estar livre");
  }

  #[tokio::test]
  async fn porta_ocupada_tenta_a_proxima() {
    let ocupa = TcpListener::bind(("0.0.0.0", 0)).await.unwrap();
    let p = ocupa.local_addr().unwrap().port();
    let s = Servidor::iniciar_com(p, 200, "1".into(), "k".into()).await.unwrap(); // folga: outros testes também ocupam portas vizinhas
    assert!(s.porta > p && s.porta <= p + 200);
    s.fechar();
  }

  #[tokio::test]
  async fn iniciativa_em_rede() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let mut a = conectar(s.porta).await;
    enviar(&mut a, jogador("a", "Ana", "123456")).await;
    esperar(&mut a, "bemvindo").await;
    enviar(&mut m, json!({ "tipo": "iniciativa", "acao": "pedir" })).await;
    esperar(&mut a, "iniciativa").await;
    esperar(&mut m, "iniciativa").await;
    enviar(&mut a, json!({ "tipo": "iniciativa", "acao": "definir", "valor": 14 })).await;
    let v = esperar(&mut m, "iniciativa").await;
    assert_eq!(v["estado"]["entradas"][0]["valor"], 14);
    s.fechar();
  }

  #[test]
  fn ips_locais_nao_traz_loopback() {
    for i in ips_locais() {
      assert!(!i.ip.starts_with("127."), "{}", i.ip);
      assert!(!i.ip.starts_with("169.254."), "{}", i.ip);
    }
  }

  #[tokio::test]
  async fn mapa_e_imagem_grande_pela_rede() {
    let s = srv().await;
    let mut m = conectar(s.porta).await;
    enviar(&mut m, mestre("chave-secreta")).await;
    esperar(&mut m, "bemvindo").await;
    let pagina = json!({ "id": "p1", "nome": "Taverna", "fundo": { "id": "img1", "mime": "image/webp", "largura": 10, "altura": 10, "x": 0, "y": 0, "escala": 1 },
      "camadas": { "tokens": { "visivel": true }, "mestre": { "visivel": true }, "mapa": { "visivel": true }, "frente": { "visivel": true } },
      "objetos": { "tokens": [], "mestre": [{ "id": "x", "x": 1, "y": 1 }], "frente": [] } });
    enviar(&mut m, json!({ "tipo": "mapa", "pagina": pagina })).await;
    assert_eq!(esperar(&mut m, "faltaImagem").await["id"], "img1");
    // duas partes de ~260 KB cada (como o cliente envia)
    let a = "A".repeat(262_144);
    let b = "B".repeat(100_000);
    enviar(&mut m, json!({ "tipo": "imagemParte", "id": "img1", "mime": "image/webp", "n": 0, "total": 2, "dados": a })).await;
    enviar(&mut m, json!({ "tipo": "imagemParte", "id": "img1", "mime": "image/webp", "n": 1, "total": 2, "dados": b })).await;
    // jogador que entra depois recebe a página (sem a camada do mestre) e pede a imagem
    let mut j = conectar(s.porta).await;
    enviar(&mut j, jogador("a", "Ana", "123456")).await;
    let bv = esperar(&mut j, "bemvindo").await;
    assert_eq!(bv["estado"]["mapa"]["nome"], "Taverna");
    assert!(!bv["estado"]["mapa"].to_string().contains("\"mestre\""));
    enviar(&mut j, json!({ "tipo": "pedirImagem", "id": "img1" })).await;
    let p0 = esperar(&mut j, "imagemParte").await;
    let p1 = esperar(&mut j, "imagemParte").await;
    assert_eq!(p0["dados"].as_str().unwrap().len(), 262_144);
    assert_eq!(p1["dados"].as_str().unwrap().len(), 100_000);
    assert_eq!(p1["n"], 1);
    s.fechar();
  }
}
