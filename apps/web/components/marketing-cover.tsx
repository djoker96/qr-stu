import Image from "next/image";
import { marketingUrl } from "@/lib/seo";

const dimensions = { width: 1440, height: 960 };

// Covers are shared across locales. Screenshots in the article remain localized.
function marketingCoverPath(pathname: string) {
  return `/marketing/covers${pathname}.webp`;
}

export function marketingCoverImage(pathname: string, alt: string) {
  return { url: marketingUrl(marketingCoverPath(pathname)), ...dimensions, alt };
}

export function MarketingCover({
  pathname,
  sizes = "(min-width: 1280px) 644px, (min-width: 1024px) calc(54vw - 48px), calc(100vw - 48px)",
}: {
  pathname: string;
  sizes?: string;
}) {
  return (
    <Image
      src={marketingCoverPath(pathname)}
      alt=""
      {...dimensions}
      sizes={sizes}
      loading="eager"
      className="h-auto w-full rounded-2xl border shadow-[0_24px_70px_-38px_color-mix(in_oklab,var(--primary)_45%,transparent)]"
    />
  );
}
