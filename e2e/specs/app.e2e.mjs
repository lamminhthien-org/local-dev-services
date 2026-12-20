import assert from "node:assert/strict";

describe("Local Dev Services — Linux E2E", () => {
  it("launches the Tauri app and renders the sidebar and Linux platform badge", async () => {
    const heading = await $("aside h1");
    await heading.waitForDisplayed({ timeout: 45000 });
    assert.equal(await heading.getText(), "Local Dev Services");

    const sidebar = await $("aside");
    const sidebarText = await sidebar.getText();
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
    assert.equal(await catalogHeading.getText(), "Catalog");
    assert.equal(await catalogTab.getAttribute("aria-current"), "page");

    const activityTab = await nav.$("button*=Activity");
    await activityTab.click();
    assert.equal(await activityTab.getAttribute("aria-current"), "page");

    await servicesTab.click();
    assert.equal(await servicesTab.getAttribute("aria-current"), "page");
  });

  it("filters suggested packages on the Catalog page", async () => {
    const nav = await $('nav[aria-label="Main navigation"]');
    const catalogTab = await nav.$("button*=Catalog");
    await catalogTab.click();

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

    const clearButton = await $('button[aria-label="Clear search query"]');
    await clearButton.click();
    assert.equal(await searchInput.getValue(), "");
  });
});
