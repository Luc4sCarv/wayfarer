//! Efeitos visuais (menu FX, protocolo v18). Só visual: não toca PV, chat, iniciativa nem a página. O servidor valida o
//! nome do efeito numa lista fixa, os ajustes conhecidos e os limites, repassa a quem está na página e guarda só os contínuos
//! (loop e aura persistente), para quem entra depois. Nunca leva nome nem id de token.

use super::*;

/// (efeito, destino): `N` = só o ponto; `O` = exige origem e destino (x2, y2); `P` = o destino é opcional.
const EFEITOS: &[(&str, char)] = &[
  ("slash", 'N'), ("impacto", 'N'), ("perfuracao", 'N'), ("flecha", 'O'), ("erro", 'N'), ("critico", 'N'), ("setas", 'O'), ("raio", 'O'),
  ("linha", 'O'), ("cone", 'O'), ("explosao", 'N'), ("area-chao", 'N'), ("coluna", 'N'), ("toque", 'N'), ("cura", 'N'), ("aura", 'N'), ("mental", 'N'),
  // épicas
  ("chuva-de-meteoros", 'N'), ("mata-dragao", 'O'), ("desintegrar", 'O'), ("raio-polar", 'O'), ("furia-do-panteao", 'N'),
  ("barragem-elemental-de-vectorius", 'O'), ("deflagracao-de-mana", 'N'), ("toque-da-morte", 'N'), ("buraco-negro", 'N'), ("terremoto", 'N'),
  ("relampago-flamejante-de-reynard", 'O'), ("colera-de-azgher", 'N'),
  // famosas
  ("bola-de-fogo", 'P'), ("relampago", 'O'), ("seta-infalivel-de-talude", 'O'), ("explosao-de-chamas", 'O'), ("curar-ferimentos", 'N'),
  ("raio-solar", 'O'), ("toque-chocante", 'N'), ("lanca-ignea-de-aleph", 'O'), ("tentaculos-de-trevas", 'N'),
];
const ELEMENTOS: &[&str] = &["fogo", "frio", "eletricidade", "acido", "trevas", "luz", "essencia", "cura", "neutro"];
/// Lançamentos por pessoa dentro da janela (rajada).
pub const FX_RAJADA: usize = 8;
pub const FX_JANELA_MS: u64 = 4000;
/// Efeitos contínuos ligados ao mesmo tempo: por pessoa e na mesa.
pub const FX_CONTINUOS_PESSOA: usize = 4;
pub const FX_CONTINUOS_MESA: usize = 12;

/// Um efeito contínuo ligado agora: o JSON que foi aos clientes (`id`, `de`, `pagina`...).
pub struct FxAtivo {
  pub id: String,
  pub de: String,
  pub papel: Papel,
  pub dados: Value,
}

/// Só as chaves conhecidas, com os limites de cada uma (medidas em quadrados da grade). `None` = recusar.
fn ajustes_validos(v: Option<&Value>) -> Option<Map<String, Value>> {
  let o = match v {
    None | Some(Value::Null) => return Some(Map::new()),
    Some(v) => v.as_object()?,
  };
  let mut sai = Map::new();
  for (k, v) in o {
    let entre = |min: f64, max: f64| v.as_f64().is_some_and(|n| n.is_finite() && (min..=max).contains(&n));
    let ok = match k.as_str() {
      "elemento" => v.as_str().is_some_and(|s| ELEMENTOS.contains(&s)),
      "cor" => v.as_str().is_some_and(|s| s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit())),
      "projetil" => matches!(v.as_str(), Some("flecha" | "virote" | "arremesso")),
      "quantidade" => v.as_u64().is_some_and(|n| (1..=12).contains(&n)),
      "tamanho" | "raio" => entre(0.1, 20.0),
      "largura" | "altura" => entre(0.25, 40.0),
      "abertura" => entre(10.0, 180.0),
      "angulo" => entre(-180.0, 180.0),
      "persistente" | "repetir" => v.is_boolean(),
      _ => false,
    };
    if !ok {
      return None;
    }
    sai.insert(k.clone(), v.clone());
  }
  Some(sai)
}

impl Mesa {
  /// Os efeitos contínuos que quem chega deve ver (o jogador, só os da página dele).
  pub(super) fn fx_para(&self, papel: Papel) -> Value {
    let pagina = self.pagina_dos_jogadores();
    Value::Array(self.fx.iter().filter(|f| papel == Papel::Mestre || f.dados["pagina"].as_str() == pagina).map(|f| f.dados.clone()).collect())
  }

  fn pagina_dos_jogadores(&self) -> Option<&str> {
    self.mapa.as_ref().and_then(|m| m.get("id")).and_then(Value::as_str)
  }

  /// Desliga os efeitos contínuos escolhidos e avisa todos.
  pub(super) fn parar_fx_onde(&mut self, quais: impl Fn(&FxAtivo) -> bool) -> Vec<Saida> {
    let ids: Vec<String> = self.fx.iter().filter(|f| quais(f)).map(|f| f.id.clone()).collect();
    if ids.is_empty() {
      return vec![];
    }
    self.fx.retain(|f| !ids.contains(&f.id));
    vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "fxParar", "ids": ids }))]
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn lancar_fx(&mut self, conn: ConnId, papel: Papel, pagina: String, efeito: String, x: f64, y: f64, x2: Option<f64>, y2: Option<f64>, ajustes: Option<Value>, agora: u64) -> Vec<Saida> {
    let responder = |m: &str| vec![Saida::Enviar(Alvo::Conn(conn), erro(m))];
    if papel != Papel::Mestre && !self.fx_jogadores {
      return responder("fx_proibido");
    }
    let Some(&(_, destino)) = EFEITOS.iter().find(|e| e.0 == efeito) else { return responder("fx_invalido") };
    let coord = |n: f64| n.is_finite() && n.abs() <= 1e7;
    let para = match (x2, y2) {
      (None, None) => None,
      (Some(a), Some(b)) if coord(a) && coord(b) && destino != 'N' => Some((a, b)),
      _ => return responder("fx_invalido"),
    };
    if !coord(x) || !coord(y) || (destino == 'O' && para.is_none()) {
      return responder("fx_invalido");
    }
    let Some(ajustes) = ajustes_validos(ajustes.as_ref()) else { return responder("fx_invalido") };
    let na_pagina_dos_jogadores = self.pagina_dos_jogadores() == Some(pagina.as_str());
    // o jogador só lança na página em que a mesa está; o mestre também noutra (só os mestres veem)
    if !id_valido(&pagina) || (papel != Papel::Mestre && !na_pagina_dos_jogadores) {
      return responder("pagina_invalida");
    }
    let ligado = |k: &str| ajustes.get(k).and_then(Value::as_bool) == Some(true);
    let continuo = ligado("repetir") || (efeito == "aura" && ligado("persistente"));
    let c = self.clientes.get_mut(&conn).unwrap();
    let de = c.id.clone();
    c.fx_recentes.retain(|&t| agora.saturating_sub(t) < FX_JANELA_MS);
    if c.fx_recentes.len() >= FX_RAJADA {
      return responder("fx_rapido");
    }
    if continuo && (self.fx.len() >= FX_CONTINUOS_MESA || self.fx.iter().filter(|f| f.de == de).count() >= FX_CONTINUOS_PESSOA) {
      return responder("fx_limite");
    }
    c.fx_recentes.push(agora);
    self.fx_prox += 1;
    let id = format!("fx{}", self.fx_prox);
    let mut dados = json!({ "id": id, "de": de, "pagina": pagina, "efeito": efeito, "x": x, "y": y, "ajustes": ajustes, "continuo": continuo });
    if let Some((a, b)) = para {
      dados["x2"] = json!(a);
      dados["y2"] = json!(b);
    }
    let msg = json!({ "tipo": "fx", "fx": dados.clone() });
    if continuo {
      self.fx.push(FxAtivo { id, de, papel, dados });
    }
    let mut v = vec![Saida::Enviar(Alvo::Mestres, msg.clone())];
    if na_pagina_dos_jogadores {
      v.push(Saida::Enviar(Alvo::Jogadores, msg));
    }
    v
  }

  /// `id`: para um efeito (quem lançou ou o mestre); sem `id`: para todos (só o mestre).
  pub(super) fn parar_fx(&mut self, conn: ConnId, papel: Papel, id: Option<String>) -> Vec<Saida> {
    let responder = |m: &str| vec![Saida::Enviar(Alvo::Conn(conn), erro(m))];
    let Some(id) = id else {
      if papel != Papel::Mestre {
        return responder("sem_permissao");
      }
      return self.parar_fx_onde(|_| true);
    };
    let meu = self.clientes[&conn].id.clone();
    let Some(f) = self.fx.iter().find(|f| f.id == id) else { return vec![] };
    if papel != Papel::Mestre && f.de != meu {
      return responder("sem_permissao");
    }
    self.parar_fx_onde(|f| f.id == id)
  }

  /// Mestre: jogadores podem usar FX. Desligar também para os contínuos deles.
  pub(super) fn configurar_fx(&mut self, conn: ConnId, papel: Papel, jogadores: bool) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return vec![Saida::Enviar(Alvo::Conn(conn), erro("sem_permissao"))];
    }
    self.fx_jogadores = jogadores;
    let mut v = vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "fxConfig", "jogadores": jogadores }))];
    if !jogadores {
      v.extend(self.parar_fx_onde(|f| f.papel != Papel::Mestre));
    }
    v
  }
}

#[cfg(test)]
pub(super) fn efeitos() -> &'static [(&'static str, char)] {
  EFEITOS
}
#[cfg(test)]
pub(super) fn total_de_efeitos() -> usize {
  EFEITOS.len()
}
