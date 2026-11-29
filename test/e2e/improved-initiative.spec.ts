import { BrowserContext, expect, Page, test } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

type PlayerViewSettingsSeed = {
  CustomCSS?: string;
  CustomStyles?: Record<string, string>;
  MonsterHPVerbosity?: string;
};

test.beforeEach(async ({ context, page }) => {
  await blockExternalRequests(context);
  await seedPreferences(page);
});

test("managed Player View styles apply and custom CSS can override them", async ({
  browser,
  page
}) => {
  await seedPreferences(page, {
    CustomCSS:
      '[data-ii-role="combatant"][data-ii-health="healthy"] ' +
      "{ color: rgb(1, 2, 3); }",
    CustomStyles: {
      mainBackground: "#101820",
      combatantBackground: "#202020",
      combatantText: "#abcdef",
      activeCombatantIndicator: "#405060",
      headerBackground: "#506070",
      headerText: "#f0f1f2",
      backgroundUrl: "",
      font: "Arial"
    },
    MonsterHPVerbosity: "Actual HP"
  });

  const encounterId = await openTracker(page);
  await addCombatant(page, "Style Sentinel", 20, 15, 5);
  await startEncounter(page);

  const playerContext = await browser.newContext();
  await blockExternalRequests(playerContext);
  const playerPage = await playerContext.newPage();
  await playerPage.goto(`/p/${encounterId}`);

  await expect(
    playerPage.locator('[data-ii-role="player-view"]')
  ).toBeVisible();
  await expect(
    playerPage.locator('[data-ii-role="combatant-list"]')
  ).toBeVisible();
  const activeCombatant = playerPage.locator(
    '[data-ii-role="combatant"][data-ii-state="active"]'
  );
  await expect(activeCombatant).toContainText("Style Sentinel");
  await expect(activeCombatant).toHaveAttribute(
    "data-ii-kind",
    "non-player-character"
  );
  await expect(activeCombatant).toHaveAttribute("data-ii-health", "healthy");
  for (const field of ["initiative", "name", "hit-points", "tags"]) {
    await expect(
      activeCombatant.locator(`[data-ii-field="${field}"]`)
    ).toBeVisible();
  }
  await expect(activeCombatant).toHaveCSS(
    "background-color",
    "rgb(39, 39, 39)"
  );
  await expect(activeCombatant).toHaveCSS(
    "border-left-color",
    "rgb(64, 80, 96)"
  );
  await expect(activeCombatant).toHaveCSS("color", "rgb(1, 2, 3)");
  await expect(activeCombatant).toHaveCSS("font-family", "Arial, sans-serif");
  await expect(
    playerPage.locator('[data-ii-role="combatant-header"]')
  ).toHaveCSS("background-color", "rgb(80, 96, 112)");
  await expect(
    playerPage.locator('[data-ii-role="combatant-header"]')
  ).toHaveCSS("color", "rgb(240, 241, 242)");
  await expect(playerPage.locator("body")).toHaveCSS(
    "background-color",
    "rgb(16, 24, 32)"
  );

  await playerContext.close();
});

test("Player View follows combat changes and restores them after reconnecting", async ({
  browser,
  page
}) => {
  await seedPreferences(page, { MonsterHPVerbosity: "Actual HP" });

  const encounterId = await openTracker(page);
  await addCombatant(page, "Aster", 20, 15, 5);
  await addCombatant(page, "Bramble", 18, 13, 2);
  await startEncounter(page);

  const playerContext = await browser.newContext();
  await blockExternalRequests(playerContext);
  const playerPage = await playerContext.newPage();
  await playerPage.goto(`/p/${encounterId}`);
  await expect(playerPage.locator("li.combatant")).toHaveCount(2);

  const originalActiveName = await activeTrackerCombatantName(page);
  await expect(activePlayerCombatant(playerPage)).toHaveText(
    originalActiveName
  );

  await page.locator(".c-button--next-turn").click();
  await expect(activeTrackerCombatant(page)).not.toHaveText(originalActiveName);
  const nextActiveName = await activeTrackerCombatantName(page);
  await expect(activePlayerCombatant(playerPage)).toHaveText(nextActiveName);

  await applyDamage(page, "Aster", 3);
  await expect(playerCombatant(playerPage, "Aster")).toContainText("17/20");

  await playerPage.reload();
  await expect(activePlayerCombatant(playerPage)).toHaveText(nextActiveName);
  await expect(playerCombatant(playerPage, "Aster")).toContainText("17/20");

  await playerContext.close();
});

test("autosave restores encounter state after Tracker reloads", async ({
  page
}) => {
  await openTracker(page);
  await addCombatant(page, "Recovery Knight", 30, 16, 4);
  await addCombatant(page, "Backup Mage", 16, 12, 3);
  await startEncounter(page);
  await page.locator(".c-button--next-turn").click();
  const activeName = await activeTrackerCombatantName(page);
  await applyDamage(page, "Recovery Knight", 7);

  await expect
    .poll(() =>
      page.evaluate(() => {
        const storedState = localStorage.getItem(
          "ImprovedInitiative.AutoSavedEncounters.default"
        );
        if (!storedState) {
          return null;
        }
        const encounter = JSON.parse(storedState);
        const recoveryKnight = encounter.Combatants.find(
          combatant => combatant.StatBlock.Name == "Recovery Knight"
        );
        const activeCombatant = encounter.Combatants.find(
          combatant => combatant.Id == encounter.ActiveCombatantId
        );
        return {
          activeName: activeCombatant?.StatBlock.Name,
          recoveryKnightHP: recoveryKnight?.CurrentHP
        };
      })
    )
    .toEqual({ activeName, recoveryKnightHP: 23 });

  await page.reload();
  await trackerReady(page);

  await expect(trackerCombatant(page, "Recovery Knight")).toContainText(
    "23/30"
  );
  await expect(page.locator("tr.combatant")).toHaveCount(2);
  await expect(activeTrackerCombatant(page)).toHaveText(activeName);
});

test("Reference conditions use Open5e and can be applied to a combatant", async ({
  page
}) => {
  await page.route("**/open5e-conditions/", route =>
    route.fulfill({
      json: [
        {
          Id: "reference-condition-prone",
          Version: "test",
          Name: "Prone",
          Path: "",
          Description: "Condition text returned by Open5e.",
          Source: "Open5e · SRD 5.2"
        }
      ]
    })
  );
  await openTracker(page);
  await addCombatant(page, "Aster", 20, 15, 5);
  await trackerCombatant(page, "Aster").locator(".combatant__name").click();
  await openConditions(page);

  const library = page.locator(".libraries");
  await expect(library.getByText("Prone", { exact: true })).toBeVisible();
  await expect(library.getByText("Blinded", { exact: true })).toHaveCount(0);
  await library.getByText("Prone", { exact: true }).click();
  const details = page.locator(".p-condition-reference");
  await expect(details).toContainText("Condition text returned by Open5e.");
  await details.getByRole("button", { name: "Apply Condition" }).click();
  const tagPrompt = page.locator(".prompt").filter({
    has: page.locator(".add-tag")
  });
  await expect(tagPrompt).toContainText("Apply Prone to Aster");
  await tagPrompt.getByRole("button", { name: "Apply Condition" }).click();
  await expect(trackerCombatant(page, "Aster")).toContainText("Prone");
});

test("Conditions fall back to bundled definitions and manage custom entries", async ({
  page
}) => {
  await page.route("**/open5e-conditions/", route =>
    route.fulfill({ status: 502 })
  );
  await openTracker(page);
  await openConditions(page);
  const library = page.locator(".libraries");
  const proneRow = library.locator(".c-listing").filter({
    has: page.getByText("Prone", { exact: true })
  });
  await proneRow.locator(".c-listing-preview").hover({ force: true });
  const preview = library.locator(".c-overlay .c-reference-entry-details");
  await expect(preview).toContainText("Restricted Movement");
  await expect(preview.locator("ul")).toHaveCSS("margin-inline-start", "8px");
  await expect(preview.locator("li").first()).toHaveCSS(
    "list-style-type",
    "disc"
  );
  await expect(preview.locator("li").first()).toHaveCSS("display", "list-item");
  await expect
    .poll(async () => (await preview.boundingBox())?.width ?? Infinity)
    .toBeLessThanOrEqual(300);
  await library.getByPlaceholder("Filter...").hover();
  await library.getByText("Prone", { exact: true }).click();
  const details = page.locator(".p-condition-reference");
  await expect(details).toContainText("Bundled rules");
  await expect(details.locator("ul")).toHaveCSS(
    "margin-inline-start",
    /[1-9]\d*px/
  );
  await expect(details.locator("li").first()).toHaveCSS(
    "list-style-type",
    "disc"
  );
  await expect(details.locator("li").first()).toHaveCSS("display", "list-item");
  await details
    .locator("..")
    .getByRole("button", { name: "Close", exact: true })
    .click();

  await library.getByRole("button", { name: "Manage Conditions" }).click();
  const manager = page.locator(".c-library-manager");
  const referenceProne = manager.locator(".c-listing").filter({
    has: page.getByText("Prone", { exact: true })
  });
  await referenceProne.getByText("Prone", { exact: true }).click();
  await expect(manager.getByRole("button", { name: /Move$/ })).toHaveClass(
    /c-button--disabled/
  );
  await expect(manager.getByRole("button", { name: /Delete$/ })).toHaveClass(
    /c-button--disabled/
  );
  await manager.getByRole("button", { name: /Copy$/ }).click();
  await expect(manager.getByLabel("Name", { exact: true })).toHaveValue(
    "Prone (Copy)"
  );
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  await expect(referenceProne).toBeVisible();
  await expect(
    manager.getByText("Prone (Copy)", { exact: true })
  ).toBeVisible();

  await manager.getByRole("button", { name: "New Condition" }).click();
  await manager.getByLabel("Name", { exact: true }).fill("Dazed");
  await manager.getByLabel("Description").fill("A custom condition.");
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  await expect(manager.getByText("Dazed", { exact: true })).toBeVisible();
  await page.reload();
  await trackerReady(page);
  await openConditions(page);
  await library.getByRole("button", { name: "Manage Conditions" }).click();
  await manager.getByText("Dazed", { exact: true }).click();
  await expect(manager.getByText("A custom condition.")).toBeVisible();
  await manager.getByRole("button", { name: /Edit$/ }).click();
  await manager.getByLabel("Name", { exact: true }).fill("Rattled");
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  const row = manager.locator(".c-listing").filter({ hasText: "Rattled" });
  await row.getByText("Rattled", { exact: true }).click();
  await manager.getByRole("button", { name: /Delete$/ }).click();
  await manager.getByRole("button", { name: /Delete All$/ }).click();
  await expect(row).toHaveCount(0);
});

test("Glossary finds reference rules by alias and saves custom entries", async ({
  page
}) => {
  await page.route("**/open5e-glossary/", route =>
    route.fulfill({
      json: [
        {
          Id: "reference-rule-srd-2024_combat_the-order-of-combat",
          Version: "test",
          Name: "The Order of Combat",
          Path: "",
          Description: [
            "Combat takes place in rounds, and each combatant takes a turn during each round.",
            "- Each round has several turns.",
            ...Array.from({ length: 30 }, (_, index) => `Round ${index + 1}`),
            "End of the combat reference."
          ].join("\n\n"),
          Source: "Open5e · SRD 5.2 (2024)",
          SearchAliases: "Initiative Surprise"
        },
        {
          Id: "reference-rule-srd_actions-in-combat_ready",
          Version: "test",
          Name: "Ready",
          Path: "",
          Description: "Choose a trigger for your action.",
          Source: "Open5e · SRD 5.1 (2014)"
        },
        {
          Id: "reference-rule-srd-2024_combat_cover",
          Version: "test",
          Name: "Cover",
          Path: "",
          Description: "|Degree|Benefit|\n|---|---|\n|Half|+2 bonus|",
          Source: "Open5e · SRD 5.2 (2024)"
        }
      ]
    })
  );
  await openTracker(page);
  const library = page.locator(".libraries");
  const openGlossary = async () => {
    await library
      .getByRole("button", { name: "Reference", exact: true })
      .click();
    await library
      .getByRole("button", { name: "Glossary", exact: true })
      .click();
  };
  await openGlossary();
  const filter = library.getByPlaceholder("Filter...");
  await filter.fill("initiative");
  await expect(library.getByText("Ready", { exact: true })).toHaveCount(0);
  const combatRule = library.locator(".c-listing").filter({
    has: page.getByText("The Order of Combat", { exact: true })
  });
  await combatRule.locator(".c-listing-preview").hover({ force: true });
  const preview = library.locator(".c-overlay .c-reference-entry-details");
  await expect(preview.locator("ul")).toHaveCSS("margin-inline-start", "8px");
  await expect(preview.locator("li")).toHaveCSS("list-style-type", "disc");
  await expect(preview.locator("li")).toHaveCSS("display", "list-item");
  const lastParagraph = preview.getByText("End of the combat reference.", {
    exact: true
  });
  await expect(lastParagraph).toBeAttached();
  await expect
    .poll(async () => (await preview.boundingBox())?.width ?? Infinity)
    .toBeLessThanOrEqual(300);
  await expect(lastParagraph).not.toBeInViewport();
  await preview.hover();
  await page.mouse.wheel(0, 1000);
  await expect(lastParagraph).toBeInViewport();
  await filter.hover();
  await expect(preview).toBeHidden();
  await library.getByText("The Order of Combat", { exact: true }).click();
  const prompt = page.locator(".p-glossary-reference");
  await expect(prompt).toContainText("SRD 5.2 (2024)");
  await prompt
    .locator("..")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await filter.fill("");
  await library.getByText("Cover", { exact: true }).click();
  await expect(prompt.locator("li")).toContainText("+2 bonus");
  await prompt
    .locator("..")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await library.getByText("Ready", { exact: true }).click();
  await expect(prompt).toContainText("SRD 5.1 (2014)");
  await prompt
    .locator("..")
    .getByRole("button", { name: "Close", exact: true })
    .click();

  await library.getByRole("button", { name: "Manage Glossary" }).click();
  const manager = page.locator(".c-library-manager");
  await manager.getByRole("button", { name: "New Glossary Entry" }).click();
  await manager.getByLabel("Name", { exact: true }).fill("House Rule");
  await manager.getByLabel("Description").fill("Our table's rule.");
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  await expect(manager.getByText("House Rule", { exact: true })).toBeVisible();
  await page.reload();
  await trackerReady(page);
  await openGlossary();
  await expect(library.getByText("House Rule", { exact: true })).toBeVisible();
});

async function openConditions(page: Page) {
  const library = page.locator(".libraries");
  await library.getByRole("button", { name: "Reference", exact: true }).click();
  await library
    .getByRole("button", { name: "Conditions", exact: true })
    .click();
}

async function blockExternalRequests(context: BrowserContext) {
  await context.route(
    url => url.protocol.startsWith("http") && url.origin !== baseURL,
    route => route.abort()
  );
}

async function seedPreferences(
  page: Page,
  playerView: PlayerViewSettingsSeed = {}
) {
  await page.addInitScript(settings => {
    const userKeys = ["SkipIntro", "AllowTracking", "Settings"];
    localStorage.setItem("ImprovedInitiative.User", JSON.stringify(userKeys));
    localStorage.setItem("ImprovedInitiative.User.SkipIntro", "true");
    localStorage.setItem("ImprovedInitiative.User.AllowTracking", "false");
    localStorage.setItem(
      "ImprovedInitiative.User.Settings",
      JSON.stringify({ PlayerView: settings })
    );
  }, playerView);
}

async function openTracker(page: Page) {
  await page.goto("/e/");
  await trackerReady(page);
  const environmentJSON = await page
    .locator("html")
    .getAttribute("environmentJSON");
  if (!environmentJSON) {
    throw new Error("Tracker environment is missing");
  }
  return JSON.parse(environmentJSON).EncounterId as string;
}

async function trackerReady(page: Page) {
  await expect(page.locator(".loading-splash")).toBeHidden();
  await expect(page.locator(".initiative-list")).toBeVisible();
}

async function addCombatant(
  page: Page,
  name: string,
  hp: number,
  armorClass: number,
  initiative: number
) {
  await page
    .getByText("Quick Add a Combatant without a Statblock", { exact: true })
    .click();
  const prompt = page.locator(".p-quick-add");
  await expect(prompt).toBeVisible();
  await prompt.locator("input[name=Name]").fill(name);
  await prompt.locator("input[name=MaxHP]").fill(hp.toString());
  await prompt.locator("input[name=AC]").fill(armorClass.toString());
  await prompt.locator("input[name=Initiative]").fill(initiative.toString());
  await prompt.locator("button[type=submit]").click();
  await expect(page.getByRole("button", { name })).toBeVisible();
}

async function startEncounter(page: Page) {
  await page.locator(".c-button--start-encounter").click();
  await page.locator(".roll-initiative button[type=submit]").click();
  await expect(activeTrackerCombatant(page)).toBeVisible();
}

async function applyDamage(page: Page, name: string, damage: number) {
  await trackerCombatant(page, name).locator(".combatant__hp-outer").click();
  const prompt = page.locator(".p-apply-damage");
  await prompt.locator("input[name=damageAmount]").fill(damage.toString());
  await prompt.locator("button[type=submit]").click();
}

function trackerCombatant(page: Page, name: string) {
  return page.locator("tr.combatant").filter({
    has: page.getByRole("button", { name, exact: true })
  });
}

function activeTrackerCombatant(page: Page) {
  return page.locator("tr.combatant.active .combatant__selection-button");
}

async function activeTrackerCombatantName(page: Page) {
  return (await activeTrackerCombatant(page).innerText()).trim();
}

function playerCombatant(page: Page, name: string) {
  return page.locator('[data-ii-role="combatant"]').filter({ hasText: name });
}

function activePlayerCombatant(page: Page) {
  return page.locator(
    '[data-ii-role="combatant"][data-ii-state="active"] ' +
      '[data-ii-field="name"]'
  );
}
