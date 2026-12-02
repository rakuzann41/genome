import { test, expect } from "@playwright/test";
test("real VEP annotates BRAF and result survives reload", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/lab");
  await page.getByRole("button", { name: "Открыть пример VCF" }).click();
  await page.getByRole("button", { name: "Создать задание" }).click();
  await expect(
    page.getByRole("heading", { name: "Результаты анализа" }),
  ).toBeVisible({ timeout: 75_000 });
  await page.locator('[data-provider="vep"] > summary').click();
  await expect(
    page.getByText("missense variant", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Проверен по Ensembl", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Результаты анализа" }),
  ).toBeVisible();
});
test("reference mismatch fails honestly", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/lab");
  await page.locator("input[type=file]").setInputFiles({
    name: "mismatch.vcf",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "##fileformat=VCFv4.2\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n7\t140753336\t.\tC\tT\t.\tPASS\t.\n",
    ),
  });
  await page.getByRole("button", { name: "Создать задание" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "REF не совпадает" }),
  ).toBeVisible({ timeout: 75_000 });
});
