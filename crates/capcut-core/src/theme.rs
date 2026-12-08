//! Color tokens and layout metrics matching the CapCut Desktop dark interface.

/// Framework-agnostic RGB color token.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rgb {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl Rgb {
    /// Creates an RGB token from 8-bit color channels.
    pub const fn new(r: u8, g: u8, b: u8) -> Self {
        Self { r, g, b }
    }
}

/// CapCut Desktop dark theme color palette.
pub struct Palette;

impl Palette {
    /// Main empty workspace canvas behind the home view.
    pub const BG_WINDOW: Rgb = Rgb::new(15, 17, 21);
    /// Top custom title bar background.
    pub const BG_HEADER: Rgb = Rgb::new(20, 21, 26);
    /// Subtle bottom separator line below the top bar.
    pub const HEADER_BORDER: Rgb = Rgb::new(34, 36, 44);
    /// Subtle outer frame stroke when the window is unmaximized.
    pub const WINDOW_BORDER: Rgb = Rgb::new(42, 44, 54);
    /// Primary crisp white label & logo color.
    pub const TEXT_PRIMARY: Rgb = Rgb::new(243, 245, 248);
    /// Default stroke/fill for top-bar utility and window icons.
    pub const ICON_PRIMARY: Rgb = Rgb::new(210, 214, 220);
    /// Muted foreground color for secondary dividers or inactive states.
    pub const ICON_MUTED: Rgb = Rgb::new(152, 160, 172);
    /// Vertical separator between utility buttons and window controls.
    pub const DIVIDER: Rgb = Rgb::new(52, 56, 68);
    /// Hover surface for top-bar icon buttons.
    pub const HOVER_BG: Rgb = Rgb::new(35, 38, 46);
    /// Active/selected surface for toggled top-bar utility buttons.
    pub const ACTIVE_BG: Rgb = Rgb::new(44, 48, 58);
    /// Windows-style red hover background for the close button.
    pub const CLOSE_HOVER_BG: Rgb = Rgb::new(232, 17, 35);
}

/// Layout geometry constants (in logical points) for the desktop shell.
pub struct LayoutMetrics;

impl LayoutMetrics {
    pub const DEFAULT_WINDOW_WIDTH: f32 = 1280.0;
    pub const DEFAULT_WINDOW_HEIGHT: f32 = 760.0;
    pub const MIN_WINDOW_WIDTH: f32 = 720.0;
    pub const MIN_WINDOW_HEIGHT: f32 = 480.0;

    pub const WINDOW_CORNER_RADIUS: u8 = 10;
    pub const HEADER_HEIGHT: f32 = 44.0;
    pub const HEADER_HORIZONTAL_PADDING: f32 = 14.0;
    pub const UTILITY_BUTTON_SIZE: f32 = 28.0;
    pub const UTILITY_ICON_SPACING: f32 = 4.0;
    pub const WINDOW_CONTROL_WIDTH: f32 = 42.0;
    pub const DIVIDER_HEIGHT: f32 = 14.0;
    pub const RESIZE_BORDER_WIDTH: f32 = 5.0;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn palette_maintains_dark_surface_contrast() {
        assert!(Palette::BG_WINDOW.r < 30 && Palette::BG_WINDOW.g < 30 && Palette::BG_WINDOW.b < 30);
        assert!(Palette::BG_HEADER.r >= Palette::BG_WINDOW.r);
        assert!(Palette::TEXT_PRIMARY.r > 230 && Palette::TEXT_PRIMARY.g > 230);
        assert_eq!(Palette::CLOSE_HOVER_BG, Rgb::new(232, 17, 35));
    }

    #[test]
    fn layout_metrics_have_valid_dimensions() {
        assert!(LayoutMetrics::DEFAULT_WINDOW_WIDTH >= LayoutMetrics::MIN_WINDOW_WIDTH);
        assert!(LayoutMetrics::DEFAULT_WINDOW_HEIGHT >= LayoutMetrics::MIN_WINDOW_HEIGHT);
        assert!(LayoutMetrics::HEADER_HEIGHT >= LayoutMetrics::UTILITY_BUTTON_SIZE);
        assert!(LayoutMetrics::HEADER_HEIGHT > LayoutMetrics::DIVIDER_HEIGHT);
        assert!(LayoutMetrics::RESIZE_BORDER_WIDTH > 0.0);
    }
}
