import { test, expect } from "@playwright/test";
test("global assistant waits for all sources, runs only on click, and invalidates after ClinVar retry", async ({
  page,
}) => {
  let revision = 1,
    cvStatus = "failed",
    calls = 0;
  const response = () => ({
    id: "all-assistant",
    explanation_revision: `r${revision}`,
    variant: {
      assembly: "GRCh38",
      chromosome: "chr7",
      position_1based: 140753336,
      ref: "A",
      alt: "T",
    },
    status: "completed",
    created_at: "2026-11-29T00:00:00Z",
    reference_checked: true,
    vep: { record: { most_severe_consequence: "missense_variant" } },
    science_status: "failed",
    science_revision: "unchanged-model",
    science_error: "Model unavailable",
    predictions: null,
    clinvar_status: cvStatus,
    clinvar_error: "ClinVar temporarily unavailable",
    gnomad_status: "not_found",
    gnomad: null,
  });
  await page.route("**/api/v1/jobs/all-assistant", (r) =>
    r.fulfill({ json: response() }),
  );
  await page.route("**/api/v1/jobs/all-assistant/explain", (r) => {
    calls++;
    return r.fulfill({
      json: {
        text: `Вариант и VEP\n**VEP**: замена.\n\nЧто известно в ClinVar\n${cvStatus}\n\nЧастота в gnomAD\nНет записи.\n\nСравнение AlphaGenome\nНет предсказаний.\n\nОбщая картина\nСводка r${revision}`,
        revision: `r${revision}`,
      },
    });
  });
  await page.route("**/api/v1/jobs/all-assistant/clinvar/retry", (r) => {
    revision++;
    cvStatus = "fetching";
    return r.fulfill({ json: response() });
  });
  await page.goto("/analysis/all-assistant");
  await expect(page.getByLabel("Объяснение результата")).toHaveCount(0);
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  await expect(page.locator(".explanation-text")).toContainText("Сводка r1");
  await expect(page.locator(".explanation-text")).not.toContainText("**");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  expect(calls).toBe(1);
  await page.locator('[data-provider="clinvar"] > summary').click();
  await page.getByRole("button", { name: "Повторить запрос ClinVar" }).click();
  await expect(page.getByLabel("Объяснение результата")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Объяснить весь результат" }),
  ).toBeDisabled();
  cvStatus = "not_found";
  revision++;
  await expect(
    page.getByRole("button", { name: "Объяснить весь результат" }),
  ).toBeEnabled({ timeout: 10000 });
  expect(calls).toBe(1);
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  await expect(page.locator(".explanation-text")).toContainText("Сводка r3");
  expect(calls).toBe(2);
});
