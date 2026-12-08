use std::f32::consts::TAU;

use capcut_core::header::{HeaderUtilityAction, WindowControlAction};
use eframe::egui::{Color32, CornerRadius, Painter, Pos2, Rect, Shape, Stroke, StrokeKind, Vec2};

/// Maps normalized `(nx, ny)` coordinates in `[0.0, 1.0]` inside `rect` to screen coordinates.
fn point_in(rect: Rect, nx: f32, ny: f32) -> Pos2 {
    Pos2::new(rect.min.x + rect.width() * nx, rect.min.y + rect.height() * ny)
}

/// Draws a fallback geometric brand mark if the raster brand asset fails to decode.
pub fn draw_fallback_brand_mark(painter: &Painter, rect: Rect, color: Color32) {
    let top_bar = Rect::from_min_max(point_in(rect, 0.00, 0.00), point_in(rect, 0.76, 0.17));
    let bottom_bar = Rect::from_min_max(point_in(rect, 0.00, 0.83), point_in(rect, 0.76, 1.00));
    let left_top_stub = Rect::from_min_max(point_in(rect, 0.00, 0.17), point_in(rect, 0.12, 0.30));
    let left_bottom_stub =
        Rect::from_min_max(point_in(rect, 0.00, 0.70), point_in(rect, 0.12, 0.83));

    for bar in [top_bar, bottom_bar, left_top_stub, left_bottom_stub] {
        painter.rect_filled(bar, CornerRadius::ZERO, color);
    }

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

/// Draws one of the four top-right utility glyphs matching CapCut's exact icon set.
pub fn draw_utility_icon(
    painter: &Painter,
    button_rect: Rect,
    action: HeaderUtilityAction,
    color: Color32,
) {
    let icon_rect = Rect::from_center_size(button_rect.center(), Vec2::new(14.0, 12.0));
    let stroke = Stroke::new(1.35, color);

    match action {
        HeaderUtilityAction::Share => draw_share_icon(painter, icon_rect, stroke),
        HeaderUtilityAction::UpdateHelp => draw_update_circle_icon(painter, icon_rect, stroke, color),
        HeaderUtilityAction::Feedback => draw_feedback_icon(painter, icon_rect, stroke, color),
        HeaderUtilityAction::Settings => draw_settings_icon(painter, icon_rect, stroke),
    }
}

/// Three hollow stroked nodes connected by clean clipped segments.
fn draw_share_icon(painter: &Painter, rect: Rect, stroke: Stroke) {
    let left = point_in(rect, 0.20, 0.50);
    let top_right = point_in(rect, 0.78, 0.20);
    let bottom_right = point_in(rect, 0.78, 0.80);
    let node_radius = 2.0;

    for target in [top_right, bottom_right] {
        let dir = (target - left).normalized();
        let start = left + dir * (node_radius + 0.3);
        let end = target - dir * (node_radius + 0.3);
        painter.line_segment([start, end], stroke);
    }

    for node in [left, top_right, bottom_right] {
        painter.circle_stroke(node, node_radius, stroke);
    }
}

/// Stroked circle containing a centered upward arrow.
fn draw_update_circle_icon(painter: &Painter, rect: Rect, stroke: Stroke, color: Color32) {
    let center = rect.center();
    let radius = 5.6;
    painter.circle_stroke(center, radius, stroke);

    // Bold upward triangle arrowhead + short rectangular stem.
    let tip = Pos2::new(center.x, center.y - 3.0);
    let wing_right = Pos2::new(center.x + 2.8, center.y - 0.1);
    let wing_left = Pos2::new(center.x - 2.8, center.y - 0.1);
    painter.add(Shape::convex_polygon(
        vec![tip, wing_right, wing_left],
        color,
        Stroke::NONE,
    ));

    let stem = Rect::from_min_max(
        Pos2::new(center.x - 0.9, center.y - 0.3),
        Pos2::new(center.x + 0.9, center.y + 3.0),
    );
    painter.rect_filled(stem, CornerRadius::ZERO, color);
}

/// Speech bubble with centered bottom triangle tail and exclamation mark (`!`) inside.
fn draw_feedback_icon(painter: &Painter, rect: Rect, stroke: Stroke, color: Color32) {
    let left = rect.min.x + 1.0;
    let right = rect.max.x - 1.0;
    let top = rect.min.y + 1.0;
    let bottom = rect.max.y - 2.2;
    let cx = rect.center().x;

    let outline = [
        Pos2::new(left, top),
        Pos2::new(right, top),
        Pos2::new(right, bottom),
        Pos2::new(cx + 1.8, bottom),
        Pos2::new(cx, rect.max.y - 0.2),
        Pos2::new(cx - 1.8, bottom),
        Pos2::new(left, bottom),
        Pos2::new(left, top),
    ];
    for seg in outline.windows(2) {
        painter.line_segment([seg[0], seg[1]], stroke);
    }

    // Centered exclamation mark inside the bubble.
    let bar_top = Pos2::new(cx, top + 2.1);
    let bar_bottom = Pos2::new(cx, bottom - 3.6);
    painter.line_segment([bar_top, bar_bottom], Stroke::new(1.5, color));
    painter.circle_filled(Pos2::new(cx, bottom - 1.9), 0.85, color);
}

/// Pointy-top hexagon nut with centered circular hole.
fn draw_settings_icon(painter: &Painter, rect: Rect, stroke: Stroke) {
    let center = rect.center();
    let radius = 5.6;

    let mut vertices = [Pos2::ZERO; 6];
    for (idx, slot) in vertices.iter_mut().enumerate() {
        let angle = (idx as f32) * (TAU / 6.0) - std::f32::consts::FRAC_PI_2;
        *slot = center + Vec2::new(angle.cos(), angle.sin()) * radius;
    }

    for idx in 0..6 {
        let next = (idx + 1) % 6;
        painter.line_segment([vertices[idx], vertices[next]], stroke);
    }

    painter.circle_stroke(center, 1.9, stroke);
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
                    Pos2::new(center.x - 4.5, center.y),
                    Pos2::new(center.x + 4.5, center.y),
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
