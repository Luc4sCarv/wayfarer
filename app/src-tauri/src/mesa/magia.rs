// Magias na mesa (protocolo v23): o jogador só pede (magia, aprimoramentos, alvos, ponto da área). Aqui se confere o que
// o servidor sabe: que a magia é do livro, que os aprimoramentos existem, que os alvos são visíveis, a forma do pedido e
// o PM mínimo. A conta (área, dano, testes, PM exato) é do app do mestre; o que é manual ele resolve à mão.

use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

use serde_json::{json, Map, Value};

use super::{erro, id_valido, Alvo, ConnId, Mesa, Papel, Saida};

/// O mesmo arquivo que o app lê: não há segunda lista de magias para divergir.
const MAGIAS: &str = include_str!("../../../../data/livro-basico/magias.json");
const MAX_ALVOS: usize = 60;

fn catalogo() -> &'static HashMap<String, Value> {
  static C: OnceLock<HashMap<String, Value>> = OnceLock::new();
  C.get_or_init(|| {
    let v: Value = serde_json::from_str(MAGIAS).expect("magias.json");
    let entradas = v["entradas"].as_array().cloned().unwrap_or_default();
    entradas.into_iter().filter_map(|m| m["id"].as_str().map(str::to_string).map(|id| (id, m))).collect()
  })
}

/// O que o pedido pode ter, pela magia e pelos aprimoramentos marcados (espelho de `preparar` no app, só na forma).
pub(super) struct Forma {
  /// "nenhum" | "voce" | "alvos" | "area"
  pub modo: &'static str,
  /// cone, linha ou área pessoal: sai de quem lança, precisa do token dele
  pub de_quem_lanca: bool,
  pub max: usize,
  pub repete: bool,
  /// menor custo possível (Alta Arcana corta pela metade)
  pub pm_minimo: i64,
  /// o mestre resolve à mão: marcar alvos é opcional
  pub manual: bool,
}

pub(super) fn forma_do_pedido(magia: &str, escolhas: &Value) -> Option<Forma> {
  let m = catalogo().get(magia)?;
  let c = m.get("combate")?;
  let manual = c["automacao"].as_str() == Some("manual");
  let lista = m["aprimoramentos"].as_array().cloned().unwrap_or_default();
  let mut marcados: Vec<(usize, i64)> = Vec::new();
  for (k, v) in escolhas.as_object()? {
    let i: usize = k.parse().ok()?;
    let vezes = v.as_i64().filter(|n| (1..=99).contains(n))?;
    if i >= lista.len() {
      return None;
    }
    marcados.push((i, vezes));
  }
  marcados.sort();
  let truque = marcados.iter().any(|(i, _)| lista[*i]["truque"].as_bool() == Some(true));
  if truque && (marcados.len() > 1 || marcados[0].1 > 1) {
    return None;
  }
  let pm = if truque { 0 } else { m["pm"].as_i64().unwrap_or(0) + marcados.iter().map(|(i, v)| lista[*i]["custo_pm"].as_i64().unwrap_or(0) * v).sum::<i64>() };
  let pm_minimo = if pm <= 0 { 0 } else { (pm / 2).max(1) };

  let regra = |i: usize| c["aprimoramentos"].get(i).cloned().unwrap_or_else(|| json!({ "t": "manual" }));
  // o que o mestre resolve no lugar do efeito normal: fica só o custo e o texto
  if marcados.iter().any(|(i, _)| regra(*i)["troca"].as_bool() == Some(true)) {
    return Some(Forma { modo: "nenhum", de_quem_lanca: false, max: 0, repete: false, pm_minimo, manual: true });
  }
  let campos = |v: &Value| -> Map<String, Value> { v.as_object().cloned().unwrap_or_default() };
  let mut efeito = campos(c);
  if let Some((i, _)) = marcados.iter().find(|(i, _)| regra(*i)["t"] == "substitui") {
    efeito = campos(&regra(*i)["efeito"]);
  }
  for (i, _) in &marcados {
    let r = regra(*i);
    if r["t"] == "muda" {
      for k in ["alvos", "area", "projeteis", "alcance"] {
        if let Some(v) = r.get(k) {
          efeito.insert(k.into(), v.clone());
        }
      }
    }
  }
  let alvos = efeito.get("alvos").cloned().unwrap_or_else(|| json!({ "tipo": "nenhum" }));
  let mut n = alvos["n"].as_i64().unwrap_or(0);
  if n > 0 && alvos["tipo"] == "criaturas" {
    n += marcados.iter().map(|(i, v)| regra(*i)["alvos"].as_i64().filter(|_| regra(*i)["t"] == "soma").unwrap_or(0) * v).sum::<i64>();
  }
  let area = efeito.get("area").filter(|a| a.is_object());
  let projeteis = efeito.get("projeteis").and_then(Value::as_i64).unwrap_or(0);
  let alcance = efeito.get("alcance").and_then(Value::as_str).or_else(|| m["alcance"].as_str()).unwrap_or("");
  let modo = if area.is_some() {
    "area"
  } else {
    match alvos["tipo"].as_str() {
      Some("voce") => "voce",
      Some("criaturas") => "alvos",
      _ => "nenhum",
    }
  };
  let de_quem_lanca = area.is_some_and(|a| matches!(a["forma"].as_str(), Some("cone" | "linha")) || alcance == "pessoal");
  let max = if projeteis > 0 { projeteis as usize } else if n > 0 { n as usize } else { MAX_ALVOS };
  Some(Forma { modo, de_quem_lanca, max: max.min(MAX_ALVOS), repete: projeteis > 1, pm_minimo, manual })
}

impl Mesa {
  #[allow(clippy::too_many_arguments)]
  pub(super) fn magia(&mut self, conn: ConnId, papel: Papel, id: String, pagina: String, magia: String, escolhas: Value, alvos: Vec<String>, ponto: Option<Value>, atacante_token: Option<String>) -> Vec<Saida> {
    // quem pediu sabe qual pedido foi recusado (o painel dele fica aberto) e qual seguiu para o mestre
    let pedido = Some(id.clone()).filter(|i| id_valido(i));
    let recusa = |motivo: &str| {
      let mut e = erro(motivo);
      if let Some(i) = &pedido {
        e["magia"] = json!(i);
      }
      vec![Saida::Enviar(Alvo::Conn(conn), e)]
    };
    // as magias das ameaças ficam no app do mestre
    if papel != Papel::Jogador {
      return recusa("sem_permissao");
    }
    let escolhas = if escolhas.is_null() { json!({}) } else { escolhas };
    let Some(forma) = forma_do_pedido(&magia, &escolhas).filter(|_| id_valido(&id) && id.len() <= 59 && id.starts_with("mg")) else { return recusa("magia_invalida") };
    if self.mapa.as_ref().and_then(|m| m.get("id")).and_then(Value::as_str) != Some(pagina.as_str()) {
      return recusa("alvo_invalido");
    }
    let c = &self.clientes[&conn];
    let jogador_id = c.id.clone();
    let resumo = c.resumo.as_ref();
    let nome = super::limpar_nome(resumo.and_then(|r| r.get("personagem")).and_then(Value::as_str).filter(|s| !s.trim().is_empty()).unwrap_or(&c.nome));
    // PM mínimo, só com "Seguir o livro à risca" (o app do mestre faz a conta exata)
    let livro = c.ficha.as_ref().and_then(|f| f.get("livroARisca")).and_then(Value::as_bool) != Some(false);
    let numero = |k: &str| resumo.and_then(|r| r.get(k)).and_then(Value::as_f64);
    if livro && numero("pm").is_some_and(|pm| (pm + numero("pmTemp").unwrap_or(0.0)) < forma.pm_minimo as f64) {
      return recusa("pm_insuficiente");
    }
    if let Some(t) = &atacante_token {
      if self.token_publico(t).and_then(|t| t.get("dono")).and_then(Value::as_str) != Some(jogador_id.as_str()) {
        return recusa("token_alheio");
      }
    } else if forma.de_quem_lanca {
      return recusa("magia_invalida");
    }
    if alvos.len() > forma.max || (matches!(forma.modo, "voce" | "nenhum") && !alvos.is_empty()) || (forma.modo == "alvos" && alvos.is_empty() && !forma.manual) {
      return recusa("magia_invalida");
    }
    if alvos.iter().any(|a| self.token_publico(a).is_none()) {
      return recusa("alvo_invalido");
    }
    if !forma.repete && alvos.iter().collect::<HashSet<_>>().len() != alvos.len() {
      return recusa("magia_invalida");
    }
    let ponto = ponto.and_then(|p| Some((p.get("x")?.as_f64()?, p.get("y")?.as_f64()?))).filter(|(x, y)| x.abs() <= 1e7 && y.abs() <= 1e7);
    // a área fixa em quem lança não pede ponto; as outras pedem
    if forma.modo == "area" && ponto.is_none() && !forma.de_quem_lanca {
      return recusa("magia_invalida");
    }
    if !self.clientes.values().any(|c| c.papel == Papel::Mestre) {
      return recusa("mestre_offline");
    }
    let aceita = json!({ "tipo": "magiaAceita", "id": id });
    let mut m = json!({ "tipo": "magiaPedido", "id": id, "jogadorId": jogador_id, "nome": nome, "pagina": pagina, "magia": magia, "escolhas": escolhas, "alvos": alvos });
    if let Some((x, y)) = ponto.filter(|_| forma.modo == "area") {
      m["ponto"] = json!({ "x": x, "y": y });
    }
    if let Some(t) = atacante_token {
      m["atacanteToken"] = json!(t);
    }
    vec![Saida::Enviar(Alvo::Mestres, m), Saida::Enviar(Alvo::Conn(conn), aceita)]
  }
}
