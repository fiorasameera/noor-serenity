import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

test.describe("Web Portal DKM production bundle", () => {
  test("redirects unauthenticated root to /masuk with zero console or page errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await expect(page).toHaveURL(/\/masuk$/);
    await expect(page.getByRole("heading", { name: "Portal Admin DKM" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Masuk dengan Akun Google/i })).toBeVisible();

    // Empty submit shows explicit validation messages.
    await page.getByRole("button", { name: "Masuk ke Portal" }).click();
    await expect(page.getByText("Masukkan alamat email yang valid.")).toBeVisible();
    await expect(page.getByText("Kata sandi minimal 6 karakter.")).toBeVisible();

    // Forgot password without email shows clear guidance.
    await page.getByRole("button", { name: "Lupa kata sandi?" }).click();
    await expect(
      page.getByText(/Isi alamat email pada kolom Email terlebih dahulu/i),
    ).toBeVisible();

    // Keyboard navigation reaches email input cleanly.
    await page.getByLabel("Alamat Email").focus();
    await expect(page.getByLabel("Alamat Email")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Kata Sandi")).toBeFocused();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("serves valid manifest.webmanifest and favicon assets", async ({ request }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as { name?: string; display?: string };
    expect(manifest.name).toBe("Portal DKM Masjid Royal Campaka");
    expect(manifest.display).toBe("standalone");

    const iconRes = await request.get("/pwa-192x192.png");
    expect(iconRes.status()).toBe(200);
  });

  for (const vp of VIEWPORTS) {
    test(`maintains zero horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/masuk");
      await expect(page.getByRole("heading", { name: "Portal Admin DKM" })).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    });
  }
});
