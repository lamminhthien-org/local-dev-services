import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import App from "../App";
import type { ActionResponse, AppSnapshot, SearchResponse } from "../types/models";

const invokeMock = vi.fn();
const openDialogMock = vi.fn();
const openUrlMock = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: (...args: unknown[]) => openDialogMock(...args),
}));

vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: (...args: unknown[]) => openUrlMock(...args),
}));

const makeSnapshot = (overrides?: Partial<AppSnapshot>): AppSnapshot => ({
  os: "macos",
  packageManagerName: "Homebrew",
  managerPath: "/opt/homebrew/bin/brew",
  prefix: "/opt/homebrew",
  services: [
    {
      id: "redis",
      name: "Redis",
      status: "started",
      running: true,
      registered: true,
      pid: 1001,
      user: "dev",
      logPath: "/tmp/redis.log",
      errorLogPath: null,
    },
  ],
  catalog: [
    {
      id: "redis",
      name: "Redis",
      description: "In-memory cache",
      formula: "redis",
      note: null,
    },
    {
      id: "cerbos",
      name: "Cerbos",
      description: "Policy engine",
      formula: "cerbos/tap/cerbos",
      note: null,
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

describe("App.tsx comprehensive branches and error handling", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    openDialogMock.mockReset();
    openUrlMock.mockReset();
  });

  it("renders initial error fallback on refresh failure, dismisses banner, and retries", async () => {
    invokeMock.mockRejectedValueOnce("raw failure");
    render(<App />);

    await waitFor(() =>
      expect(
        screen.getByText("Failed to load service snapshot."),
      ).toBeInTheDocument(),
    );

    // Dismissing error banner falls back to default message
    fireEvent.click(screen.getByLabelText("Dismiss error"));
    expect(
      screen.getByText("Unable to load initial snapshot."),
    ).toBeInTheDocument();

    // Retry fails with Error instance
    invokeMock.mockRejectedValueOnce(new Error("IPC offline"));
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    await waitFor(() =>
      expect(screen.getByText("IPC offline")).toBeInTheDocument(),
    );

    // Retry succeeds with snapshot.error set
    invokeMock.mockResolvedValueOnce(
      makeSnapshot({ error: "Partial refresh warning" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    await waitFor(() =>
      expect(screen.getByText("Partial refresh warning")).toBeInTheDocument(),
    );

    // Dismiss main error banner
    fireEvent.click(screen.getByLabelText("Dismiss error"));
    expect(
      screen.queryByText("Partial refresh warning"),
    ).not.toBeInTheDocument();
  });

  it("handles install manager errors (response error, Error throw, non-Error throw, empty output)", async () => {
    const missingSnap = makeSnapshot({ managerPath: null, prefix: null });
    invokeMock.mockImplementation((cmd: string) => {
      if (cmd === "refresh_snapshot") return Promise.resolve(missingSnap);
      if (cmd === "install_package_manager") {
        return Promise.resolve({ output: "", error: null });
      }
      return Promise.reject(new Error(`unexpected ${cmd}`));
    });

    render(<App />);
    await waitFor(() =>
      expect(screen.getByText("Homebrew wasn't detected")).toBeInTheDocument(),
    );

    // Success with empty output -> fallback message recorded
    fireEvent.click(screen.getByRole("button", { name: /Install Homebrew/i }));
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("install_package_manager"),
    );

    // Response with error
    invokeMock.mockResolvedValueOnce({ output: "", error: "Installer refused" });
    fireEvent.click(screen.getByRole("button", { name: /Install Homebrew/i }));
    await waitFor(() =>
      expect(screen.getByText("Installer refused")).toBeInTheDocument(),
    );

    // Throw Error
    invokeMock.mockRejectedValueOnce(new Error("Spawn failed"));
    fireEvent.click(screen.getByRole("button", { name: /Install Homebrew/i }));
    await waitFor(() =>
      expect(screen.getByText("Spawn failed")).toBeInTheDocument(),
    );

    // Throw non-Error
    invokeMock.mockRejectedValueOnce("unknown");
    fireEvent.click(screen.getByRole("button", { name: /Install Homebrew/i }));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to launch Homebrew installer."),
      ).toBeInTheDocument(),
    );
  });

  it("handles package install, Cerbos install/stop, Temporal install/start/stop, and action errors", async () => {
    const runningSnap = makeSnapshot({
      cerbosStatus: {
        installed: true,
        registered: true,
        running: true,
        loginEnabled: true,
        detail: "Running",
      },
      temporalStatus: {
        installed: true,
        running: true,
        webUiAddress: "http://127.0.0.1:8233",
      },
    });

    invokeMock.mockImplementation((cmd: string) => {
      if (cmd === "refresh_snapshot") return Promise.resolve(makeSnapshot());
      if (cmd === "install_cerbos") {
        return Promise.resolve({
          snapshot: runningSnap,
          output: "",
          error: null,
        } satisfies ActionResponse);
      }
      if (cmd === "stop_cerbos") {
        return Promise.resolve({
          snapshot: makeSnapshot({ message: "" }),
          output: "",
          error: "Stop Cerbos failed",
        } satisfies ActionResponse);
      }
      if (cmd === "install_package") {
        return Promise.resolve({
          snapshot: makeSnapshot({ message: "" }),
          output: "",
          error: null,
        } satisfies ActionResponse);
      }
      if (cmd === "start_temporal") {
        return Promise.reject(new Error("Temporal start boom"));
      }
      if (cmd === "stop_temporal") {
        return Promise.reject("raw stop fail");
      }
      return Promise.reject(new Error(`unexpected ${cmd}`));
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText("Redis")).toBeInTheDocument());

    // Install Temporal CLI -> calls install_package("temporal") with empty output & message fallback
    fireEvent.click(
      screen.getByRole("button", { name: /Install Temporal CLI/i }),
    );
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("install_package", {
        formula: "temporal",
      }),
    );

    // Install Cerbos -> transitions to runningSnap
    fireEvent.click(
      screen.getByRole("button", { name: /Review & Install Cerbos/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Trust & Install Cerbos" }),
    );
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("install_cerbos", {
        confirmed: true,
      }),
    );

    // Stop Temporal -> non-Error rejection
    const temporalSection = screen.getByLabelText("Temporal local dev server");
    fireEvent.click(
      temporalSection.querySelector("button:nth-of-type(2)") as HTMLElement,
    );
    await waitFor(() =>
      expect(
        screen.getByText('Operation "Stop Temporal Dev Server" failed.'),
      ).toBeInTheDocument(),
    );

    // Temporal Open Web UI error propagates to App's ErrorBanner
    openUrlMock.mockRejectedValueOnce(new Error("Cannot open browser"));
    fireEvent.click(screen.getByRole("button", { name: /Open Web UI/i }));
    await waitFor(() =>
      expect(screen.getByText("Cannot open browser")).toBeInTheDocument(),
    );

    // Stop Cerbos -> response error
    const cerbosSection = screen.getByLabelText("Cerbos policy engine");
    fireEvent.click(
      cerbosSection.querySelector("button:nth-of-type(2)") as HTMLElement,
    );
    fireEvent.click(screen.getByRole("button", { name: "Stop Cerbos" }));
    await waitFor(() =>
      expect(screen.getByText("Stop Cerbos failed")).toBeInTheDocument(),
    );

    // Start Temporal -> Error rejection (re-render with temporal installed & stopped)
    invokeMock.mockResolvedValueOnce(
      makeSnapshot({
        temporalStatus: {
          installed: true,
          running: false,
          webUiAddress: "http://127.0.0.1:8233",
        },
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /^Refresh$/i }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Start Dev Server/i }),
      ).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Start Dev Server/i }));
    await waitFor(() =>
      expect(screen.getByText("Temporal start boom")).toBeInTheDocument(),
    );

    // Activity tab -> Clear Output
    fireEvent.click(screen.getByRole("button", { name: /Activity/i }));
    fireEvent.click(screen.getByRole("button", { name: /Clear Output/i }));
    expect(
      screen.getByText(/No command output recorded in this session yet/i),
    ).toBeInTheDocument();
  });

  it("handles Catalog install, remote search errors/clear, Details/Logs errors & close, and empty Services navigation", async () => {
    invokeMock.mockImplementation((cmd: string) => {
      if (cmd === "refresh_snapshot") {
        return Promise.resolve(makeSnapshot());
      }
      if (cmd === "inspect_service") {
        return Promise.reject(new Error("Inspect error"));
      }
      if (cmd === "read_service_logs") {
        return Promise.reject(new Error("Logs error"));
      }
      if (cmd === "install_package") {
        return Promise.resolve({
          snapshot: makeSnapshot({ services: [] }),
          output: "Installed redis",
          error: null,
        } satisfies ActionResponse);
      }
      return Promise.reject(new Error(`unexpected ${cmd}`));
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText("Redis")).toBeInTheDocument());

    // Details modal Error throw -> close -> non-Error throw
    fireEvent.click(screen.getByRole("button", { name: /Details/i }));
    await waitFor(() =>
      expect(screen.getByText("Inspect error")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    invokeMock.mockRejectedValueOnce("raw inspect fail");
    fireEvent.click(screen.getByRole("button", { name: /Details/i }));
    await waitFor(() =>
      expect(screen.getByText("Unable to inspect Redis.")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Logs modal Error throw -> refresh non-Error throw -> close
    fireEvent.click(screen.getByRole("button", { name: /Logs/i }));
    await waitFor(() =>
      expect(screen.getByText("Logs error")).toBeInTheDocument(),
    );
    invokeMock.mockRejectedValueOnce("raw logs fail");
    fireEvent.click(
      screen
        .getByRole("dialog")
        .querySelector("button:first-of-type") as HTMLElement,
    );
    await waitFor(() =>
      expect(
        screen.getByText("Unable to read logs for Redis."),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Switch to Catalog, install package (returns empty services), test remote search branches
    fireEvent.click(screen.getByRole("button", { name: /Catalog/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Install$/i }));
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("install_package", {
        formula: "redis",
      }),
    );

    const searchInput = screen.getByPlaceholderText(/Filter catalog or search/i);
    fireEvent.change(searchInput, { target: { value: "kafka" } });

    // Search returns response error
    invokeMock.mockResolvedValueOnce({
      results: [],
      output: "",
      error: "Search failed",
    } satisfies SearchResponse);
    fireEvent.click(screen.getByRole("button", { name: /Search Homebrew/i }));
    await waitFor(() =>
      expect(screen.getByText("Search failed")).toBeInTheDocument(),
    );

    // Search returns empty output & no error -> fallback summary
    invokeMock.mockResolvedValueOnce({
      results: [],
      output: "",
      error: null,
    } satisfies SearchResponse);
    fireEvent.click(screen.getByRole("button", { name: /Search Homebrew/i }));
    await waitFor(() =>
      expect(
        screen.getByText(/No Homebrew packages matched/i),
      ).toBeInTheDocument(),
    );

    // Clear remote results
    fireEvent.click(screen.getByRole("button", { name: "Clear results" }));

    // Search throws Error
    invokeMock.mockRejectedValueOnce(new Error("Network down"));
    fireEvent.click(screen.getByRole("button", { name: /Search Homebrew/i }));
    await waitFor(() =>
      expect(screen.getByText("Network down")).toBeInTheDocument(),
    );

    // Search throws non-Error
    invokeMock.mockRejectedValueOnce("raw search error");
    fireEvent.click(screen.getByRole("button", { name: /Search Homebrew/i }));
    await waitFor(() =>
      expect(
        screen.getByText('Search for "kafka" failed.'),
      ).toBeInTheDocument(),
    );

    // Switch back to Services (now empty) -> click Browse Catalog -> navigates to Catalog
    fireEvent.click(screen.getByRole("button", { name: /Services/i }));
    fireEvent.click(screen.getByRole("button", { name: "Browse Catalog" }));
    expect(
      screen.getByRole("heading", { name: "Catalog" }),
    ).toBeInTheDocument();
  });
});
