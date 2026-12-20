import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, "artifacts", "screenshots");
const appBinary =
  process.env.TAURI_E2E_BINARY ||
  path.resolve(__dirname, "../src-tauri/target/release/local-dev-services");

const DRIVER_HOST = "127.0.0.1";
const DRIVER_PORT = 4444;

let tauriDriver;

function waitForPort(host, port, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const tryConnect = () => {
      const socket = net.createConnection({ host, port });
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - start >= timeoutMs) {
          reject(
            new Error(
              `Timed out waiting for tauri-driver on ${host}:${port} after ${timeoutMs}ms`,
            ),
          );
          return;
        }
        setTimeout(tryConnect, 250);
      });
    };

    tryConnect();
  });
}

export const config = {
  hostname: DRIVER_HOST,
  port: DRIVER_PORT,
  specs: ["./specs/**/*.e2e.mjs"],
  maxInstances: 1,
  capabilities: [
    {
      maxInstances: 1,
      "tauri:options": {
        application: appBinary,
      },
    },
  ],
  logLevel: "info",
  bail: 0,
  waitforTimeout: 15000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 3,
  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: {
    ui: "bdd",
    timeout: 60000,
  },

  beforeSession: async () => {
    const driverBin = path.resolve(
      os.homedir(),
      ".cargo",
      "bin",
      process.platform === "win32" ? "tauri-driver.exe" : "tauri-driver",
    );

    tauriDriver = spawn(driverBin, ["--port", String(DRIVER_PORT)], {
      stdio: ["ignore", process.stdout, process.stderr],
    });

    tauriDriver.on("error", (err) => {
      console.error("Failed to start tauri-driver:", err);
    });

    await waitForPort(DRIVER_HOST, DRIVER_PORT);
  },

  afterTest: async (test, _context, { passed }) => {
    if (!passed) {
      try {
        const source = await browser.getPageSource();
        console.error(
          `[E2E DEBUG] Page source on failure (${test.title}):\n${source.slice(0, 2000)}`,
        );
      } catch (err) {
        console.warn("Failed to capture page source:", err);
      }
    }
    try {
      fs.mkdirSync(screenshotsDir, { recursive: true });
      const status = passed ? "pass" : "fail";
      const safeTitle = `${test.parent}-${test.title}`
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, 100);
      const filePath = path.join(
        screenshotsDir,
        `${Date.now()}-${status}-${safeTitle}.png`,
      );
      if (process.platform === "linux" && process.env.DISPLAY) {
        execFileSync(
          "ffmpeg",
          [
            "-y",
            "-f",
            "x11grab",
            "-video_size",
            "1280x720",
            "-i",
            process.env.DISPLAY,
            "-frames:v",
            "1",
            filePath,
          ],
          { stdio: "ignore", timeout: 10000 },
        );
      } else {
        await browser.saveScreenshot(filePath);
      }
    } catch (err) {
      console.warn("Failed to capture screenshot:", err);
    }
  },

  afterSession: async () => {
    if (tauriDriver && !tauriDriver.killed) {
      tauriDriver.kill("SIGTERM");
    }
  },
};
