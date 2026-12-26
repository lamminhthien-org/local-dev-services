import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

import { api } from "../api/tauri";
import { ActivityPage } from "../components/ActivityPage";
import { CatalogPage } from "../components/CatalogPage";
import { CerbosPanel } from "../components/CerbosPanel";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorBanner } from "../components/ErrorBanner";
import { MissingManagerBanner } from "../components/MissingManagerBanner";
import { ServiceCard } from "../components/ServiceCard";
import { ServiceDetailModal } from "../components/ServiceDetailModal";
import { ServiceLogsModal } from "../components/ServiceLogsModal";
import { ServicesPage } from "../components/ServicesPage";
import { Sidebar } from "../components/Sidebar";
import { TemporalPanel } from "../components/TemporalPanel";
import type { AppSnapshot, ManagedService } from "../types/models";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn(),
}));

const invokeMock = vi.mocked(invoke);
const openDialogMock = vi.mocked(open);
const openUrlMock = vi.mocked(openUrl);

const baseSnapshot = (overrides?: Partial<AppSnapshot>): AppSnapshot => ({
  os: "macos",
  packageManagerName: "Homebrew",
  managerPath: "/opt/homebrew/bin/brew",
  prefix: "/opt/homebrew",
  services: [],
  catalog: [
    {
      id: "redis",
      name: "Redis",
      description: "In-memory cache",
      formula: "redis",
      note: null,
      category: "services",
      kind: "formula",
    },
    {
      id: "vscode",
      name: "VS Code",
      description: "Code editor",
      formula: "visual-studio-code",
      note: "GUI editor",
      category: "runtimesAndIdes",
      kind: "cask",
    },
    {
      id: "cerbos",
      name: "Cerbos",
      description: "Policy engine",
      formula: "cerbos/tap/cerbos",
      note: "Third-party tap",
    },
  ],
  cerbosStatus: {
    installed: false,
    registered: false,
    running: false,
    loginEnabled: false,
    detail: "Not installed",
  },
  temporalStatus: {
    installed: false,
    running: false,
    webUiAddress: "http://127.0.0.1:8233",
  },
  message: "Loaded.",
  error: null,
  ...overrides,
});

const baseService = (overrides?: Partial<ManagedService>): ManagedService => ({
  id: "redis",
  name: "Redis",
  status: "started",
  running: true,
  registered: true,
  pid: 1234,
  user: "dev",
  logPath: "/tmp/redis.log",
  errorLogPath: "/tmp/redis.err.log",
  ...overrides,
});

describe("api/tauri IPC wrapper", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({ ok: true });
  });

  it("forwards every method to the corresponding Tauri command", async () => {
    await api.refresh();
    await api.installPackageManager();
    await api.performServiceAction("redis", "start");
    await api.installPackage("redis");
    await api.searchPackages("pg");
    await api.installCerbos(true);
    await api.startCerbos("/policies", true);
    await api.stopCerbos();
    await api.startTemporal();
    await api.stopTemporal();
    await api.inspectService("redis", 42);
    await api.readServiceLogs("redis", "/a.log", "/b.log");

    expect(invokeMock).toHaveBeenCalledWith("refresh_snapshot");
    expect(invokeMock).toHaveBeenCalledWith("install_package_manager");
    expect(invokeMock).toHaveBeenCalledWith("perform_service_action", {
      serviceName: "redis",
      action: "start",
    });
    expect(invokeMock).toHaveBeenCalledWith("install_package", {
      formula: "redis",
    });
    expect(invokeMock).toHaveBeenCalledWith("search_packages", { query: "pg" });
    expect(invokeMock).toHaveBeenCalledWith("install_cerbos", {
      confirmed: true,
    });
    expect(invokeMock).toHaveBeenCalledWith("start_cerbos", {
      policyDirectory: "/policies",
      confirmed: true,
    });
    expect(invokeMock).toHaveBeenCalledWith("stop_cerbos");
    expect(invokeMock).toHaveBeenCalledWith("start_temporal");
    expect(invokeMock).toHaveBeenCalledWith("stop_temporal");
    expect(invokeMock).toHaveBeenCalledWith("inspect_service", {
      serviceName: "redis",
      pid: 42,
    });
    expect(invokeMock).toHaveBeenCalledWith("read_service_logs", {
      serviceName: "redis",
      logPath: "/a.log",
      errorLogPath: "/b.log",
    });
  });
});

describe("main.tsx entry and contextmenu guard", () => {
  it("prevents contextmenu on normal elements, allows on editable controls, and mounts #root", async () => {
    const rootDiv = document.createElement("div");
    rootDiv.id = "root";
    document.body.appendChild(rootDiv);

    invokeMock.mockResolvedValue(baseSnapshot());

    vi.resetModules();
    const { registerContextMenuGuard } = await import("../main");

    // Regular div should be prevented
    const div = document.createElement("div");
    document.body.appendChild(div);
    const divEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    div.dispatchEvent(divEvent);
    expect(divEvent.defaultPrevented).toBe(true);

    // Input should NOT be prevented
    const input = document.createElement("input");
    document.body.appendChild(input);
    const inputEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(inputEvent);
    expect(inputEvent.defaultPrevented).toBe(false);

    // Textarea should NOT be prevented
    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);
    const taEvent = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    textarea.dispatchEvent(taEvent);
    expect(taEvent.defaultPrevented).toBe(false);

    // Cleanup function works
    const cleanup = registerContextMenuGuard();
    cleanup();

    div.remove();
    input.remove();
    textarea.remove();
    rootDiv.remove();
  });
});

describe("ErrorBanner", () => {
  it("renders nothing when message is null and dismisses when clicked", () => {
    const onDismiss = vi.fn();
    const { rerender, container } = render(
      <ErrorBanner message={null} onDismiss={onDismiss} />,
    );
    expect(container.firstChild).toBeNull();

    rerender(<ErrorBanner message="Something failed" onDismiss={onDismiss} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Something failed");
    fireEvent.click(screen.getByLabelText("Dismiss error"));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("MissingManagerBanner", () => {
  it("renders OS-specific guidance for macOS, Linux, and Windows and handles busy state", () => {
    const onRefresh = vi.fn();
    const onInstall = vi.fn();
    const { rerender } = render(
      <MissingManagerBanner
        os="macos"
        packageManagerName="Homebrew"
        busy={false}
        onRefresh={onRefresh}
        onInstall={onInstall}
      />,
    );
    expect(screen.getByText("Homebrew wasn't detected")).toBeInTheDocument();
    expect(screen.getByText(/Terminal\.app/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Refresh/i }));
    fireEvent.click(screen.getByRole("button", { name: /Install Homebrew/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onInstall).toHaveBeenCalledTimes(1);

    rerender(
      <MissingManagerBanner
        os="linux"
        packageManagerName="Homebrew"
        busy={true}
        onRefresh={onRefresh}
        onInstall={onInstall}
      />,
    );
    expect(screen.getByText(/desktop terminal emulator/)).toBeInTheDocument();

    rerender(
      <MissingManagerBanner
        os="windows"
        packageManagerName="Scoop"
        busy={false}
        onRefresh={onRefresh}
        onInstall={onInstall}
      />,
    );
    expect(screen.getByText("Scoop wasn't detected")).toBeInTheDocument();
    expect(screen.getByText(/PowerShell/)).toBeInTheDocument();
  });
});

describe("Sidebar", () => {
  it("renders OS labels, active tabs, activity dot, and missing manager check", () => {
    const onSelectTab = vi.fn();
    const onCheckManager = vi.fn();

    const { rerender } = render(
      <Sidebar
        activeTab="services"
        onSelectTab={onSelectTab}
        os="linux"
        packageManagerName="Homebrew"
        managerPath="/home/linuxbrew/.linuxbrew/bin/brew"
        prefix="/home/linuxbrew/.linuxbrew"
        activeServicesCount={1}
        totalServicesCount={2}
        catalogCount={8}
        hasActivity={true}
        busy={false}
        onCheckManager={onCheckManager}
      />,
    );

    expect(screen.getByText("Linux • Homebrew")).toBeInTheDocument();
    expect(screen.getByLabelText("Recent activity available")).toBeInTheDocument();
    expect(screen.getByText("/home/linuxbrew/.linuxbrew")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Catalog/i }));
    expect(onSelectTab).toHaveBeenCalledWith("catalog");

    rerender(
      <Sidebar
        activeTab="activity"
        onSelectTab={onSelectTab}
        os="windows"
        packageManagerName="Scoop"
        managerPath={null}
        prefix={null}
        activeServicesCount={0}
        totalServicesCount={0}
        catalogCount={5}
        hasActivity={false}
        busy={true}
        onCheckManager={onCheckManager}
      />,
    );
    expect(screen.getByText("Windows • Scoop")).toBeInTheDocument();
    expect(screen.getByText("Missing")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Check again/i })).toBeDisabled();
  });
});

describe("ActivityPage", () => {
  it("renders all status badges, empty/populated states, and clear button", () => {
    const onClear = vi.fn();
    const { rerender } = render(
      <ActivityPage
        output=""
        lastUpdatedAt={null}
        lastStatus="idle"
        lastActionLabel={null}
        onClear={onClear}
      />,
    );
    expect(screen.getByText("Idle")).toBeInTheDocument();
    expect(screen.getByText("Latest Operation Output")).toBeInTheDocument();
    expect(
      screen.getByText(/No command output recorded in this session yet/i),
    ).toBeInTheDocument();

    rerender(
      <ActivityPage
        output="Starting..."
        lastUpdatedAt="10:00:00"
        lastStatus="running"
        lastActionLabel="Start redis"
        onClear={onClear}
      />,
    );
    expect(screen.getByText("Running")).toBeInTheDocument();
    expect(screen.getByText("10:00:00")).toBeInTheDocument();
    expect(screen.getByText("Starting...")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Clear Output/i }));
    expect(onClear).toHaveBeenCalledTimes(1);

    rerender(
      <ActivityPage
        output="Done"
        lastUpdatedAt="10:00:01"
        lastStatus="success"
        lastActionLabel="Start redis"
        onClear={onClear}
      />,
    );
    expect(screen.getByText("Completed")).toBeInTheDocument();

    rerender(
      <ActivityPage
        output="Boom"
        lastUpdatedAt="10:00:02"
        lastStatus="error"
        lastActionLabel="Start redis"
        onClear={onClear}
      />,
    );
    expect(screen.getByText("Error")).toBeInTheDocument();
  });
});

describe("ConfirmDialog", () => {
  it("supports variants, details, Escape/backdrop dismissal, and busy lock", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    const { rerender, container } = render(
      <ConfirmDialog
        open={false}
        title="Hidden"
        description="Hidden desc"
        confirmLabel="Go"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <ConfirmDialog
        open={true}
        title="Default Title"
        description="Desc"
        details="/tmp/path"
        confirmLabel="Confirm"
        variant="default"
        busy={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    // Non-Escape key does not close
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onCancel).not.toHaveBeenCalled();

    // Escape closes
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);

    // Clicking inside dialog stops propagation
    fireEvent.click(screen.getByRole("dialog"));
    expect(onCancel).toHaveBeenCalledTimes(1);

    // Clicking backdrop closes
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onCancel).toHaveBeenCalledTimes(2);

    // Destructive + busy prevents Escape and backdrop close
    rerender(
      <ConfirmDialog
        open={true}
        title="Delete?"
        description="Destructive"
        confirmLabel="Delete"
        variant="destructive"
        busy={true}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText("Working…")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe("ServiceDetailModal", () => {
  it("renders loading, error, details, empty state, and closes via Escape/backdrop/button", () => {
    const onClose = vi.fn();
    const { rerender, container } = render(
      <ServiceDetailModal
        open={false}
        loading={false}
        detail={null}
        error={null}
        onClose={onClose}
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <ServiceDetailModal
        open={true}
        loading={true}
        detail={null}
        error={null}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("Service Details")).toBeInTheDocument();
    expect(screen.getByText(/Inspecting configuration paths/i)).toBeInTheDocument();

    rerender(
      <ServiceDetailModal
        open={true}
        loading={false}
        detail={null}
        error="Inspect failed"
        onClose={onClose}
      />,
    );
    expect(screen.getByText("Inspect failed")).toBeInTheDocument();

    rerender(
      <ServiceDetailModal
        open={true}
        loading={false}
        detail={{ title: "Redis", lines: [] }}
        error={null}
        onClose={onClose}
      />,
    );
    expect(screen.getByText(/No additional details reported/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "a" });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe("ServiceLogsModal", () => {
  it("renders loading, error, empty log text, empty entries, and closes via Escape/backdrop", () => {
    const onRefresh = vi.fn();
    const onClose = vi.fn();
    const { rerender, container } = render(
      <ServiceLogsModal
        open={false}
        loading={false}
        logs={null}
        error={null}
        onRefresh={onRefresh}
        onClose={onClose}
      />,
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <ServiceLogsModal
        open={true}
        loading={true}
        logs={null}
        error={null}
        onRefresh={onRefresh}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("Reading service log files…")).toBeInTheDocument();

    rerender(
      <ServiceLogsModal
        open={true}
        loading={false}
        logs={null}
        error="Permission denied"
        onRefresh={onRefresh}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("Permission denied")).toBeInTheDocument();

    rerender(
      <ServiceLogsModal
        open={true}
        loading={false}
        logs={{
          title: "Redis Logs",
          entries: [{ label: "Stdout", path: "", text: "", truncated: false }],
        }}
        error={null}
        onRefresh={onRefresh}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("(Log file is empty)")).toBeInTheDocument();

    rerender(
      <ServiceLogsModal
        open={true}
        loading={false}
        logs={{ title: "Redis Logs", entries: [] }}
        error={null}
        onRefresh={onRefresh}
        onClose={onClose}
      />,
    );
    expect(screen.getByText(/No log files were reported/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("TemporalPanel", () => {
  beforeEach(() => {
    openUrlMock.mockReset();
  });

  it("handles install, start, stop, and Web UI open success & failures", async () => {
    const onInstall = vi.fn();
    const onStart = vi.fn();
    const onStop = vi.fn();
    const onError = vi.fn();

    const { rerender } = render(
      <TemporalPanel
        managerDetected={true}
        temporalStatus={{
          installed: false,
          running: false,
          webUiAddress: "http://127.0.0.1:8233",
        }}
        busy={false}
        onInstallTemporal={onInstall}
        onStartTemporal={onStart}
        onStopTemporal={onStop}
        onError={onError}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Install Temporal CLI/i }));
    expect(onInstall).toHaveBeenCalledTimes(1);

    rerender(
      <TemporalPanel
        managerDetected={true}
        temporalStatus={{
          installed: true,
          running: false,
          webUiAddress: "http://127.0.0.1:8233",
        }}
        busy={false}
        onInstallTemporal={onInstall}
        onStartTemporal={onStart}
        onStopTemporal={onStop}
        onError={onError}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Start Dev Server/i }));
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(
      <TemporalPanel
        managerDetected={true}
        temporalStatus={{
          installed: true,
          running: true,
          webUiAddress: "http://127.0.0.1:8233",
        }}
        busy={false}
        onInstallTemporal={onInstall}
        onStartTemporal={onStart}
        onStopTemporal={onStop}
        onError={onError}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Stop$/i }));
    expect(onStop).toHaveBeenCalledTimes(1);

    // Open Web UI succeeds
    openUrlMock.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole("button", { name: /Open Web UI/i }));
    await waitFor(() =>
      expect(openUrlMock).toHaveBeenCalledWith("http://127.0.0.1:8233"),
    );

    // Open Web UI throws Error
    openUrlMock.mockRejectedValueOnce(new Error("Browser failed"));
    fireEvent.click(screen.getByRole("button", { name: /Open Web UI/i }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith("Browser failed"));

    // Open Web UI throws non-Error
    openUrlMock.mockRejectedValueOnce("unknown");
    fireEvent.click(screen.getByRole("button", { name: /Open Web UI/i }));
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith("Unable to open Temporal Web UI URL."),
    );

    // Without onError callback, rejection is silently ignored
    rerender(
      <TemporalPanel
        managerDetected={true}
        temporalStatus={{
          installed: true,
          running: true,
          webUiAddress: "http://127.0.0.1:8233",
        }}
        busy={false}
        onInstallTemporal={onInstall}
        onStartTemporal={onStart}
        onStopTemporal={onStop}
      />,
    );
    openUrlMock.mockRejectedValueOnce(new Error("Ignored"));
    fireEvent.click(screen.getByRole("button", { name: /Open Web UI/i }));
    await waitFor(() => expect(openUrlMock).toHaveBeenCalledTimes(4));
  });
});

describe("CerbosPanel", () => {
  beforeEach(() => {
    openDialogMock.mockReset();
  });

  it("covers null/unknown statuses, install/stop confirms, picker array/null/error, and manual modal", async () => {
    const onInstall = vi.fn();
    const onStart = vi.fn();
    const onStop = vi.fn();

    const { rerender } = render(
      <CerbosPanel
        os="windows"
        packageManagerName="Scoop"
        managerDetected={true}
        cerbosStatus={null}
        busy={false}
        onInstallCerbos={onInstall}
        onStartCerbos={onStart}
        onStopCerbos={onStop}
      />,
    );
    expect(
      screen.getByText("Cerbos status has not been loaded yet."),
    ).toBeInTheDocument();

    // Open Install confirm, cancel, then confirm
    fireEvent.click(
      screen.getByRole("button", { name: /Review & Install Cerbos/i }),
    );
    expect(screen.getByText(/third-party Scoop bucket/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onInstall).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: /Review & Install Cerbos/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Trust & Install Cerbos" }),
    );
    expect(onInstall).toHaveBeenCalledTimes(1);

    // Unknown runtime/registration + loginEnabled=true + macOS
    rerender(
      <CerbosPanel
        os="macos"
        packageManagerName="Homebrew"
        managerDetected={true}
        cerbosStatus={{
          installed: true,
          registered: null,
          running: null,
          loginEnabled: true,
          detail: "Indeterminate state",
        }}
        busy={false}
        onInstallCerbos={onInstall}
        onStartCerbos={onStart}
        onStopCerbos={onStop}
      />,
    );
    expect(screen.getByText("Runtime unknown")).toBeInTheDocument();
    expect(screen.getByText("Registration unknown")).toBeInTheDocument();
    expect(screen.getByText("Login start enabled")).toBeInTheDocument();

    // Running true + registered true
    rerender(
      <CerbosPanel
        os="macos"
        packageManagerName="Homebrew"
        managerDetected={true}
        cerbosStatus={{
          installed: true,
          registered: true,
          running: true,
          loginEnabled: true,
          detail: "Running",
        }}
        busy={false}
        onInstallCerbos={onInstall}
        onStartCerbos={onStart}
        onStopCerbos={onStop}
      />,
    );
    expect(screen.getByText("Process detected")).toBeInTheDocument();
    expect(screen.getByText("Registered")).toBeInTheDocument();

    // Stop cancel then confirm
    fireEvent.click(screen.getByRole("button", { name: /^Stop$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onStop).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^Stop$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Stop Cerbos" }));
    expect(onStop).toHaveBeenCalledTimes(1);

    // Dialog returns array -> confirm start
    openDialogMock.mockResolvedValueOnce(["/array/policies"] as unknown as string);
    fireEvent.click(screen.getByRole("button", { name: /Start at Login/i }));
    await waitFor(() =>
      expect(screen.getByText("/array/policies")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onStart).not.toHaveBeenCalled();

    // Dialog returns null -> manual path modal opens
    openDialogMock.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole("button", { name: /Start at Login/i }));
    await waitFor(() =>
      expect(
        screen.getByLabelText("Existing policy directory path"),
      ).toBeInTheDocument(),
    );

    // Click inside modal stops propagation, close via X
    fireEvent.click(screen.getByRole("dialog"));
    fireEvent.click(screen.getByLabelText("Close policy path dialog"));
    expect(
      screen.queryByLabelText("Existing policy directory path"),
    ).not.toBeInTheDocument();

    // Dialog throws -> manual modal opens, close via backdrop
    openDialogMock.mockRejectedValueOnce(new Error("no dialog"));
    fireEvent.click(screen.getByRole("button", { name: /Start at Login/i }));
    await waitFor(() =>
      expect(
        screen.getByLabelText("Existing policy directory path"),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(
      screen.queryByLabelText("Existing policy directory path"),
    ).not.toBeInTheDocument();

    // Reopen manual modal, test empty submit, cancel, then valid submit
    openDialogMock.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole("button", { name: /Start at Login/i }));
    const input = await screen.findByLabelText("Existing policy directory path");
    fireEvent.submit(input.closest("form")!);
    expect(
      screen.getByLabelText("Existing policy directory path"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByLabelText("Existing policy directory path"),
    ).not.toBeInTheDocument();

    openDialogMock.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole("button", { name: /Start at Login/i }));
    const input2 = await screen.findByLabelText("Existing policy directory path");
    fireEvent.change(input2, { target: { value: "  /manual/policies  " } });
    fireEvent.submit(input2.closest("form")!);

    await waitFor(() =>
      expect(screen.getByText("/manual/policies")).toBeInTheDocument(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Start Cerbos at Login" }),
    );
    expect(onStart).toHaveBeenCalledWith("/manual/policies");
  });
});

describe("ServiceCard", () => {
  it("covers all lifecycle actions, unknown badges, Cerbos notice, and activeAction spinner", () => {
    const onAction = vi.fn();
    const onInspect = vi.fn();
    const onReadLogs = vi.fn();

    const { rerender } = render(
      <ServiceCard
        service={baseService({
          running: null,
          registered: null,
          pid: null,
          user: null,
        })}
        packageManagerName="Homebrew"
        busy={false}
        activeAction="stop"
        onAction={onAction}
        onInspectDetails={onInspect}
        onReadLogs={onReadLogs}
      />,
    );
    expect(screen.getByText("Runtime unknown")).toBeInTheDocument();
    expect(screen.getByText("Registration unknown")).toBeInTheDocument();
    expect(screen.getByText("Login-start status unknown")).toBeInTheDocument();
    expect(screen.getByText("Stopping…")).toBeInTheDocument();

    // Run, Restart, Enable Login Start, Disable Login Start
    rerender(
      <ServiceCard
        service={baseService({ running: false, registered: false })}
        packageManagerName="Homebrew"
        busy={false}
        onAction={onAction}
        onInspectDetails={onInspect}
        onReadLogs={onReadLogs}
      />,
    );

    // Run -> confirm
    fireEvent.click(screen.getByRole("button", { name: /^Run$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Run Service" }));
    expect(onAction).toHaveBeenCalledWith("redis", "run");

    // Start -> confirm
    fireEvent.click(screen.getByRole("button", { name: /^Start$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Start & Register" }));
    expect(onAction).toHaveBeenCalledWith("redis", "start");

    // Uninstall -> confirm
    fireEvent.click(screen.getByRole("button", { name: /^Uninstall$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Uninstall Package" }));
    expect(onAction).toHaveBeenCalledWith("redis", "uninstall");

    // Restart -> confirm
    fireEvent.click(screen.getByRole("button", { name: /^Restart$/i }));
    fireEvent.click(screen.getByRole("button", { name: "Restart Service" }));
    expect(onAction).toHaveBeenCalledWith("redis", "restart");

    // Enable Login Start -> confirm
    fireEvent.click(screen.getByRole("button", { name: "Enable Login Start" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: "Enable Login Start" })[1],
    );
    expect(onAction).toHaveBeenCalledWith("redis", "enableAtLogin");

    // Disable Login Start -> cancel then confirm
    rerender(
      <ServiceCard
        service={baseService({ running: true, registered: true })}
        packageManagerName="Homebrew"
        busy={false}
        onAction={onAction}
        onInspectDetails={onInspect}
        onReadLogs={onReadLogs}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Disable Login Start" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Disable Login Start" }),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Disable Login Start" })[1],
    );
    expect(onAction).toHaveBeenCalledWith("redis", "disableAtLogin");

    // Cerbos card in generic list shows notice
    rerender(
      <ServiceCard
        service={baseService({ id: "cerbos", name: "Cerbos" })}
        packageManagerName="Homebrew"
        busy={false}
        onAction={onAction}
        onInspectDetails={onInspect}
        onReadLogs={onReadLogs}
      />,
    );
    expect(
      screen.getByText(/Cerbos requires a policy directory/i),
    ).toBeInTheDocument();
  });
});

describe("CatalogPage", () => {
  it("covers category tabs, cask badge, search submit/clear, empty states, and Cerbos confirm", () => {
    const onRemoteSearch = vi.fn();
    const onClearRemoteSearch = vi.fn();
    const onInstallPackage = vi.fn();
    const onInstallCerbos = vi.fn();

    const snap = baseSnapshot({
      os: "windows",
      packageManagerName: "Scoop",
      services: [baseService()],
      cerbosStatus: {
        installed: true,
        registered: true,
        running: true,
        loginEnabled: true,
        detail: "ok",
      },
      temporalStatus: {
        installed: true,
        running: false,
        webUiAddress: "http://127.0.0.1:8233",
      },
    });

    const { rerender } = render(
      <CatalogPage
        snapshot={snap}
        busy={false}
        searching={false}
        remoteQuery={null}
        remoteResults={[]}
        onRemoteSearch={onRemoteSearch}
        onClearRemoteSearch={onClearRemoteSearch}
        onInstallPackage={onInstallPackage}
        onInstallCerbos={onInstallCerbos}
      />,
    );

    // Windows cask shows "App" badge
    expect(screen.getByText("App")).toBeInTheDocument();

    // Category tab switching
    fireEvent.click(screen.getByRole("tab", { name: /Runtimes & IDEs/i }));
    expect(screen.getByText("VS Code")).toBeInTheDocument();
    expect(screen.queryByText("Redis")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /All/i }));

    // Install regular package
    fireEvent.click(screen.getAllByRole("button", { name: /^Install$/i })[0]);
    expect(onInstallPackage).toHaveBeenCalledWith("redis");

    // Cerbos review & install -> cancel then confirm
    fireEvent.click(screen.getByRole("button", { name: /Review & Install/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onInstallCerbos).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Review & Install/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Trust & Install Cerbos" }),
    );
    expect(onInstallCerbos).toHaveBeenCalledTimes(1);

    // Form submit with < 2 chars does not call onRemoteSearch
    const input = screen.getByPlaceholderText(/Filter catalog or search/i);
    fireEvent.change(input, { target: { value: "a" } });
    fireEvent.submit(input.closest("form")!);
    expect(onRemoteSearch).not.toHaveBeenCalled();

    // Non-matching query shows empty suggested state, then clear X button resets
    fireEvent.change(input, { target: { value: "zzzzzz" } });
    expect(
      screen.getByText(/No suggested catalog items match/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Clear search query"));
    expect(onClearRemoteSearch).toHaveBeenCalledTimes(1);

    // macOS cask badge + searching state + empty remote results
    rerender(
      <CatalogPage
        snapshot={baseSnapshot({ os: "macos", packageManagerName: "Homebrew" })}
        busy={false}
        searching={true}
        remoteQuery="nonexistent"
        remoteResults={[]}
        onRemoteSearch={onRemoteSearch}
        onClearRemoteSearch={onClearRemoteSearch}
        onInstallPackage={onInstallPackage}
        onInstallCerbos={onInstallCerbos}
      />,
    );
    expect(screen.getByText("Cask")).toBeInTheDocument();
    expect(screen.getByText("Searching…")).toBeInTheDocument();
    expect(
      screen.getByText(/No Homebrew packages matched/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear results" }));
    expect(onClearRemoteSearch).toHaveBeenCalledTimes(2);
  });
});

describe("ServicesPage", () => {
  it("covers fallback subtitle, empty state (detected vs missing manager), and Browse Catalog", () => {
    const onNavigateToCatalog = vi.fn();
    const { rerender } = render(
      <ServicesPage
        snapshot={baseSnapshot({ message: "", services: [] })}
        busy={false}
        onRefresh={vi.fn()}
        onServiceAction={vi.fn()}
        onInstallCerbos={vi.fn()}
        onStartCerbos={vi.fn()}
        onStopCerbos={vi.fn()}
        onInstallTemporal={vi.fn()}
        onStartTemporal={vi.fn()}
        onStopTemporal={vi.fn()}
        onInspectDetails={vi.fn()}
        onReadLogs={vi.fn()}
        onNavigateToCatalog={onNavigateToCatalog}
        onError={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        "Manage local development services installed via Homebrew.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No Homebrew background services are currently installed/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Browse Catalog" }));
    expect(onNavigateToCatalog).toHaveBeenCalledTimes(1);

    rerender(
      <ServicesPage
        snapshot={baseSnapshot({ managerPath: null, services: [] })}
        busy={true}
        activeServiceAction={{ serviceId: "redis", action: "stop" }}
        onRefresh={vi.fn()}
        onServiceAction={vi.fn()}
        onInstallCerbos={vi.fn()}
        onStartCerbos={vi.fn()}
        onStopCerbos={vi.fn()}
        onInstallTemporal={vi.fn()}
        onStartTemporal={vi.fn()}
        onStopTemporal={vi.fn()}
        onInspectDetails={vi.fn()}
        onReadLogs={vi.fn()}
        onNavigateToCatalog={onNavigateToCatalog}
        onError={vi.fn()}
      />,
    );
    expect(
      screen.getByText(/Install or detect Homebrew first/i),
    ).toBeInTheDocument();
  });
});
