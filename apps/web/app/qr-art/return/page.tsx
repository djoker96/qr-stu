import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth-guard";
import { CloseLoginTab } from "./close-login-tab";

export const metadata = { robots: { index: false, follow: false } };

export default async function ReturnToArt() {
  await requireUser("/login?next=%2Fqr-art%2Freturn");
  const t = await getTranslations("App");
  return <main id="content" className="grid min-h-dvh place-content-center p-6 text-center">
    <h1 className="text-xl font-semibold">{t("artTitle")}</h1>
    <p className="mt-3">{t("artReturn")}</p>
    <CloseLoginTab />
  </main>;
}
