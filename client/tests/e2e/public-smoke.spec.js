import { test, expect } from "@playwright/test";

test("Backend API is healthy", async ({ request }) => {

  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);

  const data = await response.json();

  expect(data.success).toBe(true);
  expect(data.status).toBe("running");
  expect(data.database).toBe("connected");

});

test("Admin login renders without runtime errors", async ({ page }) => {

  const errors = [];

  page.on("pageerror", error => {
    errors.push(error.message);
  });

  await page.goto("/admin/login");

  await expect(
    page.locator('input[type="email"]')
  ).toBeVisible();

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible();

  await expect(
    page.locator('button[type="submit"]')
  ).toBeVisible();

  expect(errors).toEqual([]);

});

const protectedRoutes = [
  "/admin",
  "/admin/pages",
  "/admin/orders",
  "/admin/media",
  "/admin/analytics",
  "/admin/settings",
];

for (const route of protectedRoutes) {

  test(`Unauthenticated access blocked: ${route}`, async ({ page }) => {

    await page.goto(route);

    await expect(page).toHaveURL(
      /\/admin\/login(?:[?#].*)?$/
    );

    await expect(
      page.locator('input[type="password"]')
    ).toBeVisible();

  });

}

test("Private API rejects unauthenticated requests", async ({ request }) => {

  const routes = [
    "/api/admin/auth/me",
    "/api/admin/pages",
    "/api/admin/orders",
    "/api/admin/media",
    "/api/admin/analytics",
    "/api/admin/overview",
    "/api/admin/settings",
  ];

  for (const route of routes) {

    const response = await request.get(route);

    expect(
      response.status(),
      `Authentication required for ${route}`
    ).toBe(401);

  }

});

test("Login page has no horizontal overflow", async ({ page }) => {

  await page.goto("/admin/login");

  await expect(
    page.locator('input[type="email"]')
  ).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    content: document.documentElement.scrollWidth,
  }));

  expect(dimensions.content).toBeLessThanOrEqual(
    dimensions.viewport + 1
  );

});

test("Draft landing page is not publicly available", async ({ request }) => {

  const response = await request.get(
    "/api/public/pages/kids-smart-book"
  );

  expect(response.status()).toBe(404);

});

test("Unknown landing page returns API 404", async ({ request }) => {

  const response = await request.get(
    "/api/public/pages/nonexistent-browser-audit-page"
  );

  expect(response.status()).toBe(404);

});
