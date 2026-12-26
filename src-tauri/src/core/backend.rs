use std::io::Read;
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

use crate::models::{CatalogItem, CerbosStatus, ManagedService, OsPlatform, ServiceAction};

const DEFAULT_COMMAND_TIMEOUT: Duration = Duration::from_secs(30);
const INSTALL_COMMAND_TIMEOUT: Duration = Duration::from_secs(300);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CommandOutput {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: Option<i32>,
    pub launch_error: bool,
}

impl CommandOutput {
    pub fn succeeded(&self) -> bool {
        !self.launch_error && self.exit_code == Some(0)
    }

    /// Redacted failure message withholding raw stdout/stderr because command output may contain secrets.
    pub fn failure_message(&self, action: &str) -> String {
        let reason = if self.launch_error {
            "The process could not be launched.".to_string()
        } else if self.exit_code.is_none() {
            "The command timed out or was terminated before completing.".to_string()
        } else {
            format!("Exit code: {}.", self.exit_code.unwrap_or(-1))
        };
        format!(
            "{action}. {reason} Command output is withheld because it may contain sensitive information; run the command in your terminal for diagnostics."
        )
    }
}

pub trait CommandRunner: Send + Sync {
    fn run(&self, executable: &str, args: &[&str]) -> CommandOutput;
}

#[derive(Debug, Default, Clone, Copy)]
pub struct SystemCommandRunner;

fn timeout_for_args(args: &[&str]) -> Duration {
    if args.first().copied() == Some("install") {
        INSTALL_COMMAND_TIMEOUT
    } else {
        DEFAULT_COMMAND_TIMEOUT
    }
}

impl CommandRunner for SystemCommandRunner {
    fn run(&self, executable: &str, args: &[&str]) -> CommandOutput {
        let mut cmd = Command::new(executable);
        cmd.args(args);
        cmd.env("NONINTERACTIVE", "1");
        cmd.env("HOMEBREW_NO_AUTO_UPDATE", "1");
        cmd.stdin(Stdio::null());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        let mut child = match cmd.spawn() {
            Ok(child) => child,
            Err(_) => {
                return CommandOutput {
                    stdout: String::new(),
                    stderr: String::new(),
                    exit_code: None,
                    launch_error: true,
                };
            }
        };

        let stdout_handle = child.stdout.take().map(|mut pipe| {
            thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = pipe.read_to_end(&mut buf);
                buf
            })
        });
        let stderr_handle = child.stderr.take().map(|mut pipe| {
            thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = pipe.read_to_end(&mut buf);
                buf
            })
        });

        let deadline = Instant::now() + timeout_for_args(args);
        let exit_code = loop {
            match child.try_wait() {
                Ok(Some(status)) => break status.code(),
                Ok(None) => {
                    if Instant::now() >= deadline {
                        let _ = child.kill();
                        let _ = child.wait();
                        break None;
                    }
                    thread::sleep(Duration::from_millis(50));
                }
                Err(_) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    break None;
                }
            }
        };

        let stdout = stdout_handle
            .and_then(|h| h.join().ok())
            .map(|b| String::from_utf8_lossy(&b).into_owned())
            .unwrap_or_default();
        let stderr = stderr_handle
            .and_then(|h| h.join().ok())
            .map(|b| String::from_utf8_lossy(&b).into_owned())
            .unwrap_or_default();

        CommandOutput {
            stdout,
            stderr,
            exit_code,
            launch_error: false,
        }
    }
}

#[derive(Debug, Clone)]
pub struct PlatformRefresh {
    pub manager_path: Option<String>,
    pub prefix: Option<String>,
    pub services: Vec<ManagedService>,
    pub cerbos_status: Option<CerbosStatus>,
    pub message: String,
    pub error: Option<String>,
}

/// Clean per-OS backend contract implemented independently in `platforms/macos.rs`,
/// `platforms/linux.rs`, and `platforms/windows.rs`.
pub trait PlatformBackend: Send + Sync {
    fn os(&self) -> OsPlatform;

    /// Refresh package manager location, prefix, current-user services, and Cerbos status.
    fn refresh(&self) -> PlatformRefresh;

    /// Launch the official interactive package-manager installer in a visible terminal window.
    fn install_package_manager(&self) -> Result<String, String>;

    /// Perform lifecycle action (run, start, stop, restart, enableAtLogin, disableAtLogin, uninstall)
    /// against an existing service in the current snapshot.
    fn perform_service_action(
        &self,
        manager_path: &str,
        service: &ManagedService,
        action: ServiceAction,
    ) -> Result<String, String>;

    /// Install a regular catalog or search package.
    fn install_package(&self, manager_path: &str, formula: &str) -> Result<String, String>;

    /// Install a cask/GUI package (e.g., `brew install --cask` on macOS).
    fn install_cask(&self, manager_path: &str, cask: &str) -> Result<String, String> {
        self.install_package(manager_path, cask)
    }

    /// Search available packages/formulae.
    fn search_packages(&self, manager_path: &str, query: &str) -> Result<Vec<CatalogItem>, String>;

    /// Install Cerbos (requires `confirmed == true`).
    fn install_cerbos(&self, manager_path: &str, confirmed: bool) -> Result<String, String>;

    /// Register and start the app-owned Cerbos login service with a user-selected policy directory.
    fn start_cerbos(
        &self,
        prefix: &str,
        policy_directory: &str,
        confirmed: bool,
    ) -> Result<String, String>;

    /// Stop and unregister the app-owned Cerbos login service if ownership receipt matches.
    fn stop_cerbos(&self) -> Result<String, String>;
}
