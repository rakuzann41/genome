import { getI18n } from "@/lib/i18n-server";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Laboratory } from "@/components/laboratory";
import { Suspense } from "react";
export async function generateMetadata() {
  const { t: tr } = await getI18n();
  return { title: tr("Лаборатория") };
}
export default async function LabPage() {
  const { t: tr } = await getI18n();
  return (
    <>
      <SiteHeader />
      <main id="main" className="lab-main container">
        <div className="page-heading">
          <h1>{tr("Ваш первый эксперимент")}</h1>
          <p>{tr("Выберите одну замену в ДНК. Начнём с проверки файла.")}</p>
        </div>
        <Suspense
          fallback={<p role="status">{tr("Открываем лабораторию…")}</p>}
        >
          <Laboratory />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
