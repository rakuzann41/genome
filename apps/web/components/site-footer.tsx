import { getI18n } from "@/lib/i18n-server";
import Link from "next/link";
export async function SiteFooter() {
  const { t: tr } = await getI18n();
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Link className="footer-brand" href="/">
          genome
        </Link>
        <p>{tr("Пространство для изучения генома.")}</p>
        <Link href="/lab">{tr("Открыть лабораторию")}</Link>
      </div>
    </footer>
  );
}
