//! Protocolo v22: arquivos que o mestre envia a jogadores escolhidos e controle da playlist liberado por jogador.
//! Quem decide é o servidor: um arquivo (nem o nome dele) só chega a quem está na lista, e um comando de playlist só passa
//! para quem o mestre liberou.

use super::*;

/// Tipos que o app mostra sem executar nada (imagem em `<img>`, PDF no visualizador nativo).
const MIMES_ENVIO: [&str; 5] = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];
/// Um arquivo enviado: até 28 MiB em base64 (cerca de 20 MB de arquivo).
pub const MAX_ENVIO_B64: usize = 28 * 1024 * 1024;
/// Todos os enviados guardados na memória (em base64). Passando disso o envio novo é recusado: nada sai sozinho.
const MAX_ENVIOS_TOTAL: usize = 96 * 1024 * 1024;
const MAX_ENVIOS: usize = 60;
const MAX_DESTINOS: usize = 32;
const MAX_IDENTIDADES: usize = 200;
const MAX_NOME_ENVIO: usize = 80;
const MAX_LISTAS: usize = 30;
const MAX_FAIXAS: usize = 200;

pub struct Envio {
  id: String,
  nome: String,
  mime: String,
  para: Vec<String>,
  partes: Vec<Option<String>>,
  bytes: usize,
}

impl Envio {
  fn completo(&self) -> bool {
    self.partes.iter().all(Option::is_some)
  }
}

/// SHA-256 (FIPS 180-4) em hexadecimal: a mesa e o computador do mestre guardam só isto do segredo de cada jogador.
pub(super) fn resumo_de(texto: &str) -> String {
  const K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  let mut dados = texto.as_bytes().to_vec();
  let bits = dados.len() as u64 * 8;
  dados.push(0x80);
  while dados.len() % 64 != 56 {
    dados.push(0);
  }
  dados.extend_from_slice(&bits.to_be_bytes());
  for bloco in dados.chunks(64) {
    let mut w = [0u32; 64];
    for (i, q) in bloco.chunks(4).enumerate() {
      w[i] = u32::from_be_bytes([q[0], q[1], q[2], q[3]]);
    }
    for i in 16..64 {
      let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
      let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
      w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
    }
    let mut v = h;
    for i in 0..64 {
      let [a, b, c, d, e, f, g, hh] = v;
      let t1 = hh.wrapping_add(e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25)).wrapping_add((e & f) ^ (!e & g)).wrapping_add(K[i]).wrapping_add(w[i]);
      let t2 = (a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22)).wrapping_add((a & b) ^ (a & c) ^ (b & c));
      v = [t1.wrapping_add(t2), a, b, c, d.wrapping_add(t1), e, f, g];
    }
    for (x, y) in h.iter_mut().zip(v) {
      *x = x.wrapping_add(y);
    }
  }
  h.iter().map(|x| format!("{x:08x}")).collect()
}

fn texto_limpo(s: &str, max: usize) -> String {
  s.trim().chars().filter(|c| !c.is_control()).take(max).collect::<String>().trim().to_string()
}

fn destinos(lista: &[String]) -> Vec<String> {
  let mut v: Vec<String> = lista.iter().filter(|d| id_valido(d)).take(MAX_DESTINOS).cloned().collect();
  v.sort();
  v.dedup();
  v
}

fn base64_ok(s: &str) -> bool {
  s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'+' || b == b'/' || b == b'=')
}

/// Os primeiros bytes de um base64 (para conferir se o arquivo é mesmo do tipo declarado).
fn inicio_de(b64: &str) -> Vec<u8> {
  let mut saida = Vec::new();
  let (mut acc, mut bits) = (0u32, 0u32);
  for c in b64.bytes().take(16) {
    let v = match c {
      b'A'..=b'Z' => c - b'A',
      b'a'..=b'z' => c - b'a' + 26,
      b'0'..=b'9' => c - b'0' + 52,
      b'+' => 62,
      b'/' => 63,
      _ => break,
    };
    acc = (acc << 6) | u32::from(v);
    bits += 6;
    if bits >= 8 {
      bits -= 8;
      saida.push((acc >> bits) as u8);
      acc &= (1 << bits) - 1;
    }
  }
  saida
}

fn conteudo_confere(mime: &str, b: &[u8]) -> bool {
  match mime {
    "image/png" => b.starts_with(&[0x89, b'P', b'N', b'G']),
    "image/jpeg" => b.starts_with(&[0xFF, 0xD8, 0xFF]),
    "image/gif" => b.starts_with(b"GIF8"),
    "image/webp" => b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP"),
    "application/pdf" => b.starts_with(b"%PDF-"),
    _ => false,
  }
}

/// Só os campos conhecidos das playlists (o que um jogador liberado precisa para ver e escolher).
fn filtrar_listas(v: &Value) -> Option<Value> {
  let listas = v.as_array()?;
  let mut saida = Vec::new();
  for l in listas.iter().take(MAX_LISTAS) {
    let id = l.get("id").and_then(Value::as_str).filter(|i| id_valido(i))?;
    let nome = texto_limpo(l.get("nome").and_then(Value::as_str).unwrap_or(""), 60);
    let mut faixas = Vec::new();
    for f in l.get("faixas").and_then(Value::as_array).into_iter().flatten().take(MAX_FAIXAS) {
      let (Some(fid), Some(video)) = (f.get("id").and_then(Value::as_str).filter(|i| id_valido(i)), f.get("video").and_then(Value::as_str).filter(|x| video_valido(x))) else { continue };
      faixas.push(json!({ "id": fid, "nome": texto_limpo(f.get("nome").and_then(Value::as_str).unwrap_or(""), 120), "video": video }));
    }
    saida.push(json!({ "id": id, "nome": nome, "faixas": faixas }));
  }
  Some(Value::Array(saida))
}

fn video_valido(v: &str) -> bool {
  v.len() == 11 && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// Um comando de playlist pedido por um jogador liberado, já só com os campos que a ação usa.
fn filtrar_comando(v: &Value) -> Option<Value> {
  let id = |k: &str| v.get(k).and_then(Value::as_str).filter(|i| id_valido(i));
  Some(match v.get("acao").and_then(Value::as_str)? {
    a @ ("pausar" | "retomar" | "parar" | "proxima" | "anterior") => json!({ "acao": a }),
    "tocar" => json!({ "acao": "tocar", "faixa": id("faixa")? }),
    "tocarLista" => json!({ "acao": "tocarLista", "lista": id("lista")? }),
    "criarLista" => json!({ "acao": "criarLista", "nome": texto_limpo(v.get("nome").and_then(Value::as_str).unwrap_or(""), 60) }),
    "adicionar" => json!({ "acao": "adicionar", "lista": id("lista")?, "video": v.get("video").and_then(Value::as_str).filter(|x| video_valido(x))? }),
    _ => return None,
  })
}

impl Mesa {
  fn um(conn: ConnId, v: Value) -> Vec<Saida> {
    vec![Saida::Enviar(Alvo::Conn(conn), v)]
  }

  fn conn_do_jogador(&self, id: &str) -> Option<ConnId> {
    self.clientes.iter().find(|(_, c)| c.id == id && c.papel == Papel::Jogador).map(|(k, _)| *k)
  }

  /// As ligações que o mestre guardou: substituem as desta sessão, e quem está conectado com o segredo errado é posto para fora.
  pub(super) fn receber_identidades(&mut self, guardadas: Option<&HashMap<String, String>>) -> Vec<Saida> {
    let validas = guardadas.into_iter().flatten().filter(|(id, h)| id_valido(id) && h.len() == 64 && h.bytes().all(|b| b.is_ascii_hexdigit())).take(MAX_IDENTIDADES);
    for (id, h) in validas {
      self.segredos.insert(id.clone(), h.clone());
    }
    let fora: Vec<ConnId> = self.clientes.iter().filter(|(_, c)| c.papel == Papel::Jogador && self.segredos.get(&c.id).is_some_and(|h| c.segredo.as_ref() != Some(h))).map(|(k, _)| *k).collect();
    let mut saidas = Vec::new();
    for k in fora {
      self.clientes.remove(&k);
      saidas.push(Saida::Enviar(Alvo::Conn(k), json!({ "tipo": "recusado", "motivo": Recusa::Identidade.motivo() })));
      saidas.push(Saida::Fechar(k));
    }
    saidas
  }

  /// Os arquivos que `id` recebeu (só os completos e só os dele).
  pub(super) fn envios_de(&self, id: &str) -> Value {
    Value::Array(self.envios.iter().filter(|e| e.completo() && e.para.iter().any(|d| d == id)).map(|e| json!({ "id": e.id, "nome": e.nome, "mime": e.mime })).collect())
  }

  /// Manda a lista de enviados de novo a cada um dos `ids` que estiver conectado.
  fn avisar_envios(&self, ids: &[String]) -> Vec<Saida> {
    let mut vistos: Vec<&String> = Vec::new();
    let mut saidas = Vec::new();
    for id in ids {
      if vistos.contains(&id) {
        continue;
      }
      vistos.push(id);
      if let Some(k) = self.conn_do_jogador(id) {
        saidas.push(Saida::Enviar(Alvo::Conn(k), json!({ "tipo": "envios", "lista": self.envios_de(id) })));
      }
    }
    saidas
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn receber_envio(&mut self, conn: ConnId, papel: Papel, id: String, nome: String, mime: String, para: Vec<String>, n: usize, total: usize, dados: String) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::um(conn, erro("sem_permissao"));
    }
    if !id_valido(&id) || !MIMES_ENVIO.contains(&mime.as_str()) || total == 0 || total > MAX_PARTES || n >= total || dados.is_empty() || dados.len() > MAX_PARTE || !base64_ok(&dados) {
      return Self::um(conn, erro("envio_invalido"));
    }
    let para = destinos(&para);
    if let Some(e) = self.envios.iter().find(|e| e.id == id && e.completo()) {
      // o mestre voltou e mandou de novo (ou mudou quem recebe): os dados já estão aqui
      if e.para == para {
        return vec![];
      }
      return self.mudar_destinos(&id, para);
    }
    let pos = match self.envios.iter().position(|e| e.id == id && e.partes.len() == total && e.mime == mime) {
      Some(p) => p,
      // as partes vêm em ordem: o resto de um envio recusado não recomeça nada
      None if n != 0 => return vec![],
      None => {
        self.envios.retain(|e| e.id != id);
        if self.envios.len() >= MAX_ENVIOS {
          return Self::um(conn, json!({ "tipo": "envioCheio", "id": id }));
        }
        let nome = texto_limpo(&nome, MAX_NOME_ENVIO);
        self.envios.push(Envio { id: id.clone(), nome: if nome.is_empty() { "Arquivo".into() } else { nome }, mime: mime.clone(), para: para.clone(), partes: vec![None; total], bytes: 0 });
        self.envios.len() - 1
      }
    };
    let e = &mut self.envios[pos];
    if let Some(antiga) = e.partes[n].take() {
      e.bytes -= antiga.len();
    }
    e.bytes += dados.len();
    e.partes[n] = Some(dados);
    e.para = para;
    let ruim = e.bytes > MAX_ENVIO_B64 || (e.completo() && !conteudo_confere(&e.mime, &inicio_de(e.partes[0].as_deref().unwrap_or(""))));
    if ruim {
      self.envios.remove(pos);
      return Self::um(conn, erro("envio_invalido"));
    }
    let completo = e.completo();
    let para = e.para.clone();
    if self.envios.iter().map(|e| e.bytes).sum::<usize>() > MAX_ENVIOS_TOTAL {
      self.envios.remove(pos);
      return Self::um(conn, json!({ "tipo": "envioCheio", "id": id }));
    }
    if !completo {
      return vec![];
    }
    self.avisar_envios(&para)
  }

  fn mudar_destinos(&mut self, id: &str, para: Vec<String>) -> Vec<Saida> {
    let Some(e) = self.envios.iter_mut().find(|e| e.id == id) else { return vec![] };
    let mut atingidos = std::mem::replace(&mut e.para, para.clone());
    atingidos.extend(para);
    self.avisar_envios(&atingidos)
  }

  pub(super) fn apagar_envio(&mut self, conn: ConnId, papel: Papel, id: &str) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::um(conn, erro("sem_permissao"));
    }
    let Some(pos) = self.envios.iter().position(|e| e.id == id) else { return vec![] };
    let e = self.envios.remove(pos);
    self.avisar_envios(&e.para)
  }

  pub(super) fn pedir_envio(&self, conn: ConnId, papel: Papel, id: &str) -> Vec<Saida> {
    let meu = self.clientes[&conn].id.clone();
    let achado = self.envios.iter().find(|e| e.id == id && e.completo() && (papel == Papel::Mestre || e.para.contains(&meu)));
    let Some(e) = achado else { return Self::um(conn, erro("envio_indisponivel")) };
    let total = e.partes.len();
    e.partes.iter().enumerate().map(|(n, d)| Saida::Enviar(Alvo::Conn(conn), json!({ "tipo": "envioParte", "id": id, "mime": e.mime, "n": n, "total": total, "dados": d }))).collect()
  }

  // ---------- playlist liberada ----------
  pub(super) fn playlist_pode(&self, id: &str) -> bool {
    self.playlist_liberados.iter().any(|x| x == id)
  }

  /// Mestre: quem pode controlar a playlist (a lista inteira). Quem perdeu a permissão é avisado na hora.
  pub(super) fn liberar_playlist(&mut self, conn: ConnId, papel: Papel, ids: Vec<String>) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::um(conn, erro("sem_permissao"));
    }
    let novos = destinos(&ids);
    let antigos = std::mem::replace(&mut self.playlist_liberados, novos.clone());
    let mut saidas = Vec::new();
    for id in antigos.iter().filter(|i| !novos.contains(i)).chain(novos.iter().filter(|i| !antigos.contains(i))) {
      let Some(k) = self.conn_do_jogador(id) else { continue };
      let pode = novos.contains(id);
      saidas.push(Saida::Enviar(Alvo::Conn(k), json!({ "tipo": "playlistPermissao", "pode": pode })));
      if pode {
        saidas.push(Saida::Enviar(Alvo::Conn(k), json!({ "tipo": "playlistListas", "listas": self.playlist_listas })));
      }
    }
    saidas
  }

  /// Mestre: as playlists como estão; só os liberados recebem.
  pub(super) fn publicar_playlists(&mut self, conn: ConnId, papel: Papel, listas: &Value) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::um(conn, erro("sem_permissao"));
    }
    let Some(listas) = filtrar_listas(listas) else { return Self::um(conn, erro("audio_invalido")) };
    self.playlist_listas = listas;
    self
      .playlist_liberados
      .iter()
      .filter_map(|id| self.conn_do_jogador(id))
      .map(|k| Saida::Enviar(Alvo::Conn(k), json!({ "tipo": "playlistListas", "listas": self.playlist_listas })))
      .collect()
  }

  /// Jogador liberado: pede uma ação; quem executa (e salva) é o app do mestre.
  pub(super) fn comando_playlist(&mut self, conn: ConnId, papel: Papel, comando: &Value) -> Vec<Saida> {
    let (id, nome) = (self.clientes[&conn].id.clone(), self.clientes[&conn].nome.clone());
    if papel != Papel::Jogador || !self.playlist_pode(&id) {
      return Self::um(conn, erro("playlist_proibida"));
    }
    let Some(c) = filtrar_comando(comando) else { return Self::um(conn, erro("audio_invalido")) };
    if !self.clientes.values().any(|c| c.papel == Papel::Mestre) {
      return Self::um(conn, erro("mestre_offline"));
    }
    vec![Saida::Enviar(Alvo::Mestres, json!({ "tipo": "playlistComando", "jogadorId": id, "nome": nome, "comando": c }))]
  }
}

#[cfg(test)]
mod testes {
  use super::super::testes::{ent, entrar_mestre, envios, mesa};
  use super::*;

  fn entrar(m: &mut Mesa, conn: ConnId, id: &str, segredo: Option<&str>) -> Result<Vec<Saida>, Recusa> {
    let mut j = json!({ "v": VERSAO, "nome": id, "codigo": "123456", "papel": "jogador", "clienteId": id });
    if let Some(s) = segredo {
      j["segredo"] = json!(s);
    }
    m.entrar(conn, serde_json::from_value(j).unwrap(), 1)
  }
  /// 1 = mestre, 2 = Ana, 3 = Bia
  fn mesa_com_tres() -> Mesa {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    entrar(&mut m, 2, "ana", Some("seg-ana")).unwrap();
    entrar(&mut m, 3, "bia", Some("seg-bia")).unwrap();
    m
  }
  const PNG: &str = "iVBORw0KGgoAAAANSUhEUg==";
  const PDF: &str = "JVBERi0xLjQKJcfsj6IK";
  fn parte(id: &str, nome: &str, mime: &str, para: &[&str], dados: &str) -> Value {
    json!({ "tipo": "envioParte", "id": id, "nome": nome, "mime": mime, "para": para, "n": 0, "total": 1, "dados": dados })
  }
  /// tudo o que sai para a conexão `c`, como texto (para procurar vazamentos)
  fn para_conn(m: &Mesa, s: &[Saida], c: ConnId) -> String {
    s.iter().filter_map(|x| match x { Saida::Enviar(a, v) if m.destinatarios(a).contains(&c) => Some(v.to_string()), _ => None }).collect()
  }

  #[test]
  fn arquivo_so_chega_a_quem_foi_escolhido_nem_o_nome() {
    let mut m = mesa_com_tres();
    let s = m.tratar(1, ent(parte("e1", "Carta do Rei", "application/pdf", &["ana"], PDF)), 5);
    assert!(para_conn(&m, &s, 2).contains("Carta do Rei"));
    assert_eq!(para_conn(&m, &s, 3), "");
    // a outra não consegue pedir, mesmo sabendo o id; e a resposta não traz o nome
    let s = m.tratar(3, ent(json!({ "tipo": "pedirEnvio", "id": "e1" })), 6);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "envio_indisponivel");
    assert!(envios(&s, "envioParte").is_empty());
    let s = m.tratar(2, ent(json!({ "tipo": "pedirEnvio", "id": "e1" })), 6);
    assert_eq!(envios(&s, "envioParte")[0].1["dados"], PDF);
    // quem reconecta recebe só o que é dele
    let s = entrar(&mut m, 4, "bia", Some("seg-bia")).unwrap();
    assert!(!para_conn(&m, &s, 4).contains("Carta"));
    let s = entrar(&mut m, 5, "ana", Some("seg-ana")).unwrap();
    assert!(para_conn(&m, &s, 5).contains("Carta do Rei"));
  }

  #[test]
  fn tirar_e_trocar_destinatarios() {
    let mut m = mesa_com_tres();
    m.tratar(1, ent(parte("e1", "Mapa secreto", "image/png", &["ana"], PNG)), 5);
    let s = m.tratar(1, ent(parte("e1", "Mapa secreto", "image/png", &["bia"], PNG)), 6);
    assert!(para_conn(&m, &s, 3).contains("Mapa secreto"));
    let de_ana = para_conn(&m, &s, 2);
    assert!(de_ana.contains("\"lista\":[]") && !de_ana.contains("Mapa"));
    let s = m.tratar(1, ent(json!({ "tipo": "envioApagar", "id": "e1" })), 7);
    assert!(para_conn(&m, &s, 3).contains("\"lista\":[]"));
  }

  #[test]
  fn jogador_nao_envia_e_tipo_ou_conteudo_errado_e_recusado() {
    let mut m = mesa_com_tres();
    let s = m.tratar(2, ent(parte("x", "a", "image/png", &["bia"], PNG)), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    for (mime, dados) in [("text/html", PNG), ("image/svg+xml", PNG), ("application/pdf", PNG), ("image/png", "PHNjcmlwdD4=")] {
      let s = m.tratar(1, ent(parte("y", "a", mime, &["ana"], dados)), 6);
      assert_eq!(envios(&s, "erro")[0].1["motivo"], "envio_invalido", "{mime}");
      assert_eq!(m.envios_de("ana"), json!([]));
    }
    // grande demais
    let grande = "A".repeat(MAX_PARTE);
    let total = MAX_ENVIO_B64 / MAX_PARTE + 2;
    let mut recusado = false;
    for n in 0..total {
      let s = m.tratar(1, ent(json!({ "tipo": "envioParte", "id": "g", "nome": "g", "mime": "image/png", "para": ["ana"], "n": n, "total": total, "dados": grande })), 7);
      recusado |= !envios(&s, "erro").is_empty();
      if recusado {
        break;
      }
    }
    assert!(recusado);
    assert_eq!(m.envios_de("ana"), json!([]));
  }

  #[test]
  fn resumo_e_sha256() {
    assert_eq!(resumo_de(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    assert_eq!(resumo_de("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert_eq!(resumo_de(&"a".repeat(200)), "c2a908d98f5df987ade41b5fce213067efbcc21ef2240212a41e54b5e7c28ae5");
  }

  #[test]
  fn outro_computador_nao_entra_com_o_id_de_quem_ja_entrou() {
    let mut m = mesa_com_tres();
    // conectada ou fora, com ou sem coisa privada: segredo errado ou ausente não entra
    for _ in 0..2 {
      assert_eq!(entrar(&mut m, 8, "ana", Some("outro")).unwrap_err(), Recusa::Identidade);
      assert_eq!(entrar(&mut m, 8, "ana", None).unwrap_err(), Recusa::Identidade);
      m.sair(2, 6);
    }
    assert!(entrar(&mut m, 9, "ana", Some("seg-ana")).is_ok());
  }

  /// o que o app do mestre guarda: chega no bemvindo dele e em cada ligação nova, e nunca o segredo em si
  #[test]
  fn o_mestre_recebe_so_o_resumo_e_a_mesa_reaberta_continua_fechada() {
    let mut m = mesa();
    entrar_mestre(&mut m, 1).unwrap();
    let s = entrar(&mut m, 2, "bia", Some("seg-bia")).unwrap();
    let id = envios(&s, "identidade")[0].1.clone();
    assert_eq!(id["resumo"], resumo_de("seg-bia"));
    assert!(!para_conn(&m, &s, 1).contains("seg-bia"));
    // sussurro com a Bia na mesa
    m.tratar(1, ent(json!({ "tipo": "mensagem", "destino": "jogador", "para": "bia", "mensagem": { "id": "s1", "autor": "Mestre", "tipo": "texto", "texto": "segredo da Bia" } })), 5);
    m.sair(2, 6);
    // dona ausente: outra instalação não entra (e por isso não lê sussurro, arquivo nem ficha)
    assert_eq!(entrar(&mut m, 3, "bia", Some("invasor")).unwrap_err(), Recusa::Identidade);

    // mesa reaberta (servidor novo): o mestre devolve o que guardou
    let guardadas = json!({ "bia": resumo_de("seg-bia") });
    let mestre = |m: &mut Mesa, conn: ConnId| {
      let e = json!({ "v": VERSAO, "nome": "Mestre", "codigo": "", "papel": "mestre", "clienteId": "mestre1", "chave": "segredo", "identidades": guardadas });
      m.entrar(conn, serde_json::from_value(e).unwrap(), 1)
    };
    let mut m = mesa();
    mestre(&mut m, 1).unwrap();
    assert_eq!(entrar(&mut m, 3, "bia", Some("invasor")).unwrap_err(), Recusa::Identidade);
    assert_eq!(entrar(&mut m, 3, "bia", None).unwrap_err(), Recusa::Identidade);
    assert!(entrar(&mut m, 4, "bia", Some("seg-bia")).is_ok());

    // o invasor chegou antes do mestre: é posto para fora quando o mestre entra, antes de receber qualquer envio
    let mut m = mesa();
    entrar(&mut m, 3, "bia", Some("invasor")).unwrap();
    let s = mestre(&mut m, 1).unwrap();
    assert!(s.iter().any(|x| matches!(x, Saida::Fechar(3))));
    assert!(s.iter().any(|x| matches!(x, Saida::Enviar(Alvo::Conn(3), v) if v["motivo"] == "identidade")));
    let s = m.tratar(1, ent(parte("e1", "Carta", "application/pdf", &["bia"], PDF)), 5);
    assert!(envios(&s, "envios").is_empty(), "não há ninguém com o id dela para receber");
    assert!(entrar(&mut m, 4, "bia", Some("seg-bia")).is_ok());
  }

  #[test]
  fn esquecer_o_computador_so_o_mestre_e_a_primeira_entrada_liga_de_novo() {
    let mut m = mesa_com_tres();
    let s = m.tratar(3, ent(json!({ "tipo": "esquecerIdentidade", "id": "ana" })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    m.sair(2, 6);
    assert_eq!(entrar(&mut m, 8, "ana", Some("pc-novo")).unwrap_err(), Recusa::Identidade);
    m.tratar(1, ent(json!({ "tipo": "esquecerIdentidade", "id": "ana" })), 7);
    assert!(entrar(&mut m, 8, "ana", Some("pc-novo")).is_ok());
    m.sair(8, 8);
    assert_eq!(entrar(&mut m, 9, "ana", Some("seg-ana")).unwrap_err(), Recusa::Identidade);
  }

  #[test]
  fn passando_do_total_o_envio_novo_e_recusado_e_nada_some() {
    let mut m = mesa_com_tres();
    let cabeca = format!("{PNG}{}", "A".repeat(MAX_PARTE - PNG.len()));
    let resto = "A".repeat(MAX_PARTE);
    let n_partes = MAX_ENVIO_B64 / MAX_PARTE - 1;
    let mut cheio = None;
    for a in 0..8 {
      let id = format!("g{a}");
      for n in 0..n_partes {
        let dados = if n == 0 { &cabeca } else { &resto };
        let s = m.tratar(1, ent(json!({ "tipo": "envioParte", "id": id, "nome": id, "mime": "image/png", "para": ["ana"], "n": n, "total": n_partes, "dados": dados })), 7);
        if let Some((alvo, v)) = envios(&s, "envioCheio").first() {
          assert_eq!(*alvo, Alvo::Conn(1));
          assert_eq!(v["id"], id.as_str());
          cheio.get_or_insert(a);
        }
      }
    }
    let primeiro_recusado = cheio.expect("o limite total tem de recusar");
    let lista = m.envios_de("ana");
    let ids: Vec<&str> = lista.as_array().unwrap().iter().map(|x| x["id"].as_str().unwrap()).collect();
    let esperados: Vec<String> = (0..primeiro_recusado).map(|a| format!("g{a}")).collect();
    assert_eq!(ids, esperados.iter().map(String::as_str).collect::<Vec<_>>(), "os antigos continuam");
  }

  fn listas() -> Value {
    json!([{ "id": "p1", "nome": "Combate", "capa": "biblioteca/x.png", "faixas": [{ "id": "a1", "nome": "Tema", "video": "dQw4w9WgXcQ" }] }])
  }

  #[test]
  fn playlist_so_para_liberados_e_tirar_vale_na_hora() {
    let mut m = mesa_com_tres();
    let s = m.tratar(1, ent(json!({ "tipo": "playlistPublicar", "listas": listas() })), 5);
    assert!(s.is_empty(), "ninguém liberado ainda");
    let s = m.tratar(2, ent(json!({ "tipo": "playlistComando", "comando": { "acao": "parar" } })), 5);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "playlist_proibida");
    let s = m.tratar(1, ent(json!({ "tipo": "playlistLiberar", "ids": ["ana"] })), 6);
    let ana = para_conn(&m, &s, 2);
    assert!(ana.contains("Combate") && !ana.contains("capa"));
    assert_eq!(para_conn(&m, &s, 3), "");
    let s = m.tratar(2, ent(json!({ "tipo": "playlistComando", "comando": { "acao": "adicionar", "lista": "p1", "video": "abcdefghijk", "extra": 1 } })), 7);
    let c = envios(&s, "playlistComando");
    assert_eq!(c[0].0, Alvo::Mestres);
    assert_eq!(c[0].1["comando"], json!({ "acao": "adicionar", "lista": "p1", "video": "abcdefghijk" }));
    for ruim in [json!({ "acao": "apagarLista", "lista": "p1" }), json!({ "acao": "adicionar", "lista": "p1", "video": "<script>" })] {
      let s = m.tratar(2, ent(json!({ "tipo": "playlistComando", "comando": ruim })), 8);
      assert!(envios(&s, "playlistComando").is_empty());
    }
    let s = m.tratar(1, ent(json!({ "tipo": "playlistLiberar", "ids": [] })), 9);
    assert!(para_conn(&m, &s, 2).contains("\"pode\":false"));
    let s = m.tratar(2, ent(json!({ "tipo": "playlistComando", "comando": { "acao": "parar" } })), 10);
    assert_eq!(envios(&s, "erro")[0].1["motivo"], "playlist_proibida");
    let s = m.tratar(1, ent(json!({ "tipo": "playlistPublicar", "listas": listas() })), 11);
    assert!(s.is_empty());
  }

  #[test]
  fn jogador_nao_libera_nem_publica() {
    let mut m = mesa_com_tres();
    for e in [json!({ "tipo": "playlistLiberar", "ids": ["ana"] }), json!({ "tipo": "playlistPublicar", "listas": [] }), json!({ "tipo": "envioApagar", "id": "e" })] {
      let s = m.tratar(2, ent(e), 5);
      assert_eq!(envios(&s, "erro")[0].1["motivo"], "sem_permissao");
    }
  }
}
