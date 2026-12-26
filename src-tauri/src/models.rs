//! Shared IPC data transfer objects serialized between the Rust backend and React frontend.
//!
//! All structs and enums serialize to `camelCase` JSON matching `src/types/models.ts`.

use serde::{Deserialize, Serialize};

/// Supported desktop operating systems.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OsPlatform {
    Macos,
    Linux,
    Windows,
}

impl OsPlatform {
    /// Returns the human-readable package manager name for this OS (`"Homebrew"` or `"Scoop"`).
    pub fn package_manager_name(&self) -> &'static str {
        match self {
            OsPlatform::Macos | OsPlatform::Linux => "Homebrew",
            OsPlatform::Windows => "Scoop",
        }
    }
}

/// Lifecycle operations executable on a managed background service.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ServiceAction {
    Run,
    Start,
    Stop,
    Restart,
    EnableAtLogin,
    DisableAtLogin,
    Uninstall,
}

impl ServiceAction {
    /// Returns a concise human-readable verb phrase used in activity and error messages.
    pub fn label(&self) -> &'static str {
        match self {
            ServiceAction::Run => "run",
            ServiceAction::Start => "start",
            ServiceAction::Stop => "stop",
            ServiceAction::Restart => "restart",
            ServiceAction::EnableAtLogin => "enable login start",
            ServiceAction::DisableAtLogin => "disable login start",
            ServiceAction::Uninstall => "uninstall",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedService {
    pub id: String,
    pub name: String,
    pub status: String,
    pub running: Option<bool>,
    pub registered: Option<bool>,
    pub pid: Option<u32>,
    pub user: Option<String>,
    pub log_path: Option<String>,
    pub error_log_path: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CatalogCategory {
    #[default]
    Services,
    RuntimesAndIdes,
    DbAndApi,
    AiClis,
    DevTools,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PackageKind {
    #[default]
    Formula,
    Cask,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogItem {
    pub id: String,
    pub name: String,
    pub description: String,
    pub formula: String,
    pub note: Option<String>,
    #[serde(default)]
    pub category: CatalogCategory,
    #[serde(default)]
    pub kind: PackageKind,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CerbosStatus {
    pub installed: bool,
    pub registered: Option<bool>,
    pub running: Option<bool>,
    pub login_enabled: bool,
    pub detail: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemporalStatus {
    pub installed: bool,
    pub running: bool,
    pub web_ui_address: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceDetail {
    pub title: String,
    pub lines: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub label: String,
    pub path: String,
    pub text: String,
    pub truncated: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceLogs {
    pub title: String,
    pub entries: Vec<LogEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSnapshot {
    pub os: OsPlatform,
    pub package_manager_name: String,
    pub manager_path: Option<String>,
    pub prefix: Option<String>,
    pub services: Vec<ManagedService>,
    pub catalog: Vec<CatalogItem>,
    pub cerbos_status: Option<CerbosStatus>,
    pub temporal_status: TemporalStatus,
    pub message: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionResponse {
    pub snapshot: AppSnapshot,
    pub output: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    pub results: Vec<CatalogItem>,
    pub output: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallManagerResponse {
    pub output: String,
    pub error: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn os_platform_package_manager_names_match_expected() {
        assert_eq!(OsPlatform::Macos.package_manager_name(), "Homebrew");
        assert_eq!(OsPlatform::Linux.package_manager_name(), "Homebrew");
        assert_eq!(OsPlatform::Windows.package_manager_name(), "Scoop");
    }

    #[test]
    fn service_action_labels_cover_all_variants() {
        assert_eq!(ServiceAction::Run.label(), "run");
        assert_eq!(ServiceAction::Start.label(), "start");
        assert_eq!(ServiceAction::Stop.label(), "stop");
        assert_eq!(ServiceAction::Restart.label(), "restart");
        assert_eq!(ServiceAction::EnableAtLogin.label(), "enable login start");
        assert_eq!(ServiceAction::DisableAtLogin.label(), "disable login start");
        assert_eq!(ServiceAction::Uninstall.label(), "uninstall");
    }
}
