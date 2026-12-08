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

/// Draws one of the four top-right utility glyphs matching the 14×14 reference icon metrics.
pub fn draw_utility_icon(
    painter: &Painter,
    button_rect: Rect,
    action: HeaderUtilityAction,
    color: Color32,
) {
    let center = button_rect.center();

    match action {
        HeaderUtilityAction::Share => draw_share_icon(painter, center, color),
        HeaderUtilityAction::UpdateHelp => draw_update_circle_icon(painter, center, color),
        HeaderUtilityAction::Feedback => draw_feedback_icon(painter, center, color),
        HeaderUtilityAction::Settings => draw_settings_icon(painter, center, color),
    }
}

/// Three small hollow rings connected by open segments matching CapCut bold proportions.
fn draw_share_icon(painter: &Painter, center: Pos2, color: Color32) {
    let stroke = Stroke::new(1.45, color);
    let left = center + Vec2::new(-3.6, 0.0);
    let top_right = center + Vec2::new(3.4, -3.6);
    let bottom_right = center + Vec2::new(3.4, 3.6);
    let node_radius = 1.45;

    for target in [top_right, bottom_right] {
        let dir = (target - left).normalized();
        let start = left + dir * (node_radius + 0.2);
        let end = target - dir * (node_radius + 0.2);
        painter.line_segment([start, end], stroke);
    }

    for node in [left, top_right, bottom_right] {
        painter.circle_stroke(node, node_radius, stroke);
    }
}

/// 14×14 stroked circle containing a bold upward arrow.
fn draw_update_circle_icon(painter: &Painter, center: Pos2, color: Color32) {
    let stroke = Stroke::new(1.3, color);
    painter.circle_stroke(center, 5.5, stroke);

    let tip = Pos2::new(center.x, center.y - 2.9);
    let wing_right = Pos2::new(center.x + 2.8, center.y + 0.0);
    let wing_left = Pos2::new(center.x - 2.8, center.y + 0.0);
    painter.add(Shape::convex_polygon(
        vec![tip, wing_right, wing_left],
        color,
        Stroke::NONE,
    ));

    let stem = Rect::from_min_max(
        Pos2::new(center.x - 0.9, center.y - 0.2),
        Pos2::new(center.x + 0.9, center.y + 2.9),
    );
    painter.rect_filled(stem, CornerRadius::ZERO, color);
}

/// Chamfered-corner speech bubble with open bottom V-tail and cleanly separated `!`.
fn draw_feedback_icon(painter: &Painter, center: Pos2, color: Color32) {
    let stroke = Stroke::new(1.55, color);
    let left = center.x - 6.0;
    let right = center.x + 6.0;
    let top = center.y - 5.5;
    let bottom = center.y + 3.9;
    let cx = center.x;
    let c = 0.95; // subtle corner bevel avoiding miter spikes
    let tail_hw = 1.75;
    let tail_tip_y = bottom + 2.05;

    let outline = vec![
        Pos2::new(left + c, top),
        Pos2::new(right - c, top),
        Pos2::new(right, top + c),
        Pos2::new(right, bottom - c),
        Pos2::new(right - c, bottom),
        Pos2::new(cx + tail_hw, bottom),
        Pos2::new(cx, tail_tip_y),
        Pos2::new(cx - tail_hw, bottom),
        Pos2::new(left + c, bottom),
        Pos2::new(left, bottom - c),
        Pos2::new(left, top + c),
    ];
    painter.add(Shape::closed_line(outline, stroke));

    // Exclamation mark with a taller top bar, compact dot, and clear bottom margin.
    let bar = Rect::from_min_max(
        Pos2::new(cx - 0.8, top + 1.85),
        Pos2::new(cx + 0.8, top + 4.15),
    );
    let dot = Rect::from_min_max(
        Pos2::new(cx - 0.8, top + 5.45),
        Pos2::new(cx + 0.8, top + 6.55),
    );
    painter.rect_filled(bar, CornerRadius::ZERO, color);
    painter.rect_filled(dot, CornerRadius::ZERO, color);
}

/// Smooth 14×14 pointy-top hexagon nut with thick outer ring and compact center hole.
fn draw_settings_icon(painter: &Painter, center: Pos2, color: Color32) {
    let vertices = vec![
        center + Vec2::new(0.0, -5.8),
        center + Vec2::new(5.4, -2.8),
        center + Vec2::new(5.4, 2.8),
        center + Vec2::new(0.0, 5.8),
        center + Vec2::new(-5.4, 2.8),
        center + Vec2::new(-5.4, -2.8),
    ];

    painter.add(Shape::closed_line(vertices, Stroke::new(1.55, color)));
    painter.circle_stroke(center, 1.5, Stroke::new(1.45, color));
}

/// Draws Windows-style vector minimize, maximize/restore, or close glyphs (`10×10` bounds).
pub fn draw_window_control(
    painter: &Painter,
    button_rect: Rect,
    action: WindowControlAction,
    is_maximized: bool,
    color: Color32,
) {
    let center = button_rect.center();

    match action {
        WindowControlAction::Minimize => {
            painter.line_segment(
                [
                    Pos2::new(center.x - 4.5, center.y),
                    Pos2::new(center.x + 4.5, center.y),
                ],
                Stroke::new(1.15, color),
            );
        }
        WindowControlAction::ToggleMaximize => {
            let stroke = Stroke::new(1.1, color);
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
            let half = 4.2;
            let stroke = Stroke::new(1.15, color);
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
