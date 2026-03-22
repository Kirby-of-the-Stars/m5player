use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use base64::{engine::general_purpose::STANDARD, Engine};
use tauri::Manager;

#[derive(Debug, Serialize, Deserialize)]
pub struct FileDialogResult {
    pub path: String,
    pub name: String,
}

#[tauri::command]
pub async fn open_file_dialog(
    app: tauri::AppHandle,
) -> Option<FileDialogResult> {
    use tauri_plugin_dialog::DialogExt;

    let file_path = app.dialog()
        .file()
        .add_filter("Video Files", &["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "rmvb", "ts", "m4v", "mp3", "aac", "flac", "wav", "ogg"])
        .add_filter("All Files", &["*"])
        .blocking_pick_file();

    match file_path {
        Some(path) => {
            let path_str = path.to_string();

            let name = PathBuf::from(&path_str)
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default();

            Some(FileDialogResult { path: path_str, name })
        }
        None => {
            None
        }
    }
}

#[tauri::command]
pub fn take_screenshot(
    image_data: String,
    file_name: String,
) -> Result<String, String> {
    let base64_data = if image_data.starts_with("data:image/png;base64,") {
        &image_data[22..]
    } else if image_data.starts_with("data:image/jpeg;base64,") {
        &image_data[23..]
    } else {
        &image_data
    };

    let decoded = STANDARD.decode(base64_data)
        .map_err(|e| format!("Failed to decode image: {}", e))?;

    let mut save_path = dirs::picture_dir()
        .unwrap_or_else(|| PathBuf::from("."));
    save_path.push("QPlayer");

    if !save_path.exists() {
        fs::create_dir_all(&save_path)
            .map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs();

    let filename = if file_name.is_empty() {
        format!("screenshot_{}.png", timestamp)
    } else {
        file_name
    };

    save_path.push(&filename);

    fs::write(&save_path, decoded)
        .map_err(|e| format!("Failed to save screenshot: {}", e))?;

    Ok(save_path.to_string_lossy().to_string())
}

const VIDEO_EXTENSIONS: &[&str] = &["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "rmvb", "ts", "m4v", "mp3", "aac", "flac", "wav", "ogg"];

#[tauri::command]
pub fn get_directory_videos(path: String) -> Vec<String> {
    let path = PathBuf::from(&path);
    let mut videos = Vec::new();

    if let Some(parent) = path.parent() {
        if let Ok(entries) = fs::read_dir(parent) {
            for entry in entries.flatten() {
                let file_path = entry.path();
                if file_path.is_file() {
                    if let Some(ext) = file_path.extension() {
                        let ext_lower = ext.to_string_lossy().to_lowercase();
                        if VIDEO_EXTENSIONS.contains(&ext_lower.as_str()) {
                            videos.push(file_path.to_string_lossy().to_string());
                        }
                    }
                }
            }
        }
    }

    videos.sort();
    videos
}

#[tauri::command]
pub async fn show_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.show().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn get_cli_file_path(app: tauri::AppHandle) -> Option<String> {
    app.try_state::<String>().map(|s| s.to_string())
}