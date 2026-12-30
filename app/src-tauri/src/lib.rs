pub mod mesa;
pub mod servidor;

use serde::Serialize;
use servidor::{ips_locais, IpLocal, Servidor, PORTA_PADRAO};
use tauri::State;
use tokio::sync::Mutex;

/// Mesa aberta pelo mestre (no máximo uma).
#[derive(Default)]
struct MesaAberta(Mutex<Option<Servidor>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct InfoMesa {
  porta: u16,
  codigo: String,
  /// segredo do mestre: só o app dele usa, para se identificar como mestre no próprio servidor
  chave: String,
  ips: Vec<IpLocal>,
}

fn info(s: &Servidor) -> InfoMesa {
  InfoMesa { porta: s.porta, codigo: s.codigo.clone(), chave: s.chave.clone(), ips: ips_locais() }
}

/// Abre a mesa (servidor WebSocket em 0.0.0.0). Se já estiver aberta, devolve os dados da aberta.
#[tauri::command]
async fn mesa_abrir(estado: State<'_, MesaAberta>, porta: Option<u16>, codigo: Option<String>) -> Result<InfoMesa, String> {
  let mut g = estado.0.lock().await;
  if let Some(s) = g.as_ref() {
    return Ok(info(s));
  }
  // código pedido (o mesmo da campanha entre aberturas): só vale com 6 dígitos; senão, sorteia um novo
  let codigo = codigo.filter(|c| c.len() == 6 && c.bytes().all(|b| b.is_ascii_digit())).unwrap_or_else(servidor::gerar_codigo);
  let s = Servidor::iniciar_com(porta.filter(|p| *p >= 1024).unwrap_or(PORTA_PADRAO), 20, codigo, servidor::gerar_chave())
    .await
    .map_err(|e| format!("Não foi possível abrir a mesa: {e}"))?;
  let i = info(&s);
  *g = Some(s);
  Ok(i)
}

/// Fecha a mesa: avisa os jogadores e libera a porta.
#[tauri::command]
async fn mesa_fechar(estado: State<'_, MesaAberta>) -> Result<(), String> {
  if let Some(s) = estado.0.lock().await.take() {
    s.fechar();
  }
  Ok(())
}

#[tauri::command]
async fn mesa_info(estado: State<'_, MesaAberta>) -> Result<Option<InfoMesa>, String> {
  Ok(estado.0.lock().await.as_ref().map(info))
}

#[tauri::command]
fn mesa_ips() -> Vec<IpLocal> {
  ips_locais()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(MesaAberta::default())
    .invoke_handler(tauri::generate_handler![mesa_abrir, mesa_fechar, mesa_info, mesa_ips])
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_updater::Builder::new().build())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
