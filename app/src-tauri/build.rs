use std::{env, fs, path::PathBuf};

fn main() {
  livros();
  tauri_build::build()
}

/// Lista, para o `include_str!` do servidor (mesa/livros.rs), as magias e os itens de cada livro além do Básico.
fn livros() {
  let raiz = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
  let mut pastas = vec![raiz.join("../../data")];
  // os livros de mentira dos testes só entram na compilação de teste e de desenvolvimento
  if env::var("PROFILE").as_deref() != Ok("release") {
    pastas.push(raiz.join("../testes-dados/livros"));
  }
  let mut linhas = Vec::new();
  for pasta in pastas {
    println!("cargo:rerun-if-changed={}", pasta.display());
    let Ok(lista) = fs::read_dir(&pasta) else { continue };
    let mut livros: Vec<PathBuf> = lista.filter_map(|d| d.ok().map(|d| d.path())).filter(|d| d.join("livro.json").is_file() && !d.ends_with("livro-basico")).collect();
    livros.sort();
    for livro in livros {
      let arquivo = |nome: &str| {
        let a = livro.join(nome);
        if a.is_file() {
          format!("Some(include_str!({:?}))", a.display().to_string())
        } else {
          "None".to_string()
        }
      };
      linhas.push(format!("  (include_str!({:?}), {}, {}),\n", livro.join("livro.json").display().to_string(), arquivo("magias.json"), arquivo("itens.json")));
    }
  }
  let saida = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR")).join("livros.rs");
  fs::write(saida, format!("const LIVROS_DA_COMPILACAO: &[(&str, Option<&str>, Option<&str>)] = &[\n{}];\n", linhas.concat())).expect("livros.rs");
}
