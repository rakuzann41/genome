import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { JobStatus } from "@/components/job-status";
import { getI18n } from "@/lib/i18n-server";
export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("Задание") };
}
export default async function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <SiteHeader />
      <main id="main" className="container job-main">
        <JobStatus id={id} />
      </main>
      <SiteFooter />
    </>
  );
}
