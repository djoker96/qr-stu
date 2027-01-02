import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="content" className="mx-auto max-w-3xl px-(--site-gutter) py-20 max-md:py-14">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
