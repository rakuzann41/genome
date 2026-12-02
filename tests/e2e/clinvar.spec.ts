import { test, expect } from "@playwright/test";

test("real VCF → VEP → exact ClinVar record persists on one results page", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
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
          .clinvar_status,
      { timeout: 90_000, intervals: [2000] },
    )
    .toBe("found");
  const saved = await (await request.get(`/api/v1/jobs/${job.id}`)).json();
  expect(saved.clinvar.query_spdi).toBe("NC_000007.14:140753335:A:T");
  expect(saved.clinvar.records.map((r: { id: string }) => r.id)).toEqual([
    "13961",
  ]);
  expect(
    saved.clinvar.records[0].classifications.some(
      (c: { kind: string }) => c.kind === "germline",
    ),
  ).toBeTruthy();
  await page.goto(`/analysis/${job.id}`);
  await page.locator('[data-provider="clinvar"] > summary').click();
  await page.locator('[data-provider="vep"] > summary').click();
  await expect(
    page.getByRole("heading", { name: "ClinVar: сведения о варианте" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /VCV000013961/ }),
  ).toHaveAttribute(
    "href",
    "https://www.ncbi.nlm.nih.gov/clinvar/variation/13961/",
  );
  await expect(
    page.getByRole("heading", {
      name: "Наследственные заболевания",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Ensembl VEP", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.locator('[data-provider="clinvar"] > summary').click();
  await expect(page.getByRole("link", { name: /VCV000013961/ })).toBeVisible();
  const section = page.locator(".clinvar-section");
  expect((await section.boundingBox())!.height).toBeLessThan(850);
  const rows = section.locator(".clinvar-classification");
  await expect(rows).toHaveCount(
    saved.clinvar.records[0].classifications.length,
  );
  for (let i = 0; i < saved.clinvar.records[0].classifications.length; i++) {
    const original = saved.clinvar.records[0].classifications[i];
    const row = rows.nth(i);
    await expect(row.locator(".clinvar-original")).not.toBeVisible();
    if (i === 0) {
      await row.locator("summary").focus();
      await row.locator("summary").press("Enter");
    } else {
      await row.locator("summary").click();
    }
    await expect(row.locator(".clinvar-original")).toContainText(
      original.description,
    );
    await expect(row.locator(".clinvar-conditions li")).toHaveCount(
      original.conditions.length,
    );
    await row.locator("summary").click();
  }
  await section.locator(".clinvar-provenance summary").click();
  await expect(section.locator(".clinvar-provenance")).toContainText(
    saved.clinvar.query_spdi,
  );
  await section.locator(".clinvar-provenance summary").click();
  await page
    .locator(".clinvar-section")
    .screenshot({ path: ".local/screenshots/clinvar.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("ClinVar absence and failed lookup remain distinct; retry preserves model results", async ({
  page,
}) => {
  let retry = false;
  const base = {
    id: "cv-state",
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
    science_revision: "unchanged",
    science_error: "Model provider unavailable",
    predictions: null,
    clinvar_status: "failed",
    clinvar_error: "NCBI temporarily unavailable",
    clinvar: null,
  };
  await page.route("**/api/v1/jobs/cv-state", (r) =>
    r.fulfill({
      json: retry
        ? { ...base, clinvar_status: "not_found", clinvar_error: null }
        : base,
    }),
  );
  await page.route("**/api/v1/jobs/cv-state/clinvar/retry", (r) => {
    retry = true;
    return r.fulfill({
      json: { ...base, clinvar_status: "not_found", clinvar_error: null },
    });
  });
  await page.goto("/analysis/cv-state");
  await page.locator('[data-provider="clinvar"] > summary').click();
  await page.locator('[data-provider="vep"] > summary').click();
  await expect(page.getByText("NCBI temporarily unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Повторить запрос ClinVar" }).click();
  await expect(
    page.getByText(
      "Для точной замены REF → ALT в сборке GRCh38 запись ClinVar не найдена.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Model provider unavailable")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Ensembl VEP", exact: true }),
  ).toBeVisible();
});
