mod commands;

use std::env;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let file_path = env::args().nth(1);

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::open_file_dialog,
            commands::take_screenshot,
            commands::get_directory_videos,
            commands::show_window,
            commands::get_cli_file_path,
        ])
        .setup(move |app| {
            // 保存文件路径到 app 状态，供前端获取
            if let Some(path) = &file_path {
                app.manage(path.clone());
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}