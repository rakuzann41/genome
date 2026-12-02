import { getI18n } from "@/lib/i18n-server";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LandingReport } from "@/components/landing-report";

export async function generateMetadata() {
  const { t: tr } = await getI18n();
  return { title: tr("Пример отчёта · BRAF V600E") };
}

export default async function ExamplePage() {
  const { t: tr } = await getI18n();
  return (
    <div className="landing example-page">
      <SiteHeader dark />
      <main id="main" className="container">
        <div className="page-heading">
          <Link className="inline-link" href="/">
            {tr("На главную")}
          </Link>
          <h1>{tr("Исследование BRAF V600E")}</h1>
          <p>
            {tr("Сохранённые результаты VEP, ClinVar, gnomAD и AlphaGenome.")}
          </p>
        </div>
        <LandingReport expanded />
        <p className="example-start">
          <Link className="button button-light" href="/lab?example=1">
            {tr("Запустить новый анализ примера")}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
