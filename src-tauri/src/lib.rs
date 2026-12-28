pub mod canvas;
pub mod commands;
pub mod config;
pub mod omarchy;

use crate::omarchy::theme::spawn_theme_watcher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            spawn_theme_watcher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_omarchy_theme,
            commands::list_canvas_profiles,
            commands::test_canvas_connection,
            commands::save_canvas_profile,
            commands::delete_canvas_profile,
            commands::canvas_api_request,
            commands::canvas_graphql_request,
            commands::canvas_upload_file,
            commands::canvas_bulk_shift_dates,
            commands::canvas_bulk_publish,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Omarchy Canvas");
}
