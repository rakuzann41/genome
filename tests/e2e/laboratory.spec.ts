import { test, expect } from "@playwright/test";

test("DNA starts automatically and recovers after context failure", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible();
  await page.locator("canvas").dispatchEvent("webglcontextlost");
  await page.getByRole("button", { name: "Включить анимацию ДНК" }).click();
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`landing scroll reverses and saved report works at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    let calls = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/")) calls++;
    });
    await page.goto("/");
    await expect(page.locator("[data-scene-ready=true]")).toBeVisible();
    const refLetter = page.locator(".transition-base .base-ref-letter");
    const altLetter = page.locator(".transition-base .base-alt-letter");
    await expect(refLetter).toHaveText("A");
    await expect(altLetter).toHaveText("T");
    const scrollToPhase = async (phase: number) => {
      await page.evaluate((value) => {
        const top = document
          .querySelector(".transition-sequence")!
          .getBoundingClientRect().top;
        window.scrollTo({
          top: scrollY + top - innerHeight * (0.78 - 0.75 * value),
          behavior: "instant",
        });
      }, phase);
    };
    await scrollToPhase(0.36);
    const scales = await page.evaluate(async () => {
      const values: number[] = [];
      const tile = document.querySelector(".transition-base")!;
      const start = performance.now();
      while (performance.now() - start < 600) {
        await new Promise(requestAnimationFrame);
        values.push(new DOMMatrix(getComputedStyle(tile).transform).a);
      }
      return values;
    });
    expect(
      scales.filter((value) => value > 1.05 && value < 3.1).length,
    ).toBeGreaterThan(3);
    expect(
      Math.max(
        ...scales
          .slice(1)
          .map((value, index) => Math.abs(value - scales[index])),
      ),
    ).toBeLessThan(0.75);
    await expect(refLetter).toHaveCSS("opacity", "1");
    await expect(page.locator(".transition-base")).toHaveCSS(
      "transform",
      "matrix(3.2, 0, 0, 3.2, 0, -64)",
    );
    await scrollToPhase(0.64);
    await expect(page.locator(".transition-sequence")).toHaveCSS(
      "opacity",
      "1",
    );
    await expect(altLetter).toHaveCSS("opacity", "1");
    await expect(refLetter).toHaveCSS("opacity", "0");
    await expect(page.locator(".transition-base")).toHaveCSS(
      "transform",
      "matrix(3.2, 0, 0, 3.2, 0, -64)",
    );
    await scrollToPhase(1);
    await expect(page.locator(".transition-base")).toHaveCSS(
      "transform",
      "matrix(1, 0, 0, 1, 0, 0)",
    );
    await expect(altLetter).toHaveCSS("opacity", "1");
    await scrollToPhase(0.36);
    await expect(refLetter).toHaveCSS("opacity", "1");
    await expect(page.locator(".transition-base")).toHaveCSS(
      "transform",
      "matrix(3.2, 0, 0, 3.2, 0, -64)",
    );
    await page.locator(".landing-report").scrollIntoViewIfNeeded();
    await expect(page.locator(".landing-report")).toContainText("0,0001369%");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator(".transition-sequence")).toHaveCSS(
      "opacity",
      "0",
    );
    await expect(page.locator(".dna-stage")).toHaveCSS("opacity", "1");
    await expect(refLetter).toHaveCSS("opacity", "1");
    await expect(altLetter).toHaveCSS("opacity", "0");
    await page.getByRole("link", { name: "Открыть полный пример" }).click();
    await expect(page.locator(".example-plot")).toHaveCount(2);
    expect(calls).toBe(0);
    await page
      .getByText("Источники и параметры анализа", { exact: true })
      .click();
    await expect(page.locator(".example-method")).toContainText(
      "Conflicting classifications of pathogenicity",
    );
  });
}

test("invalid uploaded VCF shows backend line error without success", async ({
  page,
}) => {
  await page.goto("/lab");
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.vcf",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "##fileformat=VCFv4.2\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n1\t123\t.\tA\tG,T\t.\tPASS\t.\n",
    ),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "Строка 4" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Создать задание" }),
  ).not.toBeVisible();
});

test("unavailable backend displays retry without false success", async ({
  page,
}) => {
  await page.route("**/api/v1/uploads", (route) => route.abort());
  await page.goto("/lab");
  await page.getByRole("button", { name: "Открыть пример VCF" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Не удалось связаться" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Повторить проверку" }),
  ).toBeVisible();
});

test("home, mobile navigation and reduced motion remain usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ДНК");
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole("link", { name: "Исследовать пример", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Ваш первый эксперимент" }),
  ).toBeVisible();
});

test("real WebGL DNA renders and can be paused", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible({
    timeout: 30_000,
  });
  const firstFrame = await page.locator("canvas").screenshot();
  await page.waitForTimeout(700);
  const secondFrame = await page.locator("canvas").screenshot();
  expect(firstFrame.equals(secondFrame)).toBe(false);
  await page.getByRole("button", { name: "Остановить вращение" }).click();
  await expect(
    page.getByRole("button", { name: "Продолжить вращение" }),
  ).toBeVisible();
});

test("DNA rotates by default even when system requests reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible({
    timeout: 30_000,
  });
});

test("DNA pause control survives a mobile breakpoint change", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible({
    timeout: 30_000,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  // Allow the media-query effect and a frame to run before checking persistent readiness.
  await page.waitForTimeout(250);
  await expect(
    page.getByRole("button", { name: "Остановить вращение" }),
  ).toBeVisible();
});

test("file reading locks competing uploads before any network request", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const read = File.prototype.text;
    File.prototype.text = function () {
      return new Promise<string>((resolve) => {
        (window as unknown as { finishRead: () => void }).finishRead = () => {
          void read.call(this).then(resolve);
        };
      });
    };
  });
  await page.goto("/lab");
  await page.locator("input[type=file]").setInputFiles({
    name: "slow.vcf",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid"),
  });
  await expect(
    page.getByRole("button", { name: "Открыть пример VCF" }),
  ).toBeDisabled();
  await page.evaluate(() =>
    (window as unknown as { finishRead: () => void }).finishRead(),
  );
  await expect(
    page.getByRole("alert").filter({ hasText: "VCF" }),
  ).toBeVisible();
});
