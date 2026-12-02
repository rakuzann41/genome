import { test, expect } from "@playwright/test";
test("explanation is invalidated after retry and conditions share the same scale", async ({
  page,
}) => {
  const track = {
    condition: "CL:1",
    name: "condition one",
    mode: "observed",
    metadata: { strand: "+" },
    reference: [0, 1],
    alternate: [0, 2],
    max_abs_delta: 1,
    mean_delta: 0.5,
    native_resolution: 1,
  };
  const predictions = {
    model: "AlphaGenome 2",
    sdk: "2.0.0",
    output: "RNA_SEQ",
    assembly: "GRCh38",
    start_0based: 0,
    end_0based: 100,
    position_1based: 50,
    conditions: [
      track,
      {
        ...track,
        condition: "CL:2",
        name: "condition two",
        reference: [0, 5],
        alternate: [0, 10],
      },
    ],
  };
  let revised = false;
  const base = {
    id: "fixture",
    variant: {
      assembly: "GRCh38",
      chromosome: "chr1",
      position_1based: 50,
      ref: "A",
      alt: "G",
    },
    status: "completed",
    created_at: "2026-11-28T00:00:00Z",
    reference_checked: true,
    vep: { record: { most_severe_consequence: "intron_variant" } },
    science_status: "failed",
    science_revision: "one",
    clinvar_status: "not_found",
    gnomad_status: "not_found",
    predictions: null,
    science_error: "Provider failed",
  };
  await page.route("**/api/v1/jobs/fixture", (route) =>
    route.fulfill({
      json: revised
        ? {
            ...base,
            science_revision: "two",
            science_status: "completed",
            predictions,
          }
        : base,
    }),
  );
  await page.route("**/api/v1/jobs/fixture/retry", (route) => {
    revised = true;
    return route.fulfill({
      json: {
        ...base,
        science_revision: "two",
        science_status: "completed",
        predictions,
      },
    });
  });
  await page.route("**/api/v1/jobs/fixture/explain", (route) =>
    route.fulfill({
      json: { text: revised ? "Новое объяснение" : "**Предсказаний нет**" },
    }),
  );
  await page.goto("/analysis/fixture");
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  await expect(page.locator(".explanation-text")).toHaveText(
    "Предсказаний нет",
  );
  await page.getByRole("button", { name: "Повторить анализ" }).click();
  await expect(page.getByLabel("Объяснение результата")).toHaveCount(0);
  await page.locator('[data-provider="alphagenome"] > summary').click();
  await expect(page.locator(".prediction-plot")).toHaveCount(2);
  await expect(
    page.locator(".prediction-plot").first().locator("svg text").first(),
  ).toHaveText("Вариант");
  await expect(
    page.locator(".prediction-plot").first().locator("svg").first(),
  ).toContainText("10.0");
  await expect(
    page.locator(".prediction-plot").last().locator("svg").first(),
  ).toContainText("10.0");
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  await expect(page.locator(".explanation-text")).toHaveText(
    "Новое объяснение",
  );
});
