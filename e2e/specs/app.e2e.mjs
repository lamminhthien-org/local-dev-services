import assert from "node:assert/strict";
import net from "node:net";

const DEMO_PAUSE_MS = 1200;

async function getElementTextSafe(el) {
  return (
    (await el.getText()) ||
    String((await el.getProperty("textContent")) ?? "")
  );
}

function pingRedis(host = "127.0.0.1", port = 6379, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    let buffer = "";

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };

    socket.setTimeout(timeoutMs, () => finish(false));
    socket.on("error", () => finish(false));
    socket.on("connect", () => {
      socket.write("*1\r\n$4\r\nPING\r\n");
    });
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      if (buffer.includes("+PONG")) {
        finish(true);
      }
    });
  });
}

async function scrollMainShowcase(steps = 5, pauseMs = 600) {
  const maxScroll = await browser.execute(() => {
    const main = document.querySelector("main");
    if (!main) return 0;
    return Math.max(0, main.scrollHeight - main.clientHeight);
  });

  if (maxScroll <= 0) {
    return;
  }

  for (let i = 1; i <= steps; i++) {
    const targetTop = Math.round((maxScroll * i) / steps);
    await browser.execute((top) => {
      const main = document.querySelector("main");
      if (main) main.scrollTo({ top, behavior: "smooth" });
    }, targetTop);
    await browser.pause(pauseMs);
  }

  // Scroll back to the top smoothly
  await browser.execute(() => {
    const main = document.querySelector("main");
    if (main) main.scrollTo({ top: 0, behavior: "smooth" });
  });
  await browser.pause(pauseMs);
}

async function navigateToTab(tabLabel) {
  const nav = await $('nav[aria-label="Main navigation"]');
  await nav.waitForDisplayed();
  const tab = await nav.$(`button*=${tabLabel}`);
  await tab.click();
  await browser.waitUntil(
    async () => (await tab.getAttribute("aria-current")) === "page",
    {
      timeout: 5000,
      timeoutMsg: `Expected ${tabLabel} tab to become active`,
    },
  );
  return tab;
}

async function findArticleByText(needle) {
  const articles = await $$("main article");
  for (const article of articles) {
    const text = await getElementTextSafe(article);
    if (text.toLowerCase().includes(needle.toLowerCase())) {
      return article;
    }
  }
  return null;
}

describe("Local Dev Services — Linux E2E", () => {
  it("launches the Tauri app and renders the sidebar and Linux platform badge", async () => {
    const heading = await $("aside h1");
    await heading.waitForDisplayed({ timeout: 45000 });
    await browser.waitUntil(
      async () =>
        (await getElementTextSafe(heading)).trim() === "Local Dev Services",
      {
        timeout: 10000,
        timeoutMsg: "Expected sidebar heading to render 'Local Dev Services'",
      },
    );

    const sidebar = await $("aside");
    const sidebarText = await getElementTextSafe(sidebar);
    assert.match(
      sidebarText,
      /Linux/i,
      `Expected sidebar to show Linux platform badge, got: ${sidebarText}`,
    );
    assert.match(
      sidebarText,
      /(Detected|Missing)/,
      `Expected package manager status badge in sidebar, got: ${sidebarText}`,
    );

    await browser.pause(DEMO_PAUSE_MS);
  });

  it("navigates between Services, Catalog, and Activity tabs and filters Catalog", async () => {
    await navigateToTab("Catalog");
    const catalogHeading = await $("main h2");
    await catalogHeading.waitForDisplayed();
    assert.equal(await getElementTextSafe(catalogHeading), "Catalog");
    await browser.pause(DEMO_PAUSE_MS);

    // Scroll through the entire Catalog page to showcase all suggested packages
    await scrollMainShowcase(6, 550);

    // Test category filter tabs
    const categoryTabs = await $('div[role="tablist"][aria-label="Catalog categories"]');
    if (await categoryTabs.isExisting()) {
      const servicesCat = await categoryTabs.$('button[role="tab"]*=Services');
      if (await servicesCat.isExisting()) {
        await servicesCat.click();
        await browser.pause(600);
      }
      const allCat = await categoryTabs.$('button[role="tab"]*=All');
      if (await allCat.isExisting()) {
        await allCat.click();
        await browser.pause(600);
      }
    }

    // Filter suggested packages
    const searchInput = await $('main input[type="text"]');
    await searchInput.waitForDisplayed();

    const initialCards = await $$("main article");
    assert.ok(
      initialCards.length > 0,
      "Expected suggested catalog cards to be rendered",
    );

    await searchInput.setValue("postgres");
    await browser.waitUntil(
      async () => {
        const filtered = await $$("main article");
        return filtered.length > 0 && filtered.length <= initialCards.length;
      },
      {
        timeout: 5000,
        timeoutMsg: "Expected catalog filter to narrow suggested packages",
      },
    );
    await browser.pause(DEMO_PAUSE_MS);

    const clearButton = await $('button[aria-label="Clear search query"]');
    await clearButton.click();
    assert.equal(await searchInput.getValue(), "");
    await browser.pause(600);

    await navigateToTab("Activity");
    await browser.pause(800);

    await navigateToTab("Services");
    await browser.pause(800);
    // Scroll through the Services list page to showcase all panels and content
    await scrollMainShowcase(4, 550);
  });

  it("installs Redis from Catalog, starts it, views and closes logs, verifies it stays running, inspects details, stops and uninstalls it", async () => {
    // 1. Install Redis from Catalog
    await navigateToTab("Catalog");
    await browser.pause(600);

    const searchInput = await $('main input[type="text"]');
    await searchInput.waitForDisplayed();
    await searchInput.setValue("redis");
    await browser.pause(600);

    let redisCatalogCard = null;
    await browser.waitUntil(
      async () => {
        redisCatalogCard = await findArticleByText("redis");
        return redisCatalogCard !== null;
      },
      {
        timeout: 5000,
        timeoutMsg: "Expected Redis card to appear in Catalog",
      },
    );

    const cardTextBeforeInstall = await getElementTextSafe(redisCatalogCard);
    if (!cardTextBeforeInstall.includes("Installed")) {
      const installBtn = await redisCatalogCard.$("button*=Install");
      await installBtn.waitForEnabled({ timeout: 10000 });
      await installBtn.click();

      await browser.waitUntil(
        async () => {
          const updatedCard = await findArticleByText("redis");
          if (!updatedCard) return false;
          const text = await getElementTextSafe(updatedCard);
          return text.includes("Installed");
        },
        {
          timeout: 150000,
          interval: 1000,
          timeoutMsg: "Expected Redis to finish installing from Catalog",
        },
      );
      await browser.pause(DEMO_PAUSE_MS);
    }

    // Clear catalog search before switching back
    const clearButton = await $('button[aria-label="Clear search query"]');
    if (await clearButton.isExisting()) {
      await clearButton.click();
    }

    // 2. Switch to Services tab and locate Redis service card
    await navigateToTab("Services");
    await browser.pause(800);

    let redisServiceCard = null;
    await browser.waitUntil(
      async () => {
        redisServiceCard = await findArticleByText("redis");
        return redisServiceCard !== null;
      },
      {
        timeout: 15000,
        interval: 500,
        timeoutMsg: "Expected Redis card to appear under Managed Services",
      },
    );
    await redisServiceCard.scrollIntoView();
    await browser.pause(DEMO_PAUSE_MS);
    // Scroll through the Services page with Redis installed to show full list
    await scrollMainShowcase(4, 500);
    redisServiceCard = await findArticleByText("redis");
    await redisServiceCard.scrollIntoView();

    // 3. Start Redis (via Run or Start confirmation dialog)
    const startBtn = await redisServiceCard.$("button*=Start");
    await startBtn.waitForEnabled({ timeout: 10000 });
    await startBtn.click();

    const confirmDialog = await $('div[role="dialog"]');
    await confirmDialog.waitForDisplayed({ timeout: 5000 });
    await browser.pause(800);
    const confirmStartBtn = await confirmDialog.$("button*=Start & Register");
    await confirmStartBtn.click();

    // Wait for Redis to show Process detected and respond to PING on 127.0.0.1:6379
    await browser.waitUntil(
      async () => {
        const card = await findArticleByText("redis");
        if (!card) return false;
        const text = await getElementTextSafe(card);
        return text.includes("Process detected");
      },
      {
        timeout: 30000,
        interval: 500,
        timeoutMsg: "Expected Redis service card to show 'Process detected'",
      },
    );

    await browser.waitUntil(() => pingRedis(), {
      timeout: 15000,
      interval: 500,
      timeoutMsg: "Expected Redis to respond with +PONG on 127.0.0.1:6379",
    });
    await browser.pause(DEMO_PAUSE_MS);

    // 4. Open Logs modal, verify it renders, refresh logs, then close it
    redisServiceCard = await findArticleByText("redis");
    const logsBtn = await redisServiceCard.$("button*=Logs");
    await logsBtn.click();

    const logsModal = await $('div[role="dialog"][aria-labelledby="service-logs-modal-title"]');
    await logsModal.waitForDisplayed({ timeout: 10000 });
    await browser.waitUntil(
      async () => {
        const modalText = await getElementTextSafe(logsModal);
        return !modalText.includes("Reading service log files");
      },
      {
        timeout: 15000,
        interval: 500,
        timeoutMsg: "Expected Service Logs modal to finish loading",
      },
    );
    await browser.pause(1500);

    const refreshLogsBtn = await logsModal.$("button*=Refresh");
    if (await refreshLogsBtn.isEnabled()) {
      await refreshLogsBtn.click();
      await browser.pause(800);
    }

    const closeLogsBtn = await logsModal.$("button*=Close");
    await closeLogsBtn.click();
    await logsModal.waitForDisplayed({ reverse: true, timeout: 5000 });
    await browser.pause(DEMO_PAUSE_MS);

    // 5. Verify Redis is STILL running after closing logs
    redisServiceCard = await findArticleByText("redis");
    assert.ok(redisServiceCard, "Expected Redis card to remain visible after closing logs");
    const cardTextAfterLogs = await getElementTextSafe(redisServiceCard);
    assert.match(
      cardTextAfterLogs,
      /Process detected/,
      `Expected Redis to still show 'Process detected' after closing logs, got: ${cardTextAfterLogs}`,
    );
    assert.equal(
      await pingRedis(),
      true,
      "Expected Redis to still respond to PING on 127.0.0.1:6379 after closing logs",
    );

    // 6. Inspect Details modal and close it
    const detailsBtn = await redisServiceCard.$("button*=Details");
    await detailsBtn.click();

    const detailsModal = await $('div[role="dialog"][aria-labelledby="service-detail-modal-title"]');
    await detailsModal.waitForDisplayed({ timeout: 10000 });
    await browser.waitUntil(
      async () => {
        const text = await getElementTextSafe(detailsModal);
        return !text.includes("Inspecting configuration paths");
      },
      {
        timeout: 15000,
        interval: 500,
        timeoutMsg: "Expected Service Details modal to finish loading",
      },
    );
    await browser.pause(1500);

    const closeDetailsBtn = await detailsModal.$("button*=Close");
    await closeDetailsBtn.click();
    await detailsModal.waitForDisplayed({ reverse: true, timeout: 5000 });
    await browser.pause(800);

    // 7. Stop Redis and verify it stops
    redisServiceCard = await findArticleByText("redis");
    const stopBtn = await redisServiceCard.$("button*=Stop");
    await stopBtn.waitForEnabled({ timeout: 10000 });
    await stopBtn.click();

    await browser.waitUntil(
      async () => {
        const card = await findArticleByText("redis");
        if (!card) return false;
        return (await getElementTextSafe(card)).includes("Stopped");
      },
      {
        timeout: 20000,
        interval: 500,
        timeoutMsg: "Expected Redis service card to show 'Stopped'",
      },
    );
    await browser.pause(DEMO_PAUSE_MS);

    // 8. Uninstall Redis and verify cleanup
    redisServiceCard = await findArticleByText("redis");
    const uninstallBtn = await redisServiceCard.$("button*=Uninstall");
    await uninstallBtn.waitForEnabled({ timeout: 10000 });
    await uninstallBtn.click();

    const uninstallDialog = await $('div[role="dialog"]');
    await uninstallDialog.waitForDisplayed({ timeout: 5000 });
    await browser.pause(800);
    const confirmUninstallBtn = await uninstallDialog.$("button*=Uninstall Package");
    await confirmUninstallBtn.click();

    await browser.waitUntil(
      async () => (await findArticleByText("redis")) === null,
      {
        timeout: 60000,
        interval: 1000,
        timeoutMsg: "Expected Redis card to be removed after uninstall",
      },
    );
    await browser.pause(DEMO_PAUSE_MS);
  });

  it("installs Temporal CLI, starts and stops the local dev server, and logs activity", async () => {
    await navigateToTab("Services");
    await browser.pause(800);

    const temporalPanel = await $('section[aria-label="Temporal local dev server"]');
    await temporalPanel.waitForDisplayed();
    await temporalPanel.scrollIntoView();

    const installBtn = await temporalPanel.$("button*=Install Temporal CLI");
    if (await installBtn.isExisting()) {
      await installBtn.click();
      await browser.waitUntil(
        async () => {
          const text = await getElementTextSafe(temporalPanel);
          return text.includes("Installed") && !text.includes("Not installed");
        },
        {
          timeout: 150000,
          interval: 1000,
          timeoutMsg: "Expected Temporal CLI to finish installing",
        },
      );
      await browser.pause(DEMO_PAUSE_MS);
    }

    const startBtn = await temporalPanel.$("button*=Start Dev Server");
    await startBtn.waitForEnabled({ timeout: 15000 });
    await startBtn.click();

    await browser.waitUntil(
      async () => (await getElementTextSafe(temporalPanel)).includes("Running"),
      {
        timeout: 30000,
        interval: 500,
        timeoutMsg: "Expected Temporal Local Dev Server to enter Running state",
      },
    );

    // Verify Temporal Web UI is actually serving on loopback
    await browser.waitUntil(
      async () => {
        try {
          const res = await fetch("http://127.0.0.1:8233");
          return res.ok || res.status < 500;
        } catch {
          return false;
        }
      },
      {
        timeout: 15000,
        interval: 500,
        timeoutMsg:
          "Expected Temporal Web UI to respond on http://127.0.0.1:8233",
      },
    );

    // Open Temporal Web UI via the panel button and pause so it is visible in the video
    const openWebUiBtn = await temporalPanel.$("button*=Open Web UI");
    await openWebUiBtn.waitForEnabled({ timeout: 10000 });
    await openWebUiBtn.click();
    await browser.pause(3000);

    const stopBtn = await temporalPanel.$("button*=Stop");
    await stopBtn.waitForEnabled({ timeout: 10000 });
    await stopBtn.click();

    await browser.waitUntil(
      async () => (await getElementTextSafe(temporalPanel)).includes("Stopped"),
      {
        timeout: 20000,
        interval: 500,
        timeoutMsg: "Expected Temporal Local Dev Server to stop",
      },
    );
    await browser.pause(DEMO_PAUSE_MS);

    // Check Activity tab shows the recorded actions for both Redis and Temporal
    await navigateToTab("Activity");
    await browser.pause(1500);

    const mainText = await getElementTextSafe(await $("main"));
    assert.match(
      mainText,
      /redis/i,
      `Expected Activity log to include Redis actions, got: ${mainText}`,
    );
    assert.match(
      mainText,
      /Temporal/i,
      `Expected Activity log to include Temporal actions, got: ${mainText}`,
    );
  });
});
