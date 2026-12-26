//! Platform-agnostic core domain modules:
//! - [`backend`]: `CommandRunner` and `PlatformBackend` traits.
//! - [`brew_common`]: Shared Homebrew discovery, parsing, and service actions (macOS & Linux).
//! - [`catalog`]: Curated cross-platform catalog of services and developer tools.
//! - [`inspector`]: Best-effort config path, port, socket, and credential CLI hints.
//! - [`log_reader`]: Safe trailing log reader capped at 128 KiB per file.
//! - [`temporal`]: Loopback-only, session-scoped Temporal dev server controller.
//! - [`validation`]: Strict package/query/path validation and prefix containment checks.

pub mod backend;
pub mod brew_common;
pub mod catalog;
pub mod inspector;
pub mod log_reader;
pub mod temporal;
pub mod validation;
