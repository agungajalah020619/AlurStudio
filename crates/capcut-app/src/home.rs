use eframe::egui::{self, Color32, CornerRadius, CursorIcon, FontFamily, FontId, Pos2, Rect, Sense, Stroke, Vec2};

use crate::app::BRAND_FONT_FAMILY;

/// Renders CapCut's hero `+ Create project` banner in the main workspace area.
pub fn show_create_project_banner(ui: &mut egui::Ui) {
    let area = ui.available_rect_before_wrap();
    let left = area.min.x + 240.0;
    let right = (area.max.x - 28.0).max(left + 320.0);
    let top = area.min.y;
    let height = 148.0;
    let banner_rect = Rect::from_min_max(Pos2::new(left, top), Pos2::new(right, top + height));

    let resp = ui.interact(
        banner_rect,
        egui::Id::NULL.with("create_project_hero_banner"),
        Sense::click(),
    );
    if resp.hovered() {
        ui.ctx().set_cursor_icon(CursorIcon::PointingHand);
    }

    paint_rounded_cyan_banner(ui.painter(), banner_rect, 10.0, resp.hovered());

    // Center lockup: dark tile with cyan `+` + bold "Create project"
    let label_galley = ui.painter().layout_no_wrap(
        "Create project".to_owned(),
        FontId::new(22.5, FontFamily::Name(BRAND_FONT_FAMILY.into())),
        Color32::from_rgb(6, 17, 20),
    );
    let icon_box_size = 26.0;
    let gap = 12.0;
    let total_w = icon_box_size + gap + label_galley.size().x;
    let start_x = (banner_rect.center().x - total_w * 0.5).round();
    let center_y = banner_rect.center().y.round();

    let box_rect = Rect::from_min_size(
        Pos2::new(start_x, (center_y - icon_box_size * 0.5).round()),
        Vec2::splat(icon_box_size),
    );
    ui.painter()
        .rect_filled(box_rect, CornerRadius::same(6), Color32::from_rgb(10, 32, 38));

    let c = box_rect.center();
    let plus_stroke = Stroke::new(2.1, Color32::from_rgb(78, 212, 236));
    ui.painter()
        .line_segment([Pos2::new(c.x - 5.2, c.y), Pos2::new(c.x + 5.2, c.y)], plus_stroke);
    ui.painter()
        .line_segment([Pos2::new(c.x, c.y - 5.2), Pos2::new(c.x, c.y + 5.2)], plus_stroke);

    let text_pos = Pos2::new(
        (box_rect.max.x + gap).round(),
        (center_y - label_galley.size().y * 0.5 - 0.5).round(),
    );
    ui.painter()
        .galley(text_pos, label_galley, Color32::from_rgb(6, 17, 20));
}

fn paint_rounded_cyan_banner(painter: &egui::Painter, rect: Rect, radius: f32, hovered: bool) {
    let cols: usize = 28;
    let rows: usize = 10;
    let r = radius.min(rect.width() * 0.5).min(rect.height() * 0.5);
    let hover_lift = if hovered { 8.0 } else { 0.0 };

    // CapCut banner diagonal glow: aqua left -> bright diagonal beam -> richer cyan-blue right
    let sample_color = |p: Pos2| -> Color32 {
        let u = ((p.x - rect.min.x) / rect.width().max(1.0)).clamp(0.0, 1.0);
        let v = ((p.y - rect.min.y) / rect.height().max(1.0)).clamp(0.0, 1.0);

        // Diagonal coordinate running from top-right glow beam across the center
        let beam = ((u * 0.78 + (1.0 - v) * 0.22 - 0.58) / 0.28).abs();
        let glow = (1.0 - beam * beam).max(0.0);

        let base_r = 92.0 * (1.0 - u) + 14.0 * u;
        let base_g = 214.0 * (1.0 - u) + 181.0 * u;
        let base_b = 226.0 * (1.0 - u) + 216.0 * u;

        Color32::from_rgb(
            (base_r + glow * 44.0 + hover_lift).clamp(0.0, 255.0) as u8,
            (base_g + glow * 14.0 + hover_lift * 0.4).clamp(0.0, 255.0) as u8,
            (base_b + glow * 10.0 + hover_lift * 0.3).clamp(0.0, 255.0) as u8,
        )
    };

    // Subdivided inner grid clipped smoothly to rounded rectangle perimeter points
    let mut mesh = egui::Mesh::default();
    for iy in 0..=rows {
        let v = iy as f32 / rows as f32;
        let y = rect.min.y + rect.height() * v;
        for ix in 0..=cols {
            let u = ix as f32 / cols as f32;
            let mut x = rect.min.x + rect.width() * u;
            let mut cy = y;
            // Clamp outermost grid corners inside the rounded-rectangle corner arcs
            if x < rect.min.x + r && cy < rect.min.y + r {
                let d = Vec2::new(x - (rect.min.x + r), cy - (rect.min.y + r));
                if d.length() > r {
                    let c = Pos2::new(rect.min.x + r, rect.min.y + r) + d.normalized() * r;
                    x = c.x;
                    cy = c.y;
                }
            } else if x > rect.max.x - r && cy < rect.min.y + r {
                let d = Vec2::new(x - (rect.max.x - r), cy - (rect.min.y + r));
                if d.length() > r {
                    let c = Pos2::new(rect.max.x - r, rect.min.y + r) + d.normalized() * r;
                    x = c.x;
                    cy = c.y;
                }
            } else if x < rect.min.x + r && cy > rect.max.y - r {
                let d = Vec2::new(x - (rect.min.x + r), cy - (rect.max.y - r));
                if d.length() > r {
                    let c = Pos2::new(rect.min.x + r, rect.max.y - r) + d.normalized() * r;
                    x = c.x;
                    cy = c.y;
                }
            } else if x > rect.max.x - r && cy > rect.max.y - r {
                let d = Vec2::new(x - (rect.max.x - r), cy - (rect.max.y - r));
                if d.length() > r {
                    let c = Pos2::new(rect.max.x - r, rect.max.y - r) + d.normalized() * r;
                    x = c.x;
                    cy = c.y;
                }
            }
            let pos = Pos2::new(x, cy);
            mesh.colored_vertex(pos, sample_color(pos));
        }
    }

    let stride = (cols + 1) as u32;
    for iy in 0..rows as u32 {
        for ix in 0..cols as u32 {
            let a = iy * stride + ix;
            let b = a + 1;
            let c = a + stride;
            let d = c + 1;
            mesh.add_triangle(a, b, d);
            mesh.add_triangle(a, d, c);
        }
    }
    painter.add(egui::Shape::mesh(mesh));
}
