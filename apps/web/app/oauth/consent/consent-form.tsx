"use client";

import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { OAUTH_DECISION_PATH } from "@/lib/agent-oauth/paths.ts";

const noSubscription = () => () => {};

export function ConsentForm({ children, vi }: { children: ReactNode; vi: boolean }) {
  const interactive = useSyncExternalStore(noSubscription, () => true, () => false);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (!(button instanceof HTMLButtonElement)) return;

    const form = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget, button)) {
      if (typeof value === "string") form.set(name, value);
    }
    setSubmitting(true);
    setFailed(false);
    try {
      // Navigate separately so the consent document's same-origin form policy stays in force.
      const response = await fetch(OAUTH_DECISION_PATH, {
        method: "POST", body: form, redirect: "error", referrerPolicy: "same-origin",
      });
      if (!response.ok) throw new Error("Consent failed");
      const result = await response.json() as { redirect_uri: string };
      window.location.assign(result.redirect_uri);
    } catch {
      setFailed(true);
      setSubmitting(false);
    }
  }

  return (
    <form action={OAUTH_DECISION_PATH} method="post" onSubmit={decide}>
      <fieldset disabled={!interactive || submitting} className="flex flex-col gap-4">
        {children}
      </fieldset>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {vi ? "Không thể gửi lựa chọn. Hãy bắt đầu lại từ ứng dụng agent." : "Could not submit your choice. Start again from your agent."}
        </p>
      )}
    </form>
  );
}
