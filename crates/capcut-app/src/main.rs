#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod header;
mod icons;

use capcut_core::theme::LayoutMetrics;
use eframe::egui;

fn main() -> eframe::Result {
    let mut viewport = egui::ViewportBuilder::default()
        .with_title("CapCut")
        .with_app_id("com.doaibu.capcut_desktop")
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
        "CapCut",
        native_options,
        Box::new(|cc| Ok(Box::new(app::CapCutApp::new(cc)))),
    )
}
