// Livros de Tormenta20 na mesa (protocolo v29): a lista dos que a mesa usa (vem do mestre), quem não os tem instalados
// e as magias e alquímicos deles, juntados ao Básico pela mesma regra do app (lib/livros/juntar.ts).

use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

use serde::Serialize;
use serde_json::{json, Value};

use super::{id_valido, limpar_nome, Alvo, ConnId, Mesa, Papel, Saida};

// LIVROS_DA_COMPILACAO: (livro.json, magias.json, itens.json) de cada livro além do Básico (ver build.rs)
include!(concat!(env!("OUT_DIR"), "/livros.rs"));

const ID_BASICO: &str = "livro-basico";
const MAX_LIVROS: usize = 32;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LivroRede {
  pub id: String,
  pub nome: String,
  pub sigla: String,
  pub versao: String,
}

fn texto(v: &Value, k: &str, max: usize) -> String {
  v[k].as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(max).collect::<String>().trim().to_string()
}

/// A lista que veio da rede, só com o que é válido: id de livro (nunca o Básico, sem repetir) e textos curtos.
pub(super) fn filtrar_livros(v: Option<&Value>) -> Vec<LivroRede> {
  let mut vistos = HashSet::new();
  let mut saida = Vec::new();
  for x in v.and_then(Value::as_array).into_iter().flatten() {
    let Some(id) = x["id"].as_str().filter(|s| s.len() <= 40 && id_valido(s) && *s != ID_BASICO) else { continue };
    if !vistos.insert(id.to_string()) {
      continue;
    }
    let nome = texto(x, "nome", 80);
    saida.push(LivroRede { id: id.to_string(), nome: if nome.is_empty() { id.to_string() } else { nome }, sigla: texto(x, "sigla", 8), versao: texto(x, "versao", 20) });
    if saida.len() == MAX_LIVROS {
      break;
    }
  }
  saida
}

/// As magias (por id) e os alquímicos que os livros da mesa somam ao Básico.
pub(super) struct Acervo {
  pub magias: HashMap<String, Value>,
  pub alquimicos: HashSet<String>,
}

struct Pacote {
  id: String,
  sigla: String,
  ordem: i64,
  magias: Vec<Value>,
  itens: Vec<Value>,
}

fn entradas(json: &str) -> Vec<Value> {
  serde_json::from_str::<Value>(json).ok().and_then(|v| v["entradas"].as_array().cloned()).unwrap_or_default()
}

fn pacotes() -> &'static Vec<Pacote> {
  static C: OnceLock<Vec<Pacote>> = OnceLock::new();
  C.get_or_init(|| {
    let mut l: Vec<Pacote> = LIVROS_DA_COMPILACAO
      .iter()
      .filter_map(|(info, magias, itens)| {
        let v: Value = serde_json::from_str(info).ok()?;
        Some(Pacote {
          id: v["id"].as_str()?.to_string(),
          sigla: v["sigla"].as_str().unwrap_or("").to_lowercase(),
          ordem: v["ordem"].as_i64().unwrap_or(0),
          magias: magias.map(entradas).unwrap_or_default(),
          itens: itens.map(entradas).unwrap_or_default(),
        })
      })
      .collect();
    l.sort_by(|a, b| a.ordem.cmp(&b.ordem).then_with(|| a.id.cmp(&b.id)));
    l
  })
}

/// A regra de juntar: `substitui` troca a entrada (o id fica o dela); `acrescenta` não muda magia nem item; um id
/// repetido sem declarar entra como `<id>--<sigla>`, e nenhuma entrada apaga outra.
fn juntar(acervo: &mut HashMap<String, Value>, entradas: &[Value], sigla: &str) {
  for e in entradas {
    if e["acrescenta"].is_string() {
      continue;
    }
    let Some(id) = e["id"].as_str() else { continue };
    let destino = match e["substitui"].as_str() {
      Some(alvo) if acervo.contains_key(alvo) => alvo.to_string(),
      _ if acervo.contains_key(id) => format!("{id}--{sigla}"),
      _ => id.to_string(),
    };
    acervo.insert(destino, e.clone());
  }
}

/// O Básico mais os livros pedidos (os que este app não tem ficam de fora). `None` = só o Básico serve.
pub(super) fn acervo_dos_livros(livros: &[LivroRede], basico: &HashMap<String, Value>, itens_basico: &[Value]) -> Option<Acervo> {
  let pedidos: Vec<&Pacote> = pacotes().iter().filter(|p| livros.iter().any(|l| l.id == p.id)).collect();
  if pedidos.is_empty() {
    return None;
  }
  let mut magias = basico.clone();
  let mut itens: HashMap<String, Value> = itens_basico.iter().filter_map(|i| Some((i["id"].as_str()?.to_string(), i.clone()))).collect();
  for p in pedidos {
    juntar(&mut magias, &p.magias, &p.sigla);
    juntar(&mut itens, &p.itens, &p.sigla);
  }
  let alquimicos = itens.into_iter().filter(|(_, i)| super::magia::usa_sozinho(i)).map(|(id, _)| id).collect();
  Some(Acervo { magias, alquimicos })
}

/// O que dizer quando o jogador não tem um livro da mesa ou tem outra versão dele.
fn diferencas(mesa: &[LivroRede], tem: &[LivroRede], quem: &str) -> Vec<String> {
  mesa
    .iter()
    .filter_map(|l| match tem.iter().find(|x| x.id == l.id) {
      None => Some(format!("{quem} não tem o livro {}, que a mesa usa. O que vier dele aparece como faltando para {quem}.", l.nome)),
      Some(x) if x.versao != l.versao => Some(format!("{quem} tem outra versão de {}: a mesa usa a {}, e o app de {quem} tem a {}.", l.nome, l.versao, x.versao)),
      _ => None,
    })
    .collect()
}

impl Mesa {
  /// Os livros da mesa mudaram (o mestre entrou ou trocou): refaz o acervo e devolve se mudou.
  pub(super) fn definir_livros(&mut self, livros: Vec<LivroRede>) -> bool {
    if livros == self.livros {
      return false;
    }
    self.acervo = acervo_dos_livros(&livros, super::magia::magias_do_basico(), super::magia::itens_do_basico());
    self.livros = livros;
    true
  }

  /// Avisa no chat o que falta a um jogador (cada aviso uma vez por mesa aberta).
  pub(super) fn avisar_livros(&mut self, conn: ConnId, agora: u64) -> Vec<Saida> {
    let Some(c) = self.clientes.get(&conn).filter(|c| c.papel == Papel::Jogador) else { return vec![] };
    let quem = limpar_nome(&c.nome);
    let textos = diferencas(&self.livros, &c.livros, &quem);
    let id = c.id.clone();
    textos.into_iter().filter(|t| self.avisados.insert((id.clone(), t.clone()))).collect::<Vec<_>>().into_iter().map(|t| self.aviso(t, agora)).collect()
  }

  /// `livros`: o mestre trocou os livros da mesa com ela aberta.
  pub(super) fn trocar_livros(&mut self, conn: ConnId, papel: Papel, livros: &Value, agora: u64) -> Vec<Saida> {
    if papel != Papel::Mestre {
      return vec![Saida::Enviar(Alvo::Conn(conn), super::erro("sem_permissao"))];
    }
    if !self.definir_livros(filtrar_livros(Some(livros))) {
      return vec![];
    }
    let mut saidas = vec![Saida::Enviar(Alvo::Todos, json!({ "tipo": "livros", "lista": self.livros }))];
    let jogadores: Vec<ConnId> = self.clientes.iter().filter(|(_, c)| c.papel == Papel::Jogador).map(|(k, _)| *k).collect();
    for j in jogadores {
      saidas.extend(self.avisar_livros(j, agora));
    }
    saidas
  }
}

#[cfg(test)]
mod testes {
  use super::*;
  use crate::mesa::testes::{envios, mesa};
  use crate::mesa::{Entrada, Entrar, VERSAO};

  fn entrar(m: &mut Mesa, conn: ConnId, papel: &str, id: &str, livros: Value) -> Vec<Saida> {
    let e: Entrar = serde_json::from_value(json!({ "v": VERSAO, "nome": id, "clienteId": id, "papel": papel, "codigo": "123456", "chave": "segredo", "livros": livros })).unwrap();
    m.entrar(conn, e, 1000).unwrap()
  }
  fn mestra() -> Value {
    json!([{ "id": "livro-de-mentira", "nome": "Livro de Mentira", "sigla": "LM", "versao": "2" }])
  }
  fn textos(s: &[Saida]) -> Vec<String> {
    let t = envios(s, "mensagem").into_iter().filter(|(_, v)| v["mensagem"]["tipo"] == "sistema").map(|(_, v)| v["mensagem"]["texto"].as_str().unwrap().to_string());
    t.filter(|t| !t.ends_with("na mesa.") && !t.ends_with("a mesa.")).collect()
  }

  #[test]
  fn lista_da_rede_so_passa_o_que_e_valido() {
    let l = filtrar_livros(Some(&json!([
      { "id": "livro-basico" }, { "id": "../x" }, { "id": "a".repeat(41) }, { "id": 5 }, "solto",
      { "id": "herois", "nome": "H\u{0007}eróis", "sigla": "HdAzzzzzzzz", "versao": "1" }, { "id": "herois", "nome": "outro" }
    ])));
    assert_eq!(l, vec![LivroRede { id: "herois".into(), nome: "Heróis".into(), sigla: "HdAzzzzz".into(), versao: "1".into() }]);
    assert!(filtrar_livros(Some(&json!("x"))).is_empty());
    assert_eq!(filtrar_livros(Some(&json!((0..50).map(|i| json!({ "id": format!("l{i}") })).collect::<Vec<_>>()))).len(), MAX_LIVROS);
  }

  #[test]
  fn os_livros_do_mestre_vao_a_quem_entra_e_quem_nao_tem_e_avisado_uma_vez() {
    let mut m = mesa();
    entrar(&mut m, 1, "mestre", "mestre1", mestra());
    let s = entrar(&mut m, 2, "jogador", "ana", json!([]));
    assert_eq!(envios(&s, "bemvindo")[0].1["estado"]["livros"][0]["id"], "livro-de-mentira");
    assert_eq!(textos(&s), vec!["ana não tem o livro Livro de Mentira, que a mesa usa. O que vier dele aparece como faltando para ana.".to_string()]);
    // reconectar não repete o aviso; outra versão tem o aviso dela
    assert!(textos(&entrar(&mut m, 3, "jogador", "ana", json!([]))).is_empty());
    let s = entrar(&mut m, 4, "jogador", "bia", json!([{ "id": "livro-de-mentira", "versao": "1" }]));
    assert_eq!(textos(&s), vec!["bia tem outra versão de Livro de Mentira: a mesa usa a 2, e o app de bia tem a 1.".to_string()]);
    assert!(textos(&entrar(&mut m, 5, "jogador", "caio", json!([{ "id": "livro-de-mentira", "versao": "2" }]))).is_empty());
  }

  #[test]
  fn sem_livro_na_mesa_o_bemvindo_nao_traz_o_campo() {
    let mut m = mesa();
    entrar(&mut m, 1, "mestre", "mestre1", Value::Null);
    let s = entrar(&mut m, 2, "jogador", "ana", json!([{ "id": "livro-de-mentira", "versao": "9" }]));
    assert!(envios(&s, "bemvindo")[0].1["estado"].get("livros").is_none());
    assert!(textos(&s).is_empty());
  }

  #[test]
  fn so_o_mestre_troca_os_livros_e_todos_recebem() {
    let mut m = mesa();
    entrar(&mut m, 1, "mestre", "mestre1", Value::Null);
    entrar(&mut m, 2, "jogador", "ana", json!([]));
    let troca = |v: Value| Entrada::Livros { livros: v };
    let s = m.tratar(2, troca(mestra()), 5);
    assert_eq!(envios(&s, "erro").len(), 1);
    assert!(m.livros.is_empty());
    let s = m.tratar(1, troca(mestra()), 5);
    assert_eq!(envios(&s, "livros")[0].1["lista"][0]["id"], "livro-de-mentira");
    assert_eq!(textos(&s).len(), 1);
    assert!(m.tratar(1, troca(mestra()), 6).is_empty());
    let s = m.tratar(1, troca(json!([])), 7);
    assert_eq!(envios(&s, "livros")[0].1["lista"], json!([]));
    assert!(m.acervo.is_none());
  }

  #[test]
  fn magia_de_livro_so_vale_com_o_livro_na_mesa() {
    let mut m = mesa();
    assert!(crate::mesa::magia::tem_magia(m.acervo.as_ref(), "bola-de-fogo"));
    assert!(!crate::mesa::magia::tem_magia(m.acervo.as_ref(), "rajada-de-mentira"));
    m.definir_livros(filtrar_livros(Some(&mestra())));
    assert!(crate::mesa::magia::tem_magia(m.acervo.as_ref(), "rajada-de-mentira"));
    assert!(crate::mesa::magia::tem_magia(m.acervo.as_ref(), "bola-de-fogo"));
    m.definir_livros(vec![]);
    assert!(!crate::mesa::magia::tem_magia(m.acervo.as_ref(), "rajada-de-mentira"));
    // um livro que este app não tem não muda nada
    m.definir_livros(filtrar_livros(Some(&json!([{ "id": "nao-instalado" }]))));
    assert!(m.acervo.is_none());
  }

  #[test]
  fn juntar_magias_segue_a_regra_do_app() {
    let mut a: HashMap<String, Value> = [("luz".to_string(), json!({ "id": "luz", "de": "basico" })), ("sono".to_string(), json!({ "id": "sono" }))].into();
    juntar(&mut a, &[json!({ "id": "luz", "de": "novo" }), json!({ "id": "sono-novo", "substitui": "sono" }), json!({ "id": "x", "acrescenta": "luz" })], "hda");
    assert_eq!(a["luz"]["de"], "basico");
    assert_eq!(a["luz--hda"]["de"], "novo");
    assert_eq!(a["sono"]["id"], "sono-novo");
    assert_eq!(a.len(), 3);
  }
}
