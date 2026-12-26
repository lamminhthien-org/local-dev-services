//! OS-specific [`PlatformBackend`] implementations:
//! - [`macos`]: Homebrew + `launchd` user LaunchAgents for Cerbos.
//! - [`linux`]: Homebrew + `systemd --user` units for Cerbos.
//! - [`windows`]: Scoop + Windows Scheduled Tasks for Cerbos.

pub mod linux;
pub mod macos;
pub mod windows;

use crate::core::backend::PlatformBackend;

/// Instantiates the [`PlatformBackend`] matching the compile-time target OS.
pub fn current_backend() -> Box<dyn PlatformBackend> {
    #[cfg(target_os = "macos")]
    {
        Box::new(macos::MacOsBackend::new())
    }
    #[cfg(target_os = "linux")]
    {
        Box::new(linux::LinuxBackend::new())
    }
    #[cfg(target_os = "windows")]
    {
        Box::new(windows::WindowsBackend::new())
    }
}
