use capcut_core::header::{HeaderState, HeaderUtilityAction, WindowControlAction};
use capcut_core::theme::{LayoutMetrics, Palette};
use eframe::egui::{
    self, Align2, CornerRadius, FontId, Frame, Margin, Pos2, Rect, Sense, Stroke, Vec2,
    ViewportCommand,
};

use crate::app::rgb;
use crate::icons;

/// Renders the custom frameless CapCut top bar containing the brand mark,
/// top-right utility actions, divider, and native-style window controls.
pub fn show(
    ui: &mut egui::Ui,
    state: &mut HeaderState,
    brand_mark: Option<&egui::TextureHandle>,
    is_maximized: bool,
    window_corners: CornerRadius,
) {
    let header_corners = CornerRadius {
        nw: window_corners.nw,
        ne: window_corners.ne,
        sw: 0,
        se: 0,
    };

    let header_frame = Frame::new()
        .fill(rgb(Palette::BG_HEADER))
        .corner_radius(header_corners)
        .inner_margin(Margin::ZERO);

    let panel_response = egui::Panel::top("capcut_top_header")
        .exact_size(LayoutMetrics::HEADER_HEIGHT)
        .show_separator_line(false)
        .frame(header_frame)
        .show(ui, |ui| {
            let full_rect = Rect::from_min_size(
                ui.max_rect().min,
                Vec2::new(ui.available_width(), LayoutMetrics::HEADER_HEIGHT),
            );
            ui.set_min_size(full_rect.size());
            ui.set_clip_rect(full_rect);

            let right_controls_width = right_cluster_width();
            let brand_cluster_width = 120.0_f32.min((full_rect.width() - right_controls_width).max(0.0));

            // 1. Draggable titlebar background across empty header space.
            let drag_rect = Rect::from_min_max(
                Pos2::new(full_rect.min.x + brand_cluster_width, full_rect.min.y),
                Pos2::new(
                    (full_rect.max.x - right_controls_width).max(full_rect.min.x + brand_cluster_width),
                    full_rect.max.y,
                ),
            );
            if drag_rect.width() > 0.0 {
                let drag_resp = ui.interact(
                    drag_rect,
                    ui.scope_id().with("header_drag_region"),
                    Sense::click_and_drag(),
                );
                if drag_resp.double_clicked() {
                    ui.send_viewport_cmd(ViewportCommand::Maximized(!is_maximized));
                } else if drag_resp.drag_started_by(egui::PointerButton::Primary) {
                    ui.send_viewport_cmd(ViewportCommand::StartDrag);
                }
            }

            // 2. Top-left CapCut brand logo + wordmark (also draggable / double-clickable).
            let brand_rect = Rect::from_min_size(
                full_rect.min,
                Vec2::new(brand_cluster_width, full_rect.height()),
            );
            let brand_resp = ui.interact(
                brand_rect,
                ui.scope_id().with("header_brand_region"),
                Sense::click_and_drag(),
            );
            if brand_resp.double_clicked() {
                ui.send_viewport_cmd(ViewportCommand::Maximized(!is_maximized));
            } else if brand_resp.drag_started_by(egui::PointerButton::Primary) {
                ui.send_viewport_cmd(ViewportCommand::StartDrag);
            }

            let logo_size = Vec2::splat(19.0);
            let logo_pos = Pos2::new(
                full_rect.min.x + LayoutMetrics::HEADER_HORIZONTAL_PADDING,
                full_rect.center().y - logo_size.y * 0.5,
            );
            let logo_rect = Rect::from_min_size(logo_pos, logo_size);
            if let Some(texture) = brand_mark {
                let uv = Rect::from_min_max(Pos2::ZERO, Pos2::new(1.0, 1.0));
                ui.painter().image(
                    texture.id(),
                    logo_rect,
                    uv,
                    egui::Color32::WHITE,
                );
            } else {
                icons::draw_capcut_mark(ui.painter(), logo_rect, rgb(Palette::TEXT_PRIMARY));
            }

            let label_pos = Pos2::new(logo_rect.max.x + 8.0, full_rect.center().y);
            ui.painter().text(
                label_pos,
                Align2::LEFT_CENTER,
                "CapCut",
                FontId::proportional(15.0),
                rgb(Palette::TEXT_PRIMARY),
            );

            // 3. Top-right cluster: [Share] [Help/Update] [Feedback] [Settings] | [-] [□] [x]
            render_right_cluster(ui, full_rect, state, is_maximized);

            // Subtle 1px separator line along the bottom of the top bar.
            ui.painter().line_segment(
                [
                    Pos2::new(full_rect.min.x, full_rect.max.y - 0.5),
                    Pos2::new(full_rect.max.x, full_rect.max.y - 0.5),
                ],
                Stroke::new(1.0, rgb(Palette::HEADER_BORDER)),
            );
        });

    let _ = panel_response;
}

fn right_cluster_width() -> f32 {
    let utilities = HeaderUtilityAction::ALL.len() as f32;
    let utility_width =
        utilities * LayoutMetrics::UTILITY_BUTTON_SIZE + (utilities - 1.0) * LayoutMetrics::UTILITY_ICON_SPACING;
    let divider_section = 18.0;
    let window_controls = 3.0 * LayoutMetrics::WINDOW_CONTROL_WIDTH;
    utility_width + divider_section + window_controls + 4.0
}

fn render_right_cluster(
    ui: &mut egui::Ui,
    header_rect: Rect,
    state: &mut HeaderState,
    is_maximized: bool,
) {
    let mut cursor_x = header_rect.max.x;
    let center_y = header_rect.center().y;
    let header_h = header_rect.height();

    // Window controls from right to left: Close, Maximize/Restore, Minimize.
    let controls = [
        WindowControlAction::Close,
        WindowControlAction::ToggleMaximize,
        WindowControlAction::Minimize,
    ];

    for control in controls {
        let btn_rect = Rect::from_min_size(
            Pos2::new(cursor_x - LayoutMetrics::WINDOW_CONTROL_WIDTH, header_rect.min.y),
            Vec2::new(LayoutMetrics::WINDOW_CONTROL_WIDTH, header_h),
        );
        cursor_x = btn_rect.min.x;

        let resp = ui.interact(
            btn_rect,
            ui.scope_id().with(("win_ctrl", control)),
            Sense::click(),
        );

        let is_close = matches!(control, WindowControlAction::Close);
        if resp.hovered() {
            let bg = if is_close {
                rgb(Palette::CLOSE_HOVER_BG)
            } else {
                rgb(Palette::HOVER_BG)
            };
            ui.painter().rect_filled(btn_rect, CornerRadius::ZERO, bg);
        }

        let icon_color = if resp.hovered() {
            rgb(Palette::TEXT_PRIMARY)
        } else {
            rgb(Palette::ICON_PRIMARY)
        };
        icons::draw_window_control(ui.painter(), btn_rect, control, is_maximized, icon_color);

        if resp.clicked() {
            match control {
                WindowControlAction::Minimize => {
                    ui.send_viewport_cmd(ViewportCommand::Minimized(true));
                }
                WindowControlAction::ToggleMaximize => {
                    ui.send_viewport_cmd(ViewportCommand::Maximized(!is_maximized));
                }
                WindowControlAction::Close => {
                    ui.send_viewport_cmd(ViewportCommand::Close);
                }
            }
        }

        resp.on_hover_text(control.tooltip(is_maximized));
    }

    // Vertical divider separating utility buttons from window controls.
    cursor_x -= 9.0;
    let half_div = LayoutMetrics::DIVIDER_HEIGHT * 0.5;
    ui.painter().line_segment(
        [
            Pos2::new(cursor_x, center_y - half_div),
            Pos2::new(cursor_x, center_y + half_div),
        ],
        Stroke::new(1.0, rgb(Palette::DIVIDER)),
    );
    cursor_x -= 9.0;

    // 4 utility buttons rendered right-to-left so visual left-to-right matches HeaderUtilityAction::ALL.
    for action in HeaderUtilityAction::ALL.iter().copied().rev() {
        let btn_size = LayoutMetrics::UTILITY_BUTTON_SIZE;
        let btn_rect = Rect::from_min_size(
            Pos2::new(cursor_x - btn_size, center_y - btn_size * 0.5),
            Vec2::splat(btn_size),
        );
        cursor_x = btn_rect.min.x - LayoutMetrics::UTILITY_ICON_SPACING;

        let resp = ui.interact(
            btn_rect,
            ui.scope_id().with(("header_util", action.id())),
            Sense::click(),
        );

        let is_active = state.is_active(action);
        if is_active {
            ui.painter()
                .rect_filled(btn_rect, CornerRadius::same(6), rgb(Palette::ACTIVE_BG));
        } else if resp.hovered() {
            ui.painter()
                .rect_filled(btn_rect, CornerRadius::same(6), rgb(Palette::HOVER_BG));
        }

        let icon_color = if is_active || resp.hovered() {
            rgb(Palette::TEXT_PRIMARY)
        } else {
            rgb(Palette::ICON_PRIMARY)
        };
        icons::draw_utility_icon(ui.painter(), btn_rect, action, icon_color);

        if resp.clicked() {
            state.toggle_utility(action);
        }

        resp.on_hover_text(action.label());
    }
}
