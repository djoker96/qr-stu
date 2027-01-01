import { accountPlan } from "@qr/billing-core";
import { getDb } from "@qr/db";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth-guard";
import { readSessionCookie } from "@/lib/auth/cookie";
import { trialState } from "@/lib/plan-guard";
import { accountTimeZone } from "@/lib/qr-detail-analytics";
import { splitOrigins } from "@/lib/urls";
import { HomeQrCreator } from "./home-qr-creator";
import { ProTrialProvider } from "./ProTrial";

export async function AccountQrCreator(props: { initialType?: "url" | "pdf" | "links"; inline?: boolean }) {
  const user = !splitOrigins() && await readSessionCookie() ? await getCurrentUser() : null;
  if (!user) {
    const guestTrialLabel = props.inline && process.env.PRO_TRIAL_ENABLED === "true"
      ? (await getTranslations("ProTrial"))("feature") : undefined;
    return <HomeQrCreator {...props} guestTrialLabel={guestTrialLabel} />;
  }

  const now = new Date();
  const plan = await accountPlan(getDb(), user.id, now);
  const trial = trialState(plan, true, Boolean(user.emailVerifiedAt));
  return (
    <ProTrialProvider trials={trial ? { account: trial } : {}} defaultWorkspace="account" now={+now} timeZone={accountTimeZone(user.timezone)}>
      <HomeQrCreator {...props} tier={plan.tier} />
    </ProTrialProvider>
  );
}
