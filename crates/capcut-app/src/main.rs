#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod header;
mod icons;

use capcut_core::theme::LayoutMetrics;
use capcut_core::{APP_ID, APP_NAME};
use eframe::egui;

#[cfg(target_os = "windows")]
fn set_windows_app_user_model_id(app_id: &str) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "shell32")]
    unsafe extern "system" {
        fn SetCurrentProcessExplicitAppUserModelID(app_id: *const u16) -> i32;
    }

    let wide: Vec<u16> = OsStr::new(app_id)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    // SAFETY: `wide` is NUL-terminated UTF-16 alive for the duration of the Win32 API call.
    unsafe {
        let _ = SetCurrentProcessExplicitAppUserModelID(wide.as_ptr());
    }
}

fn main() -> eframe::Result {
    #[cfg(target_os = "windows")]
    set_windows_app_user_model_id(APP_ID);

    let mut viewport = egui::ViewportBuilder::default()
        .with_title(APP_NAME)
        .with_app_id(APP_ID)
        .with_inner_size([
            LayoutMetrics::DEFAULT_WINDOW_WIDTH,
            LayoutMetrics::DEFAULT_WINDOW_HEIGHT,
        ])
        .with_min_inner_size([
            LayoutMetrics::MIN_WINDOW_WIDTH,
            LayoutMetrics::MIN_WINDOW_HEIGHT,
        ])
        .with_decorations(false)
        .with_transparent(true);

    if let Ok(icon) = eframe::icon_data::from_png_bytes(include_bytes!("../../../docs/logo.png")) {
        viewport = viewport.with_icon(icon);
    }

    let native_options = eframe::NativeOptions {
        viewport,
        ..Default::default()
    };

    eframe::run_native(
        APP_NAME,
        native_options,
        Box::new(|cc| Ok(Box::new(app::AlurStudioApp::new(cc)))),
    )
}
