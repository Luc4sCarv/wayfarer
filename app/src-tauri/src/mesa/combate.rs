// Combate (protocolo v16): o app do mestre calcula e decide; aqui só se confere quem manda, tamanhos e valores,
// e cada coisa vai a quem deve. Tudo é remontado campo a campo: o que não está na lista não passa.

use serde_json::{json, Map, Value};

use super::{erro, id_valido, Alvo, ConnId, Destino, Mesa, Papel, Registro, Saida};

const TIPOS_DANO: [&str; 11] = ["acido", "corte", "eletricidade", "essencia", "fogo", "frio", "impacto", "luz", "perfuracao", "psiquico", "trevas"];
const MAX_DANO: i64 = 100_000;
const PROJETEIS: [&str; 3] = ["flecha", "virote", "arremesso"];
/// Ameaça escondida: nomes neutros no lugar do atacante e da arma.
const ATACANTE_OCULTO: &str = "Atacante oculto";
const ATAQUE_OCULTO: &str = "Ataque oculto";
const MAGIA_OCULTA: &str = "Magia oculta";

fn texto(o: &Map<String, Value>, k: &str, max: usize) -> String {
  o.get(k).and_then(Value::as_str).unwrap_or("").chars().filter(|c| !c.is_control()).take(max).collect()
}
fn inteiro(o: &Map<String, Value>, k: &str, min: i64, max: i64) -> Option<i64> {
  o.get(k).and_then(Value::as_i64).filter(|n| (min..=max).contains(n))
}
fn verdadeiro(o: &Map<String, Value>, k: &str) -> bool {
  o.get(k).and_then(Value::as_bool) == Some(true)
}
fn ids(v: Option<&Value>, max: usize) -> Vec<&str> {
  v.and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_str).filter(|s| id_valido(s)).take(max).collect()).unwrap_or_default()
}
fn textos(v: Option<&Value>, max: usize, tamanho: usize) -> Vec<String> {
  let limpo = |s: &str| s.chars().filter(|c| !c.is_control()).take(tamanho).collect::<String>();
  v.and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_str).take(max).map(limpo).filter(|s| !s.is_empty()).collect()).unwrap_or_default()
}
fn ponto(v: Option<&Value>) -> Option<Value> {
  let o = v?.as_object()?;
  let (x, y) = (o.get("x")?.as_f64()?, o.get("y")?.as_f64()?);
  (x.abs() <= 1e7 && y.abs() <= 1e7).then(|| json!({ "x": x, "y": y }))
}
fn copiar_numeros(de: &Map<String, Value>, para: &mut Value, chaves: &[&str]) {
  for k in chaves {
    if let Some(n) = inteiro(de, k, -MAX_DANO, MAX_DANO) {
      para[*k] = json!(n);
    }
  }
}

/// O efeito de magia que um jogador aplica na própria ficha.
fn filtrar_efeito(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let mut golpes = Vec::new();
  for g in o.get("golpes")?.as_array()?.iter().take(12) {
    let g = g.as_object()?;
    let dano = g.get("dano")?.as_str().filter(|d| matches!(*d, "total" | "metade" | "anula"))?;
    let mut partes = Vec::new();
    for p in g.get("partes")?.as_array()?.iter().take(8) {
      let p = p.as_object()?;
      let tipo = p.get("tipo")?.as_str().filter(|t| TIPOS_DANO.contains(t))?;
      let mut x = json!({ "tipo": tipo, "valor": inteiro(p, "valor", 0, MAX_DANO)?, "dados": texto(p, "dados", 120) });
      if verdadeiro(p, "nao_letal") {
        x["nao_letal"] = json!(true);
      }
      partes.push(x);
    }
    let mut golpe = json!({ "partes": partes, "dano": dano });
    if let Some(t) = g.get("teste").and_then(Value::as_object) {
      let pericia = t.get("pericia")?.as_str().filter(|p| matches!(*p, "fortitude" | "reflexos" | "vontade"))?;
      golpe["teste"] = json!({ "pericia": pericia, "d20": inteiro(t, "d20", 1, 20)?, "total": inteiro(t, "total", -1000, 1020)?, "cd": inteiro(t, "cd", 0, 1000)?, "passou": verdadeiro(t, "passou") });
    }
    golpes.push(golpe);
  }
  let mut e = json!({ "nome": texto(o, "nome", 80), "golpes": golpes });
  for k in ["cura", "pvTemp", "pm", "recupera"] {
    if let Some(n) = inteiro(o, k, 0, MAX_DANO) {
      e[k] = json!(n);
    }
  }
  // o item que se gasta (poção, pergaminho, alquímico, catalisador)
  if let Some(g) = o.get("gasta").and_then(Value::as_object) {
    let id = |k: &str| g.get(k).and_then(Value::as_str).filter(|s| id_valido(s));
    if let Some(item) = id("item") {
      let mut x = json!({ "item": item });
      if verdadeiro(g, "magico") {
        x["magico"] = json!(true);
      }
      if let Some(m) = id("magia") {
        x["magia"] = json!(m);
      }
      e["gasta"] = x;
    }
  }
  if verdadeiro(o, "naoMagica") {
    e["naoMagica"] = json!(true);
  }
  // os testes que a mesa rolou pelo jogador: o que vale um teste se gasta
  let testes: Vec<&str> = ids(o.get("testes"), 3).into_iter().filter(|p| matches!(*p, "fortitude" | "reflexos" | "vontade")).collect();
  if !testes.is_empty() {
    e["testes"] = json!(testes);
  }
  let condicoes = ids(o.get("condicoes"), 20);
  if !condicoes.is_empty() {
    e["condicoes"] = json!(condicoes);
  }
  if let Some(r) = o.get("remove").and_then(Value::as_object) {
    e["remove"] = json!({ "n": inteiro(r, "n", 0, 40).unwrap_or(0), "de": ids(r.get("de"), 20) });
  }
  if verdadeiro(o, "agravaMagia") {
    e["agravaMagia"] = json!(true);
  }
  // "Encerrar magia": os registros da ficha que acabaram
  let encerra = ids(o.get("encerra"), 20);
  if !encerra.is_empty() {
    e["encerra"] = json!(encerra);
  }
  Some(e)
}

/// A parte de magia do cartão, campo a campo.
fn filtrar_cartao_magia(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let cena = o.get("cena")?.as_object()?;
  let id = |k: &str| cena.get(k).and_then(Value::as_str).filter(|s| id_valido(s));
  let mut s = json!({ "pagina": id("pagina")? });
  if let Some(de) = id("de") {
    s["de"] = json!(de);
  }
  for k in ["ponto", "origem"] {
    if let Some(p) = ponto(cena.get(k)) {
      s[k] = p;
    }
  }
  if let Some(f) = id("forma") {
    s["forma"] = json!(f);
  }
  if let Some(m) = cena.get("m").and_then(Value::as_f64).filter(|m| (0.0..=10_000.0).contains(m)) {
    s["m"] = json!(m);
  }
  let mut alvos = Vec::new();
  for a in o.get("alvos")?.as_array()?.iter().take(120) {
    let a = a.as_object()?;
    let estado = a.get("estado")?.as_str().filter(|e| matches!(*e, "aguardando_mestre" | "aguardando_jogador" | "aplicado" | "desfeito"))?;
    let token = a.get("token").and_then(Value::as_str).filter(|s| id_valido(s));
    let mut x = json!({ "token": token, "nome": texto(a, "nome", 80), "passou": a.get("passou").and_then(Value::as_bool), "condicoes": ids(a.get("condicoes"), 20), "estado": estado });
    for k in ["oculto", "ajustado"] {
      if verdadeiro(a, k) {
        x[k] = json!(true);
      }
    }
    copiar_numeros(a, &mut x, &["setas", "cura", "d20", "bonus", "ajuste", "total", "dano"]);
    if let Some(sg) = a.get("segredo").and_then(Value::as_object) {
      let mut y = json!({});
      copiar_numeros(sg, &mut y, &["d20", "bonus", "ajuste", "total", "dano", "pv"]);
      x["segredo"] = y;
    }
    alvos.push(x);
  }
  let mut m = json!({ "magia": o.get("magia")?.as_str().filter(|s| id_valido(s))?, "pm": inteiro(o, "pm", 0, 1000)?, "alvos": alvos, "cena": s });
  copiar_numeros(o, &mut m, &["cd", "cura"]);
  if let Some(p @ ("fortitude" | "reflexos" | "vontade")) = o.get("pericia").and_then(Value::as_str) {
    m["pericia"] = json!(p);
  }
  for k in ["daAmeaca", "encerrada"] {
    if verdadeiro(o, k) {
      m[k] = json!(true);
    }
  }
  for (k, max) in [("area", 80), ("motivo", 300), ("aplicacao", 120), ("texto", 4000), ("textoMestre", 4000)] {
    let t = texto(o, k, max);
    if !t.is_empty() {
      m[k] = json!(t);
    }
  }
  for (k, n) in [("manuais", 30), ("notas", 12)] {
    let l = textos(o.get(k), n, 600);
    if !l.is_empty() {
      m[k] = json!(l);
    }
  }
  Some(m)
}

/// `Some(null)` se ausente; `None` se veio fora dos limites.
fn dano_ou_nulo(o: &Map<String, Value>, k: &str) -> Option<Value> {
  match o.get(k) {
    None | Some(Value::Null) => Some(Value::Null),
    Some(_) => inteiro(o, k, 0, MAX_DANO).map(Value::from),
  }
}
fn tipos(o: &Map<String, Value>) -> Vec<&str> {
  o.get("tipos").and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_str).filter(|t| TIPOS_DANO.contains(t)).take(TIPOS_DANO.len()).collect()).unwrap_or_default()
}

fn filtrar_ataque(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let r = o.get("rolagem")?.as_object()?;
  let arma = texto(o, "arma", 80);
  let chave = texto(o, "chave", 80);
  if arma.trim().is_empty() || chave.is_empty() {
    return None;
  }
  let qualidades: Vec<String> = o
    .get("qualidades")
    .and_then(Value::as_array)
    .map(|a| a.iter().filter_map(Value::as_str).take(8).map(|s| s.chars().take(40).collect()).collect())
    .unwrap_or_default();
  let mut a = json!({
    "chave": chave, "arma": arma, "dano": texto(o, "dano", 60), "critico": texto(o, "critico", 12),
    "tipos": tipos(o), "qualidades": qualidades,
    "rolagem": {
      "d20": inteiro(r, "d20", 1, 20)?,
      "bonus": inteiro(r, "bonus", -1000, 1000)?,
      "total": inteiro(r, "total", -1000, 1020)?,
      "margem": inteiro(r, "margem", 2, 20)?,
      "mult": inteiro(r, "mult", 1, 10)?,
      "ameaca": verdadeiro(r, "ameaca"),
      "danoNormal": dano_ou_nulo(r, "danoNormal")?,
      "danoCritico": dano_ou_nulo(r, "danoCritico")?,
      "detalhe": texto(r, "detalhe", 200),
    }
  });
  if let Some(p) = o.get("projetil").and_then(Value::as_str).filter(|p| PROJETEIS.contains(p)) {
    a["projetil"] = json!(p);
  }
  // a condição que entrou no bônus ("Abalado −2")
  let nota = texto(o, "nota", 200);
  if !nota.is_empty() {
    a["nota"] = json!(nota);
  }
  // o que volta a quem atacou se errar
  let volta = texto(o, "volta", 120);
  if !volta.is_empty() {
    a["volta"] = json!(volta);
  }
  // quanto do dano é extra (não multiplica): a revisão de quem levou o separa
  if let Some(x) = inteiro(r, "extra", -MAX_DANO, MAX_DANO) {
    a["rolagem"]["extra"] = json!(x);
  }
  // os dados extras de outro tipo (null = sem tipo): a conta de quem levou precisa deles, até de atacante oculto
  if let Some(p) = r.get("parte").and_then(Value::as_object) {
    let tipo = p.get("tipo").and_then(Value::as_str);
    if let (Some(n), true) = (inteiro(p, "valor", 1, MAX_DANO), tipo.is_none_or(|t| TIPOS_DANO.contains(&t))) {
      a["rolagem"]["parte"] = json!({ "valor": n, "tipo": tipo });
    }
  }
  Some(a)
}

fn filtrar_proposta(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let id = o.get("id")?.as_str().filter(|s| id_valido(s))?;
  let mut p = json!({
    "id": id, "atacante": texto(o, "atacante", 80),
    "acerto": verdadeiro(o, "acerto"), "previsto": inteiro(o, "previsto", 0, MAX_DANO)?,
  });
  // magia: o efeito pronto no lugar do ataque
  if let Some(m) = o.get("magia") {
    p["magia"] = filtrar_efeito(m)?;
    // ameaça escondida: o jogador sabe que foi uma magia e o que ela faz nele, não quem nem qual
    if verdadeiro(o, "oculto") {
      p["oculto"] = json!(true);
      p["atacante"] = json!(ATACANTE_OCULTO);
      p["magia"]["nome"] = json!(MAGIA_OCULTA);
      for g in p["magia"]["golpes"].as_array_mut().into_iter().flatten() {
        for parte in g["partes"].as_array_mut().into_iter().flatten() {
          parte["dados"] = json!("");
        }
      }
    }
    return Some(p);
  }
  p["ataque"] = filtrar_ataque(o.get("ataque")?)?;
  if verdadeiro(o, "oculto") {
    // o servidor garante o segredo mesmo que o app do mestre mande os nomes
    p["oculto"] = json!(true);
    p["atacante"] = json!(ATACANTE_OCULTO);
    let a = &mut p["ataque"];
    a["chave"] = json!("oculto");
    a["arma"] = json!(ATAQUE_OCULTO);
    a["dano"] = json!("");
    a["critico"] = json!("");
    if let Some(a) = a.as_object_mut() {
      a.remove("projetil");
      a.remove("nota");
    }
    let d20 = if a["rolagem"]["ameaca"] == json!(true) { 20 } else { 10 };
    for (k, v) in [("d20", d20), ("bonus", 0), ("total", d20), ("margem", 20), ("mult", 2)] {
      a["rolagem"][k] = json!(v);
    }
    a["rolagem"]["detalhe"] = json!("");
    if let Some(r) = a["rolagem"].as_object_mut() {
      r.remove("extra");
    }
  }
  Some(p)
}

/// Só os números conhecidos de `conta`/`segredo`.
fn filtrar_numeros(v: Option<&Value>) -> Option<Value> {
  let o = v?.as_object()?;
  let mut s = Map::new();
  for k in ["defesa", "final", "rd", "vulnerabilidade", "pv", "pvMax"] {
    if let Some(n) = inteiro(o, k, -MAX_DANO, MAX_DANO) {
      s.insert(k.into(), json!(n));
    }
  }
  if let Some(b) = o.get("imune").and_then(Value::as_bool) {
    s.insert("imune".into(), json!(b));
  }
  // condições que entraram na Defesa
  let nota = texto(o, "nota", 200);
  if !nota.is_empty() {
    s.insert("nota".into(), json!(nota));
  }
  (!s.is_empty()).then(|| Value::Object(s))
}

fn filtrar_cartao(v: &Value) -> Option<Value> {
  let o = v.as_object()?;
  let id = o.get("id")?.as_str().filter(|s| id_valido(s) && s.len() <= 59)?;
  let estado = o.get("estado")?.as_str().filter(|e| matches!(*e, "pendente" | "aplicado" | "recusado" | "desfeito"))?;
  let magia = match o.get("magia") {
    None => None,
    Some(m) => Some(filtrar_cartao_magia(m)?),
  };
  let mut c = json!({
    "id": id, "estado": estado,
    "atacante": texto(o, "atacante", 80), "alvo": texto(o, "alvo", 80), "arma": texto(o, "arma", 80), "tipos": tipos(o),
    "d20": inteiro(o, "d20", if magia.is_some() { 0 } else { 1 }, 20)?, "bonus": inteiro(o, "bonus", -1000, 1000)?, "total": inteiro(o, "total", -1000, 1020)?,
    "acertou": o.get("acertou").and_then(Value::as_bool), "critico": verdadeiro(o, "critico"),
    "dano": dano_ou_nulo(o, "dano")?, "detalhe": texto(o, "detalhe", 200),
  });
  if let Some(q @ ("mestre" | "jogador")) = o.get("aguardando").and_then(Value::as_str) {
    c["aguardando"] = json!(q);
  }
  let nota = texto(o, "nota", 200);
  if !nota.is_empty() {
    c["nota"] = json!(nota);
  }
  // o dano veio de uma condição (Em Chamas), não de um ataque
  let condicao = texto(o, "condicao", 40);
  if !condicao.is_empty() {
    c["condicao"] = json!(condicao);
  }
  for k in ["ajustado", "oculto", "animar"] {
    if verdadeiro(o, k) {
      c[k] = json!(true);
    }
  }
  if let Some(cena) = o.get("cena").and_then(Value::as_object) {
    let id = |k: &str| cena.get(k).and_then(Value::as_str).filter(|s| id_valido(s));
    if let (Some(pagina), Some(alvo)) = (id("pagina"), id("alvo")) {
      let mut s = json!({ "pagina": pagina, "alvo": alvo });
      if let Some(de) = id("de") {
        s["de"] = json!(de);
      }
      if let Some(p) = cena.get("projetil").and_then(Value::as_str).filter(|p| PROJETEIS.contains(p)) {
        s["projetil"] = json!(p);
      }
      c["cena"] = s;
    }
  }
  for k in ["conta", "segredo"] {
    if let Some(n) = filtrar_numeros(o.get(k)) {
      c[k] = n;
    }
  }
  if let Some(m) = magia {
    c["magia"] = m;
  }
  Some(c)
}

/// A mensagem como um jogador pode vê-la. `segredo` (Defesa, PV e defesas do alvo) só sai do mestre se ele mandar
/// mostrar, e mesmo assim só Defesa, PV e o dano final: RD e vulnerabilidade continuam escondidas.
pub(super) fn publica(mensagem: &Value, revelar: bool) -> Value {
  let mut m = mensagem.clone();
  let Some(acao) = m.get_mut("acao").and_then(Value::as_object_mut) else { return m };
  let oculto = acao.get("oculto").and_then(Value::as_bool) == Some(true);
  if oculto {
    // nada que diga quem atacou, com o quê ou de onde
    for (k, v) in [("atacante", json!(ATACANTE_OCULTO)), ("arma", json!(ATAQUE_OCULTO)), ("tipos", json!([])), ("d20", json!(0)), ("bonus", json!(0)), ("total", json!(0)), ("dano", Value::Null), ("detalhe", json!("")), ("critico", json!(false))] {
      acao.insert(k.into(), v);
    }
    acao.remove("nota");
    if let Some(cena) = acao.get_mut("cena").and_then(Value::as_object_mut) {
      cena.remove("de");
      cena.remove("projetil");
    }
  }
  if let Some(magia) = acao.get_mut("magia").and_then(Value::as_object_mut) {
    // o texto do bloco é do mestre; o PM e os avisos de quem é ameaça também
    magia.remove("textoMestre");
    if magia.get("daAmeaca").and_then(Value::as_bool) == Some(true) {
      magia.insert("pm".into(), json!(0));
      magia.remove("notas");
    }
    if oculto {
      magia.insert("magia".into(), json!("oculto"));
      for k in ["pericia", "cd", "cura", "area", "manuais", "notas", "motivo", "texto", "aplicacao"] {
        magia.remove(k);
      }
      if let Some(cena) = magia.get_mut("cena").and_then(Value::as_object_mut) {
        for k in ["de", "ponto", "origem", "forma", "m"] {
          cena.remove(k);
        }
      }
    }
  }
  if oculto && acao.contains_key("magia") {
    acao.insert("arma".into(), json!(MAGIA_OCULTA));
  }
  // magia: alvo escondido não aparece (nem na contagem) e a conta de cada ameaça fica com o mestre
  if let Some(alvos) = acao.get_mut("magia").and_then(|m| m.get_mut("alvos")).and_then(Value::as_array_mut) {
    alvos.retain(|a| a.get("oculto").and_then(Value::as_bool) != Some(true));
    for a in alvos.iter_mut().filter_map(Value::as_object_mut) {
      if let Some(mut s) = a.remove("segredo") {
        if revelar {
          if let Some(o) = s.as_object_mut() {
            o.retain(|k, _| matches!(k.as_str(), "pv" | "dano"));
          }
          a.insert("segredo".into(), s);
        }
      }
    }
  }
  if let Some(mut s) = acao.remove("segredo") {
    if revelar && !oculto {
      if let Some(o) = s.as_object_mut() {
        o.retain(|k, _| matches!(k.as_str(), "defesa" | "pv" | "pvMax" | "final"));
      }
      acao.insert("segredo".into(), s);
    }
  }
  if oculto {
    m["autor"] = json!(ATACANTE_OCULTO);
  }
  m
}

impl Mesa {
  fn responder_erro(conn: ConnId, motivo: &str) -> Vec<Saida> {
    vec![Saida::Enviar(Alvo::Conn(conn), erro(motivo))]
  }

  fn conexao_do_jogador(&self, id: &str) -> Option<ConnId> {
    self.clientes.iter().find(|(_, c)| c.id == id && c.papel == Papel::Jogador).map(|(k, _)| *k)
  }

  /// Token visível aos jogadores na página atual (camadas Tokens e Frente já filtradas).
  pub(super) fn token_publico(&self, id: &str) -> Option<&Value> {
    let objetos = self.mapa.as_ref()?.get("objetos")?;
    ["tokens", "frente"]
      .iter()
      .filter_map(|c| objetos.get(c).and_then(Value::as_array))
      .flatten()
      .find(|t| t.get("tipo").and_then(Value::as_str) == Some("token") && t.get("id").and_then(Value::as_str) == Some(id))
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn ataque(&mut self, conn: ConnId, papel: Papel, id: String, pagina: String, alvo: String, atacante_token: Option<String>, ataque: Value) -> Vec<Saida> {
    // o ataque das ameaças é calculado no app do mestre: por aqui só passa o de jogador
    if papel != Papel::Jogador {
      return Self::responder_erro(conn, "sem_permissao");
    }
    let Some(ataque) = filtrar_ataque(&ataque).filter(|_| id_valido(&id) && id.len() <= 59) else { return Self::responder_erro(conn, "ataque_invalido") };
    if self.mapa.as_ref().and_then(|m| m.get("id")).and_then(Value::as_str) != Some(pagina.as_str()) || self.token_publico(&alvo).is_none() {
      return Self::responder_erro(conn, "alvo_invalido");
    }
    let c = &self.clientes[&conn];
    let jogador_id = c.id.clone();
    let nome = c.resumo.as_ref().and_then(|r| r.get("personagem")).and_then(Value::as_str).filter(|s| !s.trim().is_empty()).unwrap_or(&c.nome);
    let nome = super::limpar_nome(nome);
    if let Some(t) = &atacante_token {
      if self.token_publico(t).and_then(|t| t.get("dono")).and_then(Value::as_str) != Some(jogador_id.as_str()) {
        return Self::responder_erro(conn, "token_alheio");
      }
    }
    if !self.clientes.values().any(|c| c.papel == Papel::Mestre) {
      return Self::responder_erro(conn, "mestre_offline");
    }
    let mut m = json!({ "tipo": "ataquePedido", "id": id, "jogadorId": jogador_id, "nome": nome, "pagina": pagina, "alvo": alvo, "ataque": ataque });
    if let Some(t) = atacante_token {
      m["atacanteToken"] = json!(t);
    }
    vec![Saida::Enviar(Alvo::Mestres, m)]
  }

  pub(super) fn dano_jogador(&mut self, conn: ConnId, papel: Papel, jogador_id: &str, dano: &Value) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::responder_erro(conn, "sem_permissao");
    }
    let Some(dano) = filtrar_proposta(dano) else { return Self::responder_erro(conn, "valor_invalido") };
    let Some(alvo) = self.conexao_do_jogador(jogador_id) else { return Self::responder_erro(conn, "jogador_offline") };
    vec![Saida::Enviar(Alvo::Conn(alvo), json!({ "tipo": "danoRecebido", "dano": dano }))]
  }

  pub(super) fn dano_desfazer(&mut self, conn: ConnId, papel: Papel, jogador_id: &str, id: &str) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::responder_erro(conn, "sem_permissao");
    }
    if !id_valido(id) {
      return Self::responder_erro(conn, "valor_invalido");
    }
    let Some(alvo) = self.conexao_do_jogador(jogador_id) else { return Self::responder_erro(conn, "jogador_offline") };
    vec![Saida::Enviar(Alvo::Conn(alvo), json!({ "tipo": "danoDesfazer", "id": id }))]
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn dano_resposta(&mut self, conn: ConnId, papel: Papel, id: &str, valor: i64, ajustado: bool, desfeito: bool, condicoes: Option<Vec<String>>) -> Vec<Saida> {
    if papel != Papel::Jogador {
      return Self::responder_erro(conn, "sem_permissao");
    }
    if !id_valido(id) || !(0..=MAX_DANO).contains(&valor) {
      return Self::responder_erro(conn, "valor_invalido");
    }
    // o `jogadorId` é o do remetente: ninguém responde pelo outro
    let jogador_id = self.clientes[&conn].id.clone();
    let mut m = json!({ "tipo": "danoResposta", "jogadorId": jogador_id, "id": id, "final": valor, "ajustado": ajustado, "desfeito": desfeito });
    if let Some(c) = condicoes {
      m["condicoes"] = json!(c.into_iter().filter(|s| id_valido(s)).take(20).collect::<Vec<_>>());
    }
    vec![Saida::Enviar(Alvo::Mestres, m)]
  }

  /// Alvo de magia que os jogadores não recebem no mapa fica marcado como oculto, mesmo que o app do mestre não marque.
  fn esconder_alvos(&self, mensagem: &mut Value) {
    let Some(magia) = mensagem.get_mut("acao").and_then(|a| a.get_mut("magia")) else { return };
    // em outra página não há como conferir pelo mapa: vale a marca do mestre
    if self.mapa.as_ref().and_then(|m| m.get("id")) != magia.get("cena").and_then(|c| c.get("pagina")) {
      return;
    }
    let Some(alvos) = magia.get_mut("alvos").and_then(Value::as_array_mut) else { return };
    for a in alvos {
      if a.get("token").and_then(Value::as_str).is_some_and(|t| self.token_publico(t).is_none()) {
        a["oculto"] = json!(true);
      }
    }
  }

  /// Cria ou substitui o cartão da ação no histórico; o mestre recebe inteiro e os jogadores sem o `segredo`.
  pub(super) fn cartao(&mut self, conn: ConnId, papel: Papel, mensagem: &Value, mostrar_alvo: bool) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return Self::responder_erro(conn, "sem_permissao");
    }
    let montada = mensagem.as_object().and_then(|o| {
      let acao = filtrar_cartao(o.get("acao")?)?;
      let id = format!("acao-{}", acao["id"].as_str()?);
      if o.get("tipo").and_then(Value::as_str) != Some("acao") || o.get("id").and_then(Value::as_str) != Some(id.as_str()) {
        return None;
      }
      Some(json!({ "id": id, "quando": o.get("quando").and_then(Value::as_u64)?, "autor": texto(o, "autor", 80), "tipo": "acao", "acao": acao }))
    });
    let Some(mut mensagem) = montada else { return Self::responder_erro(conn, "mensagem_invalida") };
    self.esconder_alvos(&mut mensagem);
    let r = Registro { de_id: self.clientes[&conn].id.clone(), de_mestre: true, destino: Destino::Todos, para: None, mensagem, revelar: mostrar_alvo };
    let para_mestre = Self::envelope(&r, Papel::Mestre);
    let para_jogadores = Self::envelope(&r, Papel::Jogador);
    match self.historico.iter_mut().find(|x| x.mensagem["tipo"] == "acao" && x.mensagem["id"] == r.mensagem["id"]) {
      Some(antigo) => *antigo = r,
      None => self.guardar(r),
    }
    vec![Saida::Enviar(Alvo::Mestres, para_mestre), Saida::Enviar(Alvo::Jogadores, para_jogadores)]
  }
}
