import { test, expect } from "@playwright/test";

for (const reduced of [false, true]) {
  test(`analysis DNA ${reduced ? "starts automatically with reduced motion" : "actually rotates"}`, async ({
    page,
  }) => {
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await page.route("**/api/v1/jobs/animation", (route) =>
      route.fulfill({
        json: {
          id: "animation",
          variant: {
            assembly: "GRCh38",
            chromosome: "chr7",
            position_1based: 140753336,
            ref: "A",
            alt: "T",
          },
          status: "completed",
          created_at: "2026-11-28T00:00:00Z",
          reference_checked: true,
          vep: { record: { most_severe_consequence: "missense_variant" } },
          science_status: "predicting",
          science_revision: "animation",
          predictions: null,
        },
      }),
    );
    await page.goto("/analysis/animation");
    await expect(
      page.getByRole("heading", { name: "Исследуем изменение ДНК" }),
    ).toBeVisible();
    await expect(page.getByLabel("Схема замены A на T")).toBeVisible();
    await expect(page.locator(".analysis-theatre")).toHaveCount(1);
    const theatre = await page.locator(".analysis-theatre").boundingBox();
    const details = await page
      .locator('[data-provider="gnomad"]')
      .boundingBox();
    expect(theatre).not.toBeNull();
    expect(details).not.toBeNull();
    expect(theatre!.y).toBeLessThan(details!.y);
    expect(theatre!.y).toBeLessThan(page.viewportSize()!.height);

    if (reduced) {
      await expect(page.locator(".analysis-dna-stage canvas")).toBeVisible();
      await expect(page.locator(".analysis-static-helix")).toHaveCount(0);
      await expect(page.locator(".dna-scan")).toBeVisible();
      const scanner = page.locator(".dna-scan");
      const firstTransform = await scanner.evaluate(
        (el) => getComputedStyle(el).transform,
      );
      await expect
        .poll(() => scanner.evaluate((el) => getComputedStyle(el).transform))
        .not.toBe(firstTransform);
      await expect(page.locator(".scan-base span").last()).toHaveCSS(
        "animation-name",
        "base-alt",
      );
      await expect(page.locator(".scan-base span").last()).toHaveCSS(
        "display",
        "flex",
      );
      await page.reload();
      await expect(page.locator(".analysis-dna-stage canvas")).toBeVisible();
      await expect(scanner).toHaveCSS("animation-play-state", "running");
      await page
        .getByRole("button", { name: "Приостановить анимацию анализа" })
        .click();
      await expect(scanner).toHaveCSS("animation-play-state", "paused");
    } else {
      const canvas = page.locator(".analysis-dna-stage canvas");
      await expect(canvas).toBeVisible();
      await expect(page.locator(".analysis-static-helix")).toHaveCount(0);
      const first = await canvas.screenshot();
      await expect
        .poll(async () => !(await canvas.screenshot()).equals(first))
        .toBe(true);
      await page.screenshot({
        path: ".local/screenshots/analysis-animation.png",
        fullPage: true,
      });
      await canvas.dispatchEvent("webglcontextlost");
      await expect(page.getByText("3D-сцена недоступна")).toBeVisible();
      await page.getByRole("button", { name: "Повторить загрузку 3D" }).click();
      await expect(page.locator(".analysis-static-helix")).toHaveCount(0);
    }
  });
}
