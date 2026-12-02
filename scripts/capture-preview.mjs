import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

await mkdir(".local/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  await page.goto("http://127.0.0.1:3000/");
  await page.locator("[data-scene-ready=true]").waitFor();
  await page.getByRole("button", { name: "Остановить вращение" }).click();
  const cleanScene = await page.addStyleTag({
    content:
      ".hero-content, .hero-caption, .site-header, .scene-control { visibility: hidden !important; }",
  });
  const image = await page.locator(".dna-stage canvas").screenshot();
  await sharp(image)
    .webp({ quality: 86 })
    .toFile("apps/web/public/dna-poster.webp");
  await cleanScene.evaluate((element) => element.remove());
  await page.screenshot({
    path: ".local/screenshots/home-desktop.png",
    fullPage: false,
  });
  await page.goto("http://127.0.0.1:3000/lab");
  await page.screenshot({
    path: ".local/screenshots/lab-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Открыть учебный файл" }).click();
  await page.getByRole("heading", { name: "Выберите вариант" }).waitFor();
  await page.screenshot({
    path: ".local/screenshots/variants-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Создать задание" }).click();
  await page
    .getByRole("heading", { name: "Задание сохранено", level: 1 })
    .waitFor();
  await page.screenshot({
    path: ".local/screenshots/job-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3000/");
  await page.screenshot({
    path: ".local/screenshots/home-mobile.png",
    fullPage: false,
  });
  await page.goto("http://127.0.0.1:3000/lab");
  await page.screenshot({
    path: ".local/screenshots/lab-mobile.png",
    fullPage: true,
  });
  console.log("WebP poster and six previews saved.");
} finally {
  await browser.close();
}
