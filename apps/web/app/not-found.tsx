import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getI18n } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <>
      <SiteHeader />
      <main id="main" className="container lab-main">
        <div className="page-heading">
          <h1>{t("Страница не найдена")}</h1>
          <p>{t("Проверьте адрес или вернитесь в лабораторию.")}</p>
        </div>
        <Link className="button" href="/lab">
          {t("Открыть лабораторию")}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
