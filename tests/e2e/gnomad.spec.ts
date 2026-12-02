import { test, expect } from "@playwright/test";
test("real gnomAD counts appear in overview; source sections start collapsed", async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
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
          .gnomad_status,
      { timeout: 90000, intervals: [2000] },
    )
    .toBe("found");
  const result = await (await request.get(`/api/v1/jobs/${job.id}`)).json();
  expect(result.gnomad.variant_id).toBe("7-140753336-A-T");
  expect(result.gnomad.samples[0].an).toBeGreaterThan(0);
  expect(result.gnomad.samples[0].ac).toBeGreaterThan(0);
  await page.goto(`/analysis/${job.id}`);
  await expect(
    page.getByRole("heading", { name: "Краткий результат" }),
  ).toBeVisible();
  await expect(page.locator(".result-overview")).toContainText(
    "редкий в этой выборке",
  );
  await expect(page.locator('[data-provider="gnomad"]')).not.toHaveAttribute(
    "open",
    "",
  );
  await expect(page.locator('[data-provider="clinvar"]')).not.toHaveAttribute(
    "open",
    "",
  );
  await page.screenshot({
    path: ".local/screenshots/result-overview.png",
    fullPage: true,
  });
  await page.locator('[data-provider="gnomad"] > summary').focus();
  await page.locator('[data-provider="gnomad"] > summary').press("Enter");
  await expect(
    page.getByRole("table").filter({ hasText: "Частота ALT" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Открыть вариант в gnomAD" }),
  ).toHaveAttribute("href", /7-140753336-A-T\?dataset=gnomad_r4/);
  await page.reload();
  await expect(page.locator(".result-overview")).toContainText(
    "редкий в этой выборке",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("gnomAD retry is independent and missing data does not become zero frequency", async ({
  page,
}) => {
  let retried = false;
  const base = {
    id: "gn-state",
    variant: {
      assembly: "GRCh38",
      chromosome: "chr1",
      position_1based: 100001,
      ref: "A",
      alt: "G",
    },
    status: "completed",
    created_at: "2026-11-29T00:00:00Z",
    reference_checked: true,
    science_status: "failed",
    science_revision: "same",
    science_error: "Keep model state",
    predictions: null,
    clinvar_status: "not_found",
    clinvar: null,
    vep: { record: { most_severe_consequence: "intergenic_variant" } },
    gnomad_status: "failed",
    gnomad: null,
    gnomad_error: "gnomAD temporarily unavailable",
  };
  const response = () =>
    retried
      ? { ...base, gnomad_status: "not_found", gnomad_error: null }
      : base;
  await page.route("**/api/v1/jobs/gn-state", (r) =>
    r.fulfill({ json: response() }),
  );
  await page.route("**/api/v1/jobs/gn-state/gnomad/retry", (r) => {
    retried = true;
    return r.fulfill({ json: response() });
  });
  await page.goto("/analysis/gn-state");
  await page.locator('[data-provider="gnomad"] > summary').click();
  await page.getByRole("button", { name: "Повторить запрос gnomAD" }).click();
  await expect(page.locator(".gnomad-verdict")).toHaveText("Запись не найдена");
  await expect(page.locator(".result-overview")).not.toContainText("0%");
  await expect(page.getByText("Keep model state")).toBeVisible();
});
