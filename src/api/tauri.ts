/**
 * @fileoverview Typed Tauri IPC bridge between the React UI and Rust commands.
 *
 * Every method wraps `@tauri-apps/api/core`'s `invoke` call with strict
 * request/response types defined in `src/types/models.ts`. All backend
 * commands execute on blocking worker threads in `src-tauri/src/commands.rs`.
 *
 * @example
 * ```ts
 * const snapshot = await api.refresh();
 * const res = await api.performServiceAction("redis", "start");
 * ```
 */
import { invoke } from "@tauri-apps/api/core";
import type {
  ActionResponse,
  AppSnapshot,
  InstallManagerResponse,
  SearchResponse,
  ServiceAction,
  ServiceDetail,
  ServiceLogs,
} from "../types/models";

/**
 * High-level RPC client for invoking Tauri backend commands.
 */
export const api = {
  /** Fetches a fresh cross-platform snapshot of package manager, services, Cerbos, and Temporal state. */
  refresh: () => invoke<AppSnapshot>("refresh_snapshot"),

  /** Launches the OS-specific interactive package manager installer (Homebrew or Scoop) in a visible terminal. */
  installPackageManager: () =>
    invoke<InstallManagerResponse>("install_package_manager"),

  /**
   * Executes a lifecycle action against an installed managed service.
   *
   * @param serviceName - Service identifier or name from the current snapshot.
   * @param action - Lifecycle operation (`run`, `start`, `stop`, `restart`, `enableAtLogin`, `disableAtLogin`, `uninstall`).
   */
  performServiceAction: (serviceName: string, action: ServiceAction) =>
    invoke<ActionResponse>("perform_service_action", { serviceName, action }),

  /**
   * Installs a validated formula or cask from the curated catalog or latest search results.
   *
   * @param formula - Package identifier (e.g. `"postgresql@16"`, `"redis"`, `"visual-studio-code"`).
   */
  installPackage: (formula: string) =>
    invoke<ActionResponse>("install_package", { formula }),

  /**
   * Searches remote packages via Homebrew or Scoop (requires 2–80 safe characters).
   *
   * @param query - Sanitized package search string.
   */
  searchPackages: (query: string) =>
    invoke<SearchResponse>("search_packages", { query }),

  /**
   * Installs Cerbos from its official third-party tap/bucket.
   *
   * @param confirmed - Must be `true` after the user explicitly approves third-party trust.
   */
  installCerbos: (confirmed: boolean) =>
    invoke<ActionResponse>("install_cerbos", { confirmed }),

  /**
   * Registers and starts the app-owned Cerbos login service pointing at `policyDirectory`.
   *
   * @param policyDirectory - Absolute path to an existing Cerbos policy folder.
   * @param confirmed - Must be `true` after the user acknowledges network exposure (`:3592`/`:3593`).
   */
  startCerbos: (policyDirectory: string, confirmed: boolean) =>
    invoke<ActionResponse>("start_cerbos", { policyDirectory, confirmed }),

  /** Stops and unregisters the app-owned Cerbos login service (only if ownership receipt matches). */
  stopCerbos: () => invoke<ActionResponse>("stop_cerbos"),

  /** Starts the loopback-only (`127.0.0.1:7233` / `:8233`) session-scoped Temporal dev server. */
  startTemporal: () => invoke<ActionResponse>("start_temporal"),

  /** Stops the app-managed Temporal dev server child process. */
  stopTemporal: () => invoke<ActionResponse>("stop_temporal"),

  /**
   * Inspects best-effort config paths, default ports, listening sockets, and CLI hints for a service.
   *
   * @param serviceName - Service identifier.
   * @param pid - Optional running process ID used to query listening sockets.
   */
  inspectService: (serviceName: string, pid: number | null) =>
    invoke<ServiceDetail>("inspect_service", { serviceName, pid }),

  /**
   * Reads trailing log content (capped at 128 KiB per file) for a service's stdout and stderr logs.
   *
   * @param serviceName - Service identifier displayed in the modal header.
   * @param logPath - Optional path to the standard output log file.
   * @param errorLogPath - Optional path to the error log file.
   */
  readServiceLogs: (
    serviceName: string,
    logPath: string | null,
    errorLogPath: string | null,
  ) =>
    invoke<ServiceLogs>("read_service_logs", {
      serviceName,
      logPath,
      errorLogPath,
    }),
};
