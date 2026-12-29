import { test, expect } from "@playwright/test";
import process from "node:process";

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;

test.use({
  trace: "off",
  video: "off",
  screenshot: "off",
});

test.describe("Authenticated administrator", () => {

  test.skip(
    !email || !password,
    "Administrator credentials required"
  );

  test("Login and verify all dashboard modules", async ({
    page,
    context,
  }) => {

    test.setTimeout(120000);

    const runtimeErrors = [];

    page.on("pageerror", error => {
      runtimeErrors.push(error.message);
    });

    await page.goto("/admin/login");

    await page.locator(
      'input[type="email"]'
    ).fill(email);

    await page.locator(
      'input[type="password"]'
    ).fill(password);

    await page.locator(
      'button[type="submit"]'
    ).click();

    await expect(page).toHaveURL(
      /\/admin\/?(?:[?#].*)?$/
    );

    const session = await page.request.get(
      "/api/admin/auth/me"
    );

    expect(session.status()).toBe(200);

    const sessionData = await session.json();

    expect(sessionData.success).toBe(true);
    expect(sessionData.admin.role).toBe("superadmin");

    console.log("PASS: Administrator login");

    const cookies = await context.cookies();

    const authCookie = cookies.find(
      cookie => cookie.name === "moas_landing_admin"
    );

    expect(authCookie).toBeDefined();
    expect(authCookie.httpOnly).toBe(true);
    expect(authCookie.sameSite).toBe("Strict");

    console.log("PASS: Authentication cookie security");

    const modules = [
      {
        route: "/admin",
        api: "/api/admin/overview",
        name: "Overview",
      },
      {
        route: "/admin/pages",
        api: "/api/admin/pages",
        name: "Landing Pages",
      },
      {
        route: "/admin/orders",
        api: "/api/admin/orders",
        name: "Orders",
      },
      {
        route: "/admin/media",
        api: "/api/admin/media",
        name: "Media Library",
      },
      {
        route: "/admin/analytics",
        api: "/api/admin/analytics",
        name: "Analytics",
      },
      {
        route: "/admin/settings",
        api: "/api/admin/settings",
        name: "Settings",
      },
    ];

    for (const module of modules) {

      const apiResponse = page.waitForResponse(
        response =>
          new URL(response.url()).pathname === module.api &&
          response.request().method() === "GET"
      );

      await page.goto(module.route);

      const response = await apiResponse;

      expect(
        response.status(),
        `${module.name} API response`
      ).toBe(200);

      await expect(page).toHaveURL(
        new RegExp(`${module.route}/?(?:[?#].*)?$`)
      );

      await expect(
        page.getByRole("main")
      ).toBeVisible();

      await expect(
        page.getByRole("main")
      ).toContainText(/\S/);

      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        content: document.documentElement.scrollWidth,
      }));

      expect(
        dimensions.content,
        `${module.name} horizontal overflow`
      ).toBeLessThanOrEqual(
        dimensions.viewport + 2
      );

      expect(runtimeErrors).toEqual([]);

      console.log(
        `PASS: ${module.name} rendered`
      );

    }

    await page.reload();

    await expect(
      page.getByRole("main")
    ).toBeVisible();

    const refreshed = await page.request.get(
      "/api/admin/auth/me"
    );

    expect(refreshed.status()).toBe(200);

    console.log("PASS: Session survives page reload");

    expect(runtimeErrors).toEqual([]);

    console.log("PASS: No browser runtime errors");

  });

});
