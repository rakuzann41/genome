import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Laboratory } from "@/components/laboratory";
import { Suspense } from "react";
export const metadata = { title: "Лаборатория" };
export default function LabPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="lab-main container">
        <div className="page-heading">
          <h1>Ваш первый эксперимент</h1>
          <p>Выберите одну замену в ДНК. Начнём с проверки файла.</p>
        </div>
        <Suspense fallback={<p role="status">Открываем лабораторию…</p>}>
          <Laboratory />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
