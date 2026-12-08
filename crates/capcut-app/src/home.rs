use eframe::egui::{
    self,
    text::{LayoutJob, TextFormat},
    Color32, CornerRadius, CursorIcon, FontFamily, FontId, Pos2, Rect, Sense, Stroke, Vec2,
};

use crate::app::HERO_BOLD_FONT_FAMILY;

/// Renders CapCut's hero `+ Create project` banner in the main workspace area.
pub fn show_create_project_banner(ui: &mut egui::Ui) {
    let area = ui.available_rect_before_wrap();
    let left = area.min.x + 240.0;
    let right = (area.max.x - 58.0).max(left + 320.0);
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

    paint_rounded_cyan_banner(ui.painter(), banner_rect, 8.0, resp.hovered());

    // Center lockup: dark tile with cyan `+` + Segoe UI Bold "Create project"
    let label_color = Color32::from_rgb(4, 17, 21);
    let mut job = LayoutJob::single_section(
        "Create project".to_owned(),
        TextFormat {
            font_id: FontId::new(24.0, FontFamily::Name(HERO_BOLD_FONT_FAMILY.into())),
            color: label_color,
            extra_letter_spacing: 0.45,
            ..Default::default()
        },
    );
    job.wrap.max_width = f32::INFINITY;
    let label_galley = ui.painter().layout_job(job);

    let icon_box_size = 28.0;
    let gap = 15.5;
    let total_w = icon_box_size + gap + label_galley.size().x;
    let start_x = (banner_rect.center().x - total_w * 0.5).round();
    let center_y = banner_rect.center().y.round();

    let box_rect = Rect::from_min_size(
        Pos2::new(start_x, (center_y - icon_box_size * 0.5).round()),
        Vec2::splat(icon_box_size),
    );
    ui.painter()
        .rect_filled(box_rect, CornerRadius::same(5), Color32::from_rgb(10, 29, 34));

    let c = box_rect.center();
    let plus_stroke = Stroke::new(2.4, Color32::from_rgb(108, 214, 232));
    ui.painter()
        .line_segment([Pos2::new(c.x - 6.0, c.y), Pos2::new(c.x + 6.0, c.y)], plus_stroke);
    ui.painter()
        .line_segment([Pos2::new(c.x, c.y - 6.0), Pos2::new(c.x, c.y + 6.0)], plus_stroke);

    let text_pos = Pos2::new(
        (box_rect.max.x + gap).round(),
        (center_y - label_galley.size().y * 0.5 - 1.5).round(),
    );
    ui.painter().galley(text_pos, label_galley, label_color);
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

    // Subdivide the inner rectangle [min + r .. max - r] plus clean outer edge bands & corner fans
    let mut mesh = egui::Mesh::default();
    let inner_min_x = rect.min.x + r;
    let inner_max_x = (rect.max.x - r).max(inner_min_x + 1.0);
    let inner_min_y = rect.min.y + r;
    let inner_max_y = (rect.max.y - r).max(inner_min_y + 1.0);

    let x_stops: Vec<f32> = std::iter::once(rect.min.x)
        .chain((0..=cols).map(|i| inner_min_x + (inner_max_x - inner_min_x) * (i as f32 / cols as f32)))
        .chain(std::iter::once(rect.max.x))
        .collect();
    let y_stops: Vec<f32> = std::iter::once(rect.min.y)
        .chain((0..=rows).map(|i| inner_min_y + (inner_max_y - inner_min_y) * (i as f32 / rows as f32)))
        .chain(std::iter::once(rect.max.y))
        .collect();

    let total_cols = x_stops.len();
    let total_rows = y_stops.len();
    for &y in &y_stops {
        for &x in &x_stops {
            let pos = Pos2::new(x, y);
            mesh.colored_vertex(pos, sample_color(pos));
        }
    }

    let stride = total_cols as u32;
    for iy in 0..(total_rows - 1) as u32 {
        for ix in 0..(total_cols - 1) as u32 {
            // Skip the 4 corner cells so we replace them with smooth circular fans
            let is_corner_cell = (ix == 0 || ix == (total_cols - 2) as u32)
                && (iy == 0 || iy == (total_rows - 2) as u32);
            if is_corner_cell {
                continue;
            }
            let a = iy * stride + ix;
            let b = a + 1;
            let c = a + stride;
            let d = c + 1;
            mesh.add_triangle(a, b, d);
            mesh.add_triangle(a, d, c);
        }
    }

    // Add crisp circular triangle fans for all 4 rounded corners
    let corner_defs = [
        (Pos2::new(inner_max_x, inner_min_y), -std::f32::consts::FRAC_PI_2, 0.0),
        (Pos2::new(inner_max_x, inner_max_y), 0.0, std::f32::consts::FRAC_PI_2),
        (Pos2::new(inner_min_x, inner_max_y), std::f32::consts::FRAC_PI_2, std::f32::consts::PI),
        (Pos2::new(inner_min_x, inner_min_y), std::f32::consts::PI, std::f32::consts::PI * 1.5),
    ];
    let steps = 12usize;
    for (pivot, a0, a1) in corner_defs {
        let p_idx = mesh.vertices.len() as u32;
        mesh.colored_vertex(pivot, sample_color(pivot));
        for s in 0..steps {
            let t0 = a0 + (a1 - a0) * (s as f32 / steps as f32);
            let t1 = a0 + (a1 - a0) * ((s + 1) as f32 / steps as f32);
            let pt0 = Pos2::new(pivot.x + r * t0.cos(), pivot.y + r * t0.sin());
            let pt1 = Pos2::new(pivot.x + r * t1.cos(), pivot.y + r * t1.sin());
            let i0 = mesh.vertices.len() as u32;
            mesh.colored_vertex(pt0, sample_color(pt0));
            let i1 = mesh.vertices.len() as u32;
            mesh.colored_vertex(pt1, sample_color(pt1));
            mesh.add_triangle(p_idx, i0, i1);
        }
    }

    painter.add(egui::Shape::mesh(mesh));
}
