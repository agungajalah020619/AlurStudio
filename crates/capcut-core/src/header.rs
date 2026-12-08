//! Top-bar utility actions, window controls, and interactive header state.

/// Utility icon buttons positioned to the left of the window controls divider.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum HeaderUtilityAction {
    Share,
    UpdateHelp,
    Feedback,
    Settings,
}

impl HeaderUtilityAction {
    /// Ordered list of utility buttons from left to right in the top-right bar.
    pub const ALL: [Self; 4] = [
        Self::Share,
        Self::UpdateHelp,
        Self::Feedback,
        Self::Settings,
    ];

    /// Stable machine identifier for tests and persistence.
    pub const fn id(self) -> &'static str {
        match self {
            Self::Share => "share",
            Self::UpdateHelp => "update_help",
            Self::Feedback => "feedback",
            Self::Settings => "settings",
        }
    }

    /// Human-readable Indonesian tooltip label shown on hover.
    pub const fn label(self) -> &'static str {
        match self {
            Self::Share => "Bagikan",
            Self::UpdateHelp => "Bantuan & Pembaruan",
            Self::Feedback => "Masukan & Notifikasi",
            Self::Settings => "Pengaturan",
        }
    }
}

/// Native window control commands on the far right of the custom header.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum WindowControlAction {
    Minimize,
    ToggleMaximize,
    Close,
}

impl WindowControlAction {
    /// Tooltip label for each window control button, accounting for maximized state.
    pub const fn tooltip(self, is_maximized: bool) -> &'static str {
        match self {
            Self::Minimize => "Perkecil",
            Self::ToggleMaximize if is_maximized => "Pulihkan ukuran",
            Self::ToggleMaximize => "Perbesar",
            Self::Close => "Tutup",
        }
    }
}

/// Mutable state for top-bar interactions without cluttering the empty workspace.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct HeaderState {
    pub active_utility: Option<HeaderUtilityAction>,
    pub interaction_count: u64,
}

impl HeaderState {
    /// Toggles the active state of a top-bar utility icon and records the click.
    pub fn toggle_utility(&mut self, action: HeaderUtilityAction) {
        self.interaction_count = self.interaction_count.saturating_add(1);
        if self.active_utility == Some(action) {
            self.active_utility = None;
        } else {
            self.active_utility = Some(action);
        }
    }

    /// Clears any highlighted utility button.
    pub fn clear_utility(&mut self) {
        self.active_utility = None;
    }

    /// Returns whether a given utility action is currently highlighted.
    pub fn is_active(&self, action: HeaderUtilityAction) -> bool {
        self.active_utility == Some(action)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn utility_actions_follow_capcut_header_order() {
        let ids: Vec<&str> = HeaderUtilityAction::ALL
            .iter()
            .map(|action| action.id())
            .collect();
        assert_eq!(ids, vec!["share", "update_help", "feedback", "settings"]);
    }

    #[test]
    fn utility_labels_are_non_empty() {
        for action in HeaderUtilityAction::ALL {
            assert!(!action.label().trim().is_empty());
        }
    }

    #[test]
    fn toggle_utility_switches_and_clears_active_action() {
        let mut state = HeaderState::default();
        assert_eq!(state.active_utility, None);
        assert_eq!(state.interaction_count, 0);

        state.toggle_utility(HeaderUtilityAction::Settings);
        assert!(state.is_active(HeaderUtilityAction::Settings));
        assert!(!state.is_active(HeaderUtilityAction::Share));
        assert_eq!(state.interaction_count, 1);

        state.toggle_utility(HeaderUtilityAction::Share);
        assert!(state.is_active(HeaderUtilityAction::Share));
        assert!(!state.is_active(HeaderUtilityAction::Settings));
        assert_eq!(state.interaction_count, 2);

        state.toggle_utility(HeaderUtilityAction::Share);
        assert_eq!(state.active_utility, None);
        assert_eq!(state.interaction_count, 3);

        state.toggle_utility(HeaderUtilityAction::Feedback);
        state.clear_utility();
        assert_eq!(state.active_utility, None);
    }

    #[test]
    fn window_control_tooltips_reflect_maximized_state() {
        assert_eq!(WindowControlAction::Minimize.tooltip(false), "Perkecil");
        assert_eq!(
            WindowControlAction::ToggleMaximize.tooltip(false),
            "Perbesar"
        );
        assert_eq!(
            WindowControlAction::ToggleMaximize.tooltip(true),
            "Pulihkan ukuran"
        );
        assert_eq!(WindowControlAction::Close.tooltip(false), "Tutup");
    }
}
