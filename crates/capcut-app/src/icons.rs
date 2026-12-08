use std::f32::consts::TAU;

use capcut_core::header::{HeaderUtilityAction, WindowControlAction};
use eframe::egui::{Color32, CornerRadius, Painter, Pos2, Rect, Shape, Stroke, StrokeKind, Vec2};

/// Maps normalized `(nx, ny)` coordinates in `[0.0, 1.0]` inside `rect` to screen coordinates.
fn point_in(rect: Rect, nx: f32, ny: f32) -> Pos2 {
    Pos2::new(rect.min.x + rect.width() * nx, rect.min.y + rect.height() * ny)
}

/// Draws the official CapCut horizontal-bars + crossing-ribbons logo mark in the top-left header.
pub fn draw_capcut_mark(painter: &Painter, rect: Rect, color: Color32) {
    let top_bar = Rect::from_min_max(point_in(rect, 0.00, 0.00), point_in(rect, 0.76, 0.17));
    let bottom_bar = Rect::from_min_max(point_in(rect, 0.00, 0.83), point_in(rect, 0.76, 1.00));
    let left_top_stub = Rect::from_min_max(point_in(rect, 0.00, 0.17), point_in(rect, 0.12, 0.30));
    let left_bottom_stub =
        Rect::from_min_max(point_in(rect, 0.00, 0.70), point_in(rect, 0.12, 0.83));

    for bar in [top_bar, bottom_bar, left_top_stub, left_bottom_stub] {
        painter.rect_filled(bar, CornerRadius::ZERO, color);
    }

    // Diagonal '\' from top-left to bottom-right
    painter.add(Shape::convex_polygon(
        vec![
            point_in(rect, 0.14, 0.14),
            point_in(rect, 0.98, 0.90),
            point_in(rect, 0.86, 0.99),
            point_in(rect, 0.02, 0.24),
        ],
        color,
        Stroke::NONE,
    ));

    // Diagonal '/' from bottom-left to top-right
    painter.add(Shape::convex_polygon(
        vec![
            point_in(rect, 0.86, 0.01),
            point_in(rect, 0.98, 0.10),
            point_in(rect, 0.14, 0.86),
            point_in(rect, 0.02, 0.76),
        ],
        color,
        Stroke::NONE,
    ));
}

/// Draws one of the four top-right utility glyphs inside a square button rectangle.
pub fn draw_utility_icon(
    painter: &Painter,
    button_rect: Rect,
    action: HeaderUtilityAction,
    color: Color32,
) {
    let icon_rect = Rect::from_center_size(button_rect.center(), Vec2::splat(15.0));
    let stroke = Stroke::new(1.35, color);

    match action {
        HeaderUtilityAction::Share => draw_share_icon(painter, icon_rect, stroke, color),
        HeaderUtilityAction::UpdateHelp => draw_update_circle_icon(painter, icon_rect, stroke),
        HeaderUtilityAction::Feedback => draw_feedback_icon(painter, icon_rect, stroke),
        HeaderUtilityAction::Settings => draw_settings_icon(painter, icon_rect, stroke),
    }
}

fn draw_share_icon(painter: &Painter, rect: Rect, stroke: Stroke, color: Color32) {
    let left = point_in(rect, 0.22, 0.50);
    let top_right = point_in(rect, 0.78, 0.22);
    let bottom_right = point_in(rect, 0.78, 0.78);
    let node_radius = 1.9;

    painter.line_segment([left, top_right], stroke);
    painter.line_segment([left, bottom_right], stroke);

    for node in [left, top_right, bottom_right] {
        painter.circle_filled(node, node_radius, color);
    }
}

fn draw_update_circle_icon(painter: &Painter, rect: Rect, stroke: Stroke) {
    let center = rect.center();
    let radius = rect.width() * 0.40;
    painter.circle_stroke(center, radius, stroke);

    // Centered downward/guide arrow inside the circle.
    let top = point_in(rect, 0.50, 0.30);
    let tip = point_in(rect, 0.50, 0.68);
    let wing_left = point_in(rect, 0.36, 0.53);
    let wing_right = point_in(rect, 0.64, 0.53);

    painter.line_segment([top, tip], stroke);
    painter.line_segment([wing_left, tip], stroke);
    painter.line_segment([wing_right, tip], stroke);
}

fn draw_feedback_icon(painter: &Painter, rect: Rect, stroke: Stroke) {
    let bubble = Rect::from_min_max(point_in(rect, 0.14, 0.16), point_in(rect, 0.86, 0.72));
    painter.rect_stroke(bubble, CornerRadius::same(3), stroke, StrokeKind::Middle);

    // Speech tail at bottom-left + two crisp text lines inside.
    let tail_start = point_in(rect, 0.32, 0.72);
    let tail_tip = point_in(rect, 0.24, 0.86);
    let tail_end = point_in(rect, 0.44, 0.72);
    painter.line_segment([tail_start, tail_tip], stroke);
    painter.line_segment([tail_tip, tail_end], stroke);

    painter.line_segment(
        [point_in(rect, 0.32, 0.38), point_in(rect, 0.68, 0.38)],
        stroke,
    );
    painter.line_segment(
        [point_in(rect, 0.32, 0.54), point_in(rect, 0.56, 0.54)],
        stroke,
    );
}

fn draw_settings_icon(painter: &Painter, rect: Rect, stroke: Stroke) {
    let center = rect.center();
    let inner_r = rect.width() * 0.15;
    let outer_r = rect.width() * 0.29;
    let tooth_outer = rect.width() * 0.43;

    painter.circle_stroke(center, inner_r, stroke);
    painter.circle_stroke(center, outer_r, stroke);

    for idx in 0..8 {
        let angle = (idx as f32) * (TAU / 8.0);
        let dir = Vec2::new(angle.cos(), angle.sin());
        painter.line_segment([center + dir * outer_r, center + dir * tooth_outer], stroke);
    }
}

/// Draws Windows-style vector minimize, maximize/restore, or close glyphs.
pub fn draw_window_control(
    painter: &Painter,
    button_rect: Rect,
    action: WindowControlAction,
    is_maximized: bool,
    color: Color32,
) {
    let center = button_rect.center();
    let stroke = Stroke::new(1.2, color);

    match action {
        WindowControlAction::Minimize => {
            painter.line_segment(
                [
                    Pos2::new(center.x - 5.0, center.y),
                    Pos2::new(center.x + 5.0, center.y),
                ],
                stroke,
            );
        }
        WindowControlAction::ToggleMaximize => {
            if is_maximized {
                let front = Rect::from_center_size(center + Vec2::new(-1.0, 1.0), Vec2::splat(7.5));
                painter.rect_stroke(front, CornerRadius::ZERO, stroke, StrokeKind::Inside);

                let back_top_left = Pos2::new(front.min.x + 2.0, front.min.y - 2.0);
                let back_top_right = Pos2::new(front.max.x + 2.0, front.min.y - 2.0);
                let back_bottom_right = Pos2::new(front.max.x + 2.0, front.max.y - 2.0);
                painter.line_segment([back_top_left, back_top_right], stroke);
                painter.line_segment([back_top_right, back_bottom_right], stroke);
            } else {
                let box_rect = Rect::from_center_size(center, Vec2::splat(9.0));
                painter.rect_stroke(box_rect, CornerRadius::ZERO, stroke, StrokeKind::Inside);
            }
        }
        WindowControlAction::Close => {
            let half = 4.5;
            painter.line_segment(
                [
                    Pos2::new(center.x - half, center.y - half),
                    Pos2::new(center.x + half, center.y + half),
                ],
                stroke,
            );
            painter.line_segment(
                [
                    Pos2::new(center.x - half, center.y + half),
                    Pos2::new(center.x + half, center.y - half),
                ],
                stroke,
            );
        }
    }
}
