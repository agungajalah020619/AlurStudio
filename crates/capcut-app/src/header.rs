use capcut_core::APP_NAME;
use capcut_core::header::{HeaderState, HeaderUtilityAction, WindowControlAction};
use capcut_core::theme::{LayoutMetrics, Palette};
use eframe::egui::{
    self, Align2, CornerRadius, FontFamily, FontId, Frame, Margin, Pos2, Rect, Sense, Stroke, Vec2,
    ViewportCommand,
};

use crate::app::{BRAND_FONT_FAMILY, rgb};
use crate::icons;

/// Renders the custom frameless AlurStudio top bar containing the brand mark,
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

    let panel_response = egui::Panel::top("alurstudio_top_header")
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
            let brand_cluster_width =
                140.0_f32.min((full_rect.width() - right_controls_width).max(0.0));

            // 1. Draggable titlebar background across empty header space.
            let drag_rect = Rect::from_min_max(
                Pos2::new(full_rect.min.x + brand_cluster_width, full_rect.min.y),
                Pos2::new(
                    (full_rect.max.x - right_controls_width)
                        .max(full_rect.min.x + brand_cluster_width),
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

            // 2. Top-left AlurStudio brand logo + wordmark.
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

            let logo_size = Vec2::new(
                LayoutMetrics::BRAND_ICON_WIDTH,
                LayoutMetrics::BRAND_ICON_HEIGHT,
            );
            let logo_pos = Pos2::new(
                (full_rect.min.x + LayoutMetrics::HEADER_HORIZONTAL_PADDING).round(),
                (full_rect.center().y - logo_size.y * 0.5).round(),
            );
            let logo_rect = Rect::from_min_size(logo_pos, logo_size);
            let brand_color = rgb(Palette::BRAND_MUTED);
            if let Some(texture) = brand_mark {
                let uv = Rect::from_min_max(Pos2::ZERO, Pos2::new(1.0, 1.0));
                ui.painter().image(texture.id(), logo_rect, uv, brand_color);
            } else {
                icons::draw_fallback_brand_mark(ui.painter(), logo_rect, brand_color);
            }

            let label_pos = Pos2::new(
                (logo_rect.max.x + LayoutMetrics::BRAND_ICON_GAP).round(),
                (full_rect.center().y - 0.5).round(),
            );
            ui.painter().text(
                label_pos,
                Align2::LEFT_CENTER,
                APP_NAME,
                FontId::new(
                    LayoutMetrics::BRAND_FONT_SIZE,
                    FontFamily::Name(BRAND_FONT_FAMILY.into()),
                ),
                brand_color,
            );

            // 3. Top-right cluster: [Share] [Help/Update] [Feedback] [Settings] | [-] [□] [x]
            render_right_cluster(ui, full_rect, state, is_maximized);
        });

    let _ = panel_response;
}

fn right_cluster_width() -> f32 {
    let utilities = HeaderUtilityAction::ALL.len() as f32;
    let utility_width = utilities * LayoutMetrics::UTILITY_BUTTON_SIZE
        + (utilities - 1.0) * LayoutMetrics::UTILITY_ICON_SPACING;
    let divider_section = LayoutMetrics::DIVIDER_HALF_GAP * 2.0 + 5.0;
    let window_controls = 3.0 * LayoutMetrics::WINDOW_CONTROL_WIDTH;
    utility_width + divider_section + window_controls + LayoutMetrics::RIGHT_CLUSTER_PADDING + 4.0
}

fn render_right_cluster(
    ui: &mut egui::Ui,
    header_rect: Rect,
    state: &mut HeaderState,
    is_maximized: bool,
) {
    let mut cursor_x = (header_rect.max.x - LayoutMetrics::RIGHT_CLUSTER_PADDING).round();
    let center_y = header_rect.center().y.round();
    let header_h = header_rect.height();

    // Window controls from right to left: Close, Maximize/Restore, Minimize (36pt pitch).
    let controls = [
        WindowControlAction::Close,
        WindowControlAction::ToggleMaximize,
        WindowControlAction::Minimize,
    ];

    for control in controls {
        let btn_rect = Rect::from_min_size(
            Pos2::new(
                cursor_x - LayoutMetrics::WINDOW_CONTROL_WIDTH,
                header_rect.min.y,
            ),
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
                egui::Color32::from_rgb(185, 29, 36)
            } else {
                rgb(Palette::HOVER_BG)
            };
            let hover_rect = Rect::from_center_size(btn_rect.center(), Vec2::splat(30.0));
            ui.painter()
                .rect_filled(hover_rect, CornerRadius::same(6), bg);
        }

        let icon_color = if resp.hovered() {
            rgb(Palette::TEXT_PRIMARY)
        } else if matches!(control, WindowControlAction::Minimize) {
            rgb(Palette::WINDOW_CONTROL_MINIMIZE)
        } else {
            rgb(Palette::WINDOW_CONTROL_PRIMARY)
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
    }

    // Vertical divider dead-center in the 41pt gap between Settings and Minimize centers.
    cursor_x -= LayoutMetrics::DIVIDER_HALF_GAP;
    let half_div = LayoutMetrics::DIVIDER_HEIGHT * 0.5;
    ui.painter().line_segment(
        [
            Pos2::new(cursor_x, center_y - half_div),
            Pos2::new(cursor_x, center_y + half_div),
        ],
        Stroke::new(1.0, rgb(Palette::DIVIDER)),
    );
    cursor_x -= LayoutMetrics::DIVIDER_HALF_GAP + 4.0;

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

        if action == HeaderUtilityAction::Settings && state.is_active(HeaderUtilityAction::Settings) {
            show_settings_popup(ui, btn_rect, state);
        } else if action == HeaderUtilityAction::Feedback
            && state.is_active(HeaderUtilityAction::Feedback)
        {
            show_feedback_popup(ui, btn_rect, state);
        } else if action == HeaderUtilityAction::Share && state.is_active(HeaderUtilityAction::Share)
        {
            show_share_history_modal(ui, state);
        }

        if resp.hovered() && !state.is_active(action) {
            if action == HeaderUtilityAction::UpdateHelp {
                show_update_tooltip(ui, btn_rect);
            } else {
                show_header_tooltip(ui, btn_rect, action.label());
            }
        }
    }
}

/// Renders the freely draggable Share history floating window when the Share icon is active.
fn show_share_history_modal(ui: &egui::Ui, state: &mut HeaderState) {
    let tab_id = ui.scope_id().with("share_history_tab");
    let mut active_tab: usize = ui
        .ctx()
        .data(|d| d.get_temp::<usize>(tab_id))
        .unwrap_or(0);

    let viewport_id = egui::ViewportId::from_hash_of("share_history_window");
    let builder = egui::ViewportBuilder::default()
        .with_title("Share history")
        .with_inner_size([892.0, 728.0])
        .with_min_inner_size([640.0, 480.0])
        .with_decorations(false)
        .with_transparent(false);

    let mut close_window = false;
    ui.ctx()
        .show_viewport_immediate(viewport_id, builder, |vui, _class| {
            let full_rect = vui.max_rect();
            let frame = egui::Frame::NONE
                .fill(egui::Color32::from_rgb(19, 19, 20))
                .stroke(Stroke::new(1.0, egui::Color32::from_rgb(46, 48, 50)))
                .inner_margin(egui::Margin {
                    left: 24,
                    right: 20,
                    top: 12,
                    bottom: 20,
                });

            egui::CentralPanel::default()
                .frame(frame)
                .show(vui, |ui| {
                    // Top-right close (X) row + draggable title strip
                    ui.horizontal(|ui| {
                        let drag_w = (ui.available_width() - 20.0).max(40.0);
                        let (_, drag_resp) =
                            ui.allocate_exact_size(egui::vec2(drag_w, 18.0), Sense::click_and_drag());
                        if drag_resp.drag_started_by(egui::PointerButton::Primary) {
                            ui.send_viewport_cmd(ViewportCommand::StartDrag);
                        }

                        let (close_rect, close_resp) =
                            ui.allocate_exact_size(egui::vec2(18.0, 18.0), Sense::click());
                        let x_color = if close_resp.hovered() {
                            egui::Color32::WHITE
                        } else {
                            egui::Color32::from_rgb(175, 178, 182)
                        };
                        let c = close_rect.center();
                        let s = Stroke::new(1.3, x_color);
                        ui.painter().line_segment(
                            [Pos2::new(c.x - 4.5, c.y - 4.5), Pos2::new(c.x + 4.5, c.y + 4.5)],
                            s,
                        );
                        ui.painter().line_segment(
                            [Pos2::new(c.x + 4.5, c.y - 4.5), Pos2::new(c.x - 4.5, c.y + 4.5)],
                            s,
                        );
                        if close_resp.clicked() {
                            close_window = true;
                        }
                    });

                    ui.add_space(6.0);

                    // Title ("Share history") + "Share files" button
                    ui.horizontal(|ui| {
                        let title = ui.painter().layout_no_wrap(
                            "Share history".to_owned(),
                            FontId::new(16.5, FontFamily::Name(BRAND_FONT_FAMILY.into())),
                            egui::Color32::from_rgb(236, 238, 240),
                        );
                        let (t_rect, t_resp) =
                            ui.allocate_exact_size(title.size(), Sense::click_and_drag());
                        if t_resp.drag_started_by(egui::PointerButton::Primary) {
                            ui.send_viewport_cmd(ViewportCommand::StartDrag);
                        }
                        ui.painter().galley(
                            Pos2::new(t_rect.min.x.round(), t_rect.min.y.round()),
                            title,
                            egui::Color32::WHITE,
                        );

                        let btn_w = 102.0;
                        let spacer_w = (ui.available_width() - btn_w - 6.0).max(0.0);
                        let (_, spacer_resp) =
                            ui.allocate_exact_size(egui::vec2(spacer_w, 26.0), Sense::click_and_drag());
                        if spacer_resp.drag_started_by(egui::PointerButton::Primary) {
                            ui.send_viewport_cmd(ViewportCommand::StartDrag);
                        }

                        let (btn_rect, btn_resp) =
                            ui.allocate_exact_size(egui::vec2(btn_w, 26.0), Sense::click());
                        let btn_bg = if btn_resp.hovered() {
                            egui::Color32::from_rgb(60, 62, 67)
                        } else {
                            egui::Color32::from_rgb(46, 48, 52)
                        };
                        ui.painter().rect_filled(
                            btn_rect,
                            CornerRadius::same(6),
                            btn_bg,
                        );
                        // Video-share icon (rounded box + play triangle + bottom-right share chevron)
                        let icon_col = egui::Color32::from_rgb(222, 225, 228);
                        let ic = Pos2::new(btn_rect.left() + 16.0, btn_rect.center().y);
                        let vid_rect = Rect::from_center_size(
                            ic + egui::vec2(-1.0, -0.5),
                            egui::vec2(10.5, 8.0),
                        );
                        ui.painter().rect_stroke(
                            vid_rect,
                            CornerRadius::same(2),
                            Stroke::new(1.2, icon_col),
                            egui::StrokeKind::Inside,
                        );
                        ui.painter().add(egui::Shape::convex_polygon(
                            vec![
                                Pos2::new(ic.x - 2.3, ic.y - 2.3),
                                Pos2::new(ic.x + 1.0, ic.y - 0.5),
                                Pos2::new(ic.x - 2.3, ic.y + 1.3),
                            ],
                            icon_col,
                            Stroke::NONE,
                        ));
                        let sh = ic + egui::vec2(4.0, 3.0);
                        let sh_s = Stroke::new(1.2, icon_col);
                        ui.painter()
                            .line_segment([sh, sh + egui::vec2(2.8, -1.8)], sh_s);
                        ui.painter()
                            .line_segment([sh, sh + egui::vec2(2.8, 1.8)], sh_s);

                        let btn_galley = ui.painter().layout_no_wrap(
                            "Share files".to_owned(),
                            FontId::proportional(11.5),
                            egui::Color32::from_rgb(232, 234, 237),
                        );
                        ui.painter().galley(
                            Pos2::new(
                                (btn_rect.left() + 28.0).round(),
                                (btn_rect.center().y - btn_galley.size().y * 0.5).round(),
                            ),
                            btn_galley,
                            egui::Color32::WHITE,
                        );
                    });

                    ui.add_space(16.0);

                    // Tabs ("Shared with you", "Shared by you") + "Sort"
                    ui.horizontal(|ui| {
                        for (idx, label) in ["Shared with you", "Shared by you"].iter().enumerate() {
                            let is_sel = active_tab == idx;
                            let color = if is_sel {
                                egui::Color32::from_rgb(236, 238, 240)
                            } else {
                                egui::Color32::from_rgb(138, 141, 146)
                            };
                            let g = ui.painter().layout_no_wrap(
                                (*label).to_owned(),
                                FontId::proportional(11.0),
                                color,
                            );
                            let (r, resp) = ui.allocate_exact_size(g.size(), Sense::click());
                            ui.painter()
                                .galley(Pos2::new(r.min.x.round(), r.min.y.round()), g, color);
                            if resp.clicked() {
                                active_tab = idx;
                                ui.ctx().data_mut(|d| d.insert_temp(tab_id, active_tab));
                            }
                            ui.add_space(18.0);
                        }

                        ui.add_space((ui.available_width() - 56.0).max(0.0));
                        let sort_color = egui::Color32::from_rgb(218, 221, 225);
                        let sg = ui.painter().layout_no_wrap(
                            "Sort".to_owned(),
                            FontId::proportional(11.0),
                            sort_color,
                        );
                        let (sr, _) = ui.allocate_exact_size(sg.size(), Sense::hover());
                        ui.painter()
                            .galley(Pos2::new(sr.min.x.round(), sr.min.y.round()), sg, sort_color);
                        ui.add_space(6.0);
                        let (si_rect, _) =
                            ui.allocate_exact_size(egui::vec2(14.0, 14.0), Sense::hover());
                        let sc = si_rect.center();
                        let s_stroke = Stroke::new(1.4, sort_color);
                        for dy in [-3.5, 0.0, 3.5] {
                            ui.painter().line_segment(
                                [
                                    Pos2::new(sc.x - 5.5, sc.y + dy),
                                    Pos2::new(sc.x - 0.5, sc.y + dy),
                                ],
                                s_stroke,
                            );
                        }
                        ui.painter().line_segment(
                            [Pos2::new(sc.x + 3.0, sc.y - 4.0), Pos2::new(sc.x + 3.0, sc.y + 4.0)],
                            s_stroke,
                        );
                        ui.painter().line_segment(
                            [Pos2::new(sc.x + 0.8, sc.y + 1.8), Pos2::new(sc.x + 3.0, sc.y + 4.0)],
                            s_stroke,
                        );
                        ui.painter().line_segment(
                            [Pos2::new(sc.x + 5.2, sc.y + 1.8), Pos2::new(sc.x + 3.0, sc.y + 4.0)],
                            s_stroke,
                        );
                    });

                    // Centered empty state
                    let rem_h = ui.available_height();
                    ui.add_space((rem_h * 0.36).max(20.0));
                    ui.vertical_centered(|ui| {
                        let (box_rect, _) =
                            ui.allocate_exact_size(egui::vec2(60.0, 60.0), Sense::hover());
                        ui.painter().rect_filled(
                            box_rect,
                            CornerRadius::same(8),
                            egui::Color32::from_rgb(52, 54, 59),
                        );
                        let box_dot_col = egui::Color32::from_rgb(108, 114, 124);
                        let box_outline = rounded_rect_points(box_rect, 8.0);
                        draw_dotted_closed_path(ui.painter(), &box_outline, 2.6, 0.7, box_dot_col);

                        let tr = box_rect.right_top();
                        let tick_stroke = Stroke::new(1.1, egui::Color32::from_rgb(122, 128, 138));
                        ui.painter().line_segment(
                            [tr + egui::vec2(-3.0, -4.5), tr + egui::vec2(-3.0, -8.0)],
                            tick_stroke,
                        );
                        ui.painter().line_segment(
                            [tr + egui::vec2(2.0, -2.5), tr + egui::vec2(5.0, -5.5)],
                            tick_stroke,
                        );
                        ui.painter().line_segment(
                            [tr + egui::vec2(4.0, 2.5), tr + egui::vec2(7.5, 2.5)],
                            tick_stroke,
                        );

                        let c = box_rect.center() + egui::vec2(0.0, 1.5);
                        let cloud_col = egui::Color32::from_rgb(102, 104, 112);
                        let cloud_dot_col = egui::Color32::from_rgb(130, 136, 146);
                        ui.painter()
                            .circle_filled(c + egui::vec2(-7.0, 2.5), 6.2, cloud_col);
                        ui.painter()
                            .circle_filled(c + egui::vec2(7.0, 2.5), 6.0, cloud_col);
                        ui.painter()
                            .circle_filled(c + egui::vec2(0.0, -3.5), 7.8, cloud_col);
                        ui.painter().rect_filled(
                            Rect::from_min_max(c + egui::vec2(-7.0, 1.0), c + egui::vec2(7.0, 8.7)),
                            CornerRadius::ZERO,
                            cloud_col,
                        );
                        let cloud_outline = cloud_outline_points(c);
                        draw_dotted_closed_path(
                            ui.painter(),
                            &cloud_outline,
                            2.4,
                            0.65,
                            cloud_dot_col,
                        );

                        ui.add_space(14.0);
                        let msg = if active_tab == 0 {
                            "Videos shared with you will appear here."
                        } else {
                            "Videos shared by you will appear here."
                        };
                        let eg = ui.painter().layout_no_wrap(
                            msg.to_owned(),
                            FontId::proportional(11.5),
                            egui::Color32::from_rgb(130, 134, 140),
                        );
                        let (er, _) = ui.allocate_exact_size(eg.size(), Sense::hover());
                        ui.painter().galley(
                            Pos2::new(er.min.x.round(), er.min.y.round()),
                            eg,
                            egui::Color32::WHITE,
                        );
                    });
                });

            let _ = full_rect;
            if vui.input(|i| i.viewport().close_requested() || i.key_pressed(egui::Key::Escape)) {
                close_window = true;
            }
        });

    if close_window || ui.input(|i| i.key_pressed(egui::Key::Escape)) {
        state.active_utility = None;
    }
}

/// Builds clockwise perimeter points for a rounded rectangle.
fn rounded_rect_points(rect: Rect, radius: f32) -> Vec<Pos2> {
    let r = radius.min(rect.width() * 0.5).min(rect.height() * 0.5);
    let corners = [
        (Pos2::new(rect.right() - r, rect.top() + r), -std::f32::consts::FRAC_PI_2, 0.0),
        (Pos2::new(rect.right() - r, rect.bottom() - r), 0.0, std::f32::consts::FRAC_PI_2),
        (Pos2::new(rect.left() + r, rect.bottom() - r), std::f32::consts::FRAC_PI_2, std::f32::consts::PI),
        (Pos2::new(rect.left() + r, rect.top() + r), std::f32::consts::PI, std::f32::consts::PI * 1.5),
    ];
    let mut pts = Vec::with_capacity(28);
    for (center, start_a, end_a) in corners {
        for i in 0..=6 {
            let t = i as f32 / 6.0;
            let a = start_a + (end_a - start_a) * t;
            pts.push(Pos2::new(center.x + r * a.cos(), center.y + r * a.sin()));
        }
    }
    pts
}

/// Builds clockwise outer contour points for the empty-state cloud silhouette.
fn cloud_outline_points(c: Pos2) -> Vec<Pos2> {
    let mut pts = Vec::with_capacity(32);
    // Top hump arc (left shoulder -> apex -> right shoulder)
    let top_c = c + egui::vec2(0.0, -3.5);
    for i in 0..=10 {
        let a = std::f32::consts::PI * 1.15 + (std::f32::consts::PI * 0.70) * (i as f32 / 10.0);
        pts.push(Pos2::new(top_c.x + 7.8 * a.cos(), top_c.y + 7.8 * a.sin()));
    }
    // Right lobe arc down to flat bottom
    let right_c = c + egui::vec2(7.0, 2.5);
    for i in 0..=8 {
        let a = -0.55 + (std::f32::consts::FRAC_PI_2 + 0.55) * (i as f32 / 8.0);
        pts.push(Pos2::new(right_c.x + 6.0 * a.cos(), right_c.y + 6.0 * a.sin()));
    }
    // Flat bottom right -> left
    pts.push(Pos2::new(c.x - 7.0, c.y + 8.7));
    // Left lobe arc back up to top hump
    let left_c = c + egui::vec2(-7.0, 2.5);
    for i in 0..=8 {
        let a = std::f32::consts::FRAC_PI_2 + (std::f32::consts::PI + 0.45) * (i as f32 / 8.0);
        pts.push(Pos2::new(left_c.x + 6.2 * a.cos(), left_c.y + 6.2 * a.sin()));
    }
    pts
}

/// Places uniformly spaced dots along a closed polygon path.
fn draw_dotted_closed_path(
    painter: &egui::Painter,
    pts: &[Pos2],
    step: f32,
    radius: f32,
    color: egui::Color32,
) {
    if pts.len() < 2 {
        return;
    }
    let mut accum = 0.0;
    for i in 0..pts.len() {
        let a = pts[i];
        let b = pts[(i + 1) % pts.len()];
        let seg_len = a.distance(b);
        if seg_len <= 0.001 {
            continue;
        }
        let dir = (b - a) / seg_len;
        let mut d = if accum == 0.0 { 0.0 } else { step - accum };
        while d <= seg_len {
            painter.circle_filled(a + dir * d, radius, color);
            d += step;
        }
        accum = (seg_len - (d - step)).max(0.0);
    }
}

/// Renders the compact Feedback / Notifications dropdown menu below the `!` icon.
fn show_feedback_popup(ui: &egui::Ui, anchor_rect: Rect, state: &mut HeaderState) {
    let menu_width = 140.0;
    let screen_max_x = ui.ctx().content_rect().max.x;
    let x = (anchor_rect.left() - 10.0).clamp(8.0, (screen_max_x - menu_width - 10.0).max(8.0));
    let y = anchor_rect.max.y + 5.0;

    let area_resp = egui::Area::new(ui.scope_id().with("feedback_dropdown_popup"))
        .order(egui::Order::Foreground)
        .fixed_pos(Pos2::new(x, y))
        .show(ui.ctx(), |ui| {
            let frame = egui::Frame::NONE
                .fill(egui::Color32::from_rgb(35, 37, 39))
                .stroke(Stroke::new(1.0, egui::Color32::from_rgb(50, 52, 54)))
                .corner_radius(CornerRadius::same(8))
                .inner_margin(egui::Margin::symmetric(6, 5))
                .shadow(egui::Shadow {
                    offset: [0, 6],
                    blur: 16,
                    spread: 0,
                    color: egui::Color32::from_black_alpha(110),
                });

            frame.show(ui, |ui| {
                ui.set_width(menu_width - 14.0);
                ui.spacing_mut().item_spacing.y = 1.0;

                for label in ["Feedback", "Notifications"] {
                    if draw_popup_menu_row(ui, label, false).clicked() {
                        state.active_utility = None;
                    }
                }
            });
        });

    let clicked_outside = ui.input(|i| {
        i.pointer.primary_clicked()
            && i.pointer
                .interact_pos()
                .is_some_and(|p| !area_resp.response.rect.contains(p) && !anchor_rect.contains(p))
    });
    if clicked_outside || ui.input(|i| i.key_pressed(egui::Key::Escape)) {
        state.active_utility = None;
    }
}

/// Renders the CapCut-style Settings dropdown menu anchored below the Settings button.
fn show_settings_popup(ui: &egui::Ui, anchor_rect: Rect, state: &mut HeaderState) {
    let menu_width = 190.0;
    let screen_max_x = ui.ctx().content_rect().max.x;
    let x = (anchor_rect.left() - 6.0).clamp(8.0, (screen_max_x - menu_width - 10.0).max(8.0));
    let y = anchor_rect.max.y + 5.0;

    let area_resp = egui::Area::new(ui.scope_id().with("settings_dropdown_popup"))
        .order(egui::Order::Foreground)
        .fixed_pos(Pos2::new(x, y))
        .show(ui.ctx(), |ui| {
            let frame = egui::Frame::NONE
                .fill(egui::Color32::from_rgb(35, 37, 39))
                .stroke(Stroke::new(1.0, egui::Color32::from_rgb(50, 52, 54)))
                .corner_radius(CornerRadius::same(8))
                .inner_margin(egui::Margin::symmetric(6, 5))
                .shadow(egui::Shadow {
                    offset: [0, 6],
                    blur: 16,
                    spread: 0,
                    color: egui::Color32::from_black_alpha(110),
                });

            frame.show(ui, |ui| {
                ui.set_width(menu_width - 14.0);
                ui.spacing_mut().item_spacing.y = 1.0;

                let group1 = [
                    ("Settings", false),
                    ("Manage spaces", false),
                    ("Billing", false),
                    ("Redeem code or gift card", false),
                ];
                let version_label = format!("Version ({})", env!("CARGO_PKG_VERSION"));
                let group2 = [
                    ("Trust Center", false),
                    ("Terms and Policies", true),
                    ("Third-party copyright", false),
                    ("Environment Testing", false),
                    (version_label.as_str(), false),
                    ("Account", true),
                ];

                for (label, has_submenu) in group1 {
                    if draw_popup_menu_row(ui, label, has_submenu).clicked() {
                        state.active_utility = None;
                    }
                }

                ui.add_space(3.0);
                let (div_rect, _) = ui.allocate_exact_size(
                    egui::vec2(ui.available_width(), 1.0),
                    Sense::hover(),
                );
                ui.painter().line_segment(
                    [
                        Pos2::new(div_rect.left() + 4.0, div_rect.center().y),
                        Pos2::new(div_rect.right() - 4.0, div_rect.center().y),
                    ],
                    Stroke::new(1.0, egui::Color32::from_rgb(52, 54, 56)),
                );
                ui.add_space(3.0);

                for (label, has_submenu) in group2 {
                    if draw_popup_menu_row(ui, label, has_submenu).clicked() {
                        state.active_utility = None;
                    }
                }
            });
        });

    let clicked_outside = ui.input(|i| {
        i.pointer.primary_clicked()
            && i.pointer
                .interact_pos()
                .is_some_and(|p| !area_resp.response.rect.contains(p) && !anchor_rect.contains(p))
    });
    if clicked_outside || ui.input(|i| i.key_pressed(egui::Key::Escape)) {
        state.active_utility = None;
    }
}

fn draw_popup_menu_row(ui: &mut egui::Ui, label: &str, has_submenu: bool) -> egui::Response {
    let row_size = egui::vec2(ui.available_width(), 25.0);
    let (rect, resp) = ui.allocate_exact_size(row_size, Sense::click());
    if resp.hovered() {
        ui.painter().rect_filled(
            rect,
            CornerRadius::same(5),
            egui::Color32::from_rgb(48, 50, 53),
        );
    }

    let text_color = if resp.hovered() {
        egui::Color32::from_rgb(248, 249, 250)
    } else {
        egui::Color32::from_rgb(228, 230, 232)
    };
    let galley = ui.painter().layout_no_wrap(
        label.to_owned(),
        FontId::proportional(11.5),
        text_color,
    );
    let text_x = (rect.left() + 8.0).round();
    let text_y = (rect.center().y - galley.size().y * 0.5).round();
    ui.painter()
        .galley(Pos2::new(text_x, text_y), galley, text_color);

    if has_submenu {
        let cx = rect.right() - 10.0;
        let cy = rect.center().y;
        let chevron = Stroke::new(1.5, egui::Color32::from_rgb(205, 208, 212));
        ui.painter().line_segment(
            [Pos2::new(cx - 2.5, cy - 3.5), Pos2::new(cx + 1.5, cy)],
            chevron,
        );
        ui.painter().line_segment(
            [Pos2::new(cx + 1.5, cy), Pos2::new(cx - 2.5, cy + 3.5)],
            chevron,
        );
    }

    resp
}

/// Renders the 2-line Update status tooltip (`You're up to date` + version) below the `↑` icon.
fn show_update_tooltip(ui: &egui::Ui, anchor_rect: Rect) {
    let tooltip_painter = ui.ctx().layer_painter(egui::LayerId::new(
        egui::Order::Tooltip,
        ui.scope_id().with("update_header_tooltip"),
    ));
    let title_galley = tooltip_painter.layout_no_wrap(
        "You're up to date".to_owned(),
        FontId::proportional(11.5),
        egui::Color32::from_rgb(220, 224, 226),
    );
    let sub_galley = tooltip_painter.layout_no_wrap(
        format!("Your current version: {}", env!("CARGO_PKG_VERSION")),
        FontId::proportional(10.0),
        egui::Color32::from_rgb(150, 155, 160),
    );
    let pad = egui::vec2(10.0, 6.0);
    let line_gap = 2.0;
    let content_w = title_galley.size().x.max(sub_galley.size().x);
    let content_h = title_galley.size().y + line_gap + sub_galley.size().y;
    let size = egui::vec2(content_w, content_h) + pad * 2.0;
    let screen_max_x = ui.ctx().content_rect().max.x;
    let x = (anchor_rect.center().x - size.x * 0.5)
        .clamp(4.0, (screen_max_x - size.x - 4.0).max(4.0));
    let y = anchor_rect.max.y + 8.0;
    let pill_rect = Rect::from_min_size(Pos2::new(x, y), size);

    tooltip_painter.rect_filled(
        pill_rect,
        CornerRadius::same(6),
        egui::Color32::from_rgb(20, 20, 20),
    );
    let title_pos = Pos2::new((pill_rect.min.x + pad.x).round(), (pill_rect.min.y + pad.y).round());
    let sub_pos = Pos2::new(
        title_pos.x,
        (title_pos.y + title_galley.size().y + line_gap).round(),
    );
    tooltip_painter.galley(title_pos, title_galley, egui::Color32::WHITE);
    tooltip_painter.galley(sub_pos, sub_galley, egui::Color32::WHITE);
}

/// Renders a compact dark pill tooltip centered beneath the hovered header control.
fn show_header_tooltip(ui: &egui::Ui, anchor_rect: Rect, text: &str) {
    let tooltip_painter = ui.ctx().layer_painter(egui::LayerId::new(
        egui::Order::Tooltip,
        ui.scope_id().with("header_tooltip"),
    ));
    let galley = tooltip_painter.layout_no_wrap(
        text.to_owned(),
        FontId::proportional(10.5),
        egui::Color32::from_rgb(193, 198, 197),
    );
    let pad = egui::vec2(7.0, 2.0);
    let size = galley.size() + pad * 2.0;
    let screen_max_x = ui.ctx().content_rect().max.x;
    let x = (anchor_rect.center().x - size.x * 0.5)
        .clamp(4.0, (screen_max_x - size.x - 4.0).max(4.0));
    let y = anchor_rect.max.y - 2.0;
    let pill_rect = Rect::from_min_size(Pos2::new(x, y), size);

    tooltip_painter.rect_filled(
        pill_rect,
        CornerRadius::same(4),
        egui::Color32::from_rgb(20, 20, 20),
    );
    tooltip_painter.galley(pill_rect.min + pad, galley, egui::Color32::WHITE);
}
