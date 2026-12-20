import assert from "node:assert/strict";

const DEMO_PAUSE_MS = 1200;

async function getElementTextSafe(el) {
  return (
    (await el.getText()) ||
    String((await el.getProperty("textContent")) ?? "")
  );
}

describe("Local Dev Services — Linux E2E", () => {
  it("launches the Tauri app and renders the sidebar and Linux platform badge", async () => {
    const heading = await $("aside h1");
    await heading.waitForDisplayed({ timeout: 45000 });
    await browser.waitUntil(
      async () => (await getElementTextSafe(heading)).trim() === "Local Dev Services",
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

  it("navigates between Services, Catalog, and Activity tabs", async () => {
    const nav = await $('nav[aria-label="Main navigation"]');
    await nav.waitForDisplayed();

    const servicesTab = await nav.$("button*=Services");
    assert.equal(await servicesTab.getAttribute("aria-current"), "page");

    const catalogTab = await nav.$("button*=Catalog");
    await catalogTab.click();

    const catalogHeading = await $("main h2");
    await catalogHeading.waitForDisplayed();
    assert.equal(await getElementTextSafe(catalogHeading), "Catalog");
    assert.equal(await catalogTab.getAttribute("aria-current"), "page");
    await browser.pause(DEMO_PAUSE_MS);

    const activityTab = await nav.$("button*=Activity");
    await activityTab.click();
    assert.equal(await activityTab.getAttribute("aria-current"), "page");
    await browser.pause(DEMO_PAUSE_MS);

    await servicesTab.click();
    assert.equal(await servicesTab.getAttribute("aria-current"), "page");
    await browser.pause(DEMO_PAUSE_MS);
  });

  it("filters suggested packages on the Catalog page", async () => {
    const nav = await $('nav[aria-label="Main navigation"]');
    const catalogTab = await nav.$("button*=Catalog");
    await catalogTab.click();
    await browser.pause(800);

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
    await browser.pause(800);
  });

  it("installs Temporal CLI, starts and stops the local dev server, and logs activity", async () => {
    const nav = await $('nav[aria-label="Main navigation"]');
    const servicesTab = await nav.$("button*=Services");
    await servicesTab.click();
    await browser.pause(800);

    const temporalPanel = await $('section[aria-label="Temporal local dev server"]');
    await temporalPanel.waitForDisplayed();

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
        timeoutMsg: "Expected Temporal Web UI to respond on http://127.0.0.1:8233",
      },
    );

    // Pause so the running service state is clearly visible in the demo video
    await browser.pause(2000);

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

    // Check Activity tab shows the recorded actions
    const activityTab = await nav.$("button*=Activity");
    await activityTab.click();
    await browser.pause(1500);

    const mainText = await getElementTextSafe(await $("main"));
    assert.match(
      mainText,
      /Temporal/i,
      `Expected Activity log to include Temporal actions, got: ${mainText}`,
    );
  });
});
