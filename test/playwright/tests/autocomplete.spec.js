// @ts-check
const { test, expect } = require("@playwright/test");

async function login(page) {
    await page.goto("/web/login");
    await page.fill('input[name="login"]', "admin");
    await page.fill('input[name="password"]', "admin");
    await page.click('button[type="submit"]');
    // Wait for the backend to load. Not "networkidle" — Odoo keeps bus/long-poll
    // connections open, so the network is never idle (and Playwright discourages
    // it). The main navbar is a reliable post-login signal.
    await page.waitForSelector(".o_main_navbar", { timeout: 30000 });
}

/**
 * Open a fresh res.partner form by going through the Contacts action and
 * clicking "New". Stable across 16/17/18. Odoo renders desktop + mobile copies
 * of the control-panel buttons, so we intersect with :visible to avoid clicking
 * the hidden one.
 */
async function openNewContact(page) {
    const street = page.locator(".o_addressable_autocomplete input");

    await page.goto("/web#action=contacts.action_contacts");
    await page.waitForSelector(".o_control_panel", { timeout: 30000 });
    await page
        .getByRole("button", { name: "New", exact: true })
        .and(page.locator(":visible"))
        .first()
        .click();
    await street.waitFor({ state: "visible", timeout: 30000 });
    return street;
}

test("street autocomplete fills the address fields", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await street.click();
    await street.fill("71B Marua");

    // Dropdown appears (widget → fetch → mock API → suggestions).
    const item = page.locator(".o_addressable_dropdown .dropdown-item").first();
    await expect(item).toBeVisible();
    await expect(item).toContainText("Marua Road");
    await item.click();

    // Selecting a suggestion fills the related fields.
    await expect(street).toHaveValue("71B Marua Road");
    // Suburb (locality) is kept in street2, distinct from the city.
    await expect(page.locator("[name='street2'] input")).toHaveValue("Ellerslie");
    await expect(page.locator("[name='city'] input")).toHaveValue("Auckland");
    await expect(page.locator("[name='zip'] input")).toHaveValue("1051");
    await expect(page.locator("[name='country_id'] input")).toHaveValue(
        "New Zealand"
    );
    // Geo-coordinates are captured onto partner_latitude/longitude. They're
    // read-only, so they render as text rather than <input>.
    await expect(page.locator("[name='partner_latitude']")).toContainText("-36.891356");
    await expect(page.locator("[name='partner_longitude']")).toContainText("174.821423");
});

test("short queries do not open the dropdown", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await street.click();
    await street.fill("71");
    // Give the debounce time to (not) fire.
    await page.waitForTimeout(800);
    await expect(
        page.locator(".o_addressable_dropdown")
    ).toHaveCount(0);
});

test("keyboard navigation selects a suggestion", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await street.click();
    await street.fill("71B Marua");
    await expect(
        page.locator(".o_addressable_dropdown .dropdown-item").first()
    ).toBeVisible();

    // Arrow down highlights the first option, Enter selects it.
    await street.press("ArrowDown");
    await expect(
        page.locator(".o_addressable_dropdown .dropdown-item.active")
    ).toContainText("Marua Road");
    await street.press("Enter");

    await expect(street).toHaveValue("71B Marua Road");
    await expect(page.locator("[name='city'] input")).toHaveValue("Auckland");
    // Dropdown closed after selection.
    await expect(page.locator(".o_addressable_dropdown")).toHaveCount(0);
});

test("shows multiple results and can select a later one", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await street.click();
    await street.fill("71B Marua");
    const items = page.locator(".o_addressable_dropdown .dropdown-item");
    await expect(items.first()).toBeVisible();
    expect(await items.count()).toBeGreaterThan(1);

    // Select the second result (Hikurangi, a different town/region) via keyboard.
    await street.press("ArrowDown");
    await street.press("ArrowDown");
    await expect(
        page.locator(".o_addressable_dropdown .dropdown-item.active")
    ).toContainText("Hikurangi");
    await street.press("Enter");

    await expect(street).toHaveValue("71 Marua Road");
    await expect(page.locator("[name='city'] input")).toHaveValue("Hikurangi");
    await expect(page.locator("[name='zip'] input")).toHaveValue("0114");
});

test("Escape closes the dropdown", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await street.click();
    await street.fill("71B Marua");
    await expect(
        page.locator(".o_addressable_dropdown .dropdown-item").first()
    ).toBeVisible();

    await street.press("Escape");
    await expect(page.locator(".o_addressable_dropdown")).toHaveCount(0);
});

test("search is scoped to the contact's existing country", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    // Set Country = Australia first. The mock returns AU data only when the
    // request carries country_code=au, so AU results prove the contact's
    // country_id was sent and resolved server-side (without it, the default
    // country NZ would be used and we'd get "Marua Road").
    const countryInput = page.locator("[name='country_id'] input");
    await countryInput.click();
    await countryInput.fill("Australia");
    await page
        .locator(".o-autocomplete--dropdown-item", { hasText: "Australia" })
        .first()
        .click();
    await expect(countryInput).toHaveValue("Australia");

    await street.click();
    await street.fill("12 Collins");

    const item = page.locator(".o_addressable_dropdown .dropdown-item").first();
    await expect(item).toBeVisible();
    await expect(item).toContainText("Collins Street");
    await item.click();

    await expect(street).toHaveValue("12 Collins Street");
    // AU carries the unit in street2; locality is the city (no separate suburb).
    await expect(page.locator("[name='street2'] input")).toHaveValue("Unit 5");
    await expect(page.locator("[name='city'] input")).toHaveValue("Melbourne");
    await expect(page.locator("[name='zip'] input")).toHaveValue("3000");
});

test("Nordic admin fields (municipality/district) are not dropped", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    const countryInput = page.locator("[name='country_id'] input");
    await countryInput.click();
    await countryInput.fill("Sweden");
    await page
        .locator(".o-autocomplete--dropdown-item", { hasText: "Sweden" })
        .first()
        .click();
    await expect(countryInput).toHaveValue("Sweden");

    await street.click();
    await street.fill("Storgatan 12");
    const item = page.locator(".o_addressable_dropdown .dropdown-item").first();
    await expect(item).toBeVisible();
    await item.click();

    // The house number follows the street name, as in the API's `formatted`.
    await expect(street).toHaveValue("Storgatan 12");
    // locality is the town; municipality is preserved in street2 (not dropped)
    // whether or not Odoo has a matching res.country.state for the district.
    await expect(page.locator("[name='city'] input")).toHaveValue("Stockholm");
    await expect(page.locator("[name='zip'] input")).toHaveValue("111 51");
    await expect(page.locator("[name='street2'] input")).toHaveValue(/kommun/);
});

test("Belgian address keeps the number after the street and the box in street2", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    const countryInput = page.locator("[name='country_id'] input");
    await countryInput.click();
    await countryInput.fill("Belgium");
    await page
        .locator(".o-autocomplete--dropdown-item", { hasText: "Belgium" })
        .first()
        .click();
    await expect(countryInput).toHaveValue("Belgium");

    await street.click();
    await street.fill("Wetstraat 16");
    const item = page.locator(".o_addressable_dropdown .dropdown-item").first();
    await expect(item).toContainText("Wetstraat 16 bus 3");
    await item.click();

    await expect(street).toHaveValue("Wetstraat 16");
    await expect(page.locator("[name='street2'] input")).toHaveValue(/^bus 3/);
    await expect(page.locator("[name='city'] input")).toHaveValue("Etterbeek");
    await expect(page.locator("[name='zip'] input")).toHaveValue("1040");
});

test("address and coordinates survive save and reload", async ({ page }) => {
    await login(page);
    const street = await openNewContact(page);

    await page
        .locator(".o_field_widget[name='name'] input, .o_field_widget[name='name'] textarea")
        .first()
        .fill("Persist Co");
    await street.click();
    await street.fill("71B Marua");
    await page.locator(".o_addressable_dropdown .dropdown-item").first().click();
    await expect(street).toHaveValue("71B Marua Road");

    // Wait for the create to succeed before reloading, so we read stored data.
    const saved = page.waitForResponse((r) => r.url().includes("/res.partner/web_save"));
    await page.locator(".o_form_button_save").first().click();
    expect((await (await saved).json()).error).toBeUndefined();
    // The save button hides once the form is clean and the URL has the new id.
    await expect(page.locator(".o_form_button_save:visible")).toHaveCount(0);
    await expect(page).toHaveURL(/\/\d+(\?|#|$)|[#&]id=\d+/);
    await page.reload();

    await expect(street).toHaveValue("71B Marua Road");
    await expect(page.locator("[name='city'] input")).toHaveValue("Auckland");
    await expect(page.locator("[name='partner_latitude']")).toContainText("-36.891356");
    await expect(page.locator("[name='partner_longitude']")).toContainText("174.821423");
});
