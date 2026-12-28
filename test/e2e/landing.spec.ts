import { expect, Page, test } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

test.beforeEach(async ({ context, page }) => {
  await context.route(
    url => url.protocol.startsWith("http") && url.origin !== baseURL,
    route => route.abort()
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      "ImprovedInitiative.User",
      JSON.stringify(["SkipIntro", "AllowTracking", "Settings"])
    );
    localStorage.setItem("ImprovedInitiative.User.SkipIntro", "true");
    localStorage.setItem("ImprovedInitiative.User.AllowTracking", "false");
    localStorage.setItem(
      "ImprovedInitiative.User.Settings",
      JSON.stringify({ TrackerView: { DarkMode: true } })
    );
  });
  // Stand in for the Tracker and Player View, so that only navigation is tested.
  await page.route(
    url => /^\/(e|p)\//.test(url.pathname),
    route => route.fulfill({ contentType: "text/html", body: "<html></html>" })
  );
});

test("Join button is enabled only when an encounter ID is entered", async ({
  page
}) => {
  await openLandingPage(page);
  const input = page.getByPlaceholder("Encounter ID or URL");
  const joinButton = page.getByText("Join an Encounter");

  await expect(input).toHaveValue("");
  await expect(joinButton).toHaveClass("button disabled");

  await input.fill("abc123");
  await expect(joinButton).toHaveClass("button enabled");

  await input.fill(`${baseURL}/p/`);
  await expect(joinButton).toHaveClass("button disabled");

  await input.fill("");
  await expect(joinButton).toHaveClass("button disabled");
});

test("Join does nothing without an encounter ID", async ({ page }) => {
  await openLandingPage(page);
  await page.getByText("Join an Encounter").click();
  await expect(page).toHaveURL(`${baseURL}/`);
});

for (const [description, entry] of [
  ["an encounter ID", "abc123"],
  ["an encounter URL", `${baseURL}/p/abc123`]
]) {
  test(`Join opens the Player View for ${description}`, async ({ page }) => {
    await openLandingPage(page);
    await page.getByPlaceholder("Encounter ID or URL").pressSequentially(entry);
    await page.getByText("Join an Encounter").click();
    await expect(page).toHaveURL(`${baseURL}/p/abc123`);
  });

  test(`Build opens the Tracker for ${description}`, async ({ page }) => {
    await openLandingPage(page);
    await page.getByPlaceholder("Encounter ID or URL").fill(entry);
    await page.getByText("Build an Encounter").click();
    await expect(page).toHaveURL(`${baseURL}/e/abc123`);
  });
}

test("Build opens a new encounter and discards the autosave", async ({
  page
}) => {
  await openLandingPage(page);
  const generatedId = await page.evaluate(
    () =>
      JSON.parse(
        document.documentElement.getAttribute("environmentJSON") as string
      ).EncounterId
  );
  await page.evaluate(() => {
    localStorage.setItem(
      "ImprovedInitiative.AutoSavedEncounters",
      JSON.stringify(["default"])
    );
    localStorage.setItem(
      "ImprovedInitiative.AutoSavedEncounters.default",
      "{}"
    );
  });

  await page.getByText("Build an Encounter").click();

  await expect(page).toHaveURL(`${baseURL}/e/${generatedId}`);
  expect(
    await page.evaluate(() => [
      localStorage.getItem("ImprovedInitiative.AutoSavedEncounters"),
      localStorage.getItem("ImprovedInitiative.AutoSavedEncounters.default")
    ])
  ).toEqual(["[]", null]);
});

test("Landing page strips campaign parameters and applies dark mode", async ({
  page
}) => {
  const pageLoadEvent = page.waitForEvent("console", message =>
    message.text().includes("landing_page_load")
  );

  await page.goto("/?utm_source=newsletter&other=1&utm_campaign=test#start");

  await pageLoadEvent;
  await expect(page).toHaveURL(`${baseURL}/?other=1#start`);
  await expect(page.locator("body")).toHaveClass("dark-mode");
});

test("Landing page redirects to the canonical URL after storage is transferred", async ({
  page
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("ImprovedInitiative.User.StorageTransferred", "true")
  );

  await page.goto("/?other=1");

  await expect(page).toHaveURL(`${baseURL}/`);
});

async function openLandingPage(page: Page) {
  await page.goto("/");
  // Set once the landing page script has run.
  await expect(page.locator("body")).toHaveClass("dark-mode");
  await expect(page.getByText("Join an Encounter")).toHaveClass(
    /(enabled|disabled)/
  );
}
