import { test, expect, type Page } from "@playwright/test";
import example from "../../apps/web/lib/braf-example.json";
import messages from "../../apps/web/lib/messages.json";
import { translator } from "../../apps/web/lib/i18n";

test("translation catalog preserves template values and covers both languages", () => {
  for (const [source, en, kk] of messages) {
    const expand = (value: string) =>
      value.replace(/\{\{(\d+)\}\}/g, (_, index) =>
        source.startsWith("Строка ") ? "4" : `VALUE${index}`,
      );
    expect(translator("ru")(expand(source))).toBe(expand(source));
    expect(translator("en")(expand(source))).toBe(expand(en));
    expect(translator("kk")(expand(source))).toBe(expand(kk));
  }
});

async function language(page: Page, name: string) {
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name, exact: true }).click();
  await expect(page.locator(".language-trigger")).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

test("language DNA unwinds on open, rests, and rewinds on close", async ({
  page,
}) => {
  await page.goto("/");
  const strand = page.locator(".language-dna-front");
  const initial = await strand.getAttribute("d");
  await page.locator(".language-trigger").click();
  await expect.poll(() => strand.getAttribute("d")).not.toBe(initial);
  await page.waitForTimeout(650);
  const opened = await strand.getAttribute("d");
  await page.waitForTimeout(150);
  expect(await strand.getAttribute("d")).toBe(opened);
  await expect(page.getByRole("menu")).toHaveCSS("opacity", "1");
  await expect(page.locator(".language-trigger")).toHaveCSS(
    "border-top-width",
    "0px",
  );
  await page.locator(".language-trigger").click();
  await expect.poll(() => strand.getAttribute("d")).toBe(initial);
});

test("language menu supports keyboard, persistence and mobile layouts", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-scene-ready=true]")).toBeVisible();
  await page
    .getByRole("button", { name: "Остановить вращение", exact: true })
    .click();
  await page.locator(".language-trigger").focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("menuitemradio", { name: "Русский", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(
    page.getByRole("menuitemradio", { name: "English", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Understand DNA",
  );
  await expect(
    page.getByRole("button", { name: "Resume rotation", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, code] of [
      ["Қазақша", "kk"],
      ["Русский", "ru"],
      ["English", "en"],
    ]) {
      await language(page, name);
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
  await page.locator(".language-trigger").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".language-trigger")).toBeFocused();
  await expect(page.locator(".language-trigger")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("VCF error translation preserves the backend line number", async ({
  page,
}) => {
  await page.route("**/api/v1/uploads", (route) =>
    route.fulfill({
      status: 400,
      json: {
        error: {
          line: 4,
          message: "Позиция должна быть положительным целым числом.",
        },
      },
    }),
  );
  await page.goto("/lab");
  await language(page, "English");
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.vcf",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.locator('.error-message[role="alert"]')).toContainText(
    "Line 4. Position must be a positive integer.",
  );
  await language(page, "Қазақша");
  await expect(page.locator('.error-message[role="alert"]')).toContainText(
    "4-жол. Позиция оң бүтін сан болуы тиіс.",
  );
});

test("changing language preserves a validated VCF and selected variant", async ({
  page,
}) => {
  await page.route("**/api/v1/uploads", (route) =>
    route.fulfill({
      json: {
        id: "example-upload",
        assembly: "GRCh38",
        variants: [example.variant],
        reference_checked: false,
      },
    }),
  );
  await page.goto("/lab");
  await page.locator("input[type=file]").setInputFiles({
    name: "example.vcf",
    mimeType: "text/plain",
    buffer: Buffer.from("##fileformat=VCFv4.2\n"),
  });
  await expect(page.locator(".variant-panel")).toBeVisible();
  await language(page, "English");
  await expect(
    page.getByRole("heading", { name: "Select a variant" }),
  ).toBeVisible();
  await expect(page.locator(".file-name")).toContainText("example.vcf");
  await language(page, "Қазақша");
  await expect(
    page.getByRole("heading", { name: "Нұсқаны таңдаңыз" }),
  ).toBeVisible();
  await expect(page.getByRole("radio")).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Тапсырма жасау" }),
  ).toBeEnabled();
});

test("all result sources and cached assistant explanation change language without new calls", async ({
  page,
}) => {
  const id = "11111111-1111-4111-8111-111111111111";
  const job = {
    id,
    upload_id: "example-upload",
    variant: example.variant,
    status: "completed",
    created_at: "2026-12-02T03:26:09Z",
    reference_checked: true,
    analysis_available: true,
    error: null,
    explanation_revision: "example",
    science_revision: "example",
    science_status: "completed",
    predictions: example.predictions,
    clinvar_status: "found",
    clinvar: example.clinvar,
    gnomad_status: "found",
    gnomad: example.gnomad,
    vep: {
      source: "Ensembl VEP",
      record: {
        assembly_name: "GRCh38",
        most_severe_consequence: "missense_variant",
        transcript_consequences: [example.vep.transcript],
      },
    },
  };
  const explanation = [
    "Вариант и VEP\nЗамена A → T на chr7:140753336, сборка GRCh38. Гены, перечисленные VEP: BRAF. Наиболее серьёзное последствие среди транскриптов: замена аминокислоты белка. Аминокислоты — составные части белка; missense означает замену одной такой части.",
    "Что известно в ClinVar\nЗапись VCV000013961.143: наследственные заболевания: оценки организаций расходятся; роль в опухоли: оценён как способствующий развитию опухоли; значение в онкологии: Tier I — сильные доказательства клинической значимости.",
    "Частота в gnomAD\ngnomAD v4, экзомная выборка: 2 копий ALT из 1460618 проверенных копий ДНК, частота 0,000137%. Запись прошла фильтры качества. Показана большая частота среди доступных выборок PASS.",
    "Сравнение AlphaGenome\nСравнение исходной и изменённой ДНК по модельному RNA-seq сигналу: нейральные стволовые клетки: максимальная абсолютная разница 0.9123, средняя 9.14e-7; эндотелиальные клетки: максимальная абсолютная разница 0.0998, средняя -3.67e-7. Значения приведены в единицах выбранного модельного канала.",
    "Общая картина\nVEP описывает последствие замены; ClinVar — опубликованные оценки; gnomAD — частоту наблюдений; AlphaGenome — различия модельных профилей РНК. Вместе они дают структурированное досье об одном варианте. Ссылки на записи и подробные данные находятся в соответствующих разделах результата.",
  ].join("\n\n");
  let calls = 0;
  await page.route(`**/api/v1/jobs/${id}`, (route) =>
    route.fulfill({ json: job }),
  );
  await page.route(`**/api/v1/jobs/${id}/explain`, (route) => {
    calls++;
    return route.fulfill({
      json: { text: explanation, revision: "example", cached: true },
    });
  });
  await page.goto(`/analysis/${id}`);
  await language(page, "English");
  await expect(
    page.getByRole("heading", { name: "Analysis results" }),
  ).toBeVisible();
  for (const disclosure of await page.locator(".result-disclosure").all()) {
    if (!(await disclosure.getAttribute("open")))
      await disclosure.locator(":scope > summary").click();
  }
  expect(await page.locator("main").innerText()).not.toMatch(/[А-Яа-яЁё]/);
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Explain the full result" }).click();
  await expect(page.locator(".explanation-text h4")).toHaveCount(5);
  const text = await page.locator(".explanation-text").innerText();
  expect(text).not.toMatch(/[А-Яа-яЁё]/);
  for (const value of [
    "BRAF",
    "1460618",
    "0.9123",
    "0.0998",
    "ClinVar",
    "gnomAD",
    "AlphaGenome",
  ])
    expect(text).toContain(value);
  await language(page, "Қазақша");
  await expect(page.locator(".explanation-text")).toContainText(
    "Жалпы көрініс",
  );
  await expect(page.locator(".explanation-text")).not.toContainText(
    "максимальная абсолютная разница",
  );
  expect(calls).toBe(1);
  await language(page, "Русский");
  await expect(
    page.getByRole("heading", { name: "Результаты анализа", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".explanation-text")).toContainText(
    "Общая картина",
  );
  expect(calls).toBe(1);
});
