import Link from "next/link";
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Link className="footer-brand" href="/">
          genome
        </Link>
        <p>Пространство для изучения генома.</p>
        <Link href="/lab">Открыть лабораторию</Link>
      </div>
    </footer>
  );
}
