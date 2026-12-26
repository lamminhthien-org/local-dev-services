/**
 * @fileoverview Shared TypeScript domain models mirrored from `src-tauri/src/models.rs`.
 *
 * All interfaces use `camelCase` field names matching the Rust `#[serde(rename_all = "camelCase")]`
 * serialization contract so IPC payloads cross the Tauri bridge without manual mapping.
 */

/** Host operating system detected by the Rust backend at compile/run time. */
export type OsPlatform = "macos" | "linux" | "windows";

/** Lifecycle operations supported on a managed background service. */
export type ServiceAction =
  | "run"
  | "start"
  | "stop"
  | "restart"
  | "enableAtLogin"
  | "disableAtLogin"
  | "uninstall";

/** Normalized representation of a user-scoped background service. */
export interface ManagedService {
  /** Unique service identifier (typically the formula/package name). */
  id: string;
  /** Human-readable display name. */
  name: string;
  /** Raw status reported by Homebrew or Scoop (e.g. `"started"`, `"none"`, `"stopped"`). */
  status: string;
  /** Whether an active process was detected (`null` when indeterminate). */
  running: boolean | null;
  /** Whether the service is registered to start automatically at user login (`null` when indeterminate). */
  registered: boolean | null;
  /** Running process ID if available. */
  pid: number | null;
  /** OS username running the process, if reported. */
  user: string | null;
  /** Path to the service's standard output log file, if known. */
  logPath: string | null;
  /** Path to the service's standard error log file, if known. */
  errorLogPath: string | null;
}

/** Curated catalog filter tabs shown in `CatalogPage`. */
export type CatalogCategory =
  | "services"
  | "runtimesAndIdes"
  | "dbAndApi"
  | "aiClis"
  | "devTools";

/** Package distribution kind (`formula` CLI/service vs `cask` GUI app). */
export type PackageKind = "formula" | "cask";

/** An installable package entry from either the curated catalog or a remote search. */
export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  /** Package identifier passed to `api.installPackage` (e.g. `"postgresql@16"`). */
  formula: string;
  /** Optional port, setup, or security advisory displayed on the card. */
  note: string | null;
  category?: CatalogCategory;
  kind?: PackageKind;
}

/** Current installation, registration, and runtime status of the Cerbos policy engine. */
export interface CerbosStatus {
  installed: boolean;
  registered: boolean | null;
  running: boolean | null;
  loginEnabled: boolean;
  /** Human-readable summary of ownership, binary location, or service state. */
  detail: string;
}

/** Current installation and runtime status of the session-scoped Temporal dev server. */
export interface TemporalStatus {
  installed: boolean;
  running: boolean;
  /** Loopback URL for the Temporal Web UI (`http://127.0.0.1:8233`). */
  webUiAddress: string;
}

/** Diagnostic lines returned by `api.inspectService` (config paths, ports, CLI hints). */
export interface ServiceDetail {
  title: string;
  lines: string[];
}

/** Single log file read result returned inside `ServiceLogs`. */
export interface LogEntry {
  label: string;
  path: string;
  text: string;
  /** `true` when the file exceeded 128 KiB and only the trailing slice was returned. */
  truncated: boolean;
}

/** Aggregated stdout/stderr log entries for a service. */
export interface ServiceLogs {
  title: string;
  entries: LogEntry[];
}

/** Complete point-in-time state snapshot rendered by `App`. */
export interface AppSnapshot {
  os: OsPlatform;
  packageManagerName: string;
  /** Resolved path to `brew` or `scoop`, or `null` if not installed. */
  managerPath: string | null;
  /** Package manager installation prefix (e.g. `/opt/homebrew` or `C:\Users\...\scoop`). */
  prefix: string | null;
  services: ManagedService[];
  catalog: CatalogItem[];
  cerbosStatus: CerbosStatus | null;
  temporalStatus: TemporalStatus;
  message: string;
  error: string | null;
}

/** Standard response wrapper returned by mutating backend commands. */
export interface ActionResponse {
  snapshot: AppSnapshot;
  output: string;
  error: string | null;
}

/** Response wrapper returned by `api.searchPackages`. */
export interface SearchResponse {
  results: CatalogItem[];
  output: string;
  error: string | null;
}

/** Response wrapper returned by `api.installPackageManager`. */
export interface InstallManagerResponse {
  output: string;
  error: string | null;
}
