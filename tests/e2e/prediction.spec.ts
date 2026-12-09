import { test, expect } from "@playwright/test";
test("real prediction tracks are shown and assistant stays closed until requested", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const vcf = await (await request.get("/examples/vep-example.vcf")).text();
  const upload = await (
    await request.post("/api/v1/uploads", { data: { vcf } })
  ).json();
  const job = await (
    await request.post("/api/v1/jobs", {
      data: { upload_id: upload.id, variant_index: 0 },
    })
  ).json();
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/v1/jobs/${job.id}`)).json())
          .science_status,
      { timeout: 120_000, intervals: [2000] },
    )
    .toBe("completed");
  await page.goto(`/analysis/${job.id}`);
  await page.locator('[data-provider="alphagenome"] > summary').click();
  await expect(
    page.getByRole("heading", { name: "Исходная и изменённая ДНК" }),
  ).toBeVisible();
  await expect(page.locator(".prediction-plot")).toHaveCount(2);
  const saved = await (await request.get(`/api/v1/jobs/${job.id}`)).json();
  expect(saved.predictions.configuration).toBe("rna-gene-exons-strand-v3");
  expect(saved.predictions.target.symbol).toBe("BRAF");
  expect(saved.predictions.target.strand).toBe(-1);
  for (const condition of saved.predictions.conditions) {
    expect(condition.metadata.strand).toBe("-");
    expect(condition.gene_metrics.covered_bases).toBeGreaterThan(0);
    expect(Number.isFinite(condition.gene_metrics.mean_delta)).toBe(true);
  }
  expect(
    saved.predictions.conditions.every(
      (c: {
        mode: string;
        metadata: { imputation_mode: string };
        reference: number[];
      }) => c.mode === c.metadata.imputation_mode && c.reference.length === 512,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: ".local/screenshots/prediction-results.png",
    fullPage: true,
  });
  await expect(page.getByLabel("Объяснение результата")).toHaveCount(0);
  await page.getByRole("button", { name: "Объяснить весь результат" }).click();
  await expect(page.getByLabel("Объяснение результата")).toBeVisible();
  await expect(page.locator(".explanation-text")).not.toBeEmpty({
    timeout: 60_000,
  });
  for (const source of ["VEP", "ClinVar", "gnomAD", "AlphaGenome"]) {
    await expect(page.locator(".explanation-text")).toContainText(source);
  }
  const cached = await request.post(`/api/v1/jobs/${job.id}/explain`);
  expect(cached.ok()).toBeTruthy();
  expect((await cached.json()).cached).toBe(true);
  await expect(page.locator(".explanation-text h4")).toHaveCount(5);
  await page
    .locator(".result-assistant")
    .screenshot({ path: ".local/screenshots/assistant-full-result.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await expect(page.getByLabel("Объяснение результата")).toHaveCount(0);
});
