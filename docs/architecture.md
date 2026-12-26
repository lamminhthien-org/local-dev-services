# Local Dev Services — Code & Architecture Documentation

Local Dev Services is a cross-platform desktop application built with **Tauri v2**, **React 19 + TypeScript**, **Tailwind CSS v4**, and **Rust** for managing user-scoped local development services across **macOS**, **Linux**, and **Windows**.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Frontend["Frontend (React 19 + TypeScript + Tailwind v4)"]
    MAIN["src/main.tsx\n(Mount + ContextMenu Guard)"]
    APP["src/App.tsx\n(State, Tabs, Modals, Activity)"]
    PAGES["ServicesPage / CatalogPage / ActivityPage"]
    PANELS["CerbosPanel / TemporalPanel / ServiceCard"]
    MODALS["ConfirmDialog / ServiceDetailModal / ServiceLogsModal"]
    API["src/api/tauri.ts\n(Typed invoke() RPC Client)"]
    MAIN --> APP
    APP --> PAGES
    PAGES --> PANELS
    APP --> MODALS
    APP --> API
  end

  subgraph IPC["Tauri v2 IPC Bridge"]
    CMD["src-tauri/src/commands.rs\n(12 #[tauri::command] handlers\n+ spawn_blocking)"]
  end

  subgraph Backend["Rust Backend (src-tauri/src)"]
    STATE["AppState\n(Cache + Backend + TemporalController)"]
    CORE["core/*\n(validation, catalog, brew_common,\ninspector, log_reader, temporal)"]
    PLAT["platforms/*\n(MacOsBackend / LinuxBackend / WindowsBackend)"]
    RUNNER["CommandRunner\n(SystemCommandRunner: 30s/300s timeout,\nredacted errors)"]
    STATE --> CORE
    STATE --> PLAT
    PLAT --> RUNNER
  end

  API -->|JSON camelCase| CMD
  CMD --> STATE
```

---

## 2. Directory & Module Map

### Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `src/main.tsx` | Mounts React root and registers `registerContextMenuGuard()` to suppress WebView "Reload" context menu outside text inputs. |
| `src/App.tsx` | Application shell: holds `AppSnapshot`, tab navigation, in-flight activity state, error banner, and Details/Logs modal state. |
| `src/api/tauri.ts` | Typed RPC wrapper over `@tauri-apps/api/core` `invoke()` for all 12 Rust commands. |
| `src/types/models.ts` | TypeScript interfaces mirroring `src-tauri/src/models.rs` (`camelCase` serde contract). |
| `src/components/Sidebar.tsx` | Left navigation bar with OS/package-manager badge, active service counts, and package manager status card. |
| `src/components/ServicesPage.tsx` | Primary dashboard combining `CerbosPanel`, `TemporalPanel`, and the list of `ServiceCard`s. |
| `src/components/ServiceCard.tsx` | Single service card with runtime/registration badges, PID/user chips, lifecycle buttons, and tailored confirmation dialogs. |
| `src/components/CerbosPanel.tsx` | Dedicated Cerbos controller with third-party trust confirmation, native folder picker + manual path fallback, and `:3592`/`:3593` exposure notice. |
| `src/components/TemporalPanel.tsx` | Dedicated session-scoped Temporal dev server panel (`127.0.0.1:7233` gRPC, `127.0.0.1:8233` Web UI). |
| `src/components/CatalogPage.tsx` | Curated catalog with category filter tabs, local keyword search, and remote Homebrew/Scoop search. |
| `src/components/ActivityPage.tsx` | Terminal-style output log viewer with `idle` / `running` / `success` / `error` status badges. |
| `src/components/ConfirmDialog.tsx` | Accessible modal confirmation dialog with Escape/backdrop dismissal and busy lock. |
| `src/components/ServiceDetailModal.tsx` | Displays candidate config paths, default ports, listening sockets, and CLI hints (no secrets). |
| `src/components/ServiceLogsModal.tsx` | Displays trailing 128 KiB of stdout/stderr logs with truncation indicator and on-demand refresh. |
| `src/components/MissingManagerBanner.tsx` | OS-specific onboarding banner when Homebrew or Scoop is missing. |
| `src/components/ErrorBanner.tsx` | Dismissible alert banner for snapshot or command errors. |

### Rust Backend (`src-tauri/src/`)
| Module | Responsibility |
| --- | --- |
| `lib.rs` | Wires `AppState`, registers Tauri plugins & 12 IPC handlers, stops Temporal on `RunEvent::Exit`. |
| `commands.rs` | `AppState` orchestration, input validation, caching, and async `spawn_blocking` command entry points. |
| `models.rs` | `serde` `camelCase` DTOs shared with the frontend. |
| `core/backend.rs` | `CommandRunner` trait (`SystemCommandRunner` with 30s/300s timeouts and redacted errors) and `PlatformBackend` trait. |
| `core/brew_common.rs` | Shared Homebrew discovery, `brew services info --json` parsing, and lifecycle actions for macOS & Linux. |
| `core/catalog.rs` | Curated cross-platform catalog of databases, brokers, runtimes, AI CLIs, and dev tools. |
| `core/inspector.rs` | Best-effort config path lookup, default ports, listening sockets (`listeners` crate), and CLI hints. |
| `core/log_reader.rs` | Safe trailing log file reader capped at 128 KiB per file. |
| `core/temporal.rs` | Loopback-only (`127.0.0.1`) child-process controller for `temporal server start-dev`. |
| `core/validation.rs` | Strict `safe_name`, `safe_query`, `parse_prefix`, `is_cerbos_name`, and symlink-safe `resolve_binary_in_prefix`. |
| `platforms/macos.rs` | macOS Homebrew backend + `launchd` user LaunchAgent management for Cerbos. |
| `platforms/linux.rs` | Linux Homebrew backend + `systemd --user` unit management for Cerbos. |
| `platforms/windows.rs` | Windows Scoop backend + Windows Scheduled Task management for Cerbos. |

---

## 3. IPC Command Contract

All frontend-to-backend communication uses Tauri `invoke(command, args)`:

| Command | Arguments | Return Type | Notes |
| --- | --- | --- | --- |
| `refresh_snapshot` | — | `AppSnapshot` | Refreshes package manager, services, Cerbos, and Temporal state. |
| `install_package_manager` | — | `InstallManagerResponse` | Opens official interactive installer in Terminal / PowerShell. |
| `perform_service_action` | `serviceName`, `action` | `ActionResponse` | Validated via `safe_name` and matched against cached snapshot. |
| `install_package` | `formula` | `ActionResponse` | Blocks Cerbos (must use `install_cerbos`); dispatches formula vs cask. |
| `search_packages` | `query` | `SearchResponse` | Requires 2–80 safe characters (`safe_query`). |
| `install_cerbos` | `confirmed` | `ActionResponse` | Requires `confirmed === true` for third-party tap/bucket trust. |
| `start_cerbos` | `policyDirectory`, `confirmed` | `ActionResponse` | Requires `confirmed === true` and valid existing directory. |
| `stop_cerbos` | — | `ActionResponse` | Stops/unregisters only if app ownership receipt matches. |
| `start_temporal` | — | `ActionResponse` | Starts prefix-contained `temporal` binary on `127.0.0.1`. |
| `stop_temporal` | — | `ActionResponse` | Terminates app-managed Temporal child process. |
| `inspect_service` | `serviceName`, `pid` | `ServiceDetail` | Best-effort paths, sockets, and CLI hints. |
| `read_service_logs` | `serviceName`, `logPath`, `errorLogPath` | `ServiceLogs` | Trailing 128 KiB per file, deduplicated. |

---

## 4. Security & Safety Guarantees

1. **Current-user scope only** — Never touches root/system daemons or requires admin privileges.
2. **Input validation** — Every formula, service name, and search query is validated via `safe_name` / `safe_query` before reaching any subprocess.
3. **Prefix symlink containment** — Binaries (`temporal`, `cerbos`) are canonicalized and verified to stay strictly inside the package manager prefix.
4. **Cerbos ownership receipts** — macOS `launchd` plists, Linux `systemd` units, and Windows Scheduled Tasks store ownership metadata so pre-existing user-created services are never overwritten or stopped.
5. **Redacted error messages** — `CommandOutput::failure_message` withholds raw stdout/stderr to prevent leaking secrets or tokens into UI banners.
6. **Bounded log reads** — `log_reader` reads at most 128 KiB from the tail of each log file.

---

## 5. Testing & Coverage

- **Frontend (Vitest + Testing Library + V8 Coverage):** **100% Statements, 100% Branches, 100% Functions, 100% Lines** enforced via `vite.config.ts` thresholds (`npm run test:coverage`).
- **Backend (Cargo Unit Tests):** Cross-platform unit test suite with mocked `CommandRunner` covering validation, Homebrew/Scoop parsing, Cerbos ownership & rollback on macOS/Linux/Windows, Temporal containment, inspector, log reader, and `AppState` orchestration (`cargo test`).
- **End-to-End (WebDriverIO + WebKitWebDriver):** Automated Linux desktop E2E suite in `e2e/` run on CI.
