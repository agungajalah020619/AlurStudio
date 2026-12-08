use capcut_core::theme::LayoutMetrics;
use eframe::egui::{self, Color32, CornerRadius, CursorIcon, FontFamily, FontId, Pos2, Rect, Sense, Stroke, Vec2};

use crate::app::BRAND_FONT_FAMILY;

/// Renders CapCut's hero `+ Create project` banner in the main workspace area.
pub fn show_create_project_banner(ui: &mut egui::Ui) {
    let area = ui.available_rect_before_wrap();
    let left = area.min.x + 240.0;
    let right = (area.max.x - 28.0).max(left + 320.0);
    let top = area.min.y + 14.0;
    let height = 144.0;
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

    // Center lockup: [+] icon tile + "Create project"
    let label_galley = ui.painter().layout_no_wrap(
        "Create project".to_owned(),
        FontId::new(20.5, FontFamily::Name(BRAND_FONT_FAMILY.into())),
        Color32::from_rgb(9, 19, 22),
    );
    let icon_box_size = 28.0;
    let gap = 12.0;
    let total_w = icon_box_size + gap + label_galley.size().x;
    let start_x = (banner_rect.center().x - total_w * 0.5).round();
    let center_y = banner_rect.center().y.round();

    let box_rect = Rect::from_min_size(
        Pos2::new(start_x, (center_y - icon_box_size * 0.5).round()),
        Vec2::splat(icon_box_size),
    );
    ui.painter()
        .rect_filled(box_rect, CornerRadius::same(6), Color32::from_rgb(13, 27, 31));

    let c = box_rect.center();
    let plus_stroke = Stroke::new(2.0, Color32::from_rgb(235, 248, 250));
    ui.painter()
        .line_segment([Pos2::new(c.x - 5.5, c.y), Pos2::new(c.x + 5.5, c.y)], plus_stroke);
    ui.painter()
        .line_segment([Pos2::new(c.x, c.y - 5.5), Pos2::new(c.x, c.y + 5.5)], plus_stroke);

    let text_pos = Pos2::new(
        (box_rect.max.x + gap).round(),
        (center_y - label_galley.size().y * 0.5 - 1.0).round(),
    );
    ui.painter()
        .galley(text_pos, label_galley, Color32::from_rgb(9, 19, 22));
}

fn paint_rounded_cyan_banner(painter: &egui::Painter, rect: Rect, radius: f32, hovered: bool) {
    let r = radius.min(rect.width() * 0.5).min(rect.height() * 0.5);
    let corners = [
        (Pos2::new(rect.right() - r, rect.top() + r), -std::f32::consts::FRAC_PI_2, 0.0),
        (Pos2::new(rect.right() - r, rect.bottom() - r), 0.0, std::f32::consts::FRAC_PI_2),
        (Pos2::new(rect.left() + r, rect.bottom() - r), std::f32::consts::FRAC_PI_2, std::f32::consts::PI),
        (Pos2::new(rect.left() + r, rect.top() + r), std::f32::consts::PI, std::f32::consts::PI * 1.5),
    ];

    let mut perim = Vec::with_capacity(32);
    for (center, start_a, end_a) in corners {
        for i in 0..=6 {
            let t = i as f32 / 6.0;
            let a = start_a + (end_a - start_a) * t;
            perim.push(Pos2::new(center.x + r * a.cos(), center.y + r * a.sin()));
        }
    }

    // Build interior fan anchored at the bright upper-center highlight stop (~56% x, 22% y)
    let glow_center = Pos2::new(
        rect.min.x + rect.width() * 0.56,
        rect.min.y + rect.height() * 0.22,
    );
    let sample_color = |p: Pos2| -> Color32 {
        let u = ((p.x - rect.min.x) / rect.width().max(1.0)).clamp(0.0, 1.0);
        let v = ((p.y - rect.min.y) / rect.height().max(1.0)).clamp(0.0, 1.0);
        let base_r = 99.0 * (1.0 - u) + 24.0 * u;
        let base_g = 216.0 * (1.0 - u) + 178.0 * u;
        let base_b = 226.0 * (1.0 - u) + 204.0 * u;

        let du = (u - 0.56) * 2.1;
        let dv = (v - 0.22) * 1.4;
        let dist2 = (du * du + dv * dv).min(1.0);
        let glow = (1.0 - dist2).max(0.0);
        let lift = glow * 34.0 + if hovered { 10.0 } else { 0.0 };

        Color32::from_rgb(
            (base_r + lift).clamp(0.0, 255.0) as u8,
            (base_g + lift * 0.25).clamp(0.0, 255.0) as u8,
            (base_b + lift * 0.2).clamp(0.0, 255.0) as u8,
        )
    };

    let mut mesh = egui::Mesh::default();
    let center_idx = mesh.vertices.len() as u32;
    mesh.colored_vertex(glow_center, sample_color(glow_center));
    let start_idx = mesh.vertices.len() as u32;
    for &p in &perim {
        mesh.colored_vertex(p, sample_color(p));
    }
    let n = perim.len() as u32;
    for i in 0..n {
        let next = (i + 1) % n;
        mesh.add_triangle(center_idx, start_idx + i, start_idx + next);
    }
    painter.add(egui::Shape::mesh(mesh));
    let _ = LayoutMetrics::HEADER_HEIGHT;
}
